// ============================================================================
// Local-player physics for client-side prediction. Server and client step
// with the SAME function: `stepPlayer` from @fate/shared (shared/physics.ts).
// This module only adapts snapshots and character stats to it.
// ============================================================================
import type { CharacterState, MapDef, PlayerSnap, StatusId } from '@fate/shared';
import { BASE_JUMP, BASE_MOVE_SPEED, physParamsFor, type PhysParams, type PhysState } from '@fate/shared';

export type Body = PhysState;

/** derived.moveSpeed / jumpPower may be absolute px/s or multipliers of the base. */
export function paramsFor(me: CharacterState | null, statuses: readonly StatusId[] = []): PhysParams {
  const d = me?.derived;
  const ms = !d ? BASE_MOVE_SPEED : d.moveSpeed > 20 ? d.moveSpeed : (d.moveSpeed || 1) * BASE_MOVE_SPEED;
  const jp = !d ? BASE_JUMP : d.jumpPower > 20 ? d.jumpPower : (d.jumpPower || 1) * BASE_JUMP;
  return physParamsFor(ms, jp, statuses);
}

/** Rebuild a physics body from an authoritative snapshot, keeping hidden timers from `base`. */
export function bodyFromSnap(base: Body, s: PlayerSnap, map: MapDef): Body {
  let rope = -1;
  if (s.anim === 'climb') {
    let best = Infinity;
    map.ropes.forEach((r, i) => { const d = Math.abs(r.x - s.x); if (d < best && d < 12) { best = d; rope = i; } });
  }
  // Grounded bodies have vy === 0 exactly on the server; anim may be an override (attack/cast/hit).
  const airborne = s.anim === 'jump' || s.anim === 'fall' || rope >= 0 || Math.abs(s.vy) > 0.05;
  return {
    ...base,
    x: s.x, y: s.y, vx: s.vx, vy: s.vy, facing: s.facing,
    grounded: !airborne,
    rope,
    dashMs: s.anim === 'dash' ? base.dashMs : 0,
  };
}
