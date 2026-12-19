import { describe, expect, it } from 'vitest';
import { RANK_INDEX, type Rank } from '@fate/shared';
import { analyzeName, analyzeNameDetailed, explainScores } from '../src/index';

/** Calibration targets from ARCHITECTURE override #2 and the T1 brief. */
const TARGETS: [name: string, ranks: Rank[], flag?: string][] = [
  ['God', ['S']],
  ['Light', ['S']],
  ['Death', ['S']],
  ['Fire', ['S']],
  ['Luffy', ['S']],
  ['Naruto', ['S', 'A']],
  ['Goku', ['S']],
  ['Pikachu', ['S', 'A']],
  ['Messi', ['S', 'A']],
  ['Banana', ['A']],
  ['Tree', ['A', 'B']],
  ['Sakura', ['A']],
  ['Ironman', ['A']],
  ['BlackBear', ['B']],
  ['FireDragon', ['B']],
  ['StrongGodSun', ['C']],
  ['FireDragonKing', ['C']],
  ['Narutoo', ['C'], 'echo'],
  ['Kevin', ['D']],
  ['Bob', ['D']],
  ['Xqzzt', ['E'], 'glitch'],
];

describe('calibration targets', () => {
  const rows: string[] = [];
  for (const [name, ranks, flag] of TARGETS) {
    it(`${name} → ${ranks.join(' or ')}${flag ? ` (${flag})` : ''}`, () => {
      const g = analyzeName(name);
      rows.push(`${name.padEnd(15)} ${g.birthRank}  score ${String(g.scores.score).padStart(5)}  RP ${String(g.rankPower).padStart(3)}  C${g.scores.C} A${g.scores.A} P${g.scores.P} Q${g.scores.Q} J${g.scores.J}`);
      expect(ranks, explainScores(g).join('\n')).toContain(g.birthRank);
      if (flag) expect(g.flags).toContain(flag);
    });
  }
  it('prints the calibration table', () => {
    // eslint-disable-next-line no-console
    console.log('\n' + rows.join('\n'));
    expect(rows.length).toBe(TARGETS.length);
  });

  it('God sits at the top of S (RP ≈ 90+)', () => {
    expect(analyzeName('God').rankPower).toBeGreaterThanOrEqual(90);
  });

  it('Fire is S but clearly weaker than God within the rank', () => {
    const fire = analyzeName('Fire');
    const god = analyzeName('God');
    expect(fire.birthRank).toBe('S');
    expect(god.rankPower - fire.rankPower).toBeGreaterThanOrEqual(15);
  });

  it('classicness beats fusion: Banana outranks BlackBear', () => {
    const banana = analyzeName('Banana');
    const bear = analyzeName('BlackBear');
    expect(RANK_INDEX[banana.birthRank]).toBeGreaterThan(RANK_INDEX[bear.birthRank]);
    expect(banana.scores.score).toBeGreaterThan(bear.scores.score);
  });

  it('dictionary compounds count as one word', () => {
    for (const n of ['Ironman', 'IronMan', 'Moonlight', 'MoonLight', 'Firefly', 'Sunflower', 'Superman']) {
      expect(analyzeName(n).scores.words, n).toBe(1);
    }
    expect(analyzeName('BlackBear').scores.words).toBe(2);
  });

  it('fused names pay the fusion multiplier 0.88^(words-1)', () => {
    const g = analyzeName('StrongGodSun');
    expect(g.scores.words).toBe(3);
    expect(g.scores.fusion).toBeCloseTo(0.88 ** 2, 4);
    expect(g.flags).toContain('fused');
  });

  it('score formula matches the published weights', () => {
    for (const n of ['Banana', 'BlackBear', 'Kevin', 'StrongGodSun']) {
      const s = analyzeName(n).scores;
      const expected = (0.4 * s.C + 0.3 * s.A + 0.15 * s.P + 0.15 * s.Q + s.J) * s.fusion;
      expect(s.score).toBeCloseTo(Math.max(0, Math.min(100, expected)), 0);
      expect(s.J).toBeGreaterThanOrEqual(-4);
      expect(s.J).toBeLessThanOrEqual(4);
    }
  });

  it('S requires C ≥ 85 (gate demotes to A)', () => {
    // Plural of a classic: high score, classicness knocked below the S gate.
    const d = analyzeNameDetailed('Dragons');
    expect(d.genome.flags).toContain('swarm');
    if (d.result.score >= 82) expect(d.genome.birthRank).toBe('A');
  });

  it('case-insensitive canonical, display preserved', () => {
    const a = analyzeName('LIGHT');
    const b = analyzeName('light');
    expect(a.canonical).toBe('light');
    expect(a.display).toBe('LIGHT');
    expect(a.birthRank).toBe(b.birthRank);
    expect(a.seed).toBe(b.seed);
  });

  it('edge cases: echo, mirror, stutter, plural, derived, connectors', () => {
    expect(analyzeName('Lufy').flags).toContain('echo');
    expect(analyzeName('Thgil').flags).toContain('mirror');
    expect(analyzeName('Thgil').elements[0]).toBe('dark');
    expect(analyzeName('Liiiight').flags).toContain('stutter');
    expect(RANK_INDEX[analyzeName('Liiiight').birthRank]).toBeLessThan(RANK_INDEX.S);
    expect(analyzeName('Wolves').flags).toContain('swarm');
    expect(analyzeName('Running').flags).toContain('derived');
    const lof = analyzeName('LordOfFire');
    expect(lof.scores.words).toBe(2);
    expect(lof.flags).toContain('connector');
    // A borrowed article never mints an S
    expect(analyzeName('TheGod').birthRank).not.toBe('S');
  });

  it('every reserved / sensitive name is allowed and scored, never blocked', () => {
    for (const n of ['Admin', 'Moderator', 'System', 'Fate', 'Allah', 'Jesus', 'Buddha', 'Satan', 'Messi', 'Trump']) {
      const g = analyzeName(n);
      expect(g.birthRank, n).toBeDefined();
    }
  });
});
