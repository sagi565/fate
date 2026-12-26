// ============================================================================
// Item stat budgets.
//
// Owner rule: "a better name means better everything". Equipment is therefore
// priced in budget points: every alternative inside a tier spends the SAME
// points as that tier's standard piece, only on different stats. More points
// always sit behind a rank gate. test/item-budget.test.ts enforces this over
// the whole catalogue.
// ============================================================================
import type { ItemDef } from '@fate/shared';

export type StatLine = NonNullable<ItemDef['stats']>;
export type StatName = keyof StatLine;

/** What one point of a stat is worth, roughly following computeDerived (core/character.ts). */
export const STAT_WEIGHT: Record<StatName, number> = {
  atk: 2, matk: 2, def: 1.5, hp: 0.28, mp: 0.06, pow: 3.2, mnd: 3.2, agi: 1.8, vit: 3, fte: 2,
};
/** HP and MP come in fives. */
const STEP: Partial<Record<StatName, number>> = { hp: 5, mp: 5 };

/**
 * Budget points an item spends. Nobody uses both kinds of attack, so the smaller
 * one (a staff's token ATK) counts for nothing: it cannot be "traded in" for power.
 */
export function statBudget(stats: ItemDef['stats']): number {
  const s = stats ?? {};
  let sum = 0;
  for (const [k, v] of Object.entries(s) as [StatName, number][]) sum += STAT_WEIGHT[k] * v;
  return sum - STAT_WEIGHT.atk * Math.min(s.atk ?? 0, s.matk ?? 0);
}

/** Spend `budget` points over the given shares, in whole stat points, never exceeding it. */
export function spread(budget: number, shares: StatLine): StatLine {
  const entries = Object.entries(shares) as [StatName, number][];
  const total = entries.reduce((a, [, s]) => a + s, 0);
  const cost = (k: StatName) => STAT_WEIGHT[k] * (STEP[k] ?? 1);
  const units = new Map<StatName, number>(entries.map(([k, s]) => [k, Math.floor((budget * s) / total / cost(k))]));
  let left = budget - entries.reduce((a, [k]) => a + units.get(k)! * cost(k), 0);
  // hand out the rounding remainder to whichever stat is furthest below its share
  for (;;) {
    const next = entries.filter(([k]) => cost(k) <= left + 1e-9)
      .sort(([a, sa], [b, sb]) => (units.get(a)! * cost(a)) / sa - (units.get(b)! * cost(b)) / sb)[0];
    if (!next) break;
    units.set(next[0], units.get(next[0])! + 1);
    left -= cost(next[0]);
  }
  const out: StatLine = {};
  for (const [k] of entries) { const v = units.get(k)! * (STEP[k] ?? 1); if (v > 0) out[k] = v; }
  return out;
}
