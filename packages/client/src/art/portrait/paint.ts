// ---------------------------------------------------------------------------
// Portrait painter primitives: smooth splines with sharp corners, inked parts
// (colored line art under a fill), layered soft shading and tone ramps.
// All coordinates are in portrait units (the canvas is 100×100 units).
// ---------------------------------------------------------------------------
import { RGB, hexToRgb, mix, adjust, rgba, luminance, rgbToHsl, hslToRgb, clamp } from '../core/color';
import { makeCanvas, ctx2d } from '../core/raster';

/** [x, y, k]: k = tangent scale (1 smooth, 0 sharp corner). */
export type V = [number, number, number?];
export type Ctx2 = CanvasRenderingContext2D;

const D2R = Math.PI / 180;
export const pol = (a: number, r: number, cx = 0, cy = 0, k?: number): V => [cx + Math.cos(a * D2R) * r, cy + Math.sin(a * D2R) * r, k];
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Closed (or open) Catmull-Rom spline through points; k=0 points become corners. */
export function spline(pts: V[], closed = true, t = 1, into?: Path2D): Path2D {
  const p = into ?? new Path2D();
  const n = pts.length;
  if (n < 2) return p;
  const at = (i: number): V => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  p.moveTo(pts[0][0], pts[0][1]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const k1 = (p1[2] ?? 1) * t / 6, k2 = (p2[2] ?? 1) * t / 6;
    p.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * k1, p1[1] + (p2[1] - p0[1]) * k1,
      p2[0] - (p3[0] - p1[0]) * k2, p2[1] - (p3[1] - p1[1]) * k2,
      p2[0], p2[1]);
  }
  if (closed) p.closePath();
  return p;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D(); p.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2); return p;
}

/** Tapered lock / blade: from base (width w) along a bent curve to a sharp tip. */
export function lock(bx: number, by: number, tx: number, ty: number, w: number, bend = 0, tipK = 0): V[] {
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const mx = bx + dx * 0.5 + nx * bend * L, my = by + dy * 0.5 + ny * bend * L;
  return [
    [bx + nx * w / 2, by + ny * w / 2],
    [mx + nx * w * 0.3, my + ny * w * 0.3],
    [tx, ty, tipK],
    [mx - nx * w * 0.3, my - ny * w * 0.3],
    [bx - nx * w / 2, by - ny * w / 2],
  ];
}

// ---------------------------------------------------------------- tones
export interface Tone { base: RGB; hi: RGB; lo: RGB; deep: RGB; ink: RGB }
export function tone(c: RGB | string, contrast = 1): Tone {
  const base = typeof c === 'string' ? hexToRgb(c) : c;
  const [h, s, l] = rgbToHsl(base);
  const lo = hslToRgb(h + (h < 60 || h > 250 ? -8 : 12), clamp(s + 0.06, 0, 1), clamp(l - 0.14 * contrast, 0.04, 0.9));
  const deep = mix(hslToRgb(h + 14, clamp(s + 0.1, 0, 1), clamp(l - 0.3 * contrast, 0.03, 0.8)), [30, 14, 48], 0.25);
  let hi = hslToRgb(h - 6, clamp(s - 0.04, 0, 1), clamp(l + 0.16 * contrast, 0, 0.97));
  if (l < 0.22) hi = mix(hi, [96, 112, 150], 0.45); // dark colours: cool sheen so form still reads
  const ink = mix(hslToRgb(h + 10, clamp(s * 0.8 + 0.1, 0, 0.7), clamp(l * 0.35, 0.05, 0.22)), [22, 12, 30], 0.45);
  return { base, hi, lo, deep, ink };
}
export const css = (c: RGB, a = 1) => rgba(c, a);
export const lighten = (c: RGB, d: number) => adjust(c, d);
export { mix, hexToRgb, luminance };

// ---------------------------------------------------------------- painter
export class Painter {
  readonly x: Ctx2;
  readonly lw: number;          // base outline width (units)
  readonly px: number;          // one device pixel in units
  private scratch: HTMLCanvasElement;
  private sx: Ctx2;
  constructor(readonly canvas: HTMLCanvasElement, readonly size: number) {
    this.x = ctx2d(canvas);
    this.x.setTransform(size / 100, 0, 0, size / 100, 0, 0);
    this.px = 100 / size;
    this.lw = Math.max(0.62, this.px * 0.95);
    this.scratch = makeCanvas(canvas.width, canvas.height);
    this.sx = ctx2d(this.scratch);
  }
  /** Fresh scratch layer with the current transform. */
  layer(): Ctx2 {
    const s = this.sx;
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.globalCompositeOperation = 'source-over'; s.globalAlpha = 1;
    s.clearRect(0, 0, this.scratch.width, this.scratch.height);
    s.setTransform(this.x.getTransform());
    return s;
  }
  flush(alpha = 1) {
    const x = this.x;
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = alpha;
    x.drawImage(this.scratch, 0, 0); x.restore();
  }
  /**
   * Inked part: coloured line art under the fill (so only the silhouette is
   * outlined), heavier on the shadow side, then the fill + `shade` painted on
   * a layer clipped to the part (source-atop).
   */
  part(paths: Path2D[], fill: string | CanvasGradient | CanvasPattern, ink: RGB | null, shade?: (s: Ctx2) => void, o: { lw?: number; alpha?: number; evenodd?: boolean } = {}) {
    const x = this.x;
    if (ink) {
      const w = this.lw * (o.lw ?? 1);
      x.save();
      x.lineJoin = 'round'; x.lineCap = 'round';
      x.strokeStyle = css(ink, o.alpha ?? 1);
      x.lineWidth = w * 2;
      for (const p of paths) x.stroke(p);
      x.translate(w * 0.35, w * 0.45);
      x.lineWidth = w * 2.1;
      for (const p of paths) x.stroke(p);
      x.restore();
    }
    const s = this.layer();
    s.fillStyle = fill;
    for (const p of paths) s.fill(p, o.evenodd ? 'evenodd' : 'nonzero');
    if (shade) { s.globalCompositeOperation = 'source-atop'; shade(s); s.globalCompositeOperation = 'source-over'; }
    this.flush(o.alpha ?? 1);
  }
  /** Line with tapered look: draws a stroke with round caps. */
  line(path: Path2D, c: RGB, w: number, a = 1, ctx: Ctx2 = this.x) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = css(c, a); ctx.lineWidth = Math.max(w, this.px * 0.6); ctx.stroke(path); ctx.restore();
  }
}

/** Tapered stroke along an open polyline spline (width w0 → w1). */
export function taper(pts: V[], w0: number, w1: number, t = 1): Path2D {
  const samples: [number, number][] = [];
  const n = pts.length;
  const at = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const k1 = (p1[2] ?? 1) * t / 6, k2 = (p2[2] ?? 1) * t / 6;
    const c1 = [p1[0] + (p2[0] - p0[0]) * k1, p1[1] + (p2[1] - p0[1]) * k1];
    const c2 = [p2[0] - (p3[0] - p1[0]) * k2, p2[1] - (p3[1] - p1[1]) * k2];
    for (let j = 0; j < 6; j++) {
      const u = j / 6, v = 1 - u;
      samples.push([
        v * v * v * p1[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * p2[0],
        v * v * v * p1[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * p2[1]]);
    }
  }
  samples.push([pts[n - 1][0], pts[n - 1][1]]);
  const L: [number, number][] = [], R: [number, number][] = [];
  const m = samples.length;
  for (let i = 0; i < m; i++) {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(m - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const f = i / (m - 1);
    const w = lerp(w0, w1, f) * (f < 0.15 ? 0.4 + f * 4 : 1) / 2;
    L.push([samples[i][0] - dy / d * w, samples[i][1] + dx / d * w]);
    R.push([samples[i][0] + dy / d * w, samples[i][1] - dx / d * w]);
  }
  const p = new Path2D();
  p.moveTo(L[0][0], L[0][1]);
  for (const q of L) p.lineTo(q[0], q[1]);
  for (let i = R.length - 1; i >= 0; i--) p.lineTo(R[i][0], R[i][1]);
  p.closePath();
  return p;
}

export function linGrad(x: Ctx2, x0: number, y0: number, x1: number, y1: number, stops: [number, RGB, number?][]): CanvasGradient {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c, a] of stops) g.addColorStop(o, css(c, a ?? 1));
  return g;
}
export function radGrad(x: Ctx2, cx: number, cy: number, r0: number, r1: number, stops: [number, RGB, number?][], fx = cx, fy = cy): CanvasGradient {
  const g = x.createRadialGradient(fx, fy, r0, cx, cy, r1);
  for (const [o, c, a] of stops) g.addColorStop(o, css(c, a ?? 1));
  return g;
}
/** Soft glowing blob (cheap: radial gradient). */
export function glowDot(x: Ctx2, cx: number, cy: number, r: number, c: RGB, a = 1) {
  x.fillStyle = radGrad(x, cx, cy, 0, r, [[0, c, a], [0.35, c, a * 0.45], [1, c, 0]]);
  x.fillRect(cx - r, cy - r, r * 2, r * 2);
}
/** Four-point twinkle star. */
export function twinkle(x: Ctx2, cx: number, cy: number, r: number, c: RGB, a = 1) {
  const p = new Path2D();
  p.moveTo(cx, cy - r); p.quadraticCurveTo(cx, cy, cx + r, cy); p.quadraticCurveTo(cx, cy, cx, cy + r);
  p.quadraticCurveTo(cx, cy, cx - r, cy); p.quadraticCurveTo(cx, cy, cx, cy - r);
  x.fillStyle = css(c, a); x.fill(p);
}
