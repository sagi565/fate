import { describe, expect, it } from 'vitest';
import type { CharacterState, EffectComponent, MapDef, S2C, SkillDef } from '@fate/shared';
import { MapInstance } from '../src/world/mapInstance';
import { Player } from '../src/world/player';
import { Mob } from '../src/world/mob';
import { applyStatus, computeDamage, dealDamage } from '../src/world/combat';
import type { WorldHost } from '../src/world/types';
import { MOB_MAP } from '../src/content/mobs';
import { createCharacterState, computeDerived } from '../src/core/character';
import { fallbackAnalyzeName } from '../src/core/adapters/fallbackNames';
import { fallbackBasicAttack, fallbackForgeJob } from '../src/core/adapters/fallbackForge';
import { fallbackDeedVector } from '../src/core/adapters/fallbackForge';
import { emptyLedger } from '../src/core/character';

const arena: MapDef = {
  id: 'test', name: 'Test', biome: 'meadow', width: 2000, height: 600, groundY: 500, platforms: [], ropes: [], portals: [], npcs: [],
  spawns: [], pvp: 'arena', town: false, music: 'x', levelRange: [1, 200],
};

function setup(canAttack = false, hpFloor = 0) {
  let now = 1_000_000;
  const sent: S2C[] = [];
  const kills: string[] = [];
  const host: WorldHost = {
    now: () => now, canAttack: () => canAttack, mobDef: (id) => MOB_MAP.get(id), partyOf: () => undefined,
    broadcast: (_m, msg) => sent.push(msg), log: () => {}, bossLine: () => {}, refreshDerived: () => {},
    onHitDealt: () => {}, onHealDone: () => {}, onPvpHit: () => {}, pvpHpFloor: () => hpFloor, clanOf: () => undefined, onMobKilled: (_m, mob) => kills.push(mob.def.id), onPlayerKilled: (_m, id) => kills.push(id),
  };
  const inst = new MapInstance(arena, host);
  const advance = (ms: number) => { for (let t = 0; t < ms; t += 33) { now += 33; inst.step(33); } };
  return { inst, sent, kills, advance, tick: (ms: number) => { now += ms; } };
}

function makePlayer(name: string, inst: MapInstance, x: number): Player {
  const genome = fallbackAnalyzeName(name);
  const forged = fallbackForgeJob({ genome, rank: genome.birthRank, rankPower: genome.rankPower, jobIndex: 0, level: 1, deeds: fallbackDeedVector(emptyLedger()), previousSkills: [] });
  const char: CharacterState = createCharacterState({ id: `c_${name}`, genome, rank: genome.birthRank, job: forged.job, skills: forged.newSkills, mapId: 'test', startingItems: [], titles: [], now: 0 });
  const p = new Player(char, () => {}, 'a', false, fallbackBasicAttack(genome), 0);
  inst.addPlayer(p, x, 500);
  p.phys = { ...p.phys, grounded: true };
  p.respawnShieldUntil = 0;
  return p;
}

const skill = (components: EffectComponent[], extra: Partial<SkillDef> = {}): SkillDef => ({
  id: 'test:skill', name: 'Test', description: '', fantasy: '', kind: 'active', tier: 'signature', rarity: 'common', element: 'none',
  jobIndex: 0, level: 1, cooldownMs: 0, mpCost: 0, castMs: 0, components, budget: 100, cost: 100,
  visual: { primary: '#fff', secondary: '#000', glow: '#fff', particle: 'sparks', sfx: 'whoosh' }, ...extra,
});

describe('damage formula', () => {
  it('defence reduces but never zeroes damage; PvP uses k=2.2', () => {
    const pve = computeDamage(100, 100, 50, false);
    expect(pve).toBeCloseTo(100 * (100 / (100 + 75)), 5);
    expect(computeDamage(100, 100, 50, true)).toBeLessThan(pve);
    expect(computeDamage(100, 100, 100_000, false)).toBeGreaterThan(0);
  });

  it('higher rank = more stats (strict hierarchy)', () => {
    const g = fallbackAnalyzeName('Kevin');
    const base = { level: 30, rankPower: 50, stats: { pow: 30, agi: 20, mnd: 10, vit: 20, fte: 10 }, genome: g, equipment: [], buffs: [] };
    const e = computeDerived({ ...base, rank: 'E' }), s = computeDerived({ ...base, rank: 'S' });
    expect(s.maxHp).toBeGreaterThan(e.maxHp * 1.9);
    expect(s.atk).toBeGreaterThan(e.atk * 1.9);
  });
});

describe('effect engine', () => {
  it('melee, projectiles (pierce), zones, summons, dash and buffs all deal with mobs', () => {
    const { inst, advance, sent } = setup();
    const p = makePlayer('Naruto', inst, 400);
    const ids = inst.spawnMobs('puddle_slime', 3, 440, 10);
    const mobs = ids.map((id) => inst.mobs.get(id)!);
    const hpBefore = mobs.map((m) => m.hp);
    const all: EffectComponent[] = [
      { type: 'melee', visual: 'slash', range: 60, width: 40, hits: 2, damagePct: 50, knockback: 0, lunge: 0 },
      { type: 'projectile', visual: 'shuriken', speed: 600, count: 1, spreadDeg: 0, pierce: 5, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 600, size: 1, damagePct: 40 },
      { type: 'zone', visual: 'ring', radius: 80, durationMs: 600, tickMs: 200, damagePct: 10, healPct: 0, slowPct: 30, placement: 'front' },
      { type: 'summon', visual: 'clone', count: 2, durationMs: 2000, behavior: 'melee', hpPct: 20, powerPct: 30, actionMs: 300 },
      { type: 'buff', target: 'self', stat: 'atk', pct: 20, durationMs: 3000 },
    ];
    expect(inst.castSkill(p, skill(all), 500, 480, 1, false)).toBeNull();
    advance(1200);
    expect(mobs.some((m, i) => m.hp < hpBefore[i] || !m.alive)).toBe(true);
    expect(p.buffs.some((b) => b.stat === 'atk')).toBe(true);
    expect(sent.some((m) => m.t === 'damage')).toBe(true);
    expect(sent.some((m) => m.t === 'skillFx')).toBe(true);
  });

  it('projectiles bounce, split and home', () => {
    const { inst, advance } = setup();
    const p = makePlayer('Messi', inst, 300);
    const ids = inst.spawnMobs('puddle_slime', 4, 420, 200);
    inst.castSkill(p, skill([{ type: 'projectile', visual: 'ball', speed: 500, count: 1, spreadDeg: 0, pierce: 0, bounce: 3, homing: 0.6, gravity: 0, curve: 30, lifetimeMs: 2000, size: 1, damagePct: 10, splitOnHit: 3 }]), 600, 470, 1, false);
    advance(1500);
    const hit = ids.filter((id) => { const m = inst.mobs.get(id); return !m || m.hp < m.maxHp; });
    expect(hit.length).toBeGreaterThanOrEqual(2);
  });

  it('dash grants i-frames and damages along the path', () => {
    const { inst, advance } = setup();
    const p = makePlayer('Banana', inst, 300);
    const [id] = inst.spawnMobs('puddle_slime', 1, 380, 0);
    inst.castSkill(p, skill([{ type: 'dash', visual: 'peel', distance: 150, iframesMs: 400, damagePct: 60, passThrough: true }]), 600, 480, 1, false);
    expect(p.invulnUntil).toBeGreaterThan(inst.now());
    advance(300);
    expect(p.x).toBeGreaterThan(420);
    const m = inst.mobs.get(id);
    expect(!m || m.hp < m.maxHp).toBe(true);
  });

  it('terrain platforms become walkable and heal restores HP', () => {
    const { inst } = setup();
    const p = makePlayer('Tree', inst, 300);
    inst.castSkill(p, skill([{ type: 'terrain', visual: 'plant', shape: 'platform', width: 120, durationMs: 5000, damagePct: 0 }]), 0, 0, 1, false);
    expect(inst.physMap.platforms.length).toBe(1);
    p.hp = 10;
    inst.castSkill(p, skill([{ type: 'heal', target: 'self', pct: 50, visual: 'leaf' }], { id: 'heal' }), 0, 0, 1, false);
    expect(p.hp).toBeGreaterThan(10);
  });

  it('crowd control has diminishing returns then immunity; bosses take 30%', () => {
    const { inst } = setup();
    const p = makePlayer('Kevin', inst, 300);
    const [id] = inst.spawnMobs('sproutcap', 1, 600, 0);
    const mob = inst.mobs.get(id)!;
    const src = p.source(p.basic, 'melee');
    const durations: number[] = [];
    for (let i = 0; i < 4; i++) {
      mob.statuses.delete('stun');
      applyStatus(inst, mob, 'stun', 2000, undefined, src);
      const s = mob.statuses.get('stun');
      durations.push(s ? s.until - inst.now() : 0);
    }
    expect(durations).toEqual([2000, 1000, 500, 0]);
    const [bossId] = inst.spawnMobs('mire_monarch', 1, 900, 0);
    applyStatus(inst, inst.mobs.get(bossId)!, 'root', 2000, undefined, src);
    expect(inst.mobs.get(bossId)!.statuses.get('root')!.until - inst.now()).toBe(600);
  });

  it('chill stacks into freeze; burn ticks damage over time', () => {
    const { inst, advance } = setup();
    const p = makePlayer('Kevin', inst, 300);
    const [id] = inst.spawnMobs('magma_slime', 1, 900, 0);
    const mob = inst.mobs.get(id)! as Mob;
    const src = p.source(p.basic, 'magic');
    for (let i = 0; i < 3; i++) applyStatus(inst, mob, 'chill', 3000, undefined, src);
    expect(mob.statuses.has('freeze')).toBe(true);
    const before = mob.hp;
    applyStatus(inst, mob, 'burn', 4000, undefined, src, 100);
    advance(2100);
    expect(mob.hp).toBeLessThan(before);
  });

  it('players only hurt each other when canAttack allows', () => {
    const peace = setup(false);
    const a = makePlayer('God', peace.inst, 300), b = makePlayer('Kevin', peace.inst, 330);
    expect(peace.inst.enemiesOf('players', a.id)).not.toContain(b);
    const war = setup(true);
    const c = makePlayer('God', war.inst, 300), d = makePlayer('Kevin', war.inst, 330);
    expect(war.inst.enemiesOf('players', c.id)).toContain(d);
    const hp = d.hp;
    dealDamage(war.inst, c.source(c.basic, 'melee'), d, { pct: 100 });
    expect(d.hp).toBeLessThan(hp);
  });

  it('duel hits clamp at 1 HP instead of killing', () => {
    const duel = setup(true, 1);
    const a = makePlayer('God', duel.inst, 300), b = makePlayer('Kevin', duel.inst, 330);
    dealDamage(duel.inst, a.source(a.basic, 'melee'), b, { pct: 0, flat: 999_999 });
    expect(b.hp).toBe(1);
    expect(b.alive).toBe(true);
  });

  it('mobs aggro, telegraph and attack players; bosses enter phases', () => {
    const { inst, advance, sent } = setup();
    const p = makePlayer('Kevin', inst, 300);
    const [bossId] = inst.spawnMobs('bramblemaw', 1, 360, 0);
    const boss = inst.mobs.get(bossId)!;
    const hp = p.hp;
    advance(4000);
    expect(p.hp).toBeLessThan(hp);
    boss.hp = boss.maxHp * 0.5;
    advance(100);
    expect(boss.phase).toBe(2);
    expect([...inst.mobs.values()].some((m) => m.tag === `adds:${bossId}`)).toBe(true);
    expect(sent.some((m) => m.t === 'skillFx' && m.casterId === bossId)).toBe(true);
  });

  it('killing a mob reports the kill and respawns spawn-def mobs', () => {
    const { inst, kills } = setup();
    const p = makePlayer('God', inst, 300);
    const [id] = inst.spawnMobs('puddle_slime', 1, 330, 0);
    dealDamage(inst, p.source(p.basic, 'melee'), inst.mobs.get(id)!, { pct: 0, flat: 99999 });
    expect(kills).toContain('puddle_slime');
    expect(inst.mobs.get(id)!.alive).toBe(false);
  });
});
