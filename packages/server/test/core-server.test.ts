import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startFateServer, type RunningServer } from '../src/core/server';
import { JsonStore } from '../src/persist/store';
import { TestClient, sleep } from './support/client';

describe('JsonStore', () => {
  it('persists atomically and reloads', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fate-store-'));
    try {
      const a = new JsonStore({ dir, debounceMs: 10 });
      a.set('characters', 'c1', { name: 'Tree', level: 3 });
      a.set('names', 'tree', { charId: 'c1' });
      a.flush();
      expect(JSON.parse(readFileSync(join(dir, 'characters.json'), 'utf8')).c1.level).toBe(3);
      const b = new JsonStore({ dir });
      expect(b.get<{ level: number }>('characters', 'c1')?.level).toBe(3);
      expect(b.all('names')).toHaveLength(1);
      b.delete('names', 'tree');
      b.flush();
      expect(new JsonStore({ dir }).all('names')).toHaveLength(0);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('server', () => {
  let server: RunningServer;
  let url: string;
  const clients: TestClient[] = [];
  const client = (label: string) => { const c = new TestClient(url, label); clients.push(c); return c; };

  beforeAll(async () => {
    server = await startFateServer({ port: 0, persist: false, dev: false, staticDir: null, log: () => {} });
    url = `ws://127.0.0.1:${server.port}/ws`;
  });
  afterAll(async () => { for (const c of clients) c.close(); await server.close(); });

  it('creates a character, reveals rank immediately, and streams the world', async () => {
    const c = client('Wanderer');
    const created = await c.create('Wanderer');
    expect(created.token).toMatch(/^[0-9a-f]{64}$/);
    expect(['E', 'D', 'C', 'B', 'A', 'S']).toContain(created.reveal.rank);
    expect(created.character.skills.length).toBeGreaterThan(0);
    expect(created.character.job.index).toBe(0);
    const snap = await c.waitFor('snapshot', (s) => s.players.some((p) => p.id === c.youId));
    expect(snap.players.find((p) => p.id === c.youId)?.name).toBe('Wanderer');
    // movement is acknowledged for reconciliation
    for (let i = 0; i < 10; i++) c.input({ right: true }, 33);
    const acked = await c.waitFor('snapshot', (s) => (s.players.find((p) => p.id === c.youId)?.lastInputSeq ?? 0) >= 10);
    expect(acked.players.find((p) => p.id === c.youId)!.vx).toBeGreaterThanOrEqual(0);
  });

  it('enforces unique names (case-insensitive) and reports availability without rank', async () => {
    const c = client('checker');
    await c.opened;
    c.send({ t: 'checkName', name: 'WANDERER' });
    const taken = await c.waitFor('nameCheck');
    expect(taken.available).toBe(false);
    c.send({ t: 'checkName', name: 'Zephyrine' });
    const free = await c.waitFor('nameCheck', (m) => m.name === 'Zephyrine');
    expect(free.available).toBe(true);
    expect(JSON.stringify(free)).not.toMatch(/"rank"/);
    c.send({ t: 'createCharacter', name: 'wanderer' });
    expect((await c.waitFor('error')).code).toBe('name_taken');
  });

  it('allows any name except pornographic ones', async () => {
    const c = client('names');
    await c.opened;
    c.send({ t: 'checkName', name: 'Admin' });
    expect((await c.waitFor('nameCheck', (m) => m.name === 'Admin')).available).toBe(true);
    c.send({ t: 'checkName', name: 'Pornking' });
    expect((await c.waitFor('nameCheck', (m) => m.name.toLowerCase() === 'pornking')).available).toBe(false);
  });

  it('limits new characters to two per account per day and logs in by token', async () => {
    const a = client('first');
    const first = await a.create('Alderamin');
    const b = client('second');
    await b.opened;
    b.send({ t: 'hello', token: first.token, client: 'test' });
    await b.waitFor('welcome');
    // logging in elsewhere replaces the old session
    const replaced = a.waitFor('error', (e) => e.code === 'session_replaced');
    b.send({ t: 'login', token: first.token });
    const logged = await b.waitFor('loggedIn');
    expect(logged.character.genome.display).toBe('Alderamin');
    await replaced;
    const c = client('third');
    await c.opened;
    c.send({ t: 'hello', token: first.token, client: 'test' });
    await c.waitFor('welcome');
    c.send({ t: 'createCharacter', name: 'Betelgeuse' });
    await c.waitFor('characterCreated');
    const d = client('fourth');
    await d.opened;
    d.send({ t: 'hello', token: first.token, client: 'test' });
    await d.waitFor('welcome');
    d.send({ t: 'createCharacter', name: 'Canopus' });
    expect((await d.waitFor('error')).code).toBe('create_limit');
  });

  it('gates the Upper Spire by rank and routes portals', async () => {
    const c = client('Gatekeeper');
    await c.create('Gatekeeper');
    const game = server.game;
    const p = game.online.get(c.youId!)!;
    game.progression.setRank(p.char, 'C', 'test');
    game.changeMap(p, 'town_hearthmere');
    await c.waitFor('mapEnter', (m) => m.map.id === 'town_hearthmere');
    const gate = game.maps.get('town_hearthmere')!.map.portals.find((q) => q.id === 'p_spire')!;
    p.phys = { ...p.phys, x: gate.x, y: gate.y };
    c.send({ t: 'usePortal', portalId: 'p_spire' });
    expect((await c.waitFor('error', (e) => e.code === 'rank_gate')).message).toMatch(/rank A/);
    game.progression.setRank(p.char, 'A', 'test');
    await c.waitFor('rankChange');
    c.send({ t: 'usePortal', portalId: 'p_spire' });
    await c.waitFor('mapEnter', (m) => m.map.id === 'upper_spire');
  });

  it('levels up with auto stat points and advances a job with a review', async () => {
    const c = client('Lumen');
    await c.create('Lumen');
    const game = server.game;
    const p = game.online.get(c.youId!)!;
    const before = { ...p.char.stats };
    game.ctx.grantXp(p.id, 100_000, 'test');
    await c.waitFor('levelUp');
    expect(p.char.level).toBeGreaterThanOrEqual(10);
    const gained = Object.values(p.char.stats).reduce((a, b) => a + b, 0) - Object.values(before).reduce((a, b) => a + b, 0);
    expect(gained).toBe((p.char.level - 1) * 2);
    expect(p.char.freeStatPoints).toBe((p.char.level - 1) * 5);
    c.send({ t: 'allocateStat', stat: 'vit', amount: 3 });
    await sleep(100);
    expect(p.char.freeStatPoints).toBe((p.char.level - 1) * 5 - 3);
    c.send({ t: 'advanceJob' });
    const adv = await c.waitFor('advancement', () => true, 10_000);
    expect(adv.job.index).toBe(1);
    expect(adv.newSkills.length).toBeGreaterThan(0);
    expect(typeof adv.review.performance).toBe('number');
    expect(p.char.jobHistory).toHaveLength(1);
  });

  it('Fate Points promote and the name floor stops demotion', async () => {
    const c = client('Floorling');
    await c.create('Floorling');
    const game = server.game;
    const p = game.online.get(c.youId!)!;
    const birth = p.char.genome.birthRank;
    for (let i = 0; i < 6; i++) game.progression.setRank(p.char, 'E', 'test');
    const floorIdx = Math.max(0, ['E', 'D', 'C', 'B', 'A', 'S'].indexOf(birth) - 2);
    expect(['E', 'D', 'C', 'B', 'A', 'S'].indexOf(p.char.rank)).toBe(floorIdx);
    const r0 = p.char.rank;
    if (r0 !== 'S') {
      game.ctx.grantFatePoints(p.id, 100_000, 'test');
      expect(p.char.rank).not.toBe(r0);
    }
  });

  it('serves a health endpoint', async () => {
    const res = await fetch(`http://127.0.0.1:${server.port}/health`);
    const body = await res.json() as { ok: boolean; adapters: { items: string } };
    expect(body.ok).toBe(true);
  });
});
