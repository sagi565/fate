// ============================================================================
// Character model: creation, stats, derived stats. Pure functions over
// CharacterState so they are easy to test.
// ============================================================================
import {
  AUTO_STAT_POINTS_PER_LEVEL, BASE_JUMP, BASE_MOVE_SPEED, Rng, RANK_STAT_BASE, STAT_POINTS_PER_LEVEL, xpToNext, FP_PROMOTE,
  type Archetype, type BuffComp, type CharacterState, type DeedLedger, type DerivedStats, type ItemDef, type JobInstance,
  type NameGenome, type Rank, type SkillDef, type Stats,
} from '@fate/shared';

export type StatKey = keyof Stats;
export const STAT_KEYS: StatKey[] = ['pow', 'agi', 'mnd', 'vit', 'fte'];

/** Primary / secondary stat each archetype grows into (2 auto points per level). */
const ARCHETYPE_STATS: Record<Archetype, [StatKey, StatKey]> = {
  celestial: ['mnd', 'fte'], mage: ['mnd', 'vit'], reaper: ['pow', 'mnd'], brawler: ['pow', 'vit'], knight: ['vit', 'pow'],
  pirate: ['pow', 'fte'], ninja: ['agi', 'pow'], trickster: ['agi', 'fte'], beast: ['pow', 'agi'], summoner: ['mnd', 'fte'],
  monk: ['pow', 'agi'], striker: ['agi', 'pow'], sage: ['mnd', 'vit'], chef: ['vit', 'fte'], ranger: ['agi', 'fte'],
  warlord: ['pow', 'vit'], ordinary: ['vit', 'pow'], glitch: ['fte', 'agi'], artisan: ['fte', 'mnd'], bard: ['mnd', 'agi'],
};
const MAGIC_ARCHETYPES = new Set<Archetype>(['celestial', 'mage', 'summoner', 'sage', 'bard', 'glitch', 'artisan']);
const SPEED_MULT: Partial<Record<Archetype, number>> = { ninja: 1.1, striker: 1.1, trickster: 1.06, ranger: 1.05, knight: 0.94, warlord: 0.95, brawler: 0.96 };

export function statFocus(g: NameGenome): [StatKey, StatKey] {
  return ARCHETYPE_STATS[g.archetype] ?? ['pow', 'vit'];
}
export function isMagicUser(g: NameGenome): boolean { return MAGIC_ARCHETYPES.has(g.archetype); }

export function rankMultiplier(rank: Rank, rankPower: number): number {
  return RANK_STAT_BASE[rank] + 0.2 * (rankPower / 100);
}

/** Starting stats: 5 each, plus 10 points weighted towards the genome's focus. */
export function initialStats(g: NameGenome): Stats {
  const s: Stats = { pow: 5, agi: 5, mnd: 5, vit: 5, fte: 5 };
  const [a, b] = statFocus(g);
  s[a] += 6; s[b] += 4;
  return s;
}

/** Deterministic auto-allocation for one level: alternate primary/secondary seeded by name. */
export function autoAllocate(g: NameGenome, stats: Stats, level: number): void {
  const [a, b] = statFocus(g);
  const rng = new Rng(`${g.seed}:lvl:${level}`);
  for (let i = 0; i < AUTO_STAT_POINTS_PER_LEVEL; i++) stats[i === 0 || rng.chance(0.35) ? a : b] += 1;
}

export interface DerivedInputs {
  level: number; rank: Rank; rankPower: number; stats: Stats; genome: NameGenome;
  equipment: ItemDef[];
  /** active buffs and passive skill buffs, in percent */
  buffs: { stat: BuffComp['stat']; pct: number }[];
  transform?: { atkPct: number; defPct: number } | null;
}

export function computeDerived(i: DerivedInputs): DerivedStats {
  const M = rankMultiplier(i.rank, i.rankPower);
  const L = i.level;
  const s = i.stats;
  const eq = { atk: 0, matk: 0, def: 0, hp: 0, mp: 0, pow: 0, agi: 0, mnd: 0, vit: 0, fte: 0 };
  for (const it of i.equipment) for (const [k, v] of Object.entries(it.stats ?? {})) if (k in eq && typeof v === 'number') eq[k as keyof typeof eq] += v;
  const pow = s.pow + eq.pow, agi = s.agi + eq.agi, mnd = s.mnd + eq.mnd, vit = s.vit + eq.vit, fte = s.fte + eq.fte;
  const buff = (k: BuffComp['stat']) => i.buffs.filter((b) => b.stat === k).reduce((a, b) => a + b.pct, 0) / 100;
  const tAtk = (i.transform?.atkPct ?? 0) / 100, tDef = (i.transform?.defPct ?? 0) / 100;

  const maxHp = Math.floor((100 + 18 * L + 0.06 * L * L) * M * (1 + vit / 200) + eq.hp);
  const maxMp = Math.floor((50 + 10 * L + 0.04 * L * L) * M * (1 + mnd / 200) + eq.mp);
  const atk = Math.round(((10 + 2.2 * L + pow * 1.6 + agi * 0.4) * M + eq.atk) * (1 + buff('atk') + tAtk));
  const matk = Math.round(((10 + 2.2 * L + mnd * 1.8 + fte * 0.3) * M + eq.matk) * (1 + buff('atk') + tAtk));
  const def = Math.round(((5 + 1.2 * L + vit * 1.0 + pow * 0.3) * M + eq.def) * (1 + buff('def') + tDef));
  const critChance = Math.min(0.6, 0.05 + fte * 0.002 + agi * 0.0006 + 0.03 * (i.rankPower / 100) + buff('crit'));
  const critMult = 1.5 + Math.min(1, fte * 0.002);
  const moveSpeed = Math.round(BASE_MOVE_SPEED * (SPEED_MULT[i.genome.archetype] ?? 1) * (1 + Math.min(0.25, agi * 0.0015)) * (1 + Math.min(0.5, buff('speed'))));
  const jumpPower = Math.round(BASE_JUMP * (1 + Math.min(0.08, agi * 0.0006)) * (1 + Math.min(0.3, buff('jump'))));
  return { maxHp, maxMp, atk, matk, def, critChance: Math.round(critChance * 1000) / 1000, critMult: Math.round(critMult * 100) / 100, moveSpeed, jumpPower };
}

export function emptyLedger(): DeedLedger {
  return {
    kills: 0, bossKills: 0, bossKillsAboveLevel: 0, deaths: 0, questsDone: 0, hardQuestsDone: 0, damageDealt: 0, healingDone: 0,
    partiesJoined: 0, partyTimeSec: 0, tradesDone: 0, itemsCrafted: 0, pvpWins: 0, pvpLosses: 0, mapsVisited: [], playTimeSec: 0,
    nightPlaySec: 0, meleeHits: 0, rangedHits: 0, magicHits: 0, glyphEarned: 0, helpedLowerRank: 0,
    sinceAdvance: emptySinceAdvance(),
  };
}

export function emptySinceAdvance(): DeedLedger['sinceAdvance'] {
  return {
    kills: 0, bossKills: 0, bossKillsAboveLevel: 0, deaths: 0, questsDone: 0, hardQuestsDone: 0, damageDealt: 0, healingDone: 0,
    partiesJoined: 0, partyTimeSec: 0, tradesDone: 0, itemsCrafted: 0, pvpWins: 0, pvpLosses: 0, mapsVisited: 0, playTimeSec: 0,
    nightPlaySec: 0, meleeHits: 0, rangedHits: 0, magicHits: 0, glyphEarned: 0, helpedLowerRank: 0, levelsGained: 0, clanRankValue: 0,
  };
}

type Countable = Exclude<keyof DeedLedger, 'sinceAdvance' | 'mapsVisited'>;
/** Increment a ledger counter in both the lifetime and since-advance views. */
export function bumpDeed(l: DeedLedger, key: Countable, by = 1): void {
  l[key] += by;
  l.sinceAdvance[key] += by;
}

export interface NewCharacterInput {
  id: string; genome: NameGenome; rank: Rank; job: JobInstance; skills: SkillDef[];
  mapId: string; startingItems: { itemId: string; qty: number; uid: string }[]; titles: string[]; now: number;
}

export function createCharacterState(i: NewCharacterInput): CharacterState {
  const stats = initialStats(i.genome);
  const derived = computeDerived({ level: 1, rank: i.rank, rankPower: i.genome.rankPower, stats, genome: i.genome, equipment: [], buffs: [] });
  const hotbar: (string | null)[] = Array(10).fill(null);
  const actives = i.skills.filter((s) => s.kind !== 'passive');
  actives.slice(0, 7).forEach((s, idx) => { hotbar[idx] = s.id; });
  hotbar[8] = 'potion_hp_s';
  hotbar[9] = 'potion_mp_s';
  return {
    id: i.id, genome: i.genome, level: 1, xp: 0, xpToNext: xpToNext(1), rank: i.rank, fatePoints: 0, fpToPromote: fpThreshold(i.rank),
    stats, freeStatPoints: 0, derived, hp: derived.maxHp, mp: derived.maxMp, glyph: 150,
    job: i.job, jobHistory: [], skills: i.skills, hotbar,
    inventory: i.startingItems.map((s) => ({ ...s })), equipment: {}, ledger: emptyLedger(), mapId: i.mapId,
    titles: i.titles, createdAt: i.now,
  };
}

export function fpThreshold(rank: Rank): number {
  const v = FP_PROMOTE[rank];
  return Number.isFinite(v) ? v : 0;
}

export const FREE_POINTS_PER_LEVEL = STAT_POINTS_PER_LEVEL;
