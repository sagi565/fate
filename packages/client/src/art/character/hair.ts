// ---------------------------------------------------------------------------
// Hair: 24 named silhouettes (HAIR_STYLES). Each style is built from a skull
// cap with a sculpted fringe window, tapered locks (each its own contour group
// so strands read), back masses that sit behind the body, and flourishes
// (spikes, buns, braids, tails). A post pass adds tinted tips (style.hairTint),
// strand grooves, the glossy ring and hair FX (float / glow / flicker).
// ---------------------------------------------------------------------------
import { HAIR_STYLES } from '@fate/shared';
import { Ctx, hairLock, lockPts, ribbon, arc } from './ctx';
import { rng } from '../core/rng';

export type HairName = typeof HAIR_STYLES[number];
export const hairName = (i: number): HairName => HAIR_STYLES[((i % HAIR_STYLES.length) + HAIR_STYLES.length) % HAIR_STYLES.length];

type Lock = [number, number, number, number]; // tip x, tip y (head-local), root half-width, bend
const LOCK_BASE = -3.4;

/** Styles whose top is tall (pressed flat under a hat). */
const TALL = new Set<HairName>(['spiky', 'flare', 'mohawk', 'mane', 'afro', 'topknot', 'messy', 'curly', 'bun']);
/** Styles with spiky tips (tint + flicker go on the tips). */
const SPIKY = new Set<HairName>(['spiky', 'flare', 'mohawk', 'mane', 'messy', 'shaggy']);

/** Silhouette tufts per style: count, angle range (deg, 0 = face side, -90 = top, ±180 = back), length, root half-width. */
const TUFTS: Partial<Record<HairName, { n: number; a0: number; a1: number; len: number; w: number; sweep?: number }>> = {
  short:     { n: 4, a0: -90, a1: -190, len: 2.4, w: 2.8 },
  long:      { n: 3, a0: -110, a1: -185, len: 2.0, w: 2.8 },
  waves:     { n: 3, a0: -110, a1: -185, len: 2.2, w: 2.8 },
  hime:      { n: 2, a0: -90, a1: -150, len: 1.4, w: 2.6 },
  ponytail:  { n: 3, a0: -70, a1: -140, len: 1.8, w: 2.4 },
  twintails: { n: 3, a0: -70, a1: -140, len: 1.8, w: 2.4 },
  pigtails:  { n: 4, a0: -65, a1: -170, len: 2.2, w: 2.6 },
  braid:     { n: 3, a0: -70, a1: -160, len: 1.8, w: 2.4 },
  sideswept: { n: 6, a0: -50, a1: -185, len: 3.0, w: 2.9, sweep: 50 },
  shaggy:    { n: 6, a0: -50, a1: -190, len: 3.0, w: 2.9, sweep: 50 },
  bun:       { n: 2, a0: -60, a1: -110, len: 1.4, w: 2.2 },
};

interface Rec { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; w: number; tip: boolean; blade?: boolean }

/** Per-frame hair painter: remembers every lock so tint / glow / flicker passes can follow the silhouette. */
class HairPainter {
  recs: Rec[] = [];
  constructor(public c: Ctx) {}
  /** tapered lock with its own contour group (strand separation) */
  lock(x0: number, y0: number, x1: number, y1: number, w: number, bend: number, o: { g?: number; m?: number; tip?: boolean; keep?: (lx: number, ly: number) => boolean; own?: boolean; bias?: number; blade?: boolean; cx?: number; hw?: number } = {}) {
    const { r, kit } = this.c;
    // keep tall spikes inside the frame (the chibi head is big; floating hair rises further)
    const yTop = (1.4 - r.T.oy) / r.T.sy;
    if (y1 < yTop) y1 = yTop + (y1 - yTop) * 0.15;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    const cx = (x0 + x1) / 2 + (-dy / len) * bend, cy = (y0 + y1) / 2 + (dx / len) * bend;
    const g = o.g ?? (o.own === false ? this.c.G.hair : r.newGroup());
    r.poly(o.blade ? bladePts(x0, y0, x1, y1, w, bend) : lockPts(x0, y0, x1, y1, w, bend), o.m ?? kit.id.hair, { g, line: 0, lw: 0.3, keep: o.keep, bias: o.bias, cx: o.cx, hw: o.hw });
    this.recs.push({ x0, y0, cx, cy, x1, y1, w, tip: o.tip !== false, blade: o.blade });
  }
  /** tint the outer part of each recorded lock (clipped to hair) */
  tint(from = 0.55, m?: number) {
    const { r, kit } = this.c;
    const hair = kit.id.hair, M = m ?? kit.id.hairTip;
    for (const L of this.recs) {
      if (!L.tip) continue;
      const a = from;
      // de Casteljau sub-curve t in [a, 1]
      const qx = (1 - a) * (1 - a) * L.x0 + 2 * (1 - a) * a * L.cx + a * a * L.x1;
      const qy = (1 - a) * (1 - a) * L.y0 + 2 * (1 - a) * a * L.cy + a * a * L.y1;
      const cx = (1 - a) * L.cx + a * L.x1, cy = (1 - a) * L.cy + a * L.y1;
      const w = L.w * Math.pow(1 - a, 0.85) + 0.5;
      // straight-ish sub lock: express as bend from chord midpoint
      const mx = (qx + L.x1) / 2, my = (qy + L.y1) / 2;
      const dx = L.x1 - qx, dy = L.y1 - qy, len = Math.hypot(dx, dy) || 1;
      const bend = ((cx - mx) * -dy + (cy - my) * dx) / len;
      if (L.blade) {
        // a blade lock: tint its own silhouette below the split point (so the tint never spills onto the neighbours)
        const dX = L.x1 - L.x0, dY = L.y1 - L.y0, l2 = dX * dX + dY * dY || 1;
        const lb = Math.hypot(L.x1 - L.x0, L.y1 - L.y0) || 1, b = ((L.cx - (L.x0 + L.x1) / 2) * -dY + (L.cy - (L.y0 + L.y1) / 2) * dX) / lb;
        r.poly(bladePts(L.x0, L.y0, L.x1, L.y1, L.w, b), M, { clip: hair, line: -1, keep: (lx, ly) => ((lx - L.x0) * dX + (ly - L.y0) * dY) / l2 > a });
      } else r.poly(lockPts(qx, qy, L.x1, L.y1, w, bend), M, { clip: hair, line: -1 });
    }
  }
  /** soft emissive halo behind the hair silhouette */
  glow() {
    const { r, kit } = this.c;
    for (const L of this.recs) r.poly(lockPts(L.x0, L.y0, L.x1, L.y1, L.w + 1.1, 0, 0.6), kit.id.hairGlow, { under: true, line: -1, g: this.c.G.fx });
  }
  /** little flames / sparks licking off the tips */
  flicker(phase: number) {
    const { r, kit } = this.c;
    const R = rng(this.c.o.seed + Math.round(phase * 7));
    let n = 0;
    for (const L of this.recs) {
      if (!L.tip || L.y1 > L.y0 + 2) continue; // only upward/sideways tips
      if (R() < 0.45) continue;
      const dx = L.x1 - L.cx, dy = L.y1 - L.cy, len = Math.hypot(dx, dy) || 1;
      const k = 1.6 + R() * 1.8;
      const wob = (R() - 0.5) * 1.6;
      r.poly(lockPts(L.x1 - (dx / len) * 1.2, L.y1 - (dy / len) * 1.2, L.x1 + (dx / len) * k + wob, L.y1 + (dy / len) * k - 0.6, 0.75, wob * 0.4), kit.id.hairFlick, { g: this.c.G.fx, line: -1 });
      if (n++ % 2 === 0) r.px(L.x1 + (R() - 0.5) * 3, L.y1 - 1.5 - R() * 2, kit.id.hairFlick, 4, { g: this.c.G.fx, r: 0.35 });
    }
  }
}

/** A blade-shaped lock: narrow at the crown root, full in the middle, sharp at the tip (bangs, layered strands). */
function bladePts(x0: number, y0: number, x1: number, y1: number, w: number, bend: number, N = 12): number[] {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const cx = (x0 + x1) / 2 + (-dy / len) * bend, cy = (y0 + y1) / 2 + (dx / len) * bend;
  const left: number[] = [], right: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const hw = w * Math.pow(Math.min(1, 0.18 + t / 0.42), 0.8) * Math.pow(u, 0.9);
    left.push(px - (ty / tl) * hw, py + (tx / tl) * hw);
    right.push(px + (ty / tl) * hw, py - (tx / tl) * hw);
  }
  const back: number[] = [];
  for (let i = right.length - 2; i >= 0; i -= 2) back.push(right[i], right[i + 1]);
  return [...left, ...back];
}

/** Ink parting along one side of a blade lock, fading in from mid-length to the tip (Maple-style strand lines). */
function strandLine(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, bend: number) {
  const { r, kit } = c;
  const hair = kit.id.hair;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const cx = (x0 + x1) / 2 + (-dy / len) * bend, cy = (y0 + y1) / 2 + (dx / len) * bend;
  const P = (t: number, side: number): [number, number] => {
    const u = 1 - t;
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const hw = w * Math.pow(Math.min(1, 0.18 + t / 0.42), 0.8) * Math.pow(u, 0.9) * 0.78;
    return [px + (ty / tl) * hw * side, py - (tx / tl) * hw * side];
  };
  // one tapered sliver polygon (analytic AA edge; a capsule chain this thin would alias into dashes)
  const N = 8, Lp: number[] = [], Rp: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = 0.48 + (i / N) * 0.46;
    const [px, py] = P(t, 1);
    const [qx, qy] = P(Math.min(1, t + 0.02), 1);
    const tl = Math.hypot(qx - px, qy - py) || 1;
    const k = 0.04 + 0.16 * Math.sin(((t - 0.48) / 0.46) * Math.PI * 0.85);
    const nx = -(qy - py) / tl, ny = (qx - px) / tl;
    Lp.push(px + nx * k, py + ny * k); Rp.push(px - nx * k, py - ny * k);
  }
  const back: number[] = [];
  for (let i = Rp.length - 2; i >= 0; i -= 2) back.push(Rp[i], Rp[i + 1]);
  r.poly([...Lp, ...back], hair, { clip: hair, line: -1, level: 0.35 });
}

function fx(c: Ctx) {
  const f = c.st.hairFx ?? 'none';
  return { float: f === 'float', glow: f === 'glow', flicker: f === 'flicker' };
}

// ============================================================ back layer
export function drawHairBack(c: Ctx) {
  const { r, S, kit, pose } = c;
  const id = kit.id, g = c.G.hairBack;
  const name = hairName(c.hs);
  const F = fx(c);
  const hx = S.hx, hy = S.hy;
  const sw = pose.sway, lf = pose.lift + (F.float ? 3 : 0);
  const H = new HairPainter(c);
  const hair = id.hair;
  const groove = (x0: number, y0: number, x1: number, y1: number, w = 0.22) =>
    r.capsule(x0, y0, x1, y1, w, w * 0.5, hair, { clip: hair, line: -1, level: 1.1 });
  switch (name) {
    case 'hime': {
      // blunt-cut curtain: one straight sheet + a few strand grooves
      const len = 18.5;
      r.poly([hx - 7.8, hy - 2, hx + 1, hy - 3, hx + 0.6, hy + 8, hx - 1.2 - sw * 0.6, hy + len - lf, hx - 4 - sw * 0.8, hy + len + 0.4 - lf, hx - 7.4 - sw, hy + len - lf * 1.1, hx - 9 - sw * 0.4, hy + 6],
        hair, { g, bias: -0.08 });
      r.rect(hx - 7.6 - sw, hy + len - 1.6 - lf, 8.6, 0.25, hair, { clip: hair, line: -1, level: 1 });
      groove(hx - 4, hy + 2, hx - 4.6 - sw * 0.7, hy + len - 2 - lf);
      groove(hx - 1.6, hy + 3, hx - 2.2 - sw * 0.6, hy + len - 3 - lf);
      groove(hx - 6.4, hy + 2, hx - 6.9 - sw * 0.8, hy + len - 2.5 - lf);
      break;
    }
    case 'long': case 'waves': {
      // flowing layered strands: a filler sheet + long blade locks with sharp, uneven tips
      const wv = name === 'waves';
      const len = wv ? 18.5 : 17;
      r.poly([hx - 7.6, hy - 2, hx + 0.6, hy - 3, hx + 0.2, hy + 7, hx - 2 - sw * 0.6, hy + len - 3 - lf, hx - 7 - sw, hy + len - 3.5 - lf * 1.1, hx - 8.8 - sw * 0.4, hy + 5],
        hair, { g, bias: -0.1 });
      const R = rng(c.o.seed + 211);
      const n = 5 + (c.o.seed % 2);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const x0 = hx + 0.2 - t * 8.4, y0 = hy - 1.5 + Math.abs(t - 0.4) * 3;
        const L = len - Math.abs(t - 0.45) * 4.5 + (R() - 0.5) * 2.4;
        const x1 = x0 - 1.2 - t * 1.6 - sw * (0.7 + t * 0.5) + (wv ? Math.sin(i * 2.1) * 1.2 : 0), y1 = hy + L - lf * (0.8 + t * 0.4);
        H.lock(x0, y0, x1, y1, 2.8 + R() * 0.6, (wv ? (i % 2 ? 1.8 : -1.8) : (R() - 0.5) * 1.4), { g: r.newGroup() });
      }
      break;
    }
    case 'bob': case 'shaggy': {
      r.ellipse(hx - 1.5, hy + 1.5, 8.8, 7.8, hair, { g, bias: -0.1 });
      if (name === 'shaggy') for (let i = 0; i < 5; i++) {
        const x = hx - 8 + i * 2.2;
        H.lock(x + 1.5, hy + 2, x - sw * 0.5, hy + 9.5 + (i % 2) * 1.4 - lf * 0.5, 1.6, -0.4, { g, own: false });
      }
      break;
    }
    case 'curly': case 'afro': {
      const big = name === 'afro';
      r.ellipse(hx - 2, hy + (big ? 1 : 2), big ? 9 : 7.5, big ? 8 : 7, hair, { g, bias: -0.1 });
      break;
    }
    case 'ponytail': {
      // high tail tied at the back of the crown, two segments with overlap + a fluffed end
      const tx = hx - 7.5, ty = hy - 5.5;
      const mx = tx - 4 - sw * 0.7, my = ty + 3.5 - lf * 0.6;
      const ex = mx - 2 - sw * 1.1, ey = my + 8.5 - lf * 1.1;
      H.lock(tx + 1, ty - 1, mx, my, 3.0, 0.8, { g, own: false, tip: false });
      H.lock(mx + 1, my - 1.2, ex, ey, 2.8, 1.2, { g, own: false });
      H.lock(mx + 0.4, my, ex + 2, ey - 1, 1.8, -0.6, { g, own: false });
      groove(tx - 1, ty + 1, ex + 0.6, ey - 3);
      break;
    }
    case 'twintails': {
      for (const k of [0, 1]) {
        const tx = hx - 7.2 + k * 2.6, ty = hy - 5.2 - k * 2.4;
        const ex = tx - 4 - sw * 1.2 - k * 1.5, ey = ty + 16 + k - lf;
        H.lock(tx, ty, (tx + ex) / 2 - 1.5, (ty + ey) / 2, 2.7, -0.6, { g, own: false, tip: false });
        H.lock((tx + ex) / 2 - 1, (ty + ey) / 2 - 1.5, ex, ey, 2.5, 1.0, { g, own: false });
      }
      break;
    }
    case 'pigtails': {
      for (const k of [0]) {
        const tx = hx - 6.5, ty = hy + 2.5;
        const ex = tx - 2 - sw * 0.8 - k, ey = ty + 7.5 - lf * 0.6;
        H.lock(tx, ty, ex, ey, 2.6, 1.0 - k * 1.6, { g, own: false });
        r.ellipse(tx + 0.2, ty + 0.2, 1.3, 1.2, id.acc, { g });
      }
      break;
    }
    case 'sideswept': if (!c.back) r.poly([hx - 8, hy - 1, hx - 3, hy - 1, hx - 4, hy + 7, hx - 8 - sw * 0.4, hy + 6], hair, { g, bias: -0.1 }); break;
    case 'bun': r.ellipse(hx - 4.8, hy - 7.6, 3.8, 3.4, hair, { g }); break;
    case 'mane': {
      // wild mane: a fan of thick locks past the shoulders
      const R = rng(c.o.seed + 13);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.55 + i * 0.11);
        const rx0 = hx - 2 + Math.cos(a) * 4, ry0 = hy - 1 + Math.sin(a) * 3;
        const L = 11 + R() * 3;
        H.lock(rx0, ry0 - 3, hx - 3 + Math.cos(a) * L - sw * 0.8, hy + 2.5 + Math.sin(a) * L * 0.8 - lf * 0.6, 3.6, -1.2 - R() * 1.2, { g: r.newGroup() });
      }
      break;
    }
    case 'flare': {
      // two back spikes behind the head give the silhouette depth
      const up = F.float ? 2.5 : 0;
      H.lock(hx - 6, hy - 3, hx - 15.5 - sw * 0.5, hy + 1 - lf * 0.4 - up * 0.5, 3.2, -0.8, { g });
      H.lock(hx - 5, hy, hx - 12.5 - sw * 0.5, hy + 6 - lf * 0.3, 2.6, -0.6, { g });
      break;
    }
    case 'braid': case 'topknot': case 'slick': case 'undercut': case 'mohawk': case 'buzz': case 'bald': case 'short': case 'spiky': case 'messy':
      break;
  }
  if (c.st.hairTint && H.recs.length) H.tint(0.6);
  if (F.glow || F.float) H.glow();
}

// ============================================================ front layer
interface Cfg {
  lowBack: number;   // how far down the hair reaches behind the ear / at the nape (head-local y)
  backEdge: number;  // x where the side hair hands over to the fringe
  locks: Lock[] | null;
  sweep?: number;    // fringe lock roots lean back by this much
  edge?: (X: number, seed: number) => number; // sculpted fringe edge (when no locks)
  side?: 'none' | 'short' | 'long' | 'chin';
  cap?: { dx?: number; dy?: number; sx?: number; sy?: number };
}

const saw = (X: number, seed: number, period = 3) => { const t = X + (seed % 3); return Math.abs(((t % period) + period) % period - period / 2) / (period / 2); };

function cfgOf(name: HairName): Cfg {
  switch (name) {
    case 'short': return { lowBack: 3.2, backEdge: -3, side: 'short', locks: [[-1.8, -1.3, 1.6, 0.6], [0.5, -0.8, 1.7, 0.7], [2.8, -1.6, 1.6, 0.6], [4.9, -0.8, 1.7, 0.7], [6.9, -1.7, 1.6, 0.5], [8.5, -3.1, 1.2, 0.4]] };
    case 'spiky': return { lowBack: 3.2, backEdge: -3, side: 'short', locks: [[-1.9, -0.9, 1.7, 0.9], [0.5, 0.3, 1.8, 0.8], [2.9, -1.2, 1.7, 0.7], [5.0, 0.1, 1.8, 0.8], [7.1, -1.4, 1.6, 0.6], [8.6, -3.3, 1.3, 0.4]] };
    case 'long': return { lowBack: 6, backEdge: -3, side: 'long', locks: [[-1.9, -0.4, 1.5, -0.5], [0.2, -1.0, 1.6, -0.6], [2.2, -2.2, 1.4, -0.4], [4.2, -2.0, 1.4, 0.5], [6.1, -1.0, 1.6, 0.7], [7.9, -0.3, 1.5, 0.6], [8.9, -2.0, 1.1, 0.4]], sweep: 0 };
    case 'ponytail': return { lowBack: 2.2, backEdge: -3, side: 'short', locks: [[-1.4, -1.8, 1.6, -0.6], [1.0, -1.2, 1.7, -0.6], [3.4, -1.9, 1.6, 0.5], [5.6, -1.0, 1.6, 0.6], [7.6, -1.6, 1.4, 0.5], [8.8, -3.3, 1.1, 0.4]], sweep: 0.6 };
    case 'bob': return { lowBack: 6, backEdge: -3, side: 'chin', locks: [[-1.9, -1.2, 1.4, 0.2], [0.1, -1.0, 1.5, 0.2], [2.1, -1.2, 1.5, 0.2], [4.1, -1.0, 1.5, 0.2], [6.1, -1.1, 1.5, 0.2], [7.9, -1.5, 1.4, 0.2], [9.0, -2.6, 1.0, 0.2]] };
    case 'messy': return { lowBack: 3.6, backEdge: -3, side: 'short', locks: [[-2.0, -0.8, 1.7, 1.1], [0.4, -0.2, 1.7, -0.6], [2.7, -1.4, 1.8, 1.0], [4.8, -0.4, 1.7, -0.8], [7.0, -1.2, 1.6, 0.9], [8.6, -3.0, 1.3, 0.6]] };
    case 'mohawk': return { lowBack: 0.5, backEdge: -3.5, side: 'none', locks: null, edge: () => -6 };
    case 'twintails': return { lowBack: 3.2, backEdge: -3, side: 'long', locks: [[-1.8, -1.0, 1.5, 0.3], [0.4, -0.6, 1.6, 0.3], [2.6, -1.1, 1.6, 0.3], [4.8, -0.6, 1.6, 0.3], [6.9, -1.2, 1.5, 0.3], [8.6, -2.6, 1.1, 0.3]] };
    case 'buzz': return { lowBack: 0.5, backEdge: -4, side: 'none', locks: null, edge: () => -4.8, cap: { dy: -0.8, sx: 0.97, sy: 0.94 } };
    case 'curly': return { lowBack: 3.2, backEdge: -3, side: 'none', locks: null, edge: (X, s) => -2.4 + saw(X, s) * 1.2 };
    case 'sideswept': return { lowBack: 6, backEdge: -3, side: 'long', locks: [[-1.7, -2.6, 1.5, 0.9], [0.7, -1.6, 1.8, 1.0], [3.1, -0.4, 1.9, 1.1], [5.5, 0.7, 1.9, 1.0], [7.6, 0.9, 1.6, 0.8], [8.9, -1.0, 1.2, 0.5]], sweep: 3.2 };
    case 'bun': return { lowBack: 2.4, backEdge: -3, side: 'long', locks: [[-1.2, -2.4, 1.6, -0.4], [1.2, -1.6, 1.6, -0.5], [3.6, -2.4, 1.5, 0.4], [5.8, -1.6, 1.5, 0.5], [7.8, -2.2, 1.3, 0.4], [8.9, -3.5, 1.0, 0.3]], sweep: 0.4 };
    case 'flare': return { lowBack: 3.6, backEdge: -3, side: 'short', locks: [[-1.6, -1.6, 1.7, 1.0], [1.4, 0.6, 1.9, 1.1], [4.4, -1.0, 1.8, 1.0], [6.8, 0.2, 1.6, 0.8], [8.6, -2.8, 1.3, 0.5]], sweep: 0.8 };
    case 'mane': return { lowBack: 6, backEdge: -3, side: 'long', locks: [[-1.8, -0.4, 1.8, 1.1], [0.8, 0.4, 1.9, -0.7], [3.4, -0.8, 1.9, 1.0], [5.8, 0.2, 1.8, -0.6], [7.9, -1.0, 1.6, 0.8], [9.0, -2.6, 1.2, 0.5]] };
    case 'slick': return { lowBack: 2.4, backEdge: -3, side: 'none', locks: null, edge: (X) => -4.6 - Math.max(0, X - 2) * 0.12 };
    case 'undercut': return { lowBack: 0.2, backEdge: -3, side: 'none', locks: [[4.2, -1.6, 1.6, 1.0], [6.6, 0.4, 1.8, 1.0], [8.6, 1.0, 1.4, 0.7]], sweep: 3.6 };
    case 'braid': return { lowBack: 2.6, backEdge: -3, side: 'short', locks: [[-1.6, -2.0, 1.5, -0.8], [0.6, -1.0, 1.6, -0.8], [2.8, -2.2, 1.3, -0.5], [4.6, -2.2, 1.3, 0.5], [6.5, -1.2, 1.5, 0.8], [8.4, -1.4, 1.4, 0.6], [9.0, -3.0, 1.0, 0.4]], sweep: 0 };
    case 'afro': return { lowBack: 3.2, backEdge: -3, side: 'none', locks: null, edge: (X, s) => -3.2 + saw(X, s, 2.4) * 0.8 };
    case 'hime': return { lowBack: 6, backEdge: -3, side: 'chin', locks: [[-1.8, -0.8, 1.3, 0], [0.2, -0.6, 1.4, 0], [2.2, -0.7, 1.4, 0], [4.2, -0.6, 1.4, 0], [6.2, -0.7, 1.4, 0], [8.0, -0.9, 1.3, 0], [9.1, -1.6, 1.0, 0]], sweep: 0 };
    case 'topknot': return { lowBack: 1.2, backEdge: -3.5, side: 'short', locks: null, edge: (X) => -4.4 + Math.max(0, X - 4) * 0.3 };
    case 'shaggy': return { lowBack: 5.4, backEdge: -3, side: 'long', locks: [[-1.9, 0.2, 1.7, 0.8], [0.4, 0.8, 1.8, -0.7], [2.8, -0.6, 1.8, 0.8], [5.0, 0.6, 1.8, -0.6], [7.2, -0.4, 1.6, 0.7], [8.9, -1.8, 1.3, 0.4]] };
    case 'pigtails': return { lowBack: 3.6, backEdge: -3, side: 'short', locks: [[-1.8, -1.2, 1.5, 0.4], [0.4, -0.6, 1.6, 0.4], [2.6, -1.3, 1.6, 0.4], [4.8, -0.6, 1.6, 0.4], [6.9, -1.3, 1.5, 0.3], [8.6, -2.8, 1.1, 0.3]] };
    case 'waves': return { lowBack: 6, backEdge: -3, side: 'long', locks: [[-1.6, -1.6, 1.5, -1.0], [0.6, -0.4, 1.7, -1.0], [2.8, -1.8, 1.4, -0.7], [4.8, -1.6, 1.4, 0.8], [6.8, -0.6, 1.6, 1.0], [8.6, -0.4, 1.4, 0.8], [9.2, -2.2, 1.0, 0.4]], sweep: 0 };
    case 'bald': return { lowBack: 0, backEdge: 0, side: 'none', locks: null };
  }
}

export function drawHair(c: Ctx) {
  const { r, S, kit, pose } = c;
  const id = kit.id, g = c.G.hair;
  const hx = S.hx, hy = S.hy;
  const name = hairName(c.hs);
  const seed = c.o.seed;
  const back = c.back;
  const F = fx(c);
  const hw = c.app.headwear;
  if (hw === 'hood' || (hw === 'helmet' && c.st.headVariant !== 'open')) return; // fully covered (hood paints its own fringe)
  const H = new HairPainter(c);
  const hair = id.hair;
  const sw = pose.sway, lf = pose.lift + (F.float ? 3 : 0);
  const up = F.float ? 2.6 : 0; // extra rise of spike tips
  const tall = !c.capped || !TALL.has(name);

  if (name === 'bald') {
    // polished scalp: a soft specular streak on the skin
    r.ellipse(hx - 2.4, hy - 5.2, 2.6, 1.1, id.skin, { g: c.G.head, clip: id.skin, line: -1, level: 3.6 });
    r.ellipse(hx - 3.2, hy - 5.5, 0.9, 0.5, id.skin, { g: c.G.head, clip: id.skin, line: -1, level: 4 });
    return;
  }
  const C = cfgOf(name);
  const locks = !back && C.locks ? C.locks.map(([x, y, w, b], i) => { const R = rng(seed + 31 + i); return [x + (R() - 0.5) * 0.3, y + (R() - 0.5) * 0.5, w, b] as Lock; }) : null;
  const vol = TUFTS[name] ? 1.25 : 0.8;
  const rx = (kit.body.headRx + vol) * (C.cap?.sx ?? 1), ry = (kit.body.headRy + vol * 0.6) * (C.cap?.sy ?? 1);
  const shaved = name === 'mohawk' || name === 'undercut';

  // ---- volume behind the cap but in front of the back layer
  if ((name === 'curly' || name === 'afro') && tall) {
    // one soft cloud: a big mass + bumps on the silhouette (same group, no inner lines) + curl texture
    const big = name === 'afro';
    const R = rng(seed + 9);
    const cx = hx - (big ? 1.4 : 1), cy = hy - (big ? 3.4 : 2);
    const RX = big ? 11.6 : 9.4, RY = big ? 10.2 : 8.4;
    const face = (lx: number, ly: number) => back || ((lx - hx - 3.8) / 6.9) ** 2 + ((ly - hy - 2.8) / (big ? 6.5 : 6.0)) ** 2 > 1;
    const n = big ? 11 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      r.ellipse(cx + Math.cos(a) * RX * 0.82, cy + Math.sin(a) * RY * 0.82, 3.3 + R() * 0.6, 3.0 + R() * 0.5, hair, { g, keep: face });
    }
    r.ellipse(cx, cy, RX * 0.92, RY * 0.92, hair, { g, keep: face });
    // curl texture: little inked "c" crescents (each curl's shadow side) + a lit dot on its crown
    for (let i = 0; i < (big ? 13 : 9); i++) {
      const a = R() * Math.PI * 2, d = 0.25 + R() * 0.6;
      const px = cx + Math.cos(a) * RX * d, py = cy + Math.sin(a) * RY * d;
      const cr = 1.1 + R() * 0.5;
      arc(r, px, py, cr, cr * 0.9, 20, 160, 0.2, 0.08, hair, 0.5, undefined, { clip: hair, keep: face });
      r.ellipse(px - cr * 0.3, py - cr * 0.35, 0.5, 0.32, hair, { clip: hair, line: -1, level: 3.3, keep: face });
    }
  }

  // ---- volume tufts: sharp locks breaking the silhouette around the crown and nape (drawn under the cap)
  const TF = TUFTS[name];
  if (TF && (tall || !c.capped)) {
    const R = rng(seed + 401);
    const n = TF.n + (seed % 2);
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const deg = TF.a0 + (TF.a1 - TF.a0) * t + (R() - 0.5) * 10;
      const a = (deg * Math.PI) / 180;
      // a layered lock that hugs the skull and flicks out: root on the crown, tip further round toward the nape
      const x0 = hx - 0.6 + Math.cos(a) * rx * 0.62, y0 = hy - 1.2 + Math.sin(a) * ry * 0.62;
      // per-name texture: sharp spiky layers or soft rounded scallops
      const soft = (seed >>> 21) % 3 === 0;
      const len = (TF.len + 1.2) * (0.8 + R() * 0.45) * (c.capped ? 0.5 : 1) * (soft ? 0.6 : 1);
      const a1 = a - ((TF.sweep ?? 34) * Math.PI) / 180;
      const ex = hx - 0.6 + Math.cos(a1) * (rx + len) - sw * 0.35, ey = hy - 1.2 + Math.sin(a1) * (ry + len * 0.8) - lf * 0.4 - (Math.sin(a1) < -0.5 ? up * 0.5 : 0);
      H.lock(x0, y0, ex, ey, TF.w * (soft ? 1.5 : 1.25), soft ? -2.6 - R() * 0.8 : -1.4 - R() * 1.4, { tip: true });
    }
  }

  // ---- skull cap (keeps the face window open)
  if (shaved) {
    // shaved sides: a stubble-toned scalp (only where the cap would be)
    r.ellipse(hx - 0.6, hy - 1.2, rx - 0.7, ry - 0.5, id.stubble, {
      g: c.G.head, clip: id.skin, line: -1,
      keep: (lx, ly) => { const X = lx - hx, Y = ly - hy; const t = Math.max(0, Math.min(1, (X + 4.5) / 4)); return back ? Y < 2 : Y < 0.5 - t * t * (3 - 2 * t) * 5.4; },
    });
  } else if (!((name === 'curly' || name === 'afro') && tall)) {
    r.ellipse(hx - 0.6 + (C.cap?.dx ?? 0), hy - 1.2 + (C.cap?.dy ?? 0), rx, ry, hair, {
      g,
      keep: (lx, ly) => {
        const X = lx - hx, Y = ly - hy;
        if (back) return Y < Math.max(4.5, C.lowBack + 1.5);
        const t = Math.max(0, Math.min(1, (X - C.backEdge + 2.4) / 4.6));
        const e = t * t * (3 - 2 * t);
        const edge = locks ? LOCK_BASE : (C.edge ? C.edge(X, seed) : -2.6);
        const nape = C.lowBack - Math.max(0, -X - 5) ** 2 * 0.18;
        return Y < nape + (edge - nape) * e;
      },
    });
  }
  if (name === 'buzz') {
    // short-cropped texture
    for (let i = 0; i < 18; i++) { const R = rng(seed + 50 + i); r.px(hx - 8 + R() * 13, hy - 9 + R() * 7, hair, 1, { g, r: 0.18 }); }
  }

  // ---- crown silhouettes (spikes, crests, knots); pressed flat under hats
  const crown = (deg: number, k = 0.78): [number, number] => [hx - 0.6 + Math.cos((deg * Math.PI) / 180) * rx * k, hy - 1.2 + Math.sin((deg * Math.PI) / 180) * ry * k];
  const sp = (deg: number, tx: number, ty: number, w: number, bend: number, k = 0.7) => {
    const [x0, y0] = crown(deg, k);
    const dsw = sw * (ty < -10 ? 0.45 : 0.25), dl = lf * 0.5;
    H.lock(x0, y0, hx + tx - dsw, hy + ty - dl - up * Math.max(0, -ty / 18), w, bend);
  };
  if (tall) switch (name) {
    case 'spiky':
      sp(-170, -12, -3, 2.6, 0.6); sp(-145, -10.5, -10.5, 2.8, 0.8); sp(-115, -5, -13.5, 2.8, 0.8); sp(-85, 1, -13, 2.6, 0.7); sp(-55, 7.5, -10, 2.2, 0.5);
      H.lock(hx + 1, hy - 5.5, hx + 3.2 - sw * 0.1, hy + 0.4, 1.7, 0.4); // spike between the eyes
      break;
    case 'flare': {
      // tall upswept fighter mane: a fan of big blade-like spikes, tallest at the crown, all sweeping back
      const g2 = (F.float ? 1.04 : 0.92);
      sp(-178, -14.5, -10 * g2, 3.4, 1.4);
      sp(-152, -11.5, -18 * g2, 3.7, 1.6);
      sp(-126, -6.5, -22.5 * g2, 3.8, 1.5);
      sp(-100, 0, -24 * g2, 3.6, 1.2);
      sp(-74, 5.5, -20.5 * g2, 3.2, 0.9);
      sp(-50, 9.5, -15.5 * g2, 2.8, 0.6);
      sp(-28, 11.5, -9.5 * g2, 2.0, 0.4, 0.75);
      // a short counter-spike on the brow line for a sharper read
      H.lock(hx + 2.2, hy - 6.5, hx + 6.2 - sw * 0.1, hy - 9.5 - up * 0.3, 1.5, -0.5);
      break;
    }
    case 'mane': {
      const R = rng(seed + 77);
      for (let i = 0; i < 7; i++) {
        const deg = -170 + i * 24;
        const a = (deg * Math.PI) / 180;
        const L = 13 + R() * 2.5 + (i === 3 ? 1.5 : 0);
        sp(deg, -0.6 + Math.cos(a) * L - 1.5, -1.2 + Math.sin(a) * L * 0.85, 3.0, (R() - 0.5) * 2.2);
      }
      break;
    }
    case 'mohawk': {
      for (let i = 0; i < 6; i++) {
        const x = hx + 5 - i * 2.6, y = hy - 7.2 + Math.abs(i - 2) * 0.5;
        const h = 6.5 + (i === 1 || i === 2 ? 2.2 : i === 3 ? 1.2 : 0);
        H.lock(x + 0.8, y + 2.4, x - 1.6 - sw * 0.35, y - h - lf * 0.4 - up, 1.9, 0.8);
      }
      break;
    }
    case 'messy': {
      const R = rng(seed + 5);
      for (let i = 0; i < 7; i++) {
        const deg = -175 + i * 25 + (R() - 0.5) * 12;
        const a = (deg * Math.PI) / 180;
        const L = 10 + R() * 3;
        sp(deg, -0.6 + Math.cos(a) * L, -1.2 + Math.sin(a) * L * 0.9, 2.0, (R() - 0.5) * 3);
      }
      break;
    }
    case 'topknot': {
      // knot on the crown + a short brush tail
      const kx = hx - 2.2, ky = hy - 9.8 - lf * 0.2;
      H.lock(kx + 0.5, ky + 1, kx - 4.5 - sw * 0.6, ky - 2.4 - lf * 0.3, 1.7, -0.6, { tip: true });
      r.ellipse(kx, ky, 2.4, 2.1, hair, { g: r.newGroup() });
      r.ellipse(kx + 0.3, ky + 1.5, 1.6, 0.7, id.acc, { g, line: 0 });
      break;
    }
    case 'bun': {
      const bx = hx - 4.8, by = hy - 8.4;
      r.ellipse(bx, by, 3.6, 3.2, hair, { g: r.newGroup() });
      r.capsule(bx - 2.2, by + 0.4, bx + 1.4, by - 2.2, 0.25, 0.25, hair, { clip: hair, line: -1, level: 1.1 });
      r.capsule(bx - 1.6, by + 1.8, bx + 2.2, by - 0.6, 0.25, 0.25, hair, { clip: hair, line: -1, level: 1.1 });
      r.ellipse(bx + 1.6, by + 2.2, 1.4, 1.0, id.acc, { g });
      break;
    }
    case 'afro': case 'curly': break;
  }
  if (back) {
    if (name === 'flare' && !tall) { sp(-170, -13, -6, 3, 1); }
    shine(c, hx - 1, hy - 3.5);
    finish(c, H, F, name);
    return;
  }

  // ---- nape spikes (spiky silhouettes) behind the ear
  if (SPIKY.has(name) && name !== 'mohawk') {
    for (let i = 0; i < 3; i++) {
      const x0 = hx - 8.6 + i * 1.9, y0 = hy - 1 + i * 0.4;
      H.lock(x0 + 1.2, y0 - 2, x0 - 1.4 - sw * 0.4, y0 + 4.4 - i * 0.6 - lf * 0.3, 1.6, -0.5);
    }
  }
  // ---- side locks in front of the ear
  const side = C.side ?? 'short';
  if (side !== 'none') {
    // face-framing locks in front of the ear (a main lock + a thinner layered one), and one on the far cheek
    const yEnd = side === 'long' ? 8.6 : side === 'chin' ? 6.2 : 4.6;
    // roots are cut below the cap edge so they melt into the crown (no visible root outline)
    const rootCut = (_lx: number, ly: number) => ly > hy + LOCK_BASE + 0.2;
    H.lock(hx - 3.8, hy - 7.0, hx - 2.2 - sw * 0.1, hy + yEnd - lf * 0.1, side === 'chin' ? 2.5 : 2.1, -0.7, { tip: side !== 'chin', keep: rootCut });
    if (side !== 'chin') H.lock(hx - 2.3, hy - 6.6, hx - 1.7 - sw * 0.08, hy + yEnd * 0.55 - lf * 0.1, 1.35, 0.5, { keep: rootCut });
    if (!back) H.lock(hx + 7.2, hy - 7.0, hx + 8.5 - sw * 0.05, hy + (side === 'short' ? 2.6 : side === 'chin' ? 5.4 : 6.4) - lf * 0.1, side === 'chin' ? 1.7 : 1.4, -0.5, { tip: side !== 'chin', keep: rootCut });
    if (side === 'chin') r.rect(hx - 4.6, hy + 5.8, 3.8, 0.22, hair, { clip: hair, line: -1, level: 1 });
  }
  if (name === 'hime' || name === 'long' || name === 'waves' || name === 'mane') {
    // long locks over the front shoulder
    H.lock(hx - 2.8, hy + 1, hx - 3.2 - sw * 0.4, hy + 11.5 - lf * 0.5, 1.7, name === 'waves' ? 1.2 : -0.3);
  }

  // ---- fringe locks (only below the cap edge so the crown keeps one smooth shading)
  if (locks) {
    const lsw = sw * 0.12, llf = lf * 0.25;
    const fringeDrop = name === 'hime' || name === 'bob' ? 1.2 : 1.5;
    const sweep = C.sweep ?? 0.4;
    const strands: [number, number, number, number, number, number, number][] = [];
    for (const [tx, ty, w, bend] of locks) {
      // chibi bangs: thick sharp locks that fall to the brows / upper lids (the far-side ones a little shorter)
      const drop = fringeDrop * (tx > 7.5 ? 0.6 : 1) + ((seed >>> (tx > 0 ? Math.round(tx) : 1)) % 3) * 0.35;
      // bangs may cross the lids a little, but only the lock between the eyes falls past them
      const between = tx > 2.4 && tx < 5.0;
      const tipY = Math.min(ty + drop, between ? 1.8 : 0.1);
      const x0 = hx + tx * 0.55 - 1.2 - sweep, y0 = hy - 8.6, x1 = hx + tx - lsw, y1 = hy + tipY - llf - (SPIKY.has(name) ? up * 0.3 : 0);
      // one shared group: the bangs read as one glossy mass; strand partings are inked below, toward the tips only
      H.lock(x0, y0, x1, y1, w * 1.5, bend * 1.3, { blade: true, tip: !SPIKY.has(name), g, cx: hx + 1.5, hw: rx * 1.1 });
      strands.push([x0, y0, x1, y1, w * 1.5, bend * 1.3, tx]);
    }
    strands.forEach(([x0, y0, x1, y1, w, bend], i) => { if (i % 2 === (seed >>> 4) % 2) strandLine(c, x0, y0, x1, y1, w, bend); });
  }

  // ---- style details over the cap
  switch (name) {
    case 'short':
      if (tall) H.lock(hx - 2, hy - 8, hx - 4.6 - sw * 0.3, hy - 10.8 - lf * 0.3, 1.2, 0.3);
      break;
    case 'slick': {
      // comb lines running back + two loose strands on the forehead
      for (let i = 0; i < 1; i++) {
        const y0 = hy - 7.8 + i * 1.7;
        r.capsule(hx + 5 - i * 0.8, y0 + 1.6, hx - 5, y0 - 0.2 + i * 0.5, 0.14, 0.08, hair, { clip: hair, line: -1, level: 1.3 });
      }
      r.capsule(hx + 4.5, hy - 6, hx - 6, hy - 6.6, 0.3, 0.2, hair, { clip: hair, line: -1, level: 3.2 });
      H.lock(hx + 3.2, hy - 5.2, hx + 4.4 - sw * 0.1, hy - 0.6 - lf * 0.1, 0.9, 1.2);
      H.lock(hx + 4.4, hy - 5.2, hx + 6.2 - sw * 0.1, hy - 1.6 - lf * 0.1, 0.7, 0.9);
      // slicked-back layers: blades combed from the hairline to the nape, tips flicking out behind the head
      for (let i = 0; i < 4; i++) {
        const x0 = hx + 5.5 - i * 0.6, y0 = hy - 6.8 + i * 1.2;
        const x1 = hx - 10.8 + i * 0.5 - sw * 0.5, y1 = hy - 5.5 + i * 2.6 - lf * 0.3;
        H.lock(x0, y0, x1, y1, 2.1 - i * 0.2, -1.8 + i * 0.3, { blade: true, cx: hx, hw: rx, g });
        if (i % 2 === 1) strandLine(c, x0, y0, x1, y1, 2.1 - i * 0.2, -1.8 + i * 0.3);
      }
      break;
    }
    case 'undercut': {
      // long top: one heavy wedge from the back of the crown, falling over the brow on the face side
      if (tall) r.poly([hx - 7.6, hy - 3.6, hx - 6.4, hy - 7.6, hx - 3, hy - 9.9, hx + 1.5, hy - 10.4, hx + 6, hy - 8.6, hx + 8.8, hy - 5.2, hx + 9.2 - sw * 0.1, hy - 1.2 - lf * 0.1,
        hx + 7, hy - 3.6, hx + 4.5, hy - 5.2, hx + 1, hy - 5.8, hx - 3.5, hy - 5.4], hair, { g: r.newGroup() });
      if (tall) {
        // the long top is a sweep of blade locks combed forward over the brow
        const gT = r.newGroup();
        const tips: [number, number, number][] = [[3.6, -3.4, 2.2], [6.0, -2.2, 2.4], [8.2, -0.6, 2.0], [9.4, 0.8, 1.5]];
        tips.forEach(([tx, ty, w], i) => {
          const x0 = hx - 7.5 + i * 0.6, y0 = hy - 7.4 + i * 0.9, x1 = hx + tx - sw * 0.1, y1 = hy + ty + 0.6 - lf * 0.1;
          H.lock(x0, y0, x1, y1, w * 1.55, 2.2, { blade: true, cx: hx + 1, hw: rx, g: gT });
          if (i % 2 === 0) strandLine(c, x0, y0, x1, y1, w * 1.55, 2.2);
        });
        // a few short spikes standing up at the back of the long top
        H.lock(hx - 4, hy - 8.4, hx - 9.6 - sw * 0.4, hy - 9.6 - lf * 0.3, 1.6, -0.6);
        H.lock(hx - 1, hy - 9.6, hx - 5.2 - sw * 0.4, hy - 12.2 - lf * 0.3, 1.6, -0.6);
      }
      break;
    }
    case 'braid': {
      // centre part + a single braid over the front shoulder
      r.capsule(hx + 2.4, hy - 8.6, hx + 2.8, hy - 4.6, 0.22, 0.12, hair, { clip: hair, line: -1, level: 0.9 });
      const bx = hx - 3.2, by = hy + 2.5;
      const ex = bx - 0.6 - sw * 0.4, ey = by + 12 - lf * 0.6;
      const n = 5;
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        const x0 = bx + (ex - bx) * t0, y0 = by + (ey - by) * t0, x1 = bx + (ex - bx) * t1, y1 = by + (ey - by) * t1;
        const w = 1.8 - t0 * 0.5, d = i % 2 ? 1 : -1;
        r.capsule(x0 - d * w * 0.55, y0 + 0.2, x1 + d * w * 0.35, y1 + 0.3, w * 0.72, w * 0.5, hair, { g: r.newGroup() });
      }
      r.rect(ex - 1, ey - 0.4, 2, 1, id.acc, { g });
      H.lock(ex, ey + 0.4, ex - 0.4 - sw * 0.3, ey + 3.2 - lf * 0.3, 1.2, 0.3);
      break;
    }
    case 'pigtails': {
      const tx = hx - 3.6, ty = hy + 3.6;
      H.lock(tx, ty - 0.5, tx - 0.8 - sw * 0.6, ty + 8.5 - lf * 0.5, 2.5, -0.9);
      r.ellipse(tx, ty, 1.3, 1.2, id.acc, { g });
      break;
    }
    case 'twintails':
      r.ellipse(hx - 7.2, hy - 5.2, 1.4, 1.3, id.acc, { g }); r.ellipse(hx - 4.6, hy - 7.6, 1.4, 1.3, id.acc, { g });
      break;
    case 'ponytail':
      r.ellipse(hx - 7.4, hy - 5.4, 1.5, 1.5, id.acc, { g });
      break;
    case 'topknot': if (!tall) break;
      break;
    case 'shaggy': {
      // choppy layers over the ears
      for (let i = 0; i < 3; i++) H.lock(hx - 8 + i * 1.6, hy - 3 + i, hx - 8.6 + i * 1.8 - sw * 0.3, hy + 5 + i * 0.8 - lf * 0.3, 1.5, i % 2 ? 0.6 : -0.6);
      break;
    }
    case 'waves': case 'long':
      break;
  }

  shine(c, hx - 1.2, hy - 4.6);
  finish(c, H, F, name);
  // elemental touch: fire hair embers for high ranks (kept from v1)
  if ((c.o.rank === 'S' || c.o.rank === 'A') && c.o.flags.includes('elem:fire') && !F.flicker) {
    r.px(hx - 5, hy - 7, id.elemE, 4); r.px(hx - 2, hy - 9, id.elemE, 3);
  }
}

function finish(c: Ctx, H: HairPainter, F: ReturnType<typeof fx>, name: HairName) {
  if (c.st.hairTint) {
    if (SPIKY.has(name) || name === 'undercut' || name === 'topknot') H.tint(name === 'mane' ? 0.7 : 0.55);
    else {
      // streak: one fringe lock + the very ends
      const keep = H.recs;
      const pick = keep.filter((l) => l.tip);
      const streak = pick[Math.floor(pick.length / 2)];
      if (streak) { H.recs = [streak]; H.tint(0.0); }
      H.recs = keep;
      H.tint(0.72);
    }
  }
  if (F.glow || F.float) H.glow();
  if (F.flicker) H.flicker(c.pose.sway + c.pose.y * 2 + c.pose.lift);
  if (F.float && !c.back) {
    // rising energy wisps off the top of the head
    const { r, S, kit } = c;
    r.px(S.hx - 3, S.hy - 14 - c.pose.sway, kit.id.hairGlow, 4, { g: c.G.fx, r: 0.4 });
    r.px(S.hx + 4, S.hy - 12 - c.pose.sway * 0.6, kit.id.hairGlow, 4, { g: c.G.fx, r: 0.3 });
  }
}

/** Anime-style glossy "angel ring" on hair (only over hair texels). */
export function shine(c: Ctx, cx: number, cy: number) {
  const { r, kit } = c;
  const hair = kit.id.hair;
  // glossy "angel ring": a row of short tapered highlight dashes following the crown curvature
  const n = 5;
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1) - 0.5;
    const x = cx + t * 7.2, y = cy + t * t * 3.2 - 0.4;
    const w = 0.42 - Math.abs(t) * 0.35;
    const L = 0.9 - Math.abs(t) * 0.5;
    r.capsule(x - L * 0.5, y + L * 0.25 + t * 0.6, x + L * 0.5, y - L * 0.25 + t * 0.6, w, w * 0.45, hair, { clip: hair, line: -1, level: k === 1 ? 4 : 3.4 });
  }
}

export { hairLock, ribbon };
