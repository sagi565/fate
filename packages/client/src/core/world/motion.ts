// ============================================================================
// Body motion: the secondary movement that gives a sprite weight. Reads how an
// actor moves (velocity, height, hits) and produces squash, lean, a turn and a
// recoil offset. Presentation only: nothing here feeds back into prediction.
//
//  • Springs use the exact solution of a damped oscillator, so 30, 60 and
//    144 fps give the same motion, and nothing is allocated per frame.
//  • `motionDt` is real time × the FX clock: during hit-stop the struck pose
//    is held, then it plays out.
//  • Everything pivots on the sprite origin (the feet), which stay planted.
// ============================================================================
import type { Facing } from '@fate/shared';

/** Exact step of a damped spring; coefficients are shared by every spring of this kind. */
class SpringKind {
  private dt = -1;
  private wd: number;
  xx = 1; xv = 0; vx = 0; vv = 1;

  constructor(private w: number, private z: number) { this.wd = w * Math.sqrt(1 - z * z); }

  prepare(dt: number): void {
    if (dt === this.dt) return;
    this.dt = dt;
    const { w, z, wd } = this;
    const e = Math.exp(-z * w * dt);
    const c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    this.xx = e * (c + ((z * w) / wd) * s);
    this.xv = (e * s) / wd;
    this.vx = (-e * w * w * s) / wd;
    this.vv = e * (c - ((z * w) / wd) * s);
  }
}

class Spring {
  x = 0;
  v = 0;
  constructor(private kind: SpringKind, private eps: number) {}

  step(target: number, dt: number): void {
    const k = this.kind;
    k.prepare(dt);
    const d = this.x - target;
    this.x = target + d * k.xx + this.v * k.xv;
    this.v = d * k.vx + this.v * k.vv;
    // Settle exactly on the target, so a character at rest is drawn unscaled and crisp.
    if (Math.abs(this.x - target) < this.eps && Math.abs(this.v) < this.eps * 20) { this.x = target; this.v = 0; }
  }

  reset(x = 0): void { this.x = x; this.v = 0; }
}

const SQUASH = new SpringKind(21, 0.36);
const LEAN = new SpringKind(19, 0.55);
const RECOIL = new SpringKind(20, 0.62);

const DEG = Math.PI / 180;
const RUN_SPEED = 140;
/** scaleY never leaves this range: faces stay readable, and the rank aura reads displayHeight. */
const MIN_S = -0.19, MAX_S = 0.17;
const MAX_LEAN = 15 * DEG;
const TURN_MS = 110;
/** Falls slower than this (px/s) land silently: stepping off a kerb is not an impact. */
const MIN_IMPACT = 90;

export interface MotionInput {
  vx: number;
  vy: number;
  grounded: boolean;
  /** Climbing: no lean, no stretch, no landing. */
  held: boolean;
  /** Lying dead: only impulses play. */
  limp: boolean;
}

export class BodyMotion {
  /** Outputs, applied on top of the sprite's base transform. */
  scaleX = 1;
  scaleY = 1;
  rotation = 0;
  offsetX = 0;
  flip = false;
  /** Set for one update: fall speed at touchdown / true at takeoff / true when braking hard. */
  landed = 0;
  tookOff = false;
  skidded = false;

  private squash = new Spring(SQUASH, 0.0015);
  private lean = new Spring(LEAN, 0.0015);
  private recoil = new Spring(RECOIL, 0.02);
  /** Low-passed velocity: its distance to the real one is the acceleration we lean into. */
  private slowVx = 0;
  private airborne = false;
  private fallSpeed = 0;
  private facing: Facing = 1;
  private turnT = 1;
  private skidReady = false;
  private started = false;

  /** `mass` 1 = a player. Big creatures move less, small ones wobble more. */
  constructor(private mass = 1) {}

  setMass(m: number): void { this.mass = m; }

  reset(): void {
    this.squash.reset(); this.lean.reset(); this.recoil.reset();
    this.slowVx = 0; this.airborne = false; this.fallSpeed = 0; this.turnT = 1; this.skidReady = false; this.started = false;
  }

  /** Struck: pushed toward `dir`. Part of the reaction is instant so hit-stop freezes a struck pose. */
  hit(dir: Facing, power: number, offset: number): void {
    const p = power / this.mass;
    this.lean.x += dir * 5 * DEG * p;
    this.lean.v += dir * 150 * DEG * p;
    this.squash.x -= 0.05 * p;
    this.squash.v -= 1.5 * p;
    this.recoil.x += dir * offset * 0.4 * p;
    this.recoil.v += dir * offset * 20 * p;
  }

  /** Throw the body into an attack. */
  lunge(dir: Facing, power: number, offset: number): void {
    this.lean.v += (dir * 130 * DEG * power) / this.mass;
    this.squash.v += (1.3 * power) / this.mass;
    this.recoil.v += (dir * offset * 26) / this.mass;
  }

  /** Direct squash (−) or stretch (+) impulse. */
  bounce(v: number): void { this.squash.v += v / this.mass; }

  update(motionDtMs: number, facing: Facing, snapTurn: boolean, m: MotionInput): void {
    const dt = Math.min(motionDtMs, 100) / 1000;
    this.landed = 0; this.tookOff = false; this.skidded = false;
    if (!this.started) {
      this.started = true;
      this.facing = facing;
      this.slowVx = m.vx;
      this.airborne = !m.grounded && !m.held;
    }

    // Takeoff and landing --------------------------------------------------------
    const air = !m.grounded && !m.held;
    if (air) {
      if (!this.airborne && m.vy < -120) {
        this.tookOff = true;
        this.squash.x = Math.min(this.squash.x, -0.1); // crouch and spring in the same breath
        this.squash.v += 5.2 / this.mass;
      }
      this.fallSpeed = m.vy;
    } else if (this.airborne) {
      if (m.grounded && this.fallSpeed > MIN_IMPACT) {
        this.landed = this.fallSpeed;
        this.squash.x = Math.min(this.squash.x, 0.02);
        this.squash.v -= (1.2 + this.fallSpeed / 95) / this.mass;
      }
      this.fallSpeed = 0;
    }
    this.airborne = air;

    // Lean: a little into the run, a lot into acceleration, back when braking ------
    const speed = Math.abs(m.vx);
    this.slowVx += (m.vx - this.slowVx) * (1 - Math.exp(-dt / 0.13));
    if (speed > RUN_SPEED * 0.7 && Math.abs(this.slowVx) > RUN_SPEED * 0.6) this.skidReady = true;
    const accel = clamp((m.vx - this.slowVx) / RUN_SPEED, -2, 2);
    if (this.skidReady && m.grounded && Math.abs(accel) > 0.5 && accel * this.slowVx < 0) { this.skidded = true; this.skidReady = false; }
    let lean = 0;
    let stretch = 0;
    if (!m.held && !m.limp) {
      const run = clamp(m.vx / RUN_SPEED, -1.6, 1.6);
      lean = (run * 3 + accel * (air ? 4 : 8)) * DEG;
      if (air) stretch = clamp(Math.abs(m.vy) / 900, 0, 1) * 0.1;
    }
    this.squash.step(stretch / this.mass, dt);
    this.lean.step(clamp(lean / this.mass, -MAX_LEAN, MAX_LEAN), dt);
    this.recoil.step(0, dt);

    // Turn: narrow, flip while narrow, widen ---------------------------------------
    if (facing !== this.facing) {
      this.facing = facing;
      // Turning back halfway continues from the current width instead of restarting.
      this.turnT = this.turnT < 1 ? 1 - this.turnT : 0;
      if (!m.limp) this.squash.v -= 0.8;
    }
    if (snapTurn) this.turnT = 1;
    else if (this.turnT < 1) this.turnT = Math.min(1, this.turnT + (dt * 1000) / TURN_MS);
    const turning = this.turnT < 1;
    const width = turning ? Math.max(0.5, Math.abs(Math.cos(this.turnT * Math.PI))) : 1;
    this.flip = (this.turnT < 0.5) !== (this.facing < 0);

    // Soft limit: a huge fall flattens a little more, without a plateau at the bottom.
    const q = this.squash.x, lim = q < 0 ? -MIN_S : MAX_S;
    const s = lim * Math.tanh(q / lim);
    this.scaleY = 1 + s;
    this.scaleX = (1 - s * 0.85) * width; // roughly constant volume
    this.rotation = clamp(this.lean.x, -MAX_LEAN * 1.3, MAX_LEAN * 1.3);
    this.offsetX = this.recoil.x;
  }
}

export function clamp(v: number, lo: number, hi: number): number { return v < lo ? lo : v > hi ? hi : v; }
