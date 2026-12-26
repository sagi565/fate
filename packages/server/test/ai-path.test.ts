import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { analyzeName } from '@fate/name-engine';
import { ART_KITS, pathExample, readArtPath } from '@fate/skill-forge';
import type { AiDirector, ArtAsk, ArtPath, CharacterState, S2C } from '@fate/shared';
import { createAiDirector, memoryKv } from '../src/ai';
import { Game } from '../src/core/game';
import { loadAdapters } from '../src/core/adapters/index';
import { createCharacterState, emptyLedger } from '../src/core/character';
import { startFateServer, type RunningServer } from '../src/core/server';
import { JsonStore } from '../src/persist/store';

const example = (owner: string) => pathExample(ART_KITS.find((k) => k.names[0] === owner)!);
const path = (owner: string, name: string): ArtPath => readArtPath(example(owner), name)!;

async function world(answer: (ask: ArtAsk) => ArtPath | null, store = new JsonStore({ dir: '/nonexistent', persist: false })) {
  const asks: ArtAsk[] = []; let now = 1_000_000;
  const base = await loadAdapters(() => {});
  const ai = { online: true, designArts: async (a: ArtAsk) => { asks.push(a); return answer(a); } } as unknown as AiDirector;
  const game = new Game({ store, adapters: { ...base, createAi: () => ai }, log: () => {}, now: () => now });
  const born = (name: string): CharacterState => {
    const genome = analyzeName(name);
    const o = base.forge.forgeJob({ genome, rank: genome.birthRank, rankPower: genome.rankPower, jobIndex: 0, level: 1, deeds: base.forge.deedVectorFromLedger(emptyLedger()), previousSkills: [] });
    const c = createCharacterState({ id: `c_${name}`, genome, rank: genome.birthRank, job: o.job, skills: o.newSkills, mapId: 'x', startingItems: [], titles: [], now: 0 });
    store.set('characters', c.id, c);
    return c;
  };
  const load = (c: CharacterState): CharacterState => store.get<CharacterState>('characters', c.id)!;
  return { store, game, asks, born, load, pass: (ms: number) => { now += ms; } };
}

describe('the path is written by the AI', () => {
  it('one call, on the fast model, kept for the next start of the server', async () => {
    let calls = 0; const kv = memoryKv(), tiers: string[] = [];
    const transport = { online: true, models: { smart: 's', fast: 'f' }, async callJson(r: { tier: string }) { calls++; tiers.push(r.tier); return example('elsa'); } } as never;
    const ask = { genome: analyzeName('IceQueen'), nextJob: 0, held: [] };
    const a = await createAiDirector({ transport, kv }).designArts!(ask), b = await createAiDirector({ transport, kv }).designArts!(ask);
    expect(a!.jobs.length).toBe(6); expect(b).toEqual(a); expect(calls).toBe(1); expect(tiers).toEqual(['fast']);
  });

  it('a character born while the quota was out receives it later, once, in their first job', async () => {
    let quota = false;
    const w = await world((a) => (quota ? path('elsa', a.genome.display) : null)), c = w.born('Kevin');
    c.pathPending = true;
    expect(await w.game.arts.ask(c)).toBe(false);
    quota = true;
    expect(await w.game.arts.ask(c)).toBe(false); // resting: an empty quota is not asked again at once
    expect(w.asks.length).toBe(1);
    w.pass(6 * 60_000);
    expect(await w.game.arts.ask(c)).toBe(true);
    const now = w.load(c), names = now.skills.map((s) => s.name), first = now.genome.arts!.jobs[0]!.map((m) => m.name);
    expect(names).toEqual([now.genome.arts!.basic.name, ...first]);
    for (const s of now.skills.filter((s) => !s.id.endsWith(':basic'))) expect(now.hotbar).toContain(s.id);
    expect(now.pathPending).toBeUndefined();
    w.pass(3 * 3600_000);
    expect(w.game.arts.wants(now)).toBeUndefined();
  });

  it('before the next job the rest is written again with their deeds; what they hold stays', async () => {
    const w = await world((a) => path(a.nextJob ? 'zoro' : 'elsa', a.genome.display)), c = w.born('Kevin');
    c.pathPending = true; await w.game.arts.ask(c);
    const born = w.load(c), before = JSON.stringify(born.skills);
    born.level = 7; expect(w.game.arts.wants(born)).toBeUndefined();
    born.level = 8; expect(w.game.arts.wants(born)).toBe(1);
    await w.game.arts.ask(born);
    expect(w.asks[1]).toMatchObject({ nextJob: 1 }); expect(w.asks[1]!.deeds).toBeDefined(); expect(w.asks[1]!.held.length).toBe(3);
    const next = w.load(born);
    expect(JSON.stringify(next.skills)).toBe(before);
    expect(next.genome.arts!.jobs[0]).toEqual(born.genome.arts!.jobs[0]);
    expect(next.genome.arts!.jobs[1]!.map((m) => m.name)).toEqual(['Hundredweight Cannon', 'Dragon Whirl']);
    expect(w.game.arts.wants(next)).toBeUndefined();
  });

  it('characters from before the AI wrote paths keep their moves and are asked for only near the next job', async () => {
    const w = await world((a) => path('elsa', a.genome.display)), c = w.born('Zoro'), before = JSON.stringify(c.skills);
    expect(w.game.arts.wants(c)).toBeUndefined();
    c.level = 9; await w.game.arts.ask(c);
    const now = w.load(c);
    expect(JSON.stringify(now.skills)).toBe(before);
    expect(now.genome.arts!.from).toBe(1);
    (w.game as unknown as { restyleSkills(c: CharacterState): void }).restyleSkills(now);
    expect(JSON.stringify(now.skills)).toBe(before);
  });
});

describe('characters from before the AI wrote paths', () => {
  it('get new moves and keep the title they earned', async () => {
    const w = await world((a) => path('elsa', a.genome.display)), c = w.born('Kevin');
    c.job = { ...c.job, title: 'Crowned Sunbearer' }; c.level = 5;
    expect(await w.game.arts.ask(c)).toBe(true);
    const now = w.load(c);
    expect(now.job.title).toBe('Crowned Sunbearer');
    expect(now.skills.map((s) => s.name)).toContain(now.genome.arts!.jobs[0]![0]!.name);
  });
  it('are not asked for again right after a restart when the AI had no answer', async () => {
    const a = await world(() => null), c = a.born('Kevin');
    await a.game.arts.ask(c);
    const b = await world(() => null, a.store);
    await b.game.arts.ask(c);
    expect(b.asks.length).toBe(0);
    b.pass(6 * 60_000); await b.game.arts.ask(c);
    expect(b.asks.length).toBe(1);
  });
});

describe('on a running server', () => {
  let s: RunningServer | undefined;
  afterEach(async () => { await s?.close(); s = undefined; vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it('a new name is born with the moves the AI wrote, and one born without them is marked to receive them', async () => {
    let answers = true;
    for (const k of Object.keys(process.env)) if (/_API_KEY$|^FATE_AI|^OLLAMA/.test(k)) vi.stubEnv(k, '');
    vi.stubEnv('GEMINI_API_KEY', 'test');
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
      if (!answers) return new Response('{}', { status: 429 });
      const content = String(init.body).includes('next') && String(init.body).includes('temperament') ? example('elsa') : {};
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    });
    s = await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {} });
    const create = (name: string) => new Promise<CharacterState>((done, fail) => {
      const ws = new WebSocket(`ws://127.0.0.1:${s!.port}/ws`);
      ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello' })); ws.send(JSON.stringify({ t: 'createCharacter', name })); });
      ws.on('message', (d) => { const m = JSON.parse(String(d)) as S2C; if (m.t === 'characterCreated') { ws.close(); done(m.character); } if (m.t === 'error') fail(new Error(m.message)); });
    });
    const a = await create('Quilmarest');
    expect(a.genome.arts!.jobs.length).toBe(6);
    expect(a.skills.map((x) => x.name)).toEqual([a.genome.arts!.basic.name, ...a.genome.arts!.jobs[0]!.map((m) => m.name)]);
    answers = false;
    const b = await create('Vorndakel');
    expect(b.genome.arts).toBeUndefined(); expect(b.pathPending).toBe(true); expect(b.skills.length).toBeGreaterThan(1);
  }, 30_000);
});
