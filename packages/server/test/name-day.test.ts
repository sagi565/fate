import { afterEach, describe, expect, it } from 'vitest';
import { NameDay, nextQuotaDay } from '../src/core/nameDay';
import { startFateServer, type RunningServer } from '../src/core/server';
import { JsonStore } from '../src/persist/store';
import { TestClient } from './support/client';

describe('new names per day', () => {
  it('the day starts at midnight Pacific, summer and winter, and on the days the clock changes', () => {
    for (const [at, next] of [['2026-12-27T07:59:00Z', '2026-12-27T08:00:00Z'], ['2026-12-27T08:00:00Z', '2026-12-28T08:00:00Z'], ['2026-07-01T12:00:00Z', '2026-07-02T07:00:00Z'], ['2027-03-14T08:30:00Z', '2027-03-15T07:00:00Z'], ['2026-11-01T07:30:00Z', '2026-11-02T08:00:00Z']] as const)
      expect(new Date(nextQuotaDay(Date.parse(at))).toISOString().replace('.000', ''), at).toBe(next);
  });
  it('counts only births, holds places for names being written, and remembers over a restart', () => {
    let now = Date.parse('2026-12-27T12:00:00Z'); const store = new JsonStore({ dir: '/nonexistent', persist: false });
    const d = new NameDay(store, 2, () => now);
    expect(d.take()).toBe('ok'); d.done(false); expect(d.today().left).toBe(2);
    expect(d.take()).toBe('ok'); expect(d.take()).toBe('ok'); expect(d.take()).toBe('busy');
    d.done(true); d.done(true); expect(d.take()).toBe('full');
    expect(new NameDay(store, 2, () => now).take()).toBe('full');
    now = Date.parse('2026-12-28T08:00:00Z'); expect(d.today()).toMatchObject({ left: 2, limit: 2 }); expect(d.take()).toBe('ok');
  });
});

describe('on the server', () => {
  let s: RunningServer | undefined; const clients: TestClient[] = [];
  afterEach(async () => { for (const c of clients.splice(0)) c.ws.close(); await s?.close(); s = undefined; });
  it('the last name of the day is born, the next is refused before the AI hears of it, and players go on', async () => {
    s = await startFateServer({ port: 0, persist: false, staticDir: null, log: () => {}, namesPerDay: 1 });
    const join = () => { const c = new TestClient(`ws://127.0.0.1:${s!.port}/ws`); clients.push(c); return c; };
    const a = join(); const b = join(); await b.opened;
    const told = b.waitFor('namesToday'); b.send({ t: 'hello', client: 'x' }); expect((await told).left).toBe(1);
    const news = b.waitFor('namesToday', (m) => m.left === 0);
    const made = await a.create('Digit'); await news;
    let asked = 0; const names = (s.game as unknown as { adapters: { names: Record<string, unknown> } }).adapters.names, real = names.analyzeName as (n: string) => unknown;
    names.analyzeName = (n: string) => { asked++; return real(n); };
    const err = b.waitFor('error'); b.send({ t: 'createCharacter', name: 'Vorndakel' }); expect((await err).code).toBe('names_out'); expect(asked).toBe(0);
    names.analyzeName = real;
    const back = b.waitFor('loggedIn'); b.send({ t: 'login', token: made.token }); expect((await back).character.id).toBe(made.character.id);
  });
});
