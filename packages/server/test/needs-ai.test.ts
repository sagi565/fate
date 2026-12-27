// Ofir (2026-12-27): no AI, no game. One bad answer is not "no AI", and nobody loses anything when the world closes.
import { afterEach, describe, expect, it } from 'vitest';
import type { AiDirector, ArtPath } from '@fate/shared';
import { readBirth } from '@fate/skill-forge';
import { analyzeName } from '@fate/name-engine';
import { createAiDirector, memoryKv } from '../src/ai';
import { AiHealth } from '../src/ai/health';
import { BadJsonError, ProviderError } from '../src/ai/openai';
import { startFateServer, type RunningServer } from '../src/core/server';
import { TestClient, sleep } from './support/client';
import { rawBirth } from './support/spells';

const example = rawBirth();

describe('is the AI there?', () => {
  const make = (kv = memoryKv()) => { const t = { now: 1e12 }, asked: number[] = []; const h = new AiHealth(() => t.now, kv, async () => { asked.push(t.now); }, () => {}); h.attach(kv); return { t, h, asked, kv }; };
  it('one failure, or several at once, are not the end; three in a row are', () => {
    const { t, h } = make();
    h.failed(); h.failed(); h.failed(); expect(h.state().up).toBe(true);
    t.now += 11_000; h.failed(); h.answered(); t.now += 11_000; h.failed(); t.now += 11_000; h.failed(); expect(h.state().up).toBe(true);
    t.now += 11_000; h.failed(); expect(h.state()).toEqual({ up: false });
    h.answered(); expect(h.state()).toEqual({ up: true });
  });
  it('an empty daily quota closes at once, says until when, survives a restart, and is asked about again only then', () => {
    const { t, h, kv } = make();
    h.failed(3600_000); expect(h.state()).toEqual({ up: false, until: t.now + 3600_000 });
    const again = make(kv); expect(again.h.state().up).toBe(false);
    again.h.pulse(); expect(again.asked.length).toBe(0);
    again.t.now += 3600_001; again.h.pulse(); expect(again.asked.length).toBe(1);
  });
});

describe('writing a path', () => {
  const ask = { genome: analyzeName('Digit'), jobs: [] };
  it('asks again when the answer is cut off or cannot be played', async () => {
    let n = 0; const said: string[] = [];
    const transport = { online: true, models: { smart: 's', fast: 'f' }, async callJson(r: { user: string }) { said.push(r.user); n++; if (n === 1) throw new BadJsonError('cut'); return n === 2 ? { nonsense: 1 } : example; } } as never;
    const ai = createAiDirector({ transport, kv: memoryKv(), log: () => {} });
    expect((await ai.designArts!(ask))!.jobs.length).toBe(6); expect(n).toBe(3); expect(ai.state!().up).toBe(true);
    expect(said[0]).not.toContain('unwritten');
  });
  it('a provider asking to slow down for a minute is not gone', async () => {
    const transport = { online: true, models: { smart: 's', fast: 'f' }, async callJson() { throw new ProviderError('slow down', 'x', 429); } } as never;
    const ai = createAiDirector({ transport, kv: memoryKv(), log: () => {} });
    expect(await ai.designArts!(ask)).toBeNull(); expect(ai.state!().up).toBe(true);
  });
});

describe('the world', () => {
  let s: RunningServer | undefined; const clients: TestClient[] = [];
  afterEach(async () => { for (const c of clients.splice(0)) c.ws.close(); await s?.close(); s = undefined; });
  const boot = async (path: () => ArtPath | null) => {
    const st = { up: true, until: undefined as number | undefined };
    s = await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {} });
    const g = s.game as unknown as { needsAi: boolean; ai: AiDirector };
    g.needsAi = true;
    g.ai = { online: true, state: () => ({ up: st.up, ...(st.until ? { until: st.until } : {}) }), designArts: async () => path(), judgeName: async () => null, npcLine: async () => null, writeQuest: async () => null, ideateSkills: async () => null, directEvent: async () => null } as unknown as AiDirector;
    const join = () => { const c = new TestClient(`ws://127.0.0.1:${s!.port}/ws`); clients.push(c); return c; };
    return { st, game: s.game, join };
  };

  it('closes for everybody, keeps their progress, and lets them back in', async () => {
    const w = await boot(() => readBirth(example, 'Digit').path), c = w.join();
    const made = await c.create('Digit');
    expect(made.character.skills.length).toBe(2);
    expect(made.character.hotbar.filter((x) => x && !x.startsWith('potion')).length).toBe(2);
    w.game.online.get(made.character.id)!.char.glyph = 777;
    w.st.up = false; w.st.until = 5e12;
    const shut = c.waitFor('gate'); w.game.watchAi();
    expect(await shut).toEqual({ t: 'gate', open: false, until: 5e12 }); expect(w.game.online.size).toBe(0);
    const no = c.waitFor('gate'); c.send({ t: 'login', token: made.token }); expect((await no).open).toBe(false); expect(w.game.online.size).toBe(0);
    const late = w.join(); await late.opened; const told = late.waitFor('gate'); late.send({ t: 'hello', client: 'x' }); expect((await told).open).toBe(false);
    w.st.up = true;
    const opened = c.waitFor('gate'); w.game.watchAi(); expect((await opened).open).toBe(true);
    const back = c.waitFor('loggedIn'); c.send({ t: 'login', token: made.token });
    expect((await back).character.glyph).toBe(777);
  });

  it('somebody who watches is sent the drawing of an attack before the attack itself, and only once', async () => {
    let n = 0; const w = await boot(() => readBirth(rawBirth(n++ ? 'Other' : 'Mine'), 'Digit').path), a = w.join(), b = w.join();
    const made = await a.create('Digit'); await b.create('Bruno');
    const mine = made.character.skills.find((k) => k.id.endsWith(':s1'))!, comp = mine.components.find((c) => c.type === 'spell')!;
    const id = comp.type === 'spell' ? comp.spell : '';
    w.game.online.get(made.character.id)!.char.mp = 999;
    for (let i = 0; i < 2; i++) { const seen = b.waitFor('skillFx', (m) => m.skill.id === mine.id); a.send({ t: 'cast', skillId: mine.id, aimX: 0, aimY: 0, facing: 1 }); await seen; await sleep(1700); }
    const drawn = b.received.flatMap((m, i) => (m.t === 'spells' && m.list.some((x) => x.id === id) ? [i] : []));
    expect(drawn.length).toBe(1); expect(drawn[0]).toBeLessThan(b.received.findIndex((m) => m.t === 'skillFx' && m.skill.id === mine.id));
  });

  it('nobody is born without attacks written for them, and the name stays free', async () => {
    let answer: ArtPath | null = null;
    const w = await boot(() => answer), c = w.join(); await c.opened;
    c.send({ t: 'hello', client: 'x' }); const err = c.waitFor('error'); c.send({ t: 'createCharacter', name: 'Digit' });
    expect((await err).code).toBe('ai_busy'); expect(w.game.online.size).toBe(0);
    answer = readBirth(example, 'Digit').path;
    const made = c.waitFor('characterCreated'); c.send({ t: 'createCharacter', name: 'Digit' });
    expect((await made).character.skills[0]!.name).toBe('Round Toss');
  });
});
