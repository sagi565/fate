import { describe, expect, it } from 'vitest';
import { analyzeName } from '@fate/name-engine';
import { BOND_MIN, RIVALRY_MIN, type NameHint, type NameRelation } from '@fate/shared';
import { relateOffline } from '../src/systems/legend/offline';
import { Relations } from '../src/systems/legend/relations';
import { sanitizeRelations, sanitizeRivals } from '../src/ai/relations';
import { makeCtx } from './events.fixture';

const off = (a: string, b: string) => relateOffline(analyzeName(a), analyzeName(b));

describe('offline relations read the meaning of names', () => {
  it.each([['Zeus', 'Thor'], ['Sun', 'Moon'], ['Goku', 'Vegeta'], ['King', 'Queen'], ['Lion', 'Tiger'], ['Messi', 'Ronaldo'], ['Naruto', 'Sasuke']])('%s and %s bond', (a, b) => {
    expect(off(a, b).bond).toBeGreaterThanOrEqual(BOND_MIN);
  });
  it.each([['Banana', 'Zeus'], ['David', 'Maya'], ['Pizza', 'Death'], ['Cat', 'Fire'], ['Israel', 'Paris'], ['Kevin', 'Moon']])('%s and %s do not', (a, b) => {
    expect(off(a, b).bond).toBeLessThan(BOND_MIN);
  });
  it.each([['Fire', 'Ice'], ['Angel', 'Demon'], ['Life', 'Death'], ['Sun', 'Moon'], ['Pirate', 'Ninja'], ['Water', 'Fire']])('%s and %s are rivals', (a, b) => {
    expect(off(a, b).rivalry).toBeGreaterThanOrEqual(RIVALRY_MIN);
  });
  it.each([['Banana', 'Coffee'], ['David', 'Maya'], ['Zeus', 'Ninja'], ['Israel', 'Paris']])('%s and %s are not', (a, b) => {
    expect(off(a, b).rivalry).toBeLessThan(RIVALRY_MIN);
  });
});

const rel = (a: string, b: string, bond = 90): NameRelation => ({ a, b, bond, rivalry: 10, theme: 't', bondTitle: 'T', rivalTitle: 'R', story: 's', strike: { name: 'X', fantasy: 'x', description: 'x', kind: 'ultimate', mechanics: [{ creates: 'orb' }] } });

function world(answer: (pairs: [NameHint, NameHint][]) => (NameRelation | null)[] | null) {
  const ctx = makeCtx({ aiOnline: true });
  const calls: number[] = [];
  ctx.ai.relateNames = async (pairs) => { calls.push(pairs.length); return answer(pairs); };
  return { ctx, calls, r: new Relations(ctx, { batchWaitMs: 5 }) };
}

describe('relations and the AI quota', () => {
  const [romeo, juliet, fire] = ['Romeo', 'Juliet', 'Fire'].map((n) => analyzeName(n!));
  it('asks once per pair, in one batch, in either order, across restarts', async () => {
    const { ctx, calls, r } = world((ps) => ps.map(([a, b]) => rel(a.name, b.name)));
    const [x, y] = await Promise.all([r.judge(romeo!, juliet!), r.judge(juliet!, romeo!), r.judge(fire!, romeo!)]);
    expect(calls).toEqual([2]);
    expect(x).toEqual(y);
    expect(x).toMatchObject({ bond: 90, source: 'ai' });
    expect(await new Relations(ctx).judge(juliet!, romeo!)).toMatchObject({ source: 'ai' });
    expect(calls).toEqual([2]);
  });
  it('falls back to meaning and does not hammer a failing AI', async () => {
    const { calls, r } = world(() => null);
    expect(await r.judge(romeo!, juliet!)).toMatchObject({ source: 'offline' });
    await r.judge(romeo!, juliet!);
    expect(calls).toEqual([1]);
  });
  it('stops at the daily ceiling', async () => {
    process.env.FATE_RELATION_AI_PER_DAY = '1';
    try {
      const { calls, r } = world((ps) => ps.map(([a, b]) => rel(a.name, b.name)));
      await r.judge(romeo!, juliet!);
      expect(await r.judge(fire!, juliet!)).toMatchObject({ source: 'offline' });
      expect(calls).toEqual([1]);
    } finally { delete process.env.FATE_RELATION_AI_PER_DAY; }
  });
  it('picks rivals from tags without the AI', async () => {
    const r = new Relations(makeCtx());
    const names = ['Banana', 'Fire', 'Ice', 'David'].map((n) => ({ ...analyzeName(n), rank: 'S' as const }));
    expect((await r.rivalsAmong(names))[0]).toMatchObject({ a: 'Fire', b: 'Ice', source: 'offline' });
  });
});

describe('AI answers are validated', () => {
  const h = (name: string): NameHint => ({ name, concept: '', tags: [], elements: [] });
  const good = { i: 0, bond: 140, rivalry: -3, theme: 'Thunder Gods', bondTitle: 'Storm Court', rivalTitle: 'Loudest Sky', story: 'Zeus and Thor.', strike: { name: 'Twin Storm', fantasy: 'f', description: 'd', kind: 'ultimate', mechanics: [{ creates: 'bolt', motion: 'rain', behavior: '', onHit: 'shock', target: 'enemies', element: 'lightning' }] } };
  it('clamps numbers and drops bad entries', () => {
    const out = sanitizeRelations({ pairs: [good, { i: 1, bond: 5 }] }, [[h('Thor'), h('Zeus')], [h('A'), h('B')]]);
    expect(out?.[0]).toMatchObject({ bond: 100, rivalry: 0, theme: 'thunder gods', strike: { kind: 'ultimate' } });
    expect(out?.[1]).toBeNull();
    expect(sanitizeRelations('nope', [])).toBeNull();
  });
  it('only accepts rivals from the list', () => {
    const names = [h('Fire'), h('Ice')];
    expect(sanitizeRivals({ rivals: [{ a: 'fire', b: 'ICE', rivalry: 95, title: 'Thaw', story: 's' }, { a: 'Fire', b: 'Bob', rivalry: 99, title: 'x', story: 's' }, { a: 'Fire', b: 'Fire', rivalry: 99, title: 'x', story: 's' }] }, names)).toEqual([{ a: 'Fire', b: 'Ice', rivalry: 95, title: 'Thaw', story: 's' }]);
  });
});
