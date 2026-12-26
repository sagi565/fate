// The herald: everybody in the world hears of a new S name, once, with its number.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CharacterState, NameGenome, Rank, S2C } from '@fate/shared';
import { startFateServer, type RunningServer } from '../src/core/server';
import { createLegendSystem } from '../src/systems/legend';
import { makeWorld, type FakePlayer } from './social-fake';
import { TestClient } from './support/client';

type HeraldMsg = Extract<S2C, { t: 'herald' }>;
const genome = (display: string, birthRank: Rank) => ({
  display, birthRank, rankPower: 70, concept: `the one called ${display}`, elements: ['light'], flags: [], palette: { primary: '#fff' }, appearance: { outfit: 'robe' },
}) as unknown as NameGenome;

function world() {
  const w = makeWorld();
  const legend = createLegendSystem(w.ctx);
  const born = (name: string, birthRank: Rank = 'S', now: Rank = birthRank): FakePlayer => {
    const p = w.add(name, { rank: now });
    (p.char as { genome: NameGenome }).genome = genome(name, birthRank);
    w.storage.set('characters', p.id, p.char);
    legend.onPlayerJoin?.(p);
    legend.onCharacterCreated?.(p, birthRank);
    return p;
  };
  return { ...w, legend, born };
}

describe('herald', () => {
  it('tells everyone on every map, the newborn included, with one world line', () => {
    const w = world();
    const a = w.add('Watcher', { mapId: 'field' });
    const z = w.born('Zeus');
    for (const p of [a, z]) {
      expect(w.all(p, 'herald')).toEqual([expect.objectContaining({ name: 'Zeus', rank: 'S', rankPower: 70, concept: 'the one called Zeus', ordinal: 1 })]);
      expect(w.all(p, 'chat').filter((c) => c.channel === 'world' && c.system && c.text.includes('Zeus'))).toHaveLength(1);
    }
    expect(w.last(a, 'herald')!.look).toEqual({ palette: { primary: '#fff' }, appearance: { outfit: 'robe' }, elements: ['light'], flags: [] });
  });

  it('is silent for every lower birth, for promotions and for logins', () => {
    const w = world();
    const a = w.add('Watcher');
    for (const r of ['E', 'D', 'C', 'B', 'A'] as Rank[]) w.born(`Name${r}`, r);
    const risen = w.born('Climber', 'A', 'S');
    w.legend.onPlayerLeave?.(risen);
    w.legend.onPlayerJoin?.(risen);
    expect(w.all(a, 'herald')).toHaveLength(0);
  });

  it('counts births onward and never reuses a number', () => {
    const w = world();
    const a = w.add('Watcher');
    const z = w.born('Zeus');
    w.born('Thor');
    w.storage.delete('characters', z.id);
    w.born('Odin');
    expect(w.all(a, 'herald').map((m) => m.ordinal)).toEqual([1, 2, 3]);
  });

  it('counts an older world once, by birth rank, past broken saves', () => {
    const w = world();
    const a = w.add('Watcher');
    const save = (id: string, c: unknown) => w.storage.set('characters', id, c);
    save('o1', { rank: 'A', genome: genome('Fallen', 'S') });
    save('o2', { rank: 'S', genome: genome('Risen', 'A') });
    save('o3', { rank: 'S', genome: genome('Old', 'S') });
    save('o4', {} as CharacterState);
    save('o5', null);
    w.storage.set('legendMeta', 'sBirths', { count: 'nonsense' });
    w.born('Zeus');
    w.born('Thor');
    expect(w.all(a, 'herald').map((m) => m.ordinal)).toEqual([3, 4]);
  });
});

describe('herald on a real server', () => {
  const servers: RunningServer[] = [];
  const clients: TestClient[] = [];
  vi.setConfig({ testTimeout: 20_000 });
  const boot = async () => { const s = await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {} }); servers.push(s); return `ws://127.0.0.1:${s.port}/ws`; };
  const client = (url: string) => { const c = new TestClient(url); clients.push(c); return c; };
  const heralds = (c: TestClient) => c.received.filter((m): m is HeraldMsg => m.t === 'herald');
  beforeAll(async () => { await boot(); await servers.pop()!.close(); }, 60_000);
  afterEach(async () => { for (const c of clients.splice(0)) c.ws.close(); for (const s of servers.splice(0)) await s.close(); });

  it('reaches players in the world, not the title screen, and does not repeat on login', async () => {
    const url = await boot();
    const title = client(url);
    await title.opened;
    title.send({ t: 'hello', client: 'title' });
    const a = client(url);
    await a.create('Qzxvkw');
    const seen = a.waitFor('herald');
    const b = client(url);
    const { token, character } = await b.create('Zeus');
    expect(character.genome.birthRank).toBe('S');
    expect(await seen).toMatchObject({ name: 'Zeus', ordinal: 1, concept: character.genome.concept });
    // the ceremony has to start before the herald arrives, or the client would play it over the naming screen
    await expect.poll(() => heralds(b).length).toBe(1);
    const order = b.received.map((m) => m.t);
    expect(order.indexOf('characterCreated')).toBeLessThan(order.indexOf('herald'));

    b.ws.close();
    const again = client(url);
    await again.opened;
    const back = again.waitFor('mapEnter');
    again.send({ t: 'login', token });
    await back;
    const pong = again.waitFor('pong');
    again.send({ t: 'ping', ts: 1 });
    await pong;
    expect(heralds(again)).toHaveLength(0);
    expect(heralds(a)).toHaveLength(1);
    expect(heralds(title)).toHaveLength(0);
  });
});
