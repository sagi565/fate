// ---------------------------------------------------------------------------
// Procedural monsters. Every MobDef.look.shape has its own little rig; size
// scales the drawing (more pixels = more detail) instead of up-sampling, and
// bosses get extra ornaments (crowns, plates, glowing runes) and a heavier
// silhouette. Anims: idle 4, walk 6, attack 5, hit 2, dead 5.
// ---------------------------------------------------------------------------
import type { MobDef, Palette } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from './core/raster';
import { artRes, tagRes } from './core/res';
import { hexToRgb, mix, ramp, RGB, ELEMENT_HEX, adjust, rgbToHsl, hslToRgb } from './core/color';

/** Rotate a color's hue toward another color's hue (short arc), borrowing some of its saturation. */
function hueToward(c: RGB, target: RGB, t: number): RGB {
  const [h, s, l] = rgbToHsl(c);
  const [th, ts, tl] = rgbToHsl(target);
  if (ts < 0.08) return hslToRgb(h, s * (1 - t * 0.7), l + (tl - l) * t * 0.5);
  const d = ((th - h + 540) % 360) - 180;
  return hslToRgb(h + d * t, s + (ts - s) * t * 0.5, l + (tl - l) * t * 0.25);
}
import { rng, hashStr } from './core/rng';

export type MobShape = MobDef['look']['shape'];
export type MobAnim = 'idle' | 'walk' | 'attack' | 'hit' | 'dead';
export const MOB_ANIMS: MobAnim[] = ['idle', 'walk', 'attack', 'hit', 'dead'];
const COUNTS: Record<MobAnim, number> = { idle: 4, walk: 6, attack: 5, hit: 2, dead: 5 };
const FPS: Record<MobAnim, number> = { idle: 6, walk: 10, attack: 12, hit: 10, dead: 8 };

const BASE_SIZE: Record<MobShape, [number, number]> = {
  slime: [34, 30], mushroom: [34, 40], wolf: [52, 38], golem: [52, 60], bat: [44, 36],
  spirit: [36, 44], knight: [44, 60], dragon: [84, 64], plant: [40, 48], imp: [38, 42],
};

const DEFAULT_PAL: Record<MobShape, Partial<Palette>> = {
  slime: { primary: '#5ad07a', secondary: '#2a8a5a', accent: '#c8ffd8', glow: '#a0ffc0' },
  mushroom: { primary: '#d84a3a', secondary: '#f0e0c0', accent: '#fff4e0', glow: '#ffd080' },
  wolf: { primary: '#7a7a8a', secondary: '#d0d0d8', accent: '#3a3040', glow: '#ffd040' },
  golem: { primary: '#8a7a6a', secondary: '#5a4e48', accent: '#c0a080', glow: '#60e0ff' },
  bat: { primary: '#5a3a7a', secondary: '#8a6aa0', accent: '#2a1a3a', glow: '#ff4060' },
  spirit: { primary: '#a8e8ff', secondary: '#6ab0f0', accent: '#ffffff', glow: '#c8f8ff' },
  knight: { primary: '#5a6070', secondary: '#2a2a3a', accent: '#a02a30', glow: '#ff5040' },
  dragon: { primary: '#c84a2a', secondary: '#f0c070', accent: '#4a2a2a', glow: '#ffb040' },
  plant: { primary: '#4a9a3a', secondary: '#d04a6a', accent: '#f0e0a0', glow: '#e0ff80' },
  imp: { primary: '#c8403a', secondary: '#3a1a2a', accent: '#f0d040', glow: '#ffa040' },
};

interface MP { t: number; frame: number; anim: MobAnim; sq: number; lunge: number; atk: number; hit: boolean; dead: number; bob: number }

interface MobKit {
  r: Raster; s: number; boss: boolean; rand: ReturnType<typeof rng>;
  m: Record<string, number>; shape: MobShape; elem: string; seed: number;
}

export interface MobSheet {
  canvas: HTMLCanvasElement; frameW: number; frameH: number; cols: number;
  anims: Record<MobAnim, { start: number; count: number; fps: number; loop: boolean }>;
}

export function mobFrameSize(mob: MobDef): [number, number] {
  const [bw, bh] = BASE_SIZE[mob.look.shape] ?? [40, 40];
  const s = Math.max(0.6, Math.min(4, mob.look.size || 1)) * (mob.boss ? 1.15 : 1);
  const w = Math.min(256, Math.ceil(bw * s + 8)), h = Math.min(192, Math.ceil(bh * s + 8));
  return [w + (w % 2), h + (h % 2)];
}

function makeMats(r: Raster, mob: MobDef): Record<string, number> {
  const shape = mob.look.shape;
  const d = DEFAULT_PAL[shape] ?? DEFAULT_PAL.slime;
  const p = { ...d, ...mob.look.palette } as Partial<Palette>;
  // element tints the defaults a little so a "fire slime" differs from a "water slime"
  const el = hexToRgb(ELEMENT_HEX[mob.element] ?? '#cccccc');
  const pick = (k: keyof Palette, fallback: string) => {
    const user = mob.look.palette?.[k];
    if (user) return hexToRgb(user);
    const base = hexToRgb((p[k] as string) ?? fallback);
    if (!mob.element || mob.element === 'none' || k === 'accent') return base;
    const strong = shape === 'slime' || shape === 'spirit' || shape === 'golem';
    return hueToward(base, el, strong ? 0.85 : 0.45);
  };
  const prim = pick('primary', '#888888'), sec = pick('secondary', '#555555'), acc = pick('accent', '#dddddd');
  const glow = pick('glow', '#ffffff');
  const big = (mob.look.size || 1) * (mob.boss ? 1.15 : 1) >= 1.5;
  const M = (c: RGB, o: { spec?: boolean; alpha?: number; emissive?: boolean; contrast?: number; flatten?: number; dither?: boolean; outline?: boolean; rim?: boolean } = {}) =>
    r.addMat({ ramp: ramp(c, o.contrast ?? 1), dither: big && !o.emissive, ...o });
  return {
    prim: M(prim, { spec: shape === 'slime' || shape === 'golem' ? true : false }),
    sec: M(sec), acc: M(acc, { spec: true }),
    dark: M(adjust(prim, -0.22, 0.05)),
    belly: M(mix(prim, [250, 240, 220], 0.45)),
    glow: M(glow, { emissive: true, outline: false, rim: false }),
    eye: M([250, 248, 240], { rim: false, contrast: 0.4 }),
    ink: M([30, 20, 36], { rim: false }),
    mouth: M([120, 30, 50], { rim: false }),
    tooth: M([250, 244, 230], { rim: false, contrast: 0.5 }),
    metal: M(mix([170, 178, 196], prim, 0.3), { spec: true, contrast: 1.25 }),
    gold: M([236, 186, 70], { spec: true, contrast: 1.1 }),
    ghost: M(prim, { alpha: 0.82, spec: true }),
    ghost2: M(mix(prim, [255, 255, 255], 0.5), { alpha: 0.6, outline: false, rim: false }),
    leaf: M(mix([70, 160, 60], prim, shape === 'plant' ? 0.4 : 0.1)),
    wood: M([120, 84, 56]),
    fire: M(mix(glow, [255, 220, 120], 0.3), { emissive: true, outline: false, rim: false }),
  };
}

function poseFor(anim: MobAnim, i: number): MP {
  const n = COUNTS[anim];
  const t = i / n;
  const P: MP = { t, frame: i, anim, sq: 0, lunge: 0, atk: 0, hit: false, dead: 0, bob: 0 };
  switch (anim) {
    case 'idle': P.sq = Math.sin(t * Math.PI * 2) * 0.06; P.bob = Math.round(Math.sin(t * Math.PI * 2)); break;
    case 'walk': P.sq = Math.sin(t * Math.PI * 4) * 0.1; P.bob = Math.round(Math.abs(Math.sin(t * Math.PI * 2)) * -2); break;
    case 'attack': {
      const k = [0.0, -0.35, 1, 0.75, 0.25][i] ?? 0;
      P.atk = Math.max(0, k); P.lunge = k; P.sq = k < 0 ? 0.12 : -0.1 * k;
      break;
    }
    case 'hit': P.hit = true; P.lunge = i === 0 ? -0.6 : -0.3; P.sq = i === 0 ? -0.12 : -0.05; break;
    case 'dead': P.dead = (i + 1) / n; P.hit = true; P.sq = 0.25 * P.dead; break;
  }
  return P;
}

/** Layout + per-frame painter of a mob sheet (painting can be spread over frames). */
export function planMobSheet(mob: MobDef) {
  const [fw, fh] = mobFrameSize(mob);
  const total = MOB_ANIMS.reduce((a, k) => a + COUNTS[k], 0);
  // big bosses: keep the sheet under ~4k texels and ~40 MB
  let K = artRes();
  while (K > 2 && fw * fh * total * K * K * 4 > 40e6) K--;
  const cols = Math.max(1, Math.min(6, Math.floor(4096 / (fw * K))));
  const rows = Math.ceil(total / cols);
  const anims = {} as MobSheet['anims'];
  const poses: MP[] = [];
  let idx = 0;
  for (const a of MOB_ANIMS) {
    anims[a] = { start: idx, count: COUNTS[a], fps: FPS[a], loop: a === 'idle' || a === 'walk' };
    for (let i = 0; i < COUNTS[a]; i++) { poses.push(poseFor(a, i)); idx++; }
  }
  return {
    fw, fh, K, cols, rows, total, anims,
    paint: (i: number) => renderMobFrame(mob, fw, fh, poses[i], K),
  };
}

export function buildMobSheet(mob: MobDef): MobSheet {
  const P = planMobSheet(mob);
  const { fw, fh, K, cols } = P;
  const canvas = tagRes(makeCanvas(cols * fw * K, P.rows * fh * K), K);
  const ctx = ctx2d(canvas);
  for (let i = 0; i < P.total; i++) ctx.drawImage(P.paint(i), (i % cols) * fw * K, Math.floor(i / cols) * fh * K);
  return { canvas, frameW: fw, frameH: fh, cols: P.cols, anims: P.anims };
}

function renderMobFrame(mob: MobDef, fw: number, fh: number, P: MP, res = artRes()): HTMLCanvasElement {
  const r = new Raster(fw, fh, res);
  const m = makeMats(r, mob);
  const s = Math.max(0.6, Math.min(4, mob.look.size || 1)) * (mob.boss ? 1.15 : 1);
  const seed = hashStr(mob.id + mob.look.shape);
  const K: MobKit = { r, s, boss: mob.boss, rand: rng(seed), m, shape: mob.look.shape, elem: mob.element, seed };
  const sq = P.sq;
  r.setT({ ox: fw / 2 + P.lunge * 3 * s, oy: fh - 3, sx: s * (1 + sq), sy: s * (1 - sq), shear: P.lunge * 0.12 });
  const fn = SHAPES[mob.look.shape] ?? SHAPES.slime;
  fn(K, P);
  const glowEl = hexToRgb(ELEMENT_HEX[mob.element] ?? '#ffffff');
  let cv = r.resolve({ rim: mix(glowEl, [255, 255, 255], 0.6), rimStrength: 0.3 });
  if (P.hit || P.dead) {
    const out = makeCanvas(cv.width, cv.height);
    const x = ctx2d(out);
    x.globalAlpha = P.dead ? Math.max(0, 1 - Math.pow(P.dead, 1.6)) : 1;
    x.drawImage(cv, 0, 0);
    if (P.anim === 'hit' && P.frame === 0) {
      // white flash frame
      x.globalAlpha = 0.65; x.globalCompositeOperation = 'source-atop';
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, out.width, out.height);
    }
    cv = tagRes(out, r.K);
  }
  return cv;
}

type ShapeFn = (K: MobKit, P: MP) => void;

// eyes helper: two bright eyes with pupils looking forward
function eyes(K: MobKit, x: number, y: number, gap: number, size = 1.6, angry = false) {
  const { r, m } = K;
  for (const k of [0, 1]) {
    const ex = x + k * gap;
    r.ellipse(ex, y, size * (k ? 0.85 : 1), size * 1.15, m.eye, { line: -1 });
    r.ellipse(ex + size * 0.35, y + size * 0.15, size * 0.55, size * 0.75, m.ink, { line: -1 });
    r.px(ex + size * 0.1, y - size * 0.5, m.eye, 4);
    if (angry) r.line(ex - size, y - size * 1.4 + (k ? 0.6 : 0), ex + size, y - size * 1.4 + (k ? -0.2 : 0.8), m.ink, 0);
  }
}

function bossCrown(K: MobKit, x: number, y: number, w: number) {
  const { r, m } = K;
  r.rect(x - w / 2, y, w, 2.2, m.gold);
  for (let i = 0; i < 3; i++) {
    const px = x - w / 2 + 1 + i * ((w - 2) / 2);
    r.poly([px - 1.6, y + 0.5, px + 1.6, y + 0.5, px, y - 3.6], m.gold, { line: -1 });
    r.px(px, y - 3.3, m.glow, 4);
  }
  r.px(x, y + 1, m.glow, 4);
}

function dragonWing(K: MobKit, x: number, y: number, flap: number, back: boolean) {
  const { r, m } = K;
  const arm: [number, number] = [x - 8, y - 22 - flap];
  const tips: [number, number][] = [[x - 26, y - 24 - flap * 1.1], [x - 28, y - 13 - flap * 0.6], [x - 22, y - 4 - flap * 0.2]];
  const pts: number[] = [x, y, arm[0], arm[1]];
  let prev = arm;
  for (const t of tips) {
    // scalloped membrane edge between finger tips
    const mx = (prev[0] + t[0]) / 2 + 2.5, my = (prev[1] + t[1]) / 2 + 2.5;
    pts.push(mx, my, t[0], t[1]);
    prev = t;
  }
  pts.push(x - 10, y + 3);
  r.poly(pts, back ? m.dark : m.sec, { bias: back ? -0.25 : -0.05 });
  // arm bone + fingers
  const bone = back ? m.dark : m.prim;
  r.capsule(x, y, arm[0], arm[1], 1.6, 1.2, bone, { line: -1 });
  for (const t of tips) r.line(arm[0], arm[1], t[0], t[1], bone, back ? 1 : 2);
  r.poly([arm[0] - 1, arm[1], arm[0] + 1, arm[1], arm[0] + 2, arm[1] - 3], m.acc, { line: -1 });
}

const SHAPES: Record<MobShape, ShapeFn> = {
  slime(K, P) {
    const { r, m, boss } = K;
    const hop = P.anim === 'walk' ? -Math.abs(Math.sin(P.t * Math.PI * 2)) * 4 : 0;
    const flat = P.dead ? P.dead * 6 : 0;
    const by = -9 + hop + flat * 0.8;
    r.ellipse(0, by, 12 + flat, 9 - flat * 0.7, m.prim, {});
    r.ellipse(-1, by + 3, 8 + flat, 4.5 - flat * 0.3, m.belly, { line: -1, bias: -0.1 });
    r.ellipse(-5, by - 4.5, 2.4, 1.6, m.eye, { line: -1, level: 4 });
    r.px(-2, by - 6, m.eye, 4);
    if (!P.dead || P.dead < 0.6) {
      eyes(K, 1.5, by - 1, 5, 1.6, P.atk > 0.5 || boss);
      // mouth
      if (P.atk > 0.4) r.ellipse(5, by + 3.5, 2.2, 1.6, m.mouth, { line: 0 });
      else { r.px(4, by + 3, m.ink, 1); r.px(5, by + 3.5, m.ink, 1); r.px(6, by + 3, m.ink, 1); }
    }
    // drip
    r.capsule(-9, by + 3, -9.5, by + 7 - hop * 0.3, 1.4, 1.0, m.prim, { line: -1 });
    if (boss) bossCrown(K, 0, by - 12, 12);
  },
  mushroom(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const step = walk ? Math.sin(P.t * Math.PI * 2) : 0;
    const by = P.bob * 0.5;
    // feet
    r.ellipse(-3 + step * 2, -1.5, 3, 2, m.sec, { bias: -0.1 });
    r.ellipse(4 - step * 2, -1.5, 3, 2, m.sec);
    // stem body
    r.poly([-6, -2 + by, 7, -2 + by, 6, -15 + by, -5, -15 + by], m.sec, {});
    eyes(K, 0.5, -9 + by, 5, 1.5, P.atk > 0.4 || boss);
    r.px(3.5, -5.5 + by, m.ink, 1); r.px(4.5, -5.5 + by, m.ink, 1);
    // cap
    const cy = -18 + by - P.atk * 1.5;
    r.ellipse(0, cy, 14, 8.5, m.prim, { keep: (lx, ly) => ly < cy + 3.5 + (lx * lx) * 0.004 });
    r.ellipse(0, cy + 3, 12, 2.2, m.dark, { line: -1, bias: -0.2, keep: (lx, ly) => ly > cy + 2.5 });
    const R = rng(K.seed);
    for (let i = 0; i < 5; i++) {
      const sx = -9 + i * 4.5 + R() * 2, sy = cy - 4 + Math.abs(i - 2) * 1.6 + R();
      r.ellipse(sx, sy, 1.8 + R() * 0.8, 1.4, m.acc, { line: -1, level: 3 });
    }
    if (boss) bossCrown(K, 0, cy - 10, 11);
  },
  wolf(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const ph = P.t * Math.PI * 2;
    const by = -14 + P.bob * 0.5 + (P.dead ? P.dead * 7 : 0);
    const legs = (x: number, phase: number, back: boolean) => {
      const sw = walk ? Math.sin(ph + phase) * 4 : P.atk > 0 ? (back ? -2 : 3) * P.atk : 0;
      const lift = walk ? Math.max(0, Math.cos(ph + phase)) * 2 : 0;
      r.capsule(x, by + 3, x + sw * 0.5, by + 9, 2.2, 1.6, back ? m.dark : m.prim, { bias: back ? -0.15 : 0 });
      r.capsule(x + sw * 0.5, by + 9, x + sw, -1.5 - lift, 1.6, 1.4, back ? m.dark : m.prim, { bias: back ? -0.15 : 0 });
    };
    legs(-9, Math.PI, true); legs(7, 0, true);
    // tail
    const tw = Math.sin(ph * (walk ? 1 : 0.5)) * 2;
    r.capsule(-13, by - 1, -20, by - 5 + tw, 2.4, 1.2, m.prim, {});
    r.capsule(-19, by - 4 + tw, -22, by - 7 + tw, 1.4, 0.6, m.sec, { line: -1 });
    // body
    r.ellipse(-2, by, 13, 6.5, m.prim, {});
    r.ellipse(-1, by + 3, 9, 3, m.sec, { line: -1, bias: -0.05, keep: (lx, ly) => ly > by + 1.5 });
    // mane
    r.ellipse(7, by - 2, 6, 6.5, m.prim, { bias: 0.05 });
    for (let i = 0; i < 4; i++) r.poly([4 + i * 1.6, by - 7 + i * 0.4, 6 + i * 1.6, by - 6, 3.5 + i * 1.4, by - 10 + i], m.prim, { line: -1 });
    legs(-7, 0, false); legs(9, Math.PI, false);
    // head
    const hx = 13 + P.atk * 3, hy = by - 6 - P.atk * 1;
    r.ellipse(hx, hy, 5.2, 4.6, m.prim, {});
    // snout + jaw
    const open = P.atk > 0.5 ? 2.6 : 0.6;
    r.poly([hx + 2, hy - 1, hx + 9, hy + 0.5, hx + 9, hy + 2, hx + 2, hy + 2.5], m.prim, {});
    r.poly([hx + 2, hy + 2.5, hx + 8, hy + 2.6 + open, hx + 7, hy + 4 + open, hx + 1.5, hy + 4], m.sec, {});
    if (open > 1) { r.px(hx + 7, hy + 2.6, m.tooth, 3); r.px(hx + 5, hy + 2.8, m.tooth, 3); }
    r.ellipse(hx + 9, hy + 0.5, 1.2, 1.0, m.ink, { line: -1 });
    // ears
    r.poly([hx - 3, hy - 3, hx + 0.5, hy - 3.5, hx - 2.5, hy - 9.5], m.prim, {});
    r.poly([hx - 0.5, hy - 3.6, hx + 2.6, hy - 3, hx + 1.2, hy - 8.5], m.prim, {});
    r.px(hx - 1.5, hy - 5.5, m.dark, 1);
    // eye
    r.ellipse(hx + 2.2, hy - 1, 1.3, 1.0, boss ? m.glow : m.eye, { line: -1 });
    r.px(hx + 2.6, hy - 1, m.ink, 1);
    r.line(hx + 0.8, hy - 2.6, hx + 3.6, hy - 1.8, m.ink, 0);
    if (boss) {
      // battle scars + spiked collar
      r.rect(hx - 6, hy + 2, 4, 2.4, m.metal, {});
      for (let i = 0; i < 3; i++) r.poly([hx - 6 + i * 1.6, hy + 2, hx - 4.8 + i * 1.6, hy + 2, hx - 5.4 + i * 1.6, hy + 0.2], m.metal, { line: -1 });
    }
  },
  golem(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const ph = P.t * Math.PI * 2;
    const by = -2 + (P.dead ? P.dead * 10 : 0);
    const st = walk ? Math.sin(ph) * 3 : 0;
    // legs
    r.rect(-9 + st, -11 + by, 7, 10, m.dark, { bias: -0.1 });
    r.rect(3 - st, -11 + by, 7, 10, m.prim, {});
    const tb = -11 + by + P.bob;
    const arm = (x: number, back: boolean) => {
      const a = P.anim === 'attack' ? [-20, -150, 70, 40, 10][P.frame] : walk ? Math.sin(ph + (back ? 0 : Math.PI)) * 20 : 0;
      const rad = (a * Math.PI) / 180;
      const sx = x, sy = tb - 20;
      const ex = sx + Math.sin(rad) * 10, ey = sy + Math.cos(rad) * 10;
      const hx2 = ex + Math.sin(rad) * 8, hy2 = ey + Math.cos(rad) * 8;
      const mm = back ? m.dark : m.prim;
      r.capsule(sx, sy, ex, ey, 4.4, 4, mm, { bias: back ? -0.15 : 0 });
      r.ellipse(hx2, hy2, 5.4, 5, mm, { bias: back ? -0.15 : 0 });
      if (!back) r.px(hx2 + 1, hy2 - 1, m.glow, 4);
    };
    arm(-10, true);
    // torso: chunky boulder polygon
    r.poly([-15, tb - 6, -11, tb - 24, 0, tb - 28, 12, tb - 23, 15, tb - 8, 9, tb, -11, tb], m.prim, {});
    // cracks w/ glow
    r.line(-6, tb - 20, -2, tb - 14, m.glow, 3); r.line(-2, tb - 14, -5, tb - 7, m.glow, 3);
    r.line(6, tb - 18, 9, tb - 11, m.glow, 3);
    // moss / plates
    r.ellipse(-6, tb - 26, 5, 2.4, boss ? m.gold : m.leaf, { keep: (lx, ly) => ly < tb - 25 });
    // head
    const hx = 6 + P.atk * 2, hy = tb - 30 + P.atk * 2;
    r.poly([hx - 6, hy - 4, hx + 5, hy - 5, hx + 7, hy + 3, hx - 5, hy + 4], m.prim, { bias: 0.05 });
    r.rect(hx + 1, hy - 1.5, 4, 2, m.glow, { line: -1 });
    arm(11, false);
    if (boss) { r.poly([-15, tb - 6, -19, tb - 12, -14, tb - 14], m.acc, {}); r.poly([12, tb - 23, 16, tb - 31, 15, tb - 21], m.acc, {}); bossCrown(K, hx, hy - 8, 10); }
  },
  bat(K, P) {
    const { r, m, boss } = K;
    const flap = P.anim === 'dead' ? 0.3 : Math.sin(P.t * Math.PI * 2 * (P.anim === 'walk' ? 2 : 1));
    const by = -18 + P.bob * 2 + (P.dead ? P.dead * 14 : 0) + P.atk * 4;
    const wing = (dir: number, back: boolean) => {
      const tipY = by - 4 - flap * 9;
      const pts = [0, by - 2, dir * 6, by - 6 - flap * 4, dir * 16, tipY, dir * 19, by + 2 - flap * 3, dir * 14, by + 1, dir * 11, by + 5 - flap * 2, dir * 7, by + 2, dir * 4, by + 5];
      r.poly(pts, back ? m.dark : m.sec, { bias: back ? -0.2 : 0 });
      r.line(dir * 2, by - 2, dir * 16, tipY, back ? m.dark : m.prim, 1);
      r.line(dir * 6, by - 4, dir * 14, by + 1, back ? m.dark : m.prim, 1);
    };
    wing(-1, true);
    r.ellipse(0, by, 6.5, 6, m.prim, {});
    r.ellipse(1, by + 2, 4, 3, m.belly, { line: -1 });
    // ears
    r.poly([-4, by - 4, -1, by - 5, -4, by - 11], m.prim, {});
    r.poly([1, by - 5, 4, by - 4, 4, by - 11], m.prim, {});
    eyes(K, -1, by - 1.5, 4, 1.3, true);
    r.px(1, by + 2, m.tooth, 4); r.px(3, by + 2, m.tooth, 4);
    wing(1, false);
    if (boss) bossCrown(K, 0, by - 9, 8);
  },
  spirit(K, P) {
    const { r, m, boss } = K;
    const by = -20 + Math.sin(P.t * Math.PI * 2) * 2 + (P.dead ? -P.dead * 8 : 0);
    const sw = Math.sin(P.t * Math.PI * 2 + 1) * 3;
    // flowing tail
    r.poly([-7, by, 7, by, 4 - sw * 0.5, by + 10, -2 - sw, by + 16, -6 - sw * 1.4, by + 18, -3 - sw * 0.6, by + 10], m.ghost, {});
    r.ellipse(0, by - 2, 9, 9.5, m.ghost, {});
    r.ellipse(1, by - 2, 5, 5.5, m.ghost2, { line: -1 });
    r.ellipse(1, by - 1, 2.4, 2.4, m.glow, {});
    // arms wisps
    const a = P.atk;
    r.capsule(-7, by + 1, -12 - a * 2, by + 5 - a * 6, 2, 0.8, m.ghost, {});
    r.capsule(7, by + 1, 13 + a * 5, by + 3 - a * 4, 2, 0.8, m.ghost, {});
    // face: hollow eyes
    r.ellipse(-1.5, by - 5, 1.3, 1.9, m.ink, { line: -1 });
    r.ellipse(3.5, by - 5, 1.1, 1.9, m.ink, { line: -1 });
    r.px(-1.5, by - 5.5, m.glow, 4); r.px(3.5, by - 5.5, m.glow, 4);
    if (P.atk > 0.4) r.ellipse(1, by + 0.5, 1.6, 2, m.ink, { line: -1 });
    if (boss) { for (let i = 0; i < 6; i++) { const ang = (i / 6) * Math.PI * 2 + P.t * 2; r.ellipse(Math.cos(ang) * 13, by - 2 + Math.sin(ang) * 5, 1.4, 1.4, m.glow, {}); } }
  },
  knight(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const ph = P.t * Math.PI * 2;
    const by = (P.dead ? P.dead * 12 : 0) + P.bob * 0.5;
    const st = walk ? Math.sin(ph) * 4 : 0;
    // cape
    r.poly([-6, -36 + by, 4, -36 + by, 2, -10 + by, -10 - (walk ? 3 : 1), -6 + by, -12, -14 + by], m.sec, { bias: -0.1 });
    // legs
    r.capsule(-2, -16 + by, -3 - st, -2, 2.6, 2.2, m.dark, { bias: -0.1 });
    r.capsule(2, -16 + by, 3 + st, -2, 2.6, 2.2, m.metal, {});
    r.ellipse(-2 - st, -1.5, 3.4, 1.8, m.dark, {}); r.ellipse(4 + st, -1.5, 3.4, 1.8, m.metal, {});
    // torso
    r.poly([-7, -34 + by, 7, -34 + by, 6, -20 + by, 5, -15 + by, -5, -15 + by, -6, -20 + by], m.metal, {});
    r.line(1, -32 + by, 1, -17 + by, m.metal, 4);
    r.rect(-6, -19 + by, 12, 2.2, m.acc, { line: 0 });
    // shield arm (back)
    r.poly([-12, -31 + by, -4, -31 + by, -4, -20 + by, -8, -15 + by, -12, -20 + by], m.acc, { bias: -0.05 });
    r.poly([-10, -29 + by, -6, -29 + by, -6, -21 + by, -8, -18 + by, -10, -21 + by], m.metal, { line: -1 });
    // helmet
    const hy = -40 + by;
    r.ellipse(1, hy, 6.5, 6.8, m.metal, {});
    r.rect(-5.5, hy - 1, 13, 2.2, m.ink, { clip: m.metal, line: -1 });
    r.px(4, hy, m.glow, 4); r.px(5, hy, m.glow, 4);
    r.capsule(0, hy - 6, -7, hy - 9 + (walk ? Math.sin(ph) : 0), 2, 1, m.acc, {});
    // sword arm
    const a = P.anim === 'attack' ? [-40, -150, 80, 120, 60][P.frame] : walk ? 20 + Math.sin(ph) * 15 : 30;
    const rad = (a * Math.PI) / 180;
    const sx = 4, sy = -31 + by;
    const hx = sx + Math.sin(rad) * 9, hy2 = sy + Math.cos(rad) * 9;
    r.capsule(sx, sy, hx, hy2, 2.4, 2.1, m.metal, {});
    const bl = a + 70, br = (bl * Math.PI) / 180;
    r.capsule(hx, hy2, hx + Math.sin(br) * 18, hy2 - Math.cos(br) * 18, 1.4, 0.6, m.metal, { level: 3 });
    r.capsule(hx - Math.sin(br) * 2, hy2 + Math.cos(br) * 2, hx + Math.sin(br) * 1, hy2 - Math.cos(br) * 1, 1.2, 1.2, m.gold, {});
    if (P.anim === 'attack' && P.frame === 2) {
      const pts: number[] = [];
      for (let i = 0; i <= 10; i++) { const q = (-80 + i * 23) * Math.PI / 180; pts.push(sx + Math.sin(q) * 26, sy - Math.cos(q) * 26); }
      for (let i = 10; i >= 0; i--) { const q = (-80 + i * 23) * Math.PI / 180; const th = 1 + (i / 10) * 5; pts.push(sx + Math.sin(q) * (26 - th), sy - Math.cos(q) * (26 - th)); }
      r.poly(pts, m.fire, { flat: true, level: 3 });
    }
    if (boss) bossCrown(K, 1, hy - 9, 10);
  },
  dragon(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const ph = P.t * Math.PI * 2;
    const by = -18 + (P.dead ? P.dead * 9 : 0) + P.bob * 0.6;
    const flap = Math.sin(ph * (walk ? 2 : 1)) * 5;
    // back wing
    dragonWing(K, -4, by - 9, flap * 0.8, true);
    // tail
    r.capsule(-12, by + 2, -26, by + 6 + Math.sin(ph) * 2, 4.2, 2.6, m.prim, {});
    r.capsule(-26, by + 6 + Math.sin(ph) * 2, -36, by + 2 + Math.sin(ph + 1) * 3, 2.6, 0.8, m.prim, {});
    r.poly([-36, by + 2, -40, by - 3, -34, by - 1], m.acc, {});
    // legs back
    const legs = (x: number, phase: number, back: boolean) => {
      const sw = walk ? Math.sin(ph + phase) * 4 : 0;
      r.capsule(x, by + 4, x + sw, -2, 3.6, 2.8, back ? m.dark : m.prim, { bias: back ? -0.15 : 0 });
      r.ellipse(x + sw + 2, -1.5, 3.8, 1.8, back ? m.dark : m.prim, {});
    };
    legs(-8, Math.PI, true); legs(8, 0, true);
    // body
    r.ellipse(0, by, 16, 10, m.prim, {});
    r.ellipse(3, by + 4, 11, 5, m.sec, { line: -1, keep: (lx, ly) => ly > by + 1.5 });
    for (let i = 0; i < 6; i++) r.px(-6 + i * 3, by + 6, m.sec, 1);
    // back spikes
    for (let i = 0; i < 5; i++) r.poly([-14 + i * 5, by - 8 + Math.abs(i - 2) * 0.6, -10 + i * 5, by - 9, -12.5 + i * 5, by - 14 + Math.abs(i - 2)], m.acc, { line: -1 });
    legs(-6, 0, false); legs(10, Math.PI, false);
    // neck + head
    const hx = 22 + P.atk * 4, hy = by - 16 + P.atk * 3;
    r.capsule(10, by - 4, hx - 3, hy + 2, 5.5, 4, m.prim, {});
    r.ellipse(hx, hy, 7, 5.5, m.prim, {});
    const open = P.atk > 0.5 ? 3 : 0.5;
    r.poly([hx + 2, hy - 2, hx + 13, hy + 0.5, hx + 13, hy + 2.2, hx + 2, hy + 2.5], m.prim, {});
    r.poly([hx + 1, hy + 2.5, hx + 12, hy + 2.6 + open, hx + 10, hy + 5 + open, hx, hy + 5], m.sec, {});
    if (open > 1) { for (let i = 0; i < 3; i++) r.px(hx + 6 + i * 2, hy + 2.8, m.tooth, 3); }
    r.px(hx + 11, hy, m.ink, 1);
    // horns
    r.capsule(hx - 3, hy - 4, hx - 10, hy - 10, 1.6, 0.5, m.acc, {});
    r.capsule(hx, hy - 4.5, hx - 5, hy - 12, 1.6, 0.5, m.acc, {});
    r.ellipse(hx + 3.5, hy - 1.6, 1.6, 1.1, m.glow, { line: -1 });
    r.line(hx + 1.5, hy - 3.4, hx + 5.5, hy - 2.6, m.ink, 0);
    // fire breath on attack
    if (P.atk > 0.5) {
      for (let i = 0; i < 4; i++) r.ellipse(hx + 16 + i * 5, hy + 3 + i * 0.6, 2.5 + i * 1.2, 2 + i * 0.9, m.fire, {});
    }
    // front wing
    dragonWing(K, 2, by - 8, flap, false);
    if (boss) bossCrown(K, hx - 2, hy - 9, 9);
  },
  plant(K, P) {
    const { r, m, boss } = K;
    const sw = Math.sin(P.t * Math.PI * 2) * 1.5;
    const by = (P.dead ? P.dead * 10 : 0);
    // leaves at base
    r.poly([-2, -2, -14, -8 + sw * 0.5, -16, -3, -10, -1], m.leaf, { bias: -0.1 });
    r.poly([2, -2, 14, -9 - sw * 0.5, 16, -4, 10, -1], m.leaf, {});
    r.ellipse(0, -2, 6, 2.5, m.dark, {});
    // stem curve to head
    const hx = 6 + sw + P.atk * 8, hy = -26 + by - P.atk * 2;
    r.capsule(0, -3, -3 + sw * 0.5, -14 + by * 0.5, 2.6, 2.2, m.leaf, {});
    r.capsule(-3 + sw * 0.5, -14 + by * 0.5, hx - 4, hy + 4, 2.2, 2.2, m.leaf, {});
    r.poly([-3, -12, -10, -17 + sw, -6, -13], m.leaf, {});
    // head: bulb with jaw
    const open = P.atk > 0.4 ? 5 : P.anim === 'idle' ? 1.5 + sw * 0.5 : 2;
    r.ellipse(hx, hy - open * 0.4, 8, 6, m.sec, { keep: (lx, ly) => ly < hy + 0.5 });
    r.ellipse(hx, hy + open * 0.5, 7.5, 5, m.sec, { keep: (lx, ly) => ly > hy + open * 0.5 - 0.5, bias: -0.1 });
    r.ellipse(hx + 1, hy + 0.2, 6, open * 0.6 + 0.4, m.mouth, { line: -1 });
    for (let i = 0; i < 4; i++) {
      r.px(hx - 3 + i * 2.2, hy - open * 0.4 + 0.6, m.tooth, 3);
      r.px(hx - 2 + i * 2.2, hy + open * 0.5 - 0.2, m.tooth, 3);
    }
    for (let i = 0; i < 4; i++) r.ellipse(hx - 4 + i * 3, hy - 4.5 - Math.abs(i - 1.5), 1.1, 1.1, m.acc, { line: -1, level: 3 });
    if (boss) { bossCrown(K, hx, hy - 10, 10); r.capsule(-8, -4, -18, -18 + sw * 2, 1.6, 0.6, m.leaf, {}); r.capsule(8, -4, 18, -16 - sw * 2, 1.6, 0.6, m.leaf, {}); }
  },
  imp(K, P) {
    const { r, m, boss } = K;
    const by = -18 + Math.sin(P.t * Math.PI * 2) * 2 + (P.dead ? P.dead * 12 : 0);
    const flap = Math.sin(P.t * Math.PI * 4) * 4;
    // wings (both behind the body)
    r.poly([-1, by - 4, -6, by - 15 - flap, -13, by - 13 - flap, -10, by - 9, -12, by - 5, -5, by], m.sec, { bias: -0.05 });
    r.line(-1, by - 4, -6, by - 15 - flap, m.dark, 1);
    r.poly([-3, by - 3, -12, by - 12 - flap, -17, by - 5 - flap * 0.5, -11, by - 3, -12, by + 2], m.dark, { bias: -0.2 });
    // tail
    r.capsule(-3, by + 5, -10, by + 9, 1.2, 0.8, m.prim, {});
    r.capsule(-10, by + 9, -13, by + 4, 0.8, 0.6, m.prim, {});
    r.poly([-15, by + 3, -11, by + 2, -13, by - 1], m.prim, { line: -1 });
    // legs
    r.capsule(-2, by + 5, -3, by + 12, 1.5, 1.2, m.dark, {}); r.capsule(2, by + 5, 3, by + 12, 1.5, 1.2, m.prim, {});
    // body + head (one round chibi blob)
    r.ellipse(0, by + 2, 5, 5, m.prim, {});
    r.ellipse(1, by - 6, 7.5, 6.5, m.prim, {});
    r.capsule(-3, by - 10, -6, by - 16, 1.4, 0.4, m.acc, {});
    r.capsule(3, by - 11, 5, by - 17, 1.4, 0.4, m.acc, {});
    eyes(K, 0, by - 6, 4.5, 1.4, true);
    // grin
    r.line(1, by - 2, 6, by - 2.6, m.ink, 1); r.px(3, by - 1.6, m.tooth, 4); r.px(5, by - 2, m.tooth, 4);
    // trident
    const a = P.atk;
    const hx = 6 + a * 5, hy = by + 2 - a * 2;
    r.capsule(hx - 2, hy + 6, hx + 3 + a * 6, hy - 10 + a * 6, 0.8, 0.8, m.wood, {});
    const tx = hx + 3 + a * 6, ty = hy - 10 + a * 6;
    r.poly([tx - 3, ty, tx + 3, ty, tx + 2.5, ty - 4, tx + 1, ty - 1, tx, ty - 5, tx - 1, ty - 1, tx - 2.5, ty - 4], m.metal, {});
    r.capsule(4, by + 1, hx, hy, 1.4, 1.2, m.prim, {});
    if (boss) bossCrown(K, 1, by - 13, 9);
  },
};
