// One-shot "moments": how each element behaves when it is let loose (matter), hit impacts, deaths, level-ups.
import type { DamageEvent } from '@fate/shared';
import { FxCtx, pick, rnd } from './kit';
import { darken, elementStyle, hexToInt, lighten, mix } from './color';
import { SIGIL, SMOKE_FRAMES } from './textures';
import type { LayerName } from './particles';
import type { NumberSpec } from './numbers';
import { backOut, easeIn, easeOut, stage, type Pt } from './feel';

const TAU = Math.PI * 2;

/** The colours an element is painted with. */
export interface Tone { primary: number; secondary: number; glow: number }
export interface MatterOpts {
  /** ~0.3 (hit spark) .. 1.6 (ultimate). */
  power?: number;
  /** Direction the blow travels (radians): material is thrown that way. */
  dir?: number;
  /** Ground height under the point, if any. */
  ground?: number;
  owner?: string;
}

// ============================================================================ element primitives
/** A tongue of fire: licks from side to side, stretches up, then tears off and burns out. */
export function flame(ctx: FxCtx, x: number, y: number, h: number, w: number, life: number, tone: Tone, o: { delay?: number; lean?: number; layer?: LayerName; at?: () => Pt | undefined } = {}): void {
  const ph = rnd(0, TAU), sp = rnd(0.016, 0.024), lean = o.lean ?? rnd(-0.25, 0.25);
  const body = mix(tone.primary, 0xff4a10, 0.35), mid = mix(tone.secondary, 0xffa030, 0.45), hot = lighten(tone.glow, 0.45);
  stage(ctx).paint(life, (p, t, age) => {
    const a = o.at?.(), bx = x + (a?.x ?? 0), by = y + (a?.y ?? 0);
    const grow = easeOut(t * 3.2), lift = t > 0.45 ? easeIn((t - 0.45) / 0.55) : 0, H = h * grow * (1 + 0.12 * Math.sin(age * 0.03 + ph)), W = w * Math.min(1, 0.25 + grow) * (1 - 0.75 * lift);
    const tongue = (k: number, off: number) => (u: number, q: Pt): void => {
      q.x = bx + (lean * u * u * H + Math.sin(age * sp + ph + off - u * 4.2) * u * W * 0.75) * k + Math.sin(ph + off) * W * 0.1;
      q.y = by - lift * h * 0.55 - u * H * k;
    };
    const width = (k: number) => (u: number): number => W * k * Math.min(1, 0.3 + u * 5) * Math.pow(1 - u, 0.75) * (0.55 + 0.75 * Math.sin(Math.min(1, u * 2.2 + 0.25) * Math.PI * 0.62));
    const fade = 1 - lift;
    p.paint().ribbon(9, tongue(1, 0), width(1), (u) => 0.75 * fade * (1 - u * 0.5), body, darken(body, 0.15), 0.35);
    p.add().ribbon(9, tongue(0.92, 0.3), width(0.72), (u) => 0.8 * fade * (1 - u * 0.4), mid, body, 0.15);
    p.ribbon(7, tongue(0.55, 0.6), width(0.36), () => 0.85 * fade, hot, mid, 0.1);
  }, o.layer ?? 'front', o.delay ?? 0);
}

/** Forked lightning that re-strikes along a new path every few frames while it lives. */
export function liveBolt(ctx: FxCtx, x0: number, y0: number, x1: number, y1: number, color: number, life: number, width: number, o: { layer?: LayerName; delay?: number; jag?: number; forks?: number; at?: () => Pt | undefined } = {}): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 2) return;
  const n = Math.max(4, Math.min(16, Math.round(len / 9))), nx = -(y1 - y0) / len, ny = (x1 - x0) / len, amp = Math.min(20, len * 0.13) * (o.jag ?? 1);
  const xs = new Float32Array(n + 1), ys = new Float32Array(n + 1), forks = Math.min(3, o.forks ?? (len > 60 ? 2 : len > 24 ? 1 : 0));
  const fx = new Float32Array(forks * 4), fy = new Float32Array(forks * 4);
  let next = 0;
  const strike = (): void => {
    let drift = 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n, env = Math.sin(Math.PI * u);
      drift = drift * 0.45 + rnd(-1, 1);
      const off = drift * amp * Math.sqrt(env) * (i === 0 || i === n ? 0 : 1);
      xs[i] = x0 + (x1 - x0) * u + nx * off; ys[i] = y0 + (y1 - y0) * u + ny * off;
    }
    const dir = Math.atan2(y1 - y0, x1 - x0);
    for (let f = 0; f < forks; f++) {
      const i = 1 + ((Math.random() * (n - 1)) | 0), l = rnd(0.12, 0.26) * Math.min(120, len) / 3;
      let a = dir + rnd(0.4, 1) * (Math.random() < 0.5 ? -1 : 1), qx = xs[i], qy = ys[i];
      for (let j = 0; j < 4; j++) { fx[f * 4 + j] = qx; fy[f * 4 + j] = qy; a += rnd(-0.6, 0.6); qx += Math.cos(a) * l; qy += Math.sin(a) * l; }
    }
  };
  strike();
  const halo = mix(color, 0x7a90ff, 0.25), taper = (u: number): number => 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u + 0.25)), tip = (u: number): number => 1 - u;
  stage(ctx).paint(life, (p, t, age) => {
    if (age > next) { next = age + rnd(38, 62); strike(); }
    const a = o.at?.(), fade = Math.pow(1 - t, 0.8) * (0.82 + 0.18 * Math.random());
    if (a) { for (let i = 0; i <= n; i++) { /* strands ride with their anchor */ xs[i] += a.x; ys[i] += a.y; } }
    p.add().line(xs, ys, n + 1, (u) => width * 5.5 * taper(u), () => 0.34 * fade, halo);
    p.line(xs, ys, n + 1, (u) => width * 2 * taper(u), () => 0.85 * fade, color, color, 0.2);
    p.line(xs, ys, n + 1, (u) => width * 0.75 * taper(u), () => fade, 0xffffff, 0xffffff, 0.6);
    for (let f = 0; f < forks; f++) {
      const gx = fx.subarray(f * 4, f * 4 + 4), gy = fy.subarray(f * 4, f * 4 + 4);
      p.line(gx, gy, 4, (u) => width * 1.7 * tip(u), (u) => 0.7 * fade * (1 - u * 0.5), color);
      p.line(gx, gy, 4, (u) => width * 0.5 * tip(u), () => 0.9 * fade, 0xffffff, 0xffffff, 0.5);
    }
    if (a) for (let i = 0; i <= n; i++) { xs[i] -= a.x; ys[i] -= a.y; }
  }, o.layer ?? 'front', o.delay ?? 0);
}

type JutKind = 'ice' | 'rock' | 'blade';
/** Faceted slabs that punch out of a surface, hold, then break (ice) or sink back (rock). */
export function jut(ctx: FxCtx, kind: JutKind, x: number, y: number, n: number, h: number, spread: number, life: number, tone: Tone, o: { base?: number; width?: number; delay?: number; layer?: LayerName; floor?: number; fan?: number } = {}): void {
  const st = stage(ctx), base = o.base ?? -Math.PI / 2;
  const col = kind === 'ice' ? mix(tone.primary, 0xbfeaff, 0.6) : kind === 'blade' ? mix(tone.primary, 0xc8d2e0, 0.65) : mix(tone.primary, 0x8a7458, 0.7);
  const lit = lighten(col, kind === 'rock' ? 0.28 : 0.6), dark = darken(col, kind === 'rock' ? 0.42 : 0.3), alpha = kind === 'ice' ? 0.86 : 1;
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, a = base + k * (o.fan ?? 0.55) + rnd(-0.12, 0.12), L = h * (1 - Math.abs(k) * 0.4) * rnd(0.8, 1.12);
    const W = (o.width ?? L * (kind === 'rock' ? 0.3 : kind === 'blade' ? 0.11 : 0.17)) * rnd(0.85, 1.2), bx = x + k * spread + rnd(-2, 2), cut = rnd(0.55, 0.8), slant = rnd(-0.5, 0.5);
    const ca = Math.cos(a), sa = Math.sin(a), delay = (o.delay ?? 0) + Math.abs(k) * 45;
    st.paint(life, (p, t, age) => {
      const g = backOut(age / 110), out = t > 0.8 ? (t - 0.8) / 0.2 : 0, sink = kind === 'ice' ? 0 : easeIn(out), len = L * g * (1 - sink), f = alpha * (kind === 'ice' ? 1 - out : 1 - out * out * 0.6);
      const cx = -sa * W, cy = ca * W, sh = len * cut, tx = bx + ca * len - sa * W * slant, ty = y + sa * len + ca * W * slant;
      const lx = bx + cx + ca * sh, ly = y + cy + sa * sh, rx = bx - cx + ca * sh, ry = y - cy + sa * sh, mx = bx + ca * sh * 1.02 + cx * 0.15, my = y + sa * sh * 1.02 + cy * 0.15;
      p.paint();
      p.quad(bx + cx, y + cy, f, bx, y, f, lx, ly, f, mx, my, f, kind === 'ice' ? mix(col, dark, 0.3) : darken(col, 0.25), col);
      p.quad(bx, y, f, bx - cx, y - cy, f, mx, my, f, rx, ry, f, kind === 'ice' ? mix(col, lit, 0.3) : col, lit);
      p.tri(lx, ly, dark, f, mx, my, col, f, tx, ty, lit, f);
      p.tri(mx, my, lit, f, rx, ry, lit, f, tx, ty, kind === 'rock' ? lit : 0xffffff, f);
      if (kind !== 'rock') {
        const flash = Math.max(0, 1 - age / 200);
        p.add().lens(bx, y, tx, ty, W * 1.6, tone.glow, 0.22 + 0.6 * flash, 0.65);
      }
    }, o.layer ?? 'front', delay);
    // the break: pieces drop where the slab stood
    if (kind === 'ice') for (let j = 0; j < 3; j++) {
      const u = rnd(0.25, 1), px = bx + ca * L * u, py = y + sa * L * u;
      st.chunk({ frame: 'shardPx', x: px, y: py, vx: rnd(-70, 70), vy: rnd(-110, 0), floor: o.floor, delay: delay + life * 0.8, life: rnd(420, 700), scale: rnd(0.9, 1.7), tint: pick([0xffffff, lit, col]) });
    }
  }
}

/** A stream curling from a radius into a point (or, reversed, out of it). */
export function curl(ctx: FxCtx, at: () => Pt, r0: number, r1: number, turn: number, phase: number, w: number, life: number, c0: number, c1: number, o: { delay?: number; layer?: LayerName; paint?: boolean; squash?: number; alpha?: number; len?: number; rise?: number } = {}): void {
  const L = o.len ?? 0.55, sq = o.squash ?? 1, al = o.alpha ?? 0.9, rise = o.rise ?? 0;
  stage(ctx).paint(life, (p, t) => {
    const c = at(), head = easeOut(t * 1.05) * (1 + L), from = Math.max(0, head - L), to = Math.min(1, head);
    if (to - from < 0.01) return;
    if (o.paint) p.paint(); else p.add();
    const path = (u: number, q: Pt): void => { const k = from + (to - from) * u, a = phase + turn * k, r = r0 + (r1 - r0) * k; q.x = c.x + Math.cos(a) * r; q.y = c.y + Math.sin(a) * r * sq - rise * k; };
    p.ribbon(14, path, (u) => w * Math.sin(Math.PI * Math.min(0.97, u * 0.9 + 0.05)), (u) => al * u * (1 - t * t * 0.7), c0, c1, 0.15);
    if (!o.paint) p.ribbon(10, path, (u) => w * 0.35 * u, (u) => al * u * (1 - t * t), c1, lighten(c1, 0.6), 0.3);
  }, o.layer ?? 'front', o.delay ?? 0);
}

/** A vine that grows along a curl, then withers. */
export function vine(ctx: FxCtx, x: number, y: number, h: number, bend: number, life: number, tone: Tone, o: { delay?: number; layer?: LayerName; width?: number } = {}): void {
  const st = stage(ctx), w = o.width ?? Math.max(1.4, h * 0.05), stem = mix(tone.primary, 0x3f7a2c, 0.6), rim = lighten(mix(tone.primary, 0x8ad850, 0.4), 0.2), ph = rnd(0, TAU);
  const at = (u: number, q: Pt, sway: number): void => { const c = u > 0.62 ? (u - 0.62) / 0.38 : 0; q.x = x + bend * h * (0.5 * u * u + 0.22 * Math.sin(u * 5 + ph)) + Math.sin(c * 4) * bend * h * 0.16 + sway * u; q.y = y - h * (u - c * c * 0.34); };
  const leaf: Pt = { x: 0, y: 0 };
  st.paint(life, (p, t, age) => {
    const g = easeOut(age / 260), out = t > 0.75 ? (t - 0.75) / 0.25 : 0, f = 1 - out, sway = Math.sin(age * 0.006 + ph) * h * 0.05;
    const path = (u: number, q: Pt): void => at(u * g, q, sway);
    p.paint().ribbon(14, path, (u) => w * (1 - u * 0.75) * f, () => f, stem, rim, 0.9);
    p.ribbon(14, path, (u) => w * 0.4 * (1 - u * 0.6) * f, () => 0.6 * f, rim, lighten(rim, 0.3), 0);
    for (let i = 1; i <= 4; i++) {
      const u = i * 0.21;
      if (g < u) break;
      at(u, leaf, sway);
      const s = (i % 2 ? 1 : -1), L = w * 4.2 * easeOut((g - u) * 5) * f, a = -Math.PI / 2 + s * 1.05, ex = leaf.x + Math.cos(a) * L, ey = leaf.y + Math.sin(a) * L, nx = Math.sin(a) * L * 0.28, ny = -Math.cos(a) * L * 0.28, mx = (leaf.x + ex) / 2, my = (leaf.y + ey) / 2;
      p.tri(leaf.x, leaf.y, stem, f, mx + nx, my + ny, rim, f, ex, ey, rim, f); p.tri(leaf.x, leaf.y, stem, f, mx - nx, my - ny, stem, f, ex, ey, rim, f);
    }
  }, o.layer ?? 'front', o.delay ?? 0);
}

/** What a landing leaves on the floor. It outlives the blast and settles slowly. */
export function groundMark(ctx: FxCtx, element: string, x: number, gy: number, r: number, tone: Tone, owner?: string, life = 1500): void {
  const base = { x, y: gy, layer: 'ground' as const, owner }, sc = r / 60;
  const stain = (c: number, a: number, ms = life, add = false, grow = 0.6): void => stage(ctx).paint(ms, (p, t, age) => { const k = grow + (1 - grow) * easeOut(age / 220), f = t > 0.4 ? 1 - (t - 0.4) / 0.6 : 1; if (!add) p.paint(); p.blob(x, gy + 1, r * k, r * 0.2 * k, c, a * f); }, 'ground');
  switch (element) {
    case 'fire': case 'lightning':
      stain(0x140a08, 0.72, life * 1.2, false, 0.85);
      ctx.p.emit({ ...base, frame: 'crack', atlas: SIGIL, flipX: Math.random() < 0.5, rot: rnd(-0.12, 0.12), scaleY: 0.3, life: life * 0.7, scale: sc * 0.85, alpha: [1, 0], fadeOut: 0.8, flicker: 0.2, tint: element === 'fire' ? [0xffc060, 0xc02a08] : [0xffffff, tone.primary], blend: 'add' });
      break;
    case 'ice': {
      const n = 11, ph = rnd(0, TAU), len = Array.from({ length: n }, () => rnd(0.6, 1)), white = mix(tone.primary, 0xe8faff, 0.75);
      stain(white, 0.6);
      stage(ctx).paint(life, (p, t, age) => {
        const g = easeOut(age / 240), f = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1;
        p.add();
        for (let i = 0; i < n; i++) {
          const a = ph + (i / n) * TAU, L = r * len[i] * g, cx = Math.cos(a), cy = Math.sin(a) * 0.3;
          p.lens(x, gy, x + cx * L, gy + cy * L, 1.1, white, 0.8 * f, 0.3);
          for (const s of [0.45, -0.45]) { const b = a + s; p.lens(x + cx * L * 0.55, gy + cy * L * 0.55, x + cx * L * 0.55 + Math.cos(b) * L * 0.32, gy + cy * L * 0.55 + Math.sin(b) * L * 0.1, 0.8, white, 0.6 * f, 0.3); }
        }
      }, 'ground');
      break;
    }
    case 'water': {
      const c = lighten(tone.primary, 0.45);
      stain(tone.primary, 0.5);
      stage(ctx).paint(life * 0.8, (p, t) => { p.add(); for (let i = 0; i < 3; i++) { const u = t * 1.5 - i * 0.22; if (u > 0 && u < 1) p.oval(x, gy, r * (0.2 + u), r * 0.27 * (0.2 + u), 1.5 * (1 - u) + 0.4, c, 0.8 * (1 - u)); } }, 'ground');
      break;
    }
    case 'dark': case 'void':
      stain(darken(tone.primary, 0.88), 0.9, life, false, 0.4);
      stage(ctx).paint(life * 0.7, (p, t) => { const k = 1.3 - 0.6 * easeOut(t); p.add().oval(x, gy + 1, r * k, r * 0.22 * k, 1.8 * (1 - t) + 0.3, tone.primary, 0.7 * (1 - t)); }, 'ground');
      break;
    case 'nature': {
      const n = Math.max(5, Math.round(r / 4)), xs = Array.from({ length: n }, () => rnd(-r, r)), hs = Array.from({ length: n }, () => rnd(4, 9)), c = mix(tone.primary, 0x6ac848, 0.5);
      stage(ctx).paint(life, (p, t, age) => {
        const f = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
        p.paint();
        for (let i = 0; i < n; i++) { const g = backOut((age - Math.abs(xs[i]) * 4) / 160) * f; if (g <= 0) continue; const sw = Math.sin(age * 0.008 + i) * 1.4 + xs[i] * 0.06, bx = x + xs[i]; p.tri(bx - 1, gy + 1, darken(c, 0.35), 1, bx + 1, gy + 1, darken(c, 0.2), 1, bx + sw, gy - hs[i] * g, lighten(c, 0.3), 1); }
      }, 'front');
      break;
    }
    case 'light': case 'spirit':
      stain(tone.primary, 0.75, life * 0.8, true, 0.3);
      break;
    case 'wind':
      stage(ctx).paint(520, (p, t) => { p.add().oval(x, gy, r * (0.3 + easeOut(t)), r * 0.24 * (0.3 + easeOut(t)), 2.4 * (1 - t), tone.glow, 0.55 * (1 - t)); }, 'ground');
      break;
    default:
      ctx.p.emit({ ...base, frame: 'crack', atlas: SIGIL, flipX: Math.random() < 0.5, rot: rnd(-0.12, 0.12), scaleY: 0.3, life, scale: [sc * 0.8, sc * 0.9], alpha: [0.85, 0], fadeOut: 0.5, tint: 0x241a12 });
      if (element === 'metal') ctx.p.emit({ ...base, frame: 'crack', atlas: SIGIL, flipX: Math.random() < 0.5, rot: rnd(-0.12, 0.12), scaleY: 0.3, life: life * 0.35, scale: sc * 0.7, alpha: [0.9, 0], tint: [0xffd890, 0xff5a20], blend: 'add' });
  }
}

/** Dust kicked off the floor by something heavy. */
export function dust(ctx: FxCtx, x: number, gy: number, n: number, reach: number, o: { dir?: number; owner?: string; tint?: number } = {}): void {
  const c = o.tint ?? 0xd8cab4;
  for (let i = 0; i < n; i++) {
    const s = o.dir ? (Math.random() < 0.8 ? o.dir : -o.dir) : i % 2 ? 1 : -1;
    ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: x + s * rnd(0, reach * 0.25), y: gy - rnd(1, 4), vx: s * rnd(0.8, 3) * reach, vy: rnd(-26, -5), drag: 3.4, life: rnd(420, 760), scale: [0.1, reach / 64 * rnd(0.55, 0.9)], scaleEase: 'out', alpha: [0.5, 0], rot: rnd(0, 6), vrot: rnd(-1, 1), tint: [lighten(c, 0.2), darken(c, 0.3)], owner: o.owner });
  }
}

const rockTint = (tone: Tone): number => pick([0x8a7a5a, 0x6a5a42, 0xa89470, mix(tone.primary, 0x8a7a5a, 0.55)]);

/**
 * An element let loose at a point, with the weight and behaviour of the real thing.
 * This is the part of a landing that lingers: it catches, splashes, freezes, arcs or takes root.
 */
export function matter(ctx: FxCtx, element: string, x: number, y: number, tone: Tone, o: MatterOpts = {}): void {
  const st = stage(ctx), pw = o.power ?? 0.6, q = st.calm, owner = o.owner, sc = 0.6 + pw * 0.6;
  const gy = o.ground, near = gy !== undefined && gy - y < 44, floor = gy === undefined ? undefined : gy + rnd(-1, 3), n = (k: number): number => Math.max(1, Math.round(k * (0.5 + pw * 0.7) * q));
  const dx = o.dir === undefined ? 0 : Math.cos(o.dir), side = dx > 0.2 ? 1 : dx < -0.2 ? -1 : 0, by = near ? gy! : y + 6;
  const throwX = (v: number): number => rnd(-v, v) + side * v * 0.75;
  if (near && pw >= 0.45) groundMark(ctx, element, x, gy!, 22 + 24 * pw, tone, owner);
  switch (element) {
    case 'fire':
      for (let i = 0, m = n(5); i < m; i++) { const u = m === 1 ? 0 : (i / (m - 1)) * 2 - 1; flame(ctx, x + u * 15 * sc + side * 5, by, (30 - Math.abs(u) * 14) * sc * rnd(0.85, 1.15), 6.5 * sc, rnd(360, 560), tone, { delay: Math.abs(u) * 55, lean: u * 0.3 + side * 0.3 }); }
      for (let i = 0; i < n(7); i++) ctx.p.emit({ frame: 'ember', atlas: 'px', x: x + rnd(-10, 10) * sc, y, vx: throwX(50), vy: rnd(-120, -40), ay: -50, drag: 1.6, wobble: [4, 1.6], life: rnd(500, 950), scale: rnd(0.8, 1.4), tint: [0xffe6a0, mix(tone.primary, 0xff3a10, 0.5)], blend: 'add', flicker: 0.35, owner });
      if (pw > 0.5) ctx.smoke(x, y - 14 * sc, 0x4a3a38, 2, 13 * sc, { alpha: [0.35, 0], delay: 160, owner });
      break;
    case 'water': {
      const wet = [lighten(tone.primary, 0.65), lighten(tone.primary, 0.3), tone.primary], m = n(5);
      // a crown of water: sheets rise, curl over and break into drops
      for (let i = 0; i < m; i++) {
        const u = m === 1 ? 0 : (i / (m - 1)) * 2 - 1, H = 26 * sc * (1 - Math.abs(u) * 0.35) * rnd(0.85, 1.1), R = (u * 24 + side * 8) * sc;
        st.paint(430, (p, t) => {
          const g = Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.12)), path = (k: number, o2: Pt): void => { o2.x = x + R * k * (0.6 + 0.6 * t); o2.y = by - H * g * (k - 0.45 * k * k * k * (0.4 + t)); };
          p.paint().ribbon(8, path, (k) => 4.2 * sc * (1 - k * 0.8) * (1 - t * 0.6), () => 0.8 * (1 - t * t), tone.primary, lighten(tone.primary, 0.55), 0.7);
          p.add().ribbon(8, path, (k) => 1.4 * sc * (1 - k * 0.6), (k) => 0.7 * k * (1 - t), lighten(tone.primary, 0.4), 0xffffff, 0.2);
        });
      }
      for (let i = 0; i < n(9); i++) st.chunk({ frame: 'drop', x: x + rnd(-5, 5), y: by - 4, vx: throwX(90) * sc, vy: rnd(-230, -90) * Math.sqrt(sc), floor, bounce: 0.12, life: rnd(500, 780), scale: rnd(0.8, 1.6), tint: pick(wet) });
      break;
    }
    case 'ice':
      if (near && pw >= 0.4) jut(ctx, 'ice', x + side * 6, gy!, Math.max(3, n(5)), 28 * sc, 17 * sc, 520 + 160 * pw, tone, { floor });
      else jut(ctx, 'ice', x, y, Math.max(4, n(6)), 12 * sc, 0, 260, tone, { fan: Math.PI, base: o.dir ?? 0, floor });
      for (let i = 0; i < n(6); i++) st.chunk({ frame: 'shardPx', x, y, vx: throwX(130), vy: rnd(-190, -40), floor, life: rnd(520, 850), scale: rnd(0.8, 1.7), tint: pick([0xffffff, lighten(tone.primary, 0.6), tone.primary]) });
      ctx.smoke(x, by - 3, 0xe4f6ff, n(2), 15 * sc, { alpha: [0.32, 0], owner });
      break;
    case 'lightning':
      for (let i = 0; i < n(3); i++) {
        const toGround = near && i % 2 === 0, a = o.dir !== undefined ? o.dir + rnd(-1, 1) : rnd(0, TAU), L = rnd(18, 34) * sc;
        liveBolt(ctx, x, y, toGround ? x + throwX(24) * sc : x + Math.cos(a) * L, toGround ? gy! : y + Math.sin(a) * L, tone.glow, rnd(130, 220), 0.9 * sc, { delay: i * 35, forks: 1 });
      }
      // stray current keeps crackling over the spot
      if (pw > 0.45) for (let i = 0; i < 3; i++) { const cx = x + rnd(-16, 16) * sc, cy = near ? gy! - 1 : y + rnd(-10, 10); liveBolt(ctx, cx, cy, cx + rnd(-16, 16), cy - rnd(2, 9), tone.glow, 90, 0.5, { delay: 230 + i * 130, jag: 1.6 }); }
      for (let i = 0; i < n(4); i++) st.chunk({ frame: 'spark', x, y, vx: throwX(120), vy: rnd(-170, -30), floor, bounce: 0.55, life: rnd(350, 600), tint: 0xffffff, tintEnd: tone.primary, light: true });
      break;
    case 'nature':
      if (near) for (let i = 0, m = n(3); i < m; i++) { const u = m === 1 ? 0 : (i / (m - 1)) * 2 - 1; vine(ctx, x + u * 14 * sc, gy! + 1, 30 * sc * (1 - Math.abs(u) * 0.3), u || (Math.random() < 0.5 ? 0.6 : -0.6), 700 + 200 * pw, tone, { delay: i * 40 }); }
      for (let i = 0; i < n(9); i++) ctx.p.emit({ frame: pick(['leaf0', 'leaf1', 'petal']), atlas: 'px', x: x + rnd(-6, 6), y, vx: throwX(110), vy: rnd(-150, -30), ay: 110, drag: 2.2, wobble: [6, 0.9], vrot: rnd(-7, 7), life: rnd(700, 1200), scale: rnd(1, 1.7), tint: pick([tone.primary, tone.secondary, 0x8ad850, lighten(tone.primary, 0.35)]), owner });
      break;
    case 'earth':
      if (near && pw >= 0.4) jut(ctx, 'rock', x + side * 8, gy! + 1, Math.max(2, n(4)), 21 * sc, 18 * sc, 620 + 200 * pw, tone);
      for (let i = 0; i < n(10); i++) st.chunk({ frame: pick(['chip', 'chip', 'dust']), x: x + rnd(-8, 8), y: near ? gy! - 3 : y, vx: throwX(115) * sc, vy: rnd(-270, -90) * Math.sqrt(sc), floor, life: rnd(700, 1100), scale: rnd(0.9, 2.3), tint: rockTint(tone) });
      if (near) dust(ctx, x, gy!, n(6), 34 * sc, { dir: side || undefined, owner });
      break;
    case 'wind': {
      const c = { x, y }, at = (): Pt => c;
      for (let i = 0; i < n(4); i++) curl(ctx, at, 5, rnd(30, 46) * sc, (i % 2 ? -1 : 1) * rnd(2.4, 3.6), rnd(0, TAU), 2.6 * sc, rnd(300, 440), tone.primary, lighten(tone.glow, 0.4), { delay: i * 35, squash: rnd(0.45, 0.8), rise: 6, alpha: 0.75 });
      if (near) dust(ctx, x, gy!, n(4), 38 * sc, { owner, tint: 0xe6e2d4 });
      break;
    }
    case 'light': {
      const m = 6, ph = rnd(0, TAU), R = 26 * sc;
      // the bloom opens like a flower and lets its light drift up
      st.paint(420, (p, t) => { const g = easeOut(t * 1.4), f = 1 - t; p.add(); for (let i = 0; i < m * 2; i++) { const a = ph + (i / (m * 2)) * TAU + t * 0.35, L = R * g * (i % 2 ? 0.62 : 1); p.lens(x + Math.cos(a) * L * 0.12, y + Math.sin(a) * L * 0.12, x + Math.cos(a) * L, y + Math.sin(a) * L, (i % 2 ? 2.2 : 3.6) * sc * f, i % 2 ? tone.glow : tone.primary, 0.75 * f, 0.4); } });
      for (let i = 0; i < n(8); i++) ctx.p.emit({ frame: 'core', x: x + rnd(-14, 14) * sc, y: y + rnd(-10, 12), vy: rnd(-46, -16), drag: 0.8, wobble: [4, 0.8], life: rnd(600, 1100), delay: rnd(0, 200), scale: [rnd(0.14, 0.26), 0.02], fadeIn: 0.2, tint: [0xffffff, tone.glow], blend: 'add', owner });
      break;
    }
    case 'dark': case 'void': {
      const c = { x, y }, at = (): Pt => c, ink = darken(mix(tone.primary, 0x1a0c2c, 0.6), 0.45), R = 30 * sc;
      for (let i = 0; i < n(6); i++) curl(ctx, at, R * rnd(0.9, 1.3), 2, (i % 2 ? 1 : 1.3) * 2.6, (i / 6) * TAU, 4 * sc, rnd(260, 380), ink, element === 'void' ? tone.glow : mix(ink, tone.primary, 0.5), { paint: true, delay: i * 18, len: 0.7, alpha: 0.9 });
      st.paint(420, (p, t) => { // a hole in the light, rimmed with colour, that snaps shut
        const r = R * 0.42 * (t < 0.7 ? easeOut(t * 3) : 1 - easeIn((t - 0.7) / 0.3));
        p.paint().oval(x, y, r * 0.5, r * 0.5, r * 0.52, ink, 0.95, 18);
        p.add().oval(x, y, r, r, 1.4 * sc, tone.glow, 0.85, 22);
      });
      for (let i = 0; i < n(3); i++) ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: x + rnd(-8, 8), y: y + rnd(-4, 8), vy: rnd(-34, -12), life: rnd(500, 850), delay: 160, scale: [0.12, 0.34 * sc], alpha: [0.6, 0], rot: rnd(0, 6), vrot: rnd(-1.6, 1.6), tint: [ink, mix(ink, tone.primary, 0.5)], owner });
      break;
    }
    case 'metal':
      for (let i = 0; i < n(12); i++) st.chunk({ frame: pick(['spark', 'p2']), x, y, vx: throwX(170), vy: rnd(-240, -40), floor, g: 640, bounce: 0.6, life: rnd(400, 800), scale: rnd(0.9, 1.5), tint: 0xfff2c8, tintEnd: 0xff5a18, light: true });
      { const a = (o.dir ?? 0) + rnd(0.5, 0.9), L = 30 * sc; st.paint(170, (p, t) => { p.add(); for (const b of [a, a + 1.5]) p.lens(x - Math.cos(b) * L, y - Math.sin(b) * L, x + Math.cos(b) * L, y + Math.sin(b) * L, 2.6 * (1 - t), 0xffffff, 1 - t); }); }
      break;
    case 'spirit': {
      const c = { x, y: y + 8 }, at = (): Pt => c;
      for (let i = 0; i < n(4); i++) curl(ctx, at, rnd(12, 18) * sc, 3, rnd(4, 6) * (i % 2 ? 1 : -1), (i / 4) * TAU, 2.8 * sc, rnd(620, 900), tone.primary, tone.glow, { squash: 0.35, rise: rnd(34, 52) * sc, len: 0.4, delay: i * 60, alpha: 0.8 });
      break;
    }
    default:
      for (let i = 0; i < n(5); i++) st.chunk({ frame: pick(['p2', 'bit']), x, y, vx: throwX(130), vy: rnd(-180, -40), floor, life: rnd(420, 700), scale: rnd(0.9, 1.6), tint: pick([0xffffff, tone.primary, tone.secondary]) });
      if (near && pw > 0.5) dust(ctx, x, gy!, n(4), 28 * sc, { dir: side || undefined, owner });
  }
}

/** A column of the element bursting up out of the floor. */
export function eruption(ctx: FxCtx, element: string, x: number, gy: number, h: number, tone: Tone, o: { power?: number; owner?: string; delay?: number } = {}): void {
  const st = stage(ctx), pw = o.power ?? 0.7, delay = o.delay ?? 0, owner = o.owner, w = h * 0.16;
  // the floor glows and gives way an instant before
  st.paint(420, (p, t) => { const r = h * 0.5 * easeOut(t * 2); p.add().blob(x, gy, r, r * 0.24, tone.primary, 0.9 * (1 - t)); }, 'ground', delay);
  switch (element) {
    case 'fire':
      flame(ctx, x, gy + 2, h, w * 1.5, 560, tone, { delay }); flame(ctx, x - w, gy + 2, h * 0.62, w, 460, tone, { delay: delay + 40, lean: -0.25 }); flame(ctx, x + w, gy + 2, h * 0.55, w, 430, tone, { delay: delay + 70, lean: 0.25 });
      break;
    case 'ice': jut(ctx, 'ice', x, gy + 1, 3 + Math.round(pw * 3), h * 0.8, w * 1.4, 620, tone, { delay, floor: gy }); break;
    case 'earth': jut(ctx, 'rock', x, gy + 2, 2 + Math.round(pw * 2), h * 0.6, w * 1.3, 700, tone, { delay }); break;
    case 'metal': jut(ctx, 'blade', x, gy + 2, 3 + Math.round(pw * 2), h * 0.85, w * 1.5, 520, tone, { delay }); break;
    case 'nature': for (let i = 0; i < 3; i++) vine(ctx, x + (i - 1) * w, gy + 2, h * rnd(0.65, 1), (i - 1) * 0.5 || 0.3, 820, tone, { delay: delay + i * 40 }); break;
    case 'lightning': liveBolt(ctx, x + rnd(-26, 26), gy - Math.max(150, h * 1.8), x, gy, tone.glow, 230, 1.7 + pw, { delay, forks: 3 }); ctx.glow(x, gy - 4, tone.glow, 60 * pw + 20, 240, { delay, owner }); break;
    case 'dark': case 'void': {
      const ink = darken(mix(tone.primary, 0x160a28, 0.6), 0.45);
      for (let i = 0; i < 4; i++) {
        const bx = x + (i - 1.5) * w * 0.9, H = h * rnd(0.6, 1), ph = rnd(0, TAU), s = i % 2 ? 1 : -1;
        st.paint(620, (p, t, age) => {
          const g = easeOut(t * 2.6) * (t > 0.7 ? 1 - easeIn((t - 0.7) / 0.3) : 1), path = (u: number, q: Pt): void => { q.x = bx + Math.sin(u * 4 + age * 0.008 + ph) * u * w * 0.9 + s * u * u * w; q.y = gy + 2 - H * g * u; };
          p.paint().ribbon(12, path, (u) => w * 0.42 * (1 - u) + 0.3, () => 0.95, ink, ink, 0.8);
          p.add().ribbon(12, path, (u) => w * 0.14 * (1 - u) + 0.3, (u) => 0.8 * u, tone.primary, tone.glow);
        }, 'front', delay + i * 25);
      }
      break;
    }
    case 'water':
      st.paint(560, (p, t, age) => {
        const g = Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08)), path = (u: number, q: Pt): void => { q.x = x + Math.sin(u * 6 - age * 0.03) * w * 0.25 * u; q.y = gy + 2 - h * g * u; };
        p.paint().ribbon(12, path, (u) => w * (0.62 + 0.45 * u * u), () => 0.72, tone.primary, lighten(tone.primary, 0.55), 0.7);
        p.add().ribbon(12, path, (u) => w * 0.3 * (0.6 + u), (u) => 0.5 + 0.4 * u, lighten(tone.primary, 0.2), 0xffffff);
      }, 'front', delay);
      for (let i = 0; i < 10 * pw; i++) st.chunk({ frame: 'drop', x: x + rnd(-w, w), y: gy - h * 0.6, vx: rnd(-90, 90), vy: rnd(-190, -60), floor: gy, bounce: 0.1, delay: delay + rnd(60, 220), life: 700, scale: rnd(0.9, 1.7), tint: lighten(tone.primary, rnd(0.2, 0.7)) });
      break;
    case 'wind': case 'spirit': {
      const c = { x, y: gy }, at = (): Pt => c;
      for (let i = 0; i < 5; i++) curl(ctx, at, w * 0.5, w * rnd(1.2, 2), 8 * (i % 2 ? 1 : 1.2), (i / 5) * TAU, 2.8, rnd(420, 620), tone.primary, lighten(tone.glow, 0.3), { squash: 0.28, rise: h * rnd(0.7, 1), len: 0.45, delay: delay + i * 35 });
      break;
    }
    default: // light and pure force: a clean lance of light
      st.paint(460, (p, t) => { const f = 1 - t, H = h * 1.35 * easeOut(t * 3); p.add().ribbon(6, (u, q) => { q.x = x; q.y = gy + 2 - H * u; }, () => w * (0.5 + 0.7 * f), (u) => (1 - u) * f * 0.9, tone.glow, tone.glow); p.ribbon(6, (u, q) => { q.x = x; q.y = gy + 2 - H * u; }, () => w * 0.34 * f, (u) => (1 - u * u) * f, 0xffffff, 0xffffff, 0.2); }, 'front', delay);
  }
}

/** Energy drawn into a moving point, in the manner of its element. Short: it overlaps the release. */
export function gather(ctx: FxCtx, element: string, at: () => Pt, r: number, ms: number, tone: Tone, power: number, layer: LayerName = 'front'): void {
  const dark = element === 'dark' || element === 'void', st = stage(ctx), n = Math.max(3, Math.round((4 + power * 3) * st.calm)), ph = rnd(0, TAU);
  const c0 = dark ? darken(mix(tone.primary, 0x1a0c2c, 0.5), 0.4) : tone.primary, c1 = dark ? tone.primary : lighten(tone.glow, 0.2);
  const turn = element === 'wind' || element === 'water' || element === 'spirit' ? 3.4 : element === 'lightning' || element === 'metal' || element === 'light' ? 0.25 : 1.5;
  for (let i = 0; i < n; i++) {
    const a = ph + (i / n) * TAU + rnd(-0.2, 0.2), R = r * rnd(0.75, 1.2), d = rnd(0, ms * 0.25);
    if (element === 'lightning') { const c = at(); liveBolt(ctx, c.x + Math.cos(a) * R, c.y + Math.sin(a) * R, c.x, c.y, tone.glow, ms * 0.7, 0.6 * power, { delay: d, layer, forks: 0 }); }
    else curl(ctx, at, R, 1.5, turn, a, (dark ? 2.8 : 1.9) * power, ms, c0, c1, { paint: dark, delay: d, layer: layer === 'front' ? 'behind' : layer, len: 0.6 }); // streams pass behind the caster: the face stays clear
  }
  st.paint(ms * 1.5, (p, t) => { // the charge itself: swells, then is spent
    const c = at(), k = t < 0.66 ? easeIn(t / 0.66) : 1 - (t - 0.66) / 0.34, rr = Math.min(8, 6.5 * power) * k;
    if (dark) p.paint().oval(c.x, c.y, rr * 0.5, rr * 0.5, rr * 0.55, c0, 0.95, 14);
    p.add().oval(c.x, c.y, rr * (dark ? 1 : 0.4), rr * (dark ? 1 : 0.4), rr * (dark ? 0.3 : 0.9), dark ? tone.glow : c1, 0.7, 14);
  }, layer);
}

/** A flash that never bleaches the body it lands on: a small hot core in front, the bloom behind. */
export function pop(ctx: FxCtx, x: number, y: number, color: number, size: number, owner?: string): void {
  const r = Math.min(size, 13);
  ctx.p.emit({ frame: 'core', x, y, life: 90, scale: [r / 32 * 0.45, r / 32 * 0.8], scaleEase: 'out', alpha: [0.75, 0], fadeOut: 0, tint: lighten(color, 0.6), blend: 'add', owner });
  ctx.glow(x, y, color, Math.min(90, size * 2.6), 200, { layer: 'behind', owner });
}

/** Element-flavoured hit spark. `power` 0..1 scales size (crits/bosses ~1); `dir` is where the blow was going. */
export function impact(ctx: FxCtx, x: number, y: number, element: string, power: number, heal = false, dir?: number): void {
  const el = elementStyle(element);
  if (heal) {
    ctx.glow(x, y, 0x7aff9a, 48, 360, { layer: 'behind' });
    for (let i = 0; i < 6; i++) {
      ctx.p.emit({ frame: i % 2 ? 'plus' : 'plusBig', atlas: 'px', x: x + rnd(-12, 12), y: y + rnd(-6, 10), vy: rnd(-55, -30), drag: 1.2, life: rnd(600, 900), delay: i * 40,
        tint: [0xd8ffc8, 0x4ae07a], blend: 'add', fadeIn: 0.1 });
    }
    return;
  }
  const s = 0.75 + power * 0.65, big = power > 0.6, tone: Tone = { primary: el.main, secondary: el.light, glow: el.light };
  pop(ctx, x, y, el.main, 15 * s);
  // the blow's own star: long spikes run through the target along the hit, short ones across it
  const base = dir ?? rnd(0, TAU), spikes = big ? 9 : 6, rot = rnd(-0.12, 0.12), jag = Array.from({ length: spikes }, () => rnd(0.6, 1));
  stage(ctx).paint(big ? 210 : 140, (p, t) => {
    const g = easeOut(t * 2.2), f = 1 - t * t;
    p.add();
    for (let i = 0; i < spikes; i++) {
      const a = base + rot + (i / spikes) * TAU, along = dir === undefined ? 0.8 : 0.45 + 0.75 * Math.max(0, Math.cos(a - base)), L = 32 * s * jag[i] * along * g;
      const r0 = L * (0.3 + t * 0.5); p.lens(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * L, y + Math.sin(a) * L, 2.6 * s * f, i % 2 ? el.main : lighten(el.light, 0.4), f, 0.3);
    }
  });
  ctx.sparks(x, y, el.main, Math.round(4 + power * 7), 270 * s, dir === undefined ? {} : { dir, spread: 1.7 });
  matter(ctx, element, x, y, tone, { power: 0.18 + power * 0.3, dir, ground: ctx.groundAt?.(x, y) });
  if (big) {
    ctx.p.emit({ frame: 'flare', x, y, life: 240, scale: [0.6 * s, 1.5 * s], rot: rnd(0, 1), alpha: [0.8, 0], tint: el.light, blend: 'add', layer: 'behind' });
    ctx.ring(x, y, el.main, 40 * s, 300);
  }
}

/** Jagged electric line drawn with stretched pixel segments. */
export function zigzag(ctx: FxCtx, x0: number, y0: number, x1: number, y1: number, color: number, segs: number, life: number, width = 1, layer: 'front' | 'weather' | 'screen' = 'front'): void {
  let px = x0, py = y0;
  const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs, off = i === segs ? 0 : rnd(-0.28, 0.28) * Math.hypot(x1 - x0, y1 - y0) / segs * 2.2;
    const qx = x0 + (x1 - x0) * t + (nx / nl) * off, qy = y0 + (y1 - y0) * t + (ny / nl) * off;
    const len = Math.hypot(qx - px, qy - py), ang = Math.atan2(qy - py, qx - px);
    const mx = (px + qx) / 2, my = (py + qy) / 2;
    ctx.p.emit({ frame: 'white', x: mx, y: my, rot: ang, life, scale: [len / 8, len / 8], scaleY: (width * 1.1) / len, alpha: [1, 0], fadeOut: 0.6, tint: 0xffffff, blend: 'add', layer });
    ctx.p.emit({ frame: 'streak', x: mx, y: my, rot: ang, life: life * 1.3, scale: [len / 64 * 1.3, len / 64 * 1.3], scaleY: (width * 6) / (len / 64 * 1.3 * 8), alpha: [0.9, 0], tint: color, blend: 'add', layer });
    px = qx; py = qy;
  }
}

/** `soft` keeps the burst small: used on players, whose face and outline must stay readable. */
export function damageEvent(ctx: FxCtx, e: DamageEvent, boss: boolean, dir?: number, soft = false): void {
  impact(ctx, e.x + rnd(-4, 4), e.y + rnd(-4, 4), e.element, soft ? (e.crit ? 0.4 : 0.08) : e.crit ? 1 : boss ? 0.6 : 0.25, !!e.heal, dir);
}

/** Kills of the last moments per scene: a wave that dies together shares one puff instead of stacking a cloud. */
const graves = new WeakMap<FxCtx, { x: number; y: number; at: number }[]>();

export function death(ctx: FxCtx, x: number, y: number, colorHex: string): void {
  const c = hexToInt(colorHex, 0xc8c0d8), by = ctx.bodyY(y), gy = ctx.feetY(y), st = stage(ctx), now = st.clock;
  const recent = (graves.get(ctx) ?? []).filter((g) => now - g.at < 450 && now >= g.at), crowd = recent.filter((g) => Math.hypot(g.x - x, g.y - y) < 80).length;
  recent.push({ x, y, at: now }); graves.set(ctx, recent);
  const share = crowd === 0 ? 1 : crowd < 3 ? 0.45 : 0.15, pale = mix(0xffffff, c, 0.3);
  ctx.glow(x, by, lighten(c, 0.3), 70, 220, { layer: 'behind' });
  st.paint(360, (p, t) => { const r = 30 * easeOut(t * 1.3), f = 1 - t; p.add().oval(x, gy, r, r * 0.26, 2.6 * f + 0.2, lighten(c, 0.3), 0.8 * f, 26); }, 'ground');
  // the body comes apart: a pale breath of it lifts away behind everyone still fighting
  for (let i = 0, n = Math.round(6 * share); i < n; i++) {
    const a = rnd(0, TAU);
    ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: x + Math.cos(a) * 6, y: by + Math.sin(a) * 9, vx: Math.cos(a) * rnd(25, 60), vy: Math.sin(a) * 18 - 26, drag: 3, life: rnd(280, 420), scale: [0.2, rnd(0.34, 0.5)], scaleEase: 'out',
      alpha: [0.5, 0], fadeOut: 0.8, rot: rnd(0, 6), vrot: rnd(-1.5, 1.5), tint: [pale, mix(pale, c, 0.4)], layer: 'behind' });
  }
  // what it was made of drops and bounces
  for (let i = 0, n = Math.round(5 + 7 * share); i < n; i++) st.chunk({ frame: pick(['p2', 'chip', 'bit']), x: x + rnd(-8, 8), y: by + rnd(-12, 10), vx: rnd(-100, 100), vy: rnd(-220, -70), floor: gy + rnd(-1, 3), life: rnd(500, 850), scale: rnd(0.9, 1.7), tint: pick([c, lighten(c, 0.35), darken(c, 0.2)]) });
  // one soul leaves it: a wisp of light swaying upward
  const ph = rnd(0, TAU);
  if (crowd < 4) st.paint(820, (p, t) => {
    const h = 58 * easeOut(t) + 4, f = Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02));
    p.add().ribbon(14, (u, q) => { q.x = x + Math.sin(u * 3.4 - t * 7 + ph) * 5 * (1 - u * 0.4); q.y = by - h + (1 - u) * 26 * f; }, (u) => 4.2 * u * f + 0.2, (u) => 0.8 * u * f, lighten(c, 0.2), lighten(c, 0.7));
  }, 'front', 120);
}

/** Pillar of light + rising stars + "LEVEL UP" lettering. */
export function levelUp(ctx: FxCtx, x: number, y: number, numbers: { spawn: (s: NumberSpec) => void }, label = true): void {
  const fy = ctx.feetY(y), gold = 0xffd86a;
  ctx.screenFlash(0xfff4c0, 0.22, 380);
  // twin pillars: wide warm glow + narrow white core, anchored at the feet
  ctx.p.emit({ frame: 'shaft', x, y: fy + 4, originY: 1, life: 1500, scale: [1.5, 1.9], scaleY: 1.45, alpha: [0.95, 0], fadeIn: 0.06, fadeOut: 0.55, tint: gold, blend: 'add', layer: 'behind' });
  // the white core stays BEHIND the body: in front it would bleach the character into a silhouette
  ctx.p.emit({ frame: 'shaft', x, y: fy + 4, originY: 1, life: 1100, scale: [0.55, 0.25], scaleY: 4.5, alpha: [1, 0], fadeIn: 0.05, tint: 0xfffbe8, blend: 'add', layer: 'behind' });
  // a soft warm rim light in front, kept low and gentle so the face still reads
  ctx.p.emit({ frame: 'glow', x, y: fy - 6, life: 900, scale: [0.5, 1.1], scaleY: 0.4, scaleEase: 'out', alpha: [0.4, 0], fadeIn: 0.08, tint: gold, blend: 'add', layer: 'front' });
  ctx.p.emit({ frame: 'decal', x, y: fy, life: 1300, scale: [0.2, 0.85], scaleEase: 'out', scaleY: 1, alpha: [1, 0], tint: gold, blend: 'add', layer: 'ground' });
  ctx.ring(x, fy, 0xfff0b0, 70, 700, { scaleY: 0.3, layer: 'ground' });
  ctx.ring(x, fy, gold, 46, 520, { scaleY: 0.3, layer: 'ground', delay: 140 });
  for (let i = 0; i < 34; i++) {
    ctx.p.emit({ frame: pick(['star4', 'star7', 'p2', 'ember']), atlas: 'px', x: x + rnd(-18, 18), y: fy - rnd(0, 20), vy: rnd(-180, -60), vx: rnd(-14, 14), drag: 1.1,
      life: rnd(800, 1400), delay: rnd(0, 500), tint: [0xffffff, pick([gold, 0xfff4c0, 0xffb040])], blend: 'add', vrot: rnd(-4, 4), flicker: 0.25, scale: [1, 0.5] });
  }
  for (let i = 0; i < 8; i++) ctx.p.emit({ frame: 'core', x: x + rnd(-14, 14), y: fy - rnd(10, 60), vy: rnd(-50, -20), wobble: [4, 1], life: rnd(900, 1300), delay: rnd(100, 700), scale: [0.35, 0.05], tint: gold, blend: 'add' });
  if (label) numbers.spawn({ x, y: ctx.bodyY(y) - 34, targetId: `lvl:${x}`, text: 'LEVEL UP', kind: 'banner', color: gold });
}
