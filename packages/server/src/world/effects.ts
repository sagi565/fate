// ============================================================================
// The effect engine: executes every EffectComponent type for players AND mobs,
// and simulates the transient entities they create (projectiles, zones,
// summons, terrain). "No rules, only budget": anything the Skill Forge can
// express in the effect language runs here.
// ============================================================================
import {
  circleRect, segmentRect, surfaceBelow,
  type BuffComp, type DashComp, type EffectComponent, type Facing, type HealComp, type MeleeComp, type ProjectileComp,
  type SummonComp, type TerrainComp, type TransformComp, type ZoneComp, type Rect,
} from '@fate/shared';
import type { MapInstance } from './mapInstance';
import type { AttackSource, CastContext, Combatant, HitKind, Projectile, Zone } from './types';
import { applyStatus, dealDamage, heal } from './combat';
import { castSpell } from './spells';
import { Player } from './player';
import { Mob, Summon } from './mob';

const DEG = Math.PI / 180;
export const MAX_PROJECTILES_PER_MAP = 600;
export const MAX_SUMMONS_PER_OWNER = 8;

export function bodyRect(c: Combatant): Rect {
  return { x: c.x - c.w / 2, y: c.y - c.h, w: c.w, h: c.h };
}

function hitKindOf(comp: EffectComponent, src: AttackSource): HitKind {
  if (comp.type === 'melee' || comp.type === 'dash') return 'melee';
  if (comp.type === 'projectile') return src.hitKind === 'magic' ? 'magic' : 'ranged';
  return 'magic';
}

/** Run all components of a skill / mob attack. */
export function executeComponents(inst: MapInstance, caster: Combatant, baseSrc: AttackSource, comps: readonly EffectComponent[], cc: CastContext): void {
  for (const comp of comps) {
    const src: AttackSource = { ...baseSrc, hitKind: hitKindOf(comp, baseSrc) };
    switch (comp.type) {
      case 'spell': castSpell(inst, caster, src, comp, cc, (dx, ms) => moveCaster(inst, caster, clampX(inst, caster.x + dx) - caster.x, ms)); break;
      case 'projectile': fireProjectiles(inst, caster, src, comp, cc); break;
      case 'melee': meleeStrike(inst, caster, src, comp, cc); break;
      case 'zone': placeZone(inst, caster, src, comp, cc); break;
      case 'summon': summon(inst, caster, src, comp, cc); break;
      case 'dash': dash(inst, caster, src, comp, cc); break;
      case 'buff': buff(inst, caster, comp, cc); break;
      case 'heal': healComp(inst, caster, comp, cc); break;
      case 'transform': transform(inst, caster, comp); break;
      case 'terrain': terrain(inst, caster, src, comp, cc); break;
    }
  }
}

// ---- projectiles -------------------------------------------------------------------
function aimAngle(caster: Combatant, cc: CastContext, ox: number, oy: number): number {
  const base = cc.facing > 0 ? 0 : Math.PI;
  const dx = cc.aimX - ox, dy = cc.aimY - oy;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return base;
  if (Math.sign(dx) !== cc.facing) return base;
  const a = Math.atan2(dy, dx);
  const off = Math.atan2(Math.sin(a - base), Math.cos(a - base));
  const limit = caster.kind === 'mob' ? 70 * DEG : 35 * DEG;
  return base + Math.max(-limit, Math.min(limit, off));
}

function fireProjectiles(inst: MapInstance, caster: Combatant, src: AttackSource, c: ProjectileComp, cc: CastContext, origin?: { x: number; y: number }): void {
  const ox = origin?.x ?? caster.x + cc.facing * (caster.w / 2 + 4);
  const oy = origin?.y ?? caster.y - caster.h * 0.55;
  const center = aimAngle(caster, cc, ox, oy);
  const n = Math.max(1, Math.min(12, Math.round(c.count)));
  const spread = Math.min(360, Math.max(0, c.spreadDeg)) * DEG;
  for (let i = 0; i < n; i++) {
    if (inst.projectiles.size >= MAX_PROJECTILES_PER_MAP) return;
    const t = n === 1 ? 0 : spread >= 2 * Math.PI - 1e-6 ? i / n - 0.5 : i / (n - 1) - 0.5;
    const a = center + t * spread;
    const speed = Math.max(60, Math.min(1400, c.speed));
    spawnProjectile(inst, {
      src, visual: c.visual, color: cc.color, x: ox, y: oy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, speed,
      pierceLeft: Math.max(0, Math.round(c.pierce)), bounceLeft: Math.max(0, Math.round(c.bounce)), homing: Math.max(0, Math.min(1, c.homing)),
      gravity: c.gravity, curveRad: c.curve * DEG * (cc.facing > 0 ? -1 : 1), until: inst.now() + Math.max(100, Math.min(6000, c.lifetimeMs)),
      size: Math.max(0.4, Math.min(3, c.size)), damagePct: c.damagePct, splitOnHit: Math.max(0, Math.min(8, Math.round(c.splitOnHit ?? 0))),
      onHit: c.onHit, hit: new Set(), blockable: true,
    });
  }
}

function spawnProjectile(inst: MapInstance, p: Omit<Projectile, 'id'>): void {
  const id = inst.nextId('p');
  inst.projectiles.set(id, { id, ...p });
}

export function updateProjectiles(inst: MapInstance, dtMs: number): void {
  const now = inst.now();
  const dt = dtMs / 1000;
  const map = inst.map;
  for (const p of inst.projectiles.values()) {
    if (now >= p.until) { inst.projectiles.delete(p.id); continue; }
    const enemies = inst.enemiesOf(p.src.team, p.src.ownerId);
    // homing: steer toward the nearest enemy in front
    if (p.homing > 0) {
      let best: Combatant | null = null, bd = 420 * 420;
      for (const e of enemies) {
        if (p.hit.has(e.id)) continue;
        const dx = e.x - p.x, dy = e.y - e.h / 2 - p.y, d2 = dx * dx + dy * dy;
        if (d2 < bd) { bd = d2; best = e; }
      }
      if (best) {
        const want = Math.atan2(best.y - best.h / 2 - p.y, best.x - p.x);
        const cur = Math.atan2(p.vy, p.vx);
        const diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
        const turn = Math.max(-1, Math.min(1, diff)) * p.homing * 7 * dt;
        const sp = Math.hypot(p.vx, p.vy);
        p.vx = Math.cos(cur + turn) * sp; p.vy = Math.sin(cur + turn) * sp;
      }
    }
    if (p.curveRad !== 0) {
      const cur = Math.atan2(p.vy, p.vx) + p.curveRad * dt;
      const sp = Math.hypot(p.vx, p.vy);
      p.vx = Math.cos(cur) * sp; p.vy = Math.sin(cur) * sp;
    }
    if (p.gravity !== 0) p.vy += p.gravity * dt;
    const px = p.x, py = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;

    // world bounds & ground
    if (p.x < 0 || p.x > map.width) {
      if (p.bounceLeft > 0) { p.bounceLeft--; p.vx = -p.vx; p.x = Math.max(0, Math.min(map.width, p.x)); }
      else { inst.projectiles.delete(p.id); continue; }
    }
    if (p.y >= map.groundY) {
      if (p.bounceLeft > 0) { p.bounceLeft--; p.vy = -Math.abs(p.vy) * 0.7; p.y = map.groundY - 1; }
      else { inst.projectiles.delete(p.id); continue; }
    }
    if (p.y < -200) { inst.projectiles.delete(p.id); continue; }
    // terrain walls of the other side
    if (p.blockable && inst.wallBlocks(p.src.team, px, p.x, p.y)) { inst.projectiles.delete(p.id); continue; }

    const radius = 7 * p.size;
    for (const e of enemies) {
      if (p.hit.has(e.id) || !e.alive) continue;
      const r = bodyRect(e);
      if (!circleRect(p.x, p.y, radius, r) && !segmentRect(px, py, p.x, p.y, r)) continue;
      p.hit.add(e.id);
      dealDamage(inst, p.src, e, { pct: p.damagePct, onHit: p.onHit, knockback: 8 * p.size, dirX: Math.sign(p.vx) || 1 });
      if (p.splitOnHit > 0) split(inst, p, e);
      if (p.pierceLeft > 0) { p.pierceLeft--; }
      else if (p.bounceLeft > 0) {
        p.bounceLeft--;
        const next = enemies.filter((o) => o.alive && !p.hit.has(o.id) && Math.abs(o.x - p.x) < 320 && Math.abs(o.y - p.y) < 200)
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        const sp = Math.hypot(p.vx, p.vy);
        if (next) { const a = Math.atan2(next.y - next.h / 2 - p.y, next.x - p.x); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; }
        else { p.vx = -p.vx; p.vy = -Math.abs(p.vy) * 0.5 - 80; }
      } else {
        inst.projectiles.delete(p.id);
      }
      break;
    }
  }
}

function split(inst: MapInstance, parent: Projectile, struck: Combatant): void {
  const n = parent.splitOnHit;
  const sp = Math.max(160, Math.hypot(parent.vx, parent.vy) * 0.8);
  for (let i = 0; i < n; i++) {
    if (inst.projectiles.size >= MAX_PROJECTILES_PER_MAP) return;
    const a = (i / n) * Math.PI * 2 + inst.rng.range(-0.2, 0.2);
    spawnProjectile(inst, {
      src: parent.src, visual: parent.visual, color: parent.color, x: parent.x, y: parent.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, speed: sp,
      pierceLeft: 0, bounceLeft: 0, homing: 0, gravity: parent.gravity, curveRad: 0, until: inst.now() + 550, size: Math.max(0.4, parent.size * 0.6),
      damagePct: Math.round(parent.damagePct * 0.4), splitOnHit: 0, onHit: parent.onHit, hit: new Set([struck.id]), blockable: true,
    });
  }
}

// ---- melee ---------------------------------------------------------------------------
export function meleeRect(caster: Combatant, facing: Facing, range: number, width: number): Rect {
  const back = 8;
  const midY = caster.y - caster.h / 2;
  const h = Math.max(caster.h * 0.8, width);
  return facing > 0
    ? { x: caster.x - back, y: midY - h / 2, w: range + caster.w / 2 + back, h }
    : { x: caster.x - range - caster.w / 2, y: midY - h / 2, w: range + caster.w / 2 + back, h };
}

function meleeStrike(inst: MapInstance, caster: Combatant, src: AttackSource, c: MeleeComp, cc: CastContext): void {
  const range = Math.max(10, Math.min(600, c.range));
  const hits = Math.max(1, Math.min(10, Math.round(c.hits)));
  if (c.lunge > 0) moveCaster(inst, caster, cc.facing * Math.min(300, c.lunge), 120);
  for (let h = 0; h < hits; h++) {
    inst.schedule(h * 90 + (c.lunge > 0 ? 90 : 0), () => {
      if (!caster.alive) return;
      const rect = meleeRect(caster, cc.facing, range, c.width);
      for (const e of inst.enemiesOf(src.team, src.ownerId)) {
        if (!e.alive || !rectHit(rect, e)) continue;
        dealDamage(inst, src, e, { pct: c.damagePct, onHit: h === 0 ? c.onHit : undefined, knockback: h === hits - 1 ? c.knockback : 0, dirX: cc.facing });
      }
    });
  }
}

function rectHit(r: Rect, c: Combatant): boolean {
  const b = bodyRect(c);
  return r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y;
}

/** Move a caster horizontally (lunges, mob dashes). Players get a physics dash. */
function moveCaster(inst: MapInstance, caster: Combatant, dx: number, ms: number): void {
  if (caster instanceof Player) {
    caster.phys = { ...caster.phys, dashMs: ms, dashVx: dx / (ms / 1000), rope: -1 };
  } else if (caster instanceof Mob) {
    caster.x = Math.max(caster.home.minX, Math.min(caster.home.maxX, caster.x + dx));
  } else {
    caster.x = Math.max(0, Math.min(inst.map.width, caster.x + dx));
  }
}

// ---- zones -----------------------------------------------------------------------------
function zoneCenter(inst: MapInstance, caster: Combatant, placement: ZoneComp['placement'], radius: number, cc: CastContext): { x: number; y: number } {
  if (placement === 'self') return { x: caster.x, y: caster.y };
  if (placement === 'front') return { x: clampX(inst, caster.x + cc.facing * Math.min(radius * 0.8 + 20, 200)), y: caster.y };
  const maxR = 480;
  const tx = Number.isFinite(cc.aimX) ? cc.aimX : caster.x + cc.facing * 200;
  const ty = Number.isFinite(cc.aimY) ? cc.aimY : caster.y;
  const x = clampX(inst, Math.max(caster.x - maxR, Math.min(caster.x + maxR, tx)));
  return { x, y: surfaceBelow(inst.physMap, x, Math.max(0, ty - 30)) };
}

function clampX(inst: MapInstance, x: number): number { return Math.max(0, Math.min(inst.map.width, x)); }

function placeZone(inst: MapInstance, caster: Combatant, src: AttackSource, c: ZoneComp, cc: CastContext): void {
  const radius = Math.max(20, Math.min(400, c.radius));
  const { x, y } = zoneCenter(inst, caster, c.placement, radius, cc);
  const now = inst.now();
  const id = inst.nextId('z');
  inst.zones.set(id, {
    id, src, visual: c.visual, color: cc.color, x, y, radius, until: now + Math.max(150, Math.min(30_000, c.durationMs)),
    tickMs: Math.max(150, c.tickMs), nextTick: now, damagePct: c.damagePct, healPct: c.healPct, slowPct: c.slowPct, onHit: c.onHit,
  });
}

export function updateZones(inst: MapInstance): void {
  const now = inst.now();
  for (const z of inst.zones.values()) {
    if (now >= z.until) {
      if (z.platformKey) inst.removeDynamicPlatform(z.platformKey);
      inst.zones.delete(z.id);
      continue;
    }
    if (now < z.nextTick || z.wall) continue;
    z.nextTick = now + z.tickMs;
    const cy = z.y - Math.min(z.radius, 40);
    if (z.damagePct > 0 || z.slowPct > 0 || (z.onHit && z.onHit.length)) {
      for (const e of inst.enemiesOf(z.src.team, z.src.ownerId)) {
        if (!e.alive || !circleRect(z.x, cy, z.radius, bodyRect(e))) continue;
        if (z.damagePct > 0) dealDamage(inst, z.src, e, { pct: z.damagePct, onHit: z.onHit, knockback: 0, poise: z.damagePct / 6 });
        else for (const s of z.onHit ?? []) if (inst.rng.chance(s.chance)) applyStatus(inst, e, s.status, s.durationMs, s.power, z.src);
        if (z.slowPct > 0 && e.alive) applyStatus(inst, e, 'slow', z.tickMs + 250, undefined, z.src);
      }
    }
    if (z.healPct > 0) {
      for (const a of inst.alliesOf(z.src.team, z.src.ownerId)) {
        if (a.alive && circleRect(z.x, cy, z.radius, bodyRect(a))) heal(inst, a, a.maxHp * z.healPct / 100, z.src.ownerId);
      }
    }
  }
}

// ---- summons ---------------------------------------------------------------------------
function summon(inst: MapInstance, caster: Combatant, src: AttackSource, c: SummonComp, cc: CastContext): void {
  const now = inst.now();
  const owned = [...inst.summons.values()].filter((s) => s.ownerId === caster.id);
  const count = Math.max(1, Math.min(MAX_SUMMONS_PER_OWNER, Math.round(c.count)));
  // retire the oldest if over the cap
  const overflow = owned.length + count - MAX_SUMMONS_PER_OWNER;
  if (overflow > 0) owned.sort((a, b) => a.until - b.until).slice(0, overflow).forEach((s) => inst.summons.delete(s.id));
  const hp = Math.max(1, Math.round(caster.maxHp * Math.max(1, c.hpPct) / 100));
  const def = caster.defense() * 0.8;
  for (let i = 0; i < count; i++) {
    const offset = (c.behavior === 'wall' || c.behavior === 'taunt' ? 60 : 30) + i * 26;
    const x = clampX(inst, caster.x + cc.facing * offset * (i % 2 === 0 ? 1 : c.behavior === 'orbit' ? 1 : -0.6));
    const y = c.behavior === 'orbit' ? caster.y : surfaceBelow(inst.physMap, x, caster.y - 4);
    const id = inst.nextId('s');
    const s = new Summon(id, caster.id, caster.team, c, { ...src, hitKind: src.hitKind }, x, y, cc.facing, hp,
      now + Math.max(1000, Math.min(60_000, c.durationMs)), cc.color, caster.level, caster.elements, def, now, i);
    inst.summons.set(id, s);
  }
}

export function updateSummons(inst: MapInstance, dtMs: number): void {
  const now = inst.now();
  const dt = dtMs / 1000;
  for (const s of inst.summons.values()) {
    const owner = inst.get(s.ownerId);
    if (now >= s.until || s.hp <= 0 || !owner || !owner.alive) {
      inst.summons.delete(s.id);
      if (s.hp <= 0) inst.host.broadcast(inst.map.id, { t: 'death', entityId: s.id });
      continue;
    }
    const c = s.comp;
    const enemies = inst.enemiesOf(s.team, s.ownerId);
    const nearest = (maxD: number): Combatant | undefined => {
      let best: Combatant | undefined, bd = maxD;
      for (const e of enemies) { if (!e.alive) continue; const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; best = e; } }
      return best;
    };
    s.anim = 'idle';
    s.vx = 0;
    switch (c.behavior) {
      case 'orbit': {
        s.angle += dt * 3.2;
        const r = 46 + (c.count > 3 ? 14 : 0);
        s.x = owner.x + Math.cos(s.angle) * r;
        s.y = owner.y - owner.h / 2 + Math.sin(s.angle) * r * 0.6 + s.h / 2;
        if (now >= s.nextActionAt) {
          for (const e of enemies) {
            if (e.alive && circleRect(s.x, s.y - s.h / 2, 18, bodyRect(e))) {
              dealDamage(inst, s.src, e, { pct: c.powerPct, knockback: 6 });
              s.nextActionAt = now + Math.max(250, c.actionMs);
            }
          }
        }
        break;
      }
      case 'shooter': {
        const t = nearest(460);
        if (t) {
          s.facing = t.x >= s.x ? 1 : -1;
          if (now >= s.nextActionAt) {
            s.nextActionAt = now + Math.max(300, c.actionMs);
            s.anim = 'attack';
            fireProjectiles(inst, s, s.src, {
              type: 'projectile', visual: c.attackVisual ?? c.visual, speed: 380, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0.4,
              gravity: 0, curve: 0, lifetimeMs: 1400, size: 0.8, damagePct: c.powerPct,
            }, { skillId: s.src.skillId, skillName: '', facing: s.facing, aimX: t.x, aimY: t.y - t.h / 2, color: s.color, secondary: s.color, kind: 'active', element: s.src.element });
          }
        }
        break;
      }
      case 'melee':
      case 'bomber': {
        const t = nearest(c.behavior === 'bomber' ? 520 : 380);
        if (t) {
          s.facing = t.x >= s.x ? 1 : -1;
          const dist = Math.abs(t.x - s.x);
          if (dist > 26) {
            s.vx = s.facing * 150;
            s.x = clampX(inst, s.x + s.vx * dt);
            s.y = surfaceBelow(inst.physMap, s.x, s.y - 30);
            s.anim = 'walk';
          }
          if (dist <= 40 && Math.abs(t.y - s.y) < 80 && now >= s.nextActionAt) {
            if (c.behavior === 'bomber') {
              for (const e of enemies) if (e.alive && circleRect(s.x, s.y - 16, 70, bodyRect(e))) dealDamage(inst, s.src, e, { pct: c.powerPct, knockback: 30, dirX: Math.sign(e.x - s.x) || 1 });
              inst.host.broadcast(inst.map.id, { t: 'death', entityId: s.id });
              inst.summons.delete(s.id);
            } else {
              s.nextActionAt = now + Math.max(300, c.actionMs);
              s.anim = 'attack';
              dealDamage(inst, s.src, t, { pct: c.powerPct, knockback: 12, dirX: s.facing });
            }
          }
        } else if (Math.abs(owner.x - s.x) > 90) {
          s.facing = owner.x >= s.x ? 1 : -1;
          s.vx = s.facing * 140;
          s.x = clampX(inst, s.x + s.vx * dt);
          s.y = surfaceBelow(inst.physMap, s.x, Math.min(owner.y, s.y) - 30);
          s.anim = 'walk';
        }
        break;
      }
      case 'healer': {
        if (Math.abs(owner.x - s.x) > 60) {
          s.facing = owner.x >= s.x ? 1 : -1;
          s.x = clampX(inst, s.x + s.facing * 140 * dt);
          s.y = surfaceBelow(inst.physMap, s.x, owner.y - 30);
        }
        if (now >= s.nextActionAt) {
          s.nextActionAt = now + Math.max(500, c.actionMs);
          s.anim = 'cast';
          const amt = Math.max(1, s.src.atk * c.powerPct / 100 * 0.6);
          for (const a of inst.alliesOf(s.team, s.ownerId)) if (a.alive && a.hp < a.maxHp && Math.hypot(a.x - s.x, a.y - s.y) < 220) heal(inst, a, amt, s.ownerId);
        }
        break;
      }
      case 'wall':
      case 'taunt': {
        // stationary; mobs prefer to attack taunts (see mob AI). Walls also block movement & shots.
        if (c.powerPct > 0 && now >= s.nextActionAt) {
          s.nextActionAt = now + Math.max(400, c.actionMs);
          for (const e of enemies) if (e.alive && circleRect(s.x, s.y - s.h / 2, 34, bodyRect(e))) dealDamage(inst, s.src, e, { pct: c.powerPct, knockback: 20, dirX: Math.sign(e.x - s.x) || 1 });
        }
        break;
      }
    }
  }
}

// ---- dash ----------------------------------------------------------------------------
function dash(inst: MapInstance, caster: Combatant, src: AttackSource, c: DashComp, cc: CastContext): void {
  const now = inst.now();
  const dist = Math.max(0, Math.min(500, c.distance));
  const x0 = caster.x;
  let x1 = clampX(inst, x0 + cc.facing * dist);
  const enemies = inst.enemiesOf(src.team, src.ownerId).filter((e) => e.alive);
  const top = caster.y - caster.h, bottom = caster.y;
  const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
  let struck = enemies.filter((e) => {
    const b = bodyRect(e);
    return b.x + b.w >= lo && b.x <= hi && b.y < bottom && b.y + b.h > top;
  });
  if (!c.passThrough && struck.length) {
    struck.sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0));
    const first = struck[0];
    x1 = first.x - cc.facing * (first.w / 2 + caster.w / 2 + 2);
    struck = [first];
  }
  if (c.iframesMs > 0) caster.invulnUntil = Math.max(caster.invulnUntil, now + Math.min(1500, c.iframesMs));
  moveCaster(inst, caster, x1 - x0, 180);
  if (c.damagePct > 0) {
    for (const e of struck) dealDamage(inst, src, e, { pct: c.damagePct, onHit: c.onHit, knockback: 24, dirX: cc.facing });
  }
  if (caster instanceof Player) { caster.animOverride = 'dash'; caster.animUntil = now + 200; }
}

// ---- self / party effects ----------------------------------------------------------------
function partyTargets(inst: MapInstance, caster: Combatant, target: 'self' | 'party'): Combatant[] {
  if (target === 'self' || !(caster instanceof Player)) return [caster];
  const party = inst.host.partyOf(caster.id);
  if (!party) return [caster];
  return [...inst.players.values()].filter((p) => p.alive && (p.id === caster.id || (inst.host.partyOf(p.id) === party && Math.abs(p.x - caster.x) < 700)));
}

function buff(inst: MapInstance, caster: Combatant, c: BuffComp, cc: CastContext): void {
  const now = inst.now();
  const dur = c.durationMs > 0 ? Math.min(120_000, c.durationMs) : 8000;
  for (const t of partyTargets(inst, caster, c.target)) {
    const key = `${cc.skillId}:${c.stat}`;
    t.buffs = t.buffs.filter((b) => b.key !== key);
    t.buffs.push({ stat: c.stat, pct: Math.max(-50, Math.min(150, c.pct)), until: now + dur, key });
    if (t instanceof Player) inst.host.refreshDerived(t.id);
  }
}

function healComp(inst: MapInstance, caster: Combatant, c: HealComp, cc: CastContext): void {
  for (const t of partyTargets(inst, caster, c.target)) heal(inst, t, t.maxHp * Math.max(0, Math.min(100, c.pct)) / 100, caster.id);
  void cc;
}

function transform(inst: MapInstance, caster: Combatant, c: TransformComp): void {
  const now = inst.now();
  if (caster instanceof Player) {
    caster.transform = { visual: c.visual, until: now + Math.max(1000, Math.min(60_000, c.durationMs)), atkPct: c.atkPct, defPct: c.defPct, sizeMult: Math.max(0.6, Math.min(2, c.sizeMult)) };
    inst.host.refreshDerived(caster.id);
    inst.host.broadcast(inst.map.id, { t: 'transform', entityId: caster.id, visual: c.visual });
  } else {
    caster.buffs.push({ stat: 'atk', pct: c.atkPct, until: now + c.durationMs, key: 'transform:atk' });
    caster.buffs.push({ stat: 'def', pct: c.defPct, until: now + c.durationMs, key: 'transform:def' });
  }
}

function terrain(inst: MapInstance, caster: Combatant, src: AttackSource, c: TerrainComp, cc: CastContext): void {
  const now = inst.now();
  const width = Math.max(24, Math.min(400, c.width));
  const dur = Math.max(1000, Math.min(30_000, c.durationMs));
  const cx = clampX(inst, caster.x + cc.facing * (width / 2 + 30));
  const ground = surfaceBelow(inst.physMap, cx, caster.y - 4);
  const id = inst.nextId('z');
  const base: Zone = {
    id, src, visual: c.visual, color: cc.color, x: cx, y: ground, radius: width / 2, until: now + dur, tickMs: 500, nextTick: now,
    damagePct: 0, healPct: 0, slowPct: 0,
  };
  switch (c.shape) {
    case 'wall':
      base.wall = { x0: cx - 10, x1: cx + 10, top: ground - 90 };
      break;
    case 'platform': {
      const key = `${id}:plat`;
      base.platformKey = key;
      base.y = caster.y - 56;
      inst.addDynamicPlatform(key, { x: cx - width / 2, y: caster.y - 56, w: width, oneWay: true });
      break;
    }
    case 'spikes':
      base.damagePct = Math.max(10, c.damagePct);
      base.onHit = [{ status: 'bleed', durationMs: 3000, chance: 0.25 }];
      break;
    case 'vines':
      base.damagePct = c.damagePct;
      base.slowPct = 30;
      base.onHit = [{ status: 'root', durationMs: 1200, chance: 0.35 }];
      break;
  }
  inst.zones.set(id, base);
}
