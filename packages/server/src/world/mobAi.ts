// ============================================================================
// Mob brains: patrol → aggro (on hit, or on sight for aggressive kinds) →
// chase → telegraphed attack. Bosses add HP phases, adds and an enrage timer.
// ============================================================================
import { type EffectComponent } from '@fate/shared';
import { BOSS_SCRIPTS } from '../content/mobs';
import type { MapInstance } from './mapInstance';
import type { Combatant } from './types';
import { executeComponents, bodyRect } from './effects';
import { dealDamage } from './combat';
import { Mob } from './mob';
import { Player } from './player';

const WINDUP_MS = 380;
const BOSS_WINDUP_MS = 720;
const LEASH = 1100;

/** Rough reach of an attack, used to decide when it is worth starting. */
export function attackReach(c: EffectComponent): { x: number; y: number } {
  switch (c.type) {
    case 'melee': return { x: c.range + 10, y: Math.max(50, c.width) };
    case 'projectile': return { x: Math.min(560, c.speed * c.lifetimeMs / 1000 * (c.gravity > 0 ? 0.6 : 0.9)), y: c.homing > 0 || c.gravity > 0 || c.spreadDeg > 40 ? 220 : 70 };
    case 'zone': return c.placement === 'target' ? { x: 420, y: 200 } : { x: c.radius + 20, y: c.radius };
    case 'dash': return { x: c.distance + 10, y: 50 };
    case 'summon': return { x: 500, y: 260 };
    default: return { x: 200, y: 120 };
  }
}

export function phaseOf(mob: Mob): number {
  const f = mob.hp / mob.maxHp;
  return f > 0.7 ? 1 : f > 0.4 ? 2 : f > 0.1 ? 3 : 4;
}

function pickTarget(inst: MapInstance, mob: Mob): Combatant | null {
  // taunting summons pull aggro
  for (const s of inst.summons.values()) {
    if (s.team !== 'players' || !s.alive) continue;
    if ((s.comp.behavior === 'taunt' || s.comp.behavior === 'wall') && Math.abs(s.x - mob.x) < 320 && Math.abs(s.y - mob.y) < 160) return s;
  }
  // threat table
  let best: Combatant | null = null, bestThreat = 0;
  for (const [id, threat] of mob.threat) {
    const c = inst.get(id);
    if (!c || !c.alive || c.team === 'mobs' || Math.abs(c.x - mob.x) > LEASH) { mob.threat.delete(id); continue; }
    if (threat > bestThreat) { bestThreat = threat; best = c; }
  }
  if (best) return best;
  // aggressive kinds notice nearby players
  if (mob.aggressive) {
    let near: Player | null = null, nd = mob.isBoss ? 420 : 240;
    for (const p of inst.players.values()) {
      if (!p.alive || Math.abs(p.y - mob.y) > (mob.flying ? 200 : 110)) continue;
      const d = Math.abs(p.x - mob.x);
      if (d < nd) { nd = d; near = p; }
    }
    if (near) { mob.threat.set(near.id, 1); return near; }
  }
  return null;
}

export function updateMob(inst: MapInstance, mob: Mob, dtMs: number): void {
  if (!mob.alive) return;
  const now = inst.now();
  const dt = dtMs / 1000;
  if (mob.animUntil && now >= mob.animUntil) { mob.anim = 'idle'; mob.animUntil = 0; }
  const locked = mob.statuses.has('stun') || mob.statuses.has('freeze') || mob.statuses.has('knockup') || mob.statuses.has('slip');
  if (locked || now < mob.hitstunUntil) { mob.vx = 0; if (!mob.animUntil) mob.anim = 'hit'; return; }

  if (mob.isBoss) bossBrain(inst, mob);

  // finish a telegraphed attack
  if (mob.windup) {
    mob.vx = 0;
    if (now >= mob.windup.at) {
      const w = mob.windup;
      mob.windup = null;
      performAttack(inst, mob, w.idx, w.aimX, w.aimY);
    }
    return;
  }

  const target = pickTarget(inst, mob);
  mob.targetId = target?.id ?? null;
  let speedMult = (mob.statuses.has('slow') ? 0.7 : 1) * (mob.statuses.has('chill') ? 0.8 : 1) * (mob.enraged ? 1.3 : 1) * (1 + 0.1 * (mob.phase - 1));
  if (mob.statuses.has('root')) speedMult = 0;

  if (target) {
    const dx = target.x - mob.x;
    const dy = (target.y - target.h / 2) - (mob.y - mob.h / 2);
    mob.facing = dx >= 0 ? 1 : -1;
    if (mob.statuses.has('confuse')) mob.facing = (mob.facing * -1) as 1 | -1;
    // choose an attack that can reach
    if (now >= mob.attackReadyAt && !mob.statuses.has('silence')) {
      const pool = attackPool(mob);
      const viable = pool.filter((i) => { const r = attackReach(mob.def.attacks[i]); return Math.abs(dx) <= r.x && Math.abs(dy) <= r.y; });
      if (viable.length) {
        const idx = viable[inst.rng.int(0, viable.length - 1)];
        mob.windup = { idx, at: now + (mob.isBoss ? BOSS_WINDUP_MS : WINDUP_MS), aimX: target.x, aimY: target.y - target.h / 2 };
        mob.anim = 'cast'; mob.animUntil = mob.windup.at + 60;
        mob.vx = 0;
        return;
      }
    }
    // chase
    const stopDist = Math.max(18, mob.w / 2 + target.w / 2 - 6);
    if (Math.abs(dx) > stopDist) {
      mob.vx = Math.sign(dx) * mob.def.speed * 1.35 * speedMult;
    } else mob.vx = 0;
    if (mob.flying) {
      const wantY = target.y - 24;
      mob.y += Math.max(-1, Math.min(1, (wantY - mob.y) / 40)) * mob.def.speed * 0.8 * speedMult * dt;
    }
  } else {
    // patrol
    if (now >= mob.nextDecisionAt) {
      mob.nextDecisionAt = now + inst.rng.range(1200, 3800);
      const r = inst.rng.next();
      mob.patrolDir = r < 0.35 ? 0 : r < 0.675 ? -1 : 1;
      if (mob.patrolDir !== 0) mob.facing = mob.patrolDir;
    }
    mob.vx = mob.patrolDir * mob.def.speed * 0.6 * speedMult;
    if (mob.flying) mob.y += (mob.home.y - 40 - mob.y) * Math.min(1, dt * 1.5);
    // drop threat slowly when nothing is around
    mob.combatSince = 0;
  }

  // integrate & leash to home surface
  const next = mob.x + mob.vx * dt;
  const ext = mob.flying ? 160 : 0;
  const lo = Math.max(mob.w / 2, mob.home.minX - ext), hi = Math.min(inst.map.width - mob.w / 2, mob.home.maxX + ext);
  if (inst.wallBlocks('mobs', mob.x, next, mob.y - 10)) mob.vx = 0;
  else mob.x = Math.max(lo, Math.min(hi, next));
  if ((mob.x <= lo || mob.x >= hi) && !target) { mob.patrolDir = (mob.patrolDir * -1) as -1 | 0 | 1; if (mob.patrolDir) mob.facing = mob.patrolDir; }
  if (mob.vx !== 0) mob.facing = mob.vx > 0 ? 1 : -1;
  if (mob.flying) {
    mob.hoverPhase += dt * 2.2;
    mob.y = Math.max(mob.home.y - 220, Math.min(mob.home.y - 12, mob.y + Math.sin(mob.hoverPhase) * 0.4));
  }
  if (!mob.animUntil) mob.anim = Math.abs(mob.vx) > 1 ? 'walk' : 'idle';
}

function attackPool(mob: Mob): number[] {
  const n = mob.def.attacks.length;
  const count = mob.isBoss ? Math.min(n, 2 + mob.phase) : n;
  return Array.from({ length: count }, (_, i) => i);
}

function performAttack(inst: MapInstance, mob: Mob, idx: number, aimX: number, aimY: number): void {
  const now = inst.now();
  const comp = mob.def.attacks[idx];
  if (!comp) return;
  const skillId = `mob:${mob.def.id}:${idx}`;
  const src = mob.source(skillId, comp.type === 'melee' || comp.type === 'dash' ? 'melee' : comp.type === 'projectile' ? 'ranged' : 'magic');
  const color = mob.def.look.palette.glow ?? mob.def.look.palette.primary ?? '#ffffff';
  const cc = { skillId, skillName: mob.def.name, facing: mob.facing, aimX, aimY, color, secondary: mob.def.look.palette.secondary ?? color, kind: 'active', element: mob.def.element };
  executeComponents(inst, mob, src, [comp], cc);
  inst.host.broadcast(inst.map.id, {
    t: 'skillFx', casterId: mob.id, skillId,
    skill: { id: skillId, name: mob.def.name, kind: 'active', element: mob.def.element, components: [comp], visual: { primary: mob.def.look.palette.primary ?? color, secondary: mob.def.look.palette.secondary ?? color, glow: color, particle: 'sparks', sfx: comp.type === 'melee' ? 'slash' : comp.type === 'zone' ? 'boom' : 'whoosh' } },
    x: mob.x, y: mob.y, facing: mob.facing, aimX, aimY,
  });
  const baseCd = mob.isBoss ? 1500 : 1900 + 900 * (60 / Math.max(30, mob.def.speed));
  mob.attackReadyAt = now + baseCd * (mob.isBoss ? Math.max(0.55, 1 - 0.12 * (mob.phase - 1)) : 1) * (mob.enraged ? 0.75 : 1);
  mob.anim = 'attack'; mob.animUntil = now + 320;
}

function bossBrain(inst: MapInstance, mob: Mob): void {
  const now = inst.now();
  const script = BOSS_SCRIPTS[mob.def.id];
  const phase = phaseOf(mob);
  if (phase > mob.phase) {
    mob.phase = phase;
    const line = script?.phaseLines[phase - 2];
    if (line) inst.host.bossLine(inst.map.id, line);
    if (script?.addMobId) {
      const span = 360;
      inst.spawnMobs(script.addMobId, script.addCount + (phase >= 3 ? 1 : 0), Math.max(0, mob.x - span / 2), span, { tag: `adds:${mob.id}` });
    }
  }
  if (!mob.enraged && mob.combatSince && script && now - mob.combatSince > script.enrageAfterMs) {
    mob.enraged = true;
    inst.host.bossLine(inst.map.id, `${mob.def.name} becomes ENRAGED!`);
  }
}

/** Touching a mob hurts (classic side-scroller contact damage). */
export function contactDamage(inst: MapInstance, mob: Mob): void {
  if (!mob.alive || mob.statuses.has('freeze') || mob.statuses.has('stun')) return;
  const now = inst.now();
  const r = bodyRect(mob);
  for (const p of inst.players.values()) {
    if (!p.alive || now < p.invulnUntil || now < p.respawnShieldUntil) continue;
    const b = bodyRect(p);
    if (r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y) {
      dealDamage(inst, mob.source(`mob:${mob.def.id}:touch`, 'melee'), p, { pct: 80, knockback: 30, dirX: Math.sign(p.x - mob.x) || 1, noCombo: true });
    }
  }
}
