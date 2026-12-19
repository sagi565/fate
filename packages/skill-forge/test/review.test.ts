import { describe, expect, it } from 'vitest';
import { REVIEW_THRESHOLDS, type DeedLedger, type Rank, type ReviewInput } from '@fate/shared';
import { deedFingerprint, deedVectorFromLedger, nameFloor, performanceScore, reviewAdvancement } from '../src/index';

type Since = DeedLedger['sinceAdvance'];
const zero: Since = {
  kills: 0, bossKills: 0, bossKillsAboveLevel: 0, deaths: 0, questsDone: 0, hardQuestsDone: 0, damageDealt: 0, healingDone: 0,
  partiesJoined: 0, partyTimeSec: 0, tradesDone: 0, itemsCrafted: 0, pvpWins: 0, pvpLosses: 0, mapsVisited: 0, playTimeSec: 3600 * 8,
  nightPlaySec: 0, meleeHits: 0, rangedHits: 0, magicHits: 0, glyphEarned: 0, helpedLowerRank: 0, levelsGained: 20, clanRankValue: 0,
};
const star: Since = {
  ...zero, kills: 2000, bossKills: 12, bossKillsAboveLevel: 6, deaths: 0, questsDone: 40, hardQuestsDone: 10, partiesJoined: 15,
  partyTimeSec: 3600 * 2, tradesDone: 30, itemsCrafted: 30, pvpWins: 30, pvpLosses: 2, glyphEarned: 2_000_000, levelsGained: 20,
  playTimeSec: 3600 * 2, clanRankValue: 0.95,
};
const awful: Since = { ...zero, deaths: 60, levelsGained: 4, playTimeSec: 3600 * 30, pvpLosses: 20 };

const review = (rank: Rank, birthRank: Rank, s: Since, sSeatAvailable = true): ReturnType<typeof reviewAdvancement> =>
  reviewAdvancement({ rank, birthRank, ledgerSinceAdvance: s, level: 60, sSeatAvailable } satisfies ReviewInput);

describe('advancement review', () => {
  it('weights sum to 1 and performance is 0..100', () => {
    const p = performanceScore(star, 60);
    expect(p.categories.reduce((a, c) => a + c.weight, 0)).toBeCloseTo(1, 5);
    expect(p.performance).toBeGreaterThan(90);
    expect(performanceScore(awful, 60).performance).toBeLessThan(15);
  });

  it('promotes a star performer by exactly one rank', () => {
    const r = review('C', 'C', star);
    expect(r.change).toBe('up');
    expect(r.rankAfter).toBe('B');
    expect(r.performance).toBeGreaterThanOrEqual(REVIEW_THRESHOLDS.C.up!);
  });

  it('demotes a collapsing player by one rank', () => {
    const r = review('B', 'B', awful);
    expect(r.change).toBe('down');
    expect(r.rankAfter).toBe('C');
  });

  it('an average performance holds the rank', () => {
    const mid: Since = { ...zero, kills: 400, deaths: 3, questsDone: 8, bossKills: 2, levelsGained: 20, tradesDone: 3, partyTimeSec: 3600 };
    const r = review('B', 'B', mid);
    expect(r.change).toBe('none');
    expect(r.rankAfter).toBe('B');
  });

  it('never drops more than two ranks below the birth rank (name floor)', () => {
    expect(nameFloor('A')).toBe('C');
    expect(nameFloor('D')).toBe('E');
    const r = review('C', 'A', awful);
    expect(r.change).toBe('none');
    expect(r.rankAfter).toBe('C');
    expect(review('D', 'C', awful).rankAfter).toBe('E');
  });

  it('promotion into S needs a free Sovereign seat', () => {
    expect(review('A', 'A', star, false).rankAfter).toBe('A');
    expect(review('A', 'A', star, true).rankAfter).toBe('S');
  });

  it('S cannot rise, E cannot fall', () => {
    expect(review('S', 'S', star).change).toBe('none');
    expect(review('E', 'E', awful).change).toBe('none');
  });

  it('higher ranks need more to rise', () => {
    const good: Since = { ...star, pvpWins: 2, pvpLosses: 2, bossKillsAboveLevel: 0, bossKills: 3, clanRankValue: 0.3, hardQuestsDone: 1, questsDone: 10 };
    const fromE = review('E', 'E', good);
    const fromA = review('A', 'A', good);
    expect(fromE.change).toBe('up');
    expect(fromA.change).toBe('none');
  });
});

describe('deeds', () => {
  const ledger: DeedLedger = {
    kills: 500, bossKills: 3, bossKillsAboveLevel: 1, deaths: 2, questsDone: 10, hardQuestsDone: 1, damageDealt: 100000, healingDone: 60000,
    partiesJoined: 12, partyTimeSec: 3600 * 5, tradesDone: 2, itemsCrafted: 0, pvpWins: 0, pvpLosses: 0, mapsVisited: ['a', 'b', 'c'],
    playTimeSec: 3600 * 6, nightPlaySec: 0, meleeHits: 100, rangedHits: 50, magicHits: 2000, glyphEarned: 1000, helpedLowerRank: 8,
    sinceAdvance: { ...zero },
  };
  it('maps a ledger onto a 12-axis 0..1 vector', () => {
    const v = deedVectorFromLedger(ledger);
    expect(Object.keys(v)).toHaveLength(12);
    for (const x of Object.values(v)) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); }
    expect(v.arcane).toBeGreaterThan(v.brawl);
    expect(v.bond).toBeGreaterThan(0.6);
    expect(v.greed).toBeLessThan(0.3);
  });
  it('fingerprint is a stable 6-hex quantisation', () => {
    const v = deedVectorFromLedger(ledger);
    expect(deedFingerprint(v)).toMatch(/^[0-9a-f]{6}$/);
    expect(deedFingerprint(v)).toBe(deedFingerprint({ ...v, brawl: Math.min(1, v.brawl + 0.01) }));
  });
});
