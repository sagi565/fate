// ============================================================================
// Idea compiler: SkillIdea (free text, from the motif library or the live AI)
// → SkillDef with EffectComponents, balanced to the Power Budget.
//
// The compiler is deliberately forgiving: unknown words fall back to sensible
// defaults, malformed input is sanitised, and the balancer guarantees the
// result is legal no matter how wild the idea is.
// ============================================================================
import {
  Rng, canBeFree, hash64,
  type BuffComp, type DashComp, type EffectComponent, type Element, type HealComp, type MeleeComp, type NameGenome,
  type ProjectileComp, type Rank, type SkillDef, type SkillIdea, type SkillKind, type SkillRarity, type SkillTier,
  type SkillStyleHint, type SkillVisual, type StatusApply, type SummonComp, type TerrainComp, type TransformComp, type VisualBase, type ZoneComp,
} from '@fate/shared';
import { balanceSkill, budgetFor, clamp, mpCostFor, round1 } from './budget';
import { originalize } from './canon';
import {
  BUFF_STATS, ELEMENT_WORDS, RE_BUFF, RE_DASH, RE_HEAL, RE_MELEE, RE_PARTY, RE_PROJECTILE, RE_SUMMON_BEHAVIOR,
  RE_STRONG_RANGED, RE_SUMMON_MOTION, RE_TERRAIN, RE_TRANSFORM, RE_ZONE_BEHAVIOR, RE_ZONE_NOUN, STATUS_BASE_MS, STATUS_POWER, STATUS_WORDS,
  SUMMON_BEHAVIOR, VISUALS, allMatches, earliestMatch, firstMatch,
} from './lexicon';
import { applySignature, fightingSignature, type FightingSignature } from './fighting';
import { sanitizeStyleHint, styleFor } from './style';
import { skillVisual } from './visual';

/** Generation of the forge's output; raise it when stored skills need rebuilding. */
export const SKILL_GEN = 3;

export type Mechanic = SkillIdea['mechanics'][number];
type CompType = EffectComponent['type'];

export interface CompileContext {
  genome: NameGenome;
  rank: Rank;
  rankPower: number;
  level: number;
  jobIndex: number;
  /** Stable id; defaults to `${canonical}:j${job}:x<hash>`. */
  id?: string;
  tier?: SkillTier;
  rarity?: SkillRarity;
  /** Preferred element when the idea doesn't name one. */
  element?: Element;
  /** Explicit budget (otherwise skillBudget(level, rank, rankPower, kind)). */
  budget?: number;
  /** Multiplier on the budget (e.g. 0.8 for the awakening signature). */
  budgetMult?: number;
  visual?: Partial<SkillVisual>;
  key?: string;
  seed?: string;
  /** Skill level 1..20 (default 1). */
  skillLevel?: number;
  /** Style hint (overrides the idea's own `style`). */
  style?: SkillStyleHint;
  /** Fighting signature override; null = do not reshape (default: the genome's). */
  signature?: FightingSignature | null;
  /** The spammable basic attack (no wind-up flourish). */
  basic?: boolean;
}

const KINDS: SkillKind[] = ['active', 'passive', 'ultimate', 'utility'];
const ELEMENTS: Element[] = ['none', 'fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit'];

// ---------------------------------------------------------------------------
// Sanitising arbitrary (AI) input
// ---------------------------------------------------------------------------
const str = (v: unknown, max = 200): string =>
  (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(', ') : '')
    .replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

const lower = (s: string) => s.toLowerCase().replace(/[^a-z0-9'é\s,-]/g, ' ').replace(/\s+/g, ' ').trim();

/** `protect`: words kept verbatim by the canon guard (the character's own name). */
export function sanitizeIdea(raw: unknown, protect: readonly string[] = []): SkillIdea {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const kindRaw = str(o.kind, 20).toLowerCase();
  const kind = (KINDS.includes(kindRaw as SkillKind) ? kindRaw : /ult/.test(kindRaw) ? 'ultimate' : /pass/.test(kindRaw) ? 'passive' : /util|move|support/.test(kindRaw) ? 'utility' : 'active') as SkillKind;
  const mechRaw = Array.isArray(o.mechanics) ? o.mechanics : o.mechanics && typeof o.mechanics === 'object' ? [o.mechanics] : typeof o.mechanics === 'string' ? parseMechanicString(o.mechanics) : [];
  const mechanics: Mechanic[] = [];
  for (const m of mechRaw.slice(0, 4)) {
    if (typeof m === 'string') { mechanics.push(...parseMechanicString(originalize(m, protect))); continue; }
    if (!m || typeof m !== 'object') continue;
    const r = m as Record<string, unknown>;
    const e: Mechanic = {};
    for (const k of ['creates', 'motion', 'behavior', 'onHit', 'target', 'element'] as const) { const v = originalize(str(r[k], 160), protect); if (v) e[k] = v; }
    if (Object.keys(e).length) mechanics.push(e);
  }
  // famous names are welcome, canonical moves are not: rename any source-IP term
  const name = cleanName(originalize(str(o.name, 60), protect)) || 'Nameless Art';
  const description = originalize(str(o.description, 220), protect);
  const fantasy = originalize(str(o.fantasy, 220), protect);
  if (!mechanics.length) mechanics.push({ creates: name.toLowerCase(), motion: lower(description || name) });
  const style = sanitizeStyleHint(o.style);
  return { name, fantasy, description, kind, mechanics: mechanics.slice(0, 3), ...(style ? { style } : {}) };
}

/** "creates: football; motion: kicked, bouncing | behavior: ..." → Mechanic[] */
export function parseMechanicString(s: string): Mechanic[] {
  return s.split('|').map((part) => {
    const m: Mechanic = {};
    for (const kv of part.split(';')) {
      const i = kv.indexOf(':');
      if (i < 0) continue;
      const k = kv.slice(0, i).trim().toLowerCase();
      const v = kv.slice(i + 1).trim();
      const key = k === 'onhit' || k === 'on hit' ? 'onHit' : k;
      if (v && (key === 'creates' || key === 'motion' || key === 'behavior' || key === 'onHit' || key === 'target' || key === 'element')) m[key] = v;
    }
    return m;
  }).filter((m) => Object.keys(m).length > 0);
}

function cleanName(s: string): string {
  const t = s.replace(/[^\p{L}\p{N}'’&\-\s:!.,]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 34);
  if (!t) return '';
  return t === t.toLowerCase() ? t.replace(/(^|\s)(\p{Ll})/gu, (_m, a: string, c: string) => a + c.toUpperCase()) : t;
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------
interface Txt { c: string; mo: string; be: string; oh: string; ta: string; el: string; all: string }
function texts(m: Mechanic): Txt {
  const c = lower(m.creates ?? ''), mo = lower(m.motion ?? ''), be = lower(m.behavior ?? ''), oh = lower(m.onHit ?? ''), ta = lower(m.target ?? ''), el = lower(m.element ?? '');
  return { c, mo, be, oh, ta, el, all: [c, mo, be, oh, ta].join(' ; ') };
}

const RE_EXPLICIT_THROW = /\b(thrown|throws?|lobbed|lobs?|tossed|toss|kicked|kicks?|shoots?|shot|fires?|fired|launch\w*|hurl\w*|sent|sends?|blasts?|spits?|spit|flung|flings?|flicked|flicks?|sprayed|sprays?)\b/;
const LIVING = /\b(animals?|balloon animals?|frogs?|toads?|rats?|scarabs?|piranhas?|locusts?|imps?|whelps?|thralls?|parrots?|gummy bears?|salamanders?|hornets?|wasps?|owls?|teammates?|heroes|players|tree|trees|sapling|saplings|treant|ent|plant|plants|flower|flowers|clone|clones|copy|copies|wolf|wolves|bear|bears|beast|beasts|dragon|dog|dogs|hound|hounds|bird|birds|bee|bees|spirit|spirits|ghost|ghosts|soldier|soldiers|knight|knights|golem|golems|minion|minions|army|crew|pirates|ninjas|zombies?|skeletons?|undead|bats?|spiders?|snakes?|fish|sharks?|cats?|lions?|tigers?|angels?|demons?|imps?|fairies|fairy|robots?|drones?|turrets?|totems?|scarecrows?|fans|teammates?|band|choir|mushrooms?|cactus|cacti|wisps?|familiar|pet|pets|puppets?|dolls?|snowmen|snowman|phoenix|unicorns?|horses?|ravens?|crows?|owls?|monkeys?|apes?|hydra|kraken|octopus|crabs?|ants?|swarm|legion|horde|grove|forest|squad|team|guards?|guardians?|soldiers?)\b/;

export function classify(m: Mechanic, kind: SkillKind): CompType {
  const t = texts(m);
  if (kind === 'passive') return 'buff';
  const actionText = `${t.mo} ${t.be}`;
  if (RE_TRANSFORM.test(actionText)) return 'transform';
  const livingCreated = LIVING.test(t.c);
  if (/\b(summons?|summoned|conjures?|spawns?|calls? forth|hatches|recruits?|deploys?)\b/.test(t.mo) && t.c) return 'summon';
  if ((RE_SUMMON_MOTION.test(t.mo) && (livingCreated || RE_SUMMON_BEHAVIOR.test(t.be))) || (RE_SUMMON_BEHAVIOR.test(t.be) && livingCreated)) return 'summon';
  if (RE_SUMMON_BEHAVIOR.test(t.be) && /\b(fights? beside|fights? for|follows? you|orbits? you|guards? you|minions?|companions?|turrets?|familiars?)\b/.test(t.be)) return 'summon';
  const hasObject = t.c.length > 0;
  // without a named object, only unmistakably ranged verbs make a projectile ("sweeps in an arc" is melee)
  const projVerb = RE_PROJECTILE.test(t.mo) && (hasObject ? !(RE_MELEE.test(t.mo) && !RE_EXPLICIT_THROW.test(t.mo)) : RE_STRONG_RANGED.test(t.mo));
  if (RE_DASH.test(t.mo) && (!projVerb || !hasObject)) return 'dash';
  if (RE_ZONE_BEHAVIOR.test(t.be) && !RE_SUMMON_BEHAVIOR.test(t.be)) return 'zone';
  if (projVerb && !(RE_ZONE_NOUN.test(t.c) && !/\b(rain|meteor|shower|volley|hail)\b/.test(`${t.mo} ${t.c}`) && !RE_EXPLICIT_THROW.test(t.mo))) return 'projectile';
  if (RE_TERRAIN.test(t.c) && !RE_ZONE_NOUN.test(t.c.replace(RE_TERRAIN, ''))) return 'terrain';
  if (RE_ZONE_NOUN.test(t.c) || RE_ZONE_BEHAVIOR.test(t.be) || RE_ZONE_BEHAVIOR.test(t.mo)) return 'zone';
  if (RE_HEAL.test(`${t.be} ${t.mo} ${t.ta}`)) return 'heal';
  if (RE_BUFF.test(`${t.be} ${t.mo}`) || (BUFF_STATS.some(([re]) => re.test(t.be)) && !RE_MELEE.test(t.mo))) return 'buff';
  if (RE_MELEE.test(t.mo) || RE_MELEE.test(t.be)) return 'melee';
  if (RE_DASH.test(t.mo)) return 'dash';
  return hasObject && !/\b(fist|fists|punch|claw|claws|blade|sword)\b/.test(t.c) ? 'projectile' : 'melee';
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------
const has = (re: RegExp, s: string) => re.test(s);

const NUMBER_WORDS: Record<string, number> = { one: 1, a: 1, two: 2, twin: 2, twins: 2, pair: 2, double: 2, both: 2, three: 3, trio: 3, triple: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
/** An explicit count in the text ("three footballs", "twin serpents"); ignores "three-headed". */
export function explicitCount(text: string): number | undefined {
  const m = /\b(two|twin|twins|pair|double|both|three|trio|triple|four|five|six|seven|eight|nine|ten)\b(?!-)/.exec(text);
  return m ? NUMBER_WORDS[m[1]] : undefined;
}

function visualFrom(text: string, fallback: VisualBase): VisualBase {
  return firstMatch(text, VISUALS) ?? fallback;
}

const ELEMENT_VISUAL: Record<Element, VisualBase> = {
  none: 'orb', fire: 'fireball', water: 'wave', earth: 'rock', wind: 'feather', lightning: 'bolt', ice: 'shard',
  light: 'star', dark: 'orb', nature: 'leaf', void: 'orb', metal: 'blade', spirit: 'orb',
};

const ZONE_VISUAL: Record<Element, VisualBase> = {
  none: 'ring', fire: 'flame', water: 'wave', earth: 'rock', wind: 'cloud', lightning: 'bolt', ice: 'shard',
  light: 'ring', dark: 'cloud', nature: 'leaf', void: 'orb', metal: 'blade', spirit: 'cloud',
};

function statuses(t: Txt, multiTick: boolean): StatusApply[] {
  const src = t.oh;
  if (!src) return [];
  const found = allMatches(src, STATUS_WORDS).slice(0, 2);
  const chance = /\b(always|guaranteed|certain|every|sure)\b/.test(src) ? 1 : /\b(may|might|chance|sometimes|occasionally|rarely|can)\b/.test(src) ? 0.25 : multiTick ? 0.3 : 0.45;
  const durMul = /\b(long|lasting|deep|heavy|deeply|prolonged)\b/.test(src) ? 1.5 : /\b(brief|briefly|short|quick)\b/.test(src) ? 0.6 : 1;
  return found.map((status) => {
    const s: StatusApply = { status, durationMs: Math.round(STATUS_BASE_MS[status] * durMul), chance };
    const p = STATUS_POWER[status];
    if (p !== undefined) s.power = p;
    return s;
  });
}

function buildProjectile(t: Txt, kind: SkillKind, el: Element, rng: Rng): ProjectileComp {
  // a named-but-unknown object ("rolling pin", "boot") flies as a neutral orb tinted by the element
  let visual = visualFrom(t.c, t.c ? 'orb' : visualFrom(t.mo, ELEMENT_VISUAL[el]));
  if (visual === 'flame') visual = 'fireball';
  if (visual === 'wall' || visual === 'crown') visual = 'rock';
  if (visual === 'tree') visual = 'leaf';
  const p: ProjectileComp = { type: 'projectile', visual, speed: 420, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 1100, size: 1, damagePct: 100 };
  const mod = `${t.mo} ${t.be} ${t.c}`;
  if (visual === 'beam' || has(/\b(beams?|lasers?|rays?)\b/, mod)) Object.assign(p, { speed: 1400, pierce: 4, lifetimeMs: 450, size: 1.2 });
  if (has(/\b(curv\w*|curl\w*|bend\w*|bent|swerv\w*|banana kick|free kick|hook\w*|spin(?:s|ning)? around|veer\w*)\b/, mod)) p.curve = rng.chance(0.5) ? 150 : -150;
  if (has(/\b(bounc\w*|ricochet\w*|rebound\w*|skip\w*|chain(?:s|ing)? between|pinball|chains?)\b/, mod)) { p.bounce = 2; if (visual === 'ball' || visual === 'rock') p.gravity = 600; }
  if (has(/\b(hom\w*|seek\w*|guided|track\w*|heat-seeking|follows? (?:the )?(?:target|enemy|foe)s?|hunts?)\b/, mod)) p.homing = 0.6;
  if (has(/\b(pierc\w*|through|penetrat\w*|skewer\w*|impal\w*|lances?|drill\w*|piercing)\b/, mod)) p.pierce = Math.max(p.pierce, 2);
  if (has(/\b(arc\w*|lob\w*|toss\w*|mortar|thrown high|parabol\w*|overhead|hurled? up|catapult\w*)\b/, mod)) { p.gravity = Math.max(p.gravity, 900); p.speed = 380; }
  if (has(/\b(heavy|huge|giant|big|massive|mega|colossal|great|enormous|titanic|oversized)\b/, mod)) { p.size = 1.8; p.speed *= 0.8; }
  if (has(/\b(tiny|small|needles?|mini|little|pellets?)\b/, mod)) { p.size = 0.7; p.speed *= 1.25; }
  if (has(/\b(fast|rapid|swift|bullet|blazing|rocket|speeding|supersonic|lightning-fast|quick|snap\w*)\b/, t.mo)) p.speed *= 1.5;
  if (has(/\b(slow(?:ly)?|drift\w*|float\w*|lazy|lazily|hover\w*|wobbl\w*)\b/, t.mo)) { p.speed *= 0.55; p.lifetimeMs *= 1.6; }
  if (has(/\b(split\w*|scatter\w*|shatter\w*|cluster|bursts? into|fragment\w*|breaks? into|explod\w* into)\b/, mod)) p.splitOnHit = 3;
  const fan = has(/\b(fan|spread|volley|barrage|flurry|multi\w*|many|shower\w*|storm of|hail|dozens?|hundreds?|thousands?|swarm of)\b/, mod);
  const rain = has(/\b(rains?(?: down)?|falls?|falling|from above|from the sky|meteor shower|downpour|skyfall)\b/, mod);
  if (fan) { p.count = 5; p.spreadDeg = 30; }
  if (rain) { p.count = Math.max(p.count, 6); p.spreadDeg = 70; p.gravity = Math.max(p.gravity, 600); }
  if (rain && has(/\b(giant|huge|massive|colossal|enormous|single)\b/, mod) && !fan) p.count = 1;
  const n = explicitCount(mod);
  if (n !== undefined && n > 1) { p.count = n; p.spreadDeg = Math.max(p.spreadDeg, n === 2 ? 10 : 18); }
  else if (p.count === 1 && !fan && !rain && t.c && isPluralPhrase(t.c.split(/[,;]/)[0])) { p.count = 3; p.spreadDeg = 16; }
  if (has(/\b(boomerang|returns?|comes back|spiral\w*)\b/, mod)) p.curve = p.curve || 220;
  if (kind === 'ultimate') { p.count = Math.max(p.count, 3); p.spreadDeg = Math.max(p.spreadDeg, 24); p.size *= 1.4; p.lifetimeMs *= 1.2; }
  const st = statuses(t, false);
  if (st.length) p.onHit = st;
  return p;
}

function buildMelee(t: Txt, kind: SkillKind, el: Element): MeleeComp {
  const mod = `${t.mo} ${t.be} ${t.c}`;
  const fallback: VisualBase = has(/\b(punch\w*|fist\w*|jab\w*|uppercut\w*|pummel\w*|knuckle\w*|palm\w*|smash\w*|headbutt\w*|elbow\w*)\b/, mod) ? 'fist'
    : has(/\b(whip\w*|lash\w*|vine\w*|tendril\w*)\b/, mod) ? 'vine'
    : has(/\b(sword\w*|blade\w*|katana|stab\w*|thrust\w*)\b/, mod) ? 'blade'
    : has(/\b(bite\w*|chomp\w*|fang\w*)\b/, mod) ? 'beast' : 'slash';
  let visual = visualFrom(t.c, fallback);
  if (visual === 'tree') visual = 'vine';
  const m: MeleeComp = { type: 'melee', visual, range: 60, width: 50, hits: 1, damagePct: 100, knockback: 120, lunge: 0 };
  if (has(/\b(combo|flurry|rapid|barrage|multi\w*|frenzy|series|chain of|double|onslaught|rush of)\b/, mod)) m.hits = /\bdouble\b/.test(mod) ? 2 : 3;
  if (has(/\b(thousand|hundred|gatling|machine-gun|endless)\b/, mod)) m.hits = 6;
  if (has(/\b(wide|sweep\w*|cleav\w*|spin\w*|whirl\w*|arc|around|circle|360|cyclone|tornado)\b/, mod)) { m.width = 120; m.range = 80; }
  if (has(/\b(long|whip\w*|lash\w*|reach\w*|vine\w*|chain\w*|tendril\w*|extend\w*|stretch\w*|rubber|spear\w*|pole\w*|lance\w*)\b/, mod)) m.range = 150;
  if (has(/\b(lung\w*|leap\w*|charg\w*|jump\w*|div\w*|pounc\w*|flying)\b/, mod)) m.lunge = 90;
  if (has(/\b(knockback|knocks? back|push\w*|sends? (?:them )?flying|launch\w*|smash\w*|home run|blasts? back|shov\w*|repel\w*|slam\w*)\b/, `${mod} ${t.oh}`)) m.knockback = 280;
  if (kind === 'ultimate') { m.hits = Math.max(m.hits, 3); m.width = Math.max(m.width, 160); m.range = Math.max(m.range, 120); }
  const st = statuses(t, false);
  if (st.length) m.onHit = st;
  void el;
  return m;
}

function buildZone(t: Txt, kind: SkillKind, el: Element): ZoneComp {
  const mod = `${t.c} ${t.mo} ${t.be} ${t.ta}`;
  const z: ZoneComp = { type: 'zone', visual: visualFrom(t.c, ZONE_VISUAL[el]), radius: 80, durationMs: 3000, tickMs: 500, damagePct: 30, healPct: 0, slowPct: 0, placement: 'front' };
  if (z.visual === 'fireball') z.visual = 'flame';
  if (has(/\b(around you|self|aura|surround\w*|centered on you|beneath you|your feet|around the caster|radiates?|halo)\b/, mod)) z.placement = 'self';
  else if (has(/\b(on (?:the )?targets?|at (?:the )?enem\w*|under (?:the )?(?:enemy|foe|target)s?|on (?:an )?enemy|marked|from above|on foes)\b/, mod)) z.placement = 'target';
  if (has(/\b(big|huge|wide|vast|massive|giant|enormous|sprawling|whole|entire)\b/, mod)) z.radius = 140;
  if (has(/\b(traps?|peels?|mines?|puddles?|spot|patch|snares?|small|tiny)\b/, mod)) Object.assign(z, { radius: 40, durationMs: 8000, tickMs: 1000 });
  if (has(/\b(linger\w*|long|persist\w*|slowly|lasting|stays?|remains?)\b/, mod)) z.durationMs = Math.max(z.durationMs, 6000);
  const healing = RE_HEAL.test(mod) || has(/\b(healing|springs?|fountains?|feasts?|banquet|sanctuar\w*|gardens?|campfire|bonfire|blessing)\b/, t.c);
  if (healing) { z.healPct = 2; if (!has(/\b(damag\w*|hurt\w*|burn\w*|scorch\w*|harm\w*|attack\w*|strik\w*|shred\w*|explod\w*|smite\w*|enemies take)\b/, `${mod} ${t.oh}`)) z.damagePct = 0; }
  if (has(/\b(sticky|mud|muddy|swamp|slow\w*|syrup|honey|tar|ice|icy|frost\w*|snow\w*|quicksand|gravity|molasses|glue|web\w*|peels?|slippery)\b/, `${mod} ${t.oh}`)) z.slowPct = 35;
  if (kind === 'ultimate') { z.radius *= 1.6; z.durationMs *= 1.3; }
  const st = statuses(t, true);
  if (st.length) z.onHit = st;
  return z;
}

function buildSummon(t: Txt, kind: SkillKind, el: Element): SummonComp {
  const behavior = earliestMatch(t.be, SUMMON_BEHAVIOR) ?? earliestMatch(t.mo, SUMMON_BEHAVIOR) ?? 'melee';
  let visual = visualFrom(t.c, 'orb');
  if (has(/\b(clones?|copies|copy|doubles?|illusions?|afterimages?|shadow (?:self|selves))\b/, t.c)) visual = 'clone';
  const s: SummonComp = { type: 'summon', visual, count: 1, durationMs: 12000, behavior, hpPct: 30, powerPct: 40, actionMs: 1000 };
  const pl = `${t.c} ${t.mo}`;
  const n = explicitCount(t.c);
  if (n !== undefined) s.count = n;
  else if (has(/\b(army|swarm|horde|legion|pack|flock|grove|forest|squad|team|several|many|multiple|crew|band|choir|garden|orchard|colony|hive|troupe|school|herd|brood|host)\b/, pl)) s.count = 3;
  else if (visual === 'clone' && /\b(clones|copies|doubles|selves|afterimages|illusions)\b/.test(t.c)) s.count = 2;
  else if (isPluralPhrase(t.c.split(/[,;]/)[0])) s.count = 3;
  if (behavior === 'wall' || behavior === 'taunt') Object.assign(s, { hpPct: 80, actionMs: 1500 });
  if (behavior === 'bomber') Object.assign(s, { durationMs: 6000, actionMs: 1500, powerPct: 80 });
  if (behavior === 'orbit') s.actionMs = 700;
  if (behavior === 'healer') Object.assign(s, { powerPct: 3, actionMs: 2000 });
  if (behavior === 'shooter' || behavior === 'orbit' || behavior === 'bomber') {
    const after = /\b(?:shoots?|throws?|spits?|fires?|lobs?|launches|pelts? (?:enemies |foes )?with|sings?|plays?|rains?)\b(.*)$/.exec(t.be)?.[1] ?? '';
    const dflt: VisualBase = visual === 'plant' ? 'seed' : visual === 'tree' ? 'leaf' : visual === 'clone' ? 'shuriken' : ELEMENT_VISUAL[el];
    let av = visualFrom(after, dflt);
    if (av === 'flame') av = 'fireball';
    s.attackVisual = av;
  }
  if (has(/\b(heavy|huge|giant|ancient|elder|great|colossal|titan)\b/, pl)) { s.hpPct *= 1.5; s.actionMs *= 1.3; }
  if (kind === 'ultimate') { s.count = Math.min(8, s.count + 1); s.durationMs *= 1.4; }
  return s;
}

function buildDash(t: Txt, kind: SkillKind, el: Element): DashComp {
  const mod = `${t.mo} ${t.be} ${t.c}`;
  const fb: VisualBase = el === 'fire' ? 'flame' : el === 'lightning' ? 'bolt' : el === 'wind' ? 'feather' : el === 'dark' || el === 'void' ? 'cloud' : el === 'water' ? 'wave' : el === 'nature' ? 'leaf' : el === 'light' ? 'star' : el === 'spirit' ? 'orb' : el === 'ice' ? 'shard' : 'slash';
  const d: DashComp = { type: 'dash', visual: visualFrom(t.c, fb), distance: 160, iframesMs: 200, damagePct: 60, passThrough: true };
  if (has(/\b(teleport\w*|blink\w*|warp\w*|vanish\w*|flash ?step\w*|phase\w*|shadow ?step\w*)\b/, mod)) Object.assign(d, { distance: 220, iframesMs: 300, damagePct: 30 });
  if (has(/\b(long|far|great|across|cross-map|leap\w*)\b/, mod)) d.distance = 260;
  if (has(/\b(short|hop\w*|sidestep\w*|quick step)\b/, mod)) d.distance = 110;
  if (has(/\b(tackl\w*|ram\w*|crash\w* into|shoulder\w*|body ?slam\w*|bash\w*|bulldoz\w*)\b/, mod)) d.passThrough = false;
  if (kind === 'ultimate') { d.distance = 320; d.iframesMs = 600; }
  const st = statuses(t, false);
  if (st.length) d.onHit = st;
  return d;
}

const ELEMENT_STAT: Record<Element, BuffComp['stat']> = {
  none: 'atk', fire: 'atk', water: 'regen', earth: 'def', wind: 'speed', lightning: 'crit', ice: 'def', light: 'regen',
  dark: 'lifesteal', nature: 'regen', void: 'crit', metal: 'def', spirit: 'mpregen',
};

function buffTarget(t: Txt): 'self' | 'party' {
  return RE_PARTY.test(`${t.ta} ${t.be}`) ? 'party' : 'self';
}

function buildBuffs(t: Txt, kind: SkillKind, el: Element): BuffComp[] {
  const stats = allMatches(`${t.be} ${t.mo} ${t.c} ${t.ta}`, BUFF_STATS).slice(0, 2);
  if (!stats.length) stats.push(ELEMENT_STAT[el]);
  const target = buffTarget(t);
  return stats.map((stat) => ({ type: 'buff', target, stat, pct: 20, durationMs: kind === 'passive' ? 0 : 10000 }));
}

function buildHeal(t: Txt, el: Element): HealComp {
  return { type: 'heal', target: buffTarget(t), pct: 15, visual: visualFrom(t.c, el === 'nature' ? 'leaf' : el === 'water' ? 'bubble' : 'ring') };
}

function buildTransform(t: Txt, kind: SkillKind, el: Element): TransformComp {
  const mod = `${t.c} ${t.mo} ${t.be}`;
  const tr: TransformComp = { type: 'transform', visual: visualFrom(t.c, visualFrom(t.mo, el === 'nature' ? 'tree' : 'beast')), durationMs: 12000, atkPct: 30, defPct: 20, sizeMult: 1.25 };
  if (has(/\b(giant|huge|titan\w*|colossal|enormous|massive|towering|kaiju|great)\b/, mod)) tr.sizeMult = 1.8;
  if (has(/\b(tiny|small|mini|little|shrinks?)\b/, mod)) tr.sizeMult = 0.75;
  if (kind === 'ultimate') tr.durationMs = 18000;
  return tr;
}

function buildTerrain(t: Txt, el: Element): TerrainComp {
  const shape: TerrainComp['shape'] = has(/\b(platforms?|bridges?|stairs?|ledges?|steps?)\b/, t.c) ? 'platform'
    : has(/\b(spikes?|thorns?|stakes?|icicles?|stalagmites?|spears?)\b/, t.c) ? 'spikes'
    : has(/\b(vines?|roots?|brambles?|tendrils?|hedges?)\b/, t.c) ? 'vines' : 'wall';
  const fb: VisualBase = shape === 'spikes' ? 'spike' : shape === 'vines' ? 'vine' : el === 'ice' ? 'shard' : el === 'nature' ? 'tree' : 'wall';
  const w = { wall: 32, platform: 96, spikes: 120, vines: 120 }[shape];
  return { type: 'terrain', visual: visualFrom(t.c, fb), shape, width: w, durationMs: 6000, damagePct: shape === 'spikes' ? 25 : shape === 'vines' ? 10 : 0 };
}

function buildComponents(m: Mechanic, kind: SkillKind, el: Element, rng: Rng): EffectComponent[] {
  const t = texts(m);
  const type = classify(m, kind);
  switch (type) {
    case 'spell': // never made from words
    case 'projectile': return [buildProjectile(t, kind, el, rng)];
    case 'melee': return [buildMelee(t, kind, el)];
    case 'zone': return [buildZone(t, kind, el)];
    case 'summon': return [buildSummon(t, kind, el)];
    case 'dash': return [buildDash(t, kind, el)];
    case 'buff': return buildBuffs(t, kind, el);
    case 'heal': return [buildHeal(t, el)];
    case 'transform': return [buildTransform(t, kind, el)];
    case 'terrain': return [buildTerrain(t, el)];
  }
}

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------
const TYPE_CD: Record<CompType, number> = { spell: 3000, projectile: 3000, melee: 2200, zone: 8000, summon: 16000, dash: 4000, buff: 20000, heal: 12000, transform: 45000, terrain: 10000 };
const TYPE_CAST: Record<CompType, number> = { spell: 100, projectile: 250, melee: 150, zone: 450, summon: 600, dash: 0, buff: 300, heal: 400, transform: 700, terrain: 400 };

function timing(kind: SkillKind, comps: EffectComponent[]): { cooldownMs: number; castMs: number } {
  if (kind === 'passive') return { cooldownMs: 0, castMs: 0 };
  let cd = Math.max(...comps.map((c) => TYPE_CD[c.type]));
  if (comps.length > 1) cd *= 1.2;
  if (kind === 'utility') cd = Math.max(cd * 1.2, 5000);
  if (kind === 'ultimate') cd = Math.max(40000, cd * 1.5);
  const cast = Math.max(...comps.map((c) => TYPE_CAST[c.type])) + (kind === 'ultimate' ? 500 : 0);
  return { cooldownMs: Math.round(cd), castMs: cast };
}

// ---------------------------------------------------------------------------
// Element resolution
// ---------------------------------------------------------------------------
export function resolveElement(idea: SkillIdea, ctx: CompileContext): Element {
  for (const m of idea.mechanics) {
    const e = lower(m.element ?? '');
    if (ELEMENTS.includes(e as Element)) return e as Element;
    const fromWord = e ? firstMatch(e, ELEMENT_WORDS) : undefined;
    if (fromWord) return fromWord;
  }
  // A created SUBSTANCE (fireball, icicle, lightning, water, leaves, stone) decides the element;
  // flavour words (shadow clone, holy halo, spirit wolf) only colour it when nothing else does.
  const SUBSTANCE: Element[] = ['fire', 'ice', 'lightning', 'water', 'nature', 'earth'];
  let flavour: Element | undefined;
  for (const m of idea.mechanics) {
    const fromCreates = earliestMatch(lower(m.creates ?? ''), ELEMENT_WORDS);
    if (fromCreates && SUBSTANCE.includes(fromCreates)) return fromCreates;
    flavour ??= fromCreates;
  }
  return ctx.element ?? flavour ?? ctx.genome.elements[0] ?? 'none';
}

// ---------------------------------------------------------------------------
// Description
// ---------------------------------------------------------------------------
const VERBS: [RegExp, string][] = [
  [/\bkick/, 'Kicks'], [/\b(throw|thrown|hurl|fling|flung|toss)/, 'Throws'], [/\blob/, 'Lobs'], [/\bspit/, 'Spits'],
  [/\b(fire|fired|shoot|shot)/, 'Fires'], [/\bflick/, 'Flicks'], [/\b(rain|fall)/, 'Rains down'], [/\bbowl/, 'Bowls'],
  [/\bbeam|laser|ray/, 'Fires'], [/\bblast/, 'Blasts'], [/\bsend/, 'Sends'], [/\brelease/, 'Releases'],
];
const MELEE_VERBS: [RegExp, string][] = [
  [/\bslash|cut|slice/, 'Slashes'], [/\bpunch|jab|uppercut|pummel/, 'Punches'], [/\bsmash|slam|stomp|crush/, 'Smashes'],
  [/\bwhip|lash/, 'Lashes out'], [/\bbite|chomp/, 'Bites'], [/\bclaw|rend|maul/, 'Rakes'], [/\bstab|thrust/, 'Stabs'],
  [/\bsweep|spin|whirl/, 'Sweeps'], [/\bcleave|chop/, 'Cleaves'], [/\bbash|headbutt|bonk/, 'Bashes'], [/\bkick/, 'Kicks'],
];
const BEHAVIOR_PHRASE: Record<SummonComp['behavior'], string> = {
  shooter: 'shoot at foes', melee: 'fight beside you', healer: 'heal you', wall: 'hold the line', orbit: 'orbit you, striking foes',
  bomber: 'rush in and explode', taunt: 'draw enemy attacks',
};
const BEHAVIOR_SINGULAR: Record<SummonComp['behavior'], string> = {
  shooter: 'shoots at foes', melee: 'fights beside you', healer: 'heals you', wall: 'holds the line', orbit: 'orbits you, striking foes',
  bomber: 'rushes in and explodes', taunt: 'draws enemy attacks',
};
const STAT_LABEL: Record<BuffComp['stat'], string> = { atk: 'ATK', def: 'DEF', speed: 'speed', crit: 'crit', regen: 'HP regen', lifesteal: 'lifesteal', mpregen: 'MP regen', jump: 'jump' };

const PLURAL_LEAD = /^(two|three|four|five|six|seven|eight|nine|ten|twin|many|several|some|countless)\b/;

function noun(creates: string | undefined, fallback: string): string {
  const n = lower(creates ?? '').replace(/^(?:a|an|the)\s+/, '').split(/[,;]/)[0].split(' ').slice(0, 6).join(' ');
  return n || fallback;
}
function pluralWord(w: string): string {
  if (/(?:kunai|shuriken|sushi|fish|sheep|deer|samurai|moose|series|species|ninja|candy|gold|bread|ice|light)$/.test(w)) return w;
  if (/(?:ss|sh|ch|x|z)$/.test(w)) return w + 'es';
  if (/s$/.test(w)) return w;
  if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + 'ies';
  if (/(?:leaf|loaf|wolf|half|shelf|thief)$/.test(w)) return w.slice(0, -1) + 'ves';
  if (/knife$/.test(w)) return w.slice(0, -2) + 'ves';
  return w + 's';
}
const article = (phrase: string) => (/^[aeiou]/.test(phrase) ? 'an' : 'a');
const UNCOUNTABLE = /^(sushi|candy|smoke|fog|mist|fire|ice|light|sand|honey|ink|acid|venom|blood|water|steam|dust|ash|gold|money|rain|lightning|thunder|energy|chakra|ki|mana|darkness|music|food|oil|juice|coffee|tea|chocolate|caramel|paint|silk|web|lava|magma|frost|snow|hail|wind|air|death|light)$/;
function headNoun(phrase: string): string {
  const head = phrase.split(' of ')[0].split(' ');
  return head[head.length - 1] ?? '';
}
export function isPluralPhrase(phrase: string): boolean {
  if (PLURAL_LEAD.test(phrase)) return true;
  const h = headNoun(phrase);
  return (/[^s]s$/.test(h) && !/(?:us|is|ss)$/.test(h)) || /(?:ves|ies|ses|xes|ches|shes)$/.test(h) || /^(people|feet|teeth|mice|geese|children)$/.test(h);
}
/** "a football", "3 footballs", "two afterimage clones", "a grove of fighting trees". */
function counted(n: number, phrase: string): string {
  if (PLURAL_LEAD.test(phrase)) return phrase;
  const plural = isPluralPhrase(phrase);
  const uncountable = UNCOUNTABLE.test(headNoun(phrase));
  if (phrase.includes(' of ') || plural || uncountable) {
    const base = plural || uncountable ? phrase : `${article(phrase)} ${phrase}`;
    return n > 1 && !plural ? `${base} (×${n})` : n > 1 ? `${n} ${phrase.replace(/^(?:many|several|some)\s+/, '')}`.replace(/^(\d+) (\d+)/, '$1') : base;
  }
  if (n === 1) return `${article(phrase)} ${phrase}`;
  const words = phrase.split(' ');
  words[words.length - 1] = pluralWord(words[words.length - 1]);
  return `${n} ${words.join(' ')}`;
}
const sec = (ms: number) => `${round1(ms / 1000)}s`;

function statusText(l?: StatusApply[]): string {
  if (!l?.length) return '';
  return '; ' + l.map((s) => `${Math.round(s.chance * 100)}% to ${s.status} (${sec(s.durationMs)})`).join(', ');
}

function transformNoun(m: Mechanic): string {
  const src = lower(m.motion ?? '');
  const x = /(?:transforms? into|becomes?|turns? into|takes? the form of)\s+(.*)$/.exec(src)?.[1] ?? lower(m.creates ?? '');
  const p = x.split(/[,;]/)[0].split(' ').slice(0, 7).join(' ');
  return p || 'something greater';
}

export function describe(comps: EffectComponent[], mechs: Mechanic[], kind: SkillKind): string {
  const parts = comps.map((c, i) => {
    const m = mechs[Math.min(i, mechs.length - 1)] ?? {};
    const mo = lower(`${m.motion ?? ''} ${m.behavior ?? ''}`);
    switch (c.type) {
      case 'spell': return `Strikes for ${c.blows > 1 ? `up to ${c.blows}×` : ''}${c.damagePct}%${c.crowd > 3 ? ', everyone it touches' : ''}${c.knockback > 200 ? ', knocking foes back' : c.knockback < -40 ? ', pulling foes in' : ''}${statusText(c.onHit)}`;
      case 'projectile': {
        const verb = VERBS.find(([re]) => re.test(mo))?.[1] ?? 'Launches';
        const thing = noun(m.creates, c.visual).replace(/^(?:rain|shower|storm|barrage|volley|hail) of /, '');
        const tr: string[] = [];
        if (c.curve) tr.push('curving');
        if (c.bounce) tr.push(`bouncing ${c.bounce}×`);
        if (c.pierce) tr.push(`piercing ${c.pierce}`);
        if (c.homing) tr.push('homing');
        if (c.splitOnHit) tr.push(`splits into ${c.splitOnHit}`);
        return `${verb} ${counted(c.count, thing)}${tr.length ? ` (${tr.join(', ')})` : ''} for ${c.damagePct}%${statusText(c.onHit)}`;
      }
      case 'melee': {
        const verb = MELEE_VERBS.find(([re]) => re.test(mo))?.[1] ?? 'Strikes';
        return `${verb}${c.width > 100 ? ' in a wide arc' : ''}${c.range > 120 ? ' at long reach' : ''} for ${c.hits > 1 ? `${c.hits}×` : ''}${c.damagePct}%${c.knockback > 200 ? ', knocking foes back' : ''}${statusText(c.onHit)}`;
      }
      case 'zone': {
        const fx: string[] = [];
        if (c.damagePct) fx.push(`${c.damagePct}% per ${sec(c.tickMs)}`);
        if (c.healPct) fx.push(`heals ${c.healPct}% HP per ${sec(c.tickMs)}`);
        if (c.slowPct) fx.push(`slows ${c.slowPct}%`);
        const where = c.placement === 'self' ? 'around you' : c.placement === 'target' ? 'on the target' : 'ahead';
        return `Leaves ${counted(1, noun(m.creates, c.visual))} ${where} for ${sec(c.durationMs)}: ${fx.join(', ')}${statusText(c.onHit)}`;
      }
      case 'summon':
        return `Summons ${counted(c.count, noun(m.creates, c.visual))} that ${c.count > 1 || isPluralPhrase(noun(m.creates, '')) ? BEHAVIOR_PHRASE[c.behavior] : BEHAVIOR_SINGULAR[c.behavior]} for ${sec(c.durationMs)} (${c.powerPct}%${c.behavior === 'healer' ? ' HP' : ''} per ${sec(c.actionMs)})`;
      case 'dash':
        return `Dashes ${c.distance}px${c.damagePct ? `, hitting for ${c.damagePct}%` : ''}${c.iframesMs >= 200 ? `, untouchable ${sec(c.iframesMs)}` : ''}${statusText(c.onHit)}`;
      case 'buff':
        return kind === 'passive' ? `Permanently +${c.pct}% ${STAT_LABEL[c.stat]}${c.target === 'party' ? ' for your party' : ''}`
          : `+${c.pct}% ${STAT_LABEL[c.stat]}${c.target === 'party' ? ' to your party' : ''} for ${sec(c.durationMs)}`;
      case 'heal':
        return `Restores ${c.pct}% HP${c.target === 'party' ? ' to your party' : ''}`;
      case 'transform':
        return `Become ${transformNoun(m)} for ${sec(c.durationMs)} (+${c.atkPct}% ATK, +${c.defPct}% DEF)`;
      case 'terrain':
        return `Raises ${counted(1, noun(m.creates, c.shape))} for ${sec(c.durationMs)}${c.damagePct ? ` (${c.damagePct}% on touch)` : ''}`;
    }
  });
  // merge consecutive buffs into one sentence
  return parts.join('. ').replace(/\. \+/g, ', +').replace(/\. Permanently \+/g, ', +').slice(0, 300) + '.';
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------
/** The character's own name is never renamed by the canon guard. */
function nameWords(g: NameGenome): string[] {
  const d = g.display ?? '';
  return [d, g.canonical ?? '', ...d.split(/\s+/)].filter(Boolean);
}

const FREE_MECH = new Map<string, boolean>();
/** Would a mechanic string come out as a free attack (no cooldown)? */
export function isFreeMech(mech: string): boolean {
  let v = FREE_MECH.get(mech);
  if (v === undefined) {
    const comps = parseMechanicString(mech).flatMap((m) => buildComponents(m, 'active', 'none', new Rng(mech)));
    v = canBeFree('active', comps.slice(0, 3));
    FREE_MECH.set(mech, v);
  }
  return v;
}

const RARITIES: SkillRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
export function defaultRarity(kind: SkillKind, tier: SkillTier, rank: Rank): SkillRarity {
  const base = tier === 'signature' ? 2 : tier === 'mutation' ? 2 : tier === 'awakened' ? 4 : tier === 'fusion' ? 3 : 1;
  const k = kind === 'ultimate' ? 2 : kind === 'passive' ? 0 : 0;
  const r = { E: 0, D: 0, C: 0, B: 1, A: 1, S: 2 }[rank];
  return RARITIES[Math.min(5, base + k + r)];
}

export function compileIdea(rawIdea: SkillIdea, ctx: CompileContext): SkillDef {
  const g = ctx.genome;
  const idea = sanitizeIdea(rawIdea, nameWords(g));
  const kind = idea.kind;
  const name = cleanName(idea.name.replace(/\{name\}/gi, g.display)) || 'Nameless Art';
  const seed = ctx.seed ?? hash64(`${g.seed}:${ctx.jobIndex}:${name}`);
  const rng = new Rng(seed);
  const element = resolveElement(idea, ctx);

  let comps: EffectComponent[] = [];
  for (const m of idea.mechanics) comps.push(...buildComponents(m, kind, element, rng));
  if (kind === 'passive') comps = comps.filter((c) => c.type === 'buff').slice(0, 2);
  if (!comps.length) comps = kind === 'passive' ? [{ type: 'buff', target: 'self', stat: ELEMENT_STAT[element], pct: 10, durationMs: 0 }] : [buildProjectile(texts({ creates: idea.name }), kind, element, rng)];
  comps = comps.slice(0, 3);

  const text = lower(`${idea.name} ${idea.mechanics.map((m) => Object.values(m).join(' ')).join(' ')}`);
  let { cooldownMs, castMs } = timing(kind, comps);
  // how THIS name fights reshapes the template (style only: the balancer re-tunes power below)
  const sig = ctx.signature === undefined ? fightingSignature(g) : ctx.signature;
  if (sig) {
    const shaped = applySignature(comps, { cooldownMs, castMs }, kind, sig, seed, { count: explicitCount(text) !== undefined || !!ctx.basic, basic: !!ctx.basic });
    comps = shaped.comps; cooldownMs = shaped.cooldownMs; castMs = shaped.castMs;
  }
  const tier = ctx.tier ?? 'branch';
  // an attack waits for nothing but the swing itself
  const free = !ctx.basic && canBeFree(kind, comps);
  if (free) { cooldownMs = 0; castMs = Math.min(castMs, 320); }
  const budget = (ctx.budget ?? budgetFor(ctx.level, ctx.rank, ctx.rankPower, kind, free ? comps : [])) * (ctx.budgetMult ?? 1);

  const draft: SkillDef = {
    id: ctx.id ?? `${g.canonical}:j${ctx.jobIndex}:x${seed.slice(0, 6)}`,
    name,
    description: '',
    fantasy: idea.fantasy || idea.description || '',
    kind, tier,
    rarity: ctx.rarity ?? defaultRarity(kind, tier, ctx.rank),
    element,
    jobIndex: ctx.jobIndex,
    level: clamp(Math.round(ctx.skillLevel ?? 1), 1, 20),
    cooldownMs, mpCost: 0, castMs,
    components: comps,
    visual: skillVisual(g.palette, element, text, comps, ctx.visual),
    budget, cost: 0,
    ...(ctx.key ? { key: ctx.key } : {}),
  };
  const balanced = balanceSkill(draft, budget);
  balanced.mpCost = free ? 0 : mpCostFor(kind, balanced.cost);
  balanced.gen = SKILL_GEN;
  balanced.description = describe(balanced.components, idea.mechanics, kind);
  const style = styleFor({
    comps: balanced.components, text, kind, element, genome: g, seed: balanced.id,
    hint: { ...(idea.style ?? {}), ...(ctx.style ?? {}) }, basic: ctx.basic,
  });
  balanced.visual = { ...balanced.visual, ...style };
  return balanced;
}
