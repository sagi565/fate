// Players in the EU/EEA, the UK and Switzerland play without the AI, and it never hears of them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import type { AiDirector, S2C } from '@fate/shared';
import { leavingOut } from '../src/ai/without';
import { startFateServer, type RunningServer } from '../src/core/server';
import { isEurope } from '../src/net/europe';

vi.setConfig({ testTimeout: 60_000 });

describe('isEurope', () => {
  it('knows the addresses of European networks', () => {
    for (const ip of ['87.128.0.1', '::ffff:87.128.0.1', '86.128.0.1', '82.64.0.1', '85.0.0.1', '84.208.0.1', '2003:c0::1']) expect(isEurope(ip), ip).toBe(true);
    for (const ip of ['109.64.10.10', '2a06:c701::1', '73.1.1.1', '78.160.0.1', '127.0.0.1', '192.168.1.5', '::1', '?', '']) expect(isEurope(ip), ip).toBe(false);
  });
});

describe('leavingOut', () => {
  const heard: unknown[] = [];
  const tell = <T>(v: T) => async (...a: unknown[]) => { heard.push(a); return v; };
  const ai = {
    online: true, judgeName: tell({}), designLook: tell(null), designArts: tell(null), ideateSkills: tell([]), directEvent: tell({}), writeQuest: tell({}), npcLine: tell('Hi'),
    relateNames: async (pairs: unknown[]) => { heard.push(pairs); return pairs.map((_, i) => ({ theme: `t${i}` })); }, pickRivals: tell([]),
  } as unknown as AiDirector;
  const some = leavingOut(ai, new Set(['hans']));
  const n = (name: string) => ({ name, concept: '', tags: [], elements: [] });

  it('asks nothing about them and keeps the others in place', async () => {
    expect(await some.judgeName('Hans')).toBeNull();
    expect(await some.npcLine({ playerName: 'Hans' } as never)).toBeNull();
    expect(await some.writeQuest({ playerName: 'Hans' } as never)).toBeNull();
    expect(await some.ideateSkills({ genome: { display: 'Hans' } } as never)).toBeNull();
    expect(await some.designArts!({ genome: { display: 'Hans' } } as never)).toBeNull();
    expect(await some.directEvent({ players: [n('Dana'), n('Hans')], recentEvents: [] } as never)).toBeNull();
    expect(await some.pickRivals!([n('Dana'), n('Hans')], [])).toBeNull();
    expect(heard).toEqual([]);
    expect(await some.relateNames!([[n('Hans'), n('Noa')], [n('Dana'), n('Noa')]])).toEqual([null, { theme: 't0' }]);
    await some.directEvent({ players: [n('Dana')], recentEvents: ['Storm (Hans)', 'Flood (Noa)'] } as never);
    expect(JSON.stringify(heard)).not.toContain('Hans');
    expect(JSON.stringify(heard)).toContain('Flood');
  });
});

describe('on the server', () => {
  let s: RunningServer | undefined;
  afterEach(async () => { await s?.close(); s = undefined; vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  const asked: string[] = [];
  const boot = async () => {
    asked.length = 0;
    for (const k of Object.keys(process.env)) if (/_API_KEY$|^FATE_AI|^OLLAMA/.test(k)) vi.stubEnv(k, '');
    vi.stubEnv('GEMINI_API_KEY', 'test');
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => { asked.push(String(init.body)); return new Response('{}', { status: 400 }); });
    s = await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {}, clientIpHeader: 'x-ip' });
  };
  const create = (ip: string, name: string, token?: string) => new Promise<S2C>((done, fail) => {
    const ws = new WebSocket(`ws://127.0.0.1:${s!.port}/ws`, { headers: { 'x-ip': ip } });
    ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', token })); ws.send(JSON.stringify(token ? { t: 'login', token } : { t: 'createCharacter', name })); });
    ws.on('message', (d) => { const m = JSON.parse(String(d)) as S2C; if (m.t === 'characterCreated' || m.t === 'loggedIn') { ws.close(); done(m); } if (m.t === 'error') fail(new Error(m.message)); });
  });

  it('a new name is judged by the AI only from outside Europe', async () => {
    await boot();
    expect(s!.game.ai.online).toBe(true);
    const c = await create('87.128.0.1', 'Vorndakel');
    expect(asked.join()).not.toContain('Vorndakel');
    expect(s!.game.ai.leavesOut!('Vorndakel')).toBe(true);
    await create('109.64.10.10', 'Quilmarest');
    expect(asked.join()).toContain('Quilmarest');
    // Back home from a trip: the same character has the AI again.
    await create('109.64.10.10', '', (c as Extract<S2C, { t: 'characterCreated' }>).token);
    expect(s!.game.ai.leavesOut!('Vorndakel')).toBe(false);
  });
});
