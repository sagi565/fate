// ============================================================================
// Advancement Review — at each job advancement a Performance Score can move
// the character ONE rank up or down. Weights & thresholds live in constants.
// Promotion to S needs a free Sovereign seat; demotion never crosses the name
// floor (birth rank − NAME_FLOOR_STEPS).
// ============================================================================
import {
  NAME_FLOOR_STEPS, RANKS, RANK_CLASS_NAME, RANK_INDEX, REVIEW_THRESHOLDS, REVIEW_WEIGHTS,
  type AdvancementReview, type Rank, type ReviewCategoryScore, type ReviewInput,
} from '@fate/shared';

type Since = ReviewInput['ledgerSinceAdvance'];
const sat = (x: number, k: number) => (x <= 0 ? 0 : 100 * (1 - Math.exp(-x / k)));
const clamp100 = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));

/** Map a 0..100 involvement score onto 50..100 (neutral floor). */
const opportunity = (x: number) => 50 + 0.5 * Math.min(100, x);

/** Levels a typical player gains per hour of play at a given level. */
function expectedLevelsPerHour(level: number): number { return 4 / (1 + level / 25); }

export function categoryScores(s: Since, level: number): Record<ReviewCategoryScore['key'], number> {
  const levels = Math.max(1, s.levelsGained);
  const hours = Math.max(0.25, s.playTimeSec / 3600);
  const clanRaw = s.clanRankValue <= 1 ? s.clanRankValue * 100 : s.clanRankValue;
  const partyShare = s.playTimeSec > 0 ? Math.min(1, s.partyTimeSec / s.playTimeSec) : 0;
  const pvpGames = s.pvpWins + s.pvpLosses;
  const pace = levels / hours / expectedLevelsPerHour(level);
  return {
    // ~0.6 quests per level gained is "good"; hard quests count triple
    quests: clamp100(sat(s.questsDone + 3 * s.hardQuestsDone, Math.max(2, levels * 0.6))),
    // deaths per level gained; 0 deaths = 100
    survival: clamp100(100 * Math.exp(-s.deaths / Math.max(1, levels * 0.35))),
    // opportunity categories (clan, bosses, economy) are scored only once touched, and any
    // involvement starts at neutral — showing up is never worse than staying away
    clan: clamp100(opportunity(0.75 * Math.min(100, clanRaw) + 25 * partyShare + Math.min(10, s.partiesJoined))),
    bosses: clamp100(opportunity(sat(s.bossKills + 2.5 * s.bossKillsAboveLevel, Math.max(2, levels / 8)))),
    pace: clamp100(sat(pace, 0.8)),
    economy: clamp100(opportunity(0.4 * sat(s.tradesDone, 6) + 0.3 * sat(s.itemsCrafted, 8) + 0.3 * sat(s.glyphEarned, 2000 * Math.max(1, level)))),
    // Wilson-ish: few games stay near 50
    pvp: clamp100(pvpGames === 0 ? 50 : 50 + 50 * ((s.pvpWins - s.pvpLosses) / (pvpGames + 4))),
  };
}

/**
 * Categories the player has not touched yet carry no signal. A level-10 hero who
 * never met a boss, joined a clan, traded or dueled is not "bad" at those things —
 * they simply haven't had the chance. Such categories are marked `neutral` and are
 * left out of the weighted average (the remaining weights are renormalised), so
 * they can neither drag a normal player down nor be faked into a promotion.
 * Quests, survival and pace always carry data.
 */
export function untouched(s: Since): Set<ReviewCategoryScore['key']> {
  const out = new Set<ReviewCategoryScore['key']>();
  if (s.clanRankValue <= 0 && s.partiesJoined <= 0 && s.partyTimeSec <= 0) out.add('clan');
  if (s.bossKills <= 0 && s.bossKillsAboveLevel <= 0) out.add('bosses');
  if (s.tradesDone <= 0 && s.itemsCrafted <= 0) out.add('economy');
  if (s.pvpWins + s.pvpLosses <= 0) out.add('pvp');
  return out;
}

/** Shown on the review bar of an untouched category (it does not enter the average). */
export const NEUTRAL_CATEGORY_SCORE = 50;

export function performanceScore(s: Since, level: number): { performance: number; earned: number; categories: ReviewCategoryScore[] } {
  const sc = categoryScores(s, level);
  const idle = untouched(s);
  const categories = (Object.keys(REVIEW_WEIGHTS) as ReviewCategoryScore['key'][]).map((key): ReviewCategoryScore =>
    idle.has(key) ? { key, weight: REVIEW_WEIGHTS[key], score: NEUTRAL_CATEGORY_SCORE, neutral: true } : { key, weight: REVIEW_WEIGHTS[key], score: sc[key] });
  const active = categories.filter((c) => !c.neutral);
  const activeWeight = active.reduce((a, c) => a + c.weight, 0);
  const earnedSum = active.reduce((a, c) => a + c.weight * c.score, 0);
  // fair performance: weighted mean over the categories that carry data
  const performance = clamp100(activeWeight > 0 ? earnedSum / activeWeight : NEUTRAL_CATEGORY_SCORE);
  // earned: untried categories count as zero — breadth is required to rise
  const earned = clamp100(earnedSum);
  return { performance, earned, categories };
}

export function nameFloor(birthRank: Rank): Rank {
  return RANKS[Math.max(0, RANK_INDEX[birthRank] - NAME_FLOOR_STEPS)];
}

/** The first advancement (job 1, Lv 10) never demotes: Fate observes, it does not judge yet. */
export function isGraceReview(input: Pick<ReviewInput, 'jobIndex' | 'level'>): boolean {
  return input.jobIndex !== undefined ? input.jobIndex <= 1 : input.level < 30;
}

export function reviewAdvancement(input: ReviewInput): AdvancementReview {
  const { rank, birthRank } = input;
  const { performance, earned, categories } = performanceScore(input.ledgerSinceAdvance, input.level);
  const th = REVIEW_THRESHOLDS[rank];
  const idx = RANK_INDEX[rank];
  const grace = isGraceReview(input);
  const scored = categories.filter((c) => !c.neutral);
  const best = [...scored].sort((a, b) => b.score * b.weight - a.score * a.weight)[0] ?? categories[0];
  const worst = [...scored].sort((a, b) => a.score * a.weight - b.score * b.weight)[0] ?? categories[0];
  const pct = Math.round(performance);

  let rankAfter: Rank = rank;
  let reason: string;
  if (th.up !== null && performance >= th.up && earned >= th.up) {
    const next = RANKS[idx + 1];
    if (next === 'S' && !input.sSeatAvailable) {
      reason = `Performance ${pct} earns the Sovereign Court, but every S seat is taken. You remain ${RANK_CLASS_NAME[rank]} — for now.`;
    } else {
      rankAfter = next;
      reason = `Performance ${pct} ≥ ${th.up}: your ${best.key} carried you. Fate rewrites you as ${RANK_CLASS_NAME[next]} (${next}).`;
    }
  } else if (th.up !== null && performance >= th.up) {
    const idle = categories.filter((c) => c.neutral).map((c) => c.key);
    reason = `Performance ${pct}, but untried paths (${idle.join(', ')}) cannot lift you. Prove yourself there to rise above ${RANK_CLASS_NAME[rank]}.`;
  } else if (th.down !== null && performance < th.down) {
    const floor = nameFloor(birthRank);
    if (grace) {
      reason = `Performance ${pct} < ${th.down}. This is your first chapter — Fate observes, it does not judge yet. Your ${worst.key} must improve.`;
    } else if (RANK_INDEX[rank] <= RANK_INDEX[floor]) {
      reason = `Performance ${pct} < ${th.down}, but your name holds you at ${floor}. It cannot fall further.`;
    } else {
      rankAfter = RANKS[idx - 1];
      reason = `Performance ${pct} < ${th.down}: your ${worst.key} faltered. You fall to ${RANK_CLASS_NAME[rankAfter]} (${rankAfter}).`;
    }
  } else {
    reason = th.up !== null
      ? `Performance ${pct}. You hold ${RANK_CLASS_NAME[rank]} (${rank}); ${th.up} is needed to rise.`
      : `Performance ${pct}. The Sovereign seat is yours to keep.`;
  }
  const change: AdvancementReview['change'] = rankAfter === rank ? 'none' : RANK_INDEX[rankAfter] > idx ? 'up' : 'down';
  return { performance, earned, categories, rankBefore: rank, rankAfter, change, reason, ...(grace ? { grace: true } : {}) };
}
