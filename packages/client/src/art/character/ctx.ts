// Shared drawing context + small geometric helpers for the paper-doll modules
// (draw.ts orchestrates; hair.ts, face.ts, headwear.ts, outfit.ts paint parts).
import type { Appearance } from '@fate/shared';
import { Raster, ShapeOpts, LX, LY, LZ } from '../core/raster';
import type { Kit } from './kit';
import type { Pose } from './pose';
import type { FullStyle } from './style';
import { rng } from '../core/rng';
import { mix } from '../core/color';

export interface Skel {
  hipY: number; neckY: number; shY: number;
  /** head centre (body-local); everything on the head is drawn in head-local units scaled by `hk` about this point (see withHead) */
  hx: number; hy: number;
  /** head scale (kit.body.headScale) */
  hk: number;
  sF: [number, number]; eF: [number, number]; hF: [number, number];
  sB: [number, number]; eB: [number, number]; hB: [number, number];
  hipF: [number, number]; kF: [number, number]; fF: [number, number];
  hipB: [number, number]; kB: [number, number]; fB: [number, number];
  /** the front arm is raised overhead: it (and its hand) is drawn behind the head */
  armFBehind: boolean;
}

export interface DrawOpts { rank: string; flags: string[]; seed: number; rankPower?: number }

export interface Ctx {
  r: Raster; kit: Kit; app: Appearance; pose: Pose; S: Skel; G: Record<string, number>; o: DrawOpts; back: boolean;
  rand: ReturnType<typeof rng>;
  st: FullStyle;
  /** hair style index 0..23 */
  hs: number;
  /** headwear hides the crown of the hair (tall hair is pressed flat) */
  capped: boolean;
}

export type Side = 'F' | 'B';

/**
 * Runs `fn` with the raster transform scaled by S.hk about the head centre, so
 * head parts (face, hair, headwear, mask) are authored in head-local units and
 * the chibi head can be bigger than the body without retuning every offset.
 */
export function withHead(c: Ctx, fn: () => void) {
  const { r, S } = c;
  const T0 = r.T, k = S.hk;
  r.T = { ...T0, ox: T0.ox + T0.sx * (1 - k) * (S.hx - T0.shear * S.hy), oy: T0.oy + T0.sy * (1 - k) * S.hy, sx: T0.sx * k, sy: T0.sy * k };
  try { fn(); } finally { r.T = T0; }
}
export type V2 = [number, number];

export const rad = (d: number) => (d * Math.PI) / 180;

export function along(h: V2, ang: number, a: number, b: number): V2 {
  // a along the weapon (0 up), b across (perpendicular, + = clockwise side)
  const ux = Math.sin(rad(ang)), uy = -Math.cos(rad(ang));
  const vx = Math.cos(rad(ang)), vy = Math.sin(rad(ang));
  return [h[0] + ux * a + vx * b, h[1] + uy * a + vy * b];
}
export function rpoly(h: V2, ang: number, pts: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(...along(h, ang, pts[i], pts[i + 1]));
  return out;
}

/** Capsule chain along an elliptical arc (angles in degrees, 0 = +x, 90 = down). */
export function arc(r: Raster, cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w0: number, w1: number, m: number, level: number, g?: number, extra: ShapeOpts = {}) {
  const n = Math.max(3, Math.round(Math.abs(a1 - a0) / 18));
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const p0 = rad(a0 + (a1 - a0) * t0), p1 = rad(a0 + (a1 - a0) * t1);
    const wa = w0 + (w1 - w0) * t0, wb = w0 + (w1 - w0) * t1;
    r.capsule(cx + Math.cos(p0) * rx, cy + Math.sin(p0) * ry, cx + Math.cos(p1) * rx, cy + Math.sin(p1) * ry, wa, wb, m, { level, line: -1, g, ...extra });
  }
}

/** Points of a tapered quadratic lock (root half-width w -> pointed tip). */
export function lockPts(x0: number, y0: number, x1: number, y1: number, w: number, bend: number, tipW = 0, N = 9): number[] {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const cx = (x0 + x1) / 2 + nx * bend, cy = (y0 + y1) / 2 + ny * bend;
  const left: number[] = [], right: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const hw = tipW + (w - tipW) * Math.pow(u, 0.85) * (t < 0.15 ? 0.85 + t : 1);
    left.push(px - (ty / tl) * hw, py + (tx / tl) * hw);
    right.push(px + (ty / tl) * hw, py - (tx / tl) * hw);
  }
  const back: number[] = [];
  for (let i = right.length - 2; i >= 0; i -= 2) back.push(right[i], right[i + 1]);
  return [...left, ...back];
}

/** A tapered, gently curved lock of hair (root -> pointed tip). */
export function hairLock(r: Raster, x0: number, y0: number, x1: number, y1: number, w: number, bend: number, m: number, g: number, keep?: (lx: number, ly: number) => boolean, o: ShapeOpts = {}) {
  r.poly(lockPts(x0, y0, x1, y1, w, bend), m, { g, line: 0, keep, ...o });
}

/** A flat-ended cloth strip along a quadratic curve (scarf tails, ribbons, sashes). */
export function ribbon(r: Raster, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number, m: number, g: number, bias = 0, o: ShapeOpts = {}) {
  const N = 10;
  const L: number[] = [], Rt: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const hw = w0 + (w1 - w0) * t;
    L.push(px - (ty / tl) * hw, py + (tx / tl) * hw);
    Rt.push(px + (ty / tl) * hw, py - (tx / tl) * hw);
  }
  const back: number[] = [];
  for (let i = Rt.length - 2; i >= 0; i -= 2) back.push(Rt[i], Rt[i + 1]);
  r.poly([...L, ...back], m, { g, bias, ...o });
}

const sat = (v: number, m: number) => m * Math.tanh(v / m);

/**
 * Centre line of something hanging from (x0, y0) in the wind: constant length, so it swings and
 * curls up instead of stretching or sliding. `ang` is the rest angle in radians (0 = straight
 * down, + = toward the back) and `curl` turns it further along the way; the free end answers sway / lift much more than the root.
 */
export function flow(x0: number, y0: number, len: number, ang: number, sway: number, lift: number, o: { give?: number; wave?: number; curl?: number; N?: number } = {}): V2[] {
  const N = o.N ?? 8, give = o.give ?? 1;
  const bend = sat(sway * 0.13 * give, 0.85) + sat(lift * 0.12 * give, 0.7);
  const ripple = (o.wave ?? 0.1) * (1 + 0.9 * Math.tanh(Math.abs(sway) * 0.4));
  const out: V2[] = [[x0, y0]];
  let x = x0, y = y0;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const a = ang + (o.curl ?? 0) * t + bend * (0.2 + 1.55 * t) - ripple * Math.sin(t * 6 - sway * 0.45 - lift * 0.3);
    x -= Math.sin(a) * (len / N); y += Math.cos(a) * (len / N);
    out.push([x, y]);
  }
  return out;
}

/** Left / right edges of a strip of varying half-width around a centre line. */
export function edges(path: V2[], hw: (t: number) => number): { L: V2[]; R: V2[] } {
  const L: V2[] = [], R: V2[] = [], n = path.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = hw(i / n);
    L.push([path[i][0] - (dy / l) * w, path[i][1] + (dx / l) * w]);
    R.push([path[i][0] + (dy / l) * w, path[i][1] - (dx / l) * w]);
  }
  return { L, R };
}

/** Lighting of a surface stretched between two edge curves: rounded across, with folds that open toward the hem. */
export function drape(L: V2[], R: V2[], o: { folds?: number; amp?: number; phase?: number; round?: number; root?: number } = {}): (x: number, y: number) => number {
  const n = L.length - 1, folds = (o.folds ?? 0) * Math.PI * 2, amp = o.amp ?? 0.7, ph = o.phase ?? 0, round = o.round ?? 0.9, root = o.root ?? 0;
  const side = (i: number, x: number, y: number) => (R[i][0] - L[i][0]) * (y - L[i][1]) - (R[i][1] - L[i][1]) * (x - L[i][0]);
  let at = 0;
  return (x, y) => {
    // neighbouring texels share a segment: walk from the last hit
    let d0 = side(at, x, y);
    while (at > 0 && d0 < 0) d0 = side(--at, x, y);
    let d1 = side(at + 1, x, y);
    while (at < n - 1 && d1 > 0) { at++; d0 = d1; d1 = side(at + 1, x, y); }
    const k = Math.max(0, Math.min(1, d0 / (d0 - d1 || 1e-6)));
    const A = L[at], B = L[at + 1], C = R[at], D = R[at + 1];
    const lx = A[0] + (B[0] - A[0]) * k, ly = A[1] + (B[1] - A[1]) * k;
    const ex = C[0] + (D[0] - C[0]) * k - lx, ey = C[1] + (D[1] - C[1]) * k - ly;
    const w2 = ex * ex + ey * ey || 1e-6;
    const u = Math.max(0, Math.min(1, ((x - lx) * ex + (y - ly) * ey) / w2)), v = (at + k) / n;
    let tilt = (u * 2 - 1) * round;
    if (folds) tilt += Math.sin(u * folds + ph + v * 0.9) * amp * (0.25 + 0.75 * v);
    const w = Math.sqrt(w2);
    return 0.5 + 0.5 * ((tilt * (ex * LX + ey * LY)) / w + LZ) / Math.sqrt(1 + tilt * tilt) - root * (1 - v) * (1 - v);
  };
}

/** Cloth panel between two edge curves; `hem` replaces the straight closing edge (points from L's end to R's end). */
export function panel(r: Raster, L: V2[], R: V2[], m: number, o: ShapeOpts & { folds?: number; amp?: number; phase?: number; round?: number; root?: number; hem?: number[] } = {}) {
  const pts: number[] = [];
  for (const p of L) pts.push(p[0], p[1]);
  if (o.hem) pts.push(...o.hem);
  for (let i = R.length - 1; i >= 0; i--) pts.push(R[i][0], R[i][1]);
  r.poly(pts, m, { ...o, sh: drape(L, R, o) });
}

/** A cloth strip in the wind (scarf tails, ribbons, sashes) with an angled cut at the free end. */
export function streamer(r: Raster, path: V2[], w0: number, w1: number, m: number, o: ShapeOpts & { cut?: number } = {}) {
  const { L, R } = edges(path, (t) => w0 + (w1 - w0) * t);
  const n = path.length - 1, a = path[n - 1], b = path[n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, cut = o.cut ?? 0.9;
  L[n] = [L[n][0] + ((b[0] - a[0]) / l) * cut, L[n][1] + ((b[1] - a[1]) / l) * cut];
  panel(r, L, R, m, { folds: 1, amp: 0.55, round: 0.5, ...o });
}

/** A soft crease: a dark valley with a lit ridge beside it. */
export function crease(r: Raster, x0: number, y0: number, x1: number, y1: number, m: number, k = 1) {
  const rp = r.mats[m]!.ramp;
  r.stroke(x0, y0, x1, y1, 0.36, 0.1, mix(rp[0], rp[1], 0.55), 0.6 * k, { clip: m, soft: 0.8 });
  r.stroke(x0 - 0.42, y0 + 0.1, x1 - 0.36, y1, 0.24, 0.08, rp[3], 0.4 * k, { clip: m, soft: 0.8 });
}

/** Regular star / burst polygon. */
export function starPts(x: number, y: number, R: number, r2: number, n: number, a0 = -90): number[] {
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rad(a0 + (i * 180) / n), rr = i % 2 === 0 ? R : r2;
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  return pts;
}
