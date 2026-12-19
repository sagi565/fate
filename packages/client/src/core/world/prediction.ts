// ============================================================================
// Local-player client-side prediction with server reconciliation.
//
//  • The sim runs at a fixed 60 Hz. Each step builds an InputState (seq++),
//    advances the shared physics, remembers the result and sends the input.
//  • Rendering interpolates between the last two steps (smooth on 120/144 Hz).
//  • On each snapshot the server tells us the last input it applied
//    (lastInputSeq) and where that left us. If our remembered state for that
//    seq agrees (≤ ERROR_EPS px) nothing happens — no rubber-banding during
//    normal play. Otherwise we rebase on the server state, replay the
//    unacknowledged inputs, and hide the jump with a visual offset that decays
//    over ~100 ms. Large errors (knockback, teleport) snap.
// ============================================================================
import type { InputState, MapDef, PlayerSnap } from '@fate/shared';
import { DEFAULT_PHYS_PARAMS, createPhysState, stepPlayer, type PhysParams } from '@fate/shared';
import { bodyFromSnap, type Body } from '../physics';

export const STEP_MS = 1000 / 60;
const ERROR_EPS = 2;          // px: below this, trust our prediction
const SNAP_DIST = 96;         // px: above this, teleport instead of smoothing
const SMOOTH_MS = 100;
const MAX_PENDING = 120;      // 2 s of inputs; beyond that the server is gone

interface Pending { input: InputState; after: Body }

export interface Controls { left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean }

export class Predictor {
  body: Body;
  prev: Body;
  private seq = 0;
  private pending: Pending[] = [];
  private acc = 0;
  private offX = 0;
  private offY = 0;
  private acked: { seq: number; body: Body } | null = null;
  /** Set by the scene: suspend input (dead, typing, dialog, transition). */
  frozen = false;
  /** Events detected during stepping (for sfx/dust). */
  events: ('jump' | 'land')[] = [];
  params: PhysParams = DEFAULT_PHYS_PARAMS;
  /** Diagnostics: number of server corrections applied (should stay ~0 during normal play). */
  corrections = 0;

  constructor(x: number, y: number) {
    this.body = createPhysState(x, y);
    this.prev = this.body;
  }

  teleport(x: number, y: number): void {
    this.body = createPhysState(x, y, this.body.facing);
    this.prev = this.body;
    this.pending = [];
    this.acked = null;
    this.offX = this.offY = 0;
    this.acc = 0;
  }

  /** Advance fixed steps for `dtMs` of real time. Calls `send` for each produced input. */
  update(dtMs: number, controls: Controls, map: MapDef, send: (input: InputState) => void): void {
    this.acc += Math.min(dtMs, 250);
    while (this.acc >= STEP_MS) {
      this.acc -= STEP_MS;
      const c = this.frozen ? { left: false, right: false, up: false, down: false, jump: false } : controls;
      const input: InputState = { seq: ++this.seq, left: c.left, right: c.right, up: c.up, down: c.down, jump: c.jump, dtMs: STEP_MS };
      this.prev = this.body;
      const before = this.body;
      this.body = stepPlayer(this.body, input, map, input.dtMs, this.params);
      if (before.grounded && !this.body.grounded && this.body.vy < 0) this.events.push('jump');
      if (!before.grounded && this.body.grounded && before.vy > 220) this.events.push('land');
      this.pending.push({ input, after: this.body });
      if (this.pending.length > MAX_PENDING) this.pending.shift();
      send(input);
    }
    // Decay the reconciliation offset.
    const k = Math.exp(-dtMs / (SMOOTH_MS / 3));
    this.offX *= k; this.offY *= k;
    if (Math.abs(this.offX) < 0.05) this.offX = 0;
    if (Math.abs(this.offY) < 0.05) this.offY = 0;
  }

  /** Render position: interpolated between the last two fixed steps, plus smoothing offset. */
  renderPos(): { x: number; y: number } {
    const a = this.acc / STEP_MS;
    return {
      x: this.prev.x + (this.body.x - this.prev.x) * a + this.offX,
      y: this.prev.y + (this.body.y - this.prev.y) * a + this.offY,
    };
  }

  /** Server authority for our own player. */
  reconcile(s: PlayerSnap, map: MapDef): void {
    const ack = s.lastInputSeq;
    while (this.pending.length && this.pending[0]!.input.seq <= ack) {
      const p = this.pending.shift()!;
      this.acked = { seq: p.input.seq, body: p.after };
    }
    // Snapshots often repeat the same ack (server tick < our input rate): compare with the remembered state.
    const ackedState = this.acked && this.acked.seq === ack ? this.acked.body : undefined;
    const ref = ackedState ?? (this.pending.length === 0 ? this.body : undefined);
    if (ref) {
      const err = Math.hypot(ref.x - s.x, ref.y - s.y);
      const climbMismatch = (ref.rope >= 0) !== (s.anim === 'climb');
      if (err <= ERROR_EPS && !climbMismatch) return;
    }

    // Rebase on the server and replay what it hasn't seen yet.
    this.corrections++;
    const before = this.renderPos();
    let b: Body = bodyFromSnap(ackedState ?? this.body, s, map);
    if (this.acked && this.acked.seq === ack) this.acked = { seq: ack, body: b };
    for (const p of this.pending) {
      b = stepPlayer(b, p.input, map, p.input.dtMs, this.params);
      p.after = b;
    }
    const dx = before.x - b.x;
    const dy = before.y - b.y;
    this.body = b;
    this.prev = b;
    if (Math.hypot(dx, dy) > SNAP_DIST) { this.offX = 0; this.offY = 0; }
    else { this.offX = dx; this.offY = dy; }
  }
}
