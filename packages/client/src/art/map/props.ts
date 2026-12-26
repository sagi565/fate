// ---------------------------------------------------------------------------
// Decorative props, painted with the shaded Raster. Each returns a canvas with
// its anchor at bottom-center plus optional light sources (lamps, crystals,
// braziers) that the map animates with additive glows.
// ---------------------------------------------------------------------------
import { Raster } from '../core/raster';
import { RGB, hexToRgb, mix, ramp, adjust } from '../core/color';
import { Rng } from '../core/rng';
import { Theme, PropKind } from './theme';
import { WILD_PROPS, WILD_PROP_SIZE, wildHouseFor } from './themes-wild';
import { ARCANE_PROPS, ARCANE_PROP_SIZE } from './themes-arcane';

export interface PropLight { x: number; y: number; r: number; color: string; flicker: number }
export interface PropArt { canvas: HTMLCanvasElement; w: number; h: number; lights: PropLight[] }

export interface PCtx { r: Raster; R: Rng; t: Theme; m: Record<string, number>; cx: number; by: number; lights: PropLight[]; /** vector passes (world units) under / over the resolved raster */ before: ((x: CanvasRenderingContext2D) => void)[]; after: ((x: CanvasRenderingContext2D) => void)[] }

const SIZE: Partial<Record<PropKind, [number, number]>> = {
  tree: [64, 80], pine: [40, 76], snowpine: [40, 76], palm: [48, 72], house: [104, 92], windmill: [56, 92],
  stall: [56, 48], statue: [32, 56], pillar: [24, 64], column: [24, 80], spire: [28, 60], banner: [20, 52],
  lamp: [16, 40], torch: [12, 30], brazier: [20, 30], well: [40, 44], cactus: [24, 36], icecrystal: [24, 32],
  crystal: [24, 34], snowman: [20, 28], sign: [20, 24], fence: [40, 20], log: [36, 14], mushroom: [24, 24],
  glowshroom: [16, 16], fern: [20, 16], bush: [32, 22], rock: [24, 16], flowers: [16, 10], tallgrass: [16, 12],
  crate: [16, 16], barrel: [14, 18], bones: [20, 10], pot: [14, 16], skull: [12, 10], vines: [20, 40],
  ...WILD_PROP_SIZE, ...ARCANE_PROP_SIZE,
};

export function propSize(k: PropKind): [number, number] { return SIZE[k] ?? [24, 24]; }

export function renderProp(kind: PropKind, t: Theme, R: Rng): PropArt {
  const [w, h] = propSize(kind);
  const r = new Raster(w, h + 2);
  const cap = hexToRgb(t.capColor);
  const leafBase = t.cap === 'grass' || t.cap === 'moss' ? mix(cap, [40, 110, 50], 0.35) : t.cap === 'snow' ? [60, 100, 90] as RGB : t.cap === 'sand' ? [110, 150, 60] as RGB : mix(cap, [60, 130, 70], 0.6);
  const M = (c: RGB | string, o: { spec?: boolean; emissive?: boolean; contrast?: number; dither?: boolean; alpha?: number; outline?: boolean } = {}) =>
    r.addMat({ ramp: ramp(c, o.contrast ?? 1), ...o });
  const accentCloth: RGB = R.pick([[200, 60, 60], [60, 100, 190], [220, 170, 60], [120, 70, 160], [60, 150, 110]] as RGB[]);
  const m: Record<string, number> = {
    wood: M('#8a5a36'), bark: M(mix([90, 60, 44], hexToRgb(t.soil), 0.3), { dither: true }), leaf: M(leafBase, { dither: true }),
    leaf2: M(adjust(leafBase, 0.08, 0, -8), { dither: true }), stone: M(t.stone, { dither: true }), metal: M('#8a92a8', { spec: true, contrast: 1.2 }),
    gold: M('#e8b848', { spec: true }), cloth: M(accentCloth), cloth2: M(mix(accentCloth, [255, 255, 255], 0.6)),
    flame: M('#ffb040', { emissive: true, outline: false }), glass: M('#ffe8a0', { emissive: true }),
    snow: M('#eef4ff', { contrast: 0.6 }), red: M('#d04848'), white: M('#f4efe4', { contrast: 0.7 }), dark: M('#2a2230'),
    crystal: M(t.cap === 'crystal' ? t.capLight : t.cap === 'snow' ? '#a8e8ff' : '#90f0d8', { spec: true, contrast: 1.2 }),
    crystalE: M(t.cap === 'crystal' ? t.capLight : '#a8fff0', { emissive: true, outline: false }),
    roof: M(R.pick(['#b04a3a', '#3a5a9a', '#6a4a8a', '#4a7a4a', '#a8743a'])), plaster: M(R.pick(['#f0e4cc', '#e8d8c0', '#d8c8b8', '#f4ecd8']), { contrast: 0.8 }),
    flower: M(R.pick(['#ff7090', '#ffd040', '#a080ff', '#ff9040', '#ffffff'])), cactus: M('#5a9a4a', { dither: true }), sand: M(t.capColor),
    bone: M('#ece2cc', { contrast: 0.8 }), pot: M('#c06a3a'), glowCap: M(t.cap === 'crystal' ? '#70f0e0' : '#80d0ff', { emissive: true }),
  };
  const P: PCtx = { r, R, t, m, cx: w / 2, by: h, lights: [], before: [], after: [] };
  (PROPS[kind] ?? PROPS.rock!)(P);
  const canvas = r.resolve({ rim: hexToRgb(t.light), rimStrength: 0.3 });
  if (P.before.length || P.after.length) {
    const x = canvas.getContext('2d')!;
    const pass = (fns: typeof P.after, op: GlobalCompositeOperation) => { for (const f of fns) { x.save(); x.scale(r.K, r.K); x.globalCompositeOperation = op; f(x); x.restore(); } };
    pass(P.after, 'source-over'); pass(P.before, 'destination-over');
  }
  return { canvas, w, h: h + 2, lights: P.lights };
}

/** Registers a light source at a local point of the prop. */
export function light(P: PCtx, x: number, y: number, r: number, color: string, flicker = 0.15): void { P.lights.push({ x: x - P.cx, y: y - P.by, r, color, flicker }); }

const PROPS: Partial<Record<PropKind, (P: PCtx) => void>> = {
  tree(P) {
    const { r, m, cx, by, R } = P;
    const h = 52 + R() * 22;
    r.capsule(cx, by, cx + 1, by - h * 0.55, 4.5, 3, m.bark, { raw: true });
    r.capsule(cx, by - h * 0.35, cx - 9, by - h * 0.6, 2, 1.2, m.bark, { raw: true });
    r.capsule(cx, by - h * 0.42, cx + 10, by - h * 0.66, 2, 1.2, m.bark, { raw: true });
    r.ellipse(cx - 2, by - 1, 7, 2, m.bark, { raw: true, line: -1 });
    const blobs: [number, number, number][] = [[-12, -0.62, 11], [12, -0.64, 11], [0, -0.78, 14], [-6, -0.9, 10], [7, -0.92, 10], [0, -0.6, 12]];
    for (const [dx, fy, rr] of blobs) r.ellipse(cx + dx, by + h * fy, rr + R() * 2, rr * 0.82, R() < 0.5 ? m.leaf : m.leaf2, { raw: true, line: 1 });
    for (let i = 0; i < 6; i++) r.px(cx - 14 + R() * 26, by - h * (0.6 + R() * 0.35), m.leaf, 4, { raw: true });
  },
  pine(P) { pineTree(P, false); },
  snowpine(P) { pineTree(P, true); },
  palm(P) {
    const { r, m, cx, by } = P;
    for (let i = 0; i < 9; i++) r.ellipse(cx + Math.sin(i * 0.35) * 3 + i * 0.6, by - i * 6, 3.4, 3.2, m.bark, { raw: true, line: 1 });
    const tx = cx + 6, ty = by - 56;
    for (const [dx, dy] of [[-18, 6], [-12, 12], [16, 7], [12, 13], [2, -6], [-6, -4]]) {
      r.capsule(tx, ty, tx + dx * 0.55, ty + dy * 0.4 - 4, 2.6, 2.2, m.leaf, { raw: true });
      r.capsule(tx + dx * 0.55, ty + dy * 0.4 - 4, tx + dx, ty + dy, 2.2, 0.6, m.leaf2, { raw: true });
    }
    r.ellipse(tx - 2, ty + 3, 2.2, 2.2, m.wood, { raw: true }); r.ellipse(tx + 2, ty + 3, 2.2, 2.2, m.wood, { raw: true });
  },
  bush(P) {
    const { r, m, cx, by, R } = P;
    for (const [dx, dy, rr] of [[-8, -6, 7], [8, -6, 7], [0, -10, 9], [0, -5, 9]]) r.ellipse(cx + dx, by + dy, rr, rr * 0.8, R() < 0.5 ? m.leaf : m.leaf2, { raw: true, line: 1 });
    if (R() < 0.5) for (let i = 0; i < 4; i++) r.px(cx - 8 + R() * 16, by - 4 - R() * 10, m.flower, 3, { raw: true });
  },
  flowers(P) {
    const { r, m, cx, by, R } = P;
    for (let i = 0; i < 4; i++) {
      const x = cx - 6 + i * 4 + R() * 2, h = 3 + R() * 4;
      r.line(x, by, x, by - h, m.leaf, 2, { raw: true });
      r.px(x, by - h - 1, m.flower, 3, { raw: true }); r.px(x - 1, by - h, m.flower, 2, { raw: true }); r.px(x + 1, by - h, m.flower, 2, { raw: true }); r.px(x, by - h, m.gold, 4, { raw: true });
    }
  },
  tallgrass(P) {
    const { r, m, cx, by, R } = P;
    for (let i = 0; i < 7; i++) { const x = cx - 6 + i * 2; const h = 4 + R() * 7; r.line(x, by, x + (R() - 0.5) * 3, by - h, i % 2 ? m.leaf : m.leaf2, 3, { raw: true }); }
  },
  rock(P) {
    const { r, m, cx, by, R, t } = P;
    r.ellipse(cx, by - 6, 10 + R() * 2, 7, m.stone, { raw: true });
    r.ellipse(cx + 6, by - 4, 5, 4, m.stone, { raw: true, bias: -0.05 });
    if (t.cap === 'grass' || t.cap === 'moss' || t.cap === 'snow') r.ellipse(cx - 2, by - 11, 6, 2, t.cap === 'snow' ? m.snow : m.leaf, { raw: true, keep: (x, y) => y < by - 10, line: -1 });
  },
  fence(P) {
    const { r, m, by } = P;
    for (let i = 0; i < 3; i++) { r.rect(4 + i * 14, by - 16, 4, 16, m.wood, { raw: true }); r.poly([4 + i * 14, by - 16, 8 + i * 14, by - 16, 6 + i * 14, by - 19], m.wood, { raw: true }); }
    r.rect(2, by - 13, 36, 3, m.wood, { raw: true, bias: 0.1 }); r.rect(2, by - 7, 36, 3, m.wood, { raw: true, bias: 0.1 });
  },
  sign(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 1.5, by - 18, 3, 18, m.wood, { raw: true });
    r.rect(cx - 9, by - 22, 18, 10, m.wood, { raw: true, bias: 0.1 });
    for (let i = 0; i < 3; i++) r.line(cx - 6, by - 20 + i * 3, cx + 3 - i * 2, by - 20 + i * 3, m.wood, 1, { raw: true });
  },
  mushroom(P) {
    const { r, m, cx, by } = P;
    r.capsule(cx, by, cx + 1, by - 10, 3, 2.4, m.white, { raw: true });
    r.ellipse(cx, by - 12, 10, 6, m.red, { raw: true, keep: (x, y) => y < by - 10 });
    for (const [dx, dy] of [[-5, -14], [2, -16], [5, -12]]) r.ellipse(cx + dx, by + dy, 1.5, 1.2, m.white, { raw: true, line: -1, level: 3 });
  },
  glowshroom(P) {
    const { r, m, cx, by } = P;
    for (const [dx, h] of [[-3, 8], [3, 12], [0, 5]]) {
      r.line(cx + dx, by, cx + dx, by - h, m.white, 2, { raw: true });
      r.ellipse(cx + dx, by - h - 1, 3, 2, m.glowCap, { raw: true, keep: (x, y) => y < by - h });
    }
    light(P, P.cx, P.by - 10, 14, P.t.cap === 'crystal' ? '#70f0e0' : '#80d0ff', 0.25);
  },
  log(P) {
    const { r, m, by } = P;
    r.capsule(5, by - 5, 30, by - 5, 5, 5, m.bark, { raw: true });
    r.ellipse(31, by - 5, 3.5, 5, m.wood, { raw: true, bias: 0.2 });
    r.px(31, by - 5, m.wood, 1, { raw: true });
    r.ellipse(14, by - 10, 5, 1.6, m.leaf, { raw: true, line: -1 });
  },
  fern(P) {
    const { r, m, cx, by } = P;
    for (const a of [-60, -30, 0, 30, 60]) {
      const rad = (a * Math.PI) / 180;
      r.capsule(cx, by, cx + Math.sin(rad) * 9, by - Math.cos(rad) * 10, 1.6, 0.4, a % 60 ? m.leaf : m.leaf2, { raw: true });
    }
  },
  lamp(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 1.5, by - 32, 3, 32, m.metal, { raw: true });
    r.rect(cx - 3, by - 3, 6, 3, m.metal, { raw: true });
    r.poly([cx - 5, by - 34, cx + 5, by - 34, cx + 4, by - 26, cx - 4, by - 26], m.glass, { raw: true });
    r.poly([cx - 6, by - 35, cx + 6, by - 35, cx, by - 39], m.metal, { raw: true });
    light(P, cx, by - 30, 30, '#ffd890', 0.08);
  },
  torch(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 1, by - 20, 2.5, 20, m.wood, { raw: true });
    r.ellipse(cx, by - 23, 3, 4.5, m.flame, { raw: true });
    light(P, cx, by - 23, 26, '#ff9a40', 0.3);
  },
  brazier(P) {
    const { r, m, cx, by } = P;
    r.poly([cx - 3, by, cx + 3, by, cx + 1.5, by - 12, cx - 1.5, by - 12], m.metal, { raw: true });
    r.ellipse(cx, by - 14, 8, 3.5, m.metal, { raw: true });
    for (const [dx, h] of [[-3, 8], [0, 13], [3, 9]]) r.ellipse(cx + dx, by - 16 - h * 0.4, 2.6, h * 0.5, m.flame, { raw: true });
    light(P, cx, by - 20, 36, '#ffa040', 0.3);
  },
  banner(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 1, by - 50, 2.5, 50, m.wood, { raw: true });
    r.ellipse(cx, by - 51, 2, 2, m.gold, { raw: true });
    r.rect(cx - 7, by - 46, 14, 2, m.wood, { raw: true });
    r.poly([cx - 6, by - 44, cx + 6, by - 44, cx + 6, by - 24, cx, by - 20, cx - 6, by - 24], m.cloth, { raw: true });
    r.ellipse(cx, by - 34, 3, 3, m.gold, { raw: true, line: -1 });
    r.px(cx, by - 34, m.cloth, 1, { raw: true });
  },
  house(P) {
    if (wildHouseFor(P)) return;
    const { r, m, cx, by, R } = P;
    const w = 70 + R() * 20, wh = 40, x0 = cx - w / 2;
    r.rect(x0, by - wh, w, wh, m.plaster, { raw: true });
    // timber frame
    for (const fx of [x0, x0 + w / 2 - 1.5, x0 + w - 3]) r.rect(fx, by - wh, 3, wh, m.wood, { raw: true, line: -1 });
    r.rect(x0, by - wh, w, 3, m.wood, { raw: true, line: -1 });
    // roof
    const rh = 30;
    r.poly([x0 - 6, by - wh + 1, x0 + w + 6, by - wh + 1, cx + 8, by - wh - rh, cx - 8, by - wh - rh], m.roof, { raw: true });
    // tile courses: a shaded seam under each row and a lit lip above it, clipped to the roof
    for (let y = by - wh - rh + 4.5; y < by - wh - 0.5; y += 4.5) {
      const k = (y - (by - wh - rh)) / (rh + 1), hw = 8 + (w / 2 + 6 - 8) * k;
      r.rect(cx - hw, y, hw * 2, 0.7, m.roof, { raw: true, level: 1, line: -1, clip: m.roof });
      r.rect(cx - hw, y - 1.1, hw * 2, 0.6, m.roof, { raw: true, level: 3, line: -1, clip: m.roof });
    }
    // stone footing + flower boxes
    r.rect(x0 - 1, by - 5, w + 2, 5, m.stone, { raw: true });
    // chimney
    r.rect(cx + w * 0.22, by - wh - rh - 4, 8, 18, m.stone, { raw: true, under: true });
    // door + windows (lit)
    r.rect(cx - 6, by - 20, 12, 20, m.wood, { raw: true });
    r.ellipse(cx, by - 20, 6, 4, m.wood, { raw: true });
    r.px(cx + 3, by - 10, m.gold, 4, { raw: true });
    for (const wx of [x0 + 8, x0 + w - 22]) {
      r.rect(wx, by - 30, 14, 12, m.glass, { raw: true });
      r.line(wx + 7, by - 30, wx + 7, by - 18, m.wood, 1, { raw: true }); r.line(wx, by - 24, wx + 14, by - 24, m.wood, 1, { raw: true });
      r.rect(wx - 2, by - 18, 18, 2.5, m.wood, { raw: true });
      for (let k = 0; k < 6; k++) r.px(wx - 1 + k * 3, by - 19.4 + (k % 2) * 0.6, k % 3 === 1 ? m.leaf : m.flower, 3, { raw: true, r: 1.1 });
      light(P, wx + 7, by - 24, 22, '#ffd080', 0.05);
    }
    // roof window
    r.rect(cx - 5, by - wh - 16, 10, 9, m.plaster, { raw: true });
    r.rect(cx - 3, by - wh - 14, 6, 6, m.glass, { raw: true });
  },
  crate(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 7, by - 14, 14, 14, m.wood, { raw: true });
    r.line(cx - 6, by - 13, cx + 5, by - 2, m.wood, 1, { raw: true }); r.line(cx - 6, by - 2, cx + 5, by - 13, m.wood, 1, { raw: true });
  },
  barrel(P) {
    const { r, m, cx, by } = P;
    r.ellipse(cx, by - 8, 6, 8.5, m.wood, { raw: true });
    r.rect(cx - 6, by - 13, 12, 1.5, m.metal, { raw: true, clipAny: true, line: -1 }); r.rect(cx - 6, by - 4, 12, 1.5, m.metal, { raw: true, clipAny: true, line: -1 });
  },
  stall(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 24, by - 32, 3, 32, m.wood, { raw: true }); r.rect(cx + 21, by - 32, 3, 32, m.wood, { raw: true });
    r.rect(cx - 22, by - 14, 44, 14, m.wood, { raw: true, bias: 0.1 });
    for (let i = 0; i < 6; i++) r.poly([cx - 26 + i * 9, by - 40, cx - 17 + i * 9, by - 40, cx - 17 + i * 9, by - 32, cx - 21.5 + i * 9, by - 29, cx - 26 + i * 9, by - 32], i % 2 ? m.cloth : m.cloth2, { raw: true });
    for (let i = 0; i < 5; i++) r.ellipse(cx - 16 + i * 8, by - 16, 3, 2.5, i % 2 ? m.red : m.gold, { raw: true });
  },
  well(P) {
    const { r, m, cx, by } = P;
    r.ellipse(cx, by - 8, 15, 8, m.stone, { raw: true });
    r.ellipse(cx, by - 14, 13, 3, m.dark, { raw: true, line: 0 });
    r.rect(cx - 13, by - 36, 3, 24, m.wood, { raw: true }); r.rect(cx + 10, by - 36, 3, 24, m.wood, { raw: true });
    r.poly([cx - 18, by - 34, cx + 18, by - 34, cx, by - 44], m.roof, { raw: true });
    r.line(cx, by - 32, cx, by - 20, m.wood, 1, { raw: true });
  },
  cactus(P) {
    const { r, m, cx, by, R } = P;
    const h = 22 + R() * 10;
    r.capsule(cx, by, cx, by - h, 4, 3.6, m.cactus, { raw: true });
    r.capsule(cx - 3, by - h * 0.45, cx - 9, by - h * 0.5, 2.2, 2.2, m.cactus, { raw: true }); r.capsule(cx - 9, by - h * 0.5, cx - 9, by - h * 0.8, 2.2, 2, m.cactus, { raw: true });
    r.capsule(cx + 3, by - h * 0.6, cx + 8, by - h * 0.62, 2, 2, m.cactus, { raw: true }); r.capsule(cx + 8, by - h * 0.62, cx + 8, by - h * 0.85, 2, 1.8, m.cactus, { raw: true });
    for (let i = 0; i < 6; i++) r.px(cx - 2 + R() * 4, by - 4 - R() * h, m.white, 3, { raw: true });
    if (R() < 0.5) r.ellipse(cx, by - h - 3, 2.4, 2, m.flower, { raw: true });
  },
  bones(P) {
    const { r, m, cx, by } = P;
    r.capsule(cx - 8, by - 3, cx + 6, by - 5, 1.4, 1.4, m.bone, { raw: true });
    r.ellipse(cx - 8, by - 3, 2, 2, m.bone, { raw: true }); r.ellipse(cx + 6, by - 5, 2, 2, m.bone, { raw: true });
    r.ellipse(cx + 2, by - 3, 4, 3, m.bone, { raw: true }); r.px(cx + 1, by - 4, m.dark, 1, { raw: true }); r.px(cx + 3, by - 4, m.dark, 1, { raw: true });
  },
  skull(P) {
    const { r, m, cx, by } = P;
    r.ellipse(cx, by - 5, 5, 4.5, m.bone, { raw: true });
    r.rect(cx - 3, by - 2, 6, 2, m.bone, { raw: true });
    r.px(cx - 2, by - 5, m.dark, 1, { raw: true }); r.px(cx + 1, by - 5, m.dark, 1, { raw: true }); r.px(cx - 1, by - 3, m.dark, 1, { raw: true });
  },
  pot(P) {
    const { r, m, cx, by } = P;
    r.ellipse(cx, by - 6, 6, 6, m.pot, { raw: true });
    r.rect(cx - 3, by - 14, 6, 4, m.pot, { raw: true });
    r.rect(cx - 6, by - 7, 12, 1.5, m.gold, { raw: true, clipAny: true, line: -1 });
  },
  icecrystal(P) { crystals(P, m => m.crystal, '#a8e8ff'); },
  crystal(P) { crystals(P, m => m.crystal, P.t.cap === 'crystal' ? P.t.capLight : '#90f0d8'); },
  snowman(P) {
    const { r, m, cx, by } = P;
    r.ellipse(cx, by - 7, 8, 7, m.snow, { raw: true });
    r.ellipse(cx, by - 18, 6, 5.5, m.snow, { raw: true });
    r.px(cx + 1, by - 19, m.dark, 1, { raw: true }); r.px(cx + 4, by - 19, m.dark, 1, { raw: true });
    r.line(cx + 4, by - 17, cx + 8, by - 16, m.pot, 3, { raw: true });
    r.rect(cx - 5, by - 13, 10, 2, m.red, { raw: true });
    r.rect(cx - 4, by - 27, 8, 5, m.dark, { raw: true }); r.rect(cx - 6, by - 23, 12, 1.5, m.dark, { raw: true });
  },
  spire(P) {
    const { r, m, cx, by, R } = P;
    r.poly([cx - 10, by, cx + 9, by, cx + 2, by - 56, cx - 2, by - 50], m.dark, { raw: true });
    for (let i = 0; i < 3; i++) r.line(cx - 4 + i * 3, by - 4 - R() * 6, cx - 2 + i * 2, by - 30 - R() * 10, P.t.lava ? m.flame : m.crystalE, 3, { raw: true });
    if (P.t.lava) light(P, cx, by - 20, 22, '#ff6a20', 0.2);
  },
  pillar(P) {
    const { r, m, cx, by, R } = P;
    const h = 36 + R() * 22;
    r.rect(cx - 9, by - 5, 18, 5, m.stone, { raw: true });
    r.rect(cx - 7, by - h, 14, h - 5, m.stone, { raw: true });
    for (let i = -4; i <= 4; i += 4) r.line(cx + i, by - h + 2, cx + i, by - 6, m.stone, 1, { raw: true });
    // broken top
    r.poly([cx - 7, by - h, cx - 2, by - h - 4, cx + 3, by - h + 1, cx + 7, by - h - 2, cx + 7, by - h + 2, cx - 7, by - h + 2], m.stone, { raw: true });
    if (R() < 0.6) for (let i = 0; i < 8; i++) r.px(cx - 7 + R() * 14, by - h + R() * h * 0.6, m.leaf, 3, { raw: true });
  },
  column(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 10, by - 6, 20, 6, m.white, { raw: true });
    r.rect(cx - 7, by - 72, 14, 66, m.white, { raw: true });
    for (let i = -4; i <= 4; i += 4) r.line(cx + i, by - 70, cx + i, by - 8, m.white, 1, { raw: true });
    r.rect(cx - 10, by - 78, 20, 6, m.white, { raw: true });
    r.rect(cx - 9, by - 74, 18, 2, m.gold, { raw: true, line: -1 });
    r.rect(cx - 9, by - 9, 18, 2, m.gold, { raw: true, line: -1 });
  },
  statue(P) {
    const { r, m, cx, by } = P;
    r.rect(cx - 12, by - 10, 24, 10, m.stone, { raw: true });
    r.rect(cx - 10, by - 12, 20, 3, m.stone, { raw: true, bias: 0.15 });
    r.capsule(cx - 2, by - 14, cx - 3, by - 28, 4, 4.6, m.stone, { raw: true });
    r.ellipse(cx - 2, by - 34, 4.5, 4.8, m.stone, { raw: true });
    r.capsule(cx + 1, by - 26, cx + 8, by - 38, 1.8, 1.6, m.stone, { raw: true });
    r.capsule(cx + 8, by - 38, cx + 9, by - 52, 1, 1, m.stone, { raw: true });
    r.ellipse(cx + 9, by - 53, 2.5, 2.5, m.gold, { raw: true });
  },
  vines(P) {
    const { r, m, cx, by, R } = P;
    for (let k = 0; k < 3; k++) {
      let x = cx - 6 + k * 6;
      for (let y = by; y > by - 30 - R() * 8; y -= 2) { x += (R() - 0.5) * 1.4; r.px(x, y, m.leaf, 2, { raw: true }); r.px(x, y - 1, m.leaf, 3, { raw: true }); if (R() < 0.2) r.ellipse(x + 1.5, y, 1.6, 1.2, m.leaf2, { raw: true, line: -1 }); }
    }
  },
  windmill(P) {
    const { r, m, cx, by } = P;
    r.poly([cx - 12, by, cx + 12, by, cx + 7, by - 56, cx - 7, by - 56], m.plaster, { raw: true });
    r.poly([cx - 10, by - 55, cx + 10, by - 55, cx, by - 68], m.roof, { raw: true });
    r.rect(cx - 4, by - 14, 8, 14, m.wood, { raw: true });
    for (let a = 0; a < 4; a++) {
      const ang = a * Math.PI / 2 + 0.4;
      const ex = cx + Math.cos(ang) * 26, ey = by - 54 + Math.sin(ang) * 26;
      r.line(cx, by - 54, ex, ey, m.wood, 2, { raw: true });
      const px = Math.cos(ang + 0.25) * 22, py = Math.sin(ang + 0.25) * 22;
      r.poly([cx + Math.cos(ang) * 8, by - 54 + Math.sin(ang) * 8, ex, ey, cx + px, by - 54 + py, cx + Math.cos(ang + 0.3) * 8, by - 54 + Math.sin(ang + 0.3) * 8], m.cloth2, { raw: true });
    }
    r.ellipse(cx, by - 54, 2.5, 2.5, m.wood, { raw: true });
  },
  ...WILD_PROPS,
  ...ARCANE_PROPS,
};

function pineTree(P: PCtx, snowy: boolean) {
  const { r, m, cx, by, R } = P;
  const h = 56 + R() * 16;
  r.rect(cx - 2, by - 10, 4, 10, m.bark, { raw: true });
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const ty = by - 8 - i * (h / (tiers + 0.6));
    const w = 17 - i * 3.4;
    r.poly([cx - w, ty, cx + w, ty, cx + 1, ty - h / 2.4], m.leaf, { raw: true });
    if (snowy) r.poly([cx - w * 0.55, ty - h / 2.4 * 0.42, cx + w * 0.6, ty - h / 2.4 * 0.42, cx + w * 0.1, ty - h / 2.4 * 0.42 + 2.5, cx + 1, ty - h / 2.4], m.snow, { raw: true, line: -1 });
  }
}

function crystals(P: PCtx, pick: (m: Record<string, number>) => number, color: string) {
  const { r, m, cx, by } = P;
  const mm = pick(m);
  const shards: [number, number, number, number][] = [[-6, 18, 3.5, -0.3], [0, 28, 4.5, 0.05], [6, 16, 3.5, 0.35], [-2, 10, 3, -0.6]];
  for (const [dx, h, w, lean] of shards) {
    const bx = cx + dx, tx = bx + lean * h;
    r.poly([bx - w, by, bx + w, by, tx + w * 0.4, by - h + 3, tx, by - h, tx - w * 0.5, by - h + 3], mm, { raw: true });
    r.line(bx - w * 0.3, by - 1, tx - w * 0.2, by - h + 3, m.crystalE, 4, { raw: true });
  }
  light(P, cx, by - 14, 26, color, 0.12);
}
