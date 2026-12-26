import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FP_DEMOTE_DEBT, FP_DEMOTE_LANDING, FP_LOSS_MULT, FP_PROMOTE } from '@fate/shared';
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

  it('lets one account own many characters and logs in by token', async () => {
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
    // no daily limit by default: several more names on the same account
    const names = ['Betelgeuse', 'Canopus', 'Deneb', 'Electra'];
    for (const name of names) {
      const c = client(name);
      await c.opened;
      c.send({ t: 'hello', token: first.token, client: 'test' });
      await c.waitFor('welcome');
      c.send({ t: 'createCharacter', name });
      const made = await c.waitFor('characterCreated');
      expect(made.token).toBe(first.token);
      c.close();
    }
    const acc = server.game.accounts.byTokenValue(first.token)!;
    expect(acc.characterIds).toHaveLength(1 + names.length);
    expect(server.game.accounts.creationsLeft(acc, Date.now())).toBeNull();
  });

  it('restyles stored skills on load (design v2 fields filled, numbers untouched)', async () => {
    const c = client('restyle');
    const first = await c.create('Mizar');
    const id = c.youId!;
    c.send({ t: 'goHome' });
    await c.waitFor('roster');
    const game = server.game;
    // simulate a character saved before skill styles existed
    const stored = game.store.get<{ skills: { visual: Record<string, unknown>; components: unknown[]; cost: number }[] }>('characters', id)!;
    const before = stored.skills.map((sk) => JSON.stringify(sk.components));
    for (const sk of stored.skills) for (const k of ['motion', 'trail', 'impact', 'cast', 'pose', 'vary']) delete sk.visual[k];
    c.send({ t: 'login', token: first.token, charId: id });
    const logged = await c.waitFor('loggedIn', (m) => m.character.id === id);
    for (const sk of logged.character.skills) {
      expect(sk.visual.motion, sk.name).toBeTruthy();
      expect(sk.visual.trail, sk.name).toBeTruthy();
      expect(sk.visual.impact, sk.name).toBeTruthy();
      expect(sk.visual.pose, sk.name).toBeTruthy();
      expect(typeof sk.visual.vary).toBe('number');
    }
    expect(logged.character.skills.map((sk) => JSON.stringify(sk.components))).toEqual(before);
  });

  it('creating a character while playing switches to it and saves the old one', async () => {
    const c = client('switcher');
    const first = await c.create('Fomalhaut');
    const oldId = c.youId!;
    c.send({ t: 'createCharacter', name: 'Gacrux' });
    const made = await c.waitFor('characterCreated', (m) => m.character.genome.display === 'Gacrux');
    expect(made.token).toBe(first.token);
    const game = server.game;
    expect(game.online.has(oldId)).toBe(false);
    expect(game.online.has(made.character.id)).toBe(true);
    const acc = game.accounts.byTokenValue(first.token)!;
    expect(acc.characterIds).toEqual([oldId, made.character.id]);
    expect(acc.lastCharId).toBe(made.character.id);
  });

  it('home screen: lists every character, goes home, and enters the one picked', async () => {
    const c = client('home');
    const first = await c.create('Hadar');
    const hadarId = c.youId!;
    c.send({ t: 'createCharacter', name: 'Izar' });
    const izar = await c.waitFor('characterCreated', (m) => m.character.genome.display === 'Izar');
    const game = server.game;
    // back home: the character leaves the world and the roster lists both
    c.send({ t: 'goHome' });
    const roster = await c.waitFor('roster');
    expect(game.online.has(izar.character.id)).toBe(false);
    expect(roster.characters.map((x) => x.name)).toEqual(['Hadar', 'Izar']);
    expect(roster.lastCharId).toBe(izar.character.id);
    expect(roster.creationsLeft).toBeNull();
    const h = roster.characters[0]!;
    expect(h).toMatchObject({ id: hadarId, level: 1, online: false });
    expect(h.appearance).toBeTruthy();
    expect(h.mapName.length).toBeGreaterThan(0);
    // pick the older one from the roster
    c.send({ t: 'login', token: first.token, charId: hadarId });
    const logged = await c.waitFor('loggedIn', (m) => m.character.id === hadarId);
    expect(logged.character.genome.display).toBe('Hadar');
    expect(game.online.has(hadarId)).toBe(true);
    expect(game.accounts.byTokenValue(first.token)!.lastCharId).toBe(hadarId);
    // someone else's character cannot be picked
    c.send({ t: 'login', token: first.token, charId: 'c_not_mine' });
    expect((await c.waitFor('error', (e) => e.code === 'not_your_character')).code).toBe('not_your_character');
    expect(game.online.has(hadarId)).toBe(true);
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

  it('a rank survives Fate debt and is lost only past its limit', async () => {
    const c = client('Debtling');
    await c.create('Debtling');
    const game = server.game;
    const ch = game.online.get(c.youId!)!.char;
    const birth = ch.genome.birthRank;
    ch.genome.birthRank = 'S';
    ch.rank = 'S'; ch.fatePoints = 0;
    const loseTo = (fp: number) => game.ctx.grantFatePoints(ch.id, (fp - ch.fatePoints) / FP_LOSS_MULT[ch.rank], 'test');
    loseTo(-FP_DEMOTE_DEBT.S);
    expect(ch.rank).toBe('S');
    expect(ch.fatePoints).toBe(-FP_DEMOTE_DEBT.S);
    loseTo(-FP_DEMOTE_DEBT.S - 10);
    expect(ch.rank).toBe('A');
    expect(ch.fatePoints).toBe(Math.round(FP_DEMOTE_LANDING * FP_PROMOTE.A));
    expect(ch.fpToPromote).toBe(FP_PROMOTE.A);
    // at the name floor the rank holds and no debt builds up
    ch.rank = 'B'; ch.fatePoints = 0;
    loseTo(-5000);
    expect(ch.rank).toBe('B');
    expect(ch.fatePoints).toBe(0);
    ch.genome.birthRank = birth;
  });

  it('serves a health endpoint', async () => {
    const res = await fetch(`http://127.0.0.1:${server.port}/health`);
    const body = await res.json() as { ok: boolean; adapters: { items: string } };
    expect(body.ok).toBe(true);
  });
});

describe('server with a daily creation limit', () => {
  it('still enforces FATE_CREATIONS_PER_DAY when configured', async () => {
    const server = await startFateServer({ port: 0, persist: false, dev: false, staticDir: null, log: () => {}, creationsPerDay: 2 });
    const url = `ws://127.0.0.1:${server.port}/ws`;
    const cs: TestClient[] = [];
    try {
      const a = new TestClient(url, 'lim'); cs.push(a);
      const first = await a.create('Hadar');
      a.send({ t: 'createCharacter', name: 'Izar' });
      await a.waitFor('characterCreated', (m) => m.character.genome.display === 'Izar');
      a.send({ t: 'createCharacter', name: 'Jabbah' });
      expect((await a.waitFor('error', (e) => e.code === 'create_limit')).message).toMatch(/2 new names/);
      expect(server.game.accounts.creationsLeft(server.game.accounts.byTokenValue(first.token)!, Date.now())).toBe(0);
    } finally { for (const c of cs) c.close(); await server.close(); }
  });
});

describe('job advancement', () => {
  let server: RunningServer;
  let c: TestClient;
  beforeAll(async () => {
    server = await startFateServer({ port: 0, persist: false, dev: true, staticDir: null, log: () => {} });
    c = new TestClient(`ws://127.0.0.1:${server.port}/ws`, 'jobs');
    await c.create('Procyon');
  });
  afterAll(async () => { c.close(); await server.close(); });

  it('is refused below level 10', async () => {
    c.send({ t: 'advanceJob' });
    expect((await c.waitFor('error')).code).toBe('advance_level');
  });

  it('can be claimed anywhere at level 10: new attacks land on the hotbar and nothing hurts you meanwhile', async () => {
    const up = c.waitFor('levelUp', (m) => m.level === 10);
    c.send({ t: 'chat', channel: 'map', text: '/level 10' });
    expect((await up).canAdvance).toBe(true);
    const moved = c.waitFor('mapEnter', (m) => m.map.id === 'sunpetal_meadow'); // far from Archivist Oren
    c.send({ t: 'chat', channel: 'map', text: '/tp sunpetal_meadow' });
    await moved;
    const before = c.character!.skills.map((s) => s.id);
    const adv = c.waitFor('advancement');
    const self = c.waitFor('self', (m) => m.character.job.index === 1);
    c.send({ t: 'advanceJob' });
    const { newSkills, job } = await adv;
    const { character } = await self;
    expect(job.index).toBe(1);
    expect(newSkills.filter((s) => s.kind !== 'passive').length).toBeGreaterThanOrEqual(2);
    for (const s of newSkills) {
      expect(before).not.toContain(s.id);
      if (s.kind !== 'passive') expect(character.hotbar).toContain(s.id);
    }
    expect(server.game.online.get(c.youId!)!.invulnUntil).toBeGreaterThan(server.game.now());
  });

  it('a hero far past the level claims every missed job in turn', async () => {
    const up = c.waitFor('levelUp', (m) => m.level === 60);
    c.send({ t: 'chat', channel: 'map', text: '/level 60' });
    await up;
    for (const index of [2, 3]) {
      const adv = c.waitFor('advancement', (m) => m.job.index === index);
      c.send({ t: 'advanceJob' });
      expect((await adv).newSkills.length).toBeGreaterThan(0);
    }
    const no = c.waitFor('error', (m) => m.code === 'advance_level');
    c.send({ t: 'advanceJob' });
    await no;
  });
});
