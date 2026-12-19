// ============================================================================
// Snapshot interpolation for remote entities (players, mobs).
// Each entity keeps a short history of server samples; we render it at
// (server time − INTERP_DELAY_MS) by lerping between the bracketing samples,
// with a short velocity extrapolation if a packet is late.
// The render clock is derived from snapshot timestamps alone, so it does not
// depend on how the server's ping clock is defined.
// ============================================================================

export const INTERP_DELAY_MS = 100;
const MAX_EXTRAPOLATE_MS = 120;
const HISTORY = 24;

export interface Sample { t: number; x: number; y: number; vx: number; vy: number }

export class SampleTrack {
  private samples: Sample[] = [];

  push(s: Sample): void {
    const last = this.samples[this.samples.length - 1];
    if (last && s.t <= last.t) {
      // Duplicate / out of order (should not happen on TCP, but be safe).
      if (s.t === last.t) this.samples[this.samples.length - 1] = s;
      return;
    }
    this.samples.push(s);
    if (this.samples.length > HISTORY) this.samples.shift();
  }

  clear(): void { this.samples.length = 0; }

  get latest(): Sample | undefined { return this.samples[this.samples.length - 1]; }

  /** Position at server time `t`. */
  at(t: number): { x: number; y: number } {
    const s = this.samples;
    const n = s.length;
    if (n === 0) return { x: 0, y: 0 };
    const first = s[0]!;
    if (t <= first.t || n === 1) {
      if (n === 1 && t > first.t) return extrapolate(first, t);
      return { x: first.x, y: first.y };
    }
    for (let i = n - 1; i > 0; i--) {
      const a = s[i - 1]!;
      const b = s[i]!;
      if (t >= a.t) {
        if (t > b.t) return extrapolate(b, t);
        const k = (t - a.t) / Math.max(1, b.t - a.t);
        // A big jump between two samples is a teleport (portal, respawn): don't slide across the map.
        if (Math.abs(b.x - a.x) > 160 || Math.abs(b.y - a.y) > 160) return k < 0.5 ? { x: a.x, y: a.y } : { x: b.x, y: b.y };
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      }
    }
    return { x: first.x, y: first.y };
  }
}

function extrapolate(s: Sample, t: number): { x: number; y: number } {
  const dt = Math.min(MAX_EXTRAPOLATE_MS, t - s.t) / 1000;
  return { x: s.x + s.vx * dt, y: s.y + Math.max(-200, Math.min(200, s.vy)) * dt * 0.5 };
}

/**
 * Maps local performance.now() to server snapshot time.
 * offset tracks the *least delayed* recent snapshot (max of time − arrival),
 * eased so jitter never makes the render clock jump.
 */
export class SnapshotClock {
  private offset: number | null = null;
  private target = 0;
  private windowMax = -Infinity;
  private windowStart = 0;

  onSnapshot(serverTime: number, now: number): void {
    const sample = serverTime - now;
    if (this.offset === null) { this.offset = sample; this.target = sample; this.windowStart = now; this.windowMax = sample; return; }
    this.windowMax = Math.max(this.windowMax, sample);
    if (now - this.windowStart > 1000) {
      this.target = this.windowMax;
      this.windowMax = sample;
      this.windowStart = now;
    }
    // Way off (tab was hidden, server restarted): resync immediately.
    if (Math.abs(sample - this.offset) > 1000) { this.offset = sample; this.target = sample; }
    if (sample > this.target) this.target = sample;
  }

  /** Advance easing; call once per frame. */
  update(dtMs: number): void {
    if (this.offset === null) return;
    const k = 1 - Math.exp(-dtMs / 400);
    this.offset += (this.target - this.offset) * k;
  }

  renderTime(now: number): number {
    return now + (this.offset ?? 0) - INTERP_DELAY_MS;
  }

  reset(): void { this.offset = null; }
}
