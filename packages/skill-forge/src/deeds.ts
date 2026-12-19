// ============================================================================
// Deed Ledger → 12-axis Deed Vector (each 0..1) and its quantized fingerprint.
// ============================================================================
import type { DeedLedger, DeedVector } from '@fate/shared';

export const DEED_AXES: (keyof DeedVector)[] = [
  'brawl', 'precision', 'arcane', 'guard', 'bond', 'mentor', 'greed', 'wander', 'violence', 'survival', 'boss', 'defiance',
];

/** Saturating curve: 0 → 0, k → ~0.63, 3k → ~0.95. */
const sat = (x: number, k: number) => (x <= 0 || k <= 0 ? 0 : 1 - Math.exp(-x / k));
const r3 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

export function neutralDeeds(v = 0.3): DeedVector {
  return Object.fromEntries(DEED_AXES.map((a) => [a, v])) as unknown as DeedVector;
}

export function deedVectorFromLedger(ledger: DeedLedger): DeedVector {
  const hits = ledger.meleeHits + ledger.rangedHits + ledger.magicHits;
  const share = (n: number) => (hits > 0 ? n / hits : 1 / 3);
  const hours = Math.max(0.1, ledger.playTimeSec / 3600);
  const deathRate = ledger.deaths / Math.max(1, ledger.kills / 40 + ledger.deaths + 1);
  const healRatio = ledger.healingDone / Math.max(1, ledger.damageDealt);
  const partyShare = ledger.playTimeSec > 0 ? ledger.partyTimeSec / ledger.playTimeSec : 0;
  const survival = 1 - deathRate;
  return {
    brawl: r3(share(ledger.meleeHits) * 1.2),
    precision: r3(share(ledger.rangedHits) * 1.2),
    arcane: r3(share(ledger.magicHits) * 1.2),
    guard: r3(0.5 * sat(healRatio, 0.25) + 0.5 * survival * sat(ledger.partyTimeSec, 3600)),
    bond: r3(0.6 * Math.min(1, partyShare * 1.4) + 0.4 * sat(ledger.partiesJoined, 8)),
    mentor: r3(sat(ledger.helpedLowerRank, 10)),
    greed: r3(0.4 * sat(ledger.tradesDone, 15) + 0.3 * sat(ledger.itemsCrafted, 20) + 0.3 * sat(ledger.glyphEarned / hours, 20000)),
    wander: r3(sat(ledger.mapsVisited.length, 12)),
    violence: r3(sat(ledger.kills / hours, 120)),
    survival: r3(survival),
    boss: r3(sat(ledger.bossKills + 2 * ledger.bossKillsAboveLevel, 6)),
    defiance: r3(sat(ledger.pvpWins, 8) * (ledger.pvpWins / Math.max(1, ledger.pvpWins + ledger.pvpLosses))),
  };
}

/** Quantize each axis to 4 levels (2 bits) → 6 hex chars. Small changes don't move it, a new playstyle does. */
export function deedFingerprint(d: DeedVector): string {
  let bits = 0;
  for (const a of DEED_AXES) bits = (bits << 2) | Math.min(3, Math.floor((d[a] ?? 0) * 4));
  return (bits >>> 0).toString(16).padStart(6, '0');
}

/** The strongest axes, most dominant first. */
export function dominantDeeds(d: DeedVector, n = 3): (keyof DeedVector)[] {
  return [...DEED_AXES].sort((a, b) => d[b] - d[a] || DEED_AXES.indexOf(a) - DEED_AXES.indexOf(b)).slice(0, n);
}
