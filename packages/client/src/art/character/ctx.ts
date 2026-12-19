// Shared drawing context + small geometric helpers for the paper-doll modules
// (draw.ts orchestrates; hair.ts, face.ts, headwear.ts, outfit.ts paint parts).
import type { Appearance } from '@fate/shared';
import { Raster, ShapeOpts } from '../core/raster';
import type { Kit } from './kit';
import type { Pose } from './pose';
import type { FullStyle } from './style';
import { rng } from '../core/rng';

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

/** Regular star / burst polygon. */
export function starPts(x: number, y: number, R: number, r2: number, n: number, a0 = -90): number[] {
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rad(a0 + (i * 180) / n), rr = i % 2 === 0 ? R : r2;
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  return pts;
}
