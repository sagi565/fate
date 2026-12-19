// ============================================================================
// Fate — shared deterministic platformer physics.
//
// The SAME function runs on the server (authoritative sim) and on the client
// (prediction + reconciliation). Given the same state, input, map and dtMs it
// always produces the same result: no randomness, no wall-clock reads.
//
// Coordinate system: x grows right, y grows DOWN. A body is anchored at its
// feet: (x, y) = (horizontal centre, bottom edge). Platforms are thin surfaces
// (top edge at `y`, spanning [x, x + w]). The map's main ground at `groundY`
// is solid and spans the whole map width.
// ============================================================================
import {
  BASE_JUMP, BASE_MOVE_SPEED, CLIMB_SPEED, GRAVITY, MAX_FALL, PLAYER_H, PLAYER_W,
} from './constants';
import type { Facing, Platform, Rope, StatusId } from './types';

/** The subset of MapDef physics needs (MapDef satisfies it structurally). */
export interface PhysMap {
  width: number;
  height: number;
  groundY: number;
  platforms: readonly Platform[];
  ropes: readonly Rope[];
}

export interface PhysInput { left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean }

export interface PhysParams {
  moveSpeed: number;     // px/s on the ground
  jumpPower: number;     // px/s initial upward velocity
  canMove: boolean;      // false while rooted / stunned / frozen
  canJump: boolean;
  invertX: boolean;      // confuse
}

export interface PhysState {
  x: number; y: number;         // feet anchor
  vx: number; vy: number;
  facing: Facing;
  grounded: boolean;
  /** Index into map.ropes while climbing, else -1. */
  rope: number;
  /** While > 0, one-way platforms at or above `dropFromY` are ignored (drop-through). */
  dropMs: number;
  dropFromY: number;
  /** Grace window after walking off a ledge during which a jump is still allowed. */
  coyoteMs: number;
  /** Cannot re-grab a rope until this runs out (after jumping off one). */
  ropeCdMs: number;
  /** Forced horizontal motion (dash skills). Gravity is suspended while dashing. */
  dashMs: number;
  dashVx: number;
  /** Hit-stun / knockback: no control, momentum decays. */
  stunMs: number;
}

// Tunables -------------------------------------------------------------------
export const PHYS = {
  SUBSTEP_MS: 16,
  MAX_STEP_MS: 250,
  AIR_ACCEL: 700,          // px/s^2 horizontal control while airborne
  GROUND_FRICTION: 9,      // 1/s decay of momentum while stunned on the ground
  COYOTE_MS: 90,
  DROP_MS: 260,
  ROPE_GRAB_DX: 9,
  ROPE_JUMP_CD_MS: 260,
  ROPE_JUMP_VY: 0.62,      // fraction of jumpPower when jumping off a rope
  ROPE_JUMP_VX: 0.85,      // fraction of moveSpeed when jumping off a rope
  SURFACE_EPS: 0.01,
} as const;

export const DEFAULT_PHYS_PARAMS: PhysParams = {
  moveSpeed: BASE_MOVE_SPEED, jumpPower: BASE_JUMP, canMove: true, canJump: true, invertX: false,
};

const NO_INPUT: PhysInput = { left: false, right: false, up: false, down: false, jump: false };

export function createPhysState(x: number, y: number, facing: Facing = 1): PhysState {
  return {
    x, y, vx: 0, vy: 0, facing, grounded: false, rope: -1,
    dropMs: 0, dropFromY: 0, coyoteMs: 0, ropeCdMs: 0, dashMs: 0, dashVx: 0, stunMs: 0,
  };
}

/** Physics params derived from a character's stats and visible statuses.
 *  Client prediction should call this with the PlayerSnap statuses + own derived stats. */
export function physParamsFor(moveSpeed: number, jumpPower: number, statuses: readonly StatusId[] = []): PhysParams {
  const has = (s: StatusId) => statuses.includes(s);
  const locked = has('stun') || has('freeze') || has('knockup') || has('slip');
  let speed = moveSpeed;
  if (has('slow')) speed *= 0.7;
  if (has('chill')) speed *= 0.8;
  return {
    moveSpeed: speed,
    jumpPower,
    canMove: !locked && !has('root'),
    canJump: !locked && !has('root'),
    invertX: has('confuse'),
  };
}

// ---------------------------------------------------------------------------
// Collision helpers
// ---------------------------------------------------------------------------
export interface Rect { x: number; y: number; w: number; h: number }

/** Player hurtbox in world space (top-left origin). */
export function playerRect(s: Pick<PhysState, 'x' | 'y'>, w = PLAYER_W, h = PLAYER_H): Rect {
  return { x: s.x - w / 2, y: s.y - h, w, h };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function pointInRect(px: number, py: number, r: Rect): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function circleRect(cx: number, cy: number, radius: number, r: Rect): boolean {
  const nx = Math.max(r.x, Math.min(cx, r.x + r.w));
  const ny = Math.max(r.y, Math.min(cy, r.y + r.h));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy <= radius * radius;
}

/** Segment (x0,y0)->(x1,y1) vs rect, slab method. */
export function segmentRect(x0: number, y0: number, x1: number, y1: number, r: Rect): boolean {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    return true;
  };
  return clip(-dx, x0 - r.x) && clip(dx, r.x + r.w - x0) && clip(-dy, y0 - r.y) && clip(dy, r.y + r.h - y0);
}

function overPlatform(p: Platform, x: number): boolean {
  return x >= p.x && x <= p.x + p.w;
}

/**
 * Highest surface crossed when moving the feet from `fromY` down to `toY` at column `x`.
 * Returns the surface y, or null. `ignoreOneWayAtOrAbove` skips one-way platforms at or above
 * that y (used for dropping through).
 */
export function findLanding(map: PhysMap, x: number, fromY: number, toY: number, ignoreOneWayAtOrAbove: number | null = null): number | null {
  let best: number | null = null;
  const eps = PHYS.SURFACE_EPS;
  if (fromY <= map.groundY + eps && toY >= map.groundY) best = map.groundY;
  for (const p of map.platforms) {
    if (!overPlatform(p, x)) continue;
    if (p.oneWay && ignoreOneWayAtOrAbove !== null && p.y <= ignoreOneWayAtOrAbove + 1) continue;
    if (fromY <= p.y + eps && toY >= p.y && (best === null || p.y < best)) best = p.y;
  }
  return best;
}

/** The platform (or null for main ground) supporting feet at (x, y), if any. */
export function supportAt(map: PhysMap, x: number, y: number): { platform: Platform | null } | undefined {
  if (Math.abs(y - map.groundY) <= 0.5) return { platform: null };
  for (const p of map.platforms) if (overPlatform(p, x) && Math.abs(p.y - y) <= 0.5) return { platform: p };
  return undefined;
}

/** Highest standable surface at or below y at column x (ground if nothing else). */
export function surfaceBelow(map: PhysMap, x: number, y: number): number {
  let best = map.groundY;
  for (const p of map.platforms) if (overPlatform(p, x) && p.y >= y - PHYS.SURFACE_EPS && p.y < best) best = p.y;
  return best;
}

// ---------------------------------------------------------------------------
// The step
// ---------------------------------------------------------------------------

/** Advance a player body by dtMs. Pure: returns a new state, never mutates `prev`. */
export function stepPlayer(prev: PhysState, input: PhysInput | null, map: PhysMap, dtMs: number, params: PhysParams = DEFAULT_PHYS_PARAMS): PhysState {
  const s: PhysState = { ...prev };
  const inp = input ?? NO_INPUT;
  let remaining = Math.max(0, Math.min(PHYS.MAX_STEP_MS, dtMs));
  while (remaining > 1e-6) {
    const h = Math.min(remaining, PHYS.SUBSTEP_MS);
    substep(s, inp, map, h, params);
    remaining -= h;
  }
  return s;
}

function substep(s: PhysState, input: PhysInput, map: PhysMap, hMs: number, params: PhysParams): void {
  const dt = hMs / 1000;
  s.dropMs = Math.max(0, s.dropMs - hMs);
  s.coyoteMs = Math.max(0, s.coyoteMs - hMs);
  s.ropeCdMs = Math.max(0, s.ropeCdMs - hMs);
  s.stunMs = Math.max(0, s.stunMs - hMs);

  const controllable = s.stunMs <= 0 && params.canMove;
  let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (params.invertX) dir = -dir;
  if (!controllable) dir = 0;

  // -- dash ------------------------------------------------------------------
  if (s.dashMs > 0) {
    const used = Math.min(hMs, s.dashMs);
    s.dashMs -= used;
    s.vx = s.dashVx;
    s.vy = 0;
    s.rope = -1;
    moveHorizontal(s, map, s.vx * (used / 1000));
    if (s.grounded && !supportAt(map, s.x, s.y)) { s.grounded = false; s.coyoteMs = PHYS.COYOTE_MS; }
    if (s.dashMs <= 0) s.vx = s.grounded ? 0 : s.dashVx * 0.35;
    return;
  }

  // -- climbing --------------------------------------------------------------
  if (s.rope >= 0) {
    const rope = map.ropes[s.rope];
    if (!rope) { s.rope = -1; return; }
    if (input.jump && dir !== 0 && s.stunMs <= 0 && params.canJump) {
      s.rope = -1;
      s.vx = dir * params.moveSpeed * PHYS.ROPE_JUMP_VX;
      s.vy = -params.jumpPower * PHYS.ROPE_JUMP_VY;
      s.facing = dir as Facing;
      s.ropeCdMs = PHYS.ROPE_JUMP_CD_MS;
      return;
    }
    s.x = rope.x; s.vx = 0;
    const climbDir = !controllable ? 0 : input.up ? -1 : input.down ? 1 : 0;
    s.vy = climbDir * CLIMB_SPEED;
    s.y += s.vy * dt;
    if (s.y <= rope.y1) {
      // reached the top: step onto the surface the rope hangs from (if any)
      const top = supportAt(map, s.x, rope.y1);
      s.y = rope.y1;
      if (top) { s.rope = -1; s.grounded = true; s.vy = 0; }
    } else if (s.y >= rope.y2) {
      s.y = rope.y2;
      const below = findLanding(map, s.x, rope.y2 - 1, rope.y2 + 2);
      if (below !== null) { s.y = below; s.rope = -1; s.grounded = true; s.vy = 0; }
      else if (climbDir > 0) { s.rope = -1; s.vy = 0; s.ropeCdMs = PHYS.ROPE_JUMP_CD_MS; } // let go at the bottom
    }
    return;
  }

  // -- rope grab ---------------------------------------------------------------
  if (s.ropeCdMs <= 0 && controllable && (input.up || (input.down && s.grounded))) {
    for (let i = 0; i < map.ropes.length; i++) {
      const r = map.ropes[i];
      if (Math.abs(s.x - r.x) > PHYS.ROPE_GRAB_DX) continue;
      if (input.up && s.y > r.y1 + 2 && s.y <= r.y2 + 6 && s.y - PLAYER_H < r.y2) {
        s.rope = i; s.x = r.x; s.vx = 0; s.vy = 0; s.grounded = false;
        if (s.y > r.y2) s.y = r.y2;
        return;
      }
      if (input.down && s.grounded && Math.abs(s.y - r.y1) <= 3) {
        s.rope = i; s.x = r.x; s.vx = 0; s.vy = 0; s.grounded = false; s.y = r.y1 + 2;
        return;
      }
    }
  }

  // -- horizontal control --------------------------------------------------------
  if (dir !== 0) s.facing = dir as Facing;
  if (s.grounded) {
    if (s.stunMs > 0) s.vx *= Math.max(0, 1 - PHYS.GROUND_FRICTION * dt);
    else s.vx = dir * params.moveSpeed;
  } else if (dir !== 0) {
    const target = dir * params.moveSpeed;
    const dv = PHYS.AIR_ACCEL * dt;
    s.vx = s.vx < target ? Math.min(target, s.vx + dv) : Math.max(target, s.vx - dv);
  }

  // -- jump / drop-through -------------------------------------------------------------
  if (input.jump && s.stunMs <= 0 && params.canJump) {
    if (input.down && s.grounded) {
      const sup = supportAt(map, s.x, s.y);
      if (sup?.platform && sup.platform.oneWay) {
        s.dropMs = PHYS.DROP_MS; s.dropFromY = s.y; s.grounded = false; s.vy = 60;
      }
    } else if (s.grounded || s.coyoteMs > 0) {
      s.vy = -params.jumpPower; s.grounded = false; s.coyoteMs = 0;
    }
  }

  // -- integrate -------------------------------------------------------------------
  if (!s.grounded) s.vy = Math.min(MAX_FALL, s.vy + GRAVITY * dt);
  else s.vy = 0;
  const prevY = s.y;
  moveHorizontal(s, map, s.vx * dt);
  s.y += s.vy * dt;
  if (s.y - PLAYER_H < 0) { s.y = PLAYER_H; if (s.vy < 0) s.vy = 0; }

  if (s.grounded) {
    if (!supportAt(map, s.x, s.y)) { s.grounded = false; s.coyoteMs = PHYS.COYOTE_MS; }
  } else if (s.vy >= 0) {
    const land = findLanding(map, s.x, prevY, s.y, s.dropMs > 0 ? s.dropFromY : null);
    if (land !== null) { s.y = land; s.vy = 0; s.grounded = true; s.dropMs = 0; if (s.stunMs <= 0) s.vx = dir * params.moveSpeed; }
  }
  // never sink below the main ground / map bottom
  const floor = Math.min(map.groundY, map.height);
  if (s.y > floor) { s.y = floor; s.vy = 0; s.grounded = true; }
}

function moveHorizontal(s: PhysState, map: PhysMap, dx: number): void {
  const half = PLAYER_W / 2;
  s.x += dx;
  if (s.x < half) { s.x = half; if (s.vx < 0) s.vx = 0; }
  else if (s.x > map.width - half) { s.x = map.width - half; if (s.vx > 0) s.vx = 0; }
}

/** Animation hint for a body (server snapshots + client prediction). */
export function physAnim(s: PhysState): 'idle' | 'walk' | 'jump' | 'fall' | 'climb' | 'dash' {
  if (s.dashMs > 0) return 'dash';
  if (s.rope >= 0) return 'climb';
  if (!s.grounded) return s.vy < 0 ? 'jump' : 'fall';
  return Math.abs(s.vx) > 1 ? 'walk' : 'idle';
}
