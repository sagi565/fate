// ---------------------------------------------------------------------------
// Pen: the Raster kit with a nestable local frame (move, rotate, scale, mirror)
// plus the organic helpers the arcane creatures share: smooth closed curves,
// tapered tubes, bones, two-segment limbs, swooshes and star sparkles.
// Angles are degrees, clockwise on screen; limbs measure from "straight down",
// weapons from "straight up", both turning toward +x (the facing side).
// ---------------------------------------------------------------------------
import type { ShapeOpts } from '../core/raster';
import type { MobKit, MP } from '../mobs';

export type PolyOpts = ShapeOpts & { cx?: number; hw?: number; flat?: boolean; vy?: number };
export type Pt = [number, number];

export const RAD = Math.PI / 180;
export const sin = (deg: number) => Math.sin(deg * RAD);
export const cos = (deg: number) => Math.cos(deg * RAD);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Re-seats the whole creature: hard bodies (bone, brass) squash less than the shared pose asks
 * for, and tall bosses must not grow out of their frame. dx/dy are local units.
 */
export function stance(K: MobKit, P: MP, o: { squash?: number; lunge?: number; shear?: number; dx?: number; dy?: number; flip?: boolean } = {}) {
  const sq = P.sq * (o.squash ?? 1), L = P.lunge * (o.lunge ?? 1), s = K.s;
  K.r.setT({
    ox: K.r.w / 2 + (L * 3 + (o.dx ?? 0)) * s, oy: K.r.h - 3 + (o.dy ?? 0) * s,
    sx: s * (1 + sq), sy: s * (1 - sq) * (o.flip ? -1 : 1), shear: P.lunge * 0.12 * (o.shear ?? 1),
  });
}

/** Closed Catmull-Rom curve through the points, flattened to a polygon. */
export function curve(pts: number[], n = 5): number[] {
  const N = pts.length / 2, out: number[] = [];
  const at = (i: number, k: number) => pts[((i + N) % N) * 2 + k];
  for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) {
    const t = j / n, t2 = t * t, t3 = t2 * t;
    for (const k of [0, 1]) {
      const a = at(i - 1, k), b = at(i, k), c = at(i + 1, k), d = at(i + 2, k);
      out.push(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3));
    }
  }
  return out;
}

/** Open Catmull-Rom curve (ends included). */
export function path(pts: number[], n = 5): number[] {
  const N = pts.length / 2, out: number[] = [];
  const at = (i: number, k: number) => pts[Math.max(0, Math.min(N - 1, i)) * 2 + k];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < n; j++) {
    const t = j / n, t2 = t * t, t3 = t2 * t;
    for (const k of [0, 1]) {
      const a = at(i - 1, k), b = at(i, k), c = at(i + 1, k), d = at(i + 2, k);
      out.push(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3));
    }
  }
  out.push(at(N - 1, 0), at(N - 1, 1));
  return out;
}

/** Middle joint of a two-segment limb from A to B; `side` picks the way it bends. */
export function joint(ax: number, ay: number, bx: number, by: number, l1: number, l2: number, side: number): Pt {
  const dx = bx - ax, dy = by - ay, d = Math.max(0.01, Math.hypot(dx, dy));
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const a = Math.atan2(dy, dx) + Math.acos(c) * side;
  return [ax + Math.cos(a) * l1, ay + Math.sin(a) * l1];
}

export class Pen {
  // x' = a·x + c·y + e, y' = b·x + d·y + f
  private a = 1; private b = 0; private c = 0; private d = 1; private e = 0; private f = 0;
  constructor(readonly K: MobKit) { K.r.softClip = true; }

  /** Draw `fn` in a frame moved to (x, y), rotated and scaled (negative sx mirrors). */
  at(x: number, y: number, rot: number, fn: () => void, sx = 1, sy = Math.abs(sx)) {
    const s = [this.a, this.b, this.c, this.d, this.e, this.f];
    const [px, py] = this.pt(x, y);
    const co = cos(rot), si = sin(rot);
    const { a, b, c, d } = this;
    this.a = (a * co + c * si) * sx; this.b = (b * co + d * si) * sx;
    this.c = (c * co - a * si) * sy; this.d = (d * co - b * si) * sy;
    this.e = px; this.f = py;
    fn();
    [this.a, this.b, this.c, this.d, this.e, this.f] = s;
  }
  pt(x: number, y: number): Pt { return [this.a * x + this.c * y + this.e, this.b * x + this.d * y + this.f]; }
  private map(pts: number[]): number[] {
    const o: number[] = [];
    for (let i = 0; i < pts.length; i += 2) o.push(...this.pt(pts[i], pts[i + 1]));
    return o;
  }
  private get sc() { return (Math.hypot(this.a, this.b) + Math.hypot(this.c, this.d)) / 2; }

  /** Ellipse; `tilt` rotates it (degrees). */
  ell(x: number, y: number, rx: number, ry: number, m: number, o: ShapeOpts = {}, tilt = 0) {
    const [X, Y] = this.pt(x, y);
    const mir = this.a * this.d - this.b * this.c < 0 ? -1 : 1;
    const rot = Math.atan2(this.b, this.a) + tilt * RAD * mir;
    this.K.r.ellipse(X, Y, rx * Math.hypot(this.a, this.b), ry * Math.hypot(this.c, this.d), m, { ...o, rot });
  }
  cap(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, m: number, o: ShapeOpts = {}) {
    const [ax, ay] = this.pt(x1, y1), [bx, by] = this.pt(x2, y2), s = this.sc;
    this.K.r.capsule(ax, ay, bx, by, r1 * s, r2 * s, m, o);
  }
  poly(pts: number[], m: number, o: PolyOpts = {}) { this.K.r.poly(this.map(pts), m, o); }
  rect(x: number, y: number, w: number, h: number, m: number, o: PolyOpts = {}) { this.poly([x, y, x + w, y, x + w, y + h, x, y + h], m, o); }
  /** Smooth closed shape through the points. */
  blob(pts: number[], m: number, o: PolyOpts = {}, n = 5) { this.K.r.poly(this.map(curve(pts, n)), m, { vy: 0.7, ...o }); }
  /** Thin flat polyline with round caps. */
  ink(pts: number[], w: number, m: number, level = 1, o: ShapeOpts = {}) {
    this.K.r.tube(this.map(pts), new Array<number>(pts.length / 2).fill(w * this.sc), m, { line: -1, level, ...o });
  }
  /** Smooth thin line. */
  inkc(pts: number[], w: number, m: number, level = 1, o: ShapeOpts = {}) { this.ink(path(pts), w, m, level, o); }
  /** Smooth tapered tube through the points (tails, tongues, horns, tubes). */
  tube(pts: number[], r1: number, r2: number, m: number, o: ShapeOpts = {}, n = 5) {
    const q = path(pts, n), k = q.length / 2 - 1, sc = this.sc;
    this.K.r.tube(this.map(q), Array.from({ length: k + 1 }, (_, i) => lerp(r1, r2, i / k) * sc), m, o);
  }
  /** Four-point star sparkle. */
  star(x: number, y: number, r: number, m: number, o: PolyOpts = {}) {
    const p: number[] = [];
    for (let i = 0; i < 8; i++) { const a = i * 45, q = i % 2 ? r * 0.3 : r; p.push(x + sin(a) * q, y - cos(a) * q); }
    this.poly(p, m, { line: -1, level: 3, ...o });
  }
  /** Crescent motion trail around (x, y), angles from straight up; widest at the end. */
  swoosh(x: number, y: number, R: number, a0: number, a1: number, th: number, m: number) {
    const p: number[] = [], n = 14;
    for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push(x + sin(a) * R, y - cos(a) * R); }
    for (let i = n; i >= 0; i--) { const u = i / n, a = lerp(a0, a1, u), q = R - th * Math.sin(Math.pow(u, 1.5) * Math.PI) - 0.15; p.push(x + sin(a) * q, y - cos(a) * q); }
    this.poly(p, m, { line: -1, flat: true });
  }
  /** Gear wheel: toothed rim, spokes and hub, turned by `turn` degrees. */
  gear(x: number, y: number, r: number, teeth: number, turn: number, m: number, hole: number, o: ShapeOpts = {}) {
    const p: number[] = [], st = 360 / teeth;
    for (let i = 0; i < teeth; i++) for (const [k, q] of [[-0.3, 0.8], [-0.18, 1], [0.18, 1], [0.3, 0.8]]) {
      const a = turn + (i + k) * st; p.push(x + sin(a) * r * q, y - cos(a) * r * q);
    }
    this.poly(p, m, { vy: 1, ...o });
    this.ell(x, y, r * 0.54, r * 0.54, hole, { line: 0 });
    for (let i = 0; i < 3; i++) { const a = turn + i * 60; this.cap(x - sin(a) * r * 0.55, y + cos(a) * r * 0.55, x + sin(a) * r * 0.55, y - cos(a) * r * 0.55, r * 0.09, r * 0.09, m, { line: -1 }); }
    this.ell(x, y, r * 0.22, r * 0.22, m, { line: 0, bias: 0.1 });
  }
  /** Cut crystal standing at (x, y), leaning `rot`, painted as lit / mid / shaded facets. */
  shard(x: number, y: number, rot: number, len: number, w: number, m: number, o: PolyOpts = {}) {
    this.at(x, y, rot, () => {
      const t = -len, s = -len + w * 1.25;
      this.poly([-w * 0.8, 0, -w, s + w * 0.35, -w * 0.12, t, w, s, w * 0.75, 0], m, { ...o, flat: true, level: 2 });
      this.poly([-w * 1.3, 0.6, -w * 1.5, s, -w * 0.5, t - w * 0.6, -w * 0.12, t, -w * 0.25, s + w * 0.6, -w * 0.3, 0], m, { line: -1, clip: m, level: 3.1 });
      this.poly([w * 1.3, 0.6, w * 1.5, s - w * 0.3, w * 0.2, t - w * 0.6, -w * 0.12, t, w * 0.35, s + w * 0.6, w * 0.32, 0], m, { line: -1, clip: m, level: 1.15 });
      this.ink([-w * 0.27, -len * 0.08, -w * 0.24, s + w * 0.6, -w * 0.12, t + 0.3], Math.max(0.12, w * 0.07), m, 4);
    });
  }
  /** Billowing puff of steam or smoke. */
  puff(x: number, y: number, q: number, m: number) {
    const o = { line: -1, g: this.K.r.newGroup() };
    for (const [dx, dy, k] of [[-0.75, 0.25, 0.62], [0.75, 0.2, 0.66], [0.3, -0.55, 0.62], [-0.3, -0.4, 0.7], [0, 0.15, 0.85]]) this.ell(x + dx * q, y + dy * q, q * k, q * k * 0.92, m, o);
  }
  /** A rivet / stud: lit bead with a dark seat. */
  stud(x: number, y: number, r: number, m: number) {
    this.ell(x, y + r * 0.25, r * 1.15, r * 1.15, m, { line: -1, level: 0.6 });
    this.ell(x, y, r, r, m, { line: -1, level: 2.6 });
    this.ell(x - r * 0.25, y - r * 0.3, r * 0.4, r * 0.4, m, { line: -1, level: 4 });
  }
}
