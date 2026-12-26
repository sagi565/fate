// ---------------------------------------------------------------------------
// Shared vector brushes for the arcane biomes (haunted, crystal, clockwork,
// astral): gradients, soft glows and mist, bare trees, crystals, gears, gothic
// buildings. Everything is anti-aliased and drawn in world units; `stamp`
// repaints an object from its own seed at the wrap offsets, so a layer built
// from stamps always tiles seamlessly.
// ---------------------------------------------------------------------------
import type { LCtx } from '../background';
import type { PCtx } from '../props';
import { RGB, hexToRgb, mix, adjust, rgba } from '../../core/color';
import { rng, Rng } from '../../core/rng';

export type X2D = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const WHITE: RGB = [255, 255, 255];
export const hx = hexToRgb;

type Stop = [number, RGB, number?];
export function lin(x: X2D, x0: number, y0: number, x1: number, y1: number, ...stops: Stop[]): CanvasGradient {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c, a] of stops) g.addColorStop(o, rgba(c, a ?? 1));
  return g;
}

/** Soft radial glow with an eased falloff (no visible disc edge). */
export function glow(x: X2D, cx: number, cy: number, r: number, c: RGB, a: number, ry = r): void {
  x.save();
  x.translate(cx, cy); x.scale(1, ry / r);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgba(c, a)); g.addColorStop(0.2, rgba(c, a * 0.72)); g.addColorStop(0.45, rgba(c, a * 0.32));
  g.addColorStop(0.7, rgba(c, a * 0.09)); g.addColorStop(1, rgba(c, 0));
  x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2);
  x.restore();
}

/** Paints `fn` at px (translated so the object sits at x = 0) and at its wrapped copies. */
export function stamp(c: LCtx, px: number, half: number, seed: number, fn: (x: X2D, R: Rng) => void): void {
  for (const dx of [-c.W, 0, c.W]) {
    const X = px + dx;
    if (X + half < -4 || X - half > c.W + 4) continue;
    c.x.save(); c.x.translate(X, 0);
    fn(c.x, rng(seed));
    c.x.restore();
  }
}
export const seedOf = (R: Rng): number => Math.floor(R() * 4294967295);

/** A drifting bank of ground mist made of wide, flat, soft puffs. */
export function mist(c: LCtx, y: number, thick: number, col: RGB, a: number, n = 14): void {
  for (let i = 0; i < n; i++) {
    const px = ((i + c.R() * 0.8) / n) * c.W, r = 60 + c.R() * 70, yy = y + (c.R() - 0.5) * thick, ry = thick * (0.35 + c.R() * 0.4);
    stamp(c, px, r, 1, (x) => glow(x, 0, yy, r, col, a, ry));
  }
}

/** Straight-edged polygon path from [x, y, x, y, ...]. */
export function path(x: X2D, pts: number[], close = true): void {
  x.beginPath();
  for (let i = 0; i < pts.length; i += 2) if (i) x.lineTo(pts[i], pts[i + 1]); else x.moveTo(pts[0], pts[1]);
  if (close) x.closePath();
}

/** Pointed gothic arch path: w×h box, springing line at `spring` of the height. */
export function gothicArch(x: X2D, l: number, t: number, w: number, h: number, spring = 0.42): void {
  const s = t + h * spring;
  x.moveTo(l, t + h); x.lineTo(l, s);
  x.quadraticCurveTo(l + w * 0.06, t + h * spring * 0.38, l + w / 2, t);
  x.quadraticCurveTo(l + w * 0.94, t + h * spring * 0.38, l + w, s);
  x.lineTo(l + w, t + h); x.closePath();
}
/** Round-headed arch path. */
export function roundArch(x: X2D, l: number, t: number, w: number, h: number): void {
  x.moveTo(l, t + h); x.lineTo(l, t + w / 2); x.arc(l + w / 2, t + w / 2, w / 2, Math.PI, 0); x.lineTo(l + w, t + h); x.closePath();
}

/** Four-point star sparkle. */
export function sparkle(x: X2D, cx: number, cy: number, r: number, c: RGB, a = 1): void {
  glow(x, cx, cy, r * 0.9, c, a * 0.5);
  x.fillStyle = rgba(mix(c, WHITE, 0.6), a);
  x.beginPath();
  for (let i = 0; i < 4; i++) {
    const t = (i * Math.PI) / 2, u = t + Math.PI / 4;
    if (i) x.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); else x.moveTo(cx + r, cy);
    x.lineTo(cx + Math.cos(u) * r * 0.13, cy + Math.sin(u) * r * 0.13);
  }
  x.closePath(); x.fill();
}

// ------------------------------------------------------------------ bare trees
/** A gnarled, leafless tree rooted at (0, by): tapered curling limbs with a moonlit edge. */
export function bareTree(x: X2D, R: Rng, by: number, h: number, w: number, col: RGB, lit: RGB, litA = 0.45): void {
  interface Limb { ax: number; ay: number; cx: number; cy: number; bx: number; by: number; w0: number; w1: number }
  const limbs: Limb[] = [];
  const grow = (px: number, py: number, ang: number, len: number, wd: number, depth: number) => {
    const bend = (R() - 0.5) * 0.9;
    const mx = px + Math.cos(ang + bend * 0.7) * len * 0.55, my = py + Math.sin(ang + bend * 0.7) * len * 0.55;
    const ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len;
    const w1 = depth === 0 ? 0.15 : wd * 0.6;
    limbs.push({ ax: px, ay: py, cx: mx, cy: my, bx: ex, by: ey, w0: wd, w1 });
    if (depth === 0) return;
    const n = depth > 3 ? 2 : R() < 0.45 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const side = n === 2 ? (i ? 1 : -1) : i - 1;
      const a = ang + side * (0.38 + R() * 0.4) + (R() - 0.5) * 0.25;
      grow(ex, ey, a + Math.sin(a + Math.PI / 2) * 0.12, len * (0.62 + R() * 0.2), w1 * (0.72 + R() * 0.2), depth - 1);
    }
    if (depth >= 2 && R() < 0.7) grow(mx, my, ang + (R() < 0.5 ? -1 : 1) * (0.8 + R() * 0.4), len * 0.5, wd * 0.34, Math.max(0, depth - 3));
  };
  grow(0, by - h * 0.02, -Math.PI / 2 + (R() - 0.5) * 0.25, h * 0.34, w, 5);
  const shape = (L: Limb, grow2 = 0) => {
    const a0 = Math.atan2(L.cy - L.ay, L.cx - L.ax) + Math.PI / 2, a1 = Math.atan2(L.by - L.cy, L.bx - L.cx) + Math.PI / 2, am = (a0 + a1) / 2;
    const h0 = L.w0 / 2 + grow2, h1 = L.w1 / 2 + grow2, hm = (h0 + h1) / 2;
    x.moveTo(L.ax + Math.cos(a0) * h0, L.ay + Math.sin(a0) * h0);
    x.quadraticCurveTo(L.cx + Math.cos(am) * hm, L.cy + Math.sin(am) * hm, L.bx + Math.cos(a1) * h1, L.by + Math.sin(a1) * h1);
    x.arc(L.bx, L.by, h1, a1, a1 + Math.PI, true);
    x.quadraticCurveTo(L.cx - Math.cos(am) * hm, L.cy - Math.sin(am) * hm, L.ax - Math.cos(a0) * h0, L.ay - Math.sin(a0) * h0);
    x.arc(L.ax, L.ay, h0, a0 + Math.PI, a0, true);
  };
  x.fillStyle = rgba(col);
  // flared roots
  x.beginPath();
  x.moveTo(-w * 1.5, by + 3); x.quadraticCurveTo(-w * 0.55, by - 1, -w * 0.48, by - h * 0.1); x.lineTo(w * 0.48, by - h * 0.1); x.quadraticCurveTo(w * 0.6, by, w * 1.7, by + 3); x.closePath(); x.fill();
  for (const L of limbs) { x.beginPath(); shape(L); x.fill(); }
  // moonlit edges on the thicker limbs
  x.lineCap = 'round';
  for (const L of limbs) {
    if (L.w0 < 0.9) continue;
    const o = L.w0 * 0.3;
    x.strokeStyle = rgba(lit, litA); x.lineWidth = Math.max(0.35, L.w0 * 0.16);
    x.beginPath(); x.moveTo(L.ax + o * 0.8, L.ay - o * 0.4); x.quadraticCurveTo(L.cx + o * 0.8, L.cy - o * 0.4, L.bx + o * 0.5, L.by - o * 0.3); x.stroke();
  }
  // bark hollows
  x.fillStyle = rgba(adjust(col, -0.06), 0.8);
  x.beginPath(); x.ellipse(-w * 0.05, by - h * 0.17, w * 0.15, w * 0.3, 0.15, 0, TAU); x.fill();
}

// ------------------------------------------------------------------ crystals
/**
 * One hexagonal crystal standing on the origin and growing along −y (rotate the
 * context to lean it): three facets, an off-centre tip, bright edges, a soft core.
 */
export function crystal(x: X2D, R: Rng, len: number, w: number, col: RGB, a = 1, lit: RGB = WHITE): void {
  const hw = w / 2, tip = w * (0.75 + R() * 0.5), ax = (R() - 0.5) * w * 0.35;
  const r1 = -hw * (0.25 + R() * 0.2), r2 = hw * (0.35 + R() * 0.25);
  const sh = -len + tip, s1 = sh + tip * 0.18, s0 = sh + (R() - 0.3) * tip * 0.3, s3 = sh + R() * tip * 0.35;
  const dark = adjust(col, -0.2, 0.05, 12), mid = col, hi = mix(col, lit, 0.55);
  const face = (pts: number[], c0: RGB, c1: RGB, a0 = a, a1 = a) => { path(x, pts); x.fillStyle = lin(x, 0, 0, 0, -len, [0, c0, a0], [1, c1, a1]); x.fill(); };
  // slight overdraw hides hairline seams between facets
  face([-hw, 0, hw, 0, hw, s3, ax, -len, -hw, s0], mix(dark, mid, 0.4), mid);
  face([-hw, 0, r1 + 0.2, 0, r1 + 0.2, s1, ax, -len, -hw, s0], mid, hi);
  face([r2, 0, hw, 0, hw, s3, ax, -len, r2, s1], dark, mix(dark, mid, 0.55));
  // inner refractions: slanted pale planes
  x.save(); path(x, [-hw, 0, hw, 0, hw, s3, ax, -len, -hw, s0]); x.clip();
  for (let i = 0; i < 3; i++) {
    const y = -len * (0.15 + R() * 0.65), t = w * (0.12 + R() * 0.25), k = w * (0.3 + R() * 0.5);
    path(x, [-hw, y, hw, y - k, hw, y - k - t, -hw, y - t]);
    x.fillStyle = rgba(lit, a * (0.07 + R() * 0.1)); x.fill();
  }
  glow(x, ax * 0.5, -len * 0.62, Math.max(w * 0.9, 1), lit, a * 0.28, len * 0.4);
  x.restore();
  // edges
  x.lineJoin = 'round'; x.lineCap = 'round';
  x.strokeStyle = rgba(lit, a * 0.75); x.lineWidth = Math.max(0.3, w * 0.035);
  x.beginPath(); x.moveTo(r1, -len * 0.06); x.lineTo(r1, s1); x.lineTo(ax, -len); x.moveTo(-hw, s0); x.lineTo(r1, s1); x.lineTo(r2, s1); x.lineTo(hw, s3); x.stroke();
  x.strokeStyle = rgba(lit, a * 0.35); x.lineWidth *= 0.7;
  x.beginPath(); x.moveTo(r2, -len * 0.05); x.lineTo(r2, s1); x.lineTo(ax, -len); x.stroke();
}

/** A fan of crystals growing out of one root at the origin. */
export function crystalCluster(x: X2D, R: Rng, h: number, cols: RGB[], n: number, a = 1, spread = 0.62, fat = 1): void {
  const list = Array.from({ length: n }, (_, i) => {
    const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    return { ang: k * spread + (R() - 0.5) * 0.16, len: h * (1 - Math.abs(k) * 0.55) * (0.78 + R() * 0.22), k, s: seedOf(R), c: cols[Math.floor(R() * cols.length)] };
  }).sort((p, q) => q.len - p.len);
  for (const it of list) {
    x.save(); x.translate(it.k * h * 0.12 * fat, 0); x.rotate(it.ang);
    crystal(x, rng(it.s), it.len, Math.max(2, it.len * (0.17 + (it.s % 97) / 97 * 0.09) * fat), it.c, a);
    x.restore();
  }
}

// ------------------------------------------------------------------ machinery
export function gearPath(x: X2D, cx: number, cy: number, r: number, teeth: number, rot = 0, depth = 0.14): void {
  const ro = r, ri = r * (1 - depth), st = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = rot + i * st;
    const p = (rr: number, k: number) => [cx + Math.cos(a + st * k) * rr, cy + Math.sin(a + st * k) * rr] as const;
    const [x0, y0] = p(ri, 0), [x1, y1] = p(ro, 0.14), [x2, y2] = p(ro, 0.42), [x3, y3] = p(ri, 0.56);
    if (i) x.lineTo(x0, y0); else x.moveTo(x0, y0);
    x.lineTo(x1, y1); x.lineTo(x2, y2); x.lineTo(x3, y3);
    x.arc(cx, cy, ri, a + st * 0.56, a + st, false);
  }
  x.closePath();
}

/** A cast gear: toothed rim, spokes with cut-outs, bevelled hub, lit from the upper left. */
export function gear(x: X2D, cx: number, cy: number, r: number, teeth: number, rot: number, col: RGB, lit: RGB, spokes = 5, a = 1): void {
  const dark = adjust(col, -0.13, 0.03, 8);
  const body = (ox: number, oy: number) => {
    x.beginPath(); gearPath(x, cx + ox, cy + oy, r, teeth, rot);
    const rin = r * 0.7, rhub = r * 0.3;
    for (let i = 0; i < spokes; i++) {
      const a0 = rot + (i / spokes) * TAU + 0.16, a1 = rot + ((i + 1) / spokes) * TAU - 0.16;
      x.moveTo(cx + ox + Math.cos(a0) * rin, cy + oy + Math.sin(a0) * rin);
      x.arc(cx + ox, cy + oy, rin, a0, a1); x.arc(cx + ox, cy + oy, rhub, a1 - 0.1, a0 + 0.1, true); x.closePath();
    }
  };
  x.save(); x.globalAlpha *= a;
  const e = Math.max(0.6, r * 0.045);
  body(e, e); x.fillStyle = rgba(dark); x.fill('evenodd');
  body(0, 0);
  x.fillStyle = lin(x, cx - r, cy - r, cx + r * 0.8, cy + r, [0, mix(col, lit, 0.42)], [0.45, col], [1, adjust(col, -0.07, 0, 4)]);
  x.fill('evenodd');
  x.strokeStyle = rgba(lit, 0.35); x.lineWidth = Math.max(0.35, r * 0.018); x.stroke();
  // machined ring + hub
  x.strokeStyle = rgba(dark, 0.7); x.lineWidth = Math.max(0.4, r * 0.025);
  x.beginPath(); x.arc(cx, cy, r * 0.78, 0, TAU); x.stroke();
  x.fillStyle = lin(x, cx - r * 0.2, cy - r * 0.2, cx + r * 0.2, cy + r * 0.2, [0, mix(col, lit, 0.6)], [1, dark]);
  x.beginPath(); x.arc(cx, cy, r * 0.19, 0, TAU); x.fill();
  x.fillStyle = rgba(dark); x.beginPath(); x.arc(cx, cy, r * 0.085, 0, TAU); x.fill();
  if (r > 12) for (let i = 0; i < spokes; i++) {
    const t = rot + ((i + 0.0) / spokes) * TAU;
    x.fillStyle = rgba(mix(col, lit, 0.55)); x.beginPath(); x.arc(cx + Math.cos(t) * r * 0.785, cy + Math.sin(t) * r * 0.785, r * 0.028, 0, TAU); x.fill();
  }
  x.restore();
}

/** Cylindrical shading across [x0, x1]. */
export function tube(x: X2D, x0: number, x1: number, col: RGB, lit: RGB, k = 0.45): CanvasGradient {
  return lin(x, x0, 0, x1, 0, [0, adjust(col, -0.08)], [0.22, mix(col, lit, k)], [0.45, col], [1, adjust(col, -0.13, 0.02, 6)]);
}
export function tubeV(x: X2D, y0: number, y1: number, col: RGB, lit: RGB, k = 0.45): CanvasGradient {
  return lin(x, 0, y0, 0, y1, [0, mix(col, lit, k * 0.6)], [0.25, mix(col, lit, k)], [0.5, col], [1, adjust(col, -0.13, 0.02, 6)]);
}

// ------------------------------------------------------------------ prop helpers
export function light(P: PCtx, x: number, y: number, r: number, color: string, flicker = 0.15): void { P.lights.push({ x: x - P.cx, y: y - P.by, r, color, flicker }); }
/** Vector paint applied on top of the resolved raster prop (world units). */
export function over(P: PCtx, fn: (x: X2D) => void): void { P.after.push(fn); }
/** Vector paint placed behind the raster prop. */
export function behind(P: PCtx, fn: (x: X2D) => void): void { P.before.push(fn); }
/** Irregular rock outline between two feet: [x, y, ...] for Raster.poly. */
export function lump(R: Rng, l: number, r: number, by: number, h: number, n = 7): number[] {
  const p = [l, by];
  for (let i = 1; i < n; i++) { const k = i / n; p.push(l + (r - l) * k + (R() - 0.5) * 2, by - h * Math.pow(Math.sin(k * Math.PI), 0.7) * (0.8 + R() * 0.25)); }
  p.push(r, by);
  return p;
}
export { rng, mix, adjust, rgba };
export type { RGB, Rng, LCtx, PCtx };
