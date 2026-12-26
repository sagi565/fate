// ---------------------------------------------------------------------------
// Design v3 gear layer: everything rank/theme-driven that sits ON TOP of the
// outfit — belts and pouches, chest straps / plates / corsets, coat tails,
// tassets and tabards, shoulder pieces, vambraces, greaves, back pieces
// (wings, energy wings, halo ring, banner, ribbons), hair ornaments, earrings.
// All coordinates are relative to the skeleton (S.*) and kit.body sizes so the
// gear follows any body proportions.
// ---------------------------------------------------------------------------
import { rng } from '../../core/rng';
import type { Ctx, V2, Side } from '../ctx';
import { lockPts as lockPts0, starPts, rad, flow, panel, streamer, crease } from '../ctx';
import type { Raster } from '../../core/raster';

/** Gear feathers / blades: fewer polygon points than hair locks (cheaper, same look at sprite size). */
const lockPts = (x0: number, y0: number, x1: number, y1: number, w: number, bend: number, tipW = 0) => lockPts0(x0, y0, x1, y1, w, bend, tipW, 5);
import type { GearKit } from './mats';
import type { GearEdge } from '../gear';

export type GCtx = Ctx & { gk: GearKit };

// ------------------------------------------------------------------ helpers
/** Points along a hem from a to b (exclusive of a, inclusive of b), patterned by edge style. */
export function hemPts(ax: number, ay: number, bx: number, by: number, edge: GearEdge, amp: number, seg: number, seed = 1, dir?: V2): number[] {
  const out: number[] = [];
  const R = rng(seed);
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
  // "down" normal of the hem (perpendicular, pointing along `dir`, by default to the +y side)
  let nx = -dy / L, ny = dx / L;
  if (dir ? nx * dir[0] + ny * dir[1] < 0 : ny < 0) { nx = -nx; ny = -ny; }
  const P = (t: number, o: number) => out.push(ax + dx * t + nx * o, ay + dy * t + ny * o);
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg, tm = (t0 + t1) / 2, w = t1 - t0;
    switch (edge) {
      case 'scallop': P(t0 + w * 0.25, amp * 0.75); P(tm, amp); P(t0 + w * 0.75, amp * 0.75); break;
      case 'zigzag': P(tm, amp * 1.2); break;
      case 'leaf': P(t0 + w * 0.25, amp * 0.55); P(tm, amp * 1.35); P(t0 + w * 0.75, amp * 0.55); break;
      case 'ragged': P(t0 + w * (0.35 + R() * 0.3), amp * (0.6 + R() * 1.0)); break;
      case 'wave': P(t0 + w * 0.25, amp * 0.8); P(tm, amp * 0.25); P(t0 + w * 0.75, -amp * 0.2); break;
      case 'feather': P(t0 + w * 0.15, amp * 0.3); P(t0 + w * 0.7, amp * 1.5); break;
      default: if (i === Math.floor(seg / 2)) P(tm, amp * 0.25);
    }
    P(t1, 0);
  }
  return out;
}

/** Tapered, gently bent blade as two capsules (O(1) per pixel — much cheaper than a polygon). */
function blade(c: GCtx, x0: number, y0: number, x1: number, y1: number, w: number, bend: number, tipW: number, m: number, o: { g?: number; bias?: number; line?: number; clip?: number; level?: number } = {}) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  const mx = (x0 + x1) / 2 + (-dy / L) * bend, my = (y0 + y1) / 2 + (dx / L) * bend;
  c.r.capsule(x0, y0, mx, my, w * 0.55, w, m, o);
  c.r.capsule(mx, my, x1, y1, w, tipW, m, o);
}

/** A band hugging a polyline, shifted by half its width toward `dir` (default up), painted only over `clip`. Capsule chain: cheap. */
export function band(r: Raster, pts: number[], w: number, m: number, clip: number, dir: V2 = [0, -1], level?: number) {
  const h = w / 2, l = Math.hypot(dir[0], dir[1]) || 1, ox = (dir[0] / l) * h * 0.9, oy = (dir[1] / l) * h * 0.9;
  for (let i = 0; i + 3 < pts.length; i += 2) r.capsule(pts[i] + ox, pts[i + 1] + oy, pts[i + 2] + ox, pts[i + 3] + oy, h, h, m, { clip, line: -1, level });
}

/**
 * Patterned hem below the straight edge a->b, as small cheap shapes (ellipses / triangles) in the
 * cloth's material + group, so the main panel can stay a simple polygon. Returns the hem polyline.
 */
function hemShape(c: GCtx, ax: number, ay: number, bx: number, by: number, edge: GearEdge, amp: number, seg: number, m: number, g: number, bias = 0, seed = 1): number[] {
  const { r } = c;
  const R = rng(seed);
  const line = [ax, ay];
  const dx = (bx - ax) / seg, dy = (by - ay) / seg;
  for (let i = 0; i < seg; i++) {
    const x0 = ax + dx * i, y0 = ay + dy * i, x1 = x0 + dx, y1 = y0 + dy, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const hw = Math.abs(dx) / 2;
    switch (edge) {
      case 'scallop': case 'wave':
        r.ellipse(mx, my, hw + 0.05, amp, m, { g, bias, line: -1, keep: (_lx, ly) => ly > my - 0.6 });
        line.push(x0 + dx * 0.2, y0 + dy * 0.2 + amp * 0.6, mx, my + amp, x0 + dx * 0.8, y0 + dy * 0.8 + amp * 0.6, x1, y1);
        break;
      case 'leaf':
        r.poly([x0, y0 - 0.4, mx - dx * 0.15, my + amp * 0.8, mx, my + amp * 1.4, mx + dx * 0.15, my + amp * 0.8, x1, y1 - 0.4], m, { g, bias, line: -1 });
        line.push(mx, my + amp * 1.4, x1, y1);
        break;
      case 'ragged': {
        const d = amp * (0.6 + R() * 1.1), t = 0.35 + R() * 0.3;
        r.poly([x0, y0 - 0.4, x0 + dx * t, y0 + dy * t + d, x1, y1 - 0.4], m, { g, bias, line: -1 });
        line.push(x0 + dx * t, y0 + dy * t + d, x1, y1);
        break;
      }
      case 'feather':
        r.poly([x0, y0 - 0.4, x0 + dx * 0.75, y0 + dy * 0.75 + amp * 1.5, x1, y1 - 0.4], m, { g, bias, line: -1 });
        line.push(x0 + dx * 0.75, y0 + dy * 0.75 + amp * 1.5, x1, y1);
        break;
      case 'zigzag':
        r.poly([x0, y0 - 0.4, mx, my + amp * 1.2, x1, y1 - 0.4], m, { g, bias, line: -1 });
        line.push(mx, my + amp * 1.2, x1, y1);
        break;
      default:
        line.push(x1, y1);
    }
  }
  return line;
}

/** Faceted gem with a sparkle: lit gem at low tiers, glowing at A/S. */
export function gem(c: GCtx, x: number, y: number, rr: number, g?: number, setting = true) {
  const { r, gk } = c;
  const m = gk.gear.glow ? gk.m.gemE : gk.m.gem;
  if (setting) r.ellipse(x, y, rr + 0.38, rr + 0.38, gk.m.trim, { g: g ?? r.newGroup() });
  r.poly([x, y - rr * 1.1, x + rr, y, x, y + rr * 1.1, x - rr, y], m, { g: g ?? r.newGroup(), line: -1 });
  // cut facets: the table line, a lit lower facet, a hot corner
  const rp = r.mats[m]!.ramp;
  r.stroke(x - rr * 0.9, y - rr * 0.15, x + rr * 0.9, y - rr * 0.15, 0.09, 0.09, rp[0], 0.35);
  r.dab(x + rr * 0.2, y + rr * 0.4, rr * 0.4, rr * 0.35, rp[4], 0.6, { soft: 0.8 });
  r.dab(x - rr * 0.35, y - rr * 0.45, Math.max(0.2, rr * 0.3), Math.max(0.16, rr * 0.2), [255, 255, 255], 0.95, { rot: -30 });
}

const k01 = (v: number) => Math.max(0, Math.min(1, v));

// ------------------------------------------------------------------ BACK (behind everything)
/** Back piece (wings / energy wings / ring / banner / ribbons). Drawn first, behind the body. */
export function drawGearBackPiece(c: GCtx) {
  const { gk } = c;
  switch (gk.gear.backPiece) {
    case 'ring': drawHaloRing(c); break;
    case 'energy-wings': drawWings(c, 'energy'); break;
    case 'mini-wings': drawWings(c, 'mini'); break;
    case 'banner': drawBanner(c); break;
    case 'ribbons': drawBackBow(c); break;
  }
}

function drawWings(c: GCtx, kind: 'mini' | 'energy') {
  if (c.back) {
    // seen from behind: one wing per side, mirrored about the spine
    const r = c.r, T0 = { ...r.T };
    const sh = c.kit.body.sh * 0.35;
    r.setT({ ox: T0.ox + T0.sx * sh * 0.8 });
    wingPair(c, kind, true);
    r.setT({ ...T0, ox: T0.ox - T0.sx * sh * 0.8, sx: -T0.sx, shear: -T0.shear });
    wingPair(c, kind, true);
    r.setT(T0);
    return;
  }
  wingPair(c, kind, false);
}

function wingPair(c: GCtx, kind: 'mini' | 'energy', single: boolean) {
  const { r, S, kit, pose, gk } = c;
  const B = kit.body, gear = gk.gear;
  const n = S.neckY;
  const flap = Math.sin((pose.sway + pose.y) * 1.3) * 1.2 + pose.lift * 0.6;
  const bx = -B.sh * 0.35, by = n + (kind === 'energy' ? 1.6 : 2.6);
  const span = kind === 'energy' ? 13 + B.sh * 0.9 : 7 + B.sh * 0.5;
  const th = gear.theme;
  const style = kind === 'energy' ? 'energy'
    : th === 'infernal' || th === 'shadow' ? 'bat'
    : th === 'nature' ? 'leaf'
    : th === 'frost' || th === 'storm' ? 'crystal'
    : th === 'tech' || th === 'sport' ? 'blade' : 'feather';
  for (const far of single ? [0] : [1, 0]) {
    const g = r.newGroup();
    const ox = far ? 2.2 : 0, oy = far ? -1.2 : 0, bias = far ? -0.18 : 0;
    const sc = far ? 0.86 : 1;
    const x0 = bx + ox, y0 = by + oy;
    // feathers fan from back-down (165°) to up-back (250°)
    const nf: number = far ? (kind === 'energy' ? 2 : 3) : 3;
    if (style === 'bat') {
      const ex = x0 - span * 0.45 * sc, ey = y0 - span * 0.55 * sc - flap;
      const tips: V2[] = [[x0 - span * 1.0 * sc, ey - 1.5], [x0 - span * 1.05 * sc, y0 - 0.5 - flap * 0.5], [x0 - span * 0.7 * sc, y0 + span * 0.35 * sc]];
      const pts = [x0, y0, ex, ey];
      let prev: V2 = [ex, ey];
      for (const t of tips) {
        const mx = (prev[0] + t[0]) / 2 + 0.6, my = (prev[1] + t[1]) / 2 + 0.8;
        if (prev !== tips[0]) pts.push(mx + 0.8, my);
        pts.push(t[0], t[1]);
        prev = t;
      }
      pts.push(x0 - 1.5, y0 + 2.5);
      r.poly(pts, gk.m.feather, { g, bias });
      r.capsule(x0, y0, ex, ey, 0.55, 0.4, gk.m.trimDk, { g, bias });
      for (const t of tips) r.capsule(ex, ey, t[0], t[1], 0.32, 0.12, gk.m.trimDk, { clip: gk.m.feather, line: -1 });
      r.poly(starPts(ex, ey - 0.6, 0.9, 0.4, 3, -90), gk.m.trim, { g });
      continue;
    }
    for (let i = 0; i < nf; i++) {
      const t = i / (nf - 1);
      const ang = rad(kind === 'energy' ? 162 + t * 98 : 170 + t * 80) - rad(flap * 4) * t;
      const len = span * sc * (0.62 + 0.38 * t) * (kind === 'energy' && i === nf - 1 ? 1.1 : 1);
      const tx = x0 + Math.cos(ang) * len, ty = y0 + Math.sin(ang) * len - flap * t;
      if (style === 'energy') {
        const w = 1.5 + t * 0.6;
        blade(c, x0, y0, tx, ty, w, -1.4 - t, 0.25, gk.m.energy, { g, bias, line: -1 });
        if (!far) blade(c, x0, y0, tx + (x0 - tx) * 0.12, ty + (y0 - ty) * 0.12, w * 0.35, -1.2 - t, 0.1, gk.m.energyCore, { g, line: -1 });
      } else if (style === 'crystal') {
        const px = -(ty - y0) / len, py = (tx - x0) / len;
        r.poly([x0, y0, x0 + (tx - x0) * 0.55 + px * 1.3, y0 + (ty - y0) * 0.55 + py * 1.3, tx, ty, x0 + (tx - x0) * 0.6 - px * 1.0, y0 + (ty - y0) * 0.6 - py * 1.0], gk.m.gem, { g, bias });
        r.capsule(x0, y0, tx * 0.7 + x0 * 0.3, ty * 0.7 + y0 * 0.3, 0.12, 0.08, gk.m.gem, { clip: gk.m.gem, line: -1, level: 4 });
      } else if (style === 'leaf') {
        const px = -(ty - y0) / len, py = (tx - x0) / len, wl = 1.6 + t * 0.4;
        const pts: number[] = [x0, y0];
        for (let k = 1; k < 6; k++) { const u = k / 6, bulge = Math.sin(u * Math.PI) * wl; pts.push(x0 + (tx - x0) * u + px * bulge, y0 + (ty - y0) * u + py * bulge); }
        pts.push(tx, ty);
        for (let k = 5; k >= 1; k--) { const u = k / 6, bulge = Math.sin(u * Math.PI) * wl * 0.8; pts.push(x0 + (tx - x0) * u - px * bulge, y0 + (ty - y0) * u - py * bulge); }
        r.poly(pts, gk.m.feather, { g, bias });
        r.capsule(x0, y0, tx, ty, 0.14, 0.05, gk.m.feather, { clip: gk.m.feather, line: -1, level: 1 });
      } else if (style === 'blade') {
        blade(c, x0, y0, tx, ty, 1.3, -0.4, 0.3, gk.m.plate, { g, bias });
        r.capsule(x0, y0, (x0 + tx) / 2, (y0 + ty) / 2, 0.2, 0.15, gk.gear.glow ? gk.m.rune : gk.m.trim, { clip: gk.m.plate, line: -1 });
      } else {
        blade(c, x0, y0, tx, ty, 1.35 + t * 0.35, -0.9, 0.3, gk.m.feather, { g, bias });
      }
    }
    if (style === 'feather' || style === 'blade') {
      // covert / wing arm along the top
      const top = rad(245) - rad(flap * 4);
      const tx = x0 + Math.cos(top) * span * sc * 0.72, ty = y0 + Math.sin(top) * span * sc * 0.72 - flap;
      blade(c, x0 + 0.4, y0 + 0.6, tx, ty, 1.9, -1.2, 0.5, style === 'feather' ? gk.m.feather : gk.m.plate, { g: r.newGroup(), bias: bias + 0.06 });
      if (gk.gear.tier >= 4) r.capsule(x0 + 0.3, y0 + 0.2, (x0 + tx) / 2, (y0 + ty) / 2 - 0.3, 0.32, 0.26, gk.m.trim, { g: r.newGroup(), bias });
    }
  }
  if (gk.gear.tier >= 4 && !single) gem(c, bx + 0.3, by + 0.4, 0.75);
}

function drawHaloRing(c: GCtx) {
  const { r, S, kit, pose, gk } = c;
  const B = kit.body;
  const cx = c.back ? 0 : S.hx - B.headRx * 0.55, cy = S.neckY - 1.5 + Math.sin(pose.y * 0.8) * 0.3 + (c.back ? 3 : 0);
  const R = B.headRx * 1.05 + 2;
  const g = r.newGroup();
  if (c.back) {
    // seen from behind the ring floats in front of the back: just the band
    const seg = 14;
    for (let i = 0; i < seg; i++) {
      const a0 = rad((i / seg) * 360), a1 = rad(((i + 1) / seg) * 360);
      r.capsule(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, cx + Math.cos(a1) * R, cy + Math.sin(a1) * R, 0.7, 0.7, gk.m.trim, { g: g, line: -1 });
    }
  } else {
    // the band: an annulus painted as ellipses (outer metal, inner energy clipped into it, thin rune line)
    r.ellipse(cx, cy, R + 0.85, R + 0.85, gk.m.trim, { g: r.newGroup() });
    r.ellipse(cx, cy, R + 0.2, R + 0.2, gk.m.rune, { clip: gk.m.trim, line: -1 });
    r.ellipse(cx, cy, R - 0.2, R - 0.2, gk.m.trim, { clip: gk.m.rune, line: -1 });
    r.ellipse(cx, cy, R - 0.85, R - 0.85, gk.m.energySoft, { clip: gk.m.trim, line: -1 });
  }
  // spikes / rays (painted under the band)
  const nS = 6;
  for (let i = 0; i < nS; i++) {
    const a = rad(i * (360 / nS) + 30);
    const ca = Math.cos(a), sa = Math.sin(a), pa = -sa, pb = ca;
    const long = i % 2 === 0 ? 3.4 : 2.0;
    r.poly([cx + ca * (R - 0.4) + pa * 1.0, cy + sa * (R - 0.4) + pb * 1.0, cx + ca * (R + long), cy + sa * (R + long), cx + ca * (R - 0.4) - pa * 1.0, cy + sa * (R - 0.4) - pb * 1.0], gk.m.trim, { g, under: !c.back });
  }
  for (let i = 0; i < 4; i++) {
    const a = rad(i * 90 + 45);
    gem(c, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 0.75);
  }
}

function drawBanner(c: GCtx) {
  const { r, S, kit, pose, gk } = c;
  const B = kit.body;
  const sw = pose.sway, lf = pose.lift;
  const x0 = -B.sh * 0.55, y0 = S.hipY - 1;
  const topY = S.hy - B.headRy - 6;
  const x1 = x0 - 2.2;
  const g = r.newGroup();
  r.capsule(x0, y0, x1, topY, 0.45, 0.42, gk.m.shaft, { g });
  // spear finial + cross bar
  r.poly([x1 - 1.0, topY + 0.2, x1 - 0.1, topY - 3.2, x1 + 0.9, topY + 0.2, x1 - 0.05, topY + 1.0], gk.m.trim, { g: r.newGroup() });
  const barY = topY + 1.8;
  r.capsule(x1 + 1.2, barY - 0.1, x1 - 6.2, barY + 0.4, 0.38, 0.38, gk.m.trim, { g: r.newGroup() });
  // flag (hangs back from the bar, swallowtail bottom)
  const fl = 8.5, fx0 = x1 - 0.4, fx1 = x1 - 6.0;
  const fg = r.newGroup();
  const L = flow(fx1, barY + 0.6, fl, 0.05, sw, lf, { wave: 0.14, N: 6 }), R = flow(fx0, barY + 0.3, fl, 0.05, sw, lf, { wave: 0.14, N: 6 });
  const la = L[6], rb = R[6], up: V2 = [L[5][0] - la[0], L[5][1] - la[1]];
  const hem = [(la[0] + rb[0]) / 2 + up[0] * 1.7, (la[1] + rb[1]) / 2 + up[1] * 1.7];
  panel(r, L, R, gk.m.tail, { g: fg, folds: 1.2, amp: 0.7, phase: sw * 0.5, hem });
  const at = (i: number, t: number): V2 => [L[i][0] + (R[i][0] - L[i][0]) * t, L[i][1] + (R[i][1] - L[i][1]) * t];
  band(r, L.flat(), 0.8, gk.m.trim, gk.m.tail, [1, 0]);
  band(r, R.flat(), 0.8, gk.m.trim, gk.m.tail, [-1, 0]);
  band(r, [la[0], la[1], hem[0], hem[1], rb[0], rb[1]], 0.8, gk.m.trim, gk.m.tail, up);
  const [ex, ey] = at(2, 0.5);
  r.poly(starPts(ex, ey, 1.9, 0.8, 4, -90), gk.m.trim, { g: fg, line: -1 });
  gem(c, ex, ey, 0.6);
}

function drawBackBow(c: GCtx) {
  const { r, S, kit, pose, gk } = c;
  const B = kit.body;
  const sw = pose.sway, lf = pose.lift;
  const x = -B.waist - 0.6, y = S.hipY - 2.4;
  const m = c.kit.id.acc;
  // long tails
  streamer(r, flow(x + 0.4, y, B.leg * 0.72, 0.16, sw, lf, { wave: 0.18 }), 0.7, 1.15, m, { g: r.newGroup(), bias: -0.12 });
  streamer(r, flow(x, y, B.leg * 0.92, 0.42, sw, lf, { wave: 0.2 }), 0.75, 1.3, m, { g: r.newGroup() });
  // loops
  const g = r.newGroup();
  r.poly([x, y, x - 4.2 - sw * 0.3, y - 3.6, x - 4.8 - sw * 0.3, y - 0.6, x - 3.4, y + 1.2], m, { g });
  r.poly([x, y, x - 2.6 - sw * 0.2, y + 3.2, x - 1.0, y + 3.4], m, { g, bias: -0.1 });
  r.ellipse(x, y, 1.1, 1.0, gk.m.trim, { g: r.newGroup() });
}

// ------------------------------------------------------------------ COAT TAILS (behind the legs)
export function drawGearTailsBack(c: GCtx) {
  const { r, S, kit, pose, gk } = c;
  const gear = gk.gear;
  const long = gear.tails === 'long' || gear.tails === 'split' || (gear.tails === 'tassets' && gear.tier >= 4);
  if (!long) return;
  const B = kit.body;
  const hp = S.hipY, sw = pose.sway, lf = pose.lift;
  const hi = B.hip;
  const len = B.leg * (gear.tails === 'split' ? 0.86 : 0.8) + (gear.tier >= 5 ? 1.5 : 0);
  if (c.back) {
    // seen from behind: a symmetric coat back over the legs (called after the torso)
    const g = r.newGroup();
    const top = hp - 2.4, bot = Math.min(-0.6, hp + len) - lf * 0.5, xl = -hi - 2.2, xr = hi + 2.2;
    if (gear.tails === 'split') {
      r.poly([-hi - 0.2, top, hi + 0.2, top, xr, bot, 0.6, bot + 0.3, 0, bot - len * 0.4, -0.6, bot + 0.3, xl, bot], gk.m.tail, { g });
      band(r, [xl, bot, -0.6, bot + 0.3], 0.8, gk.m.trim, gk.m.tail);
      band(r, [0.6, bot + 0.3, xr, bot], 0.8, gk.m.trim, gk.m.tail);
    } else {
      r.poly([-hi - 0.2, top, hi + 0.2, top, xr, bot, xl, bot], gk.m.tail, { g });
      const hl = hemShape(c, xl, bot, xr, bot, gear.edge, 0.9, 4, gk.m.tail, g, 0, c.o.seed);
      if (gear.tier >= 2) band(r, hl, gear.tier >= 4 ? 1.0 : 0.7, gk.m.trim, gk.m.tail);
    }
    crease(r, -1.5, top + 2, -2, bot - 1.5, gk.m.tail);
    crease(r, 1.5, top + 2, 2, bot - 1.5, gk.m.tail);
    return;
  }
  const top = hp - 2.4;
  const bot = Math.min(-0.6, hp + len) - lf * 0.5;
  const xr0 = hi * 0.8, xl0 = -hi - 0.2;
  const g = r.newGroup();
  const l0 = bot - top, o = { wave: 0.07, N: 8 };
  const amp = gear.tier <= 1 ? 0.6 : 0.95;
  // one coat panel between two hanging edges, closed by the theme's hem and its trim
  const coat = (xl: number, al: number, xr: number, ar: number, ln: number, seg: number, seed: number, give: number) => {
    const L = flow(xl, top, ln, al, sw, lf, o), R = flow(xr, top, ln - 0.8, ar, sw, lf, { ...o, give });
    const a = L[8], b = R[8], down: V2 = [a[0] - L[7][0] + b[0] - R[7][0], a[1] - L[7][1] + b[1] - R[7][1]];
    const hem = hemPts(a[0], a[1], b[0], b[1], gear.edge, amp, seg, seed, down);
    // lining rolls out along the trailing edge
    panel(r, L.map(([x, y], i) => [x - i * 0.16, y + i * 0.05] as V2), L.map(([x, y]) => [x + 0.9, y] as V2), gk.m.lining, { g, bias: -0.12 });
    panel(r, L, R, gk.m.tail, { g, bias: -0.06, folds: seg * 0.6, amp: 0.9, phase: sw * 0.45 + seed % 3, root: 0.12, hem });
    if (gear.tier >= 2) band(r, [a[0], a[1], ...hem], (gear.tier >= 4 ? 1.0 : 0.7) * (gear.edge === 'ragged' || gear.edge === 'zigzag' || gear.edge === 'feather' ? 0.7 : 1), gk.m.trim, gk.m.tail, [-down[0], -down[1]]);
    return { L, R };
  };
  const seed = c.o.seed;
  let shape: { L: V2[]; R: V2[] };
  if (gear.tails === 'split') {
    coat(xl0 + (xr0 - xl0) * 0.5, 0.02, xr0, -0.12, l0 - 0.4, 2, seed + 1, 0.55);
    shape = coat(xl0, 0.36 + gear.tier * 0.02, xl0 + (xr0 - xl0) * 0.62, 0.14, l0, 2, seed, 0.9);
  } else shape = coat(xl0, 0.36 + gear.tier * 0.02, xr0, -0.06, l0, 4, seed, 0.6);
  if (gear.glow) {
    // glowing rune stitches above the trim
    for (let i = 0; i < 3; i++) {
      const t = 0.2 + i * 0.28, A = shape.L[6], Z = shape.R[6];
      r.poly(starPts(A[0] + (Z[0] - A[0]) * t, A[1] + (Z[1] - A[1]) * t, 0.6, 0.22, 4, -90), gk.m.rune, { clip: gk.m.tail, line: -1 });
    }
  }
}

// ------------------------------------------------------------------ SHOULDERS
export function drawGearShoulder(c: GCtx, side: Side) {
  const { r, S, kit, gk } = c;
  const gear = gk.gear;
  if (gear.shoulders === 'none' || (c.back && side === 'B')) return;
  const s0 = side === 'F' ? S.sF : S.sB, e0 = side === 'F' ? S.eF : S.eB;
  const B = kit.body, L = B.limb;
  // chibi body: the front piece is a compact cap at the shoulder edge (it tucks under the chin);
  // the back one keeps the full ornate size for the silhouette
  const k = (0.9 + (gear.tier - 2) * 0.07) * (side === 'B' ? 0.92 : 0.74);
  const bias = side === 'B' ? -0.16 : 0;
  // arm space: u along the upper arm (shoulder -> elbow), v across (+ = toward the back)
  let ux = e0[0] - s0[0], uy = e0[1] - s0[1];
  const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const vx = -uy, vy = ux;
  const ox = s0[0] + ux * 0.4, oy = s0[1] + uy * 0.4;
  const A = (u: number, v: number): number[] => [ox + ux * u + vx * v, oy + uy * u + vy * v];
  const AP = (pts: number[]) => { const o: number[] = []; for (let i = 0; i < pts.length; i += 2) o.push(...A(pts[i], pts[i + 1])); return o; };
  const W = (L + 1.55) * k, Hs = 1.7 * k, D = 2.1 * k;
  /** rounded cap: dome above the shoulder (u < 0), closed by a pointed lower edge at u = d */
  const cap = (w: number, hs: number, d: number, curl = 0.7) => {
    const out: number[] = [];
    for (let i = 0; i <= 8; i++) { const t = rad(i * 22.5); out.push(-hs * Math.sin(t), -w * Math.cos(t)); }
    out.push(d - 0.2, w * 1.04, d + curl, 0, d - 0.2, -w * 1.04);
    return out;
  };
  if (gear.shoulders === 'cloth') {
    const m = gk.m.tail;
    const d = D * 0.9;
    r.poly(AP(cap(W * 1.02, Hs * 0.6, d - 0.4, 0)), m, { g: r.newGroup(), bias });
    // flap with a patterned hem (u grows down the arm)
    const hem = hemPts(-W, d, W, d, gear.edge === 'straight' ? 'scallop' : gear.edge, 0.9, 2, 7); // (v, u) pairs
    const flap: number[] = [d - 1.2, -W];
    for (let i = 0; i < hem.length; i += 2) flap.push(hem[i + 1], hem[i]);
    flap.push(d - 1.2, W);
    r.poly(AP(flap), m, { g: r.newGroup(), bias });
    const band2: number[] = [];
    for (let i = 0; i < flap.length; i += 2) if (i > 0 && i < flap.length - 2) band2.push(flap[i] - 0.45, flap[i + 1]);
    if (gear.tier >= 1) {
      const pts = AP(flap.slice(2, -2)), back: number[] = [];
      const inner = AP(band2);
      for (let i = inner.length - 2; i >= 0; i -= 2) back.push(inner[i], inner[i + 1]);
      r.poly([...pts, ...back], gk.m.trim, { clip: m, line: -1 });
    }
    return;
  }
  const plateM = gk.m.plate;
  const trimM = gear.theme === 'infernal' || gear.theme === 'shadow' ? gk.m.trimDk : gk.m.trim;
  // decorations behind the cap
  if (gear.shoulders === 'spiked') {
    const n = gear.tier >= 5 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const v0 = -W * 0.55 + (i * (W * 1.1)) / (n - 1);
      r.poly(AP([-Hs * 0.6, v0 - 0.9 * k, -Hs - 2.8 * k + i * 0.4, v0 + 1.2 * k, -Hs * 0.6, v0 + 0.9 * k]), trimM, { g: r.newGroup(), bias });
    }
  } else if (gear.shoulders === 'winged') {
    const wg = r.newGroup();
    for (let i = 0; i < 3; i++) {
      const [bx, by] = A(-Hs * 0.5, W * 0.2 + i * 0.3);
      const [tx, ty] = A(-Hs - (2.6 - i * 0.9) * k, W + (1.8 + i * 1.3) * k);
      r.poly(lockPts(bx, by, tx, ty, 0.95 * k, -0.4, 0.1), trimM, { g: wg, bias });
    }
  } else if (gear.shoulders === 'crystal') {
    for (let i = 0; i < 3; i++) {
      const v0 = -W * 0.5 + i * W * 0.5, h = (2.2 + (i === 1 ? 1.4 : 0)) * k;
      r.poly(AP([-Hs * 0.5, v0 - 0.7 * k, -Hs - h, v0 + 0.2 * k, -Hs - h + 0.7, v0 + 0.9 * k, -Hs * 0.5, v0 + 0.7 * k]), gk.m.gem, { g: r.newGroup(), bias });
    }
  }
  // lames under the cap
  const nl = side === 'B' ? 0 : gear.tier >= 4 ? 2 : 1;
  for (let i = nl; i >= 1; i--) {
    const u0 = D + 0.3 + (i - 1) * 1.15 * k, w = W * (1 - i * 0.1) - 0.7 * k;
    const [ax, ay] = A(u0, -w), [bx, by] = A(u0 + 0.35 * k, 0), [cx, cy] = A(u0, w);
    r.capsule(ax, ay, bx, by, 0.8 * k, 0.85 * k, gk.m.plateDk, { g: r.newGroup(), bias });
    r.capsule(bx, by, cx, cy, 0.85 * k, 0.8 * k, gk.m.plateDk, { g: r.newGroup(), bias });
    if (gear.tier >= 3) {
      const [dx, dy] = A(u0 + 0.75 * k, -w), [ex, ey] = A(u0 + 1.1 * k, 0), [fx, fy] = A(u0 + 0.75 * k, w);
      r.capsule(dx, dy, ex, ey, 0.22, 0.22, trimM, { clip: gk.m.plateDk, line: -1 });
      r.capsule(ex, ey, fx, fy, 0.22, 0.22, trimM, { clip: gk.m.plateDk, line: -1 });
    }
  }
  const capP = cap(W, Hs, D);
  r.poly(AP(capP), plateM, { g: r.newGroup(), bias });
  // trim along the cap's lower edge
  if (gear.tier >= 2) r.poly(AP([D - 0.9 * k, -W * 1.02, D - 0.2, -W * 1.04, D + 0.7, 0, D - 0.2, W * 1.04, D - 0.9 * k, W * 1.02, D - 0.2 * k, 0]), trimM, { clip: plateM, line: -1 });
  if (side === 'B') return;
  // ridge highlight
  r.capsule(...(A(-Hs * 0.55, -W * 0.5) as [number, number]), ...(A(-Hs * 0.85, W * 0.2) as [number, number]), 0.22, 0.12, plateM, { clip: plateM, line: -1, level: 4 });
  if (gear.gems >= 3 && side === 'F') gem(c, ...(A(D * 0.3, 0) as [number, number]), 0.5 * k, undefined, false);
  else if (gear.tier >= 2) for (const v of [-W * 0.55, W * 0.55]) { const [px, py] = A(D * 0.35, v); r.px(px - 0.5, py - 0.5, trimM, 3, { r: 0.28 }); }
}

// ------------------------------------------------------------------ CHEST / BELT / FRONT TAILS
/** Called from drawTorso (before the emblem): chest layer, front skirt/tabard/tassets, belt, pouches. */
export function drawGearChest(c: GCtx): V2 | null {
  const { r, S, kit, gk, app, pose } = c;
  const gear = gk.gear;
  const B = kit.body;
  const n = S.neckY, hp = S.hipY;
  const sh = B.sh, ws = B.waist, hi = B.hip;
  const sw = pose.sway, lf = pose.lift;
  let emblemOverride: V2 | null = null;
  if (c.back || c.st.cut) return null;

  // ---- front skirt / tassets / tabard (over the thighs)
  const flareSkirt = gear.tails === 'short' || (gear.tails === 'long' && gear.tier >= 4) || gear.tails === 'split';
  if (app.outfit === 'dress' && gear.tier >= 2) {
    // gown overskirt: two side panels opening at the front, patterned hem
    const g = r.newGroup();
    const top = hp - 2.4, bot = hp + 2.6 + gear.tier * 0.5 - lf * 0.3;
    const xl = -hi - 2.8 - sw * 0.7, xr = hi + 2.2 - sw * 0.2;
    r.poly([-ws - 0.4, top, 0.4, top, -0.2 - sw * 0.3, bot + 0.4, xl, bot - 0.4], gk.m.tail, { g });
    const h1 = hemShape(c, xl, bot - 0.4, -0.2 - sw * 0.3, bot + 0.4, gear.edge === 'straight' ? 'scallop' : gear.edge, 0.7, 3, gk.m.tail, g, 0, c.o.seed + 5);
    const g2 = r.newGroup();
    r.poly([3.4, top, ws + 0.6, top, xr, bot - 1.2, 3.6 - sw * 0.2, bot - 0.6], gk.m.tail, { g: g2 });
    const h2 = hemShape(c, 3.6 - sw * 0.2, bot - 0.6, xr, bot - 1.2, gear.edge === 'straight' ? 'scallop' : gear.edge, 0.7, 1, gk.m.tail, g2, 0, c.o.seed + 6);
    band(r, h1, 0.7, gk.m.trim, gk.m.tail);
    band(r, h2, 0.7, gk.m.trim, gk.m.tail);
    r.capsule(0.4, top, -0.2 - sw * 0.3, bot + 0.2, 0.35, 0.35, gk.m.trim, { clip: gk.m.tail, line: -1 });
  }
  if (flareSkirt && app.outfit !== 'dress') {
    const g = r.newGroup();
    const top = hp - 2.2, bot = hp + (gear.tails === 'short' ? 3.6 : 3.0) + gear.tier * 0.2 - lf * 0.3;
    const xl = -hi - 1.6 - sw * 0.6, xr = hi + 1.8 - sw * 0.2;
    // outer layer opens at the front (lining visible) on higher tiers
    const opn = gear.tier >= 3 ? 1.4 : 0;
    if (opn > 0) r.poly([hi + 0.6 - opn * 0.3 - 0.6, top, xr + 0.2, bot - 0.6, xr - opn - 0.8, bot], gk.m.lining, { g, bias: -0.1 });
    const og = r.newGroup();
    r.poly([-hi - 0.6, top, hi + 0.6 - opn * 0.3, top, xr - opn, bot - 0.4 - opn * 0.5, xl, bot - 0.1], gk.m.tail, { g: og });
    const hl = hemShape(c, xl, bot - 0.1, xr - opn, bot - 0.4 - opn * 0.5, gear.edge, 0.8, 4, gk.m.tail, og, 0, c.o.seed + 3);
    if (gear.tier >= 1) band(r, hl, gear.tier >= 3 ? 0.85 : 0.6, gk.m.trim, gk.m.tail);
    crease(r, 0.2, top + 1, -0.8 - sw * 0.4, bot - 1, gk.m.tail);
  }
  if (gear.tails === 'tassets') {
    const len = 3.8 + gear.tier * 0.35;
    const w = (hi * 2 + 2.6) / 3;
    for (let i = 0; i < 3; i++) {
      const x0 = -hi - 1.3 + i * w, x1 = x0 + w + 0.5;
      const swing = i === 0 ? -sw * 0.4 : 0;
      const g = r.newGroup();
      const tp = [x0, hp - 1.6, x1, hp - 1.6, x1 + 0.5 + swing, hp + len - (i === 1 ? 0 : 0.8), (x0 + x1) / 2 + 0.2 + swing, hp + len + 0.8 - (i === 1 ? 0 : 0.8), x0 - 0.3 + swing, hp + len - (i === 1 ? 0 : 0.8)];
      r.poly(tp, gk.m.plate, { g, bias: i === 0 ? -0.1 : 0 });
      band(r, [x0 - 0.3 + swing, hp + len - (i === 1 ? 0 : 0.8), (x0 + x1) / 2 + 0.2 + swing, hp + len + 0.8 - (i === 1 ? 0 : 0.8), x1 + 0.5 + swing, hp + len - (i === 1 ? 0 : 0.8)], 0.7, gk.m.trim, gk.m.plate);
      if (gear.gems >= 2 && i === 1) gem(c, (x0 + x1) / 2 + 0.2, hp + len * 0.62, 0.55);
    }
  }
  // tabard: centre panel hanging from the belt; its cut follows the theme
  const tabard = gear.tier >= 2 && !gear.heavy && app.outfit !== 'dress' && app.outfit !== 'jersey' && gear.theme !== 'martial' && gear.theme !== 'sport';
  if (tabard) {
    const g = r.newGroup();
    const wide = gear.vary > 0.5 ? 0.5 : 0;
    const x0 = 0.5 - wide, x1 = 3.7 + wide * 0.4, len = 3 + gear.tier * 0.9;
    const yb = hp + len - 1, sx = -sw * 0.2;
    let cut: number[];
    switch (gear.theme) {
      case 'beast': case 'shadow': // ragged strips
        cut = [x1 + sx, yb, x1 - 0.8 + sx, yb + 1.4, x1 - 1.3 + sx, yb - 0.2, (x0 + x1) / 2 + sx, yb + 1.8, x0 + 1.2 + sx, yb - 0.1, x0 + 0.5 + sx, yb + 1.2, x0 + sx, yb];
        break;
      case 'nature': // leaf point
        cut = [x1 + 0.4 + sx, yb - 0.8, (x0 + x1) / 2 + sx, yb + 2.2, x0 - 0.4 + sx, yb - 0.8];
        break;
      case 'celestial': case 'royal': case 'mystic': case 'frost': // pointed shield / banner cut
        cut = [x1 + sx, yb, (x0 + x1) / 2 + sx, yb + 1.6, x0 + sx, yb];
        break;
      default: // swallowtail
        cut = [x1 + 0.2 + sx, yb + 0.6, (x0 + x1) / 2 + sx, yb - 0.8, x0 - 0.2 + sx, yb + 0.6];
    }
    const pts = [x0, hp - 2, x1, hp - 2, x1 + 0.3 + sx, yb - 1, ...cut, x0 - 0.3 + sx, yb - 1];
    r.poly(pts, gk.m.tail, { g });
    if (gear.tier >= 2) {
      // trim border on the sides and along the cut
      r.capsule(x0 + 0.05, hp - 2, x0 - 0.25 + sx, yb - 1, 0.42, 0.42, gk.m.trim, { clip: gk.m.tail, line: -1 });
      r.capsule(x1 - 0.05, hp - 2, x1 + 0.25 + sx, yb - 1, 0.42, 0.42, gk.m.trim, { clip: gk.m.tail, line: -1 });
      const back: number[] = [];
      for (let i = cut.length - 2; i >= 0; i -= 2) back.push(cut[i], cut[i + 1] - 0.75);
      r.poly([...cut, ...back], gk.m.trim, { clip: gk.m.tail, line: -1 });
    }
    if (gear.gems >= 2) gem(c, (x0 + x1) / 2, hp + 1.6, 0.6);
    if (gear.glow) r.poly(starPts((x0 + x1) / 2, hp + len * 0.55, 0.8, 0.3, 4, -90), gk.m.rune, { clip: gk.m.tail, line: -1 });
  }

  // ---- chest layer
  switch (gear.chest) {
    case 'strap': {
      const g = r.newGroup();
      r.capsule(sh - 0.6, n + 0.8, -ws + 0.2, hp - 2.2, 0.55, 0.55, c.kit.id.strap, { g });
      if (gear.tier >= 2) for (const t of [0.3, 0.6]) r.ellipse(sh - 0.6 + (-ws - sh + 0.8) * t, n + 0.8 + (hp - 3 - n) * t, 0.42, 0.42, gk.m.trim, { g: r.newGroup() });
      break;
    }
    case 'harness': {
      const g = r.newGroup();
      const cx = 1.6, cy = n + (hp - n) * 0.48;
      r.capsule(sh - 0.4, n + 0.8, cx, cy, 0.5, 0.5, c.kit.id.strap, { g });
      r.capsule(-sh + 0.6, n + 1.0, cx, cy, 0.5, 0.5, c.kit.id.strap, { g });
      r.capsule(cx, cy, -ws + 0.6, hp - 2.4, 0.5, 0.5, c.kit.id.strap, { g });
      r.capsule(cx, cy, ws, hp - 2.4, 0.5, 0.5, c.kit.id.strap, { g });
      r.ellipse(cx, cy, 1.2, 1.2, gk.m.trim, { g: r.newGroup() });
      if (gear.gems >= 2) gem(c, cx, cy, 0.6, undefined, false);
      emblemOverride = [-1.8, n + 4.6];
      break;
    }
    case 'corset': {
      const g = r.newGroup();
      const y0 = n + (hp - n) * 0.42, y1 = hp - 2.4;
      const pts = [-ws - 0.3, y0 + 1.0, 0.2, y0 - 0.6, 1.8, y0 + 0.6, 3.4, y0 - 0.6, ws + 0.4, y0 + 1.0, ws + 0.6, y1, -ws - 0.6, y1];
      r.poly(pts, gk.m.lining, { g });
      band(r, [-ws - 0.3, y0 + 1.0, 0.2, y0 - 0.6, 1.8, y0 + 0.6, 3.4, y0 - 0.6, ws + 0.4, y0 + 1.0], 0.5, gk.m.trim, gk.m.lining, [0, 1]);
      for (let i = 0; i < 3; i++) {
        const yy = y0 + 1.4 + i * ((y1 - y0 - 1.6) / 3);
        r.capsule(1.0, yy, 2.6, yy + 0.8, 0.13, 0.13, gk.m.trim, { clip: gk.m.lining, line: -1 });
        r.capsule(2.6, yy, 1.0, yy + 0.8, 0.13, 0.13, gk.m.trim, { clip: gk.m.lining, line: -1 });
      }
      break;
    }
    case 'plate': {
      const g = r.newGroup();
      const y1 = n + (hp - n) * 0.58;
      const pts = [-sh + 0.9, n + 0.9, 0.4, n + 1.3, 1.8, n + 2.2, 3.2, n + 1.3, sh - 0.2, n + 1.0, sh + 0.3, n + 3.0, ws + 0.6, y1 - 0.4, 2.0, y1 + 1.2, -ws - 0.6, y1 - 0.2, -sh - 0.2, n + 3.0];
      r.poly(pts, gk.m.plate, { g });
      // neckline + bottom trim
      band(r, [-sh + 0.9, n + 0.9, 0.4, n + 1.3, 1.8, n + 2.2, 3.2, n + 1.3, sh - 0.2, n + 1.0], gear.tier >= 4 ? 0.75 : 0.55, gk.m.trim, gk.m.plate, [0, 1]);
      band(r, [-ws - 0.6, y1 - 0.2, 2.0, y1 + 1.2, ws + 0.6, y1 - 0.4], 0.6, gk.m.trim, gk.m.plate);
      // ridge + pectoral lines
      r.capsule(1.9, n + 2.6, 2.0, y1 + 0.6, 0.2, 0.12, gk.m.plate, { clip: gk.m.plate, line: -1, level: 4 });
      r.capsule(-sh + 0.8, n + 3.4, 1.4, n + 4.6, 0.12, 0.1, gk.m.plate, { clip: gk.m.plate, line: -1, level: 1 });
      if (gear.tier >= 3) {
        // engraved scrolls on both sides of the ridge (dark cut + lit lip)
        const tr = r.mats[gk.m.trim]!.ramp;
        for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
          const a0 = rad(200 + i * 44), a1 = rad(244 + i * 44), q0 = 1.15 - i * 0.16, q1 = 1.15 - (i + 1) * 0.16;
          const X = 2 + sd * 2.5, Y = n + 3.9, X0 = X + sd * Math.cos(a0) * q0, Y0 = Y + Math.sin(a0) * q0, X1 = X + sd * Math.cos(a1) * q1, Y1 = Y + Math.sin(a1) * q1;
          r.stroke(X0 + 0.12, Y0 + 0.14, X1 + 0.12, Y1 + 0.14, 0.12, 0.12, tr[0], 0.5, { clip: gk.m.plate });
          r.stroke(X0, Y0, X1, Y1, 0.13, 0.13, tr[3], 0.9, { clip: gk.m.plate });
        }
      }
      if (gear.glow) {
        for (const [ax, ay, bx2, by2] of [[0.0, n + 5.6, -1.6, y1 - 0.8], [3.8, n + 5.6, 4.6, y1 - 1.2]] as const) r.capsule(ax, ay, bx2, by2, 0.18, 0.12, gk.m.rune, { clip: gk.m.plate, line: -1 });
      }
      if (c.st.emblem !== 'none') emblemOverride = [1.95, n + 5.2];
      else if (gear.gems >= 1) gem(c, 1.95, n + 4.9, 0.8);
      break;
    }
  }

  // ---- belt (+ pouches)
  if (gear.belt !== 'none' && !(app.outfit === 'gi' && gear.belt === 'sash')) {
    const g = r.newGroup();
    const ornate = gear.belt === 'ornate';
    const y0 = hp - 3.1, y1 = hp - (ornate ? 0.9 : 1.4);
    const bm = ornate ? c.kit.id.primDark : c.kit.id.leather;
    const bh = (y1 - y0) / 2;
    r.capsule(-ws - 0.9 + bh * 0.4, y0 + bh + 0.1, ws + 1.0 - bh * 0.4, y0 + bh, bh, bh, bm, { g });
    if (ornate || gear.tier >= 2) {
      band(r, [-ws - 0.8, y0 + 0.2, ws + 0.9, y0], 0.35, gk.m.trim, bm, [0, 1]);
      band(r, [-ws - 0.9, y1 + 0.2, ws + 1.0, y1], 0.35, gk.m.trim, bm);
    }
    // buckle
    const bx = 2.0, by = (y0 + y1) / 2;
    if (ornate) {
      r.poly([bx - 1.8, by - 1.6, bx + 1.8, by - 1.6, bx + 2.1, by, bx + 1.2, by + 2.0, bx - 1.2, by + 2.0, bx - 2.1, by], gk.m.trim, { g: r.newGroup() });
      gem(c, bx, by + 0.1, 0.85, undefined, false);
      // dangling chain / tassel (only when no tabard hangs there)
      if (!tabard) r.capsule(bx - 0.2, by + 2.0, bx - 0.6 - sw * 0.3, by + 4.2, 0.22, 0.22, gk.m.trimDk, { g: r.newGroup() });
      if (!tabard) r.ellipse(bx - 0.6 - sw * 0.3, by + 4.6, 0.55, 0.65, gk.gear.glow ? gk.m.gemE : gk.m.gem, { g: r.newGroup() });
    } else if (gear.tier === 0) {
      r.rect(bx - 0.9, by - 1.0, 1.8, 2.0, c.kit.id.metal, { g: r.newGroup() });
      r.rect(bx - 0.4, by - 0.5, 0.8, 1.0, bm, { clip: c.kit.id.metal, line: -1 });
    } else {
      r.rect(bx - 1.2, by - 1.2, 2.4, 2.4, gk.m.trim, { g: r.newGroup() });
      if (gear.gems >= 2) gem(c, bx, by, 0.6, undefined, false);
      else r.rect(bx - 0.5, by - 0.5, 1.0, 1.0, bm, { clip: gk.m.trim, line: -1 });
    }
    // pouches (back hip, then front hip)
    const pouch = (px: number, py: number, s: number) => {
      const pg = r.newGroup();
      r.ellipse(px, py + 1.4 * s, 1.25 * s, 1.35 * s, c.kit.id.leather, { g: pg });
      r.capsule(px - 0.75 * s, py + 0.35 * s, px + 0.75 * s, py + 0.35 * s, 0.75 * s, 0.75 * s, c.kit.id.strap, { g: r.newGroup() });
      r.px(px - 0.5, py + 0.6 * s, gear.tier >= 2 ? gk.m.trim : c.kit.id.metal, 3, { r: 0.4 });
    };
    if (gear.pouches >= 1) pouch(-ws + 0.2, y1 - 0.4, 0.9);
    if (gear.pouches >= 2) pouch(ws - 0.2, y1 - 0.3, 0.8);
  }
  return emblemOverride;
}

// ------------------------------------------------------------------ ARMS / LEGS
export function drawGearForearm(c: GCtx, side: Side) {
  const { r, S, kit, gk } = c;
  const gear = gk.gear;
  if (!gear.vambrace) return;
  const e = side === 'F' ? S.eF : S.eB, h = side === 'F' ? S.hF : S.hB;
  const L = kit.body.limb;
  const P = (t: number): V2 => [e[0] + (h[0] - e[0]) * t, e[1] + (h[1] - e[1]) * t];
  const bias = side === 'B' ? -0.14 : 0.04;
  const m = gear.heavy || gear.tier >= 4 ? gk.m.plate : c.kit.id.leather;
  const g = r.newGroup();
  const [ax, ay] = P(0.34), [bx, by] = P(0.86);
  // slim guard hugging the forearm (a fat one turns the short chibi arm into a lump)
  r.capsule(ax, ay, bx, by, L + 0.15, L + 0.35, m, { g, bias });
  if (gear.tier >= 3) r.capsule(...P(0.8), ...P(0.9), L + 0.45, L + 0.45, gk.m.trim, { clip: m, line: -1 });
  if (gear.tier >= 5) {
    // elbow fin sweeping back
    const dx = h[0] - e[0], dy = h[1] - e[1], l = Math.hypot(dx, dy) || 1;
    const ux = dx / l, uy = dy / l;
    const fin: V2 = [ax - ux * 2.4 - uy * 1.3, ay - uy * 2.4 + ux * 1.3];
    r.poly([ax - uy * (L + 0.2), ay + ux * (L + 0.2), fin[0], fin[1], ax + ux * 1.4 - uy * (L + 0.4), ay + uy * 1.4 + ux * (L + 0.4)], gk.m.trim, { g: r.newGroup(), bias });
  }
}

export function drawGearLeg(c: GCtx, side: Side) {
  const { r, S, kit, gk } = c;
  const gear = gk.gear;
  if (!gear.greaves) return;
  const k = side === 'F' ? S.kF : S.kB, f = side === 'F' ? S.fF : S.fB;
  const L = kit.body.limb;
  const bias = side === 'B' ? -0.16 : 0;
  const P = (t: number): V2 => [k[0] + (f[0] - k[0]) * t, k[1] + (f[1] - 1 - k[1]) * t];
  const g = r.newGroup();
  // shin guard: plate from below the knee to the ankle, pointed knee flare on top
  const [ax, ay] = P(0.02), [bx, by] = P(0.78);
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const w0 = L + 0.75, w1 = L + 0.45;
  r.poly([ax + nx * w0, ay + ny * w0, ax - dx * 0.25, ay - dy * 0.25 - 0.6, ax - nx * w0, ay - ny * w0, bx - nx * w1, by - ny * w1, bx + nx * w1, by + ny * w1], gk.m.plate, { g, bias });
  r.capsule(...P(0.1), ...P(0.7), 0.16, 0.1, gk.m.plate, { clip: gk.m.plate, line: -1, level: 4 });
  r.capsule(bx - nx * w1, by - ny * w1, bx + nx * w1, by + ny * w1, 0.35, 0.35, gk.m.trim, { clip: gk.m.plate, line: -1 });
  if (gear.tier >= 4) r.capsule(ax + nx * w0 * 0.9, ay + ny * w0 * 0.9, ax - dx * 0.22, ay - dy * 0.22 - 0.5, 0.3, 0.2, gk.m.trim, { clip: gk.m.plate, line: -1 });
}

// ------------------------------------------------------------------ HEAD: ornaments + earring
export function drawGearHead(c: GCtx) {
  const { r, S, kit, gk, app, pose } = c;
  const gear = gk.gear;
  if (c.back) return;
  const B = kit.body;
  const hx = S.hx, hy = S.hy;
  const hs = B.headRx / 8.2;
  const covered = app.headwear === 'hood' || app.headwear === 'helmet' || app.headwear === 'hat' || app.headwear === 'strawhat';
  // earring (below the ear)
  if (gear.earring && app.headwear !== 'hood' && app.headwear !== 'helmet') {
    const ex = hx - 3.2 * hs, ey = hy + 3.2 * hs;
    r.ellipse(ex, ey, 0.32, 0.32, gk.m.trim, { g: r.newGroup() });
    r.capsule(ex, ey + 0.2, ex - pose.sway * 0.15, ey + 1.0, 0.12, 0.12, gk.m.trim, { g: r.newGroup() });
    r.poly([ex - pose.sway * 0.15, ey + 0.8, ex + 0.45 - pose.sway * 0.15, ey + 1.6, ex - pose.sway * 0.15, ey + 2.5, ex - 0.45 - pose.sway * 0.15, ey + 1.6], gear.glow ? gk.m.gemE : gk.m.gem, { g: r.newGroup() });
  }
  const orn = gear.hairOrnament;
  if (orn === 'none') return;
  if (covered && orn !== 'feather') return;
  // ornament anchor: upper back side of the head
  const ax = hx - B.headRx * 0.62, ay = hy - B.headRy * 0.55;
  const g = r.newGroup();
  switch (orn) {
    case 'pin': {
      r.capsule(ax - 1.6 * hs, ay + 1.2 * hs, ax + 1.4 * hs, ay - 0.8 * hs, 0.32, 0.32, gk.m.trim, { g });
      gem(c, ax + 1.6 * hs, ay - 1.0 * hs, 0.6 * hs);
      if (gear.tier >= 4) for (let i = 0; i < 2; i++) r.capsule(ax - 1.4 * hs, ay + 1.2 * hs, ax - 1.8 * hs - i * 0.5, ay + 3.2 * hs + i * 0.6, 0.12, 0.12, gk.m.trim, { g: r.newGroup() });
      break;
    }
    case 'flower': {
      const R = 1.25 * hs;
      for (let i = 0; i < 5; i++) {
        const a = rad(i * 72 - 90);
        r.ellipse(ax + Math.cos(a) * R, ay + Math.sin(a) * R, R * 0.85, R * 0.85, gk.m.flower, { g });
      }
      r.ellipse(ax, ay, R * 0.6, R * 0.6, gk.m.trim, { g: r.newGroup() });
      if (gear.tier >= 3) r.poly(lockPts(ax + R * 0.6, ay + R * 0.4, ax + R * 3.0, ay + R * 1.4, R * 0.7, 0.4, 0), c.kit.id.leaf, { g: r.newGroup() });
      break;
    }
    case 'feather': {
      const bx = covered ? hx - B.headRx * 0.75 : ax, by = covered ? hy - B.headRy * 0.9 : ay;
      const tx = bx - 4.5 * hs - pose.sway * 0.6, ty = by - 5.5 * hs - pose.lift * 0.5;
      r.poly(lockPts(bx, by, tx, ty, 1.2 * hs, -1.2, 0.1), gk.m.feather, { g });
      r.capsule(bx, by, (bx + tx) / 2 - 0.3, (by + ty) / 2, 0.12, 0.06, gk.m.feather, { clip: gk.m.feather, line: -1, level: 1 });
      if (gear.tier >= 3) r.poly(lockPts(bx + 0.3, by, tx + 2.2 * hs, ty - 0.2, 0.9 * hs, -0.8, 0.1), gk.m.tail, { g: r.newGroup() });
      gem(c, bx, by, 0.55 * hs);
      break;
    }
    case 'ribbon': {
      const m = c.kit.id.acc;
      r.poly([ax, ay, ax - 2.6 * hs, ay - 2.0 * hs, ax - 2.8 * hs, ay + 0.6 * hs], m, { g });
      r.poly([ax, ay, ax + 2.4 * hs, ay - 2.2 * hs, ax + 2.6 * hs, ay + 0.4 * hs], m, { g });
      streamer(r, flow(ax, ay, 5 * hs, 0.4, pose.sway, pose.lift, { N: 6 }), 0.45, 0.75, m, { g: r.newGroup() });
      r.ellipse(ax, ay, 0.75 * hs, 0.75 * hs, gear.tier >= 2 ? gk.m.trim : m, { g: r.newGroup() });
      break;
    }
    case 'crystal': {
      for (let i = 0; i < 3; i++) {
        const a = rad(-150 + i * 35), L2 = (2.2 + (i === 1 ? 1.2 : 0)) * hs;
        const tx = ax + Math.cos(a) * L2, ty = ay + Math.sin(a) * L2;
        const px = -Math.sin(a) * 0.6 * hs, py = Math.cos(a) * 0.6 * hs;
        r.poly([ax + px, ay + py, tx + px * 0.5, ty + py * 0.5, tx + Math.cos(a) * 0.8, ty + Math.sin(a) * 0.8, tx - px * 0.5, ty - py * 0.5, ax - px, ay - py], gear.glow ? gk.m.gemE : gk.m.gem, { g: r.newGroup() });
      }
      r.ellipse(ax, ay, 0.7 * hs, 0.7 * hs, gk.m.trim, { g });
      break;
    }
    case 'horns-small': {
      for (const [dx, s] of [[-1.2, 0.85], [2.2, 1]] as const) {
        const bx = hx + dx * hs, by = hy - B.headRy * 0.88;
        r.poly(lockPts(bx, by + 0.6, bx - 1.6 * hs * s, by - 3.2 * hs * s, 1.0 * hs * s, -0.6, 0), c.kit.id.bone, { g: r.newGroup(), bias: dx < 0 ? -0.15 : 0 });
      }
      break;
    }
  }
  void k01;
}

// ------------------------------------------------------------------ S-rank aura sparkles
export function drawGearSparkles(c: GCtx) {
  const { r, S, gk, pose } = c;
  if (gk.gear.tier < 5 || c.back) return;
  const R = rng(c.o.seed + 77);
  const ph = (pose.y + pose.sway) * 0.7;
  for (let i = 0; i < 4; i++) {
    const a = R() * Math.PI * 2 + ph * 0.3;
    const rr = 8 + R() * 6;
    const x = S.hx * 0.3 + Math.cos(a) * rr * 0.9, y = (S.neckY + S.hipY) / 2 + Math.sin(a) * rr;
    const s = 0.6 + R() * 0.6;
    r.poly(starPts(x, y, s * 1.4, s * 0.35, 4, -90), gk.m.rune, { g: c.G.fx, line: -1, under: true });
  }
}
