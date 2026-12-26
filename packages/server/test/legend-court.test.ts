// The court of a Sovereign: seats, titles, protection that never breaks the hierarchy, and the army.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RANKS, type C2S, type CharacterState, type NameGenome, type Rank, type SkillDef } from '@fate/shared';
import { skillBudget, skillCost } from '@fate/skill-forge';
import { computeDerived, initialStats, rankMultiplier } from '../src/core/character';
import { startFateServer } from '../src/core/server';
import { computeDamage, dealDamage } from '../src/world/combat';
import type { SystemContext } from '../src/core/system';
import { createLegendSystem } from '../src/systems/legend';
import {
  ARMY_MAX, COURT_CAPACITY, COURT_GUARD_NEAR, COURT_GUARD_ONLINE, COURT_INVITE_TTL, COURT_REINVITE_MS, COURT_SHIELD_LOST_MS,
  MUSTER_COOLDOWN, MUSTER_DURATION, armySize, courtRole, monsterMult, type CourtRecord,
} from '../src/systems/legend/court';
import { makeWorld, type FakePlayer } from './social-fake';
import { TestClient } from './support/client';

const genome = (rankPower: number, over: Partial<NameGenome> = {}) => ({
  rankPower, archetype: 'knight', elements: ['fire'], tags: [], concept: '', flags: [], palette: { primary: '#aa3333' }, seed: 'x', ...over,
}) as unknown as NameGenome;

function toughChar(rank: Rank, rankPower: number, level: number, gearHp = 0, gearDef = 0): CharacterState {
  const g = genome(rankPower);
  const stats = initialStats(g);
  stats.vit += level * 2;
  const equipment = gearHp || gearDef ? [{ stats: { hp: gearHp, def: gearDef } } as never] : [];
  return { rank, level, stats, genome: g, derived: computeDerived({ level, rank, rankPower, stats, genome: g, equipment, buffs: [] }) } as unknown as CharacterState;
}

function world() {
  const w = makeWorld();
  const casts: { id: string; skill: SkillDef }[] = [];
  w.ctx.castSkillAs = (id, skill) => { casts.push({ id, skill }); return null; };
  let legend = createLegendSystem(w.ctx);
  const join = (name: string, rank: Rank, o: { rankPower?: number; mapId?: string; genome?: Partial<NameGenome> } = {}): FakePlayer => {
    const p = w.add(name, { rank, mapId: o.mapId ?? 'field' });
    const t = toughChar(rank, o.rankPower ?? 20, 10);
    Object.assign(p.char, { genome: genome(o.rankPower ?? 20, o.genome), stats: t.stats, derived: t.derived });
    w.storage.set('characters', p.id, { id: p.id });
    legend.onPlayerJoin?.(p);
    return p;
  };
  const send = (p: FakePlayer, m: C2S) => legend.onMessage?.(p, m);
  const pass = (ms: number) => { w.advance(ms); legend.onTick?.(ms); };
  const seat = (lord: FakePlayer, who: FakePlayer) => {
    pass(2000);
    send(lord, { t: 'courtInvite', targetName: who.name });
    send(who, { t: 'courtAccept', courtId: lord.id });
  };
  return {
    ...w, casts, join, send, pass, seat,
    get legend() { return legend; },
    court: (p: FakePlayer) => w.last(p, 'court')?.court,
    quit(p: FakePlayer) { legend.onPlayerLeave?.(p); w.players.delete(p.id); },
    back(p: FakePlayer) { w.players.set(p.id, p); legend.onPlayerJoin?.(p); },
    restart() { legend = createLegendSystem(w.ctx as SystemContext); },
  };
}

describe('seats', () => {
  it('only an S calls, and only lower ranks take a seat, in one court', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), hera = w.join('Hera', 'S'), knight = w.join('Lancer', 'A'), bob = w.join('Bob', 'E');
    w.send(knight, { t: 'courtInvite', targetName: 'Bob' });
    expect(w.errors(knight)).toContain('court.rank');
    w.send(zeus, { t: 'courtInvite', targetName: 'Hera' });
    expect(w.errors(zeus)).toContain('court.refused');
    expect(w.last(hera, 'courtInvite')).toBeUndefined();
    w.seat(zeus, bob);
    expect(w.last(bob, 'courtInvite')).toMatchObject({ courtId: zeus.id, from: 'Zeus' });
    expect(w.court(bob)).toMatchObject({ you: 'member', lord: { name: 'Zeus', online: true }, shielded: true });
    expect(w.court(zeus)).toMatchObject({ you: 'lord', army: 1, members: [{ name: 'Bob', title: 'Torchbearer of Zeus', online: true }] });
    w.seat(hera, bob);
    expect(w.errors(hera)).toContain('court.refused');
    expect(w.court(bob)?.lord.name).toBe('Zeus');
  });

  it('a call needs a fresh answer, waits its turn and ends by itself', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), bob = w.join('Bob', 'E'), ann = w.join('Ann', 'D');
    w.send(bob, { t: 'courtAccept', courtId: zeus.id });
    expect(w.errors(bob)).toEqual(['court.noInvite']);
    w.send(zeus, { t: 'courtInvite', targetName: 'bob' });
    w.send(zeus, { t: 'courtInvite', targetName: 'Ann' });
    expect(w.errors(zeus)).toEqual(['court.slow']);
    w.pass(COURT_INVITE_TTL + 1);
    w.send(bob, { t: 'courtAccept', courtId: zeus.id });
    expect(w.court(bob)).toBeNull();
    w.send(zeus, { t: 'courtInvite', targetName: 'Bob' });
    expect(w.errors(zeus)).toContain('court.again');
    w.pass(COURT_REINVITE_MS);
    w.send(zeus, { t: 'courtInvite', targetName: 'Bob' });
    w.send(bob, { t: 'courtDecline', courtId: zeus.id });
    w.send(bob, { t: 'courtAccept', courtId: zeus.id });
    expect(w.court(bob)).toBeNull();
    // an answer that comes after the throne is lost is worth nothing
    w.pass(2000);
    w.send(zeus, { t: 'courtInvite', targetName: 'Ann' });
    zeus.char.rank = 'A';
    w.send(ann, { t: 'courtAccept', courtId: zeus.id });
    expect(w.court(ann)).toBeNull();
    // odd input is survived
    w.send(bob, { t: 'courtInvite', targetName: undefined } as never);
    w.send(bob, { t: 'courtAccept', courtId: {} } as never);
    w.send(bob, { t: 'courtDismiss', memberId: null } as never);
  });

  it('has a limited number of seats', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S');
    for (let i = 0; i < COURT_CAPACITY; i++) w.seat(zeus, w.join(`Soul${'abcdefghijklmnop'[i]}`, 'E'));
    const late = w.join('Late', 'E');
    w.seat(zeus, late);
    expect(w.court(late)).toBeNull();
    expect(w.court(zeus)?.members).toHaveLength(COURT_CAPACITY);
    expect(w.court(zeus)?.army).toBe(ARMY_MAX);
  });

  it('members leave, are dismissed, or the lord dissolves it all', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), a = w.join('Ann', 'D'), b = w.join('Bob', 'E'), c = w.join('Cat', 'C');
    for (const p of [a, b, c]) w.seat(zeus, p);
    w.send(a, { t: 'courtLeave' });
    expect(w.court(a)).toBeNull();
    expect(w.legend.courtTitleOf!(a.id)).toBeUndefined();
    w.send(b, { t: 'courtDismiss', memberId: c.id });
    expect(w.errors(b)).toContain('court.notMember');
    w.send(zeus, { t: 'courtDismiss', memberId: b.id });
    expect(w.court(b)).toBeNull();
    expect(w.court(zeus)?.members.map((m) => m.name)).toEqual(['Cat']);
    w.send(zeus, { t: 'courtLeave' });
    expect(w.court(c)).toBeNull();
    expect(w.court(zeus)).toBeNull();
    expect(w.storage.all('courts')).toHaveLength(0);
  });
});

describe('titles', () => {
  it('give every rank a role that fits a nameplate', () => {
    for (const r of ['A', 'B', 'C', 'D', 'E'] as Rank[]) for (const rp of [0, 100]) for (const arch of ['knight', 'mage', 'ninja', 'chef', undefined] as const) {
      const role = courtRole(r, rp, arch);
      expect(role.length).toBeGreaterThan(3);
      expect(`${role} of Abcdefghijklmnop`.length).toBeLessThanOrEqual(33);
    }
    expect(courtRole('A', 90, 'mage')).toBe('Right Hand');
    expect(courtRole('B', 10, 'knight')).toBe('Blade');
    const all = RANKS.filter((r) => r !== 'S').map((r) => courtRole(r, 10, 'knight'));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('rank changes', () => {
  it('a fallen lord keeps the seats but gives nothing until the throne is won back', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), bob = w.join('Bob', 'E'), foe = w.join('Foe', 'A');
    w.seat(zeus, bob);
    zeus.char.rank = 'A';
    w.pass(1000);
    expect(w.court(bob)).toMatchObject({ suspended: true, shielded: false, shieldPct: 0, army: 0 });
    expect(w.legend.courtTitleOf!(bob.id)).toBeUndefined();
    expect(w.legend.vetoHarm!(foe.id, bob.id)).toBe(false);
    expect(w.legend.damageTakenMult!(bob.id, 'mob')).toBe(1);
    w.send(zeus, { t: 'courtMuster' });
    expect(w.casts).toHaveLength(0);
    zeus.char.rank = 'S';
    w.pass(1000);
    expect(w.court(bob)?.suspended).toBeUndefined();
    expect(w.legend.courtTitleOf!(bob.id)).toBe('Torchbearer of Zeus');
  });

  it('a member who becomes S leaves with honor; other rises change the title', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), ann = w.join('Ann', 'B'), bob = w.join('Bob', 'E');
    w.seat(zeus, ann); w.seat(zeus, bob);
    bob.char.rank = 'D';
    ann.char.rank = 'S';
    w.pass(1000);
    expect(w.court(ann)).toBeNull();
    expect(w.court(zeus)?.members).toMatchObject([{ name: 'Bob', rank: 'D', title: 'Herald of Zeus' }]);
    w.seat(ann, w.join('Newcomer', 'E'));
    expect(w.court(ann)).toMatchObject({ you: 'lord', members: [{ name: 'Newcomer' }] });
  });
});

describe('protection from players', () => {
  it('stops everyone below S while the lord is online, except from those who strike first', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), bob = w.join('Bob', 'E'), foe = w.join('Foe', 'A'), hera = w.join('Hera', 'S');
    w.seat(zeus, bob);
    const veto = (a: FakePlayer, b: FakePlayer) => w.legend.vetoHarm!(a.id, b.id);
    expect(veto(foe, bob)).toBe(true);
    expect(veto(hera, bob)).toBe(false);
    expect(veto(bob, foe)).toBe(false);
    expect(veto(foe, zeus)).toBe(false);
    expect([veto(zeus, bob), veto(bob, zeus)]).toEqual([true, true]); // the army must spare its own court
    // hitting back at an S is no crime
    w.legend.onPlayerHit!(hera.id, bob.id);
    w.legend.onPlayerHit!(bob.id, hera.id);
    expect(veto(foe, bob)).toBe(true);
    // striking first is
    w.legend.onPlayerHit!(bob.id, foe.id);
    expect(veto(foe, bob)).toBe(false);
    w.pass(1000);
    expect(w.court(bob)?.shielded).toBe(false);
    w.pass(COURT_SHIELD_LOST_MS);
    expect(veto(foe, bob)).toBe(true);
    expect(w.court(bob)?.shielded).toBe(true);
    Object.assign(bob, { pvpFlags: new Map([['outlaw', {}]]) });
    expect(veto(foe, bob)).toBe(false);
    Object.assign(bob, { pvpFlags: new Map() });
    w.quit(zeus);
    expect(veto(foe, bob)).toBe(false);
    w.pass(1000);
    expect(w.court(bob)).toMatchObject({ shielded: false, shieldPct: 0, lord: { online: false } });
  });
});

describe('protection from monsters', () => {
  it('is 5% with the lord online and 10% beside them, for monsters only', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S', { mapId: 'meadow' }), bob = w.join('Bob', 'E', { rankPower: 5 });
    w.seat(zeus, bob);
    expect(w.legend.damageTakenMult!(bob.id, 'mob')).toBeCloseTo(1 - COURT_GUARD_ONLINE);
    zeus.mapId = 'field';
    expect(w.legend.damageTakenMult!(bob.id, 'mob')).toBeCloseTo(1 - COURT_GUARD_NEAR);
    expect(w.legend.damageTakenMult!(bob.id, 'player')).toBe(1);
    expect(w.legend.damageTakenMult!(zeus.id, 'mob')).toBe(1);
  });

  it('never lifts a member to the next rank, whatever the name power, level or gear', () => {
    /** how much raw monster attack it takes to bring this character down */
    const stands = (c: CharacterState, mult: number, atk: number) => c.derived.maxHp / (computeDamage(atk, 100, c.derived.def, false) * mult);
    let helped = 0;
    for (const [i, rank] of RANKS.slice(0, 5).entries()) {
      const next = RANKS[i + 1]!;
      for (const level of [1, 10, 60, 200]) for (const rp of [0, 25, 50, 75, 90, 99, 100]) for (const [hp, def] of [[0, 0], [400, 120], [6000, 900]]) {
        const me = toughChar(rank, rp, level, hp, def), above = toughChar(next, 0, level, hp, def);
        const mult = monsterMult(me, COURT_GUARD_NEAR);
        expect(mult).toBeLessThanOrEqual(1);
        expect(mult).toBeGreaterThanOrEqual(1 - COURT_GUARD_NEAR);
        // name powers already overlap between E/D and D/C: there protection must simply do nothing
        if (rankMultiplier(rank, rp) >= rankMultiplier(next, 0)) { expect(mult).toBe(1); continue; }
        if (mult < 1) helped++;
        for (const atk of [20, 300, 5000]) {
          const mine = stands(me, mult, atk), theirs = stands(above, 1, atk);
          if (mult < 1) expect(mine, `${rank}${rp} vs ${next}0 at ${level}`).toBeLessThan(theirs);
        }
      }
    }
    expect(helped).toBeGreaterThan(50);
  });
});

describe('the army', () => {
  it('needs a court, grows with every seat and rests between calls', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), bob = w.join('Bob', 'E'), ann = w.join('Ann', 'D');
    w.send(zeus, { t: 'courtMuster' });
    expect(w.errors(zeus)).toEqual(['court.empty']);
    w.seat(zeus, bob);
    w.send(bob, { t: 'courtMuster' });
    expect(w.errors(bob)).toContain('court.rank');
    w.send(zeus, { t: 'courtMuster' });
    w.seat(zeus, ann);
    w.send(zeus, { t: 'courtMuster' });
    expect(w.casts).toHaveLength(1);
    expect(w.last(bob, 'skillFx')).toBeTruthy();
    // dissolving and founding again is no way around the wait
    w.send(zeus, { t: 'courtLeave' });
    w.pass(COURT_REINVITE_MS);
    w.seat(zeus, bob);
    w.send(zeus, { t: 'courtMuster' });
    expect(w.casts).toHaveLength(1);
    w.pass(MUSTER_COOLDOWN);
    w.seat(zeus, ann);
    w.send(zeus, { t: 'courtMuster' });
    expect(w.casts).toHaveLength(2);
    const soldiers = (s: SkillDef) => s.components.reduce((n, c) => n + (c.type === 'summon' ? c.count : 0), 0);
    expect(w.casts.map((c) => soldiers(c.skill))).toEqual([1, 2]);
  });

  it('a full court is worth no more than one S ultimate, and a smaller one less', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S', { rankPower: 80 });
    const costs: number[] = [];
    const members: FakePlayer[] = [];
    for (let i = 0; i < COURT_CAPACITY; i++) {
      members.push(w.join(`Soul${'abcdefghijklmnop'[i]}`, 'E'));
      w.seat(zeus, members[i]!);
      w.pass(MUSTER_COOLDOWN);
      w.send(zeus, { t: 'courtMuster' });
      const s = w.casts[w.casts.length - 1]!.skill;
      expect(s.cooldownMs).toBe(MUSTER_COOLDOWN);
      for (const c of s.components) if (c.type === 'summon') expect(c.durationMs).toBe(MUSTER_DURATION);
      costs.push(skillCost(s));
    }
    expect(w.casts).toHaveLength(COURT_CAPACITY);
    for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeGreaterThan(costs[i - 1]!);
    expect(costs[costs.length - 1]).toBeLessThanOrEqual(skillBudget(zeus.char.level, 'S', 80, 'ultimate'));
    expect([armySize(0, 0), armySize(0, 1), armySize(1, 1), armySize(12, 0)]).toEqual([0, 1, 2, ARMY_MAX]);
  });
});

describe('keeping it', () => {
  it('survives a restart, bad data and deleted characters', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), bob = w.join('Bob', 'E'), ann = w.join('Ann', 'D');
    w.seat(zeus, bob); w.seat(zeus, ann);
    for (const p of [zeus, bob, ann]) w.quit(p);
    w.storage.delete('characters', ann.id);
    w.storage.set('courts', 'junk', { id: 'junk' });
    w.storage.set('courts', 'odd', { id: 'odd', name: 'Odd', members: [null, { id: 3 }, { id: bob.id, name: 'Bob', rank: 'Z' }] } as unknown as CourtRecord);
    w.restart();
    w.back(bob);
    expect(w.court(bob)).toMatchObject({ lord: { name: 'Zeus', online: false }, members: [{ name: 'Bob' }] });
    expect(w.legend.courtTitleOf!(bob.id)).toBe('Torchbearer of Zeus');
    w.back(zeus);
    w.pass(1000);
    expect(w.court(bob)).toMatchObject({ lord: { online: true }, shielded: true });
  });

  it('tells members about changes at most once a second', () => {
    const w = world();
    const zeus = w.join('Zeus', 'S'), bob = w.join('Bob', 'E');
    w.seat(zeus, bob);
    w.pass(1000);
    const before = w.all(bob, 'court').length;
    for (let i = 0; i < 20; i++) { zeus.mapId = i % 2 ? 'field' : 'town'; w.legend.onMapChange!(zeus, 'field', 'town'); w.pass(40); }
    w.pass(300);
    expect(w.all(bob, 'court').length - before).toBe(1);
    w.pass(5000);
    expect(w.all(bob, 'court').length - before).toBe(1);
  });
});

describe('on a real server', () => {
  it('seat, nameplate, army beside monsters, and all of it after a restart', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fate-court-'));
    const opts = { port: 0, staticDir: null, log: () => {}, dev: true, persist: true, store: 'sqlite' as const, dataDir: dir };
    try {
      const first = await startFateServer(opts);
      const url = `ws://127.0.0.1:${first.port}/ws`;
      const zeus = new TestClient(url, 'lord'), bob = new TestClient(url, 'member');
      await zeus.create('Zeus'); const { token } = await bob.create('Qzxv');
      const lordId = zeus.character!.id;
      const cmd = (c: TestClient, text: string) => c.send({ t: 'chat', channel: 'map', text });
      cmd(zeus, '/rank S');
      for (const c of [zeus, bob]) cmd(c, '/tp sunpetal_meadow');
      await expect.poll(() => zeus.snap?.players.length, { timeout: 5000 }).toBe(2);
      expect(zeus.character!.rank).toBe('S');
      const invited = bob.waitFor('courtInvite');
      zeus.send({ t: 'courtInvite', targetName: 'Qzxv' });
      bob.send({ t: 'courtAccept', courtId: (await invited).courtId });
      await expect.poll(() => zeus.snap?.players.find((p) => p.name === 'Qzxv')?.courtTitle, { timeout: 5000 }).toMatch(/of Zeus$/);
      cmd(zeus, '/spawn puddle_slime 5');
      zeus.send({ t: 'courtMuster' });
      await expect.poll(() => zeus.snap?.summons.length, { timeout: 5000 }).toBe(1);
      expect(zeus.snap!.summons[0]!.ownerId).toBe(lordId);

      // open PvP: the core itself refuses the hit, until the member strikes first
      const foe = new TestClient(url, 'foe');
      await foe.create('Lantern');
      const contested = [...first.game.ctx.maps()].find((m) => m.pvp === 'contested' && !m.rankReq)!;
      for (const c of [bob, foe]) { cmd(c, '/level 40'); cmd(c, `/tp ${contested.id}`); }
      await expect.poll(() => foe.snap?.players.length, { timeout: 5000 }).toBe(2);
      const [foeId, bobId] = [foe.character!.id, bob.character!.id];
      const online = first.game.online;
      for (const id of [foeId, bobId]) online.get(id)!.respawnShieldUntil = 0;
      expect(online.get(foeId)!.char.rank).not.toBe('S');
      expect(first.game.canAttack(foeId, bobId)).toBe(false);
      expect(first.game.canAttack(bobId, foeId)).toBe(true);
      const inst = first.game.maps.get(contested.id)!;
      const b = online.get(bobId)!;
      dealDamage(inst, b.source(b.basic, 'melee'), online.get(foeId)!, { pct: 10 });
      expect(first.game.canAttack(foeId, bobId)).toBe(true);
      zeus.close(); bob.close(); foe.close();
      await first.close();

      const second = await startFateServer(opts);
      const again = new TestClient(`ws://127.0.0.1:${second.port}/ws`, 'member');
      await again.opened;
      const court = again.waitFor('court', (m) => !!m.court, 8000);
      again.send({ t: 'login', token });
      expect((await court).court).toMatchObject({ you: 'member', lord: { name: 'Zeus', online: false }, shielded: false });
      again.close();
      await second.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 60_000);
});
