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
    clan: clamp100(0.75 * Math.min(100, clanRaw) + 25 * partyShare + Math.min(10, s.partiesJoined)),
    bosses: clamp100(sat(s.bossKills + 2.5 * s.bossKillsAboveLevel, Math.max(2, levels / 8))),
    pace: clamp100(sat(pace, 0.8)),
    economy: clamp100(0.4 * sat(s.tradesDone, 6) + 0.3 * sat(s.itemsCrafted, 8) + 0.3 * sat(s.glyphEarned, 2000 * Math.max(1, level))),
    // Wilson-ish: few games stay near 50
    pvp: clamp100(pvpGames === 0 ? 50 : 50 + 50 * ((s.pvpWins - s.pvpLosses) / (pvpGames + 4))),
  };
}

export function performanceScore(s: Since, level: number): { performance: number; categories: ReviewCategoryScore[] } {
  const sc = categoryScores(s, level);
  const categories = (Object.keys(REVIEW_WEIGHTS) as ReviewCategoryScore['key'][]).map((key) => ({ key, weight: REVIEW_WEIGHTS[key], score: sc[key] }));
  const performance = clamp100(categories.reduce((a, c) => a + c.weight * c.score, 0));
  return { performance, categories };
}

export function nameFloor(birthRank: Rank): Rank {
  return RANKS[Math.max(0, RANK_INDEX[birthRank] - NAME_FLOOR_STEPS)];
}

export function reviewAdvancement(input: ReviewInput): AdvancementReview {
  const { rank, birthRank } = input;
  const { performance, categories } = performanceScore(input.ledgerSinceAdvance, input.level);
  const th = REVIEW_THRESHOLDS[rank];
  const idx = RANK_INDEX[rank];
  const best = [...categories].sort((a, b) => b.score * b.weight - a.score * a.weight)[0];
  const worst = [...categories].sort((a, b) => a.score * a.weight - b.score * b.weight)[0];
  const pct = Math.round(performance);

  let rankAfter: Rank = rank;
  let reason: string;
  if (th.up !== null && performance >= th.up) {
    const next = RANKS[idx + 1];
    if (next === 'S' && !input.sSeatAvailable) {
      reason = `Performance ${pct} earns the Sovereign Court, but every S seat is taken. You remain ${RANK_CLASS_NAME[rank]} — for now.`;
    } else {
      rankAfter = next;
      reason = `Performance ${pct} ≥ ${th.up}: your ${best.key} carried you. Fate rewrites you as ${RANK_CLASS_NAME[next]} (${next}).`;
    }
  } else if (th.down !== null && performance < th.down) {
    const floor = nameFloor(birthRank);
    if (RANK_INDEX[rank] <= RANK_INDEX[floor]) {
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
  return { performance, categories, rankBefore: rank, rankAfter, change, reason };
}
