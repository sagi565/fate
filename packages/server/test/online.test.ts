// The online world: packed snapshots, SQLite saves, login codes, public-server limits.
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { SnapshotPacker, SnapshotUnpacker, type PackedSnapshot, type S2C, type Snapshot } from '@fate/shared';
import { startFateServer, type RunningServer, type ServerOptions } from '../src/core/server';
import { MAPS } from '../src/content/maps';
import { SqliteStore } from '../src/persist/sqliteStore';
import { TestClient } from './support/client';

const dirs: string[] = [];
const servers: RunningServer[] = [];
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'fate-online-')); dirs.push(d); return d; };
const boot = async (o: ServerOptions = {}) => { const s = await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {}, ...o }); servers.push(s); return s; };
const urlOf = (s: RunningServer) => `ws://127.0.0.1:${s.port}/ws`;
vi.setConfig({ testTimeout: 20_000 });
// The first boot loads every game module, which takes seconds on a busy computer.
beforeAll(async () => { await (await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {} })).close(); }, 60_000);
afterEach(async () => {
  for (const s of servers.splice(0)) await s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const snapshot = (tick: number, x: number, extra: Partial<Snapshot> = {}): Snapshot => ({
  t: 'snapshot', tick, time: tick * 50, projectiles: [], summons: [], zones: [], drops: [],
  mobs: [{ id: 'm1', mobId: 'slime', x, y: 5, vx: 1, facing: 1, anim: 'walk', hp: 10, maxHp: 20, statuses: ['burn'] }],
  players: [{ id: 'p1', name: 'Messi', x, y: 9, vx: 0, vy: 0, facing: 1, anim: 'idle', hp: 5, maxHp: 9, mp: 1, maxMp: 3, level: 2, rank: 'S', rankPower: 90, jobTitle: 'Star', statuses: [], lastInputSeq: 4 }],
  ...extra,
});

describe('packed snapshots', () => {
  it('rebuild exactly the original, sending names only when needed', () => {
    const packer = new SnapshotPacker(), client = new SnapshotUnpacker();
    const over = (p: PackedSnapshot) => client.unpack(JSON.parse(JSON.stringify(p)) as PackedSnapshot);
    expect(over(packer.pack(snapshot(1, 1), true))).toEqual(snapshot(1, 1));
    const second = packer.pack(snapshot(2, 7), false);
    expect(JSON.stringify(second)).not.toContain('Messi');
    expect(over(second)).toEqual(snapshot(2, 7));
    const levelled = snapshot(3, 8);
    levelled.players[0]!.level = 3;
    levelled.players[0]!.outlaw = true;
    expect(over(packer.pack(levelled, false))).toEqual(levelled);
    expect(over(packer.pack(snapshot(4, 9), false))).toEqual(snapshot(4, 9)); // the optional field went away again
    const gone = snapshot(5, 9, { mobs: [], drops: [{ id: 'd1', itemId: 'glyph', x: 1, y: 2, glyph: 5 }] });
    expect(over(packer.pack(gone, false))).toEqual(gone);
    expect(over(packer.pack(snapshot(6, 9), false))).toEqual(snapshot(6, 9)); // a returning id gets its card again
  });

  it('wait for a full snapshot on a new connection', () => {
    const packer = new SnapshotPacker();
    packer.pack(snapshot(1, 1), true);
    const late = new SnapshotUnpacker();
    expect(late.unpack(packer.pack(snapshot(2, 2), false))).toBeNull();
    expect(late.unpack(packer.pack(snapshot(3, 3), true))).toEqual(snapshot(3, 3));
  });

  it('let two players see each other, whoever came first', async () => {
    const s = await boot({ dev: true });
    const enter = async (name: string) => {
      const ws = new WebSocket(urlOf(s));
      const un = new SnapshotUnpacker();
      let latest: Snapshot | null = null, binary = 0;
      ws.on('message', (d: Buffer, isBinary) => {
        if (isBinary) binary++;
        const m = JSON.parse((isBinary ? inflateSync(d) : d).toString()) as S2C | PackedSnapshot;
        if (m.t === 'snap') latest = un.unpack(m) ?? latest;
      });
      await new Promise((r) => ws.once('open', r));
      ws.send(JSON.stringify({ t: 'hello', client: 't', packed: true }));
      ws.send(JSON.stringify({ t: 'createCharacter', name }));
      const seen = () => latest?.players.map((p) => p.name).sort();
      await expect.poll(seen, { timeout: 5000 }).toContain(name);
      ws.send(JSON.stringify({ t: 'chat', channel: 'map', text: '/tp town_hearthmere' }));
      return { ws, seen, binary: () => binary };
    };
    const a = await enter('Orion');
    const b = await enter('Lyra');
    await expect.poll(b.seen, { timeout: 5000 }).toEqual(['Lyra', 'Orion']);
    await expect.poll(a.seen, { timeout: 5000 }).toEqual(['Lyra', 'Orion']);
    expect(a.binary()).toBeGreaterThan(0);
    a.ws.close(); b.ws.close();
  });
});

describe('SQLite store', () => {
  it('keeps changes, deletions and a daily backup across restarts', () => {
    const dir = tmp();
    const a = new SqliteStore({ dir });
    a.set('names', 'messi', { charId: 'c1' });
    a.set('names', 'zeus', { charId: 'c2' });
    a.flush();
    a.delete('names', 'zeus');
    a.close();
    expect(readdirSync(join(dir, 'backups'))).toHaveLength(1);
    const b = new SqliteStore({ dir });
    expect(b.get('names', 'messi')).toEqual({ charId: 'c1' });
    expect(b.all('names')).toHaveLength(1);
    b.close();
  });

  it('brings a character back after the server restarts', async () => {
    const dir = tmp();
    const first = await boot({ persist: true, store: 'sqlite', dataDir: dir });
    const { token, character } = await new TestClient(urlOf(first)).create('Orion');
    first.game.online.get(character.id)!.char.glyph = 777;
    await servers.pop()!.close();
    const second = await boot({ persist: true, store: 'sqlite', dataDir: dir });
    const again = new TestClient(urlOf(second));
    await again.opened;
    const back = again.waitFor('loggedIn');
    again.send({ t: 'login', token });
    expect((await back).character).toMatchObject({ id: character.id, glyph: 777 });
  });
});

describe('login codes', () => {
  it('open the same account on another device; a new code replaces the old', async () => {
    const s = await boot();
    const pc = new TestClient(urlOf(s));
    const { token } = await pc.create('Orion');
    const newCode = async () => { const w = pc.waitFor('loginCode'); pc.send({ t: 'makeLoginCode' }); return (await w).code; };
    const old = await newCode();
    const code = await newCode();
    expect(code).toMatch(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);

    const other = new TestClient(urlOf(s));
    await other.opened;
    const refused = other.waitFor('error');
    other.send({ t: 'useLoginCode', code: old });
    expect((await refused).code).toBe('login_code');
    const account = other.waitFor('account'), roster = other.waitFor('roster');
    other.send({ t: 'useLoginCode', code: ` ${code.toLowerCase().replaceAll('-', ' ')} ` });
    expect((await account).token).toBe(token);
    expect((await roster).characters.map((c) => c.name)).toEqual(['Orion']);
  });

  it('cannot be guessed by trying many', async () => {
    const s = await boot();
    const c = new TestClient(urlOf(s));
    await c.opened;
    for (let i = 0; i < 11; i++) c.send({ t: 'useLoginCode', code: 'AAAA-AAAA-AAAA-AAAA' });
    await expect.poll(() => c.errors.at(-1)?.message).toMatch(/Too many tries/);
  });
});

describe('public server hardening', () => {
  it('survives malformed addresses', async () => {
    const s = await boot({ staticDir: tmp() });
    for (const path of ['/%', '/%00', '/..%2f..%2fetc%2fpasswd']) expect((await fetch(`http://127.0.0.1:${s.port}${path}`)).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${s.port}/health`)).status).toBe(200);
  });

  it('limits connections per address, trusting only the configured proxy header', async () => {
    const s = await boot({ maxConnectionsPerIp: 1, clientIpHeader: 'fly-client-ip' });
    const from = (headers: Record<string, string>) => new Promise<boolean>((r) => {
      const ws = new WebSocket(urlOf(s), { headers });
      ws.once('open', () => r(true)); ws.once('error', () => r(false));
    });
    expect(await from({ 'fly-client-ip': '1.1.1.1' })).toBe(true);
    expect(await from({ 'fly-client-ip': '2.2.2.2' })).toBe(true);
    expect(await from({ 'fly-client-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9' })).toBe(false);
  });
});

describe('sleeping when nobody is there', () => {
  it('waits for the last player and for an AI answer on its way, then sleeps once with everybody saved', async () => {
    const dir = tmp();
    let slept = 0, writing = true;
    const s = await boot({ persist: true, store: 'sqlite', dataDir: dir, idle: { afterMs: 400, then: () => { slept++; } } });
    (s.game as unknown as { ai: object }).ai = { ...s.game.ai, busy: () => writing };
    const c = new TestClient(urlOf(s));
    await c.create('Sleeper');
    await new Promise((r) => setTimeout(r, 900));
    expect(slept).toBe(0);
    c.ws.close();
    await new Promise((r) => setTimeout(r, 900));
    expect(slept).toBe(0);
    writing = false;
    await vi.waitFor(() => expect(slept).toBe(1), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 600));
    expect(slept).toBe(1);
    await s.close(); servers.splice(servers.indexOf(s), 1);
    const again = await boot({ persist: true, store: 'sqlite', dataDir: dir });
    expect(again.game.store.all<{ genome: { display: string } }>('characters').map((x) => x.genome.display)).toEqual(['Sleeper']);
  });
});

describe('a shop whose town slept', () => {
  it('stands there after the wake-up, sells to whoever comes, and pays its owner after another sleep', async () => {
    const dir = tmp(), plot = MAPS.find((m) => m.id === 'town_hearthmere')!.plots![0]!;
    const wake = () => boot({ persist: true, store: 'sqlite', dataDir: dir });
    const sleep = async (s: RunningServer) => { servers.splice(servers.indexOf(s), 1); await s.close(); };
    const at = (s: RunningServer, id: string, glyph: number) => { const p = s.game.online.get(id)!; p.char.level = 20; p.char.glyph = glyph; p.x = plot.x; p.y = plot.y; return p.char; };
    let s = await wake();
    const seller = new TestClient(urlOf(s)), made = await seller.create('Orion');
    const mine = at(s, made.character.id, 0), potion = mine.inventory.find((e) => e.itemId.startsWith('potion'))!;
    seller.send({ t: 'stallOpen', plotId: plot.id, title: 'Night shop' });
    const put = seller.waitFor('stallMine', (m) => !!m.stall?.goods.length);
    seller.send({ t: 'stallPut', uid: potion.uid, qty: 3, price: 100 });
    await put;
    await sleep(s); s = await wake();
    const buyer = new TestClient(urlOf(s)), b = await buyer.create('Vega');
    const purse = at(s, b.character.id, 1000);
    const view = buyer.waitFor('stall');
    buyer.send({ t: 'stallVisit', ownerId: made.character.id });
    const good = (await view).stall!.goods[0]!;
    expect(good.entry.qty).toBe(3);
    buyer.send({ t: 'stallBuy', ownerId: made.character.id, goodId: good.id, qty: 2, price: 100 });
    await vi.waitFor(() => expect(purse.glyph).toBe(800));
    await sleep(s); s = await wake();
    const back = new TestClient(urlOf(s)); await back.opened;
    const books = back.waitFor('stallMine', (m) => !!m.stall);
    back.send({ t: 'login', token: made.token });
    expect((await books).stall!.goods[0]!.entry.qty).toBe(1);
    expect(s.game.online.get(made.character.id)!.char.glyph).toBeGreaterThan(150);
    expect(s.game.store.get<{ glyph: number }>('characters', b.character.id)!.glyph).toBe(800);
  });
});
