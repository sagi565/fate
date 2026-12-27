import { describe, expect, it } from 'vitest';
import { analyzeName } from '@fate/name-engine';
import { SKILL_GEN, forgeJob } from '@fate/skill-forge';
import { isFree, swingMs, type CharacterState, type MapDef, type S2C, type SkillDef } from '@fate/shared';
import { Game } from '../src/core/game';
import { loadAdapters } from '../src/core/adapters/index';
import { createCharacterState } from '../src/core/character';
import { emptyLedger } from '../src/core/character';
import { fallbackDeedVector } from '../src/core/adapters/fallbackForge';
import { placeOnHotbar } from '../src/core/hotbar';
import { JsonStore } from '../src/persist/store';
import { MapInstance } from '../src/world/mapInstance';
import { applyStatus } from '../src/world/combat';
import { Player } from '../src/world/player';
import type { WorldHost } from '../src/world/types';

const deeds = fallbackDeedVector(emptyLedger());
function make(name: string, jobs = 1): CharacterState {
  const genome = analyzeName(name);
  let skills: SkillDef[] = [], job = undefined as never;
  const history: unknown[] = [];
  for (let j = 0; j < jobs; j++) {
    const o = forgeJob({ genome, rank: 'A', rankPower: genome.rankPower, jobIndex: j, level: [1, 10, 30][j], deeds, previousSkills: skills } as never);
    if (job) history.push(job);
    job = o.job as never; skills = [...o.upgradedSkills, ...o.newSkills];
  }
  const c = createCharacterState({ id: `c_${name}`, genome, rank: 'A', job, skills, mapId: 'test', startingItems: [], titles: [], now: 0 });
  c.jobHistory = history as never; c.level = 30;
  return c;
}

const arena: MapDef = { id: 'test', name: 'Test', biome: 'meadow', width: 2000, height: 600, groundY: 500, platforms: [], ropes: [], portals: [], npcs: [], spawns: [], pvp: 'arena', town: false, music: 'x', levelRange: [1, 200] };
function world(char: CharacterState) {
  let now = 1_000_000;
  const sent: S2C[] = [];
  const host = { now: () => now, canAttack: () => false, mobDef: () => undefined, partyOf: () => undefined, broadcast: (_m: string, m: S2C) => sent.push(m), log: () => {}, bossLine: () => {}, refreshDerived: () => {},
    onHitDealt: () => {}, onHealDone: () => {}, onPvpHit: () => {}, pvpHpFloor: () => 0, clanOf: () => undefined, onMobKilled: () => {}, onPlayerKilled: () => {} } as unknown as WorldHost;
  const inst = new MapInstance(arena, host);
  const basic = char.skills.find((s) => s.id.endsWith(':basic'))!;
  const p = new Player(char, () => {}, 'a', false, basic, 0);
  inst.addPlayer(p, 400, 500); p.phys = { ...p.phys, grounded: true };
  return { inst, p, basic, sent, advance: (ms: number) => { const end = now + ms; while (now < end) { now += 10; inst.step(10); } } };
}

describe('free attacks', () => {
  it('the same attack again and again, with no cooldown and no mana, paced only by the swing', () => {
    const char = make('Zoro'), w = world(char), atk = char.skills.find((s) => s.name === 'Ogre Cross')!;
    expect(isFree(atk)).toBe(true);
    const mp = char.mp;
    for (let i = 0; i < 5; i++) { expect(w.inst.castSkill(w.p, atk, 600, 480, 1, false)).toBeNull(); w.advance(swingMs(atk) + 10); }
    expect(char.mp).toBeGreaterThanOrEqual(mp);
    expect(w.sent.filter((m) => m.t === 'skillFx').length).toBe(5);
  });

  it('mashing many keys is no faster than one: all free attacks and the basic attack share the swing', () => {
    const char = make('Zoro'), w = world(char), a = char.skills.find((s) => isFree(s) && !s.id.endsWith(':basic')), b = a && { ...a, id: `${a.id}x` };
    expect(w.inst.castSkill(w.p, a!, 600, 480, 1, false)).toBeNull();
    w.advance(a!.castMs + 30);
    expect(w.inst.castSkill(w.p, b!, 600, 480, 1, false)).toBe('cooldown');
    expect(w.inst.castSkill(w.p, w.basic, 600, 480, 1, true)).toBe('cooldown');
    w.advance(swingMs(a!));
    expect(w.inst.castSkill(w.p, b!, 600, 480, 1, false)).toBeNull();
  });

  it('silence stops skills that cost nothing too, but not the basic attack', () => {
    const char = make('Zoro'), w = world(char), atk = char.skills.find((s) => s.name === 'Ogre Cross')!;
    applyStatus(w.inst, w.p, 'silence', 3000, undefined, w.p.source(atk, 'magic'));
    expect(w.p.has('silence')).toBe(true);
    expect(w.inst.castSkill(w.p, atk, 600, 480, 1, false)).toBe('silenced');
    expect(w.inst.castSkill(w.p, w.basic, 600, 480, 1, true)).toBeNull();
  });
});

describe('hotbar', () => {
  const s = (id: string, jobIndex: number, over: Partial<SkillDef> = {}): SkillDef => ({ id, jobIndex, kind: 'active', tier: 'branch', ...over } as SkillDef);
  it('fills empty slots, and when full a new attack takes the place of the oldest plain one', () => {
    const owned = [s('sig', 0, { tier: 'signature' }), ...[0, 1, 1, 2, 2, 3].map((j, i) => s(`k${i}`, j)), s('ult', 4, { kind: 'ultimate' })];
    const bar: (string | null)[] = [...owned.map((x) => x.id), 'potion_hp_s', 'potion_mp_s'];
    const fresh = [s('new1', 5), s('new2', 5), s('calm', 5, { kind: 'passive' })];
    placeOnHotbar(bar, fresh, [...owned, ...fresh]);
    expect(bar).toEqual(['sig', 'new1', 'new2', 'k2', 'k3', 'k4', 'k5', 'ult', 'potion_hp_s', 'potion_mp_s']);
  });
});

describe('characters saved before the personal arts', () => {
  it('receive their own moves on login, on the hotbar, once', async () => {
    const store = new JsonStore({ dir: '/nonexistent', persist: false });
    const game = new Game({ store, adapters: await loadAdapters(() => {}), log: () => {} });
    const login = (c: CharacterState): void => (game as unknown as { restyleSkills(c: CharacterState): void }).restyleSkills(c);
    const zoro = make('Zoro', 2), key = zoro.genome.canonical;
    const gen = make('Kevin', 2).skills.filter((x) => !x.id.endsWith(':basic')).slice(0, 5).map((x, i): SkillDef => { const o: SkillDef = { ...x, id: `${key}:j${i < 2 ? 0 : 1}:s${i + 1}`, jobIndex: i < 2 ? 0 : 1, name: `Old ${i}`, cooldownMs: 3000, mpCost: 9 }; delete o.gen; return o; });
    zoro.skills = gen; zoro.hotbar = [...gen.map((x) => x.id), null, null, null, 'potion_hp_s', 'potion_mp_s'];
    const before = { rank: zoro.rank, level: zoro.level, title: zoro.job.title };
    login(zoro);
    const names = zoro.skills.map((x) => x.name);
    expect(names).toEqual(expect.arrayContaining(['Ogre Cross', 'Tiger Drop', 'Hundredweight Cannon', 'Dragon Whirl']));
    expect(names.some((n) => n.startsWith('Old'))).toBe(false);
    expect(zoro.skills.every((x) => x.gen === SKILL_GEN)).toBe(true);
    const onBar = zoro.hotbar.filter((h) => h && !h.startsWith('potion'));
    expect(onBar.every((h) => zoro.skills.some((x) => x.id === h && x.kind !== 'passive'))).toBe(true);
    expect(new Set(onBar).size).toBe(onBar.length);
    for (const x of zoro.skills) if (x.kind !== 'passive' && !x.id.endsWith(':basic')) expect(zoro.hotbar, x.name).toContain(x.id);
    expect({ rank: zoro.rank, level: zoro.level, title: zoro.job.title }).toEqual(before);
    const again = JSON.stringify(zoro);
    login(zoro);
    expect(JSON.stringify(zoro)).toBe(again);
  });
});
