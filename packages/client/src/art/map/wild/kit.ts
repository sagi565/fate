// Small painting helpers shared by the wild biomes (autumn, coast, coral, storm).
import { RGB, mix, rgba } from '../../core/color';
import { hashStr, rng, Rng } from '../../core/rng';
import type { LCtx } from '../background';

export type X = CanvasRenderingContext2D;
export type P2 = [number, number];
export const WHITE: RGB = [255, 255, 255];
export const TAU = Math.PI * 2;

/**
 * Port Brineholm shares the coast theme with Saltwind Coast but is a harbour, not a beach: its plan
 * seed (see plan.ts) selects piers instead of sand and ships instead of cliffs.
 */
const PORT_SEED = hashStr('port_brineholm:coast');
export const isPort = (seed: number): boolean => seed === PORT_SEED;

/** Seeded item that repeats identically at every wrap offset it is visible at. */
export function item(c: LCtx, l: number, w: number, fn: (dx: number, r: Rng) => void): void {
  const s = Math.floor(c.R() * 4294967295);
  for (const dx of [-c.W, 0, c.W]) if (l + dx + w > -6 && l + dx < c.W + 6) fn(dx, rng(s));
}

export const wrapX = (px: number, W: number) => ((px % W) + W) % W;

/** Deterministic hash in [0,1) for world-anchored details. */
export function h2(a: number, b: number, s: number): number {
  let h = Math.imul(a * 374761393 + b * 668265263 + s * 2246822519, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth path through points (quadratic midpoints). */
export function smooth(x: X, pts: P2[], move = true): void {
  if (move) x.moveTo(pts[0][0], pts[0][1]); else x.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  const e = pts[pts.length - 1];
  x.lineTo(e[0], e[1]);
}

export function polyPath(x: X, pts: P2[]): void {
  x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath();
}

export function lin(x: X, x0: number, y0: number, x1: number, y1: number, ...stops: [number, RGB, number?][]): CanvasGradient {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c, a] of stops) g.addColorStop(t, rgba(c, a ?? 1));
  return g;
}

export function glow(x: X, px: number, py: number, r: number, c: RGB, a: number): void {
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, rgba(c, a)); g.addColorStop(0.4, rgba(c, a * 0.4)); g.addColorStop(1, rgba(c, 0));
  x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
}

/** A leafy mass: a dark core covered with small leaf dabs, shaded from the lower right to the lit upper left. */
export function foliage(x: X, r: Rng, cx: number, cy: number, rx: number, ry: number, cols: [RGB, RGB, RGB], n: number, s: number): void {
  const [dark, mid, lit] = cols;
  x.fillStyle = rgba(mix(dark, mid, 0.25));
  x.beginPath(); x.ellipse(cx, cy, rx * 0.93, ry * 0.93, 0, 0, TAU); x.fill();
  const dabs: [number, number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 1.02;
    const ux = Math.cos(a) * d, uy = Math.sin(a) * d;
    dabs.push([cx + ux * rx, cy + uy * ry, 0.48 - ux * 0.3 - uy * 0.52 + (r() - 0.5) * 0.34, s * (0.7 + r() * 0.7), r() * Math.PI]);
  }
  dabs.sort((p, q) => p[2] - q[2]);
  for (const [dx, dy, v, sz, rot] of dabs) {
    const k = Math.max(0, Math.min(1, v));
    x.fillStyle = rgba(k < 0.5 ? mix(dark, mid, k * 2) : mix(mid, lit, (k - 0.5) * 2));
    x.beginPath(); x.ellipse(dx, dy, sz, sz * 0.62, rot, 0, TAU); x.fill();
  }
}

/** Forked lightning with a soft halo. */
export function bolt(x: X, r: Rng, x0: number, y0: number, len: number, c: RGB, w: number, K = 3, depth = 0): void {
  const pts: P2[] = [[x0, y0]];
  let px = x0, py = y0;
  const n = Math.max(5, Math.floor(len / 8)), drift = (r() - 0.5) * 5;
  for (let i = 0; i < n; i++) { px += (r() - 0.5) * 13 + drift; py += len / n; pts.push([px, py]); }
  const draw = (lw: number, col: RGB, a: number, blur: number) => {
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    if (blur) { x.shadowColor = rgba(c, 0.9); x.shadowBlur = blur * K; }
    // the main channel fades in out of the cloud instead of starting abruptly
    if (depth === 0) { const g = x.createLinearGradient(0, y0, 0, y0 + len * 0.3); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, a)); x.strokeStyle = g; } else x.strokeStyle = rgba(col, a);
    x.lineWidth = lw;
    x.beginPath(); pts.forEach(([a1, b1], i) => (i ? x.lineTo(a1, b1) : x.moveTo(a1, b1))); x.stroke(); x.restore();
  };
  draw(w * 2.2, c, 0.35, 7); draw(w, mix(c, WHITE, 0.8), 0.95, 3);
  if (depth < 2) for (let i = depth ? 2 : Math.ceil(pts.length * 0.3); i < pts.length - 2; i++) if (r() < 0.2) bolt(x, r, pts[i][0], pts[i][1], len * (0.2 + r() * 0.2), c, w * 0.5, K, depth + 1);
}

let CAUSTIC: HTMLCanvasElement | null = null;
/** Tileable web of refracted light (white on transparent, 256×256 texels). */
export function causticTile(): HTMLCanvasElement {
  if (CAUSTIC) return CAUSTIC;
  const N = 256, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const x = cv.getContext('2d')!, img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const px = (i / N) * TAU - 250, py = (j / N) * TAU - 250;
    let ix = px, iy = py, c = 1;
    for (let n = 0; n < 5; n++) {
      const t = 11.3 * (1 - 3.5 / (n + 1));
      const nx = px + Math.cos(t - ix) + Math.sin(t + iy), ny = py + Math.sin(t - iy) + Math.cos(t + ix);
      ix = nx; iy = ny;
      c += 1 / Math.hypot(px / (Math.sin(ix + t) / 0.005), py / (Math.cos(iy + t) / 0.005));
    }
    const v = Math.pow(Math.abs(1.17 - Math.pow(c / 5, 1.4)), 8);
    const o = (j * N + i) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = Math.min(255, v * 255);
  }
  x.putImageData(img, 0, 0);
  return (CAUSTIC = cv);
}

