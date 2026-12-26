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
import { WILD_SHAPES, WILD_SIZE, WILD_PAL, WILD_PAD, WILD_TALL } from './mobs-wild';
import { ARCANE_SHAPES, ARCANE_SIZE, ARCANE_PAL } from './mobs-arcane';

export type MobShape = MobDef['look']['shape'];
export type MobAnim = 'idle' | 'walk' | 'attack' | 'hit' | 'dead';
export const MOB_ANIMS: MobAnim[] = ['idle', 'walk', 'attack', 'hit', 'dead'];
const COUNTS: Record<MobAnim, number> = { idle: 4, walk: 6, attack: 5, hit: 2, dead: 5 };
const FPS: Record<MobAnim, number> = { idle: 6, walk: 10, attack: 12, hit: 10, dead: 8 };

const BASE_SIZE: Record<MobShape, [number, number]> = {
  slime: [34, 30], mushroom: [34, 40], wolf: [52, 38], golem: [52, 60], bat: [44, 36],
  spirit: [36, 44], knight: [44, 60], dragon: [84, 64], plant: [40, 48], imp: [38, 42],
  ...WILD_SIZE, ...ARCANE_SIZE,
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
  ...WILD_PAL, ...ARCANE_PAL,
};

export interface MP { t: number; frame: number; anim: MobAnim; sq: number; lunge: number; atk: number; hit: boolean; dead: number; bob: number }

export interface MobKit {
  r: Raster; s: number; boss: boolean; rand: ReturnType<typeof rng>;
  m: Record<string, number>; shape: MobShape; elem: string; seed: number;
  /** mob.id, so mobs sharing a rig can carry their own gear. */
  id: string;
}

export interface MobSheet {
  canvas: HTMLCanvasElement; frameW: number; frameH: number; cols: number;
  anims: Record<MobAnim, { start: number; count: number; fps: number; loop: boolean }>;
}

/**
 * Empty margin around the resting body, [each side, above] in local units: room for lunges, raised
 * arms, wing beats and stretch. Only the frame grows; the feet stay 3 units above its bottom edge.
 */
const PAD: Partial<Record<MobShape, [number, number]>> = {
  dragon: [6, -2], knight: [12, 6], plant: [8, 6],
  ...WILD_PAD,
};
const DEFAULT_PAD: [number, number] = [6, 6];

function mobScale(mob: MobDef): number { return Math.max(0.6, Math.min(4, mob.look.size || 1)) * (mob.boss ? 1.15 : 1); }

/** Size of the resting body (world units), without the animation margin: HP bars, shadows, hit effects. */
export function mobBodySize(mob: MobDef): [number, number] {
  const [bw, bh] = BASE_SIZE[mob.look.shape] ?? [40, 40];
  const s = mobScale(mob);
  return [Math.ceil(bw * s + 8), Math.ceil((WILD_TALL[mob.id] ?? bh) * s + 8)];
}

export function mobFrameSize(mob: MobDef): [number, number] {
  const [bw, bh] = BASE_SIZE[mob.look.shape] ?? [40, 40], [px, py] = PAD[mob.look.shape] ?? DEFAULT_PAD;
  const s = mobScale(mob), r4 = (v: number) => Math.ceil(v / 4) * 4; // whole texels at quarter resolutions
  return [r4((bw + 2 * px) * s + 8), r4((bh + py) * s + 8)];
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
  const M = (c: RGB, o: { spec?: boolean; alpha?: number; emissive?: boolean; contrast?: number; flatten?: number; outline?: boolean; rim?: boolean } = {}) =>
    r.addMat({ ramp: ramp(c, o.contrast ?? 1), ...o });
  const glossy = shape === 'slime' || shape === 'golem';
  return {
    prim: M(prim, { spec: glossy }), sec: M(sec), acc: M(acc, { spec: true }),
    dark: M(adjust(prim, -0.22, 0.05)),
    belly: M(mix(prim, [250, 240, 220], 0.45)),
    glow: M(glow, { emissive: true, outline: false, rim: false }),
    eye: M([250, 248, 240], { rim: false, contrast: 0.4 }),
    ink: M([30, 20, 36], { rim: false }),
    iris: M(mix(glow, [70, 40, 90], 0.25), { rim: false, spec: true }),
    bead: M(mix(glow, [70, 50, 140], 0.55), { rim: false }),
    shine: M(mix(glow, [255, 255, 255], 0.55), { rim: false, contrast: 0.5 }),
    blush: M(mix(mix(prim, [255, 255, 255], 0.25), [255, 96, 128], 0.5), { rim: false, contrast: 0.5 }),
    inner: M(mix(prim, [255, 150, 170], 0.5), { rim: false }),
    mouth: M([110, 26, 48], { rim: false }),
    tongue: M([236, 98, 112], { rim: false }),
    tooth: M([250, 244, 230], { rim: false, contrast: 0.5 }),
    metal: M(mix([170, 178, 196], prim, 0.3), { spec: true, contrast: 1.25 }),
    gold: M([236, 186, 70], { spec: true, contrast: 1.1 }),
    ghost: M(prim, { alpha: 0.86, spec: true }),
    ghost2: M(mix(prim, [255, 255, 255], 0.5), { alpha: 0.7, outline: false, rim: false }),
    leaf: M(mix([70, 160, 60], prim, shape === 'plant' ? 0.4 : 0.1)),
    wood: M([120, 84, 56]),
    fire: M(mix(glow, [255, 220, 120], 0.3), { emissive: true, outline: false, rim: false }),
    core: M(mix(glow, [255, 255, 240], 0.7), { emissive: true, outline: false, rim: false }),
  };
}

function poseFor(anim: MobAnim, i: number): MP {
  const n = COUNTS[anim];
  const t = i / n;
  const P: MP = { t, frame: i, anim, sq: 0, lunge: 0, atk: 0, hit: false, dead: 0, bob: 0 };
  switch (anim) {
    case 'idle': P.sq = Math.sin(t * Math.PI * 2) * 0.06; P.bob = Math.sin(t * Math.PI * 2); break;
    case 'walk': P.sq = Math.sin(t * Math.PI * 4) * 0.1; P.bob = Math.abs(Math.sin(t * Math.PI * 2)) * -2; break;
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
export function planMobSheet(mob: MobDef, res?: number) {
  const [fw, fh] = mobFrameSize(mob);
  const total = MOB_ANIMS.reduce((a, k) => a + COUNTS[k], 0);
  // big bosses: keep the sheet under ~4k texels and ~40 MB
  let K = res ?? artRes();
  while (res === undefined && K > 2 && fw * fh * total * K * K * 4 > 40e6) K -= 0.25;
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
  const s = mobScale(mob);
  const seed = hashStr(mob.id + mob.look.shape);
  const K: MobKit = { r, s, boss: mob.boss, rand: rng(seed), m, shape: mob.look.shape, elem: mob.element, seed, id: mob.id };
  const sq = P.sq;
  r.setT({ ox: fw / 2 + P.lunge * 3 * s, oy: fh - 3, sx: s * (1 + sq), sy: s * (1 - sq), shear: P.lunge * 0.12 });
  const fn = SHAPES[mob.look.shape] ?? SHAPES.slime;
  fn(K, P);
  const glowEl = hexToRgb(ELEMENT_HEX[mob.element] ?? '#ffffff');
  let cv = r.resolve({ rim: mix(glowEl, [255, 255, 255], 0.6), rimStrength: 0.3 });
  if (mob.boss) cv = bossAura(cv, mob, r.K);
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

/** Bosses radiate a soft colored halo hugging their silhouette (glow color, else element). */
function bossAura(cv: HTMLCanvasElement, mob: MobDef, res: number): HTMLCanvasElement {
  const c = mix(mob.look.palette?.glow ? hexToRgb(mob.look.palette.glow) : hexToRgb(ELEMENT_HEX[mob.element] ?? DEFAULT_PAL[mob.look.shape]?.glow ?? '#ffd040'), [255, 255, 255], 0.2);
  const sil = makeCanvas(cv.width, cv.height);
  const sx = ctx2d(sil);
  sx.drawImage(cv, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = `rgb(${c.map((v) => Math.round(v)).join(',')})`;
  sx.fillRect(0, 0, sil.width, sil.height);
  const out = makeCanvas(cv.width, cv.height);
  const ox = ctx2d(out);
  ox.filter = `blur(${(2 * res).toFixed(1)}px)`;
  ox.drawImage(sil, 0, 0);
  ox.drawImage(sil, 0, 0);
  ox.filter = `blur(${(0.6 * res).toFixed(1)}px)`;
  ox.globalAlpha = 0.6;
  ox.drawImage(sil, 0, 0);
  ox.filter = 'none';
  ox.globalAlpha = 1;
  ox.drawImage(cv, 0, 0);
  return tagRes(out, res);
}

export type ShapeFn = (K: MobKit, P: MP) => void;

// ------------------------------------------------------------------ face kit
export function FLAT(level: number) { return { line: -1, level }; }

/** Smooth stroke through local points (round caps), flat-colored. */
export function stroke(K: MobKit, pts: number[], w: number, mat: number, level = 1) {
  for (let i = 0; i + 3 < pts.length; i += 2) K.r.capsule(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], w, w, mat, FLAT(level));
}

/** Points along an elliptical arc (degrees; 0 = +x, 90 = down). */
export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 6): number[] {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const q = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push(cx + Math.cos(q) * rx, cy + Math.sin(q) * ry);
  }
  return out;
}

export type Mood = 'calm' | 'angry' | 'hurt' | 'dead';
export function moodOf(K: MobKit, P: MP, fierce = false): Mood {
  if (P.dead) return 'dead';
  if (P.anim === 'hit') return 'hurt';
  return P.atk > 0.4 || K.boss || fierce ? 'angry' : 'calm';
}

export interface EyeOpt { style?: 'bead' | 'white'; lid?: number; look?: number; glow?: boolean; slit?: boolean; skin?: number }

/**
 * One glossy eye. 'bead' = big dark cute eye with an iris shimmer, 'white' =
 * sclera + colored iris + pupil. `lid` (signed slope) adds an angry upper lid
 * that slopes down toward the nose.
 */
export function eye(K: MobKit, x: number, y: number, rx: number, ry: number, o: EyeOpt = {}) {
  const { r, m } = K;
  const lid = o.lid ?? 0;
  const lidLine = (lx: number) => y - ry * 0.18 + (lx - x) * lid;
  const below = lid ? (lx: number, ly: number) => ly > lidLine(lx) + 0.15 : undefined;
  if (o.style === 'white') {
    r.ellipse(x, y, rx + 0.42, ry + 0.42, m.ink, FLAT(1));
    r.ellipse(x, y, rx, ry, m.eye, FLAT(3));
    const lk = (o.look ?? 1) * rx * 0.22;
    if (o.glow) r.ellipse(x + lk, y + ry * 0.08, rx * 0.66, ry * 0.8, m.glow, { line: -1, clip: m.eye });
    else r.ellipse(x + lk, y + ry * 0.08, rx * 0.66, ry * 0.8, m.iris, { line: -1, clip: m.eye, bias: 0.1 });
    if (o.slit) r.ellipse(x + lk, y + ry * 0.08, rx * 0.16, ry * 0.66, m.ink, FLAT(1));
    else r.ellipse(x + lk + rx * 0.05, y + ry * 0.1, rx * 0.34, ry * 0.44, m.ink, FLAT(1));
  } else {
    r.ellipse(x, y, rx, ry, o.glow ? m.glow : m.ink, { line: -1, bias: 0.05 });
    if (!o.glow) r.ellipse(x + rx * 0.05, y + ry * 0.58, rx * 0.62, ry * 0.32, m.bead, { line: -1, clip: m.ink, level: 2.6 });
  }
  if (lid) {
    // the face's own skin comes down over the eye, edged with a crisp ink lash line
    r.ellipse(x, y, rx + 0.62, ry + 0.62, o.skin ?? m.ink, { line: -1, keep: (lx, ly) => ly < lidLine(lx) });
    const ext = rx + 0.35;
    K.r.capsule(x - ext, lidLine(x - ext), x + ext, lidLine(x + ext), Math.max(0.26, ry * 0.17), Math.max(0.2, ry * 0.13), m.ink, FLAT(1));
  }
  // catch-lights
  const hx = x - rx * 0.28, hy = y - ry * (lid ? 0.02 : 0.38);
  r.ellipse(hx, hy, rx * 0.4, ry * 0.3, m.eye, { line: -1, level: 4, keep: below });
  r.ellipse(x + rx * 0.36, y + ry * 0.42, Math.max(0.22, rx * 0.17), Math.max(0.22, rx * 0.17), m.eye, { line: -1, level: 4, keep: below });
}

/**
 * A pair of eyes reacting to the mob's mood: calm, angry (slanted lids),
 * hurt (squeezed > <) and dead (x x). Eye `k=1` is the far one (narrower).
 */
export function eyePair(K: MobKit, P: MP, x: number, y: number, gap: number, rx: number, ry: number, o: EyeOpt & { fierce?: boolean; far?: number } = {}) {
  const mood = moodOf(K, P, o.fierce);
  const w = Math.max(0.28, Math.min(rx, ry) * 0.3);
  for (const k of [0, 1]) {
    const ex = x + k * gap, sx = k ? (o.far ?? 0.88) : 1;
    const erx = rx * sx;
    if (mood === 'hurt') {
      const d = k ? -1 : 1;
      stroke(K, [ex - erx * d, y - ry * 0.7, ex + erx * 0.7 * d, y, ex - erx * d, y + ry * 0.7], w, K.m.ink);
    } else if (mood === 'dead') {
      stroke(K, [ex - erx * 0.8, y - ry * 0.7, ex + erx * 0.8, y + ry * 0.7], w, K.m.ink);
      stroke(K, [ex - erx * 0.8, y + ry * 0.7, ex + erx * 0.8, y - ry * 0.7], w, K.m.ink);
    } else {
      const lid = mood === 'angry' ? (k ? -0.5 : 0.5) : (o.lid ?? 0) * (k ? -1 : 1);
      eye(K, ex, y, erx, ry, { ...o, lid });
    }
  }
}

/** Mouth: small smile, open shout (with tongue), or a wobbly hurt line. */
export function mouth(K: MobKit, P: MP, x: number, y: number, w: number, o: { open?: number; fangs?: boolean; fierce?: boolean } = {}) {
  const { r, m } = K;
  const mood = moodOf(K, P, o.fierce);
  const open = o.open ?? (P.atk > 0.4 ? 1 : 0);
  const lw = Math.max(0.26, w * 0.16);
  if (mood === 'hurt' || mood === 'dead') {
    stroke(K, [x - w * 0.5, y + w * 0.1, x - w * 0.17, y - w * 0.12, x + w * 0.17, y + w * 0.1, x + w * 0.5, y - w * 0.12], lw, m.ink);
    return;
  }
  if (open > 0.2) {
    const h = w * 0.55 * open + w * 0.2;
    r.ellipse(x, y + h * 0.35, w * 0.55, h, m.ink, FLAT(1));
    r.ellipse(x, y + h * 0.35, w * 0.55 - 0.3, h - 0.3, m.mouth, FLAT(2));
    r.ellipse(x + w * 0.05, y + h * 0.9, w * 0.36, h * 0.48, m.tongue, { line: -1, clip: m.mouth, level: 2.4 });
    if (o.fangs) for (const d of [-1, 1]) fang(K, x + d * w * 0.28, y - h * 0.55, w * 0.2, w * 0.26, true);
    return;
  }
  if (mood === 'angry') stroke(K, arc(x, y + w * 0.55, w * 0.5, w * 0.4, 205, 335, 5), lw, m.ink);
  else stroke(K, arc(x, y - w * 0.3, w * 0.5, w * 0.48, 25, 155, 6), lw, m.ink);
  if (o.fangs) fang(K, x + w * 0.22, y + (mood === 'angry' ? 0.1 : 0.15), w * 0.22, w * 0.3, true);
}

export function blush(K: MobKit, x: number, y: number, rx: number, ry: number) {
  K.r.ellipse(x, y, rx, ry, K.m.blush, { line: -1, level: 2.2, clipAny: true });
  K.r.ellipse(x - rx * 0.25, y - ry * 0.2, rx * 0.28, ry * 0.28, K.m.eye, { line: -1, level: 4, clip: K.m.blush });
}

/** A small tooth / fang / claw triangle. */
export function fang(K: MobKit, x: number, y: number, w: number, h: number, down: boolean, mat = K.m.tooth) {
  K.r.poly([x - w / 2, y, x + w / 2, y, x + w * 0.1, y + (down ? h : -h)], mat, { line: -1, level: 3, flat: true });
}

export function bossCrown(K: MobKit, x: number, y: number, w: number) {
  const { r, m } = K;
  const h = w * 0.2;
  // three tines with jewel tips, then the band in front
  for (let i = 0; i < 3; i++) {
    const px = x - w / 2 + 1.2 + i * ((w - 2.4) / 2);
    const tall = i === 1 ? 4.6 : 3.6;
    r.poly([px - 1.9, y + 0.6, px + 1.9, y + 0.6, px + 0.25, y - tall], m.gold, {});
    r.ellipse(px + 0.25, y - tall, 0.95, 0.95, m.gold, { line: -1, bias: 0.15 });
  }
  r.poly([x - w / 2, y - 0.3, x + w / 2, y - 0.3, x + w / 2 - 0.4, y + h + 1.2, x - w / 2 + 0.4, y + h + 1.2], m.gold, { cx: x, hw: w / 2 });
  stroke(K, [x - w / 2 + 0.4, y + 0.3, x + w / 2 - 0.4, y + 0.3], 0.28, m.gold, 4);
  r.ellipse(x, y + h * 0.5 + 0.4, 1.3, 1.1, m.glow, { line: 0 });
  for (const d of [-1, 1]) r.ellipse(x + d * w * 0.3, y + h * 0.5 + 0.4, 0.8, 0.7, m.glow, { line: 0 });
}

function dragonWing(K: MobKit, x: number, y: number, flap: number, back: boolean) {
  const { r, m } = K;
  const arm: [number, number] = [x - 8, y - 22 - flap];
  const tips: [number, number][] = [[x - 24, y - 23 - flap * 1.1], [x - 25.5, y - 12.5 - flap * 0.6], [x - 20, y - 4 - flap * 0.2]];
  const pts: number[] = [x, y, arm[0], arm[1]];
  let prev = arm;
  for (const t of tips) {
    // scalloped membrane edge between finger tips
    for (let i = 1; i < 4; i++) {
      const u = i / 4, bow = Math.sin(u * Math.PI) * 2.6;
      const mx = prev[0] + (t[0] - prev[0]) * u, my = prev[1] + (t[1] - prev[1]) * u;
      const dx = t[0] - prev[0], dy = t[1] - prev[1], l = Math.hypot(dx, dy) || 1;
      pts.push(mx - (dy / l) * bow, my + (dx / l) * bow);
    }
    pts.push(t[0], t[1]);
    prev = t;
  }
  pts.push(x - 10, y + 3);
  const wm = back ? m.dark : m.sec;
  r.poly(pts, wm, { bias: back ? -0.25 : -0.05 });
  // membrane depth: shadowed toward the body, lit along the scalloped edge
  r.ellipse(x - 5, y - 8 - flap * 0.5, 10, 12, wm, { clip: wm, line: -1, bias: back ? -0.4 : -0.24 });
  // arm bone + tapered finger bones
  const bone = back ? m.dark : m.prim;
  r.capsule(x, y, arm[0], arm[1], 1.7, 1.2, bone, {});
  for (const t of tips) r.capsule(arm[0], arm[1], t[0], t[1], 0.75, 0.3, bone, { line: -1, bias: back ? -0.1 : 0.05 });
  r.poly([arm[0] - 1.1, arm[1] + 0.3, arm[0] + 1.1, arm[1] + 0.3, arm[0] + 1.6, arm[1] - 3.2], m.acc, { line: -1 });
}

const SHAPES: Record<MobShape, ShapeFn> = {
  ...WILD_SHAPES,
  ...ARCANE_SHAPES,
  slime(K, P) {
    const { r, m, boss } = K;
    const hop = P.anim === 'walk' ? -Math.abs(Math.sin(P.t * Math.PI * 2)) * 4 : 0;
    const flat = P.dead ? P.dead * 6 : 0;
    const by = -9 + hop + flat * 0.8;
    // gumdrop body with a little curled tip
    r.capsule(-1.5, by - 6, -3.2, by - 11.2 + flat * 0.6, 3.2, 1.1, m.prim, { g: 1 });
    r.ellipse(0, by, 12 + flat, 9 - flat * 0.7, m.prim, { g: 1 });
    r.ellipse(-0.5, by + 3.4, 9 + flat, 4.6 - flat * 0.3, m.belly, { line: -1, bias: -0.08, keep: (lx, ly) => ly > by + 0.5 });
    // glossy highlights
    r.ellipse(-5.6, by - 4.4, 2.8, 1.7, m.eye, { line: -1, level: 4 });
    r.ellipse(-2.4, by - 6.3, 0.8, 0.7, m.eye, { line: -1, level: 4 });
    stroke(K, arc(0, by, 10.4 + flat, 7.6 - flat * 0.6, 20, 62, 5), 0.42, m.belly, 3.4);
    // drip
    r.capsule(-9.2, by + 3, -9.6, by + 7 - hop * 0.3, 1.4, 1.0, m.prim, { line: -1, g: 1 });
    r.ellipse(-9.9, by + 4.2, 0.4, 0.8, m.eye, { line: -1, level: 4 });
    // face
    const fy = by - 1.2;
    eyePair(K, P, 0.1, fy - 0.3, 6.8, 1.75, 2.35, { skin: m.prim });
    blush(K, -2.2, fy + 3.1, 1.5, 0.75); blush(K, 9.4, fy + 2.8, 1.3, 0.7);
    mouth(K, P, 3.8, fy + 3.6, 2.2);
    if (boss) bossCrown(K, -0.5, by - 12.5 + flat * 0.6, 12);
  },
  mushroom(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const step = walk ? Math.sin(P.t * Math.PI * 2) : 0;
    const by = P.bob * 0.5 + (P.dead ? P.dead * 2 : 0);
    // feet
    r.ellipse(-3 + step * 2, -1.7, 3.1, 2.1, m.sec, { bias: -0.12 });
    r.ellipse(4 - step * 2, -1.7, 3.1, 2.1, m.sec);
    // chubby stem body
    r.ellipse(0.6, -8.4 + by, 6.6, 7.4, m.sec, { g: 2 });
    // face on the stem
    const fy = -8.6 + by;
    eyePair(K, P, -0.4, fy, 4.7, 1.35, 1.85, { skin: m.sec });
    blush(K, -2.6, fy + 2.6, 1.25, 0.62); blush(K, 6.3, fy + 2.4, 1.1, 0.58);
    mouth(K, P, 2.1, fy + 3.2, 1.7);
    // cap
    const cy = -18 + by - P.atk * 1.5;
    r.ellipse(0, cy, 14, 8.5, m.prim, { g: 3, keep: (lx, ly) => ly < cy + 3.5 + (lx * lx) * 0.004 });
    r.ellipse(0, cy + 3, 12, 2.2, m.dark, { line: -1, bias: -0.2, keep: (lx, ly) => ly > cy + 2.5 });
    const R = rng(K.seed);
    for (let i = 0; i < 5; i++) {
      const sx = -9 + i * 4.5 + R() * 2, sy = cy - 4 + Math.abs(i - 2) * 1.6 + R();
      r.ellipse(sx, sy, 1.9 + R() * 0.8, 1.45, m.acc, { line: -1, level: 3 });
      r.ellipse(sx - 0.4, sy - 0.4, 0.7, 0.45, m.acc, { line: -1, level: 4 });
    }
    stroke(K, arc(0, cy, 12.2, 6.8, 200, 250, 5), 0.5, m.prim, 3.6);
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
      const mm = back ? m.dark : m.prim, o = { bias: back ? -0.15 : 0, g: r.newGroup() };
      r.capsule(x, by + 2, x + sw * 0.5, by + 8.5, 2.7, 1.6, mm, o);
      r.capsule(x + sw * 0.5, by + 8.5, x + sw, -1.8 - lift, 1.5, 1.2, mm, o);
      r.ellipse(x + sw + 0.9, -1.3 - lift, 2.1, 1.3, back ? m.dark : m.sec, { bias: back ? -0.2 : 0, g: o.g });
    };
    legs(-9, Math.PI, true); legs(7, 0, true);
    // bushy tail with a pale tip
    const tw = Math.sin(ph * (walk ? 1 : 0.5)) * 2;
    r.capsule(-12, by - 1, -18, by - 4.5 + tw, 3.1, 2.7, m.prim, { g: 4 });
    r.capsule(-18, by - 4.5 + tw, -23, by - 8 + tw * 1.2, 2.7, 1.0, m.prim, { g: 4 });
    r.capsule(-20.6, by - 6.4 + tw * 1.1, -23.2, by - 8.4 + tw * 1.2, 1.7, 0.7, m.sec, { line: -1 });
    // body
    r.ellipse(-2, by, 13, 6.5, m.prim, {});
    r.ellipse(-1, by + 3, 9, 3, m.sec, { line: -1, bias: -0.05, keep: (lx, ly) => ly > by + 1.5 });
    stroke(K, arc(-2, by, 11.5, 5.2, 215, 285, 6), 0.4, m.prim, 3.3);
    // mane / ruff
    r.ellipse(7, by - 2, 6, 6.5, m.prim, { bias: 0.05 });
    for (let i = 0; i < 4; i++) r.poly([3.4 + i * 1.6, by - 6.6 + i * 0.4, 6.2 + i * 1.6, by - 5.8, 3.2 + i * 1.4, by - 10 + i], m.prim, { line: -1 });
    for (let i = 0; i < 3; i++) r.poly([7 + i * 1.7, by + 1.2, 10 + i * 1.4, by + 0.6, 8.4 + i * 1.6, by + 4.4 - i * 0.5], m.sec, { line: -1, bias: 0.05 });
    legs(-7, 0, false); legs(9, Math.PI, false);
    // head
    const hx = 13 + P.atk * 3, hy = by - 6 - P.atk * 1;
    r.ellipse(hx, hy, 5.2, 4.6, m.prim, { g: 5 });
    r.poly([hx - 4.6, hy + 0.6, hx - 1.4, hy + 2.4, hx - 3.6, hy + 4.6, hx - 1, hy + 4], m.sec, { line: -1 });
    // snout + jaw
    const open = P.atk > 0.5 ? 2.8 : 0.6;
    r.poly([hx + 1.4, hy - 1.3, hx + 7, hy - 0.4, hx + 9.4, hy + 0.6, hx + 9.2, hy + 2.1, hx + 2, hy + 2.6], m.prim, { g: 5 });
    if (open > 1) r.poly([hx + 2, hy + 2.3, hx + 8.6, hy + 2.2, hx + 7.6, hy + 3 + open, hx + 1.6, hy + 3.6], m.mouth, { line: -1, level: 1.6, flat: true });
    r.poly([hx + 1.5, hy + 2.5, hx + 8.2, hy + 2.6 + open, hx + 7.2, hy + 4 + open, hx + 1.2, hy + 4], m.sec, { g: 6 });
    if (open > 1) { fang(K, hx + 7.6, hy + 2.1, 0.9, 1.3, true); fang(K, hx + 5, hy + 2.3, 0.8, 1.0, true); fang(K, hx + 7, hy + 2.8 + open, 0.8, 1.1, false); }
    r.ellipse(hx + 9.1, hy + 0.5, 1.25, 1.0, m.ink, { line: -1, bias: 0.1 });
    r.ellipse(hx + 8.8, hy + 0.1, 0.4, 0.3, m.eye, FLAT(4));
    // ears with pink inner
    r.poly([hx - 3.4, hy - 2.6, hx + 0.6, hy - 3.6, hx - 2.6, hy - 9.6], m.prim, {});
    r.poly([hx - 2.5, hy - 3.6, hx - 0.6, hy - 4, hx - 2.4, hy - 7.6], m.inner, { line: -1 });
    r.poly([hx - 0.6, hy - 3.6, hx + 2.8, hy - 3, hx + 1.2, hy - 8.6], m.prim, {});
    // eye (amber, fierce)
    const mood = moodOf(K, P, true);
    if (mood === 'hurt' || mood === 'dead') stroke(K, [hx + 0.8, hy - 1.6, hx + 2.6, hy - 0.8, hx + 0.8, hy], 0.32, m.ink);
    else eye(K, hx + 2.3, hy - 1.1, 1.6, 1.3, { style: 'white', lid: 0.42, glow: boss, skin: m.prim });
    if (boss) {
      // spiked collar + scar
      r.capsule(hx - 5.8, hy + 1.2, hx - 1.8, hy + 4.2, 1.3, 1.3, m.metal, {});
      for (let i = 0; i < 3; i++) r.poly([hx - 6 + i * 1.6, hy + 1.4 + i, hx - 4.8 + i * 1.6, hy + 1.6 + i, hx - 6.2 + i * 1.4, hy - 0.6 + i], m.metal, { line: -1 });
      stroke(K, [hx - 0.6, hy - 3.2, hx + 1.4, hy - 0.4], 0.24, m.mouth, 2);
    }
  },
  golem(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const ph = P.t * Math.PI * 2;
    const by = -2 + (P.dead ? P.dead * 10 : 0);
    const st = walk ? Math.sin(ph) * 3 : 0;
    // stubby legs on boulder feet
    r.capsule(-5.5 + st, -11 + by, -5.5 + st, -4, 3.6, 3.2, m.dark, { bias: -0.1 });
    r.ellipse(-5 + st, -2.6, 4.6, 2.5, m.dark, { bias: -0.1 });
    r.capsule(6 - st, -11 + by, 6 - st, -4, 3.6, 3.2, m.prim, {});
    r.ellipse(6.6 - st, -2.6, 4.6, 2.5, m.prim, {});
    const tb = -11 + by + P.bob;
    const arm = (x: number, back: boolean) => {
      const a = P.anim === 'attack' ? (back ? [-10, -40, 30, 20, 5] : [-20, -150, 38, 26, 10])[P.frame] : walk ? Math.sin(ph + (back ? 0 : Math.PI)) * 20 : 0;
      const rad = (a * Math.PI) / 180;
      const sx = x, sy = tb - 20;
      const ex = sx + Math.sin(rad) * 10, ey = sy + Math.cos(rad) * 10;
      const hx2 = ex + Math.sin(rad) * 8, hy2 = ey + Math.cos(rad) * 8;
      const mm = back ? m.dark : m.prim, o = { bias: back ? -0.15 : 0, g: r.newGroup() };
      r.ellipse(sx, sy, 5.4, 5, mm, o);
      r.capsule(sx, sy, ex, ey, 4.2, 3.8, mm, o);
      r.ellipse(hx2, hy2, 5.6, 5.2, mm, o);
      if (!back) {
        stroke(K, [hx2 - 1.6, hy2 - 2, hx2 + 0.4, hy2 - 0.2, hx2 - 0.6, hy2 + 2], 0.45, m.glow, 2.5);
        stroke(K, [sx - 2, sy - 1.5, sx + 1.5, sy + 1.2], 0.4, m.glow, 2.5);
      }
    };
    arm(-10, true);
    // torso: chunky boulder, chiselled into lit and shaded facets
    const torso = [-15, tb - 6, -12.5, tb - 21, -6, tb - 27, 3, tb - 28, 12, tb - 23, 15, tb - 8, 10, tb, -11, tb];
    r.poly(torso, m.prim, { g: 7 });
    r.poly([-12.5, tb - 21, -6, tb - 27, 3, tb - 28, 0, tb - 20, -8, tb - 16], m.prim, { clip: m.prim, line: -1, bias: 0.16 });
    r.poly([15, tb - 8, 10, tb, 0, tb, 4, tb - 9, 12, tb - 14], m.prim, { clip: m.prim, line: -1, bias: -0.16 });
    r.ellipse(-12, tb - 4, 4, 3, m.prim, { clip: m.prim, line: -1, bias: -0.22 });
    // glowing cracks
    stroke(K, [-6, tb - 21, -3.4, tb - 16.5, -5.2, tb - 12.5, -3, tb - 7.5], 0.5, m.glow, 2.5);
    stroke(K, [6.5, tb - 19, 8.8, tb - 14.5, 7.4, tb - 10.5], 0.45, m.glow, 2.5);
    stroke(K, [-3.4, tb - 16.5, -0.6, tb - 15.4], 0.32, m.glow, 2.5);
    // moss / gold plate on the shoulder
    r.ellipse(-6, tb - 25.6, 5.4, 2.6, m.leaf, { keep: (lx, ly) => ly < tb - 24.6 });
    for (let i = 0; i < 3; i++) r.ellipse(-9 + i * 3, tb - 27 + Math.abs(i - 1) * 0.6, 1.3, 1.1, m.leaf, { line: -1, bias: 0.15 });
    // head
    const hx = 6 + P.atk * 2, hy = tb - 30 + P.atk * 2;
    r.poly([hx - 6, hy - 3, hx - 4, hy - 5.6, hx + 4, hy - 6, hx + 7, hy - 2.6, hx + 7, hy + 3, hx - 5, hy + 4], m.prim, { bias: 0.05 });
    r.poly([hx - 4, hy - 5.6, hx + 4, hy - 6, hx + 5, hy - 2, hx - 3, hy - 1.6], m.prim, { clip: m.prim, line: -1, bias: 0.15 });
    r.capsule(hx - 0.6, hy, hx + 5.4, hy - 0.4, 1.25, 1.1, m.ink, FLAT(1));
    r.capsule(hx + 0.1, hy, hx + 4.9, hy - 0.4, 0.85, 0.75, m.glow, { line: -1 });
    r.capsule(hx + 1.2, hy - 0.1, hx + 3.6, hy - 0.3, 0.35, 0.3, m.core, { line: -1 });
    arm(9.5, false);
    if (boss) {
      for (const [x0, y0, x1, y1, x2, y2] of [[-15, tb - 6, -20, tb - 13, -13.6, tb - 14], [-12, tb - 16, -17, tb - 22, -11, tb - 22], [12, tb - 23, 16, tb - 32, 15, tb - 21]]) {
        r.poly([x0, y0, x1, y1, x2, y2], m.acc, {});
        r.poly([x0, y0, x1, y1, (x0 + x2) / 2, (y0 + y2) / 2], m.acc, { line: -1, clip: m.acc, bias: 0.2 });
      }
      bossCrown(K, hx, hy - 8, 10);
    }
  },
  bat(K, P) {
    const { r, m, boss } = K;
    const flap = P.anim === 'dead' ? 0.3 : Math.sin(P.t * Math.PI * 2 * (P.anim === 'walk' ? 2 : 1));
    const by = -18 + P.bob * 2 + (P.dead ? P.dead * 14 : 0) + P.atk * 4;
    const wing = (dir: number, back: boolean) => {
      const tipY = by - 4 - flap * 9;
      const pts = [dir * 2, by - 2, dir * 6, by - 6 - flap * 4, dir * 16, tipY, dir * 19.5, by + 2 - flap * 3];
      // scalloped trailing edge
      const fingers: [number, number][] = [[dir * 19.5, by + 2 - flap * 3], [dir * 13.5, by + 1.5 - flap * 1.5], [dir * 8, by + 3 - flap], [dir * 3, by + 4]];
      for (let i = 0; i + 1 < fingers.length; i++) {
        const [ax, ay] = fingers[i], [bx, bb] = fingers[i + 1];
        pts.push((ax + bx) / 2, (ay + bb) / 2 + 2.4, bx, bb);
      }
      r.poly(pts, back ? m.dark : m.sec, { bias: back ? -0.2 : 0 });
      const bone = back ? m.dark : m.prim;
      r.capsule(dir * 2, by - 2, dir * 6, by - 6 - flap * 4, 0.9, 0.7, bone, { line: -1 });
      r.capsule(dir * 6, by - 6 - flap * 4, dir * 16, tipY, 0.7, 0.3, bone, { line: -1 });
      for (const [fx, fy] of fingers.slice(0, 3)) r.capsule(dir * 6, by - 6 - flap * 4, fx, fy, 0.45, 0.2, bone, { line: -1 });
      r.poly([dir * 5.2, by - 6.4 - flap * 4, dir * 6.8, by - 6.2 - flap * 4, dir * 6.6, by - 8.4 - flap * 4], m.tooth, { line: -1, level: 2 });
    };
    wing(-1, true);
    wing(1, false);
    // ears with pink inner
    r.poly([-5, by - 3, -0.8, by - 5, -4.6, by - 12], m.prim, {});
    r.poly([-3.8, by - 4.4, -1.8, by - 5.2, -4, by - 9.6], m.inner, { line: -1 });
    r.poly([0.8, by - 5, 5, by - 3, 4.6, by - 12], m.prim, {});
    r.poly([1.8, by - 5.2, 3.8, by - 4.4, 4, by - 9.6], m.inner, { line: -1 });
    r.ellipse(0, by, 6.8, 6.2, m.prim, { g: 8 });
    r.ellipse(0.8, by + 2.4, 4, 3, m.belly, { line: -1, keep: (lx, ly) => ly > by });
    r.ellipse(-0.6, by - 4.6, 1.8, 0.9, m.prim, { line: -1, level: 3.2 });
    eyePair(K, P, -2.4, by - 1.0, 5.2, 1.5, 1.9, { fierce: true, far: 1, skin: m.prim });
    mouth(K, P, 0.4, by + 2.4, 1.9, { fangs: true });
    if (boss) bossCrown(K, 0, by - 10.5, 8);
  },
  spirit(K, P) {
    const { r, m, boss } = K;
    const by = -20 + Math.sin(P.t * Math.PI * 2) * 2 + (P.dead ? -P.dead * 8 : 0);
    const sw = Math.sin(P.t * Math.PI * 2 + 1) * 3;
    // flowing tail
    r.poly([-8, by, 8, by, 4.5 - sw * 0.5, by + 9, 0 - sw * 0.8, by + 14, -5 - sw * 1.4, by + 18.5, -3.2 - sw * 0.6, by + 11, -6.5, by + 6], m.ghost, { g: 9 });
    r.ellipse(0, by - 2, 9, 9.5, m.ghost, { g: 9 });
    r.ellipse(-4, by - 7.4, 2.2, 1.3, m.eye, { line: -1, level: 4 });
    // arm wisps
    const a = P.atk;
    r.capsule(-7, by + 1, -12 - a * 2, by + 5 - a * 6, 2.1, 0.7, m.ghost, { g: 9 });
    r.capsule(7, by + 1, 13 + a * 5, by + 3 - a * 4, 2.1, 0.7, m.ghost, { g: 9 });
    if (a > 0.4) r.ellipse(14 + a * 5, by + 2.6 - a * 4, 1.6, 1.6, m.glow, { line: -1 });
    // face
    eyePair(K, P, -1.6, by - 4.6, 5, 1.45, 2.0, { far: 0.92, skin: m.ghost });
    blush(K, -3.8, by - 1.8, 1.2, 0.6); blush(K, 6, by - 2, 1.1, 0.55);
    mouth(K, P, 0.9, by - 0.9, 1.5);
    if (boss) {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + P.t * 2;
        const ox = Math.cos(ang) * 13, oy = by - 2 + Math.sin(ang) * 5;
        r.ellipse(ox, oy, 1.6, 1.6, m.glow, { line: -1 });
        r.ellipse(ox, oy, 0.8, 0.8, m.core, { line: -1 });
      }
    }
  },
  knight(K, P) {
    const { r, m, boss } = K;
    const walk = P.anim === 'walk';
    const ph = P.t * Math.PI * 2;
    const by = (P.dead ? P.dead * 12 : 0) + P.bob * 0.5;
    const st = walk ? Math.sin(ph) * 4 : 0;
    // cape
    r.poly([-6, -36 + by, 4, -36 + by, 2, -10 + by, -4, -8 + by, -10 - (walk ? 3 : 1), -6 + by, -12, -14 + by], m.sec, { bias: -0.1 });
    stroke(K, [-5, -32 + by, -8, -12 + by], 0.3, m.sec, 1);
    // legs
    r.capsule(-2, -16 + by, -3 - st, -2.6, 2.6, 2.1, m.dark, { bias: -0.1 });
    r.capsule(2, -16 + by, 3 + st, -2.6, 2.6, 2.1, m.metal, {});
    r.ellipse(-3 - st, -8.4 + by * 0.5, 2.2, 1.7, m.dark, { line: 0 });
    r.ellipse(3 + st, -8.4 + by * 0.5, 2.2, 1.7, m.metal, { line: 0, bias: 0.1 });
    r.ellipse(-2 - st, -1.6, 3.4, 1.8, m.dark, {}); r.ellipse(4 + st, -1.6, 3.4, 1.8, m.metal, {});
    // torso
    r.poly([-7, -34 + by, 7, -34 + by, 6, -20 + by, 5, -15 + by, -5, -15 + by, -6, -20 + by], m.metal, {});
    stroke(K, [1, -32 + by, 1, -21 + by], 0.35, m.metal, 4);
    r.poly([-4, -31 + by, 5, -31 + by, 4, -26 + by, -3, -26 + by], m.metal, { clip: m.metal, line: -1, bias: 0.14 });
    r.rect(-6, -19 + by, 12, 2.2, m.acc, { line: 0 });
    r.ellipse(1, -17.9 + by, 1.3, 1.1, m.gold, { line: 0 });
    // shield arm (back)
    r.poly([-12, -31 + by, -4, -31 + by, -4, -20 + by, -8, -15 + by, -12, -20 + by], m.acc, { bias: -0.05 });
    r.poly([-10, -29 + by, -6, -29 + by, -6, -21 + by, -8, -18 + by, -10, -21 + by], m.metal, { line: -1 });
    r.ellipse(-8, -24.5 + by, 1.1, 1.1, m.gold, { line: -1 });
    // helmet
    const hy = -40 + by;
    r.ellipse(1, hy, 6.5, 6.8, m.metal, {});
    r.rect(-5.5, hy - 1.1, 13, 2.4, m.ink, { clip: m.metal, line: -1 });
    stroke(K, [1, hy - 6.2, 1, hy - 1.6], 0.3, m.metal, 4);
    const glare = moodOf(K, P) !== 'calm';
    r.ellipse(3.6, hy + 0.1, glare ? 1.1 : 0.85, 0.55, m.glow, { line: -1 });
    r.ellipse(6, hy + 0.1, glare ? 1.0 : 0.75, 0.5, m.glow, { line: -1 });
    // plume
    const pw = walk ? Math.sin(ph) : 0;
    r.capsule(0, hy - 6, -7, hy - 9 + pw, 2.1, 1.0, m.acc, {});
    r.capsule(-0.5, hy - 6.2, -5.6, hy - 11.2 + pw * 0.6, 1.5, 0.6, m.acc, { line: -1, bias: 0.12 });
    r.capsule(0.5, hy - 6.4, -2.6, hy - 11.6 + pw * 0.4, 1.2, 0.5, m.acc, { line: -1, bias: 0.2 });
    // sword arm
    const a = P.anim === 'attack' ? [-40, -150, 80, 120, 60][P.frame] : walk ? 20 + Math.sin(ph) * 15 : 30;
    const rad = (a * Math.PI) / 180;
    const sx = 4, sy = -31 + by;
    r.ellipse(sx + 0.5, sy, 3.3, 2.8, m.metal, { bias: 0.08 });
    const hx = sx + Math.sin(rad) * 9, hy2 = sy + Math.cos(rad) * 9;
    r.capsule(sx, sy, hx, hy2, 2.4, 2.1, m.metal, {});
    const bl = a + 70, br = (bl * Math.PI) / 180;
    const ux = Math.sin(br), uy = -Math.cos(br), nx = -uy, ny = ux;
    const L = 18, bw = 1.3;
    r.poly([hx + nx * bw, hy2 + ny * bw, hx + ux * (L - 2.6) + nx * bw * 0.9, hy2 + uy * (L - 2.6) + ny * bw * 0.9, hx + ux * L, hy2 + uy * L,
      hx + ux * (L - 2.6) - nx * bw * 0.9, hy2 + uy * (L - 2.6) - ny * bw * 0.9, hx - nx * bw, hy2 - ny * bw], m.metal, { level: 3 });
    r.poly([hx + nx * 0.1, hy2 + ny * 0.1, hx + ux * (L - 1) , hy2 + uy * (L - 1), hx + ux * (L - 2.6) + nx * bw * 0.85, hy2 + uy * (L - 2.6) + ny * bw * 0.85, hx + nx * bw * 0.9, hy2 + ny * bw * 0.9], m.metal, { line: -1, clip: m.metal, level: 3.8 });
    r.capsule(hx - nx * 2.6, hy2 - ny * 2.6, hx + nx * 2.6, hy2 + ny * 2.6, 0.8, 0.8, m.gold, {});
    r.capsule(hx - ux * 2.4, hy2 - uy * 2.4, hx, hy2, 0.7, 0.7, m.wood, {});
    r.ellipse(hx - ux * 2.8, hy2 - uy * 2.8, 0.9, 0.9, m.gold, {});
    if (P.anim === 'attack' && P.frame === 2) {
      const pts: number[] = [];
      for (let i = 0; i <= 12; i++) { const q = (-80 + i * 19) * Math.PI / 180; pts.push(sx + Math.sin(q) * 17.5, sy - Math.cos(q) * 17.5); }
      for (let i = 12; i >= 0; i--) { const q = (-80 + i * 19) * Math.PI / 180; const th = 0.6 + Math.sin((i / 12) * Math.PI) * 4.6 + (i / 12) * 1.2; pts.push(sx + Math.sin(q) * (17.5 - th), sy - Math.cos(q) * (17.5 - th)); }
      r.poly(pts, m.fire, { flat: true, line: -1 });
    }
    if (boss) bossCrown(K, 1, hy - 8.6, 10);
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
    r.capsule(-12, by + 2, -26, by + 6 + Math.sin(ph) * 2, 4.2, 2.6, m.prim, { g: 10 });
    r.capsule(-26, by + 6 + Math.sin(ph) * 2, -36, by + 2 + Math.sin(ph + 1) * 3, 2.6, 0.8, m.prim, { g: 10 });
    const tx = -36, ty = by + 2 + Math.sin(ph + 1) * 3;
    r.poly([tx + 1.5, ty + 0.8, tx - 4.5, ty - 4, tx - 0.6, ty - 0.8, tx - 4, ty + 2.8], m.acc, {});
    for (let i = 0; i < 4; i++) {
      const u = 0.2 + i * 0.2, x = -12 - 24 * u, y = by + 2 + (u < 0.58 ? 4 * u / 0.58 : 4) + Math.sin(ph) * 2 * Math.min(1, u * 1.7);
      r.poly([x - 1.4, y - 3.4 + u * 1.6, x + 1.4, y - 3.6 + u * 1.6, x - 0.6, y - 6 + u * 2.6], m.acc, { line: -1 });
    }
    // legs back
    const legs = (x: number, phase: number, back: boolean) => {
      const sw = walk ? Math.sin(ph + phase) * 4 : 0;
      const mm = back ? m.dark : m.prim, g = r.newGroup();
      r.capsule(x, by + 2, x + sw * 0.4, by + 9, 4.6, 3.2, mm, { bias: back ? -0.15 : 0, g });
      r.capsule(x + sw * 0.4, by + 9, x + sw, -2.2, 3.1, 2.6, mm, { bias: back ? -0.15 : 0, g });
      r.ellipse(x + sw + 2, -1.7, 3.9, 1.9, mm, { g });
      for (let i = 0; i < 3; i++) fang(K, x + sw + 3.4 + i * 1.3, -2.3 + i * 0.2, 0.9, 1.4, true, m.tooth);
    };
    legs(-8, Math.PI, true); legs(8, 0, true);
    // body
    r.ellipse(0, by, 16, 10, m.prim, { g: 11 });
    r.ellipse(3, by + 4, 11, 5, m.sec, { line: -1, keep: (lx, ly) => ly > by + 1.5 });
    for (let i = 0; i < 5; i++) stroke(K, arc(-3.5 + i * 3.4, by + 4.6 + Math.abs(i - 2) * 0.3, 1.5, 1.1, 30, 150, 4), 0.22, m.sec, 1);
    stroke(K, arc(0, by, 13.8, 7.8, 205, 280, 7), 0.5, m.prim, 3.4);
    // back spikes
    for (let i = 0; i < 5; i++) r.poly([-14 + i * 5, by - 8 + Math.abs(i - 2) * 0.6, -10 + i * 5, by - 9, -12.5 + i * 5, by - 14 + Math.abs(i - 2)], m.acc, { line: -1 });
    legs(-6, 0, false); legs(10, Math.PI, false);
    // neck + head
    const hx = 22 + P.atk * 4, hy = by - 16 + P.atk * 3;
    r.capsule(10, by - 4, hx - 3, hy + 2, 5.5, 4, m.prim, { g: 12 });
    for (let i = 0; i < 3; i++) stroke(K, arc(12 + i * 2.6, by - 1 - i * 3.6, 2.4, 1.2, 20, 120, 3), 0.22, m.sec, 2.2);
    r.ellipse(hx, hy, 7, 5.5, m.prim, { g: 12 });
    const open = P.atk > 0.5 ? 3 : 0.5;
    if (open > 1) r.poly([hx + 2, hy + 1.6, hx + 12.4, hy + 1.8, hx + 10.6, hy + 3.4 + open, hx + 1, hy + 4.4], m.mouth, { line: -1, flat: true, level: 1.6 });
    r.poly([hx + 2, hy - 2.2, hx + 10, hy - 1.2, hx + 13.4, hy + 0.4, hx + 13, hy + 2.2, hx + 2, hy + 2.5], m.prim, { g: 12 });
    r.poly([hx + 1, hy + 2.5, hx + 12, hy + 2.6 + open, hx + 10, hy + 5 + open, hx, hy + 5], m.sec, { g: 13 });
    if (open > 1) for (let i = 0; i < 3; i++) { fang(K, hx + 5.6 + i * 2.2, hy + 2.1, 1.1, 1.5, true); fang(K, hx + 6.4 + i * 1.9, hy + 2.6 + open, 1.0, 1.3, false); }
    r.ellipse(hx + 11.4, hy - 0.2, 0.7, 0.45, m.ink, FLAT(1));
    // horns
    r.capsule(hx - 3, hy - 4, hx - 10, hy - 10, 1.7, 0.45, m.acc, {});
    r.capsule(hx, hy - 4.5, hx - 5, hy - 12, 1.7, 0.45, m.acc, {});
    // eye + brow ridge
    const mood = moodOf(K, P, true);
    if (mood === 'hurt' || mood === 'dead') stroke(K, [hx + 2.4, hy - 2.6, hx + 4.6, hy - 1.6, hx + 2.4, hy - 0.6], 0.34, m.ink);
    else eye(K, hx + 3.6, hy - 1.6, 1.7, 1.25, { style: 'white', lid: 0.36, slit: true, glow: true, skin: m.prim });
    r.capsule(hx + 1, hy - 3.6, hx + 6, hy - 2.7, 0.7, 0.45, m.prim, { line: -1, bias: 0.12 });
    // fire breath on attack
    if (P.atk > 0.5) {
      // muzzle flare (the breath itself is a skill effect)
      for (let i = 0; i < 3; i++) r.ellipse(hx + 13.4 + i * 1.6, hy + 2.6 + i * 0.4, 1.6 + i * 0.7, 1.3 + i * 0.55, m.fire, { line: -1 });
      r.ellipse(hx + 14.2, hy + 2.8, 1.1, 0.9, m.core, { line: -1 });
    }
    // front wing
    dragonWing(K, 2, by - 8, flap, false);
    if (boss) bossCrown(K, hx - 2, hy - 9, 9);
  },
  plant(K, P) {
    const { r, m, boss } = K;
    const sw = Math.sin(P.t * Math.PI * 2) * 1.5;
    const by = (P.dead ? P.dead * 10 : 0);
    // leaves at base (with midribs)
    r.poly([-2, -2, -8, -6.4 + sw * 0.3, -14, -8 + sw * 0.5, -16, -3, -10, -0.6], m.leaf, { bias: -0.1 });
    stroke(K, [-3, -2, -9, -4.4 + sw * 0.25, -14.4, -5 + sw * 0.4], 0.22, m.leaf, 1);
    r.poly([2, -2, 8, -7 + sw * -0.3, 14, -9 - sw * 0.5, 16, -4, 10, -0.6], m.leaf, {});
    stroke(K, [3, -2, 9, -4.8 - sw * 0.25, 14.4, -5.8 - sw * 0.4], 0.22, m.leaf, 3.4);
    r.ellipse(0, -2, 6, 2.5, m.dark, {});
    // stem curve to head
    const hx = 6 + sw + P.atk * 5, hy = -26 + by - P.atk * 2.5;
    r.capsule(0, -3, -3 + sw * 0.5, -14 + by * 0.5, 2.6, 2.2, m.leaf, {});
    r.capsule(-3 + sw * 0.5, -14 + by * 0.5, hx - 4, hy + 4, 2.2, 2.2, m.leaf, {});
    r.poly([-3, -12, -7, -16 + sw, -11, -17.4 + sw, -7.4, -13.6, -5.4, -12.4], m.leaf, {});
    // head: bulb with jaw
    const open = P.atk > 0.4 ? 5 : P.anim === 'idle' ? 1.5 + sw * 0.5 : 2;
    const up = hy - open * 0.4, lo = hy + open * 0.5;
    r.ellipse(hx, hy + open * 0.5, 7.5, 5, m.sec, { g: 14, keep: (lx, ly) => ly > lo - 0.5, bias: -0.1 });
    r.ellipse(hx + 1, hy + 0.2, 6, open * 0.6 + 0.5, m.mouth, { line: -1, level: 1.5 });
    r.ellipse(hx, up, 8, 6, m.sec, { g: 15, keep: (lx, ly) => ly < hy + 0.5 });
    for (let i = 0; i < 4; i++) {
      fang(K, hx - 3.4 + i * 2.3, up + 0.3, 1.1, 1.2 + open * 0.12, true);
      fang(K, hx - 2.4 + i * 2.2, lo - 0.3, 1.0, 1.0 + open * 0.1, false);
    }
    for (let i = 0; i < 3; i++) r.ellipse(hx - 5 + i * 2.6, hy - 4.2 - Math.abs(i - 1) * 0.8, 1.05, 1.0, m.acc, { line: -1, level: 3 });
    // eyes on the bulb
    eyePair(K, P, hx + 1.8, up - 2.4, 3.4, 1.05, 1.35, { fierce: true, far: 0.9, skin: m.sec });
    if (boss) { bossCrown(K, hx, hy - 10, 10); r.capsule(-8, -4, -18, -18 + sw * 2, 1.6, 0.5, m.leaf, {}); r.capsule(8, -4, 18, -16 - sw * 2, 1.6, 0.5, m.leaf, {}); }
  },
  imp(K, P) {
    const { r, m, boss } = K;
    const by = -18 + Math.sin(P.t * Math.PI * 2) * 2 + (P.dead ? P.dead * 12 : 0);
    const flap = Math.sin(P.t * Math.PI * 4) * 4;
    // wings (both behind the body)
    r.poly([-1, by - 4, -6, by - 15 - flap, -13, by - 13 - flap, -10.4, by - 9.6, -12.6, by - 5.6, -7.4, by - 4.6, -5, by], m.sec, { bias: -0.05 });
    r.capsule(-1, by - 4, -6, by - 15 - flap, 0.6, 0.3, m.dark, { line: -1 });
    r.capsule(-6, by - 15 - flap, -10.4, by - 9.6, 0.4, 0.2, m.dark, { line: -1 });
    r.poly([-3, by - 3, -12, by - 12 - flap, -17, by - 5 - flap * 0.5, -13, by - 3.6, -13, by + 1, -9, by - 0.6], m.dark, { bias: -0.2 });
    // tail with a heart-spade tip
    r.capsule(-3, by + 5, -10, by + 9, 1.2, 0.8, m.prim, {});
    r.capsule(-10, by + 9, -13, by + 4, 0.8, 0.6, m.prim, {});
    r.poly([-13, by + 5, -15.6, by + 2.4, -13.6, by - 0.4, -11, by + 2.4], m.prim, { line: -1, bias: 0.05 });
    // legs
    r.capsule(-2, by + 5, -3, by + 12, 1.5, 1.2, m.dark, {}); r.capsule(2, by + 5, 3, by + 12, 1.5, 1.2, m.prim, {});
    r.ellipse(-2.6, by + 12.6, 1.8, 1.0, m.dark, {}); r.ellipse(3.6, by + 12.6, 1.8, 1.0, m.prim, {});
    // body + head (one round chibi blob)
    r.ellipse(0, by + 2, 5, 5, m.prim, { g: 16 });
    r.ellipse(0.4, by + 3.2, 3, 2.6, m.belly, { line: -1, keep: (lx, ly) => ly > by + 1.6 });
    r.ellipse(1, by - 6, 7.5, 6.5, m.prim, { g: 16 });
    // curved horns
    r.capsule(-3.4, by - 10.4, -5.6, by - 14.4, 1.6, 1.0, m.acc, {});
    r.capsule(-5.6, by - 14.4, -4.2, by - 17.4, 1.0, 0.3, m.acc, {});
    r.capsule(3.2, by - 11.2, 4.6, by - 15.2, 1.6, 1.0, m.acc, {});
    r.capsule(4.6, by - 15.2, 6.8, by - 17.6, 1.0, 0.3, m.acc, {});
    r.poly([7.6, by - 7.8, 11.4, by - 9.6, 8.2, by - 5], m.prim, {});
    eyePair(K, P, 0.6, by - 6.2, 4.4, 1.35, 1.6, { style: 'white', fierce: true, far: 0.9, skin: m.prim });
    blush(K, -1.6, by - 3, 1.1, 0.55);
    // cheeky grin
    if (P.atk > 0.4) mouth(K, P, 3.6, by - 2.8, 2.6, { fangs: true });
    else if (P.anim === 'hit' || P.dead) mouth(K, P, 3.6, by - 2.4, 2.4);
    else {
      stroke(K, arc(3.7, by - 4.2, 2.6, 1.8, 30, 150, 6), 0.3, m.ink);
      fang(K, 2.8, by - 2.5, 0.9, 1.2, true); fang(K, 4.8, by - 2.5, 0.9, 1.2, true);
    }
    // trident
    const a = P.atk;
    const hx = 6 + a * 5, hy = by + 2 - a * 2;
    r.capsule(hx - 2, hy + 6, hx + 3 + a * 6, hy - 10 + a * 6, 0.8, 0.8, m.wood, {});
    const tx = hx + 3 + a * 6, ty = hy - 10 + a * 6;
    r.poly([tx - 3, ty, tx + 3, ty, tx + 2.8, ty - 4.6, tx + 1.2, ty - 1.4, tx, ty - 5.8, tx - 1.2, ty - 1.4, tx - 2.8, ty - 4.6], m.metal, {});
    r.capsule(4, by + 1, hx, hy, 1.4, 1.2, m.prim, {});
    r.ellipse(hx, hy, 1.5, 1.4, m.prim, {});
    if (boss) bossCrown(K, 0.8, by - 12.4, 7.6);
  },
};
