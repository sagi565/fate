// ---------------------------------------------------------------------------
// Creature rigs of the wild coast & sky: fox, crab, bird, jelly, serpent, treant.
// Same kit as mobs.ts (local units, feet at y = 0, facing +x), but modelled with
// smooth splines: `blob` (soft pillow volumes), `tubeS` (seamless tapered limbs)
// and `plume` (feathers, leaves, fur tufts). Rigs branch on K.id, so creatures
// that share a skeleton are still individuals; unknown ids get the plain rig.
// ---------------------------------------------------------------------------
import type { Palette } from '@fate/shared';
import { arc, blush, eye, eyePair, fang, FLAT, moodOf, mouth, stroke, type MobKit, type MP, type ShapeFn } from './mobs';
import type { ShapeOpts } from './core/raster';

export type WildShape = 'fox' | 'crab' | 'bird' | 'jelly' | 'serpent' | 'treant';

/** Resting body [width, height]. */
export const WILD_SIZE: Record<WildShape, [number, number]> = {
  fox: [50, 38], crab: [54, 38], bird: [50, 44], jelly: [36, 50], serpent: [56, 46], treant: [52, 66],
};

/** Animation margin [each side, above]. */
export const WILD_PAD: Record<WildShape, [number, number]> = {
  fox: [8, 6], crab: [12, 14], bird: [10, 19], jelly: [6, 6], serpent: [8, 19], treant: [12, 8],
};

/** Bosses whose crown, mast or wings rise above their rig's resting height (HP bar clearance). */
export const WILD_TALL: Record<string, number> = { barnacle_king: 46, nerissa: 61, skarn: 58 };

export const WILD_PAL: Record<WildShape, Partial<Palette>> = {
  fox: { primary: '#e8743a', secondary: '#fff0dc', accent: '#5a2a1e', glow: '#ffc060' },
  crab: { primary: '#e0583a', secondary: '#f8d8b0', accent: '#7a2a20', glow: '#ffb060' },
  bird: { primary: '#4a4458', secondary: '#e0a040', accent: '#2a2434', glow: '#ffd060' },
  jelly: { primary: '#78c8f0', secondary: '#c8a0f0', accent: '#ffffff', glow: '#a0f0ff' },
  serpent: { primary: '#2a9a90', secondary: '#e8e0a8', accent: '#f0a040', glow: '#80ffe0' },
  treant: { primary: '#7a5238', secondary: '#d87a2a', accent: '#f0b840', glow: '#ffd070' },
};

// ------------------------------------------------------------------ modelling kit
const TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;
type Opt = ShapeOpts & { puff?: number; flat?: boolean };

/** Catmull-Rom through flat points [x,y,...]. */
function spline(p: number[], closed = false, n = 6): number[] {
  const c = p.length >> 1, out: number[] = [];
  const at = (i: number) => (closed ? ((i % c) + c) % c : Math.max(0, Math.min(c - 1, i))) * 2;
  for (let i = 0; i < (closed ? c : c - 1); i++) {
    const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      for (const o of [0, 1]) out.push(0.5 * (2 * p[b + o] + (p[d + o] - p[a + o]) * t + (2 * p[a + o] - 5 * p[b + o] + 4 * p[d + o] - p[e + o]) * t2 + (3 * p[b + o] - p[a + o] - 3 * p[d + o] + p[e + o]) * t3));
    }
  }
  if (!closed) out.push(p[p.length - 2], p[p.length - 1]);
  return out;
}

function splineR(r: number[], n = 6): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < r.length; i++) for (let k = 0; k < n; k++) { const t = k / n, u = t * t * (3 - 2 * t); out.push(r[i] + (r[i + 1] - r[i]) * u); }
  out.push(r[r.length - 1]);
  return out;
}

/** Points moved to (x, y), rotated by `a` radians and scaled. */
function place(p: number[], x: number, y: number, a = 0, sx = 1, sy = sx): number[] {
  const c = cos(a), s = sin(a), out: number[] = [];
  for (let i = 0; i < p.length; i += 2) { const u = p[i] * sx, v = p[i + 1] * sy; out.push(x + u * c - v * s, y + u * s + v * c); }
  return out;
}

/** Soft organic volume through the given outline points. */
function blob(K: MobKit, p: number[], mat: number, o: Opt = {}) { K.r.poly(p.length > 60 ? p : spline(p, true, 5), mat, { puff: 3, ...o }); }

/** Seamless tapered tube through control points. */
function tubeS(K: MobKit, p: number[], radii: number[], mat: number, o: ShapeOpts = {}) { K.r.tube(spline(p), splineR(radii), mat, o); }

/** Tapered flat-colored brush stroke. */
function brush(K: MobKit, p: number[], w: number, mat: number, level: number, o: ShapeOpts = {}) {
  const s = spline(p), n = s.length >> 1;
  K.r.tube(s, Array.from({ length: n }, (_, i) => w * (0.25 + 0.75 * sin((i / (n - 1)) * Math.PI))), mat, { line: -1, level, ...o });
}

/** A feather / leaf / tuft from (x, y) along angle `a` (radians, 0 = +x, up is negative). */
function plume(K: MobKit, x: number, y: number, a: number, len: number, w: number, mat: number, o: Opt & { bend?: number; round?: boolean } = {}) {
  const b = o.bend ?? 0, h = w / 2;
  const p = o.round
    ? [0, -h * 0.5, 0.4, -h + b * 0.4, 0.8, -h * 0.85 + b * 0.8, 1, b, 0.8, h * 0.85 + b * 0.8, 0.4, h + b * 0.4, 0, h * 0.5]
    : [0, -h * 0.4, 0.3, -h + b * 0.25, 0.72, -h * 0.62 + b * 0.7, 1, b, 0.72, h * 0.62 + b * 0.7, 0.3, h + b * 0.25, 0, h * 0.4];
  for (let i = 0; i < p.length; i += 2) p[i] *= len;
  K.r.poly(spline(place(p, x, y, a), true, 4), mat, { puff: Math.max(0.5, w * 0.4), ...o });
}

/** Scalloped cluster outline (foliage, clouds, coral heads). */
function lobes(cx: number, cy: number, rx: number, ry: number, n: number, depth = 0.16, rot = 0): number[] {
  const out: number[] = [], N = n * 7;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, k = 1 - depth + depth * Math.pow(Math.abs(sin((a * n) / 2 + rot)), 0.7);
    out.push(cx + cos(a) * rx * k, cy + sin(a) * ry * k);
  }
  return out;
}

/** Jagged lightning polyline between two points; `k` picks the shape. */
function bolt(K: MobKit, x0: number, y0: number, x1: number, y1: number, w: number, k: number, seg = 4, o: ShapeOpts = {}) {
  const p = [x0, y0], dx = x1 - x0, dy = y1 - y0;
  for (let i = 1; i < seg; i++) { const u = i / seg, j = (((i + k) & 1) ? 1 : -1) * (0.13 + 0.05 * sin(k * 2.3 + i)); p.push(x0 + dx * u - dy * j, y0 + dy * u + dx * j); }
  p.push(x1, y1);
  const r = p.filter((_, i) => i % 2 === 0).map((_, i) => w * (1 - (0.75 * i) / seg));
  K.r.tube(p, r, K.m.glow, { line: -1, ...o });
  K.r.tube(p, r.map((v) => v * 0.45), K.m.core, { line: -1, ...o });
}

/** Four-point sparkle. */
function twinkle(K: MobKit, x: number, y: number, s: number, mat: number) {
  K.r.poly([x, y - s, x + s * 0.22, y - s * 0.22, x + s, y, x + s * 0.22, y + s * 0.22, x, y + s, x - s * 0.22, y + s * 0.22, x - s, y, x - s * 0.22, y - s * 0.22], mat, { line: -1, flat: true });
}

const phase = (P: MP) => P.t * TAU;
const calmHit = (P: MP) => P.anim === 'hit' || P.dead > 0;
/** Attack beats: 0 ready, 1 wind-up, 2 strike, 3 follow-through, 4 recover. */
const beat = <T>(P: MP, v: [T, T, T, T, T], rest: T): T => (P.anim === 'attack' ? v[P.frame] : rest);

/** One profile eye that reacts to pain and death. */
function sideEye(K: MobKit, P: MP, x: number, y: number, rx: number, ry: number, o: Parameters<typeof eye>[5] & { fierce?: boolean } = {}) {
  const mood = moodOf(K, P, o.fierce);
  const w = Math.max(0.3, rx * 0.24);
  if (mood === 'hurt') stroke(K, [x - rx, y - ry * 0.7, x + rx * 0.8, y, x - rx, y + ry * 0.7], w, K.m.ink);
  else if (mood === 'dead') { stroke(K, [x - rx * 0.8, y - ry * 0.7, x + rx * 0.8, y + ry * 0.7], w, K.m.ink); stroke(K, [x - rx * 0.8, y + ry * 0.7, x + rx * 0.8, y - ry * 0.7], w, K.m.ink); }
  else eye(K, x, y, rx, ry, { ...o, lid: mood === 'angry' ? 0.42 : o.lid });
}

// ------------------------------------------------------------------ fox
function fox(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), walk = P.anim === 'walk';
  const crouch = beat(P, [0.3, 1, 0, 0, 0.4], 0), leap = beat(P, [0, 0, 6.5, 3, 0], 0), a = P.atk;
  const by = -11.5 + crouch * 2.6 - leap + P.bob * 0.45 + P.dead * 6;
  const pitch = leap ? -0.12 : 0;

  // the ember brush: one great curling plume, cream and burning at the tip
  const sw = walk ? sin(ph) * 1.6 : sin(ph) * 1.1, back = a * 7, up = crouch * 3;
  const tail = [-7, by - 1, -13, by + 0.5 + sw * 0.3, -19.5 - back * 0.5, by - 3 + sw + a * 2, -22.5 - back * 0.4, by - 11.5 + sw - up + a * 6, -18.5 - back, by - 19.5 + sw * 1.6 - up + a * 10, -12.5 - back * 1.5, by - 23 + sw * 2 - up + a * 12];
  const tr = [2.2, 4.2, 6.2, 6.4, 4.1, 0.4];
  const gt = r.newGroup();
  for (const [u, s] of [[3, 1], [4, -1]] as const) plume(K, tail[u * 2], tail[u * 2 + 1], -1.9 + s * 0.75 + a * 0.6, 7.6, 4.2, u === 4 ? m.sec : m.prim, { g: gt });
  tubeS(K, tail, tr, m.prim, { g: gt });
  brush(K, [tail[2] - 1, tail[3] - 1.6, tail[4], tail[5] - 1.5, tail[6] + 2.4, tail[7] + 1], 0.8, m.prim, 3.3, { clip: m.prim });
  brush(K, [tail[2], tail[3] + 2, tail[4] - 1, tail[5] + 3, tail[6] - 3, tail[7] + 2], 0.7, m.prim, 1, { clip: m.prim });
  // cream tip with a jagged dip-dye edge
  const tip = tail.slice(6), ta = Math.atan2(tip[5] - tip[1], tip[4] - tip[0]);
  tubeS(K, [tip[0] * 0.45 + tip[2] * 0.55, tip[1] * 0.45 + tip[3] * 0.55, tip[2], tip[3], tip[4], tip[5]], [5.6, 4.15, 0.4], m.sec, { line: -1, g: gt });
  for (let i = 0; i < 4; i++) { const o = -4 + i * 2.7; plume(K, tip[0] * 0.4 + tip[2] * 0.6 - sin(ta) * o, tip[1] * 0.4 + tip[3] * 0.6 + cos(ta) * o, ta + Math.PI, 8.6 - (i % 2) * 2, 3.2, m.sec, { line: -1, clip: m.prim }); }
  // flame licking off the tip
  const fl = sin(ph * 2) * 0.8, fire = r.m('#ff8420', { emissive: true, outline: false, rim: false });
  plume(K, tip[2] + 1, tip[3] - 0.6, -1.35 + a * 0.7, 10 + fl, 5, fire, { line: -1, level: 2, bend: 1.2 });
  plume(K, tip[4] - 0.6, tip[5] + 1.2, -0.75, 7.6 - fl, 3.8, fire, { line: -1, level: 2, bend: -0.8 });
  plume(K, tip[2] + 1.6, tip[3] - 1.6, -1.2, 5.4, 2.4, m.glow, { line: -1 });
  for (let i = 0; i < 3; i++) { const u = (P.t + i / 3) % 1; r.ellipse(tip[4] - 1 + sin(i * 2 + u * 5) * 2.6 - a * 4, tip[5] - 1 - u * 6, 0.65 * (1 - u * 0.6), 0.75 * (1 - u * 0.6), fire, { line: -1 }); }

  const leg = (x: number, front: boolean, far: boolean, p0: number) => {
    const s = walk ? sin(ph + p0) : 0, lift = walk ? Math.max(0, cos(ph + p0)) * 2.4 : 0;
    const reach = leap ? (front ? 6.5 : -5.5) * (leap / 6.5) : crouch * (front ? 2 : -1);
    const fx = x + s * 3.6 + reach + 0.4, fy = -1.5 - lift - (leap ? (front ? leap + 1.8 : leap * 0.55) : 0), g = r.newGroup();
    const bias = far ? -0.2 : 0, mm = far ? m.dark : m.prim;
    const kx = x + s * 1.2 + reach * 0.45 + (front ? 0.5 : -1.2), ky = (by + 3 + fy) / 2;
    tubeS(K, [x, by + 1.5, kx, ky, fx, fy], front ? [2.6, 1.9, 1.55] : [3.5, 2.1, 1.55], mm, { bias, g });
    tubeS(K, [kx * 0.75 + fx * 0.25, ky * 0.75 + fy * 0.25, fx, fy], [1.85, 1.65], m.acc, { bias, g, line: -1 });
    r.ellipse(fx + 0.9, fy + 0.25, 2.3, 1.45, m.acc, { bias, g });
  };
  leg(-5.6, false, true, Math.PI); leg(5.2, true, true, 0);
  // body + chest fluff
  blob(K, place([-10, 0.5, -8, -4.6, -1, -5.6, 6, -5.6, 9, -1.5, 7, 3.6, 0, 3.4, -7, 4.4], 0, by, pitch), m.prim, { puff: 5 });
  blob(K, [-4, by + 4, 0, by + 1.8, 5, by + 1.6, 8, by - 1, 9, by + 4], m.sec, { clip: m.prim, line: -1, puff: 2 });
  leg(-7, false, false, 0); leg(6.4, true, false, Math.PI);
  for (let i = 0; i < 4; i++) plume(K, 5.6 + i * 1.3, by - 3 + i * 0.3, 1.9 - i * 0.28, 6.4 - Math.abs(i - 1.4) * 0.7, 3, m.sec, { line: i === 0 ? 0 : 1, lw: 0.25 });

  // head: wide, low and mischievous
  const hx = 8.6 + a * 4 + crouch * 1.4, hy = by - 10.4 + crouch * 3 + (leap ? 2.2 : 0) + sin(ph + 0.6) * 0.35;
  const flat = crouch * 0.45 + a * 0.35 + (calmHit(P) ? 0.7 : 0);
  const ear = (x: number, y: number, dir: number, s: number) => {
    const an = dir * 0.2 - flat * (dir < 0 ? 0.9 : 0.55);
    blob(K, place([-3.4, 1.8, -2.9, -4, -0.4, -10.6, 2.6, -4.6, 3.3, 1.8], x, y, an, s), m.prim, { puff: 2 });
    blob(K, place([-1.7, 0.6, -1.4, -3.6, -0.2, -7.4, 1.5, -3.8, 1.8, 0.6], x + 0.3, y, an, s), m.inner, { line: -1, puff: 1 });
    blob(K, place([-2.4, -5.6, -0.6, -11.6, 2.2, -6.2, 0, -7.6], x, y, an, s), m.acc, { line: -1, puff: 1, clipAny: true });
  };
  ear(hx + 4.6, hy - 5.4, 1, 0.92);
  const gh = r.newGroup();
  plume(K, hx - 6.6, hy + 1.6, 2.7, 6.2, 4.4, m.sec, { g: gh }); plume(K, hx - 5.8, hy + 3.4, 2.25, 5.4, 4, m.sec, { g: gh });
  blob(K, [hx - 8.6, hy + 0.8, hx - 7, hy - 5, hx - 1, hy - 7.6, hx + 5.4, hy - 6, hx + 8.8, hy - 1, hx + 8, hy + 3.6, hx + 3, hy + 6.2, hx - 4.6, hy + 5.2], m.prim, { g: gh, puff: 5 });
  // cream mask
  blob(K, [hx - 9, hy + 1.8, hx - 5, hy + 1.4, hx - 1.4, hy + 2.6, hx + 2, hy + 0.6, hx + 4, hy - 0.6, hx + 6, hy + 0.8, hx + 10, hy + 0.4, hx + 9, hy + 7, hx - 6, hy + 8], m.sec, { clip: m.prim, line: -1, puff: 2, bias: 0.08 });
  ear(hx - 4, hy - 5, -1, 1.05);
  // ember mark between the eyes
  plume(K, hx + 2.6, hy - 2.4, -Math.PI / 2, 4.6, 1.7, m.sec, { line: -1 });
  // muzzle
  r.ellipse(hx + 5.6, hy + 2.7, 3.7, 2.6, m.sec, { line: 1, lw: 0.22, bias: 0.06 });
  mouth(K, P, hx + 5.8, hy + (a > 0.4 ? 3.1 : 4.1), a > 0.4 ? 3.2 : 2, { fangs: true });
  r.ellipse(hx + 7.4, hy + 1.1, 1.45, 1.05, m.ink, FLAT(1)); r.ellipse(hx + 7, hy + 0.8, 0.45, 0.28, m.eye, FLAT(4));
  eyePair(K, P, hx - 0.6, hy - 0.6, 7.2, 1.6, 2.2, { skin: m.prim, far: 0.82 });
  blush(K, hx - 3.6, hy + 2.6, 1.3, 0.62);
}

// ------------------------------------------------------------------ crab
/** Little volcano-shaped barnacle standing on (x, y), leaning by `a`. */
function barnacle(K: MobKit, x: number, y: number, s: number, a: number, mat: number, hole: number) {
  const { r } = K;
  r.poly(place([-2.6, 0.6, -1.25, -3.2, 1.25, -3.2, 2.6, 0.6, 1.2, 1.3, -1.2, 1.3], x, y, a, s), mat, { lw: 0.3 });
  for (const u of [-1, 0, 1]) stroke(K, place([u * 1.5, 0.6, u * 0.65, -2.6], x, y, a, s), 0.13 * s, mat, 1);
  const [ox, oy] = place([0, -3.2], x, y, a, s);
  r.ellipse(ox, oy, 1.4 * s, 0.8 * s, mat, { line: -1, level: 3.4 }); r.ellipse(ox, oy, 0.9 * s, 0.48 * s, hole, { line: -1, level: 1 });
}

function coralBranch(K: MobKit, x: number, y: number, a: number, len: number, w: number, mat: number, tipM: number, depth: number, g: number) {
  const ex = x + cos(a) * len, ey = y + sin(a) * len;
  tubeS(K, [x, y, x + cos(a + 0.15) * len * 0.5, y + sin(a + 0.15) * len * 0.5, ex, ey], [w, w * 0.8, w * 0.72], mat, { g });
  if (depth > 0) { coralBranch(K, ex, ey, a - 0.5, len * 0.68, w * 0.74, mat, tipM, depth - 1, g); coralBranch(K, ex, ey, a + 0.42, len * 0.62, w * 0.74, mat, tipM, depth - 1, g); }
  else r3(K, ex, ey, w * 0.95, tipM);
}
function r3(K: MobKit, x: number, y: number, s: number, mat: number) { K.r.ellipse(x, y, s, s, mat, { line: -1 }); K.r.ellipse(x - s * 0.3, y - s * 0.35, s * 0.32, s * 0.28, K.m.eye, { line: -1, level: 4 }); }

function crab(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), walk = P.anim === 'walk', a = P.atk;
  const king = K.id === 'barnacle_king', coral = K.id === 'coral_crab', brine = K.id === 'brine_crab';
  const by = -12.5 + sin(ph) * 0.5 + (walk ? -Math.abs(sin(ph * 2)) * 1.1 : 0) + P.dead * 6 + beat(P, [0, 1.6, -0.6, 0, 0], 0);
  const plate = r.m(king ? '#d8c39a' : brine ? '#e9dcc2' : '#ffe2cf'), crust = r.m('#cfc7b4'), hole = r.m('#3a2c3a', { rim: false });

  // --- things that stand behind the shell
  if (king) kingWreck(K, P, by, ph);
  if (coral) {
    const g = r.newGroup(), g2 = r.newGroup(), teal = r.m('#4fd0c0'), sway = sin(ph) * 0.05;
    coralBranch(K, -8.4, by - 6, -1.98 + sway, 9, 2.1, m.acc, m.shine, 2, g);
    const vents = [[7.4, -1.62, 12], [12, -1.05, 9], [9.8, -1.32, 15]] as const;
    for (const [x, an, l] of vents) { const ex = x + cos(an) * l + sway * 14, ey = by - 5 + sin(an) * l; tubeS(K, [x - 1, by - 4, x + cos(an + 0.2) * l * 0.5, by - 5 + sin(an) * l * 0.5, ex, ey], [1.7, 1.7, 1.5], teal, { g: g2 }); r.ellipse(ex, ey - 0.5, 1.5, 0.8, hole, { line: -1, level: 1.4 }); }
  }

  // --- walking legs: three a side, scuttling in waves
  for (const d of [-1, 1]) for (let i = 2; i >= 0; i--) {
    const q = ph + i * 2.1 + (d > 0 ? Math.PI : 0), st = walk ? sin(q) * 2.2 : 0, lift = walk ? Math.max(0, cos(q)) * 2.8 : 0, g = r.newGroup();
    const x0 = d * (7.5 - i * 0.5), kx = d * (15.5 - i * 1.9) + st * 0.6, ky = by - 1.4 + i * 1.8 - lift * 0.6, fx = d * (20 - i * 3.6) + st, fy = -0.6 - lift;
    const bias = i === 0 ? -0.12 : 0.02 * i;
    tubeS(K, [x0, by + 3.4, (x0 + kx) / 2, by + 0.6 + i, kx, ky], [2, 1.9, 1.55], m.prim, { g, bias });
    r.tube([kx, ky, kx + (fx - kx) * 0.55 + d * 0.8, (ky + fy) / 2, fx, fy], [1.55, 1.15, 0.35], m.acc, { g, bias });
    r.ellipse(kx, ky, 1.7, 1.6, m.prim, { line: 1, lw: 0.25, bias: bias + 0.05 });
  }

  // --- arms and claws
  const claw = (d: number) => {
    const major = king ? d > 0 : d > 0, s = (king ? (major ? 1.42 : 0.86) : major ? 1.08 : 0.86);
    const wind = beat(P, [0.2, 1, 0, 0, 0.1], 0), hit = beat(P, [0, 0, 1, king ? 0.95 : 0.8, king ? 0.12 : 0.3], 0) * (major ? 1 : 0.35);
    const bobC = sin(ph * (walk ? 2 : 1) + d) * 0.9;
    const ex = d * (17.5 - wind * 1.5) + hit * 3, ey = by - 2 + hit * 1.5 - wind;
    const cx = d * (18 + wind * 1) + hit * (king ? 1.5 : 4.5), cy = by - 7.5 - wind * 5 + hit * (king ? 1.5 : 6.5) + bobC + P.dead * 5;
    const ang = -Math.PI / 2 + d * (0.12 + wind * -0.35) + hit * (king ? 2.35 : 1.45) + (P.dead ? d * 0.45 * P.dead : 0);
    const open = (calmHit(P) ? 0.15 : 0.42 + 0.12 * sin(ph + d)) + wind * 0.5 - hit * 0.5;
    const g = r.newGroup(), f = d > 0 ? 1 : -1; // moving finger faces the outside
    tubeS(K, [d * 9.5, by - 0.5, ex, ey, cx, cy], [2.6, 2.5, 2.3 * s], m.prim, { g });
    r.ellipse(ex, ey, 2.7, 2.4, m.prim, { line: 1, lw: 0.28, bias: 0.05 });
    const put = (p: number[], rot = 0) => { const q = rot ? place(place(p.map((v, i) => (i % 2 ? v - 1.6 : v - 5)), 0, 0, rot).map((v, i) => (i % 2 ? v + 1.6 : v + 5)), 0, 0) : p; return place(q, cx, cy, ang, s, s * f); };
    // moving finger behind, then the palm with its fixed finger
    blob(K, put([4, 0.6, 6.4, 4.4, 10.6, 5.4, 15, 1.8, 11.4, 1.9, 8.4, 0.9], open), m.prim, { g: r.newGroup(), puff: 1.8 });
    blob(K, put([11.4, 4.9, 15.2, 1.7, 11.8, 2.2], open), m.acc, { line: -1, puff: 0.8 });
    blob(K, put([-1, -1.8, 2, -5, 7.4, -6, 12.6, -4.2, 15.8, 0.4, 11.4, -1.2, 8, -0.4, 6.4, 1.4, 5.6, 3.8, 1.6, 3.8, -1, 1.6]), m.prim, { g, puff: 3 });
    blob(K, put([11.8, -4.3, 15.9, 0.5, 11.6, -1.4]), m.acc, { line: -1, puff: 0.8 });
    for (let i = 0; i < 3; i++) { const [tx, ty] = put([8.6 + i * 1.7, -0.5 - i * 0.12]); r.ellipse(tx, ty, 0.62 * s, 0.62 * s, plate, { line: -1, level: 3 }); }
    const hl = put([2.4, -3.2, 5.4, -4.3, 8.6, -4.2]); brush(K, hl, 0.55 * s, m.prim, 3.6, { clip: m.prim });
    if (king) { const [bx, b2] = put([4.4, -1]); barnacle(K, bx, b2, major ? 1.05 : 0.7, ang + 1.2, crust, hole); if (major) { const [cx2, cy2] = put([1.8, 1.4]); barnacle(K, cx2, cy2, 0.7, ang + 1.6, crust, hole); } }
    else if (coral) for (const [u, v] of [[3, -1.4], [5.6, -3], [3.8, 1.8]]) { const [bx, b2] = put([u, v]); r.ellipse(bx, b2, 0.8, 0.8, m.sec, { line: -1, level: 3 }); }
    else { const [bx, b2] = put([4.2, -1.2]); r.ellipse(bx, b2, 1.5, 1.2, m.sec, { line: -1, bias: 0.05 }); }
  };
  claw(-1);

  // --- eye stalks (behind the shell rim)
  const eyes = king ? 5.2 : 4.4, ty = by - 13.4 - (P.atk ? 0.8 : 0) + (calmHit(P) ? 1.6 : 0);
  if (!king) for (const d of [-1, 1]) tubeS(K, [d * 3.4 + 0.6, by - 6, d * (eyes - 0.6) + 0.8, by - 10, d * eyes + 1, ty], [1.5, 1.2, 1.3], m.prim, {});

  // --- carapace
  const gs = r.newGroup();
  if (!coral) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) r.poly(place([-1.7, 1, 0, -3.6, 1.7, 1], d * (12.6 - i * 2.9), by - 2.6 - i * 2.4 - (king ? 0.6 : 0), d * (1.15 - i * 0.32), king ? 1.25 : 1), m.acc, { g: gs });
  const W = king ? 1.1 : 1, H = king ? 1.12 : coral ? 1.08 : 1;
  blob(K, [-14.2 * W, by, -11.6 * W, by - 6.4 * H, -5 * W, by - 9.6 * H, 5 * W, by - 9.6 * H, 11.6 * W, by - 6.4 * H, 14.2 * W, by, 10 * W, by + 5.2, 0, by + 7, -10 * W, by + 5.2], m.prim, { g: gs, puff: 6 });
  // under-plate
  blob(K, [-10.6, by + 1.6, -6, by - 0.2, 0, by - 0.8, 6, by - 0.2, 10.6, by + 1.6, 8.6, by + 5, 0, by + 6.6, -8.6, by + 5], plate, { line: 1, lw: 0.3, puff: 2.4 });
  for (const d of [-1, 1]) brush(K, [d * 8.8, by + 3.4, d * 5, by + 5, d * 1.6, by + 5.4], 0.3, plate, 1);
  brush(K, [-9.4 * W, by - 5 * H, -5 * W, by - 8 * H, 1, by - 8.4 * H], 0.75, m.prim, 3.7, { clip: m.prim });
  if (brine) {
    // tide-washed bands, salt crystals and a strand of kelp
    for (const d of [-1, 1]) { r.ellipse(d * 6.8, by - 4.8, 2.3, 1.5, m.sec, { clip: m.prim, line: -1 }); r.ellipse(d * 10.2, by - 2.4, 1.2, 0.9, m.sec, { clip: m.prim, line: -1 }); }
    r.ellipse(0, by - 6.4, 1.6, 1, m.sec, { clip: m.prim, line: -1 });
    const salt = r.m('#e8f8ff', { spec: true });
    for (const [x, y, h, an] of [[-7, -8, 5, -0.4], [-4.6, -9.2, 7, -0.12], [-2.4, -9.2, 4.4, 0.2]] as const) { r.poly(place([-1.5, 1, -1.5, -h * 0.65, 0, -h, 1.5, -h * 0.65, 1.5, 1], x, by + y, an), salt, {}); r.poly(place([-1.5, 1, -1.5, -h * 0.65, 0, -h, -0.1, 1], x, by + y, an), salt, { line: -1, level: 3.8, clip: salt }); }
    const kw = sin(ph + 1) * 0.8;
    tubeS(K, [7.4, by - 8, 11, by - 6.8, 13.4 + kw * 0.4, by - 2, 12.6 + kw, by + 3.4], [1.1, 1.3, 1.2, 0.3], m.leaf, {});
    for (const [x, y] of [[11.8, -5.4], [13.4, -1.6]]) plume(K, x, by + y, 0.5 + kw * 0.1, 3.4, 1.7, m.leaf, { line: 1, lw: 0.2 });
  }
  if (coral) {
    for (const [x, y, s] of [[-8.4, -4.6, 1.5], [-5, -7, 1.1], [8.6, -4.2, 1.4], [5.4, -6.8, 1], [0, -7.4, 1.3], [-11, -1.6, 0.9], [11.2, -1.4, 0.9]]) { r.ellipse(x, by + y, s, s * 0.8, m.sec, { clip: m.prim, line: -1 }); r.ellipse(x, by + y, s * 0.5, s * 0.4, m.acc, { clip: m.sec, line: -1 }); }
    // an anemone lives on its brow
    for (let i = 0; i < 6; i++) { const an = -Math.PI / 2 + (i - 2.5) * 0.36 + sin(ph + i) * 0.1; tubeS(K, [-8 + i * 0.5, by - 6.8, -8 + i * 0.5 + cos(an) * 2.6, by - 6.8 + sin(an) * 2.6, -8 + i * 0.5 + cos(an) * 5, by - 6.8 + sin(an) * 4.8], [0.8, 0.75, 0.7], m.sec, { lw: 0.22 }); }
  }

  // --- face
  if (king) kingFace(K, P, by, ph, crust, hole);
  else {
    for (const k of [0, 1]) {
      const x = (k ? eyes : -eyes) + 1, mood = moodOf(K, P);
      r.ellipse(x, ty - 1, 3, 3.1, m.prim, {});
      if (mood === 'hurt' || mood === 'dead') sideEye(K, P, x, ty - 1, k ? -1.5 : 1.5, 1.6);
      else eye(K, x + 0.2, ty - 1.1, 2, 2.3, { style: 'white', lid: mood === 'angry' ? (k ? -0.45 : 0.45) : 0, skin: m.prim });
    }
    mouth(K, P, 1, by + 2, 3);
    blush(K, -5.4, by + 2, 1.5, 0.75); blush(K, 7, by + 2, 1.5, 0.75);
  }
  claw(1);
}

/** The Barnacle King's hoard: the wreck he wears. */
function kingWreck(K: MobKit, P: MP, by: number, ph: number) {
  const { r, m } = K, wood = r.m('#7d5636'), woodD = r.m('#553620'), sail = r.m('#d9ccb0'), red = r.m('#a8323a'), rope = r.m('#c8a870');
  const sway = sin(ph) * 0.35;
  // broken mast with a rag of sail
  const mx = -8.5;
  r.poly([mx - 1.6, by - 4, mx - 3.4, by - 31, mx - 1.4, by - 29.4, mx - 0.6, by - 32.4, mx + 0.8, by - 30.6, mx + 2.2, by - 4], wood, {});
  brush(K, [mx - 1, by - 8, mx - 1.8, by - 17, mx - 2, by - 27], 0.3, wood, 1);
  r.tube([mx - 9.5, by - 23.4, mx + 6, by - 26.4], [0.95, 0.8], woodD, {});
  const w = sin(ph) * 1.1;
  blob(K, [mx - 9, by - 22.8, mx - 2, by - 23.8, mx + 5.4, by - 25.2, mx + 5.4 + w, by - 19, mx + 3 + w, by - 14.5, mx + 0.6 + w, by - 17.4, mx - 2 + w, by - 12.4, mx - 5 + w, by - 16, mx - 8.6 + w, by - 12.6], sail, { puff: 2 });
  brush(K, [mx - 5, by - 22.5, mx - 5.4 + w * 0.6, by - 19, mx - 4.6 + w, by - 16], 0.35, sail, 1); brush(K, [mx + 1.6, by - 23.6, mx + 1.4 + w * 0.6, by - 20.4, mx + 1.4 + w, by - 17.6], 0.35, sail, 1);
  r.ellipse(mx - 1.6 + w * 0.5, by - 19.8, 2, 1.8, red, { line: -1 }); // a crown sigil, faded
  r.poly([mx - 3.4 + w * 0.5, by - 20.4, mx - 3.6 + w * 0.5, by - 23, mx - 2.4 + w * 0.5, by - 21.6, mx - 1.6 + w * 0.5, by - 23.4, mx - 0.8 + w * 0.5, by - 21.8, mx + 0.4 + w * 0.5, by - 23.2, mx + 0.2 + w * 0.5, by - 20.4], red, { line: -1 });
  for (const y of [-24.6, -22.9]) r.tube([mx - 3.8, by + y, mx + 0.8, by + y - 0.9], [0.5, 0.5], rope, { line: 1, lw: 0.2 });
  // ship's wheel
  const wx = 10.5, wy = by - 12.5, wa = sway * 0.4;
  for (let i = 0; i < 8; i++) { const an = wa + (i / 8) * TAU; r.tube([wx, wy, wx + cos(an) * 8.6, wy + sin(an) * 8.6], [0.6, 0.75], wood, { lw: 0.25 }); }
  const ring = arc(wx, wy, 6, 6, 0, 360, 28); r.tube(ring, ring.filter((_, i) => i % 2 === 0).map(() => 1.15), woodD, { bias: 0.1 });
  r.ellipse(wx, wy, 1.8, 1.8, m.gold, {});
  // planks
  r.poly(place([-2, 2, -1.8, -13, 0.4, -11.4, 1.6, -13.6, 2, 2], 1.5, by - 6, -0.28), wood, {});
  // treasure chest and its spill
  const cx = 1.5, cy = by - 11;
  r.poly([cx - 6, cy + 3, cx - 6.4, cy - 3.2, cx + 6, cy - 3.2, cx + 5.8, cy + 3], wood, {});
  blob(K, [cx - 6.6, cy - 3, cx - 6.8, cy - 8, cx - 3, cy - 10.6, cx + 3, cy - 10.6, cx + 6.6, cy - 8, cx + 6.2, cy - 3], woodD, { puff: 2 });
  for (let i = 0; i < 9; i++) { const x = cx - 4.8 + i * 1.2, y = cy - 3.6 - sin((i / 8) * Math.PI) * 2.6; r.ellipse(x, y, 1.45, 1.15, m.gold, { lw: 0.24 }); r.ellipse(x - 0.3, y - 0.3, 0.45, 0.3, m.gold, { line: -1, level: 4 }); }
  r3(K, cx - 2.6, cy - 6.6, 1.25, m.shine); r3(K, cx + 3, cy - 6, 1.1, r.m('#e0466a', { spec: true }));
  r.poly([cx - 6.4, cy - 3.4, cx + 6, cy - 3.4, cx + 6, cy - 1.7, cx - 6.4, cy - 1.7], m.gold, {}); r.ellipse(cx - 0.2, cy - 1.6, 1.3, 1.5, m.gold, {});
  twinkle(K, cx + 0.6 + sway * 4, cy - 8.4, 1.3 + sin(ph) * 0.5, m.core);
}

function kingFace(K: MobKit, P: MP, by: number, ph: number, crust: number, hole: number) {
  const { r, m } = K, kelp = r.m('#4a7a4c'), kelp2 = r.m('#7aa050');
  // barnacle colony along the brow
  for (const [x, y, s, an] of [[-12.4, -5, 1.05, -0.9], [-9.6, -8.6, 1.35, -0.5], [10.4, -7.6, 1.15, 0.55], [13, -3.6, 0.9, 0.95], [-13.4, -1.4, 0.75, -1.2]]) barnacle(K, x, by + y, s, an, crust, hole);
  // heavy-lidded eyes sunk under a craggy brow
  const mood = moodOf(K, P, true);
  for (const k of [0, 1]) {
    const x = k ? 6 : -4, y = by - 3.6;
    r.ellipse(x, y, 3.5, 2.9, hole, { line: -1, level: 1 });
    if (mood === 'hurt' || mood === 'dead') { r.ellipse(x, y, 2.6, 2, m.prim, { line: -1 }); sideEye(K, P, x, y, k ? -1.6 : 1.6, 1.4); }
    else { r.ellipse(x + 0.3, y + 0.3, 2, 1.7, m.glow, { line: -1 }); r.ellipse(x + 0.6, y + 0.4, 0.75, 1.1, m.ink, FLAT(1)); r.ellipse(x - 0.3, y - 0.2, 0.5, 0.4, m.eye, FLAT(4)); }
    const d = k ? -1 : 1;
    tubeS(K, [x - d * 4.4, y - 3.2, x, y - 2.5, x + d * 3.8, y - 0.9], [1.5, 1.7, 1], m.prim, { bias: 0.08 });
  }
  // mouth in the beard
  const open = P.atk > 0.4 ? 1 : 0;
  if (open) { r.ellipse(1, by + 2.4, 4.6, 3, m.ink, FLAT(1)); r.ellipse(1, by + 2.6, 4.1, 2.5, m.mouth, FLAT(2)); for (const d of [-1, 1]) { fang(K, 1 + d * 2.4, by + 0.4, 1.5, 2.2, true); fang(K, 1 + d * 1.6, by + 4.8, 1.2, 1.5, false); } }
  // beard of kelp, shells caught in it
  const w = (i: number) => sin(ph + i * 0.9) * 0.9;
  for (let i = 0; i < 9; i++) { const x = -8.4 + i * 2.3, l = 7.6 - Math.abs(i - 4) * 0.9 - (i % 2) * 1.4; tubeS(K, [x * 0.8 + 1, by + 3.6 + open * 1.4, x + w(i) * 0.4 + 0.4, by + 3.4 + l * 0.6 + open, x + w(i) + 0.6, Math.min(-0.4, by + 3.6 + l + open)], [1.5, 1.4, 0.3], i % 2 ? kelp2 : kelp, { lw: 0.3 }); }
  for (const d of [-1, 1]) tubeS(K, [1 + d * 0.4, by + 1.2 - open, 1 + d * 4.4, by + 1.6 - open, 1 + d * 8.4, by - 0.2 + w(d) * 0.4], [1.6, 1.5, 0.3], kelp, {});
  r3(K, -3.4, by + 7, 0.95, m.shine); r.ellipse(5.2, by + 7.4, 1, 0.85, m.gold, { lw: 0.2 });
  // his crown: old gold, bent, half eaten by the sea
  const cx = 1.2, cy = by - 9.6;
  const pts = (p: number[]) => place(p, cx, cy, -0.12);
  for (let i = 0; i < 5; i++) { const x = -6.4 + i * 3.2, h = [5, 6.4, 8.4, 6.2, 3.2][i]; r.poly(pts([x - 1.8, 0, x + (i === 4 ? 0.8 : 0), -h, x + 1.8, 0]), m.gold, {}); if (i < 4) { const [jx, jy] = pts([x, -h]); r3(K, jx, jy, 1.05, i === 2 ? m.glow : m.shine); } }
  r.poly(pts([-8.4, -1, 0, 0, 8.4, -1, 8, 2.6, 0, 3.8, -8, 2.6]), m.gold, {});
  stroke(K, pts([-7.9, -0.3, 0, 0.7, 7.9, -0.3]), 0.24, m.gold, 4);
  { const [gx, gy] = pts([0, 1.8]); r.ellipse(gx, gy, 1.7, 1.3, m.glow, { line: 0 }); }
  for (const [x, y, s] of [[6.6, 0.6, 0.8], [4.4, 1.6, 0.55], [-6, 1.2, 0.6]]) { const [bx, b2] = pts([x, y]); barnacle(K, bx, b2, s, 0.2, crust, hole); }
}

// ------------------------------------------------------------------ bird
interface Wing { len: number; chord: number; prim: number; n: number; mats: [number, number, number, number]; tip?: number; ragged?: boolean; glow?: boolean }

/** A layered wing: `lift` 1 = raised, -1 = swept down. mats: primaries, secondaries, coverts, arm. */
function wing(K: MobKit, x: number, y: number, lift: number, w: Wing, far: boolean, seed: number, tilt = 0) {
  const { r } = K, up = lift > 0 ? 1 : -1, k = Math.abs(lift), bias = far ? -0.24 : 0;
  // bone direction, and the direction feathers trail in (always toward the tail)
  const th = tilt + (up > 0 ? -Math.PI / 2 - 0.62 + 0.42 * k : Math.PI / 2 + 0.95 - 0.28 * k);
  const L = w.len * (0.55 + 0.45 * k), dx = cos(th), dy = sin(th);
  const ex = x + dx * L * 0.42 + (up > 0 ? 2.2 : 1), ey = y + dy * L * 0.42, wx = x + dx * L + (up > 0 ? 1.4 : 0), wy = y + dy * L;
  const trail = up > 0 ? Math.PI - 0.18 + tilt * 0.8 : Math.PI + 0.12, tipA = up > 0 ? th + TAU : th, veins: number[][] = [];
  const g = r.newGroup();
  // primaries fan from the wrist: from trailing to spanwise
  for (let i = 0; i < w.n; i++) {
    const u = i / (w.n - 1), an = trail + (tipA - trail) * (0.12 + 0.86 * u);
    const l = w.prim * (0.78 + 0.28 * sin((0.25 + u * 0.6) * Math.PI)) * (w.ragged ? 0.88 + 0.16 * ((i * 7 + seed) % 3) / 2 : 1);
    const bx = ex + (wx - ex) * (0.55 + 0.45 * u), b2 = ey + (wy - ey) * (0.55 + 0.45 * u);
    plume(K, bx, b2, an, l, w.chord * 0.34, w.mats[0], { bias, bend: up * -1.2, lw: 0.3 });
    if (w.tip !== undefined && u > 0.25) { const px = bx + cos(an) * l * 0.6, py = b2 + sin(an) * l * 0.6; plume(K, px, py, an, l * 0.41, w.chord * 0.25, w.tip, { bias, line: -1, bend: up * -0.4 }); }
    if (w.glow) veins.push([bx + cos(an) * l * 0.62, b2 + sin(an) * l * 0.62, bx + cos(an) * l * 0.93, b2 + sin(an) * l * 0.93 - up]);
  }
  if (!far) for (const v of veins) r.tube(v, [0.2, 0.5], K.m.glow, { line: -1 });
  // secondaries along the forearm
  for (let i = 5; i >= 0; i--) { const u = i / 5; plume(K, x + (wx - x) * u * 0.8, y + (wy - y) * u * 0.8, trail + (up > 0 ? 0.1 + u * 0.22 : -0.1 - u * 0.2), w.chord * (0.8 + 0.2 * u), w.chord * 0.32, w.mats[1], { bias, lw: 0.3, round: true }); }
  // coverts: two rows of short round feathers
  for (let row = 0; row < 2; row++) for (let i = 5; i >= 0; i--) { const u = (i + row * 0.4) / 5.4; plume(K, x + (wx - x) * u * 0.94 + (up > 0 ? 0.6 : 0.3), y + (wy - y) * u * 0.94, trail + (up > 0 ? 0.16 + u * 0.4 : -0.12 - u * 0.4), w.chord * (row ? 0.3 : 0.52), w.chord * 0.3, w.mats[2], { bias: bias + row * 0.1, lw: 0.24, round: true }); }
  tubeS(K, [x, y, ex, ey, wx, wy], [w.chord * 0.17, w.chord * 0.14, w.chord * 0.07], w.mats[3], { g, bias: bias + 0.05 });
}

function bird(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), walk = P.anim === 'walk', a = P.atk;
  const crow = K.id === 'harvest_crow', gull = K.id === 'squall_gull', skarn = K.id === 'skarn', roc = skarn || K.id === 'stormcrest_roc';
  if (skarn) r.setT({ ox: r.T.ox + 3 * K.s });
  const lift = P.dead ? 0.35 - P.dead * 0.9 : P.anim === 'hit' ? 0.5 : P.anim === 'attack' ? [0.7, 1, -0.75, -0.55, 0.5][P.frame] : walk ? [1, 0.72, 0.42, -0.6, -0.8, 0.45][P.frame] : [0.95, 0.6, -0.55, 0.5][P.frame];
  const wind = beat(P, [0.3, 1, 0, 0, 0], 0);
  const by = -17.5 + lift * (roc ? 2.6 : 2) - wind * 3 + a * (roc ? 1 : 3.5) + P.dead * 9 + (skarn ? -4.6 : roc ? -2.4 : 0);
  const horn = r.m(crow ? '#5a5560' : gull ? '#f4b63a' : '#f0b440', { spec: true }), leg = r.m(crow ? '#4a424c' : gull ? '#f08a3a' : '#d99a34');
  const body = m.prim, chest = gull ? m.prim : m.sec;
  const w: Wing = crow ? { len: 12, chord: 9.5, prim: 13, n: 6, mats: [m.dark, body, m.belly, body], ragged: true }
    : gull ? { len: 13, chord: 8, prim: 14, n: 6, mats: [m.acc, m.sec, m.sec, m.sec], tip: r.m('#2c3040') }
    : { len: skarn ? 19 : 16, chord: skarn ? 14 : 11, prim: skarn ? 19 : 16, n: skarn ? 8 : 7, mats: [m.dark, body, m.acc, body], glow: true, tip: undefined };
  const fan = (n: number, len: number, wd: number, spread: number, mat: number, tip?: number) => {
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) - 0.5 : 0, an = Math.PI - 0.12 + u * spread + lift * 0.08; plume(K, -7, by + 2.4 + u * 2, an, len * (1 - Math.abs(u) * 0.25), wd, mat, { bias: -0.05, lw: 0.3, round: gull }); if (tip !== undefined) plume(K, -7 + cos(an) * len * 0.62, by + 2.4 + u * 2 + sin(an) * len * 0.62, an, len * 0.3, wd * 0.72, tip, { line: -1, round: gull }); }
  };

  wing(K, 3.5, by - 4.6, lift * 0.94, w, true, 1, lift > 0 ? 0.42 : -0.2);
  // tail
  if (skarn) for (const s of [1, -1]) {
    const q = sin(ph + s) * 2;
    tubeS(K, [-8, by + 3, -16, by + 4 + s * 2.4 + q * 0.4, -21.5, by + 4 + s * 5 + q, -26.6, by + 1 + s * 6 - q], [1.7, 1.3, 0.9, 0.5], m.dark, {});
    plume(K, -24.8, by + 2 + s * 6 - q * 0.7, Math.PI + 0.35 - s * 0.2, 8, 4.4, m.acc, {}); bolt(K, -25.4, by + 1.8 + s * 6 - q * 0.7, -30.6, by - s * -5.4 - q, 0.5, s + 2, 3);
  }
  if (gull) fan(4, 8, 3.8, 0.55, m.prim); else if (crow) fan(5, 11, 3.8, 0.75, m.dark); else fan(skarn ? 7 : 5, skarn ? 15 : 13, 4.6, skarn ? 1 : 0.8, m.dark, m.sec);

  // legs: tucked in flight, thrown forward to rake
  const talon = (x: number, far: boolean) => {
    const rake = roc ? a : a * 0.35, kx = x + rake * 5, ky = by + 9.5 - rake * 2 + (P.dead ? -2 : 0), fx = kx - 1.6 + rake * 6 - (walk ? 2.6 : 0), fy = ky + 3.6 - rake * 1.4, bias = far ? -0.2 : 0;
    if (roc) blob(K, [x - 3.2, by + 3, x + 3, by + 3, kx + 1.6, ky - 0.6, kx - 0.4, ky + 0.8, kx - 2.2, ky - 0.8], body, { bias, puff: 2 });
    r.tube([kx, ky - 1.6, fx, fy], roc ? [1.4, 1.2] : [0.75, 0.65], leg, { bias });
    const s = roc ? 1.5 : 1;
    if (gull) r.poly([fx - 0.8, fy - 0.4, fx + 3.4, fy + 1.1, fx + 1.6, fy + 1.8, fx - 0.4, fy + 2.2, fx - 1.8, fy + 1.6], leg, { bias });
    else for (const an of [0.25, 0.85, 2.2]) { const tx = fx + cos(an) * 2.2 * s, t2 = fy + sin(an) * 2.2 * s; r.tube([fx, fy, tx, t2], [0.75 * s, 0.6 * s], leg, { bias, lw: 0.2 }); if (roc) fang(K, tx + 0.2, t2 - 0.1, 1.5, 2.6, true, m.ink); }
  };
  talon(-2, true);

  // body
  const g = r.newGroup();
  const hx = (crow ? 8.4 : gull ? 8.6 : 10.4) + a * 3 - wind * 1.6, hy = by - (crow ? 7.6 : gull ? 7 : 9.6) + a * 3 - wind * 0.6;
  blob(K, gull ? [-10.6, by + 1.6, -6, by - 5, 2, by - 7, 8.6, by - 4, 10, by + 2, 5, by + 7.4, -3, by + 6.8]
    : roc ? [-10, by + 1.4, -5, by - 5.4, 3, by - 8, 9.6, by - 6, 11.6, by + 0.6, 7, by + 7.6, -2, by + 6.6] : [-10, by + 2.4, -6, by - 4.4, 1, by - 7, 7.6, by - 5, 9.4, by + 1.4, 5, by + 7, -3, by + 6.4], body, { g, puff: 6 });
  if (gull) blob(K, [-8, by + 1.2, -1, by + 3.4, 6, by + 2, 11, by + 1, 6, by + 9, -4, by + 9], m.belly, { clip: body, line: -1, puff: 3 });
  talon(2.4, false);
  if (crow) for (let i = 0; i < 4; i++) brush(K, arc(3.4 - i * 2.6, by + 2.2 + (i % 2), 1.5, 1.2, 20, 150, 4), 0.3, body, 1);

  // --- head by kind
  if (roc) {
    // crest of storm plumes
    const cn = skarn ? 7 : 4, cl = skarn ? 17 : 12;
    for (let i = cn - 1; i >= 0; i--) { const u = i / (cn - 1), an = -2.05 - u * 0.95 + sin(ph + i) * 0.05 + a * 0.12 - wind * 0.15; plume(K, hx - 1.4 - u * 3.4, hy - 3.6 + u * 3.6, an, cl * (1 - Math.abs(u - 0.35) * 0.5), skarn ? 4 : 3.2, i % 2 ? m.acc : m.sec, { lw: 0.3, bend: 1.4 }); if (skarn) r.tube([hx - 1.4 - u * 3.4 + cos(an) * 3, hy - 3.6 + u * 3.6 + sin(an) * 3, hx - 1.4 - u * 3.4 + cos(an) * cl * 0.72, hy - 3.6 + u * 3.6 + sin(an) * cl * 0.72], [0.45, 0.15], m.glow, { line: -1 }); }
    // ruff and neck
    blob(K, [2, by - 2, hx - 6.4, hy + 1, hx - 3, hy - 4, hx + 4, hy - 1, hx + 3.4, hy + 6, 9.6, by + 1], m.sec, { puff: 3, g: r.newGroup() });
    for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) plume(K, 1 + i * 2.2 + row, by - 4 - i * 0.1 - row * 3.4, 2.1 - i * 0.28, skarn ? 6.4 : 5.2, 3, m.sec, { lw: 0.26, bias: row * 0.06 });
    const skull = skarn ? m.prim : m.sec;
    blob(K, [hx - 6, hy + 0.6, hx - 4.4, hy - 4.2, hx + 0.6, hy - 5.4, hx + 5, hy - 3.2, hx + 5.6, hy + 0.8, hx + 2, hy + 4, hx - 3.6, hy + 4], skull, { puff: 4 });
    // hooked beak
    const o = a > 0.4 ? 2.6 : 0;
    if (o) { blob(K, [hx + 3, hy + 1.4, hx + 8.4, hy + 1.8, hx + 6.4, hy + 3 + o, hx + 2.6, hy + 3], m.mouth, { line: -1, level: 1.8 }); }
    blob(K, [hx + 2.4, hy + 2, hx + 6.4, hy + 2 + o, hx + 8.8, hy + 2.6 + o, hx + 6, hy + 4.2 + o, hx + 2, hy + 3.8 + o * 0.4], horn, { puff: 1 });
    blob(K, [hx + 2.6, hy - 1.8, hx + 6, hy - 2.8, hx + 10, hy - 1, hx + 11.6, hy + 2.6, hx + 10.6, hy + 4.6, hx + 9.4, hy + 2.6, hx + 6, hy + 2, hx + 2.4, hy + 2.2], horn, { puff: 2 });
    r.ellipse(hx + 5.4, hy - 0.6, 0.7, 0.4, m.ink, FLAT(1));
    if (skarn) { // war paint of living lightning
      for (const z of [[hx - 5.4, hy + 2.6, hx - 2.6, hy + 0.8, hx - 2, hy + 2.2, hx + 1.4, hy + 0.9], [hx - 5, hy - 1.4, hx - 2.6, hy - 2.4, hx - 1.8, hy - 1.2, hx - 0.6, hy - 1.8]]) r.tube(z, [0.15, 0.5, 0.5, 0.2], m.glow, { line: -1 });
    } else blob(K, [hx - 0.4, hy - 2.2, hx + 2.6, hy - 2.4, hx + 3.6, hy - 0.4, hx - 1, hy + 2.2, hx - 5, hy + 1.4], m.dark, { line: -1, puff: 1, clip: m.sec });
    sideEye(K, P, hx + 1, hy - 0.8, 1.85, 1.6, { style: 'white', fierce: true, glow: true, slit: true, skin: skull });
    tubeS(K, [hx - 2.6, hy - 3.4, hx + 1, hy - 2.9, hx + 4.2, hy - 1.3], [0.7, 1.05, 0.5], skarn ? m.gold : m.sec, { bias: 0.1, lw: 0.3 });
    if (skarn) skarnRegalia(K, P, by, ph, hx, hy);
  } else {
    const fat = gull ? 6.4 : 6.6;
    if (crow) { // scarf tails flying behind
      const q = sin(ph) * 1.3, red = r.m('#c8452e');
      for (const e of [0, 1]) tubeS(K, [hx - 4, hy + 4.4, hx - 9, hy + 3.4 + e * 2.4 + q * 0.4, hx - 14.5 + e * 2, hy + 4.4 + e * 3.4 + q - a * 2], [1.3, 1.6, 1.8], red, { bias: e ? 0 : -0.15 });
    }
    const gH = r.newGroup();
    if (gull) for (let i = 0; i < 3; i++) plume(K, hx - 1.5 - i * 1.5, hy - 5 + i * 0.9, -2.35 - i * 0.24 - wind * 0.2, 6.6 - i, 2.6, body, { g: gH, bend: 1.2 });
    r.ellipse(hx, hy, fat, fat * 0.92, body, { g: gull ? g : gH });
    if (gull) { brush(K, arc(hx, hy, 5, 4.6, 200, 265, 5), 0.6, m.eye, 4, { clip: body }); }
    else for (let i = 0; i < 3; i++) plume(K, hx - 5.2 + i * 0.5, hy + 0.8 + i * 1.8, 2.75 - i * 0.2, 4, 2.4, body, { g: gH });
    // beak
    const o = a > 0.4 ? 2.4 : 0, bl = gull ? 8.6 : 9.4;
    if (o) blob(K, [hx + 4, hy + 0.6, hx + 4 + bl * 0.8, hy + 1, hx + 4 + bl * 0.5, hy + 2.6 + o, hx + 4, hy + 2.8], m.mouth, { line: -1, level: 1.8 });
    blob(K, [hx + 4, hy + 1.6, hx + 4 + bl * 0.5, hy + 1.9 + o, hx + 3.4 + bl * 0.84, hy + 2 + o * 1.3, hx + 4 + bl * 0.45, hy + 3.6 + o, hx + 3.6, hy + 3.4], horn, { puff: 1 });
    blob(K, [hx + 3.8, hy - 1.5, hx + 4 + bl * 0.4, hy - 1.7, hx + 3.8 + bl * 0.82, hy - 0.2, hx + 4 + bl, hy + (gull ? 2.6 : 1.8), hx + 3 + bl * 0.8, hy + 1.9, hx + 3.8, hy + 2.1], horn, { puff: 1.6 });
    if (gull) r.ellipse(hx + 3.6 + bl * 0.6, hy + 2.8 + o, 0.9, 0.6, r.m('#e04a3a'), { line: -1, clip: horn });
    r.ellipse(hx + 6.2, hy - 0.1, 0.65, 0.35, m.ink, FLAT(1));
    if (crow) { // a stolen ear of wheat
      if (!o) { const wm = r.m('#e8c050'), x0 = hx + 9.4, y0 = hy + 2.2; stroke(K, [x0 - 2.6, y0 - 1, x0 + 1, y0 + 2.4, x0 + 2.4, y0 + 5], 0.32, wm, 2); for (let i = 0; i < 6; i++) plume(K, x0 + 0.9 + i * 0.32, y0 + 2 + i * 0.95, i % 2 ? 0.2 : 2.1, 2.5, 1.3, wm, { lw: 0.2 }); }
      sideEye(K, P, hx + 1.6, hy - 0.4, 2.1, 2.3, { style: 'white', skin: body, lid: 0.18 });
    } else { sideEye(K, P, hx + 1.7, hy - 0.8, 1.55, 2.05, { skin: body }); stroke(K, [hx - 0.2, hy - 4, hx + 3, hy - 3], 0.42, m.sec, 1); blush(K, hx + 0.6, hy + 2.6, 1.4, 0.65); }
    if (crow) { const red = r.m('#c8452e'); tubeS(K, [hx - 5.4, hy + 3.4, hx - 1.4, hy + 6.2, hx + 4.2, hy + 4.8], [1.4, 1.9, 1.3], red, {}); for (const u of [-3.4, 0.2, 3]) r.tube([hx + u, hy + 3.6, hx + u - 0.6, hy + 7.6], [0.55, 0.55], r.m('#eeb04a'), { clip: red, line: -1 }); crowHat(K, hx, hy, ph); }
    if (gull) { // storm-sailor's neckerchief
      const nv = r.m('#2f5fa8'), q = sin(ph) * 0.8; tubeS(K, [hx - 5.6, hy + 3.6, hx - 1.4, hy + 6.6, hx + 3.8, hy + 5.2], [1.3, 1.7, 1.2], nv, {});
      stroke(K, spline([hx - 5, hy + 4.4, hx - 1.4, hy + 7.2, hx + 3.6, hy + 5.8]), 0.24, m.eye, 4);
      plume(K, hx + 1, hy + 6.4, 1.9 + q * 0.1, 6, 3.4, nv, {}); plume(K, hx + 1.6, hy + 6.2, 1.2 + q * 0.1, 5.4, 3.2, nv, { bias: 0.08 }); r.ellipse(hx + 1.4, hy + 6.2, 1.3, 1.2, nv, { bias: 0.1 });
    }
  }
  wing(K, 1.5, by - 3.4, lift, w, false, 2);
  if (roc && P.anim === 'attack' && P.frame === 2) for (let i = 0; i < 3; i++) bolt(K, 9 + i * 3, by + 8 + i, 15 + i * 4.6, by + 13.5 - i * 2.6, 0.55, i, 3);
}

function crowHat(K: MobKit, hx: number, hy: number, ph: number) {
  const { r } = K, straw = r.m('#e0b45a'), dark = r.m('#a87a34'), band = r.m('#b8432e');
  const at = (p: number[]) => place(p, hx - 0.8, hy - 4.2, -0.2);
  blob(K, at([-10, 0.8, -5, -1.4, 0, -1.8, 5.4, -1.2, 9.6, 1, 5, 2, -4, 2.4]), straw, { puff: 1.4 });
  for (let i = 0; i < 6; i++) { const [x, y] = at([-9.4 + i * 3.8, 1.2]); stroke(K, [x, y, x + (i - 2.5) * 0.35, y + 1.8 + (i % 2)], 0.26, straw, i % 2 ? 1 : 3); }
  blob(K, at([-4.8, -0.6, -4.2, -5.6, -5.6, -10.4, -3, -12.4, 0.8, -9, 4, -5.4, 4.8, -0.4]), straw, { puff: 2 });
  r.poly(at([-4.7, -3.2, 4.4, -2.9, 4.9, -0.5, 0, 0.1, -4.9, -0.7]), band, { line: 1, lw: 0.25 });
  for (const q of [-2.6, 0.4, 2.6]) stroke(K, at([q, -4, q * 0.4 - 1, -8.6]), 0.17, dark, 1);
  r.poly(at([-0.4, -7.4, 2.8, -6.2, 1.9, -3.8, -1.2, -4.6]), r.m('#5a7aa0'), { lw: 0.25 }); stroke(K, at([-0.6, -6, 0.2, -5.6]), 0.14, K.m.eye, 3); stroke(K, at([1.8, -5.6, 2.8, -5.2]), 0.14, K.m.eye, 3);
  plume(K, ...(at([4, -2]) as [number, number]), -0.75 + sin(ph) * 0.08, 7, 2.4, r.m('#e8792e'), {});
}

/** Skarn wears the storm: breastplate runes, arcs between feathers, an orbiting charge. */
function skarnRegalia(K: MobKit, P: MP, by: number, ph: number, hx: number, hy: number) {
  const { r, m } = K, f = P.frame;
  blob(K, [3, by - 1, 10.6, by - 2.6, 11.6, by + 1.6, 7.6, by + 5.6, 4, by + 3], m.gold, { puff: 2 });
  blob(K, [5.4, by, 9.4, by - 0.8, 9.8, by + 1.6, 7.4, by + 3.6], m.glow, { line: 0, puff: 1 });
  bolt(K, 7.6, by - 0.4, 7.4, by + 3.2, 0.5, f, 3);
  r.tube(spline([hx - 5, hy + 3.4, hx - 1, hy + 5.2, hx + 3.4, hy + 4.4]), Array(13).fill(0.9), m.gold, {});
  if (!P.dead) { bolt(K, hx - 6 + sin(f * 2.1) * 3, hy - 12, hx - 12 + cos(f * 1.7) * 3, hy - 5.6, 0.4, f, 4); bolt(K, -9, by - 5, -15 - (f % 3), by + 1, 0.4, f + 1, 4); }
  void ph;
}

// ------------------------------------------------------------------ jelly
function jelly(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), a = P.atk, moon = K.id === 'moonlit_jelly', tide = !moon;
  const pu = P.dead ? P.dead * 1.6 : P.anim === 'attack' ? [0.4, 1.3, -1.3, -0.6, 0.3][P.frame] : sin(ph * (P.anim === 'walk' ? 2 : 1));
  const rx = (moon ? 12.6 : 13.6) * (1 + pu * 0.09), ry = (moon ? 14.5 : 11.6) * (1 - pu * 0.1);
  const by = (moon ? -27 : -23) + pu * 1.4 + P.dead * 12 - (P.anim === 'walk' ? Math.max(0, -pu) * 1.5 : 0);
  const drift = P.anim === 'walk' ? -3.4 : 0, floor = P.dead ? -1 : 0;
  const lim = (y: number) => (P.dead ? Math.min(y, floor - 0.4) : y);
  const tent = (x: number, len: number, w: number, k: number, mat: number, o: ShapeOpts = {}, reach = 0) => {
    const p: number[] = [], rr: number[] = [];
    for (let i = 0; i <= 5; i++) { const u = i / 5; p.push(x * (1 + u * 0.12 * (1 + pu)) + sin(ph + k - u * 4.2) * 2.3 * u + drift * u * u + reach * u * u * 15, lim(by + 1 + len * u * (1 - pu * 0.08) - reach * u * 7)); rr.push(w * (1 - u * 0.78)); }
    r.tube(spline(p), splineR(rr), mat, o); return p;
  };
  // far tentacles
  for (let i = 0; i < 4; i++) tent(-8 + i * 5.4, moon ? 21 : 15, 1.1, i * 1.7 + 2, m.sec, { bias: -0.15, lw: 0.25 });
  if (moon) {
    // long veil arms with moonlit hems
    for (const [x, k] of [[-3.6, 0], [3.4, 2.2], [0, 4]] as const) {
      const p = tent(x, 25, 2.9, k, m.ghost2, {}, a * (x > 0 ? 1 : 0.4));
      for (let i = 1; i < 5; i++) for (const s of [-1, 1]) r.ellipse(p[i * 2] + s * (2.4 - i * 0.3), p[i * 2 + 1], 1.5 - i * 0.14, 2, m.ghost2, { line: 1, lw: 0.18 });
      brush(K, p, 0.45, m.glow, 3);
    }
  } else for (const [x, k] of [[-4.4, 0], [0.4, 1.8], [5, 3.6]] as const) {
    const p = tent(x, 13, 2.5, k, m.prim, { lw: 0.3 }, a * (x > 0 ? 1 : 0.4));
    for (let i = 1; i < 5; i++) r.ellipse(p[i * 2], p[i * 2 + 1], 0.7, 0.55, m.glow, { line: -1 });
  }
  // bell underside, then the dome
  r.ellipse(0, by + 0.6, rx * 0.93, 3.6, m.dark, { bias: -0.15 });
  const g = r.newGroup(), n = moon ? 7 : 6;
  for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5; r.ellipse(u * rx * 1.82, by + 1.2 + cos(u * Math.PI) * 1.5, rx / n * 1.22, 2.3 + pu * 0.3, m.sec, { lw: 0.28 }); }
  const dome = moon ? [-rx, by + 0.6, -rx * 0.97, by - ry * 0.45, -rx * 0.6, by - ry * 0.9, 0, by - ry * 1.08, rx * 0.6, by - ry * 0.9, rx * 0.97, by - ry * 0.45, rx, by + 0.6, 0, by + 2.8]
    : [-rx * 1.02, by + 0.8, -rx, by - ry * 0.4, -rx * 0.62, by - ry * 0.88, 0, by - ry, rx * 0.62, by - ry * 0.88, rx, by - ry * 0.4, rx * 1.02, by + 0.8, 0, by + 2.8];
  blob(K, dome, m.ghost, { g, puff: 6 });
  // light held inside the bell
  r.glazeEllipse(0, by - ry * 0.35, rx * 0.95, ry * 0.75, K.r.mats[m.glow]!.ramp[3], moon ? 0.5 : 0.35, [g]);
  for (const s of [-1, 1]) brush(K, [s * rx * 0.3, by - ry * 0.94, s * rx * 0.62, by - ry * 0.55, s * rx * 0.72, by], 0.42, m.ghost, 3.3, { clip: m.ghost });
  brush(K, [-rx * 0.82, by - ry * 0.3, -rx * 0.68, by - ry * 0.62, -rx * 0.36, by - ry * 0.86], 1.35, m.eye, 4, { clip: m.ghost }); r.ellipse(-rx * 0.84, by - ry * 0.08, 0.75, 0.9, m.eye, { line: -1, level: 4 });
  // face
  const fy = by - (moon ? 4.2 : 3.4);
  eyePair(K, P, -1.4, fy, 7, 1.7, 2.3, { skin: m.ghost, far: 0.94 }); blush(K, -4, fy + 2.9, 1.5, 0.72); blush(K, 8, fy + 2.8, 1.35, 0.68); mouth(K, P, 2.2, fy + 2.9, 2);
  if (moon) {
    // crescent crest, halo of motes
    const mx = 1.2, my = by - ry * 0.8, c = arc(mx, my, 3.1, 3.1, 50, 310, 14), i2 = arc(mx + 1.4, my, 2.45, 2.45, 296, 64, 12);
    r.poly([...c, ...i2], r.m('#ffe07a', { spec: true }), { line: 1, lw: 0.22, puff: 1 });
    for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU + ph * 0.2, x = cos(q) * (rx + 4), y = by - ry * 0.55 + sin(q) * 4.6; if (Math.abs(cos(q)) > 0.72) twinkle(K, x, y - 3, 1.3 + sin(ph + i * 2) * 0.5, m.core); else r.ellipse(x, y - 6, 0.6, 0.6, m.glow, { line: -1, under: true }); }
  }
  if (tide) {
    // spots, and a starfish that never let go
    for (const [x, y, s] of [[-7.6, -3.4, 1.1], [8.8, -5.4, 1], [6, -8.8, 0.8]]) r.ellipse(x, by + y, s, s * 0.8, m.glow, { line: -1, clip: m.ghost });
    const star = r.m('#ff9a5c'), sx = -3.6, sy = by - ry * 0.98, p: number[] = [];
    for (let i = 0; i < 10; i++) { const q = -Math.PI / 2 - 0.25 + (i / 10) * TAU, l = i % 2 ? 1.9 : 4.6; p.push(sx + cos(q) * l, sy + sin(q) * l); }
    r.poly(spline(p, true, 4), star, { puff: 1.4 }); for (let i = 0; i < 5; i++) { const q = -Math.PI / 2 - 0.25 + (i / 5) * TAU; r.ellipse(sx + cos(q) * 2.2, sy + sin(q) * 2.2, 0.4, 0.4, star, { line: -1, level: 3.6 }); }
    if (!P.dead) { const f = P.frame; bolt(K, rx + 1, by - 5, rx + 4.4 + (f % 2), by - 1 + (f % 3), 0.42, f, 3); if (f % 2) bolt(K, -rx - 1, by - 8, -rx - 4, by - 12, 0.4, f, 3); }
  }
  if (a > 0.4) { const ex = moon ? 17 : 16, ey = by + 9; if (moon) { twinkle(K, ex, ey, 4.4 * a, m.core); r.ellipse(ex, ey, 1.6, 1.6, m.glow, { line: -1 }); } else for (let i = 0; i < 3; i++) bolt(K, 9, by + 6 + i * 2, ex + 3 - i, by + 3 + i * 6, 0.6, i, 4); }
}

// ------------------------------------------------------------------ serpent
interface Spine { p: number[]; r: number[]; n: number }
function spine(p: number[], r: number[]): Spine { const s = spline(p, false, 8); return { p: s, r: splineR(r, 8), n: s.length >> 1 }; }
/** Point, back-side normal and radius at u (0 tail .. 1 head). */
function at(s: Spine, u: number) {
  const i = Math.max(0, Math.min(s.n - 1.001, u * (s.n - 1))), k = Math.floor(i), f = i - k;
  const x0 = s.p[k * 2], y0 = s.p[k * 2 + 1], dx = s.p[k * 2 + 2] - x0, dy = s.p[k * 2 + 3] - y0, l = Math.hypot(dx, dy) || 1;
  return { x: x0 + dx * f, y: y0 + dy * f, nx: dy / l, ny: -dx / l, r: s.r[k] + (s.r[k + 1] - s.r[k]) * f };
}
/** Spined fin along the back between u0 and u1. */
function dorsal(K: MobKit, s: Spine, u0: number, u1: number, h: number, n: number, mat: number, ray: number, flow = 0, side = 1) {
  const top: number[] = [], base: number[] = [], rays: number[][] = [];
  for (let i = 0; i <= n * 2; i++) {
    const v = i / (n * 2), q = at(s, u0 + (u1 - u0) * v), e = Math.pow(sin((0.06 + v * 0.88) * Math.PI), 0.6) * h * (i % 2 ? 0.66 : 1), lean = -0.55 * e + flow * e;
    const tx = q.x + side * q.nx * (q.r + e) + q.ny * lean, ty = q.y + side * q.ny * (q.r + e) - q.nx * lean;
    top.push(tx, ty); base.unshift(q.x + side * q.nx * q.r * 0.3, q.y + side * q.ny * q.r * 0.3);
    if (i % 2 === 0) rays.push([q.x + side * q.nx * q.r * 0.9, q.y + side * q.ny * q.r * 0.9, tx, ty]);
  }
  K.r.poly([...spline(top, false, 3), ...base], mat, { puff: 1.6 });
  for (const q of rays) K.r.tube(q, [0.42, 0.16], ray, { line: -1 });
}
/** Belly band on the front side of the body. */
function belly(K: MobKit, s: Spine, u0: number, u1: number, mat: number, over: number, side = -1) {
  const p: number[] = [], rr: number[] = [], N = 26;
  for (let i = 0; i <= N; i++) { const q = at(s, u0 + ((u1 - u0) * i) / N); p.push(q.x + side * q.nx * q.r * 0.55, q.y + side * q.ny * q.r * 0.55); rr.push(q.r * 0.62 * Math.min(1, (0.6 + i) / (N * 0.3))); }
  K.r.tube(p, rr, mat, { clip: over, line: -1 });
  for (let i = 1; i < N; i++) { const q = at(s, u0 + ((u1 - u0) * i) / N); K.r.tube([q.x + side * q.nx * q.r * 0.05, q.y + side * q.ny * q.r * 0.05, q.x + side * q.nx * q.r, q.y + side * q.ny * q.r], [0.16, 0.22], mat, { clip: mat, line: -1, level: 1 }); }
}
/** Fan fin (cheek frills, flukes, pectorals). */
function fanFin(K: MobKit, x: number, y: number, a0: number, a1: number, len: number, n: number, mat: number, ray: number, o: Opt = {}) {
  const p = [x, y], rays: number[][] = [];
  for (let i = 0; i <= n * 2; i++) { const u = i / (n * 2), an = a0 + (a1 - a0) * u, l = len * (i % 2 ? 0.78 : 1) * (0.72 + 0.28 * sin(u * Math.PI)); p.push(x + cos(an) * l, y + sin(an) * l); if (i % 2 === 0) rays.push([x, y, x + cos(an) * l * 0.94, y + sin(an) * l * 0.94]); }
  K.r.poly([p[0], p[1], ...spline(p.slice(2), false, 4)], mat, { puff: 2, ...o });
  for (const q of rays) K.r.tube(q, [0.45, 0.15], ray, { line: -1, bias: o.bias });
}

function serpent(K: MobKit, P: MP) {
  const queen = K.id === 'nerissa', storm = K.id === 'coilthunder_serpent';
  if (queen) nerissa(K, P); else if (storm) coilthunder(K, P); else reef(K, P);
}

/** Head lunge of the serpents: [x, y] offset of the head this frame. */
function strike(P: MP, reach: number, drop: number): [number, number] {
  const f = beat<[number, number]>(P, [[-1, 0], [-6, -1], [reach, drop], [reach * 0.8, drop * 0.85], [2, 1]], [0, 0]);
  return P.dead ? [P.dead * 4, P.dead * 20] : P.anim === 'hit' ? [-3, 1] : f;
}

function reef(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), walk = P.anim === 'walk', a = P.atk, [lx, ly] = strike(P, 11, 13);
  const wv = (k: number) => sin(ph - k * 1.25) * (walk ? 2.1 : 0.55), sw = sin(ph) * 0.8;
  const hx = 12.5 + lx + sw * 0.5, hy = -30.5 + ly + sw * 0.6, flat = P.dead;
  const s = spine([-27, -9.5 + wv(0) * 1.6 + flat * 5, -22, -5 + wv(0.6), -16, -7.6 + wv(1.4) - (walk ? 1 : 0) + flat * 3, -9.5, -9.5 + wv(2.2) + flat * 4, -3.5, -5.2 + wv(3) * 0.4, 3.5, -5, 7.6 + lx * 0.25, -10.5 + ly * 0.2, 4 + lx * 0.3 - (lx < 0 ? -1 : 0), -19 + ly * 0.45, 5.4 + lx * 0.65, -27 + ly * 0.8, hx - 1, hy + 0.6],
    [0.9, 2.2, 3.4, 4.1, 4.6, 4.8, 4.7, 4.4, 4, 3.8]);
  const t = at(s, 0), g = r.newGroup();
  fanFin(K, t.x + 1.4, t.y + 0.6, Math.PI * 0.72, Math.PI * 1.5, 7.6, 3, m.acc, m.sec);
  dorsal(K, s, 0.14, 0.47, 4.8, 5, m.acc, m.sec, sin(ph) * 0.15); dorsal(K, s, 0.62, 0.95, 4.8, 5, m.acc, m.sec, sin(ph + 1) * 0.15);
  // far cheek frill
  fanFin(K, hx - 1.4, hy + 0.4, Math.PI * 1.02, Math.PI * 1.55, 8, 3, m.acc, m.sec, { bias: -0.2 });
  r.tube(s.p, s.r, m.prim, { g });
  // tiger-reef stripes and pale spots
  for (let i = 0; i < 9; i++) { if (i === 4 || i === 5) continue; const q = at(s, 0.14 + i * 0.095); r.tube([q.x + q.nx * q.r * 1.05, q.y + q.ny * q.r * 1.05, q.x + q.nx * q.r * 0.35 + q.ny * 0.9, q.y + q.ny * q.r * 0.35 - q.nx * 0.9, q.x - q.nx * q.r * 0.25, q.y - q.ny * q.r * 0.25], [1.25, 0.85, 0.15], m.dark, { clip: m.prim, line: -1 }); const e = at(s, 0.187 + i * 0.095); r.ellipse(e.x + e.nx * e.r * 0.4, e.y + e.ny * e.r * 0.4, 0.62, 0.62, m.glow, { clip: m.prim, line: -1 }); }
  belly(K, s, 0.1, 0.97, m.sec, m.prim);
  // head
  const an = (lx > 3 ? 0.18 : 0.05) + (lx < -3 ? -0.18 : 0), H = (p: number[]) => place(p, hx, hy, an), open = a > 0.4 ? 0.5 : 0.04;
  if (open > 0.2) blob(K, H([0, 1.4, 9, 1, 8, 5.4, 1, 4.4]), m.mouth, { line: -1, level: 1.7 });
  const J = (p: number[]) => H(place(p, 0, 1.6, open));
  blob(K, J([-3, 0.4, 3, 0.2, 9.6, 0.2, 9.8, 1.8, 5, 3.2, -1.6, 3]), m.sec, { puff: 1.6 });
  blob(K, H([-6, 0.6, -4.6, -4.4, 0.6, -6, 5.4, -4, 9.6, -2.6, 11.4, -0.4, 10, 1.7, 4, 2, -1.4, 3.2, -5, 3.4]), m.prim, { g, puff: 3.4 });
  for (const [u, v, w] of [[-2, -4.6, 1], [1.6, -4.9, 0.8]]) { const [x, y] = H([u, v]); r.ellipse(x, y, w * 1.4, w * 0.8, m.dark, { clip: m.prim, line: -1 }); }
  if (open > 0.2) { for (const u of [5, 8.4]) { const [x, y] = H([u, 1.4]); fang(K, x, y, 1.2, 2.2, true); } const [x, y] = J([7.6, 0.6]); fang(K, x, y, 1, 1.4, false); } else { const [x, y] = H([7.6, 1.5]); fang(K, x, y, 1, 1.5, true); brush(K, H([1.4, 2.2, 5, 2, 9.8, 1.4]), 0.28, m.ink, 1); }
  { const [x, y] = H([9.6, -1.4]); r.ellipse(x, y, 0.5, 0.35, m.ink, FLAT(1)); }
  { const [x, y] = H([3, -1.7]); sideEye(K, P, x, y, 1.9, 1.95, { style: 'white', skin: m.prim, slit: true, lid: 0.22 }); }
  { const [x, y] = H([-2.6, 0.8]); fanFin(K, x, y, Math.PI * 0.72, Math.PI * 1.36 + a * 0.2, 8.4, 3, m.acc, m.sec); }
  { const [x, y] = H([-0.6, -5.4]); for (let i = 0; i < 3; i++) plume(K, x - i * 1.6, y + i * 0.4, -2.05 - i * 0.22 + sin(ph + i) * 0.06, 6.4 - i, 2.2, m.acc, { lw: 0.3 }); }
}

function coilthunder(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), walk = P.anim === 'walk', a = P.atk, [lx, ly] = strike(P, 13, 12), sw = sin(ph);
  const c = P.dead * 3, cx = -4 + (walk ? sin(ph) * 1.4 : 0), hx = 8 + lx + sw * 0.6, hy = -32 + ly + sw * 0.5;
  const zig = (s: Spine, u0: number, u1: number, n: number) => { const p: number[] = []; for (let i = 0; i <= n; i++) { const q = at(s, u0 + ((u1 - u0) * i) / n), o = (i % 2 ? 0.62 : -0.05) * q.r; p.push(q.x + q.nx * o, q.y + q.ny * o); } r.tube(p, Array(n + 1).fill(0.62), m.glow, { line: -1 }); r.tube(p, Array(n + 1).fill(0.26), m.core, { line: -1 }); };
  // rattle: a stack of storm-glass beads
  const tw = sin(ph * (walk || a ? 3 : 1)) * 1.3, tail = spine([cx - 8, -3.6, cx - 15, -3.4, cx - 19.6, -7, cx - 19 + tw * 0.4, -14 + c * 2, cx - 17 + tw, -19 + c * 3], [3.6, 3.1, 2.3, 1.8, 1.5]);
  r.tube(tail.p, tail.r, m.prim, {}); belly(K, tail, 0.3, 1, m.sec, m.prim, 1);
  { const e = at(tail, 1); for (let i = 0; i < 4; i++) { const x = e.x + tw * i * 0.35 + i * 0.5, y = e.y - 1.2 - i * 2.2; r.ellipse(x, y, 2.3 - i * 0.32, 1.5, i === 3 ? m.glow : m.gold, { lw: 0.3 }); } if (!P.dead) bolt(K, e.x + 2 + tw, e.y - 8, e.x + 6 + tw, e.y - 13, 0.45, P.frame, 3); }
  // coils, back to front
  const ring = (x: number, y: number, rx: number, ry: number, w: number, a0: number, a1: number) => { const p = arc(x, y, rx, ry, a0, a1, 7), s = spine(p, p.filter((_, i) => i % 2 === 0).map(() => w)); r.tube(s.p, s.r, m.prim, {}); return s; };
  const br = walk ? Math.abs(sw) : sw * 0.4, u1 = -11.4 + c * 1.4 - br * 0.5;
  ring(cx, u1 - 1, 9, 3, 3.9, 180, 360);
  // neck rises out of the coil, hood spread behind it
  const s = spine([cx + 3, u1 - 1, cx + 1 + lx * 0.1, u1 - 7 + ly * 0.1, cx + 3 + lx * 0.45, -26 + ly * 0.62, hx - 2, hy + 2], [4.2, 4, 3.6, 3.4]);
  const q = at(s, 0.72), ha = Math.atan2(-q.nx, q.ny) * 0 + (lx > 3 ? 0.75 : lx < -3 ? -0.2 : 0.06), hs = 1 + (P.anim === 'attack' && P.frame < 2 ? 0.12 : 0) - P.dead * 0.3;
  const hood = (p: number[], k = 1) => place(p, q.x, q.y, ha, hs * k);
  blob(K, hood([0, -9.5, -6.4, -8, -10.6, -1.6, -8.4, 5, -3.6, 9.6, 0, 11, 4, 9, 7.8, 4.4, 9.2, -1.6, 5.6, -8]), m.prim, { puff: 4 });
  blob(K, hood([0, -8, -5, -6.4, -8.4, -1.2, -6.4, 4, -2.6, 8, 0, 9, 3, 7.6, 6, 3.8, 7, -1.2, 4.4, -6.6]), m.dark, { line: -1, puff: 3 });
  for (const d of [-1, 1]) { const z = hood([d * 6.6, -4.4, d * 3.6, -1.6, d * 5.6, 0.2, d * 2.4, 5]); r.tube(z, [0.3, 0.75, 0.75, 0.2], m.glow, { line: -1 }); r.tube(z, [0.12, 0.34, 0.34, 0.1], m.core, { line: -1 }); }
  r.tube(s.p, s.r.map((v) => v * 0.9), m.prim, {}); belly(K, s, 0.02, 1, m.sec, m.prim);
  const s1 = ring(cx, u1, 9.4, 3.4, 4, 0, 180); zig(s1, 0.08, 0.92, 9);
  ring(cx, -5.4 + c * 0.3, 14, 1.2, 4.6, 180, 200); const s2 = ring(cx, -5.2 + c * 0.3, 14 + br * 0.6, 1.4, 4.7, 0, 180); zig(s2, 0.06, 0.94, 13);
  brush(K, [cx - 10, -8.6, cx - 3, -7.6, cx + 5, -7.8], 0.5, m.prim, 3.5, { clip: m.prim });
  // head
  const an = (lx > 3 ? 0.22 : 0.02) + (lx < -3 ? -0.2 : 0), H = (p: number[]) => place(p, hx, hy, an), open = a > 0.4 ? 0.62 : 0.03, J = (p: number[]) => H(place(p, -1, 1.6, open)), g = r.newGroup();
  if (open > 0.2) blob(K, H([-1, 1, 9.4, 1, 7.4, 6, 0, 4.6]), m.mouth, { line: -1, level: 1.7 });
  blob(K, J([-3, 0, 4, 0.2, 10, 0, 10, 1.8, 4, 3.2, -2, 2.8]), m.sec, { puff: 1.4 });
  blob(K, H([-6.6, 0, -5, -4.6, 0, -5.6, 5, -4, 10, -1.8, 11.2, 0.2, 9, 1.8, 2, 2, -4.6, 3]), m.prim, { g, puff: 3 });
  // horn-rods, one arc between them
  const rod = (u: number, v: number, l: number, k: number) => { const [x, y] = H([u, v]); tubeS(K, [x, y, x - l * 0.5, y - l * 0.55, x - l * 0.62, y - l], [1.35, 1, 0.35], m.gold, { lw: 0.3 }); r3(K, x - l * 0.62, y - l, 0.95, m.glow); void k; return [x - l * 0.62, y - l]; };
  const r1 = rod(1.6, -4.6, 7, 0), r2 = rod(-3.4, -4, 7.6, 1); if (!P.dead) bolt(K, r1[0], r1[1], r2[0], r2[1], 0.42, P.frame, 3);
  if (open > 0.2) { for (const u of [6, 8.8]) { const [x, y] = H([u, 1.2]); fang(K, x, y, 1.3, 3.2, true); } } else { brush(K, H([1, 2, 5, 1.8, 10, 1]), 0.3, m.ink, 1); const tn = P.frame % 2 ? 1 : 0; if (!calmHit(P)) tubeS(K, [...H([10.4, 1.2]), ...H([12.8, 1.8 + tn * 0.5]), ...H([14.6, 0.9 + tn])], [0.4, 0.35, 0.15], m.tongue, { line: -1 }); }
  { const [x, y] = H([3.4, -1.7]); sideEye(K, P, x, y, 1.9, 1.6, { style: 'white', fierce: true, slit: true, glow: true, skin: m.prim }); }
  tubeS(K, H([0.4, -4, 3.6, -3.6, 6.8, -2]), [0.6, 0.9, 0.4], m.prim, { bias: 0.12, lw: 0.3 });
  { const [x, y] = H([9.4, -0.9]); r.ellipse(x, y, 0.5, 0.35, m.ink, FLAT(1)); }
}

function nerissa(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), walk = P.anim === 'walk', a = P.atk, [lx, ly] = strike(P, 9, 13), sw = sin(ph);
  r.setT({ ox: r.T.ox + 3 * K.s }); // her coils sit left of the head: centre the whole
  const veil = r.m('#f2a6c8'), veilD = r.m('#c86aa8'), pearl = r.m('#fff4ee', { spec: true, contrast: 0.6 }), wv = (k: number) => sin(ph - k) * (walk ? 1.6 : 0.6), dd = P.dead;
  const hx = 8.5 + lx + sw * 0.7, hy = -40.5 + ly + sw * 0.5 + dd * 8;
  // tail: rises behind, ending in a great silk fluke
  const low = spine([-21 + wv(0), -28 + dd * 16, -24.6 + wv(0.6), -19 + dd * 10, -20.6, -10 + wv(1.2) * 0.4, -10.5, -5.7 + wv(2) * 0.3, 2, -5.6, 12.6, -8.6 + wv(3) * 0.2, 13, -14], [0.9, 2.1, 3.6, 4.6, 4.9, 4.7, 4.4]);
  const high = spine([14.6, -9.6, 11.4 + lx * 0.1, -15 + dd * 3, 2.6 + lx * 0.12, -16.6 + dd * 4, -4.6 + lx * 0.2, -21.4 + ly * 0.12 + dd * 6, -5.4 + lx * 0.35 + sw * 0.5, -29 + ly * 0.45 + dd * 8, -0.5 + lx * 0.75 + sw * 0.6, -36 + ly * 0.8 + dd * 8, hx - 1.4, hy + 0.8], [4.4, 4.3, 4.3, 4.2, 3.7, 3.2, 3]);
  const t = at(low, 0);
  fanFin(K, t.x + 0.4, t.y + 1.4, Math.PI * 1.02, Math.PI * 1.46, 14 + sw, 4, m.acc, m.sec); fanFin(K, t.x + 0.4, t.y + 1.4, Math.PI * 1.5, Math.PI * 1.9, 12 - sw, 3, veil, m.sec);
  // mane: long silk fins streaming from the crown
  const mane = (k: number, len: number, w: number, mat: number, up: number) => { const x0 = hx - 3 - k * 0.5, y0 = hy - 3 + k * 1.7, b = -a * 3; tubeS(K, [x0, y0, x0 - len * 0.34, y0 - up + sin(ph + k) * 0.8, x0 - len * 0.72 + b, y0 + 1.5 - up * 0.4 + sin(ph + k - 1.2) * 1.7, x0 - len + b, y0 + 6.5 + sin(ph + k - 2.4) * 2.6], [w * 0.45, w, w * 0.75, 0.2], mat, { lw: 0.32 }); };
  mane(0, 23, 2.1, veilD, 6.5); mane(1, 25, 2.5, m.acc, 4.6); mane(3, 21, 2.2, veilD, 2);
  // cape of pectoral fins
  const pq = at(high, 0.5), ps = 1 + a * 0.12;
  fanFin(K, pq.x + 2, pq.y - 2, -0.15 - a * 0.3, -1.25 - a * 0.3, 14.5 * ps, 4, veilD, m.sec, { bias: -0.12 });
  dorsal(K, high, 0.3, 0.93, 3.6, 7, m.acc, m.sec, sw * 0.12);
  r.tube(high.p, high.r, m.prim, {});
  const scales = (s: Spine, u0: number, u1: number, n: number) => { for (let i = 0; i <= n; i++) { const q = at(s, u0 + ((u1 - u0) * i) / n), o = i % 2 ? 0.62 : 0.24; const x = q.x + q.nx * q.r * o, y = q.y + q.ny * q.r * o; r.ellipse(x, y, 1.05, 0.85, m.prim, { clip: m.prim, line: -1, level: 3.3 }); r.ellipse(x + 0.25, y + 0.3, 0.95, 0.75, m.prim, { clip: m.prim, line: -1, level: 2.1 }); } };
  scales(high, 0.12, 0.9, 20); belly(K, high, 0.16, 1, m.sec, m.prim);
  dorsal(K, low, 0.1, 0.62, 3.8, 7, m.acc, m.sec, sw * 0.12);
  r.tube(low.p, low.r, m.prim, {}); scales(low, 0.12, 0.92, 26); belly(K, low, 0.08, 0.95, m.sec, m.prim);
  fanFin(K, pq.x - 1.5, pq.y + 0.5, Math.PI * 0.86 + a * 0.35, Math.PI * 1.36 + a * 0.4, 15.5 * ps, 5, veil, m.sec); r3(K, pq.x - 1.3, pq.y + 0.4, 1.5, pearl);
  // pearl collar
  for (const [u, k] of [[0.71, 1]]) for (let i = 0; i < 7; i++) { const q = at(high, u), o = (i / 6) * 2 - 1, bow = -(1 - o * o) * 1.9; r3(K, q.x + q.nx * q.r * o * 1.02 + q.ny * bow, q.y + q.ny * q.r * o * 1.02 - q.nx * bow, (0.72 + (1 - Math.abs(o)) * 0.6) * k, i === 3 ? m.glow : pearl); }
  // head: fine-boned, crowned with fin spines and pearls
  const an = lx > 3 ? 0.26 : lx < -3 ? -0.14 : 0.1, H = (p: number[]) => place(p, hx, hy, an), open = a > 0.4 ? 0.5 : 0.02, J = (p: number[]) => H(place(p, 0, 1.5, open)), g = r.newGroup();
  const tiara = [[-3.6, -3.4, -2.35, 8], [-1.8, -4.4, -2.02, 10.4], [0.4, -4.8, -1.72, 12], [2.2, -4.2, -1.42, 8.6], [3.6, -3.4, -1.12, 5.4]];
  { const p = [...H([-4.4, -1.6])]; tiara.forEach(([u, v, q, l], i) => { const [x, y] = H([u, v]); p.push(x + cos(q + an) * l, y + sin(q + an) * l); if (i < 4) { const [x2, y2] = H([u + 1, v - 3]); p.push(x2, y2); } }); p.push(...H([4.4, -2])); r.poly(p, veil, { puff: 1.4 }); }
  for (const [u, v, q, l] of tiara) { const [x, y] = H([u, v]); r.tube([x, y, x + cos(q + an) * l, y + sin(q + an) * l], [0.85, 0.35], m.gold, { lw: 0.25 }); r3(K, x + cos(q + an) * l, y + sin(q + an) * l, l > 11 ? 1.35 : 0.95, l > 11 ? m.glow : pearl); }
  if (open > 0.2) blob(K, H([0, 1, 9.6, 0.8, 8, 5, 1, 4]), m.mouth, { line: -1, level: 1.7 });
  blob(K, J([-3, 0, 4, 0, 10, -0.2, 10.4, 1, 5, 2.4, -1.6, 2.6]), m.sec, { puff: 1.2 });
  blob(K, H([-5.4, 0.8, -4.6, -3.6, 0, -5.2, 4, -4, 8, -1.8, 12, -0.8, 12, 0.8, 8, 1.6, 2, 1.8, -3.6, 3.2]), m.prim, { g, puff: 3 });
  blob(K, H([5, -0.6, 9, -1, 12, -0.6, 12, 1, 6, 1.6]), m.belly, { clip: m.prim, line: -1, puff: 1 });
  if (open > 0.2) for (const u of [6.4, 9.6]) { const [x, y] = H([u, 1]); fang(K, x, y, 1, 2, true); } else brush(K, H([2.4, 1.9, 6, 1.5, 9, 1.3, 11.4, 0.5]), 0.26, m.ink, 1);
  { const [x, y] = H([10.6, -0.6]); r.ellipse(x, y, 0.45, 0.28, m.ink, FLAT(1)); }
  { const [x, y] = H([3.4, -1.3]); sideEye(K, P, x, y, 2.15, 1.85, { style: 'white', fierce: true, slit: true, skin: m.prim }); if (!calmHit(P)) { for (let i = 0; i < 3; i++) stroke(K, [x - 1.8 + i * 0.3, y - 1 - i * 0.5, x - 3.6 + i * 0.6, y - 1.7 - i * 0.8], 0.22, m.ink); stroke(K, H([1.6, 1, 0.6, 2.2]), 0.3, m.glow, 2); } }
  { const [x, y] = H([4.4, -4]); r3(K, x, y, 1.15, pearl); }
  { const [x, y] = H([-3, 0.6]); fanFin(K, x, y, Math.PI * 0.7, Math.PI * 1.24 + a * 0.2, 9.4, 3, m.acc, m.sec); r3(K, x, y, 1.1, pearl); }
  mane(2, 17, 1.7, veil, 5.4);
  // drops of the tide she carries
  for (let i = 0; i < 4; i++) { const u = (P.t + i / 4) % 1, x = -14 + i * 9; if (!dd) { r.ellipse(x + sin(u * 5 + i) * 1.4, -12 - u * 22, 0.9 * (1 - u * 0.5), 1 * (1 - u * 0.5), m.shine, { under: true }); } }
}

// ------------------------------------------------------------------ treant
function leafSpray(K: MobKit, cx: number, cy: number, rx: number, ry: number, n: number, seed: number, mats: number[], lw = 0.2) {
  for (let i = 0; i < n; i++) { const q = i * 2.399 + seed, d = Math.sqrt((i + 0.5) / n); plume(K, cx + cos(q) * rx * d, cy + sin(q) * ry * d, q * 1.7, 3.6, 2.1, mats[i % mats.length], { lw, line: 1 }); }
}

function treant(K: MobKit, P: MP) {
  const { r, m } = K, ph = phase(P), walk = P.anim === 'walk', pine = K.id === 'cloudpine_treant', a = P.atk;
  const by = P.bob * 0.35 + P.dead * 9 + beat(P, [0, 2, -0.6, 0.6, 0], 0), sway = sin(ph) * (pine ? 0.9 : 0.6);
  // root legs: heavy stomps
  const leg = (x: number, far: boolean, p0: number) => {
    const s = walk ? sin(ph + p0) * 4.4 : beat(P, [0, far ? 0 : -2, far ? -1 : 3.4, far ? -1 : 3, 0], 0), lift = walk ? Math.max(0, cos(ph + p0)) * 4.6 : beat(P, [0, far ? 0 : 5, 0, 0, 0], 0), bias = far ? -0.2 : 0, g = r.newGroup(), fy = -3.6 - lift, mm = far ? m.dark : m.prim;
    tubeS(K, [x, -13 + by, x + s * 0.6 + 0.6, -7.5 - lift * 0.6 + by * 0.4, x + s, fy], [5, 3.9, 3.9], mm, { g, bias });
    for (const [tx, l] of [[-1, 4.8], [0.25, 3.2], [1, 6.6]]) tubeS(K, [x + s, fy, x + s + tx * l * 0.7, fy + 1.4, x + s + tx * l, fy + 2.7], [2.8, 2, 0.6], mm, { g, bias });
    brush(K, [x - 1 + s * 0.3, -11 + by * 0.6, x - 0.4 + s * 0.6, -7 - lift * 0.5, x - 1.4 + s, fy], 0.36, mm, 1);
  };
  leg(-5.6, true, Math.PI);
  // the far arm (screen right, behind the trunk) does the swinging; the near one hangs beside the face
  const arm = (far: boolean) => {
    const d = far ? 1 : -1, sx = d * (far ? 8.6 : 10.4) + (pine ? 1 : 0), sy = -27 + by;
    const th = P.anim === 'attack' ? (far ? [0.9, 2.35, 1.25, 0.95, 0.6] : [0.6, 1.05, 0.2, 0.3, 0.5])[P.frame] : P.dead ? 0.35 : 0.52 + (walk ? sin(ph + (far ? 0 : Math.PI)) * 0.36 : sway * 0.06);
    // th: 0 hangs down, grows outward, past 90 degrees it is raised
    const ex = sx + d * (1.4 + sin(th) * 9), ey = sy + cos(th) * 8, t2 = th * 1.12 + (th > 2 ? 0.1 : -0.25), hx = ex + d * sin(t2) * 10, hy = ey + cos(t2) * 9.6;
    const g = r.newGroup(), bias = far ? -0.1 : 0, mm = m.prim, fa = Math.atan2(hy - ey, hx - ex);
    if (pine) { for (let i = 0; i < 7; i++) plume(K, ex + (hx - ex) * (0.1 + i * 0.12), ey + (hy - ey) * (0.1 + i * 0.12), fa + d * (1.9 + (i % 2) * 0.5), 8 - i * 0.3, 2.1, m.sec, { bias: bias - 0.05, lw: 0.25 }); }
    tubeS(K, [sx - d * (far ? 2 : 0.4), sy, ex, ey, hx, hy], [3.4, 2.7, 2.7], mm, { g, bias });
    for (const q of [-0.75, 0.05, 0.8]) tubeS(K, [hx, hy, hx + cos(fa + q) * 3.4, hy + sin(fa + q) * 3.4, hx + cos(fa + q * 0.55) * 6.2, hy + sin(fa + q * 0.55) * 6.2], [1.9, 1.3, 0.4], mm, { g, bias });
    brush(K, [sx, sy + 0.4, ex - 0.4, ey, hx, hy], 0.36, mm, 1);
    // knuckle foliage
    if (!pine) { blob(K, lobes(sx + d * 1.6, sy - 1.6, 5, 4, 6, 0.2, 1), far ? m.sec : m.acc, { bias, puff: 2 }); leafSpray(K, sx + d, sy - 1.6, 4, 3, 5, d + 3, [m.sec, m.acc]); tubeS(K, [ex, ey, ex + d * 2.4, ey - 3, ex + d * 3, ey - 5], [1, 0.7, 0.3], mm, { bias }); plume(K, ex + d * 3, ey - 4.6, -1.6 + d * 0.6, 4.4, 2.6, m.sec, { bias }); plume(K, ex + d * 2.6, ey - 4, -1.6 - d * 0.7, 3.8, 2.2, m.acc, { bias }); }
    else for (let i = 0; i < 5; i++) plume(K, sx - d + i * d * 1.1, sy - 2 + Math.abs(i - 2) * 0.5, Math.PI - 0.5 + i * 0.12, 7.5, 2.1, m.sec, { bias: bias + (i % 2) * 0.1, lw: 0.26 });
  };
  arm(true);
  if (!pine) { // back foliage
    const cy = -47 + by; blob(K, lobes(-1 + sway * 0.6, cy + 1, 23, 13.6, 13, 0.14, sway * 0.1), m.dark, { bias: -0.05, puff: 5 }); blob(K, lobes(-1 + sway * 0.6, cy + 1, 22, 12.6, 12, 0.16, 0.6 + sway * 0.1), m.sec, { bias: -0.2, puff: 5, line: -1 });
  } else pineTop(K, P, by, sway, ph, true);
  // trunk
  const lean = pine ? 1 : 0;
  blob(K, [-10.6, -10 + by, -9.6, -18 + by, -9 + lean, -27 + by, -10 + lean, -37 + by, -5 + lean, -42 + by, 5 + lean, -42 + by, 10 + lean, -37 + by, 9.4 + lean, -27 + by, 10, -18 + by, 10.8, -10 + by, 4, -7 + by, -5, -7 + by], m.prim, { puff: 6 });
  for (const [x, y, l, b] of [[-7.4, -20, 12, 0.6], [-4.6, -13, 7, -0.4], [7.6, -19, 9, -0.5], [4, -12, 6, 0.4], [-6.6, -33, 6, -0.4]]) brush(K, [x, y + by + l / 2, x + b, y + by, x - b * 0.6, y + by - l / 2], 0.5, m.prim, 1, { clip: m.prim });
  for (const [x, y, l] of [[-8, -24, 9], [6, -14, 6]]) brush(K, [x, y + by + l / 2, x + 0.6, y + by, x, y + by - l / 2], 0.45, m.prim, 3.4, { clip: m.prim });
  leg(5.8, false, 0);
  // face carved by weather
  const fy = -30 + by, mood = moodOf(K, P, pine);
  for (const k of [0, 1]) {
    const x = k ? 7 : -1.6, w = k ? 0.88 : 1;
    r.ellipse(x, fy, 3.2 * w, 3, m.ink, { line: -1, level: 1.3 });
    if (mood === 'hurt' || mood === 'dead') { r.ellipse(x, fy, 2.6 * w, 2.3, m.prim, { line: -1 }); sideEye(K, P, x, fy, k ? -1.6 : 1.6, 1.5); }
    else { r.ellipse(x + 0.3, fy + 0.2, 1.9 * w, mood === 'angry' ? 1.6 : 1.9, m.glow, { line: -1 }); r.ellipse(x + 0.6, fy + 0.3, 0.8, 1.05, m.ink, FLAT(1)); r.ellipse(x - 0.2, fy - 0.5, 0.5, 0.45, m.eye, FLAT(4)); }
  }
  tubeS(K, [2.6, fy - 1, 4.2, fy + 2.4, 5.2, fy + 4], [1.2, 1.7, 1.5], m.prim, { bias: 0.08 }); // knot nose
  const open = a > 0.4;
  r.ellipse(3, fy + 8, 3.6, open ? 3 : 1.1, m.ink, FLAT(1)); if (open) r.ellipse(3, fy + 8.5, 2.9, 2.1, m.mouth, FLAT(1.8));
  if (!pine) {
    // brows, moustache and beard of leaves
    for (const k of [0, 1]) { const x = k ? 7 : -1.6, d = k ? -1 : 1, t = mood === 'angry' ? 0.45 : 0.05; for (let i = 0; i < 3; i++) plume(K, x + d * (2.6 - i * 1.5), fy - 3.4 + (d * (d * (1 - i))) * t * 1.6, d > 0 ? Math.PI + 0.35 - i * 0.15 : -0.35 + i * 0.15, 5, 2.4, i % 2 ? m.acc : m.sec, { lw: 0.25 }); }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) { const x = 3 + (i - (4 - row) / 2) * 3; plume(K, x, fy + 9.4 + row * 2.4 + (open ? 1.4 : 0), Math.PI / 2 + (i - (4 - row) / 2) * -0.16 + sway * 0.06, 6.4, 3.2, (i + row) % 3 === 0 ? m.acc : (i + row) % 3 === 1 ? m.sec : r.m('#b8402a'), { lw: 0.25 }); }
    for (const d of [-1, 1]) for (let i = 0; i < 2; i++) plume(K, 3 + d * 0.8, fy + 6.4 + i * 0.8, d > 0 ? 0.35 + i * 0.25 : Math.PI - 0.35 - i * 0.25, 7 - i, 2.8, i ? m.sec : m.acc, { lw: 0.25 });
    // amber heart in a hollow
    const ax = -6.2, ay = -17 + by; r.ellipse(ax, ay, 2.9, 3.8, m.ink, { line: -1, level: 1.3 }); blob(K, [ax - 1.9, ay, ax - 0.4, ay - 2.8, ax + 1.6, ay - 0.4, ax + 1.1, ay + 2.6, ax - 1.1, ay + 2.6], m.glow, { line: -1, puff: 1 }); r.ellipse(ax - 0.4, ay - 0.6, 0.6, 1, m.core, { line: -1 });
    tubeS(K, [ax + 0.8, ay + 3, ax + 1, ay + 5.4, ax + 0.7, ay + 7], [0.6, 0.5, 0.75], m.glow, { line: -1 });
    // shelf mushrooms
    const cap = r.m('#e8d0a8'); for (const [x, y, s] of [[9.6, -15, 1], [10, -19, 0.72]]) { r.ellipse(x + s, y + by, 3 * s, 1.6 * s, cap, { keep: (_x, ly) => ly < y + by + 0.4 }); r.ellipse(x + s, y + by + 0.3, 2.5 * s, 0.5 * s, cap, { line: -1, level: 1 }); }
    // crown of autumn
    const cy = -47 + by, sx = sway, red = r.m('#c8482a');
    for (const [x, y, w, h, n, mt, s] of [[-13, 2, 10, 8, 8, m.sec, 0], [13.4, 2, 9.6, 7.6, 8, red, 1], [-6, -5, 12, 9, 9, red, 2], [8, -6, 11, 8.6, 9, m.sec, 0.4], [0.6, -9, 10.6, 7.6, 8, m.acc, 1.4], [-3, 1.4, 9, 5.4, 8, m.acc, 0.8], [6.6, 2.2, 8, 4.8, 7, m.sec, 0.2]] as const) { const x2 = x + sx * (1 - y * 0.05); blob(K, lobes(x2, cy + y, w, h, n, 0.2, s), mt, { puff: 3.6, lw: 0.3 }); leafSpray(K, x2, cy + y - 0.6, w * 0.72, h * 0.66, 7, s * 5 + x, [m.sec, m.acc, red], 0.16); }
    tubeS(K, [-9, cy - 6, -13, cy - 12, -18, cy - 13], [1.5, 1.1, 0.4], m.prim, { under: true });
    // leaves let go
    for (let i = 0; i < 4; i++) { const u = (P.t + i * 0.27) % 1; plume(K, -19 + i * 13 + sin(u * 7 + i) * 2, cy + 10 + u * 26, u * 5 + i, 3, 1.8, i % 2 ? m.acc : red, { under: true, line: -1 }); }
  } else {
    // cloud beard, then the hood of needles
    const cl = r.m('#eef6ff', { contrast: 0.7 }), by2 = fy + 11.5 + (open ? 1.6 : 0);
    blob(K, lobes(3 + sway * 0.4, by2 + 2.4, 8.6, 5.4, 7, 0.2, sway * 0.2), cl, { puff: 3 }); blob(K, lobes(1.4 + sway, by2 + 7, 5.6, 3.8, 6, 0.2, 0.5), cl, { puff: 2.4, lw: 0.25 }); blob(K, lobes(7 - sway * 0.5, by2 + 1, 4.2, 3, 5, 0.2, 0.9), cl, { puff: 2, lw: 0.25 });
    for (const d of [-1, 1]) blob(K, lobes(3 + d * 4, fy + 6.2, 4.4, 2, 5, 0.16, d), cl, { puff: 1.4, lw: 0.25 });
    pineTop(K, P, by, sway, ph, false);
  }
  arm(false);
  if (P.anim === 'attack' && P.frame === 2) { // stomp dust / thrown leaves
    for (let i = 0; i < 4; i++) { if (pine) blob(K, lobes(16 + i * 4, -2 - (i % 2) * 2, 2.6, 1.8, 5, 0.2, i), m.ghost2, { puff: 1 }); else plume(K, 17 + i * 3, -6 - (i * 7) % 11, i * 1.4, 3.4, 2, i % 2 ? m.acc : m.sec, { line: -1 }); }
  }
}

/** Storm-combed needle tiers of the cloudpine: everything streams toward -x. */
function pineTop(K: MobKit, P: MP, by: number, sway: number, ph: number, back: boolean) {
  const { r, m } = K, needle = r.m('#4fa88a'), snow = r.m('#f0f8ff', { contrast: 0.6 }), g = r.newGroup();
  const tier = (x: number, y: number, w: number, n: number, mat: number, bias: number) => {
    n = Math.round(n * 1.5);
    for (let i = 0; i < n; i++) { const u = i / (n - 1), q = -0.15 + u * 0.75; plume(K, x + (0.5 - u) * w * 0.9, y - 1.4 + Math.abs(u - 0.4) * 2.4, Math.PI - q - 0.1 + sin(ph + i * 0.7) * 0.05 - (1 - u) * 1.35, 11 + u * 5 + (i % 2) * 2.4, 2.7, i % 4 === 1 ? needle : mat, { bias: bias + (i % 3) * 0.06, lw: 0.26, bend: 1.2 }); }
  };
  if (back) { tier(1, -42 + by, 24, 9, m.sec, -0.28); return; }
  const lx = sway * 0.8;
  tubeS(K, [1, -40 + by, -0.5 + lx * 0.4, -52 + by, -6 + lx, -60 + by, -14 + lx * 1.6, -64 + by], [4, 2.6, 1.7, 0.5], m.prim, { g });
  for (const [x, y, w, n] of [[1.5, -40.5, 25, 10], [0, -47.5, 18, 8], [-3.4, -54, 12, 6], [-8, -59.6, 7, 5]]) {
    tier(x + lx * (1 - (y + 40) * 0.05), y + by, w, n, m.sec, 0);
    const sx = x + lx * (1 - (y + 40) * 0.05); blob(K, lobes(sx - w * 0.02, y - 1.4 + by, w * 0.4, 2, 6, 0.18, w), snow, { puff: 1.2, lw: 0.25 });
  }
  for (const [x, y] of [[9.6, -36], [-7.6, -37.4]]) { r.ellipse(x + lx, y + by, 1.7, 2.5, m.wood, {}); for (let i = 0; i < 2; i++) stroke(K, arc(x + lx, y + by - 0.6 + i * 1.6, 1.3, 0.8, 20, 160, 3), 0.2, m.wood, 1); }
  // wind made visible
  for (let i = 0; i < 2; i++) { const u = (P.t + i * 0.5) % 1; brush(K, [18 - u * 12, -50 + i * 11 + by, 10 - u * 12, -52 + i * 11 + by, 2 - u * 14, -50 + i * 11 + by], 0.45, m.shine, 3, { under: true }); }
}

/** Markings are painted onto bodies without rubbing out their contour lines. */
const inked = (fn: ShapeFn): ShapeFn => (K, P) => { K.r.keepInk = true; fn(K, P); };

export const WILD_SHAPES: Record<WildShape, ShapeFn> = {
  fox: inked(fox), crab: inked(crab), bird: inked(bird), jelly: inked(jelly), serpent: inked(serpent), treant: inked(treant),
};
