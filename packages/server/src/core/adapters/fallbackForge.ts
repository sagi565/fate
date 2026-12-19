// Procedural stand-in for @fate/skill-forge (used only if that package fails to load).
// Produces modest, name-flavoured skills so the server is always playable.
import {
  ADVANCEMENT_LEVELS, RANK_BUDGET, RANKS, RANK_INDEX, REVIEW_THRESHOLDS, REVIEW_WEIGHTS, Rng,
  type AdvancementReview, type Appearance, type DeedLedger, type DeedVector, type EffectComponent, type ForgeInput,
  type ForgeOutput, type JobInstance, type NameGenome, type Rank, type ReviewInput, type SkillDef, type SkillIdea, type VisualBase,
} from '@fate/shared';

const WEAPON_VISUAL: Record<Appearance['weapon'], VisualBase> = {
  none: 'fist', staff: 'orb', sword: 'slash', fists: 'fist', shuriken: 'shuriken', bow: 'arrow', scythe: 'slash',
  ball: 'ball', pan: 'pan', claws: 'slash', book: 'book', hammer: 'rock',
};
const RANGED = new Set<Appearance['weapon']>(['staff', 'shuriken', 'bow', 'ball', 'book']);

function visualOf(g: NameGenome): SkillDef['visual'] {
  return { primary: g.palette.primary, secondary: g.palette.secondary, glow: g.palette.glow, particle: 'sparks', sfx: 'whoosh' };
}

export function fallbackBasicAttack(g: NameGenome): SkillDef {
  const w = g.appearance.weapon;
  const v = WEAPON_VISUAL[w];
  const comp: EffectComponent = RANGED.has(w)
    ? { type: 'projectile', visual: v, speed: 460, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 650, size: 1, damagePct: 95 }
    : { type: 'melee', visual: v, range: 52, width: 44, hits: 1, damagePct: 110, knockback: 14, lunge: 0 };
  return {
    id: `${g.canonical}:basic`, name: 'Strike', description: 'A basic attack.', fantasy: '', kind: 'active', tier: 'signature',
    rarity: 'common', element: g.elements[0] ?? 'none', jobIndex: 0, level: 1, cooldownMs: 420, mpCost: 0, castMs: 0,
    components: [comp], visual: { ...visualOf(g), sfx: RANGED.has(w) ? 'whoosh' : 'slash' }, budget: 100, cost: 100, key: 'Z',
  };
}

const TITLES = ['Novice', 'Adept', 'Vanguard', 'Paragon', 'Exemplar', 'Mythic'];
const FAMILY: Record<Rank, JobInstance['family']> = { E: 'common', D: 'common', C: 'guild', B: 'knight', A: 'noble', S: 'sovereign' };

export function fallbackForgeJob(input: ForgeInput, ideas?: SkillIdea[] | null): ForgeOutput {
  const g = input.genome;
  const rng = new Rng(`${g.seed}:${input.jobIndex}`);
  const mult = RANK_BUDGET[input.rank] + 0.1 * (input.rankPower / 100);
  const v = WEAPON_VISUAL[g.appearance.weapon];
  const el = g.elements[0] ?? 'none';
  const lvl = Math.max(1, input.level);
  const skills: SkillDef[] = [];
  const mk = (n: number, name: string, kind: SkillDef['kind'], comps: EffectComponent[], cd: number, mp: number): SkillDef => ({
    id: `${g.canonical}:j${input.jobIndex}:s${n}`, name: ideas?.[n]?.name ?? name, description: ideas?.[n]?.description ?? `${name}.`,
    fantasy: ideas?.[n]?.fantasy ?? '', kind, tier: input.jobIndex === 0 ? 'signature' : 'branch', rarity: 'uncommon', element: el,
    jobIndex: input.jobIndex, level: 1, cooldownMs: cd, mpCost: mp, castMs: kind === 'ultimate' ? 400 : 0, components: comps,
    visual: visualOf(g), budget: Math.round(100 * mult), cost: Math.round(95 * mult),
  });
  const dmg = (base: number) => Math.round(base * mult * (1 + input.jobIndex * 0.35));
  skills.push(mk(0, `${g.display} Volley`, 'active', [{
    type: 'projectile', visual: v, speed: 420 + rng.int(0, 120), count: 1 + Math.min(4, input.jobIndex), spreadDeg: 10 + input.jobIndex * 4,
    pierce: input.jobIndex >= 2 ? 1 : 0, bounce: rng.chance(0.3) ? 1 : 0, homing: rng.chance(0.4) ? 0.35 : 0, gravity: 0, curve: rng.chance(0.3) ? 40 : 0,
    lifetimeMs: 900, size: 1, damagePct: dmg(130),
  }], 900, 6 + input.jobIndex * 4));
  if (input.jobIndex >= 1) {
    skills.push(mk(1, 'Surge', 'active', [{ type: 'dash', visual: v, distance: 110, iframesMs: 220, damagePct: dmg(150), passThrough: true }], 5000, 10));
    skills.push(mk(2, `${g.display}'s Ground`, 'active', [{
      type: 'zone', visual: rng.pick(['ring', 'cloud', 'vine'] as const), radius: 70, durationMs: 3500, tickMs: 500, damagePct: dmg(45), healPct: 0, slowPct: 25, placement: 'front',
    }], 9000, 18));
  }
  if (input.jobIndex >= 2) {
    skills.push(mk(3, 'Kindred', 'active', [{
      type: 'summon', visual: rng.pick(['clone', 'plant', 'beast'] as const), count: 1 + Math.floor(input.jobIndex / 2), durationMs: 15000,
      behavior: rng.pick(['shooter', 'melee', 'orbit'] as const), hpPct: 30, powerPct: dmg(60), actionMs: 1100, attackVisual: v,
    }], 20000, 30));
    skills.push(mk(4, 'Resolve', 'passive', [{ type: 'buff', target: 'self', stat: 'atk', pct: 8 + input.jobIndex * 2, durationMs: 0 }], 0, 0));
  }
  if (input.jobIndex >= 4) {
    skills.push(mk(5, `Fate of ${g.display}`, 'ultimate', [
      { type: 'zone', visual: 'star', radius: 160, durationMs: 2500, tickMs: 250, damagePct: dmg(70), healPct: 0, slowPct: 40, placement: 'self' },
      { type: 'buff', target: 'party', stat: 'atk', pct: 15, durationMs: 10000 },
    ], 60000, 60));
  }
  const job: JobInstance = {
    index: input.jobIndex, title: input.jobIndex === 0 ? `${TITLES[0]} ${cap(g.archetype)}` : `${TITLES[input.jobIndex]} ${cap(g.archetype)}`,
    family: FAMILY[input.rank], rankAtAdvancement: input.rank, level: input.level,
    skillIds: skills.map((s) => s.id), flavor: `The ${g.concept} takes another step.`, seed: rng.next().toString(16).slice(2, 18),
  };
  return { job, newSkills: skills, upgradedSkills: [] };
}

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }

export function fallbackDeedVector(l: DeedLedger): DeedVector {
  const r = (a: number, b: number) => Math.max(0, Math.min(1, a / Math.max(1, b)));
  const hits = l.meleeHits + l.rangedHits + l.magicHits;
  return {
    brawl: r(l.meleeHits, hits), precision: r(l.rangedHits, hits), arcane: r(l.magicHits, hits), guard: r(l.healingDone, l.damageDealt + 1),
    bond: r(l.partyTimeSec, l.playTimeSec), mentor: r(l.helpedLowerRank, 20), greed: r(l.tradesDone, 30), wander: r(l.mapsVisited.length, 12),
    violence: r(l.kills, 500), survival: 1 - r(l.deaths, 20), boss: r(l.bossKills, 10), defiance: r(l.pvpWins, 20),
  };
}

export function fallbackReview(input: ReviewInput): AdvancementReview {
  const s = input.ledgerSinceAdvance;
  const c = (x: number) => Math.round(Math.max(0, Math.min(100, x)));
  const cats: AdvancementReview['categories'] = [
    { key: 'quests', weight: REVIEW_WEIGHTS.quests, score: c(s.questsDone * 12 + s.hardQuestsDone * 20) },
    { key: 'survival', weight: REVIEW_WEIGHTS.survival, score: c(100 - s.deaths * 15) },
    { key: 'clan', weight: REVIEW_WEIGHTS.clan, score: c(s.clanRankValue * 15) },
    { key: 'bosses', weight: REVIEW_WEIGHTS.bosses, score: c(s.bossKills * 25 + s.bossKillsAboveLevel * 15) },
    { key: 'pace', weight: REVIEW_WEIGHTS.pace, score: c(50 + s.levelsGained * 3) },
    { key: 'economy', weight: REVIEW_WEIGHTS.economy, score: c(s.tradesDone * 10 + s.glyphEarned / 200) },
    { key: 'pvp', weight: REVIEW_WEIGHTS.pvp, score: c(s.pvpWins * 15 - s.pvpLosses * 5 + 30) },
  ];
  const performance = c(cats.reduce((a, k) => a + k.weight * k.score, 0));
  const th = REVIEW_THRESHOLDS[input.rank];
  const idx = RANK_INDEX[input.rank];
  const floor = Math.max(0, RANK_INDEX[input.birthRank] - 2);
  const firstChapter = input.jobIndex !== undefined ? input.jobIndex <= 1 : input.level < 30;
  let rankAfter: Rank = input.rank;
  if (th.up !== null && performance >= th.up && idx < 5 && (RANKS[idx + 1] !== 'S' || input.sSeatAvailable)) rankAfter = RANKS[idx + 1];
  else if (th.down !== null && performance < th.down && idx - 1 >= floor && !firstChapter) rankAfter = RANKS[idx - 1];
  const change = rankAfter === input.rank ? 'none' : RANK_INDEX[rankAfter] > idx ? 'up' : 'down';
  return {
    performance, categories: cats, rankBefore: input.rank, rankAfter, change,
    reason: change === 'up' ? 'Your deeds outshine your name.' : change === 'down' ? 'Your name weighs more than your deeds.' : 'Fate holds steady.',
  };
}

export const NEXT_ADVANCE_LEVEL = (jobIndex: number): number | undefined => ADVANCEMENT_LEVELS[jobIndex + 1];
