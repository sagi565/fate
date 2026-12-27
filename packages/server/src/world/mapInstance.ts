// ============================================================================
// MapInstance — one live map: bodies, mobs, effects, drops. Stepped at 30Hz by
// the game loop; produces 20Hz snapshots.
// ============================================================================
import {
  Rng, SnapshotPacker, hash32, isFree, physAnim, physParamsFor, stepPlayer, surfaceBelow, swingMs,
  type AnimState, type DamageEvent, type MapDef, type MobDef, type PhysMap, type Platform, type PlayerSnap, type S2C,
  type SkillDef, type WorldEventSnap, type Facing,
} from '@fate/shared';
import type { CastContext, Combatant, Drop, PendingHit, Projectile, Team, WorldHost, Zone } from './types';
import { Player } from './player';
import { Mob, Summon, type Home } from './mob';
import { executeComponents, updateProjectiles, updateSummons, updateZones } from './effects';
import { updateSpells, type LiveSpell } from './spells';
import { contactDamage, updateMob } from './mobAi';
import { statusList, tickStatuses } from './combat';
import { isMagicUser } from '../core/character';

export const MAX_INPUT_DT = 100;
const MAX_BUDGET_MS = 600;
const IDLE_SIM_AFTER_MS = 220;
const DROP_LIFETIME_MS = 90_000;
const DROP_OWNER_MS = 15_000;
/** A fresh drop stays on the ground this long before walking over it collects it, so it is seen landing. */
const DROP_AUTO_DELAY_MS = 500;
const MAX_DROPS = 300;
const r1 = (n: number) => Math.round(n * 10) / 10;
const clanTag = (host: WorldHost, id: string): { clan?: string } => { const c = host.clanOf(id); return c ? { clan: c } : {}; };
const courtTag = (host: WorldHost, id: string): { courtTitle?: string } => { const t = host.courtTitleOf?.(id); return t ? { courtTitle: t } : {}; };

interface SpawnTrack { alive: Set<string>; pending: number[] }

export class MapInstance {
  readonly players = new Map<string, Player>();
  readonly mobs = new Map<string, Mob>();
  readonly projectiles = new Map<string, Projectile>();
  readonly summons = new Map<string, Summon>();
  readonly zones = new Map<string, Zone>();
  readonly spells: LiveSpell[] = [];
  readonly drops = new Map<string, Drop>();
  readonly rng: Rng;
  physMap: PhysMap;
  event: WorldEventSnap | null = null;
  tick = 0;
  readonly packer = new SnapshotPacker();
  /** the next packed snapshot must describe everything (somebody new is reading) */
  fullSnapshotDue = true;

  private readonly dynamicPlatforms = new Map<string, Platform>();
  private readonly pending: PendingHit[] = [];
  private readonly damageBuf: DamageEvent[] = [];
  private readonly spawnTracks: SpawnTrack[];
  private readonly enemyCache = new Map<string, Combatant[]>();
  private seq = 0;

  constructor(readonly map: MapDef, readonly host: WorldHost) {
    this.rng = new Rng(hash32(`map:${map.id}:${host.now()}`));
    this.physMap = map;
    this.spawnTracks = map.spawns.map(() => ({ alive: new Set(), pending: [] }));
    map.spawns.forEach((s, i) => { for (let k = 0; k < s.count; k++) this.spawnFromDef(i); });
  }

  now(): number { return this.host.now(); }
  nextId(prefix: string): string { return `${prefix}${(++this.seq).toString(36)}`; }

  // -------------------------------------------------------------------------- lookups
  get(id: string): Combatant | undefined {
    return this.players.get(id) ?? this.mobs.get(id) ?? this.summons.get(id);
  }

  /** Everything `ownerId` (on `team`) may hurt right now. Cached per tick. */
  enemiesOf(team: Team, ownerId: string): Combatant[] {
    const key = `${team}|${ownerId}`;
    const hit = this.enemyCache.get(key);
    if (hit) return hit;
    const out: Combatant[] = [];
    const now = this.now();
    if (team === 'players') {
      for (const m of this.mobs.values()) if (m.alive) out.push(m);
      for (const s of this.summons.values()) if (s.team === 'mobs') out.push(s);
      if (this.players.has(ownerId)) {
        for (const p of this.players.values()) if (p.id !== ownerId && p.alive && this.host.canAttack(ownerId, p.id)) out.push(p);
      }
    } else {
      for (const p of this.players.values()) if (p.alive && now >= p.respawnShieldUntil) out.push(p);
      for (const s of this.summons.values()) if (s.team === 'players') out.push(s);
    }
    this.enemyCache.set(key, out);
    return out;
  }

  alliesOf(team: Team, ownerId: string): Combatant[] {
    if (team === 'mobs') return [...this.mobs.values()].filter((m) => m.alive);
    const party = this.host.partyOf(ownerId);
    return [...this.players.values()].filter((p) => p.alive && (p.id === ownerId || (party && this.host.partyOf(p.id) === party)));
  }

  // -------------------------------------------------------------------------- scheduling & fx
  schedule(delayMs: number, run: () => void): void {
    if (delayMs <= 0) { run(); return; }
    this.pending.push({ at: this.now() + delayMs, run });
  }
  pushDamage(e: DamageEvent): void { this.damageBuf.push({ ...e, x: r1(e.x), y: r1(e.y) }); }

  addDynamicPlatform(key: string, p: Platform): void {
    this.dynamicPlatforms.set(key, p);
    this.rebuildPhysMap();
  }
  removeDynamicPlatform(key: string): void {
    if (this.dynamicPlatforms.delete(key)) this.rebuildPhysMap();
  }
  private rebuildPhysMap(): void {
    this.physMap = this.dynamicPlatforms.size === 0 ? this.map : { ...this.map, platforms: [...this.map.platforms, ...this.dynamicPlatforms.values()] };
  }

  /** True if a horizontal move from x0 to x1 at height y crosses a terrain wall raised by the other team. */
  wallBlocks(team: Team, x0: number, x1: number, y: number): boolean {
    if (this.zones.size === 0) return false;
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    for (const z of this.zones.values()) {
      if (!z.wall || z.src.team === team) continue;
      if (hi >= z.wall.x0 && lo <= z.wall.x1 && y >= z.wall.top) return true;
    }
    for (const s of this.summons.values()) {
      if (s.comp.behavior !== 'wall' || s.team === team || !s.alive) continue;
      if (hi >= s.x - 10 && lo <= s.x + 10 && y >= s.y - s.h - 30) return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------- players
  addPlayer(p: Player, x: number, y: number): void {
    p.mapId = this.map.id;
    p.char.mapId = this.map.id;
    p.phys = { ...p.phys, x, y, vx: 0, vy: 0, rope: -1, grounded: false, dashMs: 0, stunMs: 0 };
    p.inputs = [];
    p.casting = null;
    this.players.set(p.id, p);
    this.fullSnapshotDue = true;
  }

  removePlayer(id: string): void {
    this.players.delete(id);
    for (const s of this.summons.values()) if (s.ownerId === id) this.summons.delete(s.id);
    for (const m of this.mobs.values()) { m.threat.delete(id); if (m.targetId === id) m.targetId = null; }
  }

  /** Validate and start a skill. Returns an error code or null. */
  castSkill(p: Player, skill: SkillDef, aimX: number, aimY: number, facing: Facing, basic: boolean): string | null {
    const now = this.now();
    if (!p.alive) return 'dead';
    if (p.casting) return 'busy';
    if (skill.kind === 'passive') return 'passive';
    if (p.isLocked()) return 'stunned';
    if (p.has('silence') && !basic) return 'silenced';
    // no cooldown on free attacks: only the swing itself paces them, whichever keys are pressed
    const free = basic || isFree(skill);
    if (free && now < p.swingAt - 40) return 'cooldown';
    const ready = p.cooldowns.get(skill.id) ?? 0;
    if (now < ready - 40) return 'cooldown';
    const mp = Math.max(0, Math.round(skill.mpCost));
    if (p.char.mp < mp) return 'mp';
    p.spendMp(mp);
    if (free) p.swingAt = now + (basic ? 350 : swingMs(skill));
    if (basic || !free) p.cooldowns.set(skill.id, now + Math.max(skill.cooldownMs, basic ? 350 : 250));
    p.phys = { ...p.phys, facing };
    const cast = { skill, aimX, aimY, facing, at: now + Math.max(0, Math.min(3000, skill.castMs)), basic };
    if (skill.castMs > 0) { p.casting = cast; p.animOverride = 'cast'; p.animUntil = cast.at; }
    else this.releaseSkill(p, cast);
    p.lastCombatAt = now;
    return null;
  }

  private releaseSkill(p: Player, c: NonNullable<Player['casting']>): void {
    const now = this.now();
    p.casting = null;
    p.animOverride = 'attack';
    p.animUntil = now + 260;
    const g = p.char.genome;
    const color = c.skill.visual?.primary ?? g.palette.primary;
    const cc: CastContext = {
      skillId: c.skill.id, skillName: c.skill.name, facing: c.facing, aimX: c.aimX, aimY: c.aimY, color,
      secondary: c.skill.visual?.secondary ?? g.palette.secondary, kind: c.skill.kind, element: c.skill.element,
    };
    executeComponents(this, p, p.source(c.skill, isMagicUser(g) ? 'magic' : 'ranged'), c.skill.components, cc);
    this.host.broadcast(this.map.id, {
      t: 'skillFx', casterId: p.id, skillId: c.skill.id,
      skill: { id: c.skill.id, name: c.skill.name, visual: c.skill.visual, components: c.skill.components, element: c.skill.element, kind: c.skill.kind },
      x: r1(p.x), y: r1(p.y), facing: c.facing, aimX: r1(c.aimX), aimY: r1(c.aimY), ...(cc.spell ? { spell: cc.spell } : {}),
    });
  }

  // -------------------------------------------------------------------------- mobs
  private homeFor(x: number, y: number, w: number): Home {
    const half = w / 2 + 2;
    if (Math.abs(y - this.map.groundY) < 1) return { minX: half, maxX: this.map.width - half, y };
    const plat = this.map.platforms.find((p) => Math.abs(p.y - y) < 1 && x >= p.x && x <= p.x + p.w);
    if (plat) return { minX: plat.x + half, maxX: Math.max(plat.x + half, plat.x + plat.w - half), y };
    return { minX: x - 60, maxX: x + 60, y };
  }

  private createMob(def: MobDef, x: number, y: number, spawnIndex: number, opts: { tag?: string; scale?: number; boss?: boolean } = {}): Mob {
    const id = this.nextId('m');
    const boss = opts.boss ?? def.boss;
    const probe = new Mob(id, def, x, y, { minX: 0, maxX: this.map.width, y }, spawnIndex, opts.scale ?? 1, opts.tag, this.now(), boss);
    const home = this.homeFor(x, y, probe.w);
    const mob = new Mob(id, def, Math.max(home.minX, Math.min(home.maxX, x)), probe.flying ? y - 40 : y, home, spawnIndex, opts.scale ?? 1, opts.tag, this.now(), boss);
    mob.facing = this.rng.chance(0.5) ? 1 : -1;
    mob.attackReadyAt = this.now() + 800;
    this.mobs.set(id, mob);
    return mob;
  }

  private spawnFromDef(index: number): void {
    const s = this.map.spawns[index];
    const def = this.host.mobDef(s.mobId);
    if (!def) return;
    const x = s.x + this.rng.range(0, Math.max(0, s.w));
    const mob = this.createMob(def, x, s.y, index);
    this.spawnTracks[index].alive.add(mob.id);
  }

  spawnMobs(mobId: string, count: number, x: number, w: number, opts: { boss?: boolean; tag?: string; scale?: number; y?: number } = {}): string[] {
    const def = this.host.mobDef(mobId);
    if (!def) return [];
    const ids: string[] = [];
    for (let i = 0; i < Math.max(0, Math.min(50, count)); i++) {
      const mx = Math.max(10, Math.min(this.map.width - 10, x + this.rng.range(0, Math.max(0, w))));
      const y = opts.y ?? surfaceBelow(this.physMap, mx, this.map.groundY - 0.5);
      ids.push(this.createMob(def, mx, y, -1, opts).id);
    }
    return ids;
  }

  despawnTagged(tag: string): void {
    for (const m of this.mobs.values()) if (m.tag === tag) this.mobs.delete(m.id);
  }

  // -------------------------------------------------------------------------- drops
  addDrop(itemId: string, qty: number, x: number, y: number, ownerId?: string, glyph?: number): void {
    if (this.drops.size >= MAX_DROPS) {
      const oldest = [...this.drops.values()].sort((a, b) => a.expiresAt - b.expiresAt)[0];
      if (oldest) this.drops.delete(oldest.id);
    }
    const now = this.now();
    const id = this.nextId('d');
    const dx = Math.max(10, Math.min(this.map.width - 10, x));
    this.drops.set(id, { id, itemId, qty, x: dx, y: surfaceBelow(this.physMap, dx, y - 2), ownerId, bornAt: now, ownerUntil: now + DROP_OWNER_MS, expiresAt: now + DROP_LIFETIME_MS, ...(glyph ? { glyph } : {}) });
  }

  /**
   * Drops within the player's reach that they may take, nearest first. Automatic
   * pickup waits for a drop to land and leaves a party member's fresh loot alone;
   * taking that needs the key.
   */
  dropsInReach(p: Player, auto: boolean): Drop[] {
    const now = this.now();
    const party = auto ? undefined : this.host.partyOf(p.id);
    const out: Drop[] = [];
    for (const d of this.drops.values()) {
      if (Math.abs(d.x - p.x) > 44 || Math.abs(d.y - p.y) > 56) continue;
      if (auto && now - d.bornAt < DROP_AUTO_DELAY_MS) continue;
      if (d.ownerId && d.ownerId !== p.id && now < d.ownerUntil && !(party && this.host.partyOf(d.ownerId) === party)) continue;
      out.push(d);
    }
    return out.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  }

  // -------------------------------------------------------------------------- death
  kill(target: Combatant, killerId: string | undefined): void {
    const now = this.now();
    if (target instanceof Mob) {
      if (target.deadAt) return;
      target.alive = false; target.hp = 0; target.deadAt = now; target.windup = null; target.anim = 'dead'; target.vx = 0;
      target.statuses.clear();
      this.host.broadcast(this.map.id, { t: 'death', entityId: target.id, ...(killerId ? { killerId } : {}) });
      if (target.spawnIndex >= 0) {
        const track = this.spawnTracks[target.spawnIndex];
        track.alive.delete(target.id);
        const s = this.map.spawns[target.spawnIndex];
        track.pending.push(now + s.respawnMs * this.rng.range(0.8, 1.2));
      }
      if (target.isBoss) this.despawnTagged(`adds:${target.id}`);
      this.host.onMobKilled(this.map.id, { id: target.id, def: target.def, x: target.x, y: target.y, contributors: target.contributors, tag: target.tag }, killerId);
    } else if (target instanceof Player) {
      target.casting = null; target.statuses.clear(); target.buffs = []; target.transform = null;
      target.animOverride = 'dead'; target.animUntil = Number.MAX_SAFE_INTEGER;
      this.host.broadcast(this.map.id, { t: 'death', entityId: target.id, ...(killerId ? { killerId } : {}) });
      for (const s of this.summons.values()) if (s.ownerId === target.id) this.summons.delete(s.id);
      this.host.onPlayerKilled(this.map.id, target.id, killerId);
    } else if (target instanceof Summon) {
      target.alive = false;
      this.summons.delete(target.id);
      this.host.broadcast(this.map.id, { t: 'death', entityId: target.id, ...(killerId ? { killerId } : {}) });
    }
  }

  // -------------------------------------------------------------------------- the step
  step(dtMs: number): void {
    const now = this.now();
    this.tick++;
    this.enemyCache.clear();

    // scheduled hits (multi-hit melee etc.)
    if (this.pending.length) {
      const due = this.pending.filter((h) => h.at <= now);
      if (due.length) {
        for (let i = this.pending.length - 1; i >= 0; i--) if (this.pending[i].at <= now) this.pending.splice(i, 1);
        for (const h of due) h.run();
      }
    }

    for (const p of this.players.values()) this.stepPlayer(p, dtMs);

    const active = this.players.size > 0;
    for (const m of this.mobs.values()) {
      if (!m.alive) { if (now - m.deadAt > 900) this.mobs.delete(m.id); continue; }
      tickStatuses(this, m);
      if (!m.alive) continue;
      m.buffs = m.buffs.length ? m.buffs.filter((b) => b.until > now) : m.buffs;
      if (active) { updateMob(this, m, dtMs); contactDamage(this, m); }
    }
    for (const s of this.summons.values()) tickStatuses(this, s);

    if (this.projectiles.size) updateProjectiles(this, dtMs);
    if (this.zones.size) updateZones(this);
    if (this.spells.length) updateSpells(this);
    if (this.summons.size) updateSummons(this, dtMs);

    for (const d of this.drops.values()) if (now >= d.expiresAt) this.drops.delete(d.id);

    // respawns
    this.spawnTracks.forEach((t, i) => {
      if (!t.pending.length) return;
      const ready = t.pending.filter((at) => at <= now);
      if (!ready.length) return;
      t.pending = t.pending.filter((at) => at > now);
      for (let k = 0; k < ready.length; k++) this.spawnFromDef(i);
    });

    if (this.damageBuf.length) {
      this.host.broadcast(this.map.id, { t: 'damage', events: this.damageBuf.splice(0, this.damageBuf.length) });
    }
  }

  private stepPlayer(p: Player, dtMs: number): void {
    const now = this.now();
    p.simBudgetMs = Math.min(MAX_BUDGET_MS, p.simBudgetMs + dtMs);
    const params = physParamsFor(p.char.derived.moveSpeed, p.char.derived.jumpPower, statusList(p));
    if (!p.alive) {
      for (const inp of p.inputs) p.lastInputSeq = inp.seq;
      p.inputs = [];
      p.phys = stepPlayer(p.phys, null, this.physMap, dtMs, { ...params, canMove: false, canJump: false });
      return;
    }
    if (p.inputs.length) {
      for (const inp of p.inputs) {
        const dt = Math.max(0, Math.min(MAX_INPUT_DT, Number(inp.dtMs) || 0));
        if (p.simBudgetMs + 1 >= dt) {
          p.simBudgetMs -= dt;
          p.phys = stepPlayer(p.phys, inp, this.physMap, dt, params);
        }
        p.lastInputSeq = inp.seq;
      }
      p.inputs = [];
      p.lastInputAt = now;
    } else if (now - p.lastInputAt > IDLE_SIM_AFTER_MS) {
      p.phys = stepPlayer(p.phys, null, this.physMap, dtMs, params);
      p.simBudgetMs = Math.max(0, p.simBudgetMs - dtMs);
    }

    // cast completion / interruption
    if (p.casting) {
      if (p.isLocked()) p.casting = null;
      else if (now >= p.casting.at) this.releaseSkill(p, p.casting);
    }
    // buffs & transform expiry
    if (p.buffs.length && p.buffs.some((b) => b.until <= now)) {
      p.buffs = p.buffs.filter((b) => b.until > now);
      this.host.refreshDerived(p.id);
    }
    if (p.transform && now >= p.transform.until) {
      p.transform = null;
      this.host.refreshDerived(p.id);
      this.host.broadcast(this.map.id, { t: 'transform', entityId: p.id, visual: null });
    }
    tickStatuses(this, p);
    if (p.animOverride && now >= p.animUntil && p.alive) p.animOverride = null;
  }

  // -------------------------------------------------------------------------- snapshots
  playerSnap(p: Player): PlayerSnap {
    const anim: AnimState = !p.alive ? 'dead' : p.animOverride ?? physAnim(p.phys);
    return {
      id: p.id, name: p.name, x: r1(p.x), y: r1(p.y), vx: r1(p.phys.vx), vy: r1(p.phys.vy), facing: p.phys.facing, anim,
      hp: p.char.hp, maxHp: p.char.derived.maxHp, mp: p.char.mp, maxMp: p.char.derived.maxMp, level: p.char.level,
      rank: p.char.rank, rankPower: p.char.genome.rankPower, jobTitle: p.char.job.title, statuses: statusList(p),
      lastInputSeq: p.lastInputSeq,
      ...(clanTag(this.host, p.id)),
      ...(courtTag(this.host, p.id)),
      ...(p.pvpFlags.has('outlaw') ? { outlaw: true } : {}),
      ...(p.transform ? { transformed: p.transform.visual } : {}),
      ...(p.casting ? { castSkillId: p.casting.skill.id } : {}),
      ...(p.staff ? { staff: true } : {}),
    };
  }

  snapshot(): Extract<S2C, { t: 'snapshot' }> {
    const now = this.now();
    return {
      t: 'snapshot', tick: this.tick, time: now,
      players: [...this.players.values()].map((p) => this.playerSnap(p)),
      mobs: [...this.mobs.values()].map((m) => ({
        id: m.id, mobId: m.def.id, x: r1(m.x), y: r1(m.y), vx: r1(m.vx), facing: m.facing, anim: m.alive ? m.anim : 'dead',
        hp: Math.max(0, Math.round(m.hp)), maxHp: m.maxHp, statuses: statusList(m),
      })),
      projectiles: [...this.projectiles.values()].map((p) => ({
        id: p.id, ownerId: p.src.ownerId, visual: p.visual, x: r1(p.x), y: r1(p.y), vx: r1(p.vx), vy: r1(p.vy), size: p.size, color: p.color,
        rot: Math.round(Math.atan2(p.vy, p.vx) * 100) / 100,
      })),
      summons: [...this.summons.values()].map((s) => ({
        id: s.id, ownerId: s.ownerId, visual: s.visual, x: r1(s.x), y: r1(s.y), facing: s.facing, hp: Math.max(0, Math.round(s.hp)), maxHp: s.maxHp, color: s.color, anim: s.anim,
      })),
      zones: [...this.zones.values()].map((z) => ({ id: z.id, ownerId: z.src.ownerId, visual: z.visual, x: r1(z.x), y: r1(z.y), radius: z.radius, color: z.color, endsAt: z.until })),
      drops: [...this.drops.values()].map((d) => ({
        id: d.id, itemId: d.itemId, x: r1(d.x), y: r1(d.y), ...(d.ownerId && now < d.ownerUntil ? { ownerId: d.ownerId } : {}), ...(d.glyph ? { glyph: d.glyph } : {}),
      })),
    };
  }

  /** Mob definitions that can appear here (for mapEnter). */
  mobDefIds(): string[] {
    const ids = new Set(this.map.spawns.map((s) => s.mobId));
    for (const m of this.mobs.values()) ids.add(m.def.id);
    return [...ids];
  }
}
