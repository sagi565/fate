import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Rank } from '@fate/shared';
import { analyzeName } from '@fate/name-engine';
import { makeWorld, MAPS, type FakePlayer } from './social-fake';
import { MAP_INDEX, FATED_ARENA_ID, FATED_RING } from '../src/content/maps';
import { createLegendSystem } from '../src/systems/legend';
import { AFTER_MS, FATED_DAMAGE, GATHER_MS, GRACE_MS, PURSE, SLOTS, choosePair, nextSlot, weekOf, type Candidate } from '../src/systems/legend/rivals';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
/** Wednesday 2026-12-23, 12:00 UTC */
const WED = Date.UTC(2026, 11, 23, 12);
if (!MAPS.some((m) => m.id === FATED_ARENA_ID)) MAPS.push(MAP_INDEX.get(FATED_ARENA_ID)!);

function world(start = WED) {
  const w = makeWorld();
  w.advance(start - w.ctx.now());
  const accounts = new Map<string, string>();
  const offline = new Map<string, FakePlayer>();
  const boot = () => {
    const sys = createLegendSystem(w.ctx);
    w.ctx.moveTo = (id, mapId, x, y) => {
      const p = w.players.get(id); if (!p) return false;
      const from = p.mapId;
      p.mapId = mapId; p.char.mapId = mapId; p.x = x ?? 100; p.y = y ?? 0;
      if (from !== mapId) { w.social.onMapChange?.(p, from, mapId); sys.onMapChange?.(p, from, mapId); }
      return true;
    };
    return sys;
  };
  let legend = boot();
  return {
    ...w,
    get legend() { return legend; },
    restart() { legend = boot(); },
    add(name: string, rank: Rank, o: { account?: string; level?: number; x?: number } = {}) {
      const p = w.add(name, { rank, level: o.level, mapId: 'meadow', x: o.x ?? 700 });
      Object.assign(p.char, { genome: analyzeName(name), mapId: 'meadow', derived: { maxHp: 500, maxMp: 100 } });
      w.storage.set('characters', p.id, p.char);
      const acc = o.account ?? `acc_${name}`;
      accounts.set(p.id, acc);
      const mine = [...accounts].filter(([, a]) => a === acc).map(([id]) => id);
      w.storage.set('accounts', acc, { id: acc, characterIds: mine, lastPlayed: Object.fromEntries(mine.map((id) => [id, w.ctx.now()])) });
      legend.onPlayerJoin?.(p);
      return p;
    },
    go(p: FakePlayer) { legend.onPlayerLeave?.(p); w.remove(p); offline.set(p.id, p); },
    back(p: FakePlayer) { p.mapId = p.char.mapId; w.players.set(p.id, p); legend.onPlayerJoin?.(p); },
    send(p: FakePlayer, t: 'rivalInfo' | 'rivalWatch' | 'rivalLeave') { legend.onMessage?.(p, { t }); },
    ready(p: FakePlayer) { legend.onMessage?.(p, { t: 'rivalReady', ready: true }); },
    /** let time pass in steps of one second (or bigger ones when nothing is going on) */
    async run(ms: number, step = 1000) {
      for (let left = ms; left > 0; left -= step) { w.advance(Math.min(step, left)); legend.onTick?.(1000); await new Promise(setImmediate); }
    },
    state(p: FakePlayer) { return w.last(p, 'rivalry')?.state ?? null; },
    chat(p: FakePlayer) { return w.all(p, 'chat').map((m) => m.text).join('\n'); },
  };
}

async function announced(o: { ranks?: [Rank, Rank]; start?: number } = {}) {
  const w = world(o.start);
  const fire = w.add('Fire', o.ranks?.[0] ?? 'A'), ice = w.add('Ice', o.ranks?.[1] ?? 'A'), fan = w.add('Kevin', 'D');
  await w.run(70_000);
  expect(w.state(fan)?.phase).toBe('announced');
  return { w, fire, ice, fan };
}
async function fighting(o: { ranks?: [Rank, Rank] } = {}) {
  const x = await announced(o);
  x.w.ready(x.fire); x.w.ready(x.ice);
  await x.w.run(2000);
  expect(x.w.state(x.fan)?.phase).toBe('gathering');
  await x.w.run(GATHER_MS + 2000);
  expect(x.w.state(x.fan)?.phase).toBe('fight');
  return x;
}
const cand = (name: string, rank: Rank, account = name, level = 50): Candidate =>
  ({ account, char: { id: name, rank, level, genome: { display: name } } as unknown as Candidate['char'] });
const pick = (a: string, b: string, rivalry: number) => ({ a, b, rivalry, title: 't', story: 's' });

afterEach(() => { vi.restoreAllMocks(); });

describe('the calendar', () => {
  it('names ISO weeks and finds the next hour in them', () => {
    expect(weekOf(Date.UTC(2026, 11, 26)).key).toBe('2026-W52');
    expect(weekOf(Date.UTC(2027, 0, 1)).key).toBe('2026-W53');
    expect(weekOf(Date.UTC(2027, 0, 4)).key).toBe('2027-W01');
    expect(new Date(weekOf(WED).start).toISOString()).toBe('2026-12-21T00:00:00.000Z');
    expect(new Date(nextSlot(WED)).toISOString()).toBe('2026-12-26T18:00:00.000Z');
    expect(nextSlot(weekOf(WED).start + SLOTS[SLOTS.length - 1]! + 1)).toBe(0);
  });
});

describe('choosing the pair', () => {
  const pool = [cand('Fire', 'A'), cand('Ice', 'A'), cand('Angel', 'S'), cand('Demon', 'A'), cand('Cat', 'E'), cand('Mouse', 'S')];
  it('prefers equal ranks even over a truer rivalry', () => {
    expect(choosePair([pick('Angel', 'Demon', 98), pick('Fire', 'Ice', 70)], pool, new Set())?.pick.a).toBe('Fire');
  });
  it('takes different ranks only when nothing else is left, and never a hopeless gap', () => {
    expect(choosePair([pick('Angel', 'Demon', 98)], pool, new Set())?.pick.a).toBe('Angel');
    expect(choosePair([pick('Cat', 'Mouse', 98)], pool, new Set())).toBeNull();
  });
  it('skips weak rivalries, resting pairs and two names of one person', () => {
    expect(choosePair([pick('Fire', 'Ice', 40)], pool, new Set())).toBeNull();
    expect(choosePair([pick('Fire', 'Ice', 90)], pool, new Set(['Fire|Ice']))).toBeNull();
    expect(choosePair([pick('Fire', 'Ice', 90)], [cand('Fire', 'A', 'me'), cand('Ice', 'A', 'me')], new Set())).toBeNull();
  });
});

describe('the week', () => {
  it('announces two opposed names to everybody, for Saturday evening', async () => {
    const { w, fan } = await announced();
    const s = w.state(fan)!;
    expect([s.a.name, s.b.name].sort()).toEqual(['Fire', 'Ice']);
    expect(s.week).toBe('2026-W52');
    expect(new Date(s.at).toISOString()).toBe('2026-12-26T18:00:00.000Z');
    expect(w.chat(fan)).toContain('duel of the week');
  });

  it('finds nobody among unrelated names, and one person cannot be both rivals', async () => {
    const w = world();
    const a = w.add('Kevin', 'D'); w.add('Banana', 'D');
    await w.run(70_000);
    expect(w.state(a)).toBeNull();
    const v = world();
    const f = v.add('Fire', 'A', { account: 'one' }); v.add('Ice', 'A', { account: 'one' }); v.add('Kevin', 'D');
    await v.run(70_000);
    expect(v.state(f)).toBeNull();
  });

  it('asks the AI once in a week, however often it looks', async () => {
    const w = world(weekOf(WED).start + HOUR);
    const pickRivals = vi.fn(async () => []);
    (w.ctx as { ai: unknown }).ai = { online: true, pickRivals };
    w.add('Kevin', 'D'); w.add('Banana', 'D');
    await w.run(4 * DAY, 10 * MIN);
    expect(pickRivals).toHaveBeenCalledTimes(1);
    await w.run(7 * DAY, 10 * MIN);
    expect(pickRivals).toHaveBeenCalledTimes(2);
  });

  it("uses the AI's title and story", async () => {
    const w = world();
    (w.ctx as { ai: unknown }).ai = { online: true, pickRivals: async () => [{ a: 'Kevin', b: 'Banana', rivalry: 80, title: 'The Peel', story: 'Kevin slipped once.' }] };
    const a = w.add('Kevin', 'D'); w.add('Banana', 'D');
    await w.run(70_000);
    expect(w.state(a)).toMatchObject({ title: 'The Peel', story: 'Kevin slipped once.' });
  });

  it('survives a restart with the same pair and hour', async () => {
    const { w, fire } = await announced();
    const before = w.state(fire)!;
    w.restart();
    w.send(fire, 'rivalInfo');
    expect(w.state(fire)).toMatchObject({ title: before.title, at: before.at, phase: 'announced' });
  });

  it('copes with a server that slept through the hour, and through the whole week', async () => {
    const { w, fire, ice, fan } = await announced();
    for (const p of [fire, ice, fan]) w.go(p);
    w.advance(weekOf(WED).start + SLOTS[0]! + 30 * MIN - w.ctx.now());
    w.restart(); w.back(fan); await w.run(5000);
    expect(w.state(fan)).toMatchObject({ phase: 'announced', at: weekOf(WED).start + SLOTS[1]! });
    w.go(fan); w.advance(9 * DAY);
    w.restart(); w.back(fire); w.back(fan);
    await w.run(5000);
    expect(w.chat(fan)).toContain('never stood in the ring together'); // turning up a week later is no win
    expect(w.chat(fan)).not.toContain('came and waited');
    w.back(ice);
    await w.run(90_000);
    expect(fire.mapId).not.toBe(FATED_ARENA_ID); // and no duel out of nowhere
  });

  it('moves on hour by hour when a rival is missing, and honours the one who came', async () => {
    const { w, fire, ice, fan } = await announced();
    w.go(ice);
    await w.run(weekOf(WED).start + SLOTS[0]! + GRACE_MS + 5000 - w.ctx.now(), 5000);
    expect(new Date(w.state(fan)!.at).toISOString()).toBe('2026-12-26T20:00:00.000Z');
    await w.run(weekOf(WED).start + SLOTS[4]! + GRACE_MS + 5000 - w.ctx.now(), 5000);
    const s = w.state(fan)!;
    expect(s).toMatchObject({ phase: 'done', winnerId: fire.id });
    expect(s.result).toContain('never showed');
    expect(w.fpLog).toEqual([]);
  });

  it('ends without a winner when neither came', async () => {
    const { w, fire, ice, fan } = await announced();
    w.go(ice); w.go(fire);
    await w.run(weekOf(WED).start + SLOTS[4]! + GRACE_MS + 5000 - w.ctx.now(), 5000);
    expect(w.state(fan)).toMatchObject({ phase: 'done', past: [] });
    expect(w.state(fan)!.winnerId).toBeUndefined();
  });

  it('starts by itself at the hour when both are there', async () => {
    const { w, fire, fan } = await announced();
    await w.run(weekOf(WED).start + SLOTS[0]! - 30_000 - w.ctx.now(), 5000);
    expect(w.chat(fan)).toContain('ten minutes');
    expect(w.state(fan)?.phase).toBe('gathering');
    expect(fire.mapId).toBe(FATED_ARENA_ID);
  });
});

describe('the duel', () => {
  it('needs both to be ready', async () => {
    const { w, fire, fan } = await announced();
    w.ready(fan);
    expect(w.last(fan, 'error')?.message).toContain('did not call you');
    w.ready(fire);
    await w.run(5000);
    expect(w.state(fan)).toMatchObject({ phase: 'announced' });
    expect([w.state(fan)!.a, w.state(fan)!.b].find((s) => s.name === 'Fire')?.ready).toBe(true);
  });

  it('is fought for honour: a purse by own rank, no Fate Points, no deeds; everybody goes back healed', async () => {
    const { w, fire, ice, fan } = await fighting({ ranks: ['A', 'B'] });
    w.send(fan, 'rivalWatch');
    expect(fan.mapId).toBe(FATED_ARENA_ID);
    expect(w.state(fan)?.watching).toBe(true);
    fire.char.hp = 1; // the lower rank wins
    await w.run(1000);
    const s = w.state(fan)!;
    expect(s).toMatchObject({ phase: 'done', winnerId: ice.id, spectators: 1 });
    expect(s.past[0]).toMatchObject({ winner: 'Ice', loser: 'Fire' });
    expect(w.fpLog).toEqual([]);
    expect(fire.char.ledger.pvpLosses + ice.char.ledger.pvpWins).toBe(0);
    expect(fire.char.glyph).toBe(PURSE.A);
    expect(ice.char.glyph).toBe(PURSE.B);
    expect(w.legend.courtTitleOf?.(ice.id)).toBe(`Victor of ${s.title}`);
    await w.run(AFTER_MS + 2000);
    for (const p of [fire, ice, fan]) expect({ map: p.mapId, x: p.x, hp: p.char.hp }).toEqual({ map: 'meadow', x: 700, hp: 500 });
  });

  it('gives the higher rank the larger purse, whoever wins', () => {
    const order: Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
    for (let i = 1; i < order.length; i++) expect(PURSE[order[i]!]).toBeGreaterThan(PURSE[order[i - 1]!]);
  });

  it('always has a winner: more health left at time, the greater name when dead even', async () => {
    const one = await fighting();
    one.fire.char.hp = 200; one.ice.char.hp = 300;
    await one.w.run(181_000);
    expect(one.w.state(one.fan)).toMatchObject({ phase: 'done', winnerId: one.ice.id });
    const two = await fighting({ ranks: ['A', 'B'] });
    two.fire.char.hp = 1; two.ice.char.hp = 1;
    await two.w.run(1000);
    expect(two.w.state(two.fan)?.winnerId).toBe(two.fire.id);
  });

  it('is lost by leaving the game, and nobody stays behind in the ring', async () => {
    const { w, fire, ice, fan } = await fighting();
    w.go(fire);
    expect(fire.char.mapId).toBe('meadow');
    await w.run(1000);
    expect(w.state(fan)).toMatchObject({ winnerId: ice.id });
    expect(w.state(fan)!.result).toContain('left the ring');
    await w.run(AFTER_MS + 2000);
    expect(w.ctx.playersOnMap(FATED_ARENA_ID)).toEqual([]);
  });

  it('is put off when a rival leaves before the bell', async () => {
    const { w, fire, ice, fan } = await announced();
    w.ready(fire); w.ready(ice);
    await w.run(3000);
    w.send(fan, 'rivalWatch');
    w.ctx.moveTo(fire.id, 'town');
    await w.run(2000);
    expect(w.state(fan)).toMatchObject({ phase: 'announced' });
    expect([fire.mapId, ice.mapId, fan.mapId]).toEqual(['town', 'meadow', 'meadow']);
  });

  it('takes people home who were in the arena when the server went down', async () => {
    const { w, fire, ice, fan } = await fighting();
    for (const p of [fire, ice]) w.players.delete(p.id);
    w.restart();
    w.back(fire); w.back(ice);
    await w.run(2000);
    expect([fire.mapId, ice.mapId]).toEqual(['meadow', 'meadow']);
    expect(w.state(fan)?.phase).toBe('announced');
  });
});

describe('the stands', () => {
  const inside = (x: number, [lo, hi]: readonly [number, number]) => x >= lo && x <= hi;
  it('open for the duel only, and not for people in a fight', async () => {
    const { w, fire, ice, fan } = await announced();
    w.send(fan, 'rivalWatch');
    expect(fan.mapId).toBe('meadow');
    w.ready(fire); w.ready(ice);
    await w.run(3000);
    fan.lastCombatAt = w.ctx.now();
    w.send(fan, 'rivalWatch');
    expect(fan.mapId).toBe('meadow');
    fan.lastCombatAt = 0;
    w.send(fan, 'rivalWatch');
    expect(fan.mapId).toBe(FATED_ARENA_ID);
    w.send(fan, 'rivalLeave');
    expect(fan).toMatchObject({ mapId: 'meadow', x: 700 });
  });

  it('keep the audience out of it: no skills, no harm, no way into the ring', async () => {
    const { w, fire, ice, fan } = await fighting();
    w.send(fan, 'rivalWatch');
    expect(inside(fan.x, FATED_RING.left) || inside(fan.x, FATED_RING.right)).toBe(true);
    expect(w.legend.vetoCast?.(fan.id)).toContain('watching');
    expect(w.legend.vetoCast?.(fire.id)).toBeUndefined();
    expect(w.legend.vetoHarm?.(fan.id, fire.id)).toBe(true);
    expect(w.legend.vetoHarm?.(fire.id, fan.id)).toBe(true);
    fan.x = 700; fire.x = 200; ice.x = 1500;
    w.legend.onTick?.(33);
    expect(inside(fan.x, FATED_RING.left)).toBe(true);
    expect(inside(fire.x, FATED_RING.ring) && inside(ice.x, FATED_RING.ring)).toBe(true);
    w.send(fire, 'rivalLeave');
    expect(fire.mapId).toBe(FATED_ARENA_ID);
  });

  it('make the rivals wait for the bell', async () => {
    const { w, fire, ice } = await announced();
    w.ready(fire); w.ready(ice);
    await w.run(3000);
    expect(w.legend.vetoCast?.(fire.id)).toContain('bell');
  });

  it('hurt each other less than in a normal duel, both by the same measure', async () => {
    const { w, fire, ice, fan } = await announced();
    const cut = (p: FakePlayer) => w.legend.damageTakenMult!(p.id, 'player');
    expect(cut(fire)).toBe(1);
    w.ready(fire); w.ready(ice);
    for (let i = 0; i < 240 && w.state(fan)?.phase !== 'fight'; i++) await w.run(500);
    expect(w.state(fan)?.phase).toBe('fight');
    expect([cut(fire), cut(ice), cut(fan)]).toEqual([FATED_DAMAGE, FATED_DAMAGE, 1]);
    expect(w.legend.damageTakenMult!(fire.id, 'mob')).toBe(1);
  });
});
