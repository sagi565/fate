import { describe, expect, it } from 'vitest';
import { RANKS, type Rank } from '@fate/shared';
import { analyzeName } from '../src/index';
import { realisticNames } from './realistic';

describe('rank distribution over realistic names', () => {
  it('2000 generated names land roughly on the population targets', () => {
    const names = realisticNames(2000);
    const hist = Object.fromEntries(RANKS.map((r) => [r, 0])) as Record<Rank, number>;
    const t0 = performance.now();
    for (const { name } of names) hist[analyzeName(name).birthRank]++;
    const ms = (performance.now() - t0) / names.length;
    const pct = (r: Rank): number => (100 * hist[r]) / names.length;
    const target: Record<Rank, string> = { S: '0.5–2', A: '3–6', B: '~12', C: '~30', D: '~34', E: '~20' };
    const lines = [...RANKS].reverse().map((r) => `${r}  ${pct(r).toFixed(1).padStart(5)}%  ${'█'.repeat(Math.round(pct(r)))}  (target ${target[r]}%)`);
    // eslint-disable-next-line no-console
    console.log(`\nRank histogram (n=${names.length}, ${ms.toFixed(3)} ms/name)\n${lines.join('\n')}`);

    expect(pct('S')).toBeGreaterThanOrEqual(0.2);
    expect(pct('S')).toBeLessThanOrEqual(2.5);
    expect(pct('A')).toBeGreaterThanOrEqual(2);
    expect(pct('A')).toBeLessThanOrEqual(7);
    expect(pct('B')).toBeGreaterThanOrEqual(8);
    expect(pct('B')).toBeLessThanOrEqual(20);
    expect(pct('C')).toBeGreaterThanOrEqual(18);
    expect(pct('C')).toBeLessThanOrEqual(38);
    expect(pct('D')).toBeGreaterThanOrEqual(25);
    expect(pct('D')).toBeLessThanOrEqual(42);
    expect(pct('E')).toBeGreaterThanOrEqual(12);
    expect(pct('E')).toBeLessThanOrEqual(28);
    expect(ms).toBeLessThan(5);
  });
});
