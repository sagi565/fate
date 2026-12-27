import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { analyzeName } from '@fate/name-engine';
import { readBirth, readJobs, withJobs } from '@fate/skill-forge';
import { swingMs } from '@fate/shared';
import type { AiDirector, ArtAsk, ArtPath, CharacterState, S2C } from '@fate/shared';
import { createAiDirector, memoryKv } from '../src/ai';
import { Game } from '../src/core/game';
import { loadAdapters } from '../src/core/adapters/index';
import { createCharacterState, emptyLedger } from '../src/core/character';
import { rawBirth, rawJobs } from './support/spells';
import { startFateServer, type RunningServer } from '../src/core/server';
import { JsonStore } from '../src/persist/store';

const birth = (name: string): ArtPath => readBirth(rawBirth(), name).path!;
/** As the director answers: a birth, or the path with the jobs that were asked for written into it. */
const answerOf = (a: ArtAsk): ArtPath => (a.held ? withJobs(a.held, readJobs(rawJobs(a.jobs.map((x) => x + 1)), a.genome.display, a.jobs, a.held).moves) : birth(a.genome.display));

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

describe('attacks are invented by the AI', () => {
  it('a birth is one call, kept for the next start of the server; later jobs are asked for with everything held', async () => {
    const kv = memoryKv(), said: { tier: string; user: string }[] = [];
    const transport = { online: true, models: { smart: 's', fast: 'f' }, async callJson(r: { tier: string; user: string }) { said.push(r); return r.user.includes('"plan"') ? rawJobs([2, 3]) : rawBirth(); } } as never;
    const ask: ArtAsk = { genome: analyzeName('IceQueen'), jobs: [] }, make = () => createAiDirector({ transport, kv, log: () => {} });
    const a = await make().designArts!(ask), b = await make().designArts!(ask);
    expect(a!.titles.length).toBe(6); expect(a!.jobs.map((x) => x.length)).toEqual([1, 0, 0, 0, 0, 0]); expect(b).toEqual(a);
    expect(said.length).toBe(1); expect(said[0]!.tier).toBe('fast');
    const c = await make().designArts!({ ...ask, held: a!, jobs: [1, 2] });
    expect(c!.jobs.map((x) => x.length)).toEqual([2, 2, 2, 0, 0, 0]); expect(c!.basic).toEqual(a!.basic);
    expect(JSON.parse(said[1]!.user)).toMatchObject({ jobs: [2, 3], has: [expect.stringContaining('Toss'), expect.stringContaining('Burst')] });
  });

  it('an answer that misses goes back once with what is wrong, and is still better than nothing', async () => {
    const miss = rawBirth() as { first: { pieces: { x: string; life: string }[] }; basic: { pieces: { x: string; life: string }[] } };
    for (const m of [miss.first, miss.basic]) { m.pieces[0]!.x = 'mix(20,tx,u*u)'; m.pieces[0]!.life = '1.6'; }
    const said: string[] = [];
    const transport = { online: true, models: { smart: 's', fast: 'f' }, async callJson(r: { user: string }) { said.push(r.user); return miss; } } as never;
    const p = await createAiDirector({ transport, kv: memoryKv(), log: () => {} }).designArts!({ genome: analyzeName('Kevin'), jobs: [] });
    expect(p).not.toBeNull(); expect(said.length).toBe(2); expect(said[1]).toContain('too late');
  });

  it('an answer that claims to be a finished path is read like any other', async () => {
    let n = 0;
    const transport = { online: true, models: { smart: 's', fast: 'f' }, async callJson() { return n++ ? rawBirth() : { v: 2, titles: [], jobs: [[]] }; } } as never;
    const p = await createAiDirector({ transport, kv: memoryKv(), log: () => {} }).designArts!({ genome: analyzeName('Kevin'), jobs: [] });
    expect(n).toBe(2); expect(p!.basic.spell).toBeDefined();
  });

  it('nobody holds fewer attacks after the change than before, in any job, for any rank', async () => {
    for (const rank of ['E', 'C', 'S'] as const) for (const index of [0, 1, 3, 5]) {
      const w = await world(answerOf), c = w.born('Samurai'), forge = (await loadAdapters(() => {})).forge;
      const at = { rank, rankPower: c.genome.rankPower, deeds: forge.deedVectorFromLedger(emptyLedger()) };
      c.rank = rank; c.genome.birthRank = rank; c.level = c.job.level = [1, 10, 60, 150][[0, 1, 3, 5].indexOf(index)]!; c.job.rankAtAdvancement = rank;
      for (let j = 1; j <= index; j++) c.skills = [...c.skills, ...forge.forgeJob({ genome: c.genome, ...at, jobIndex: j, level: c.level, previousSkills: c.skills }).newSkills];
      c.job.index = index; w.store.set('characters', c.id, c);
      const ids = c.skills.map((s) => s.id).sort();
      expect(await w.game.arts.ask(c)).toBe(true);
      expect(w.load(c).skills.map((s) => s.id).sort(), `${rank} job ${index}`).toEqual(ids);
    }
  });

  it('a character from before keeps the old attacks until every job they hold is written, then all change at once', async () => {
    let quota = 1;
    const w = await world((a) => (quota-- > 0 ? answerOf(a) : null)), c = w.born('Zoro');
    c.job = { ...c.job, index: 3 }; c.level = 40; w.store.set('characters', c.id, c);
    const before = JSON.stringify(c.skills);
    await w.game.arts.ask(c);
    expect(JSON.stringify(w.load(c).skills)).toBe(before); expect(w.game.arts.wants(w.load(c))).toEqual([1, 2]);
    quota = 9;
    await w.game.arts.ask(w.load(c));
    expect(w.asks.length).toBe(2); // resting: an empty quota is not asked again at once
    w.pass(6 * 60_000);
    expect(await w.game.arts.ask(w.load(c))).toBe(true);
    const now = w.load(c), path = now.genome.arts!, names = now.skills.map((s) => s.name);
    expect(path.v).toBe(2);
    for (const m of [path.basic, ...path.jobs.slice(0, 4).flat()]) expect(names).toContain(m.name);
    expect(now.skills.filter((s) => s.kind !== 'passive').every((s) => s.components.some((x) => x.type === 'spell'))).toBe(true);
    expect(now.hotbar).toContain(now.skills.find((s) => s.name === path.jobs[0]![0]!.name)!.id);
    w.pass(3 * 3600_000); expect(w.game.arts.wants(now)).toBeUndefined();
  });

  it('the next job is written a few levels ahead, with their deeds; what they hold stays', async () => {
    const w = await world(answerOf), c = w.born('Kevin');
    await w.game.arts.ask(c);
    const born = w.load(c), before = JSON.stringify(born.skills);
    expect(w.game.arts.ready(born)).toBe(false); expect(w.game.arts.wants(born)).toBeUndefined();
    born.level = 8; w.store.set('characters', born.id, born); await w.game.arts.ask(born);
    expect(w.asks.at(-1)).toMatchObject({ jobs: [1] }); expect(w.asks.at(-1)!.deeds).toBeDefined();
    const next = w.load(born);
    expect(JSON.stringify(next.skills)).toBe(before); expect(w.game.arts.ready(next)).toBe(true); expect(w.game.arts.wants(next)).toBeUndefined();
  });

  it('nobody is asked for again right after a restart when the AI had no answer', async () => {
    const a = await world(() => null), c = a.born('Kevin');
    await a.game.arts.ask(c);
    const b = await world(() => null, a.store);
    await b.game.arts.ask(c); expect(b.asks.length).toBe(0);
    b.pass(6 * 60_000); await b.game.arts.ask(c); expect(b.asks.length).toBe(1);
  });
});

describe('on a running server', () => {
  let s: RunningServer | undefined;
  afterEach(async () => { await s?.close(); s = undefined; vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  let spells = 0;
  it('a new name is born with the moves the AI wrote, and one born without them is marked to receive them', async () => {
    let answers = true;
    for (const k of Object.keys(process.env)) if (/_API_KEY$|^FATE_AI|^OLLAMA/.test(k)) vi.stubEnv(k, '');
    vi.stubEnv('GEMINI_API_KEY', 'test');
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
      if (!answers) return new Response('{}', { status: 429 });
      const content = String(init.body).includes('TASK: a new hero is born') ? rawBirth() : {};
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    });
    s = await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {} });
    const create = (name: string) => new Promise<CharacterState>((done, fail) => {
      const ws = new WebSocket(`ws://127.0.0.1:${s!.port}/ws`);
      ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello' })); ws.send(JSON.stringify({ t: 'createCharacter', name })); });
      ws.on('message', (d) => { const m = JSON.parse(String(d)) as S2C; if (m.t === 'spells') spells += m.list.length; if (m.t === 'characterCreated') { ws.close(); done(m.character); } if (m.t === 'error') fail(new Error(m.message)); });
    });
    const a = await create('Quilmarest');
    expect(a.genome.arts).toBeUndefined(); // the drawings travel once, apart from the character
    expect(a.skills.map((x) => x.name)).toEqual(['Round Toss', 'Round Burst']);
    expect(spells).toBe(2);
    answers = false;
    const b = await create('Vorndakel');
    expect(b.genome.arts).toBeUndefined(); expect(b.pathPending).toBe(true); expect(b.skills.length).toBeGreaterThan(1);
  }, 30_000);
});

describe('power', () => {
  it('comes from the rank, never from what the AI wrote: a wild attack is worth no more than a plain one', async () => {
    const forge = (await loadAdapters(() => {})).forge;
    const wild = rawBirth() as { first: { pieces: { n: number; hits?: boolean; again?: number; life: string; w: string; h: string }[] } };
    Object.assign(wild.first.pieces[0]!, { n: 24, again: 0.08, life: '2.5', w: '500', h: '500' });
    const total = (raw: object, rank: 'S' | 'E'): number => {
      const genome = { ...analyzeName('Kevin'), birthRank: rank, rankPower: rank === 'S' ? 95 : 10, arts: readBirth(raw, 'Kevin').path! };
      const o = forge.forgeJob({ genome, rank, rankPower: genome.rankPower, jobIndex: 0, level: 1, deeds: forge.deedVectorFromLedger(emptyLedger()), previousSkills: [] });
      const s = o.newSkills.find((x) => !x.id.endsWith(':basic') && x.kind !== 'passive')!, c = s.components.find((x) => x.type === 'spell')!;
      return (c.damagePct * c.blows) / swingMs(s); // a long attack keeps the body busy: what counts is damage in a second
    };
    expect(total(wild, 'E')).toBeLessThanOrEqual(total(rawBirth(), 'E') * 1.05);
    expect(total(rawBirth(), 'S')).toBeGreaterThan(total(wild, 'E'));
  });
});
