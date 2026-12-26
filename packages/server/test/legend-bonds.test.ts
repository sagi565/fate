// Name bonds: who may strike together, how a call is answered, and how hard it hits.
import { describe, expect, it } from 'vitest';
import { analyzeName } from '@fate/name-engine';
import type { BondView, CharacterState, MapDef, MobDef, NameRelation, Rank, S2C, SkillDef, SkillIdea } from '@fate/shared';
import { relateOffline } from '../src/systems/legend/offline';
import { relationKey } from '../src/systems/legend/relations';
import { createLegendSystem } from '../src/systems/legend';
import { CALL_MS, SCAN_MS, STRIKE_COOLDOWN_MS, compileStrike, strikeShare } from '../src/systems/legend/bonds';
import { computeDerived, createCharacterState } from '../src/core/character';
import { MapInstance } from '../src/world/mapInstance';
import { Player } from '../src/world/player';
import type { WorldHost } from '../src/world/types';
import { flush, makeCtx, makePlayer, type FakePlayer } from './events.fixture';

// ---------------------------------------------------------------------------- the rules
function world(o: { ai?: (a: string, b: string) => NameRelation | null } = {}) {
  const ctx = makeCtx({ aiOnline: !!o.ai });
  const asked: string[] = [];
  if (o.ai) ctx.ai.relateNames = async (ps) => ps.map(([a, b]) => { asked.push(`${a.name}+${b.name}`); return o.ai!(a.name, b.name); });
  const casts: { id: string; skill: SkillDef; x: number; facing: number }[] = [];
  ctx.castSkillAs = (id, skill, x, _y, facing) => { casts.push({ id, skill, x, facing }); return null; };
  const sys = createLegendSystem(ctx);
  const add = (name: string, rank: Rank, x: number, extra: { mapId?: string; partyId?: string } = {}): FakePlayer => {
    const p = makePlayer(name, { rank, x, level: 30, ...extra });
    p.char.genome = { ...analyzeName(name) };
    p.char.mp = 5000;
    ctx.add(p); sys.onPlayerJoin!(p);
    return p;
  };
  const pass = (ms: number) => { for (let t = 0; t < ms; t += 100) { ctx.t += 100; sys.onTick!(100); } };
  const press = (p: FakePlayer, aimX = p.x + 100) => sys.onMessage!(p, { t: 'bondStrike', aimX, aimY: 580, facing: 1 });
  const all = <T extends S2C['t']>(p: FakePlayer, t: T) => p.inbox.filter((m) => m.t === t) as Extract<S2C, { t: T }>[];
  const view = (p: FakePlayer): BondView[] => all(p, 'bonds').at(-1)?.bonds ?? [];
  return { ctx, sys, add, pass, press, all, view, casts, asked };
}
const rel = (a: string, b: string, bond: number): NameRelation => ({ ...relateOffline(analyzeName(a), analyzeName(b)), bond, bondTitle: 'The Written Pair', story: 'They were always one story.' });

describe('meeting', () => {
  it('needs a few seconds side by side, then tells both once', async () => {
    const w = world();
    const zeus = w.add('Zeus', 'S', 400), thor = w.add('Thor', 'A', 500);
    w.pass(2000);
    expect(w.view(zeus)).toEqual([]);
    w.pass(3500); await flush(); w.pass(3000);
    expect(w.view(zeus)[0]).toMatchObject({ partnerName: 'Thor', partnerRank: 'A', inRange: true, readyAt: 0, callUntil: 0 });
    expect(w.view(thor)[0]).toMatchObject({ partnerName: 'Zeus', partnerRank: 'S' });
    expect(w.all(zeus, 'notify')).toHaveLength(1);
    expect(w.all(thor, 'chat')).toHaveLength(1);
    expect(w.all(zeus, 'bonds')).toHaveLength(1); // nothing changed, nothing sent
  });
  it('a party counts anywhere, strangers and lower ranks never', () => {
    const w = world();
    const zeus = w.add('Zeus', 'S', 400, { partyId: 'p' }), thor = w.add('Thor', 'S', 500, { partyId: 'p', mapId: 'wood' });
    const low = w.add('Thor', 'B', 410), other = w.add('Banana', 'A', 420);
    w.pass(6000);
    expect(w.view(zeus).map((b) => b.partnerId)).toEqual([thor.id]);
    expect(w.view(zeus)[0]!.inRange).toBe(false);
    expect([w.view(low), w.view(other)]).toEqual([[], []]);
  });
  it('asks the AI once per pair that met, and the AI has the last word', async () => {
    const w = world({ ai: (a, b) => rel(a, b, a === 'Juliet' || b === 'Juliet' ? 98 : 5) });
    const romeo = w.add('Romeo', 'A', 400), juliet = w.add('Juliet', 'A', 450), zeus = w.add('Zeus', 'S', 5000), thor = w.add('Thor', 'S', 5050);
    w.add('Kevin', 'B', 420);
    w.pass(5000);
    await new Promise((r) => setTimeout(r, 1700));
    w.pass(60_000);
    expect(w.asked.sort()).toEqual(['Juliet+Romeo', 'Thor+Zeus']);
    expect(w.view(romeo)[0]).toMatchObject({ partnerName: 'Juliet', title: 'The Written Pair' });
    expect(w.all(juliet, 'notify')).toHaveLength(1);
    expect(w.view(zeus)).toEqual([]);
    expect(w.all(thor, 'notify')).toHaveLength(0);
  });
  it('ends the moment one of them falls below A', () => {
    const w = world();
    const zeus = w.add('Zeus', 'S', 400), thor = w.add('Thor', 'A', 500);
    w.pass(6000);
    w.press(zeus);
    thor.char.rank = 'B';
    w.press(thor);
    expect(w.casts).toEqual([]);
    w.pass(SCAN_MS + 100);
    expect([w.view(zeus), w.view(thor)]).toEqual([[], []]);
  });
});

describe('call and answer', () => {
  const pair = (rank: Rank = 'A') => { const w = world(); const zeus = w.add('Zeus', 'S', 400), thor = w.add('Thor', rank, 500); w.pass(6000); return { w, zeus, thor }; };

  it('both cast at one spot, everybody sees it, then both wait', () => {
    const { w, zeus, thor } = pair();
    const witness = w.add('Banana', 'E', 900);
    w.press(zeus);
    expect(w.view(thor)[0]).toMatchObject({ callBy: zeus.id, callUntil: w.ctx.t + CALL_MS });
    expect(w.casts).toEqual([]);
    w.pass(1000);
    w.press(thor, 300);
    expect(w.casts.map((c) => [c.id, c.x, c.facing])).toEqual([[zeus.id, 300, -1], [thor.id, 300, -1]]);
    expect(w.all(witness, 'bondStrike')).toHaveLength(1);
    expect(w.sys.vetoHarm!(zeus.id, thor.id)).toBe(true);
    expect(w.sys.vetoHarm!(zeus.id, witness.id)).toBe(false);
    expect(w.view(zeus)[0]!.readyAt).toBe(w.ctx.t + STRIKE_COOLDOWN_MS);
    w.press(zeus); w.press(thor);
    expect(w.casts).toHaveLength(2);
    w.pass(STRIKE_COOLDOWN_MS + 1000);
    expect(w.view(zeus)[0]!.readyAt).toBe(0);
    w.press(thor); w.press(zeus);
    expect(w.casts).toHaveLength(4);
  });
  it('an unanswered call fades; pressing twice alone does nothing', () => {
    const { w, zeus, thor } = pair();
    w.press(zeus); w.press(zeus);
    w.pass(CALL_MS + SCAN_MS + 200);
    expect(w.view(thor)[0]!.callUntil).toBe(0);
    expect(w.casts).toEqual([]);
  });
  it('one player cannot chain strikes with several partners', () => {
    const w = world();
    const zeus = w.add('Zeus', 'S', 400), thor = w.add('Thor', 'A', 450), twin = w.add('Thor', 'A', 500);
    w.pass(6000);
    w.press(zeus); w.press(thor); w.press(twin); w.press(zeus);
    w.press(twin); w.press(zeus);
    w.press(twin); w.press(thor);
    expect(w.casts.map((c) => c.id).filter((id) => id === zeus.id || id === thor.id || id === twin.id)).toHaveLength(2);
  });
  it('not dead, not in town, not in a duel, not without mana, not from afar', () => {
    const tries: ((x: ReturnType<typeof pair>) => void)[] = [
      ({ thor }) => { thor.char.hp = 0; },
      ({ zeus, thor }) => { zeus.mapId = thor.mapId = 'town'; },
      ({ thor }) => { (thor as { pvpFlags?: unknown }).pvpFlags = new Map([['duel', {}]]); },
      ({ thor }) => { thor.char.mp = 1; },
      ({ thor }) => { thor.x = 1500; },
    ];
    for (const spoil of tries) {
      const x = pair();
      x.w.press(x.zeus);
      spoil(x);
      x.w.press(x.thor);
      expect(x.w.casts).toEqual([]);
      expect(x.w.all(x.thor, 'error').length).toBe(1);
    }
  });
  it('waits for a running cast of the partner, but not forever', () => {
    const { w, zeus, thor } = pair();
    let busy = true;
    w.ctx.snapOf = (id) => ({ id, statuses: [], ...(busy && id === zeus.id ? { castSkillId: 'x' } : {}) }) as never;
    w.press(zeus); w.press(thor);
    expect(w.casts).toEqual([]);
    busy = false; w.pass(100);
    expect(w.casts).toHaveLength(2);
  });
  it('leaving, dying or changing the map hangs up', () => {
    for (const go of ['onPlayerLeave', 'onDeath', 'onMapChange'] as const) {
      const { w, zeus, thor } = pair();
      w.press(zeus);
      if (go === 'onPlayerLeave') { w.sys.onPlayerLeave!(zeus); w.ctx.online = w.ctx.online.filter((p) => p !== zeus); }
      if (go === 'onDeath') { zeus.char.hp = 0; w.sys.onDeath!(zeus.id); }
      if (go === 'onMapChange') { zeus.mapId = 'wood'; w.sys.onMapChange!(zeus, 'meadow', 'wood'); }
      w.press(thor);
      expect(w.casts).toEqual([]);
      w.pass(SCAN_MS + 100);
      expect(w.view(thor)[0]?.callUntil ?? 0).toBe(0);
    }
  });
  it('a judged pair from storage survives a restart', () => {
    const w = world();
    w.ctx.storage.set('nameRelations', relationKey(analyzeName('Romeo'), analyzeName('Juliet')), rel('Juliet', 'Romeo', 98));
    const romeo = w.add('Romeo', 'A', 400); w.add('Juliet', 'A', 450);
    w.pass(6000);
    expect(w.view(romeo)[0]).toMatchObject({ title: 'The Written Pair', partnerName: 'Juliet' });
  });
});

// ---------------------------------------------------------------------------- the numbers
const arena: MapDef = { id: 't', name: 'T', biome: 'meadow', width: 2000, height: 600, groundY: 500, platforms: [], ropes: [], portals: [], npcs: [], spawns: [], pvp: 'none', town: false, music: 'x', levelRange: [1, 200] };
const dummy = (def: number): MobDef => ({ id: 'dummy', name: 'Dummy', level: 30, hp: 1e9, atk: 0, def, xp: 0, glyph: [0, 0], speed: 0, element: 'none', boss: false, look: { shape: 'golem', palette: {}, size: 1.4 }, attacks: [], drops: [] });

type Who = { rank: Rank; rankPower: number };
/** Average damage a group deals to three dummies when all cast the pair's attack at once. */
function damage(who: Who[], strike: SkillIdea, level: number, runs = 14): number {
  const base = analyzeName('Zeus');
  const pairRel = { ...relateOffline(base, analyzeName('Thor')), strike };
  let sum = 0;
  for (let r = 0; r < runs; r++) {
    let now = 1_000_000 + r * 7919;
    const host = {
      now: () => now, canAttack: () => false, mobDef: () => dummy(level * 3), partyOf: () => undefined, broadcast: () => {}, log: () => {}, bossLine: () => {}, refreshDerived: () => {},
      onHitDealt: () => {}, onHealDone: () => {}, onPvpHit: () => {}, pvpHpFloor: () => 0, clanOf: () => undefined, onMobKilled: () => {}, onPlayerKilled: () => {},
    } as unknown as WorldHost;
    const inst = new MapInstance(arena, host);
    for (const x of [560, 640, 720]) inst.spawnMobs('dummy', 1, x, 0);
    who.forEach((w, i) => {
      const genome = { ...base, rankPower: w.rankPower };
      const char: CharacterState = createCharacterState({ id: `c${i}`, genome, rank: w.rank, job: { index: 0, title: '', family: 'common', rankAtAdvancement: w.rank, level: 1, skillIds: [], flavor: '', seed: '' } as never, skills: [], mapId: 't', startingItems: [], titles: [], now: 0 });
      char.level = level;
      char.derived = computeDerived({ level, rank: w.rank, rankPower: w.rankPower, stats: char.stats, genome, equipment: [], buffs: [] });
      char.hp = char.derived.maxHp; char.mp = char.derived.maxMp;
      const p = new Player(char, () => {}, 'a', false, {} as never, 0);
      inst.addPlayer(p, 480 - i * 2, 500);
      p.phys = { ...p.phys, grounded: true };
      expect(inst.castSkill(p, compileStrike(pairRel, { genome, rank: w.rank, level }, 'bond:x'), 640, 480, 1, false)).toBeNull();
    });
    // nailed down: otherwise a harder hit knocks them out of the attack and counts as weaker
    const spots = [...inst.mobs.values()].map((m) => [m, m.x] as const);
    for (let t = 0; t < 14_000; t += 33) { now += 33; inst.step(33); for (const [m, x] of spots) m.x = x; }
    for (const m of inst.mobs.values()) sum += m.maxHp - m.hp;
  }
  return sum / runs;
}
const idea = (...mechanics: SkillIdea['mechanics']): SkillIdea => ({ name: 'Joint Test', fantasy: '', description: 'Together.', kind: 'ultimate', mechanics });
const IDEAS: [string, SkillIdea][] = [
  ['thunder gods', relateOffline(analyzeName('Zeus'), analyzeName('Thor')).strike],
  ['sun and moon', relateOffline(analyzeName('Sun'), analyzeName('Moon')).strike],
  ['a storm on the ground', idea({ creates: 'storm', motion: 'lingers around', target: 'enemies', onHit: 'slow', element: 'wind' })],
  ['two blades', idea({ creates: 'sword', motion: 'slash combo', target: 'enemies', element: 'metal' })],
  ['an army', idea({ creates: 'wolves', motion: 'summons a pack', target: 'enemies', element: 'spirit' })],
];

describe('strength keeps the hierarchy', () => {
  const S0: Who = { rank: 'S', rankPower: 0 }, S9: Who = { rank: 'S', rankPower: 100 }, A0: Who = { rank: 'A', rankPower: 0 }, A9: Who = { rank: 'A', rankPower: 100 };
  it.each(IDEAS)('%s', (label, strike) => {
    for (const level of [10, 40, 120]) {
      const s = damage([S0], strike, level), a0 = damage([A0], strike, level), a9 = damage([A9], strike, level);
      const two = damage([A9, A9], strike, level), low = damage([A0, A0], strike, level), mixed = damage([S0, A9], strike, level), kings = damage([S9, S9], strike, level);
      if (process.env.BOND_NUMBERS) console.log(label, `Lv${level}`, Object.entries({ A0: a0, A9: a9, S0: s, A0A0: low, A9A9: two, S0A9: mixed, S9S9: kings }).map(([k, v]) => `${k} ${(v / s).toFixed(2)}`).join('  '), `S0=${Math.round(s)}`);
      expect(two).toBeLessThanOrEqual(s);          // two Nobles never outdo the ultimate of one Sovereign
      expect(low).toBeLessThanOrEqual(two * 1.02);
      expect(a9).toBeLessThan(s * 0.6);            // an A partner never hits like the S
      expect(mixed).toBeGreaterThan(s * 1.25);
      expect(kings).toBeGreaterThan(s * 1.9);
    }
  }, 60_000);
  it('a pair beats one own ultimate', () => {
    for (const rp of [0, 50, 100]) expect(2 * strikeShare('A', rp)).toBeGreaterThan(1.15);
    expect(strikeShare('S', 0)).toBe(1);
  });
});
