import { describe, expect, it } from 'vitest';
import { HAIR_STYLES, type ConceptEntry } from '@fate/shared';
import {
  AI_LIMITS, ALGO_VERSION, analyzeName, analyzeNameWithAi, explainScores, lookupConcept, nameRite, omenFor,
} from '../src/index';
import { CURATED, ICONS, LEXICON } from '../src/lexicon/index';
import { ARCHETYPES_ALL, ELEMENTS_ALL } from '../src/genome';

const HEX = /^#[0-9a-f]{6}$/;

function hue(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

describe('lexicon', () => {
  it('is big and well-formed', () => {
    expect(CURATED.length).toBeGreaterThanOrEqual(1500);
    expect(ICONS.length).toBeGreaterThanOrEqual(400);
    expect(LEXICON.size).toBeGreaterThan(5000);
    for (const e of LEXICON.values()) {
      expect(e.word, e.word).toMatch(/^[a-z]+$/);
      for (const el of e.elements) expect(ELEMENTS_ALL, `${e.word}:${el}`).toContain(el);
      expect(ARCHETYPES_ALL, `${e.word}:${e.archetype}`).toContain(e.archetype);
      for (const k of ['C', 'A', 'P'] as const) {
        expect(e[k], `${e.word}.${k}`).toBeGreaterThanOrEqual(0);
        expect(e[k], `${e.word}.${k}`).toBeLessThanOrEqual(100);
      }
      expect(e.tier).toBeGreaterThanOrEqual(1);
      expect(e.tier).toBeLessThanOrEqual(10);
    }
  });

  it('lookupConcept exposes curated entries, icons and common words', () => {
    expect(lookupConcept('Dragon')?.archetype).toBe('beast');
    expect(lookupConcept('luffy')?.icon).toBe(true);
    expect(lookupConcept('table')).toBeDefined();
    expect(lookupConcept('qzxv')).toBeUndefined();
    expect(lookupConcept('of')).toBeUndefined();
  });
});

describe('genome', () => {
  it('is fully deterministic', () => {
    for (const n of ['Naruto', 'BlackBear', 'Xqzzt', 'Kaelith', 'StrongGodSun']) {
      expect(analyzeName(n)).toEqual(analyzeName(n));
      expect(omenFor(analyzeName(n))).toBe(omenFor(analyzeName(n)));
    }
  });

  it('has a complete, valid shape', () => {
    for (const n of ['God', 'Banana', 'Kevin', 'Zyrax', 'FireIce', 'Hannah', 'xXDarkXx', 'MoonLight']) {
      const g = analyzeName(n);
      expect(g.algoVersion).toBe(ALGO_VERSION);
      expect(g.seed).toMatch(/^[0-9a-f]{16}$/);
      expect(g.elements.length).toBeGreaterThanOrEqual(1);
      expect(g.elements.length).toBeLessThanOrEqual(2);
      for (const c of Object.values(g.palette)) expect(c, n).toMatch(HEX);
      expect(g.appearance.hairStyle).toBeGreaterThanOrEqual(0);
      expect(g.appearance.hairStyle).toBeLessThan(HAIR_STYLES.length);
      expect(g.appearance.eyeStyle).toBeGreaterThanOrEqual(0);
      expect(g.appearance.eyeStyle).toBeLessThanOrEqual(5);
      expect(g.rankPower).toBeGreaterThanOrEqual(0);
      expect(g.rankPower).toBeLessThanOrEqual(100);
      expect(g.concept.length).toBeGreaterThan(0);
      expect(g.tags.length).toBeGreaterThan(0);
    }
  });

  it('dresses icons and concepts meaningfully', () => {
    const naruto = analyzeName('Naruto').appearance;
    expect([naruto.headwear, naruto.accessory, naruto.weapon]).toEqual(['headband', 'scarf', 'shuriken']);
    const luffy = analyzeName('Luffy').appearance;
    expect([luffy.headwear, luffy.outfit, luffy.weapon]).toEqual(['strawhat', 'vest', 'fists']);
    const messi = analyzeName('Messi').appearance;
    expect([messi.outfit, messi.weapon]).toEqual(['jersey', 'ball']);
    const chef = analyzeName('Chef').appearance;
    expect([chef.outfit, chef.weapon]).toEqual(['apron', 'pan']);
    const god = analyzeName('God').appearance;
    expect([god.headwear, god.outfit]).toEqual(['halo', 'robe']);
    const tree = analyzeName('Tree');
    expect(tree.appearance.headwear).toBe('leaves');
    expect(tree.elements).toContain('nature');
    const h = hue(tree.palette.primary);
    expect(h > 70 && h < 160).toBe(true); // green
    expect(analyzeName('Ronaldo').appearance.weapon).toBe('ball');
    expect(analyzeName('Reaper').appearance.weapon).toBe('scythe');
    expect(analyzeName('Wolf').appearance.headwear).toBe('ears');
  });

  it('derives archetype from meaning, phonetics or the glitch', () => {
    expect(analyzeName('Xqzzt').archetype).toBe('glitch');
    expect(analyzeName('BlackBear').archetype).toBe('beast');
    expect(analyzeName('Kevin').archetype).toBe('ordinary');
    expect(analyzeName('Messi').archetype).toBe('striker');
    expect(analyzeName('Kaelith').archetype).not.toBe('glitch');
  });

  it('sets flags for special shapes', () => {
    expect(analyzeName('Hannah').flags).toContain('palindrome');
    expect(analyzeName('FireIce').flags).toContain('duality');
    expect(analyzeName('FireIce').elements).toEqual(['fire', 'ice']);
    expect(analyzeName('Naruto').flags).toContain('icon');
    expect(analyzeName('Moonlight').flags).toContain('compound');
    expect(analyzeName('Kevin').flags).toContain('mundane');
    expect(analyzeName('Hikari').flags).toContain('foreign');
  });

  it('humble names never roll regalia', () => {
    for (const n of ['Kevin', 'Zyrax', 'Kaelith', 'Bob', 'Brenda', 'Qwerty']) {
      const a = analyzeName(n).appearance;
      expect(['crown', 'halo']).not.toContain(a.headwear);
      expect(a.accessory).not.toBe('wings');
    }
  });

  it('omens never leak rank', () => {
    const banned = /\b(rank|power|weak|strong|mighty|legendary|common|rare|sovereign|noble|knight|unwritten|S|A|B|C|D|E)\b/;
    for (const n of ['God', 'Kevin', 'Xqzzt', 'Thgil', 'Narutoo', 'Banana', 'BlackBear', 'Dragons', 'Hannah', 'FireIce']) {
      const omen = omenFor(analyzeName(n));
      expect(omen.length).toBeGreaterThan(10);
      expect(omen, `${n}: ${omen}`).not.toMatch(banned);
    }
  });

  it('explains its scores', () => {
    const lines = explainScores(analyzeName('BlackBear'));
    expect(lines.join('\n')).toMatch(/black \+ bear/);
    expect(lines.join('\n')).toMatch(/Score = /);
  });

  it('nameRite bundles validation, genome and omen', () => {
    expect(nameRite('Porn').genome).toBeUndefined();
    const r = nameRite('Sakura');
    expect(r.validation.ok).toBe(true);
    expect(r.genome?.birthRank).toBe('A');
    expect(r.omen).toBeTruthy();
  });

  it('analyzes fast (< 5 ms typical)', () => {
    const names = ['FireDragonKing', 'xXShadowHunterXx', 'Kaelithandor', 'StrongGodSun', 'Mississippi', 'qwertyuiopasdf'];
    analyzeName('warmup');
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) for (const n of names) analyzeName(n + (i % 2 ? '' : 'a'));
    const per = (performance.now() - t0) / (50 * names.length);
    expect(per).toBeLessThan(5);
  });
});

describe('analyzeNameWithAi', () => {
  const judge = (calls: string[], out: Partial<ConceptEntry> | null) => async (w: string) => { calls.push(w); return out; };

  it('never calls the AI for known names', async () => {
    const calls: string[] = [];
    const g = await analyzeNameWithAi('BlackBear', judge(calls, { C: 99 }));
    expect(calls).toEqual([]);
    expect(g).toEqual(analyzeName('BlackBear'));
  });

  it('uses the judgement for unknown words, clamped and deterministic', async () => {
    const calls: string[] = [];
    const j = { C: 120, A: 99, P: 200, tier: 2, elements: ['lightning', 'banana'], archetype: 'striker', tags: ['Football!', 'speed'], concept: 'a lightning fast forward', icon: true } as unknown as Partial<ConceptEntry>;
    const a = await analyzeNameWithAi('Zorblaxio', judge(calls, j));
    const b = await analyzeNameWithAi('Zorblaxio', judge([], j));
    expect(calls).toEqual(['Zorblaxio']);
    expect(a).toEqual(b);
    expect(a.flags).toContain('ai');
    expect(a.scores.C).toBeLessThanOrEqual(AI_LIMITS.C);
    expect(a.scores.P).toBeLessThanOrEqual(AI_LIMITS.P);
    expect(a.elements).toEqual(['lightning']);
    expect(a.archetype).toBe('striker');
    expect(a.tags).toContain('football');
    expect(a.concept).toBe('a lightning fast forward');
    expect(a.scores.score).toBeGreaterThan(analyzeName('Zorblaxio').scores.score);
  });

  it('falls back gracefully when the AI fails or abstains', async () => {
    const base = analyzeName('Zorblaxio');
    expect(await analyzeNameWithAi('Zorblaxio', async () => null)).toEqual(base);
    expect(await analyzeNameWithAi('Zorblaxio', async () => { throw new Error('offline'); })).toEqual(base);
    expect(await analyzeNameWithAi('Zorblaxio')).toEqual(base);
  });

  it('always sends the whole name, never a piece', async () => {
    const calls: string[] = [];
    const j = judge(calls, { C: 70, A: 70, P: 50, words: 2 });
    for (const n of ['ZorblaxWolf', 'Hitler', 'silverman']) await analyzeNameWithAi(n, j);
    expect(calls).toEqual(['ZorblaxWolf', 'Hitler', 'silverman']);
  });

  it('a judged pair still pays for its two words and stays under A', async () => {
    const top = { C: 94, A: 94, P: 98, real: true };
    const pair = await analyzeNameWithAi('ZorblaxWolf', judge([], { ...top, words: 2 }));
    expect(pair.scores.words).toBe(2);
    expect(pair.scores.fusion).toBeCloseTo(0.85, 4);
    expect(pair.birthRank).toBe('B');
    expect((await analyzeNameWithAi('ZorblaxWolf', judge([], { ...top, words: 1 }))).birthRank).toBe('S');
  });

  it('a misspelling stays an echo, a real name behind a split is recognised', async () => {
    const high = { C: 90, A: 88, P: 70 };
    expect(await analyzeNameWithAi('Narutoo', judge([], { ...high, real: false }))).toEqual(analyzeName('Narutoo'));
    expect(await analyzeNameWithAi('blackdragon', judge([], { ...high, real: true, words: 2 }))).toEqual(analyzeName('blackdragon'));
    expect((await analyzeNameWithAi('silverman', judge([], { ...high, real: true, words: 1 }))).flags).toContain('ai');
  });

  it('an invented word gets no dictionary quality from being judged', async () => {
    const j = { C: 20, A: 20, P: 20 };
    const fake = await analyzeNameWithAi('Zxcvb', judge([], { ...j, real: false }));
    const real = await analyzeNameWithAi('Zxcvb', judge([], { ...j, real: true }));
    expect(fake.birthRank).toBe('E');
    expect(fake.scores.score).toBeLessThan(real.scores.score);
  });
});
