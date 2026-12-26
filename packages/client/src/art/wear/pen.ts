// ---------------------------------------------------------------------------
// Design v3 wearables are drawn ONCE, against this small pen, and painted by
// both renderers (sprite raster and bust portrait), so they can never disagree.
// No DOM, no Phaser: this folder also runs in the paint workers.
// ---------------------------------------------------------------------------

/** A palette token or an open '#rrggbb' colour. */
export type Col = string;
export interface Ink {
  /** paint only over the last shapes of this colour (stripes, bands, highlights) */
  on?: Col;
  /** no contour against the shape below */
  flat?: boolean;
  /** surface: metal glints, everything else is soft */
  metal?: boolean;
  /** lit from inside */
  glow?: boolean;
  bias?: number;
}
export interface Pen {
  poly(pts: number[], c: Col, o?: Ink): void;
  ell(x: number, y: number, rx: number, ry: number, c: Col, o?: Ink & { rot?: number }): void;
  cap(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, c: Col, o?: Ink): void;
  /** ellipse with an elliptic window (open-faced helmets, hoods) */
  ring(x: number, y: number, rx: number, ry: number, hole: [number, number, number, number], c: Col, o?: Ink): void;
  /** translucent sheen (glass, gloss) */
  glass(x: number, y: number, rx: number, ry: number, c: Col, a: number): void;
  /** sway / lift of loose parts */
  sw: number; lf: number;
  /** seen from behind */
  back: boolean;
  /** 0 (E) .. 5 (S) */
  tier: number;
  seed: number;
}

const TAU = Math.PI * 2;
/** Closed smooth curve through points, sampled to a polygon. */
export function smooth(pts: number[], n = 5): number[] {
  const m = pts.length / 2, out: number[] = [];
  const X = (i: number) => pts[((i + m) % m) * 2], Y = (i: number) => pts[((i + m) % m) * 2 + 1];
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) {
    const t = k / n, t2 = t * t, t3 = t2 * t;
    const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
    out.push(f(X(i - 1), X(i), X(i + 1), X(i + 2)), f(Y(i - 1), Y(i), Y(i + 1), Y(i + 2)));
  }
  return out;
}
/** Half dome sitting on y0. */
export function dome(cx: number, y0: number, rx: number, h: number, pow = 1): number[] {
  const out: number[] = [];
  for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI, s = Math.sin(a); out.push(cx + Math.cos(a) * rx, y0 - Math.pow(Math.abs(s), pow) * h); }
  return out;
}
export function star(cx: number, cy: number, R: number, r: number, n = 5, a0 = -90): number[] {
  const out: number[] = [];
  for (let i = 0; i < n * 2; i++) { const a = (a0 * Math.PI) / 180 + (i / (n * 2)) * TAU, q = i % 2 ? r : R; out.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
  return out;
}
export function box(x: number, y: number, w: number, h: number): number[] { return [x, y, x + w, y, x + w, y + h, x, y + h]; }
/** Chain of capsules along points. */
export function line(p: Pen, pts: number[], w0: number, w1: number, c: Col, o?: Ink) {
  const n = pts.length / 2 - 1;
  for (let i = 0; i < n; i++) p.cap(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], w0 + (w1 - w0) * (i / n), w0 + (w1 - w0) * ((i + 1) / n), c, i ? { ...o, flat: true } : o);
}
/** Pointed leaf from (x0,y0) to (x1,y1), half-width w. */
export function leaf(x0: number, y0: number, x1: number, y1: number, w: number): number[] {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w, ny = (dx / L) * w, out: number[] = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, s = Math.sin(t * Math.PI) ** 0.8; out.push(x0 + dx * t + nx * s, y0 + dy * t + ny * s); }
  for (let i = 7; i > 0; i--) { const t = i / 8, s = Math.sin(t * Math.PI) ** 0.8; out.push(x0 + dx * t - nx * s, y0 + dy * t - ny * s); }
  return out;
}
export const heart = (x: number, y: number, s: number): number[] => smooth([x, y + s, x - s, y - s * 0.1, x - s * 0.55, y - s * 0.8, x, y - s * 0.35, x + s * 0.55, y - s * 0.8, x + s, y - s * 0.1], 3);
