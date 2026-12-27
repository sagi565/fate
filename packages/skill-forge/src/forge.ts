// ============================================================================
// The Skill Forge: job advancement as an act of creation.
//   name  → theme (motifs)      deeds → direction (branches)      fate → details (seeded RNG)
// Deterministic: seed = H(genome.seed ‖ jobIndex ‖ deedFingerprint).
// ============================================================================
import {
  RANK_INDEX, RANK_ULTIMATES, Rng, canBeFree, hash32, hash64,
  type DeedVector, type Element, type ForgeInput, type ForgeOutput, type JobInstance, type NameGenome, type Rank,
  type SkillDef, type SkillIdea, type SkillKind, type SkillRarity, type SkillTier, type SkillVisual,
} from '@fate/shared';
import { artKind, artKitFor, artSkill, artTrait, regrowArt } from './arts/arts';
import type { ArtKit } from "./arts/kit";
import { balanceSkill, budgetFor, mpCostFor } from './budget';
import { SKILL_GEN, compileIdea, describe, isFreeMech, parseMechanicString, sanitizeIdea, type CompileContext } from './compile';
import { deedFingerprint, neutralDeeds } from './deeds';
import { RANK_FAMILY, jobFlavor, jobTitleFor } from './jobs';
import { ROLE_KIND, motifsFor, type DeedAxis, type Motif, type SkillTemplate, type TemplateRole } from './motifs';

export const ENGINE_VERSION = 'forge-1';
const BASIC_BUDGET = 0.55;
const AWAKENING_BUDGET = 0.8;

// ---------------------------------------------------------------------------
// Plan: what roles does this advancement grant? (strict hierarchy: more for higher ranks)
// ---------------------------------------------------------------------------
export function planJob(jobIndex: number, rank: Rank, ultimatesOwned: number): TemplateRole[] {
  const r = RANK_INDEX[rank];
  const D = r >= 1, C = r >= 2, B = r >= 3, A = r >= 4, S = r >= 5;
  const ultFree = RANK_ULTIMATES[rank] > ultimatesOwned;
  const more = (yes: boolean, role: TemplateRole): TemplateRole[] => (yes ? [role] : []);
  // two or three new skills per job, never more
  switch (Math.max(0, Math.min(5, jobIndex))) {
    case 0: return ['signature', 'branch'];
    case 1: return ['branch', 'branch', ...more(C, 'utility')];
    case 2: return ['branch', 'passive', ...more(B, 'branch')];
    case 3: return ['identity', 'branch', ...more(D, 'passive')];
    case 4: return [ultFree ? 'ultimate' : 'branch', 'branch', ...more(S, 'passive')];
    default: return [ultFree ? (ultimatesOwned > 0 ? 'mythic' : 'ultimate') : 'branch', 'branch', ...more(A, 'passive')];
  }
}

const DEFAULT_MIN_JOB: Record<TemplateRole, number> = { signature: 0, branch: 1, utility: 1, passive: 2, identity: 3, ultimate: 4, mythic: 5 };
/** Name dominates early, deeds dominate late (spec α/β). */
const DEED_BETA = [0.6, 1.0, 1.6, 2.2, 2.8, 3.2];

/** Mutation chance m0 per rank: weak identity → fate plays more. */
const MUTATION_M0: Record<Rank, number> = { S: 0.03, A: 0.05, B: 0.08, C: 0.12, D: 0.18, E: 0.28 };

const ELEMENT_ADJ: Record<Element, string> = {
  none: 'Pale', fire: 'Ember', water: 'Tidal', earth: 'Stone', wind: 'Gale', lightning: 'Storm', ice: 'Frost',
  light: 'Radiant', dark: 'Umbral', nature: 'Verdant', void: 'Void', metal: 'Iron', spirit: 'Phantom',
};
const ALL_ELEMENTS: Element[] = ['fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit'];
const RARITIES: SkillRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

// ---------------------------------------------------------------------------
// Template selection
// ---------------------------------------------------------------------------
/** Most of what a job brings should be attacks: they are the part that never makes you wait. */
const ATTACK_BIAS = 2.4;
interface Candidate { t: SkillTemplate; motif: Motif; weight: number; firstInGroup: boolean }
interface Pick { role: TemplateRole; template?: SkillTemplate; motif?: Motif; idea?: SkillIdea }

const deedPull = (axes: DeedAxis[] | undefined, deeds: DeedVector): number =>
  axes?.length ? axes.reduce((a, x) => a + (deeds[x] ?? 0), 0) / axes.length : 0.35;

export function fillName(name: string, g: NameGenome): string { return name.replace(/\{name\}/gi, g.display); }

function isTaken(t: SkillTemplate, g: NameGenome, takenNames: string[]): boolean {
  const n = fillName(t.name, g).toLowerCase();
  return takenNames.some((x) => x === n || x.endsWith(' ' + n));
}

/** Does a template fit this particular name (only/except lists)? */
export function templateFits(t: SkillTemplate, g: NameGenome): boolean {
  if (!t.only && !t.except) return true;
  const ids = new Set([g.canonical.toLowerCase(), ...g.tags.map((x) => x.toLowerCase())]);
  if (t.only && !t.only.some((k) => ids.has(k))) return false;
  if (t.except && t.except.some((k) => ids.has(k))) return false;
  return true;
}

/** Words the name's meaning refuses to borrow from other motifs (see Motif.avoid). */
function avoidRegex(sources: { motif: Motif }[]): RegExp | undefined {
  const words = [...new Set(sources.slice(0, 1).flatMap((s) => s.motif.avoid ?? []))];
  return words.length ? new RegExp(`\\b(?:${words.map((w) => w.replace(/[^a-z0-9 -]/gi, '')).join('|')})\\b`, 'i') : undefined;
}

function candidatesFor(role: TemplateRole, jobIndex: number, sources: { motif: Motif; weight: number }[], deeds: DeedVector, g: NameGenome, takenNames: string[], takenGroups: Set<string>): Candidate[] {
  const out: Candidate[] = [];
  const beta = DEED_BETA[jobIndex] ?? 2;
  const avoid = avoidRegex(sources);
  sources.forEach((src, si) => {
    const seenGroups = new Set<string>();
    for (const t of src.motif.skills) {
      const firstInGroup = !!t.group && !seenGroups.has(t.group);
      if (t.group) seenGroups.add(t.group);
      if (t.role !== role) continue;
      if (!templateFits(t, g)) continue;
      if (avoid && si > 0 && avoid.test(`${t.name} ${t.mech}`)) continue;
      if ((t.minJob ?? DEFAULT_MIN_JOB[t.role]) > jobIndex) continue;
      if (t.group && takenGroups.has(`${src.motif.id}:${t.group}`)) continue;
      if (isTaken(t, g, takenNames)) continue;
      out.push({ t, motif: src.motif, weight: (si === 0 ? 1 : src.weight) * (1 + beta * deedPull(t.deeds, deeds)) * (isFreeMech(t.mech) ? ATTACK_BIAS : 1), firstInGroup });
    }
  });
  return out;
}

/** Inside a group, deeds decide (tiny noise; the first-listed option wins ties). */
function resolveGroups(cands: Candidate[], deeds: DeedVector, rng: Rng): Candidate[] {
  const best = new Map<string, { c: Candidate; s: number }>();
  const rest: Candidate[] = [];
  for (const c of cands) {
    if (!c.t.group) { rest.push(c); continue; }
    const key = `${c.motif.id}:${c.t.group}`;
    const s = (1 + 3 * deedPull(c.t.deeds, deeds)) * (c.firstInGroup ? 1.12 : 1) * rng.range(0.97, 1.03);
    const cur = best.get(key);
    if (!cur || s > cur.s) best.set(key, { c, s });
  }
  // what the player's deeds chose is not held back for being something else than an attack
  return [...rest, ...[...best.values()].map(({ c }) => (isFreeMech(c.t.mech) ? c : { ...c, weight: c.weight * ATTACK_BIAS }))];
}

/** Role fallbacks when no motif has a template for the role. */
const ROLE_FALLBACK: Record<TemplateRole, TemplateRole[]> = {
  signature: ['branch'], branch: ['identity', 'utility'], utility: ['branch'], passive: [],
  identity: ['branch'], ultimate: ['mythic', 'identity'], mythic: ['ultimate', 'identity'],
};

/** Chance the PRIMARY meaning supplies a slot when it can (name dominates early, deeds/secondaries later). */
const PRIMARY_SHARE = [1, 0.92, 0.78, 0.68, 0.6, 0.55];
const isFallbackSource = (m: Motif) => m.id === 'universal' || m.id.startsWith('word:');

/** Is the motif about THIS name (Thor's own motif), or a genre kit shared by many (every king, every god)? */
export function isPersonalMotif(m: Motif, g: NameGenome): boolean {
  if (m.id.startsWith('persona:') || m.id.startsWith('word:')) return true;
  const c = g.canonical.toLowerCase().replace(/[^a-z0-9]/g, '');
  const i = m.keys.findIndex((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === c);
  // the kit's namesake (its first key / id: "thor", "god", "banana"), or a tiny dedicated motif
  return i === 0 || m.id === c || (i > 0 && m.keys.length <= 6);
}
/** In a shared genre kit, the name's other meanings (second motif, archetype, element) speak up more. */
const SHARED_PRIMARY_DAMPING = 0.65;
const ATTACK_LIKE = (t: SkillTemplate) => /\b(creates|motion):/.test(t.mech) && !/\b(heals?|restores?|boosts?|raising|fortify|empowers?|grants?|summons?|plants|deploys?|raises)\b/.test(t.mech);

function pickTemplates(plan: TemplateRole[], jobIndex: number, g: NameGenome, deeds: DeedVector, rng: Rng, previous: SkillDef[]): Pick[] {
  const { sources } = motifsFor(g);
  const takenNames = previous.map((s) => s.name.toLowerCase());
  const takenGroups = new Set<string>();
  // groups already resolved in earlier jobs stay resolved
  for (const src of sources) for (const t of src.motif.skills) if (t.group && isTaken(t, g, takenNames)) takenGroups.add(`${src.motif.id}:${t.group}`);
  const primaryId = sources[0].motif.id;
  const personal = isPersonalMotif(sources[0].motif, g);

  const picks: Pick[] = [];
  // a borrowed genre kit always gets at least one move from the name's OTHER meanings each advancement
  const lastOpen = plan.reduce((acc, r, i) => (r === 'branch' || r === 'utility' ? i : acc), -1);
  let borrowed = false;
  plan.forEach((role, roleIndex) => {
    let chosen: Candidate | undefined;
    for (const r of [role, ...ROLE_FALLBACK[role]]) {
      // the second move of the awakening is an early branch attack
      const opening = jobIndex === 0 && r === 'branch';
      let cands = resolveGroups(candidatesFor(r, opening ? 1 : jobIndex, sources, deeds, g, takenNames, takenGroups), deeds, rng);
      // every job brings at least one attack that never makes you wait
      if (role === 'branch' && roleIndex === plan.lastIndexOf('branch')) { const hits = cands.filter((c) => isFreeMech(c.t.mech)); if (hits.length) cands = hits; }
      if (!cands.length) continue;
      // tiers: the name's own meaning → its other meanings/element/archetype → universal & word-kit
      // in a shared kit the name's own word-kit is a real voice ("Uriel Burst"), not a last resort
      const fallback = (m: Motif) => isFallbackSource(m) && (personal || !m.id.startsWith('word:'));
      const t1 = cands.filter((c) => c.motif.id === primaryId);
      const t2 = cands.filter((c) => c.motif.id !== primaryId && !fallback(c.motif)).map((c) => (c.motif.id.startsWith('word:') ? { ...c, weight: c.weight * 3 } : c));
      const t3 = cands.filter((c) => fallback(c.motif));
      const signatureLike = role === 'signature' || role === 'identity' || role === 'ultimate' || role === 'mythic';
      const base = PRIMARY_SHARE[jobIndex] ?? 0.5;
      const share = signatureLike ? 1 : personal ? (jobIndex <= 1 ? 1 : Math.min(1, base + 0.06)) : base * SHARED_PRIMARY_DAMPING;
      const forceOwn = !personal && jobIndex >= 1 && roleIndex === lastOpen && !borrowed && t2.length > 0;
      let pool = t1.length && !forceOwn && (rng.chance(share) || !t2.length) ? t1 : t2.length ? t2 : t1.length ? t1 : t3;
      if (pool === t2) borrowed = true;
      if (r === 'signature' && !personal && pool === t1) {
        // a shared genre kit: the kit's early attacks may open it too, so every king doesn't start with the same move
        const remix = resolveGroups(candidatesFor('branch', 1, [sources[0]], deeds, g, takenNames, takenGroups), deeds, rng)
          .filter((c) => !c.t.group && ATTACK_LIKE(c.t))
          .map((c) => ({ ...c, weight: c.weight * 0.55 }));
        pool = [...t1, ...remix];
      }
      chosen = rng.weighted(pool.map((c) => ({ item: c, w: c.weight * Math.exp(rng.range(-0.25, 0.25)) })));
      break;
    }
    if (!chosen) { picks.push({ role }); return; }
    takenNames.push(fillName(chosen.t.name, g).toLowerCase());
    if (chosen.t.group) takenGroups.add(`${chosen.motif.id}:${chosen.t.group}`);
    picks.push({ role, template: chosen.t, motif: chosen.motif });
  });
  return picks;
}

// ---------------------------------------------------------------------------
// Compilation helpers
// ---------------------------------------------------------------------------
export function templateIdea(t: SkillTemplate, g: NameGenome): SkillIdea {
  return { name: fillName(t.name, g), fantasy: t.fantasy ?? '', description: '', kind: t.kind ?? ROLE_KIND[t.role], mechanics: parseMechanicString(t.mech), ...(t.style ? { style: t.style } : {}) };
}

function tierFor(role: TemplateRole): SkillTier { return role === 'signature' ? 'signature' : role === 'mythic' ? 'awakened' : 'branch'; }

/** Rarity = modifier slots, not damage. Rank and job lift it; only S mythics reach Mythic. */
function rarityFor(role: TemplateRole, kind: SkillKind, rank: Rank, jobIndex: number): SkillRarity {
  const base = role === 'mythic' ? 4 : role === 'ultimate' ? 3 : role === 'signature' || role === 'identity' ? 1 : 0;
  const rankBonus = rank === 'S' ? 2 : rank === 'A' || rank === 'B' ? 1 : 0;
  const jobBonus = jobIndex >= 5 ? 2 : jobIndex >= 3 ? 1 : 0;
  const cap = rank === 'S' ? 5 : rank === 'A' ? 4 : 3;
  void kind;
  return RARITIES[Math.min(cap, base + rankBonus + jobBonus)];
}

/** A skill borrowed from another motif takes the character's own element unless the motif shares one. */
function elementFor(motif: Motif | undefined, g: NameGenome): Element {
  const own = g.elements[0] ?? 'none';
  if (!motif || motif.id.startsWith('word:')) return own;
  const shared = motif.elements.find((e) => g.elements.includes(e));
  return shared ?? (own !== 'none' ? own : motif.elements[0]);
}

function visualOverride(motif: Motif | undefined): Partial<SkillVisual> | undefined {
  if (!motif) return undefined;
  const o: Partial<SkillVisual> = {};
  if (motif.particle) o.particle = motif.particle;
  return Object.keys(o).length ? o : undefined;
}

/** 1..8 for actives/utilities; 9 and 0 are kept free for ultimates. Later skills go unbound (player rebinds). */
const ACTIVE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8'];
const ULT_KEYS = ['0', '9'];
function assignKeys(skills: SkillDef[], previous: SkillDef[]): void {
  const used = new Set(previous.map((s) => s.key).filter(Boolean) as string[]);
  const take = (order: string[]) => { const k = order.find((x) => !used.has(x)); if (k) used.add(k); return k; };
  for (const s of skills) {
    if (s.kind === 'passive' || s.key) continue;
    const k = s.kind === 'ultimate' ? take([...ULT_KEYS, ...[...ACTIVE_KEYS].reverse()]) : take(ACTIVE_KEYS);
    if (k) s.key = k;
  }
}

// ---------------------------------------------------------------------------
// Basic attack
// ---------------------------------------------------------------------------
/** Weapon basics: several per weapon, so two sword-bearers don't open with the same swing. */
const WEAPON_BASIC: Record<string, [string, string][]> = {
  none: [['Strike', 'motion: quick strike'], ['Backhand', 'motion: backhand strike, knockback'], ['Elbow Check', 'motion: quick elbow smash'], ['Low Kick', 'motion: quick low kick']],
  staff: [['Staff Spark', 'creates: spark; motion: fired fast'], ['Staff Sweep', 'creates: staff; motion: sweeps in an arc'], ['Wand Flick', 'creates: arcane mote; motion: flicked fast, homing']],
  sword: [['Slash', 'creates: sword; motion: slashes'], ['Thrust', 'creates: sword; motion: quick thrust stab'], ['Rising Cut', 'creates: sword; motion: rising slash, knocks up']],
  fists: [['Jab', 'motion: quick jab punches'], ['Straight', 'motion: straight punch, knockback'], ['One-Inch Tap', 'motion: palm strike, short, knockback']],
  shuriken: [['Shuriken Flick', 'creates: shuriken; motion: thrown fast'], ['Kunai Toss', 'creates: kunai; motion: thrown fast, piercing'], ['Twin Stars', 'creates: two shuriken; motion: thrown fast']],
  bow: [['Quick Shot', 'creates: arrow; motion: fired fast'], ['Snap Shot', 'creates: arrow; motion: fired fast, piercing'], ['Lob Shot', 'creates: arrow; motion: lobbed in an arc']],
  scythe: [['Scythe Swipe', 'creates: scythe; motion: slashes in a wide arc'], ['Reaping Hook', 'creates: scythe; motion: hooks and pulls, slashes']],
  ball: [['Toe Poke', 'creates: small ball; motion: kicked fast'], ['Chip Shot', 'creates: small ball; motion: chipped in a high arc']],
  pan: [['Pan Bonk', 'creates: frying pan; motion: bonk smash'], ['Pan Swipe', 'creates: frying pan; motion: swipes in a wide arc']],
  claws: [['Claw Swipe', 'creates: claws; motion: slashes'], ['Rake', 'creates: claws; motion: double rake combo']],
  book: [['Paper Cut', 'creates: page; motion: flicked fast'], ['Tome Bop', 'creates: heavy tome; motion: bonk smash']],
  hammer: [['Hammer Tap', 'creates: hammer; motion: smash'], ['Hammer Swing', 'creates: hammer; motion: swings in an arc, knockback']],
};

export function basicAttackFor(genome: NameGenome, level = 1, rank: Rank = genome.birthRank, rankPower = genome.rankPower): SkillDef {
  const kit = artKitFor(genome);
  if (kit && !kit.from) return artSkill(kit, kit.basic, { genome, rank, rankPower, level, jobIndex: 0, id: `${genome.canonical}:basic`, key: 'Z', budgetMult: BASIC_BUDGET });
  const { primary } = motifsFor(genome);
  const weaponPool = WEAPON_BASIC[genome.appearance?.weapon ?? 'none'] ?? WEAPON_BASIC.none;
  const h = hash32(`${genome.seed}:basicpick`);
  // a kit's namesake keeps the kit's basic; a name borrowing a shared kit may open with its own weapon instead
  const ownBasic = primary.basic && (isPersonalMotif(primary, genome) || h % 3 !== 0) ? primary.basic : undefined;
  const [name, mech] = ownBasic ?? weaponPool[(h >>> 3) % weaponPool.length];
  const idea: SkillIdea = { name: fillName(name, genome), fantasy: 'Your first and most honest move.', description: '', kind: 'active', mechanics: parseMechanicString(mech) };
  const skill = compileIdea(idea, {
    genome, rank, rankPower, level, jobIndex: 0, id: `${genome.canonical}:basic`, tier: 'branch', rarity: 'common',
    element: elementFor(primary, genome), budgetMult: BASIC_BUDGET, key: 'Z', seed: hash64(`${genome.seed}:basic`), visual: visualOverride(primary), basic: true,
  });
  // the basic attack is spammable: rebalance at a short cooldown
  const quick = balanceSkill({ ...skill, cooldownMs: 450, castMs: 120 }, skill.budget);
  quick.mpCost = 0;
  quick.description = describe(quick.components, idea.mechanics, 'active');
  return quick;
}

// ---------------------------------------------------------------------------
// Evolution of existing skills
// ---------------------------------------------------------------------------
const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI'];

function evolvedName(skill: SkillDef, g: NameGenome, jobIndex: number): string {
  const { sources } = motifsFor(g);
  for (const { motif } of sources) {
    for (const sig of motif.skills) {
      if (sig.role !== 'signature' || !sig.evolve?.length) continue;
      const chain = [fillName(sig.name, g), ...sig.evolve.map((n) => fillName(n, g))];
      if (chain.includes(skill.name)) return chain[Math.min(jobIndex, chain.length - 1)];
    }
  }
  const base = skill.name.replace(/\s+(II|III|IV|V|VI)$/, '');
  return jobIndex >= 2 ? `${base} ${ROMAN[jobIndex]}` : base;
}

/** Signature growth gets one shape modifier per advancement, chosen by deeds (style, not power). */
function evolveShape(skill: SkillDef, deeds: DeedVector, rng: Rng): SkillDef {
  const comps = skill.components.map((c) => {
    if (c.type !== 'projectile') return c;
    const axis = rng.weighted<'precision' | 'violence' | 'brawl' | 'arcane' | 'bond'>([
      { item: 'precision', w: 0.2 + deeds.precision }, { item: 'violence', w: 0.2 + deeds.violence }, { item: 'brawl', w: 0.2 + deeds.brawl },
      { item: 'arcane', w: 0.2 + deeds.arcane }, { item: 'bond', w: 0.2 + deeds.bond },
    ]);
    switch (axis) {
      case 'precision': return { ...c, pierce: c.pierce + 1 };
      case 'violence': return { ...c, count: c.count + 1, spreadDeg: Math.max(c.spreadDeg, 14) };
      case 'brawl': return { ...c, size: c.size * 1.15 };
      case 'arcane': return { ...c, homing: Math.min(1, c.homing + 0.25) };
      case 'bond': return { ...c, bounce: c.bounce + 1 };
    }
  });
  return { ...skill, components: comps };
}

/** Attacks forged before attacks were free lose their cooldown. */
function unbound(skill: SkillDef): SkillDef {
  return canBeFree(skill.kind, skill.components) ? { ...skill, cooldownMs: 0, castMs: Math.min(skill.castMs, 320) } : { ...skill };
}

const jobIndexOf = (s: SkillDef): number => (s.id.endsWith(':basic') ? 0 : s.jobIndex);

function upgradeSkill(skill: SkillDef, input: ForgeInput, rng: Rng, namesInUse: Set<string>): SkillDef {
  const { genome: g, rank, rankPower, level, jobIndex, deeds } = input;
  const isBasic = skill.id.endsWith(':basic');
  const kit = artKitFor(g);
  const grown = kit && jobIndexOf(skill) >= (kit.from ?? 0) && regrowArt(kit, skill, { genome: g, rank, rankPower, level, ...(isBasic ? { budgetMult: BASIC_BUDGET } : {}) });
  if (grown) return grown;
  let next: SkillDef = isBasic ? { ...skill } : unbound(skill);
  if (skill.tier === 'signature' && !isBasic) {
    next = evolveShape(next, deeds, rng);
    let name = evolvedName(skill, g, jobIndex);
    if (name !== skill.name && namesInUse.has(name.toLowerCase())) name = `${skill.name.replace(/\s+(II|III|IV|V|VI)$/, '')} ${ROMAN[Math.max(2, jobIndex)]}`;
    next.name = name;
    const ri = RARITIES.indexOf(skill.rarity);
    if (jobIndex === 2 || jobIndex === 4) next.rarity = RARITIES[Math.min(5, ri + 1)];
  }
  const budget = budgetFor(level, rank, rankPower, skill.kind, isBasic ? [] : next.components) * (isBasic ? BASIC_BUDGET : 1);
  const balanced = balanceSkill(next, budget);
  balanced.gen = SKILL_GEN;
  balanced.mpCost = isBasic || (balanced.cooldownMs === 0 && balanced.kind === 'active') ? 0 : mpCostFor(balanced.kind, balanced.cost);
  balanced.description = redescribe(skill, balanced, g);
  return balanced;
}

/** Find the idea a procedural skill was compiled from (to re-describe it with its own nouns). */
function sourceIdea(skill: SkillDef, g: NameGenome): SkillIdea | undefined {
  const { sources } = motifsFor(g);
  const adj = Object.values(ELEMENT_ADJ).find((a) => skill.name.startsWith(a + ' '));
  const name = adj ? skill.name.slice(adj.length + 1) : skill.name;
  if (skill.id.endsWith(':basic')) {
    const basics = [...sources.map((x) => x.motif.basic), ...Object.values(WEAPON_BASIC).flat()].filter((b): b is [string, string] => !!b);
    const b = basics.find(([n]) => fillName(n, g) === name) ?? sources.find((x) => x.motif.basic)?.motif.basic;
    if (b) return { name, fantasy: '', description: '', kind: 'active', mechanics: parseMechanicString(b[1]) };
  }
  for (const { motif } of sources) {
    for (const t of motif.skills) {
      const chain = [t.name, ...(t.evolve ?? [])].map((n) => fillName(n, g));
      if (chain.includes(name) || chain.includes(name.replace(/\s+(II|III|IV|V|VI)$/, ''))) return templateIdea(t, g);
    }
  }
  return undefined;
}

/** Update a description's numbers after rebalancing, keeping its original wording when possible. */
function redescribe(before: SkillDef, after: SkillDef, g: NameGenome): string {
  const idea = sourceIdea(after, g) ?? sourceIdea(before, g);
  if (idea) return describe(after.components, idea.mechanics, after.kind);
  const re = /\d+(?:\.\d+)?/g;
  const oldGeneric = describe(before.components, [], before.kind).match(re) ?? [];
  const newGeneric = describe(after.components, [], after.kind).match(re) ?? [];
  const oldTokens = before.description.match(re) ?? [];
  if (oldGeneric.length !== newGeneric.length || oldTokens.length !== oldGeneric.length) return describe(after.components, [], after.kind);
  let i = 0;
  return before.description.replace(re, () => newGeneric[i++] ?? '');
}

// ---------------------------------------------------------------------------
// forgeJob
// ---------------------------------------------------------------------------
export function forgeSeed(genome: NameGenome, jobIndex: number, deeds: DeedVector): string {
  return hash64(`${genome.seed}:${jobIndex}:${deedFingerprint(deeds)}`);
}

export function forgeJob(input: ForgeInput, ideas?: SkillIdea[] | null): ForgeOutput {
  const g = input.genome;
  const j = Math.max(0, Math.min(5, Math.round(input.jobIndex)));
  const deeds = input.deeds ?? neutralDeeds();
  const previous = input.previousSkills ?? [];
  const seed = forgeSeed(g, j, deeds);
  const rng = new Rng(seed);
  const ultimatesOwned = previous.filter((s) => s.kind === 'ultimate').length;
  const plan = planJob(j, input.rank, ultimatesOwned);
  const { primary } = motifsFor(g);

  const kit = artKitFor(g);
  if (kit && j >= (kit.from ?? 0) && kit.jobs[j]?.length) return forgeArts(kit, input, j, deeds, previous, seed);

  // 1) choose ideas: AI ideas first (coerced to the plan), procedural for the rest
  const picks: Pick[] = ideas?.length ? assignIdeas(plan, ideas, input.rank, ultimatesOwned) : plan.map((role) => ({ role }));
  const missing = picks.filter((p) => !p.idea);
  if (missing.length) {
    const auto = pickTemplates(missing.map((p) => p.role), j, g, deeds, rng, [...previous, ...picks.filter((p) => p.idea).map((p) => ({ name: p.idea!.name } as SkillDef))]);
    missing.forEach((p, i) => Object.assign(p, auto[i]));
  }

  // 2) compile
  const newSkills: SkillDef[] = [];
  picks.forEach((p, i) => {
    const idea = p.idea ?? (p.template ? templateIdea(p.template, g) : emergencyIdea(p.role, g));
    const kind = ROLE_KIND[p.role];
    const ctx: CompileContext = {
      genome: g, rank: input.rank, rankPower: input.rankPower, level: input.level, jobIndex: j,
      id: `${g.canonical}:j${j}:s${i + 1}`,
      tier: tierFor(p.role), rarity: rarityFor(p.role, kind, input.rank, j),
      element: elementFor(p.motif ?? (p.idea ? undefined : primary), g),
      budgetMult: j === 0 ? AWAKENING_BUDGET : 1,
      visual: visualOverride(p.motif), seed: hash64(`${seed}:${i}`),
    };
    newSkills.push(compileIdea({ ...idea, kind }, ctx));
  });

  // 3) mutation (procedural only): style changes, never power
  if (!ideas?.length) {
    const m = MUTATION_M0[input.rank] + 0.04 * (1 - deeds.survival) + 0.02 * deeds.defiance;
    const eligible = newSkills.filter((s) => s.tier === 'branch' && s.kind !== 'passive');
    if (eligible.length && rng.chance(m)) {
      const target = rng.pick(eligible);
      const idx = newSkills.indexOf(target);
      const others = ALL_ELEMENTS.filter((e) => e !== target.element && !g.elements.includes(e));
      const el = rng.pick(others);
      const pick = picks[idx];
      const idea = pick.idea ?? (pick.template ? templateIdea(pick.template, g) : emergencyIdea(pick.role, g));
      const mutated = compileIdea({ ...idea, name: `${ELEMENT_ADJ[el]} ${target.name}`, kind: target.kind, mechanics: idea.mechanics.map((mm) => ({ ...mm, element: el })) }, {
        genome: g, rank: input.rank, rankPower: input.rankPower, level: input.level, jobIndex: j, id: target.id,
        tier: 'mutation', rarity: RARITIES[Math.min(5, RARITIES.indexOf(target.rarity) + 1)], budget: target.budget, seed: hash64(`${seed}:mut`),
      });
      mutated.fantasy = `${target.fantasy} Fate twisted it: ${el} where none should be.`.trim();
      newSkills[idx] = mutated;
    }
  }

  // 4) the basic attack is part of the awakening
  if (j === 0 && !previous.some((s) => s.id.endsWith(':basic'))) newSkills.unshift(basicAttackFor(g, input.level, input.rank, input.rankPower));

  assignKeys(newSkills, previous);

  // 5) every existing skill grows to the new level/rank budget; the signature evolves
  const namesInUse = new Set([...previous, ...newSkills].map((s) => s.name.toLowerCase()));
  const upgradedSkills = j === 0 ? [] : previous.map((s) => upgradeSkill(s, { ...input, deeds }, new Rng(hash64(`${seed}:${s.id}`)), namesInUse));

  const title = jobTitleFor(g, j, input.rank, deeds);
  const job: JobInstance = {
    index: j, title, family: RANK_FAMILY[input.rank], rankAtAdvancement: input.rank, level: input.level,
    skillIds: newSkills.map((s) => s.id), flavor: jobFlavor(g, j, title, deeds), seed,
  };
  return { job, newSkills, upgradedSkills };
}

// ---------------------------------------------------------------------------
// Known characters: the kit says what every job brings
// ---------------------------------------------------------------------------
function artsOfJob(kit: ArtKit, g: NameGenome, j: number, at: { rank: Rank; rankPower: number; level: number }, ultimatesOwned: number): SkillDef[] {
  const base = { genome: g, ...at, jobIndex: j };
  // level 1 is the basic attack and one move of their own; the first job's second move joins with the next job
  const waited = j === 1 && kit.jobs[0]![1] ? [firstJobMove(kit, g, 1, at)] : [];
  if (j === 0) return [firstJobMove(kit, g, 0, at)];
  const out = kit.jobs[j]!.map((m, i) => {
    const ultimate = i === 0 && j >= 4 && RANK_ULTIMATES[at.rank] > ultimatesOwned;
    const kind = ultimate ? 'ultimate' : artKind(m);
    const role: TemplateRole = ultimate ? (ultimatesOwned ? 'mythic' : 'ultimate') : 'branch';
    return artSkill(kit, m, { ...base, id: `${g.canonical}:j${j}:s${i + 1}`, kind, tier: tierFor(role), rarity: rarityFor(role, kind, at.rank, j) });
  });
  const r = RANK_INDEX[at.rank];
  const trait = j === 2 && r >= 1 ? kit.traits[0] : j === 4 && r >= 4 ? kit.traits[1] : undefined;
  if (trait) out.push(artTrait(trait, { ...base, id: `${g.canonical}:j${j}:s3`, rarity: rarityFor('passive', 'passive', at.rank, j) }));
  return [...waited, ...out];
}

/** The first job's moves: the signature they are born with (0), and the one that waits (1). */
function firstJobMove(kit: ArtKit, g: NameGenome, i: 0 | 1, at: { rank: Rank; rankPower: number; level: number }): SkillDef {
  const m = kit.jobs[0]![i]!, kind = artKind(m), role: TemplateRole = i ? 'branch' : 'signature';
  return artSkill(kit, m, { genome: g, ...at, jobIndex: 0, id: `${g.canonical}:j0:s${i + 1}`, kind, tier: tierFor(role), rarity: rarityFor(role, kind, at.rank, 0), budgetMult: i ? 1 : AWAKENING_BUDGET });
}

function forgeArts(kit: ArtKit, input: ForgeInput, j: number, deeds: DeedVector, previous: SkillDef[], seed: string): ForgeOutput {
  const g = input.genome;
  const newSkills = artsOfJob(kit, g, j, input, previous.filter((s) => s.kind === 'ultimate').length);
  if (j === 0 && !previous.some((s) => s.id.endsWith(':basic'))) newSkills.unshift(basicAttackFor(g, input.level, input.rank, input.rankPower));
  assignKeys(newSkills, previous);
  const upgradedSkills = j === 0 ? [] : previous.map((s) => upgradeSkill(s, { ...input, deeds }, new Rng(hash64(`${seed}:${s.id}`)), new Set()));
  const title = jobTitleFor(g, j, input.rank, deeds);
  return {
    job: { index: j, title, family: RANK_FAMILY[input.rank], rankAtAdvancement: input.rank, level: input.level, skillIds: newSkills.map((s) => s.id), flavor: jobFlavor(g, j, title, deeds), seed },
    newSkills, upgradedSkills,
  };
}

/**
 * Bring a stored character's skills up to this generation of the forge. Undefined when nothing is out of date.
 * A known character gets its own kit for every job it already holds; anyone else keeps their skills, without the waiting.
 */
export function renewSkills(genome: NameGenome, skills: readonly SkillDef[], at: { rank: Rank; rankPower: number; level: number; jobIndex: number }): SkillDef[] | undefined {
  const kit = artKitFor(genome);
  const own = (s: SkillDef): boolean => s.id.startsWith(`${genome.canonical}:`);
  // a kit whose moves were rewritten or reordered since this character learned them
  const moved = (s: SkillDef): boolean => !!kit && own(s) && s.kind !== 'passive' && !s.id.endsWith(':basic') && s.jobIndex >= (kit.from ?? 0) && !kit.jobs[s.jobIndex]?.some((m) => m.name === s.name);
  if (!skills.some((s) => (s.gen ?? 1) < SKILL_GEN || moved(s))) return undefined;
  if (kit && !kit.from) {
    const out: SkillDef[] = [];
    if (skills.some((s) => s.id.endsWith(':basic'))) out.push(basicAttackFor(genome, at.level, at.rank, at.rankPower));
    for (let j = 0; j <= Math.max(0, Math.min(5, at.jobIndex)); j++) out.push(...artsOfJob(kit, genome, j, at, out.filter((s) => s.kind === 'ultimate').length));
    // the first job's moves have long outgrown the awakening
    const grown = at.jobIndex > 0 ? out.map((s) => (s.jobIndex === 0 && !s.id.endsWith(':basic') ? regrowArt(kit, s, { genome, ...at }) ?? s : s)) : out;
    // a path with a single trait takes nothing away from somebody who had two
    const extra = skills.filter((s) => !own(s) || (s.kind === 'passive' && s.id.endsWith(':j4:s3') && at.jobIndex >= 4 && !out.some((o) => o.id === s.id)));
    assignKeys(grown, extra);
    return [...grown, ...extra];
  }
  return skills.map((s) => {
    if ((s.gen ?? 1) >= SKILL_GEN) return s;
    if (s.id.endsWith(':basic') || !own(s) || !canBeFree(s.kind, s.components)) return { ...s, gen: SKILL_GEN };
    const next = unbound(s);
    const out = balanceSkill(next, budgetFor(at.level, at.rank, at.rankPower, s.kind, next.components) * (at.jobIndex === 0 ? AWAKENING_BUDGET : 1));
    return { ...out, mpCost: 0, gen: SKILL_GEN, description: redescribe(s, out, genome) };
  });
}

// ---------------------------------------------------------------------------
// AI ideas → plan slots
// ---------------------------------------------------------------------------
function roleAccepts(role: TemplateRole, kind: SkillKind): boolean {
  return ROLE_KIND[role] === kind;
}

function assignIdeas(plan: TemplateRole[], raw: SkillIdea[], rank: Rank, ultimatesOwned: number): Pick[] {
  const pool = raw.slice(0, 8).map((r) => sanitizeIdea(r));
  const picks: Pick[] = plan.map((role) => ({ role }));
  // exact kind matches first, in plan order
  for (const p of picks) {
    const i = pool.findIndex((idea) => roleAccepts(p.role, idea.kind));
    if (i >= 0) p.idea = pool.splice(i, 1)[0];
  }
  // then any leftover idea fills an empty slot, coerced to that slot's kind
  for (const p of picks) {
    if (p.idea || !pool.length) continue;
    const i = pool.findIndex((idea) => idea.kind !== 'ultimate' || ROLE_KIND[p.role] === 'ultimate');
    const take = pool.splice(i >= 0 ? i : 0, 1)[0];
    p.idea = { ...take, kind: ROLE_KIND[p.role] };
  }
  void rank; void ultimatesOwned;
  return picks;
}

/** Should never happen (the word motif covers every role), but the forge never returns nothing. */
function emergencyIdea(role: TemplateRole, g: NameGenome): SkillIdea {
  const kind = ROLE_KIND[role];
  const mech = kind === 'passive' ? 'behavior: resolve, raising attack' : kind === 'utility' ? 'motion: dashes forward' : 'creates: spark; motion: fired fast';
  return sanitizeIdea({ name: `${g.display} ${role === 'ultimate' || role === 'mythic' ? 'Unbound' : 'Art'}`, kind, mechanics: parseMechanicString(mech), fantasy: '', description: '' });
}
