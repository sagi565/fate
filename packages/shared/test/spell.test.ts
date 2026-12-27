// Attacks written by an AI run on the server and in every browser: nothing in them may break either.
import { describe, expect, it } from 'vitest';
import { SPELL_LIMITS, SpellRun, VARS, measureSpell, parseFormula, readSpell, type Spell } from '../src';

const raw = (piece: object = {}, more: object = {}): object => ({
  art: [{ id: 'ball', layers: ['circle 0 0 40|#ff0000'] }],
  pieces: [{ id: 'a', art: 'ball', n: 1, at: '0', life: '0.4', x: 'mix(20,tx,u)', y: '20', w: '40', h: '40', rot: '0', alpha: '1', hits: true, ...piece }], ...more,
});
const read = (r: object, long = false): Spell => readSpell(r, ['burn'], long).spell!;

describe('formulas', () => {
  const at = (f: string, t = 0.5): number => { const v = new Float64Array(VARS.length); v[VARS.indexOf('t')] = t; v[VARS.indexOf('u')] = t; return parseFormula(f)(v); };
  it('count', () => { expect(at('2+3*4')).toBe(14); expect(at('t>0.4 ? 1 : 2')).toBe(1); expect(at('mix(0,10,u)')).toBe(5); });
  it('never give anything but a finite number', () => { for (const f of ['1/0', 'sqrt(-1)', '0/0', 'exp(9999)', 'pow(-1,0.5)', '10^999', 'mod(5,0)']) expect(Number.isFinite(at(f)), f).toBe(true); });
  it('are no code', () => { for (const f of ['process.exit(1)', 'constructor', 'this', 'a=1', '(()=>1)()', '__proto__', 'sin', '`1`', '"a"', '1;2', '('.repeat(500)]) expect(() => parseFormula(f), f).toThrow(); });
});

describe('reading a spell', () => {
  it('leaves out what is not a drawing', () => {
    const r = readSpell({ ...raw(), art: [{ id: 'ball', layers: ['circle 0 0 40|#ff0000', '<script>|#ffffff', 'url(http://x)|#ffffff', 'M0 0 L9 9 Z|javascript:1', 'text 0 0 90 HELLO|#ffffff', 'text 0 0 90 7|#ffffff'] }] });
    expect(r.spell!.art[0]!.layers.map((l) => l.shape)).toEqual(['circle 0 0 40', 'text 0 0 90 7']);
  });
  it('keeps to its limits', () => {
    const s = read({ art: Array.from({ length: 40 }, (_, i) => ({ id: `a${i}`, layers: Array(50).fill('circle 0 0 9|#fff') })), pieces: Array.from({ length: 40 }, () => ({ art: 'a0', n: 9999 })) });
    expect(s.art.length).toBe(SPELL_LIMITS.arts); expect(s.art[0]!.layers.length).toBe(SPELL_LIMITS.layers); expect(s.pieces.length).toBe(SPELL_LIMITS.pieces); expect(s.pieces[0]!.n).toBe(SPELL_LIMITS.copies);
  });
  it('survives nonsense', () => { for (const r of [null, 5, 'x', [], {}, { art: 5, pieces: {} }, { art: [null], pieces: [null] }]) expect(readSpell(r).spell).toBeNull(); });
  it('the same spell has the same id, another one another', () => { expect(read(raw()).id).toBe(read(raw()).id); expect(read(raw({ w: '41' })).id).not.toBe(read(raw()).id); });
});

describe('playing a spell', () => {
  const play = (s: Spell) => {
    const foes = [{ id: 'f', x: 100, y: 0, w: 34, h: 40 }]; let blows = 0, most = 0, sec = 0;
    const run = new SpellRun(s, 1, 0, 0, 1, { x: 100, y: -20 }, { caster: () => ({ x: 0, y: 0 }), target: () => ({ x: 100, y: -20 }), foes: () => foes, onBlow: () => { blows++; } });
    for (; !run.done && sec < 60; sec += 1 / 30) { run.step(sec); most = Math.max(most, run.live.length); for (const c of run.live) for (const v of [c.x, c.y, c.w, c.h, c.rot, c.alpha]) if (!Number.isFinite(v)) throw new Error('not finite'); }
    return { blows, most, sec };
  };
  it('strikes where the picture is, once unless it says again', () => {
    expect(play(read(raw())).blows).toBe(1);
    expect(play(read(raw({ y: '200' }))).blows).toBe(0);
    expect(play(read(raw({ x: 'tx', life: '1', again: 0.2 }))).blows).toBeGreaterThan(3);
  });
  it('always ends, however greedy it is', () => {
    const p = (id: string, after?: string): object => ({ id, art: 'ball', n: 24, at: '0', life: '99', x: 'tx+i', y: '20', w: '9999', h: '9999', rot: '0', alpha: '1', hits: true, again: 0.01, ...(after ? { after } : {}) });
    for (const long of [false, true]) {
      const r = play(read({ ...raw(), pieces: [p('a'), p('b', 'a'), p('c', 'b'), p('d', 'hit'), p('e', 'c'), p('f', 'e'), p('g', 'f')] }, long));
      expect(r.most).toBeLessThanOrEqual(SPELL_LIMITS.live); expect(r.sec).toBeLessThan(60);
    }
  });
  it('what follows a blow is only a picture', () => { expect(read({ ...raw(), pieces: [...(raw() as { pieces: object[] }).pieces, { id: 'b', art: 'ball', hits: true, after: 'hit' }] }).pieces[1]!.hits).toBeUndefined(); });
  it('is measured quickly', () => {
    const s = read(raw({ n: 24, life: '3', again: 0.08, w: '300', h: '300' })), t = Date.now(), f = measureSpell(s);
    expect(f.blows).toBeGreaterThan(10); expect(Date.now() - t).toBeLessThan(2500);
  });
});
