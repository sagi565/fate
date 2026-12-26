// Foreground props of the wild biomes, painted with the shaded Raster (anchor: bottom centre).
import type { PCtx } from '../props';
import { RGB, mix, adjust } from '../../core/color';
import { REEF } from './layers-deep';
import type { P2 } from './kit';

type Pt = (P: PCtx) => void;
const lamp = (P: PCtx, x: number, y: number, r: number, color: string, flicker = 0.12) => { P.lights.push({ x: x - P.cx, y: y - P.by, r, color, flicker }); };

/** Closed smooth outline through control points → polygon for the Raster. */
function curve(pts: P2[], seg = 6): number[] {
  const o: number[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
    for (let k = 0; k < seg; k++) {
      const t = k / seg, t2 = t * t, t3 = t2 * t;
      for (const q of [0, 1]) o.push(0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t3));
    }
  }
  return o;
}
/** Tapered chain of capsules along a curve. */
function limb(P: PCtx, pts: P2[], r0: number, r1: number, m: number) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) P.r.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r0 + (r1 - r0) * (i / n), r0 + (r1 - r0) * ((i + 1) / n), m, { g: 77 });
}

const LEAVES: [string, string, string][] = [['#a8321e', '#d2542a', '#f0883c'], ['#c05c1a', '#e6892a', '#ffc052'], ['#bc8420', '#e8b43a', '#ffe07a']];
const thatch = (P: PCtx) => P.r.m('#dca548', { dither: true, contrast: 0.9 });

function strands(P: PCtx, m: number, x0: number, x1: number, y0: number, y1: number, n: number, slope = 0) {
  for (let i = 0; i < n; i++) { const x = x0 + P.R() * (x1 - x0), y = y0 + P.R() * (y1 - y0), l = 2 + P.R() * 3.5; P.r.line(x, y, x + l, y + slope * l + (P.R() - 0.5), m, P.R() < 0.5 ? 1 : 4, { w: 0.35 }); }
}

function pumpkin(P: PCtx, x: number, y: number, s: number, m: number, stem: number) {
  const { r } = P;
  for (const [o, w] of [[-0.62, 0.5], [0.62, 0.5], [-0.32, 0.56], [0.32, 0.56], [0, 0.5]]) r.ellipse(x + o * s, y - s * 0.72, s * w, s * 0.74, m, { line: 1, lw: 0.35 });
  r.capsule(x, y - s * 1.36, x + s * 0.22, y - s * 1.76, s * 0.15, s * 0.1, stem);
}

const house: Pt = (P) => {
  // Harbour buildings: a limewashed cottage, a chandlery with an awning, or an upturned-boat net loft.
  const { r, m, cx, by, R } = P;
  const paint = R.pick(['#e8927a', '#f0d9a8', '#9cc4c4', '#e9b98c']), wall = r.m(paint, { contrast: 0.75 }), white = r.m('#fbf4e4', { contrast: 0.6 }), tile = r.m(R.pick(['#c4553e', '#3f7f96', '#b8683e'])), blue = r.m('#3d8296');
  const kind = R(); // thresholds sit between the town's three seeded variants (.05 .22 .31), so all three buildings appear
  const win = (x: number, y: number, w = 11, h = 12) => {
    r.rect(x - 1.4, y - 1.4, w + 2.8, h + 2.8, white); r.rect(x, y, w, h, m.glass, { line: -1 });
    r.line(x + w / 2 - 0.5, y, x + w / 2 - 0.5, y + h - 1, white, 3, { w: 0.9 }); r.line(x, y + h / 2 - 0.5, x + w - 1, y + h / 2 - 0.5, white, 3, { w: 0.9 });
    r.rect(x - 5.4, y - 0.8, 3.8, h + 1.6, blue); r.rect(x + w + 1.6, y - 0.8, 3.8, h + 1.6, blue);
    for (let k = 0; k < 4; k++) { r.line(x - 5, y + 1 + k * 3, x - 3, y + 1 + k * 3, blue, 1, { w: 0.4 }); r.line(x + w + 2, y + 1 + k * 3, x + w + 4, y + 1 + k * 3, blue, 1, { w: 0.4 }); }
    lamp(P, x + w / 2, y + h / 2, 17, '#ffd080', 0.05);
  };
  const roof = (x0: number, x1: number, y0: number, h: number, inset: number) => {
    r.poly([x0, y0, x1, y0, x1 - inset, y0 - h, x0 + inset, y0 - h], tile, { flat: true, bias: -0.1 });
    for (let k = 0, y = y0 - h + 4; y < y0; y += 4.2, k++) {
      const u = inset * (1 - (y - y0 + h) / h);
      for (let q = x0 + u + (k % 2) * 2.6; q < x1 - u; q += 5.2) r.ellipse(q, y - 0.4, 2.7, 2.5, tile, { clip: tile, keep: (_, ly) => ly > y - 0.8, line: 1, bias: -0.04 + (P.R() - 0.5) * 0.16 });
      r.rect(x0 + u, y - 1.2, x1 - x0 - u * 2, 0.5, tile, { clip: tile, level: 1, line: -1 });
    }
    r.rect(x0 + inset - 1, y0 - h - 1.6, x1 - x0 - inset * 2 + 2, 2.6, white);
    r.rect(x0 - 0.5, y0 - 0.6, x1 - x0 + 1, 2.2, white);
  };
  if (kind < 0.14) {
    const w = 74, x0 = cx - w / 2, wh = 42;
    r.rect(cx + 17, by - 86, 9, 24, m.stone); r.rect(cx + 15.6, by - 88, 11.8, 3, m.stone);
    r.poly([x0, by - wh, x0 + w, by - wh, x0 + w, by, x0, by], wall, { cx: x0 + 20, hw: 90 }); r.rect(x0 - 1, by - 6, w + 2, 6, m.stone);
    for (let k = 0; k < 8; k++) r.rect(x0 + k * 9.6 + 1, by - 5.4, 0.5, 5, m.stone, { level: 1, line: -1 });
    roof(x0 - 7, x0 + w + 7, by - wh + 1, 30, 15);
    // dormer with a round window
    r.poly([cx - 10, by - wh - 7, cx - 10, by - wh - 18, cx, by - wh - 27, cx + 10, by - wh - 18, cx + 10, by - wh - 7], wall); r.poly([cx - 13, by - wh - 16, cx, by - wh - 30, cx + 13, by - wh - 16, cx + 10, by - wh - 15, cx, by - wh - 25.5, cx - 10, by - wh - 15], white);
    r.ellipse(cx, by - wh - 14.5, 5, 5, white); r.ellipse(cx, by - wh - 14.5, 3.7, 3.7, m.glass, { line: -1 }); lamp(P, cx, by - wh - 14, 12, '#ffd080', 0.05);
    r.rect(cx - 7.6, by - 26, 15.2, 26, white); r.rect(cx - 6, by - 24, 12, 24, blue); r.rect(cx - 0.3, by - 24, 0.6, 24, blue, { level: 1, line: -1 }); r.ellipse(cx + 3.6, by - 11, 1, 1, m.gold);
    r.poly([cx - 11, by - 26, cx + 11, by - 26, cx + 8, by - 31, cx - 8, by - 31], tile);
    win(x0 + 9, by - 31); win(x0 + w - 20, by - 31);
    // life ring hung by the door
    r.ellipse(cx + 13.2, by - 11, 4, 4, m.red); r.ellipse(cx + 13.2, by - 11, 2.1, 2.1, wall, { line: 0 });
  } else if (kind < 0.27) {
    const w = 84, x0 = cx - w / 2, wh = 50;
    r.poly([x0, by - wh, x0 + w, by - wh, x0 + w, by, x0, by], wall, { cx: x0 + 20, hw: 100 }); roof(x0 - 5, x0 + w + 5, by - wh + 1, 24, 9);
    r.rect(x0, by - 5, w, 5, m.stone);
    // sign with a gilded fish
    r.rect(cx - 21, by - wh - 13, 42, 12, m.wood); r.rect(cx - 19.4, by - wh - 11.4, 38.8, 8.8, blue, { line: -1 });
    r.ellipse(cx - 1, by - wh - 7, 7, 2.7, m.gold); r.poly([cx + 5, by - wh - 7, cx + 10, by - wh - 10, cx + 10, by - wh - 4], m.gold); r.px(cx - 5.4, by - wh - 8.4, m.dark, 1, { r: 0.5 });
    // open counter under a scalloped awning
    r.rect(x0 + 6, by - 34, 48, 34, m.dark, { bias: 0.05 }); lamp(P, x0 + 30, by - 24, 34, '#ffc870', 0.06);
    r.rect(x0 + 9, by - 25, 42, 1.6, m.wood); for (let k = 0; k < 6; k++) r.ellipse(x0 + 13 + k * 6.8, by - 27.4, 2.2, 2.6, [m.gold, m.red, m.pot, m.glass, blue, m.white][k]);
    r.rect(x0 + 3, by - 15, 54, 15, m.wood); r.rect(x0 + 1.5, by - 17, 57, 3, m.wood, { bias: 0.15 });
    for (let k = 0; k < 7; k++) { const fx = x0 + 9 + k * 7; r.ellipse(fx, by - 18.6, 3.6, 1.5, r.m(k % 3 ? '#9fc4d4' : '#f09a84', { spec: true })); r.poly([fx + 3, by - 18.6, fx + 5.2, by - 20, fx + 5.2, by - 17.2], m.white); }
    for (let k = 0; k < 9; k++) { const a = x0 + k * 6.7; r.poly([a + 1.6, by - 44, a + 8.2, by - 44, a + 7, by - 34, a + 6, by - 31.6, a + 3.4, by - 30.6, a + 0.6, by - 31.6, a - 0.2, by - 34], k % 2 ? white : m.red, { line: 1 }); }
    r.rect(x0 + 64, by - 28, 14, 28, white); r.rect(x0 + 65.6, by - 26.4, 10.8, 26.4, blue); r.ellipse(x0 + 74, by - 13, 0.9, 0.9, m.gold); r.rect(x0 + 67, by - 24, 8, 8, m.glass);
  } else {
    // net loft: an upturned hull for a roof
    const w = 76, x0 = cx - w / 2, wh = 32;
    r.poly([x0 + 2, by - wh, x0 + w - 2, by - wh, x0 + w - 2, by, x0 + 2, by], m.wood, { cx: x0 + 20, hw: 80 }); for (let k = 0; k < 11; k++) r.rect(x0 + 6 + k * 6.6, by - wh, 0.6, wh, m.wood, { level: 1, line: -1 });
    const hull = r.m(R.pick(['#3f7f96', '#c4553e']));
    r.poly(curve([[x0 - 9, by - wh + 2], [x0 - 5, by - wh - 14], [x0 + 12, by - wh - 34], [cx, by - wh - 42], [x0 + w - 12, by - wh - 34], [x0 + w + 5, by - wh - 14], [x0 + w + 9, by - wh + 2], [cx, by - wh + 4]], 8), hull);
    for (const k of [10, 18, 26, 33]) { const u = Math.sqrt(1 - Math.pow(k / 42, 2)) * (w / 2 + 5); for (let q = -u; q < u; q += 1.5) r.rect(cx + q, by - wh - k + Math.pow(q / u, 2) * 2, 1.7, 0.7, hull, { clip: hull, level: 1, line: -1 }); }
    r.rect(x0 - 9, by - wh - 0.5, w + 18, 3.4, white); r.capsule(cx - 30, by - wh - 38.5, cx + 30, by - wh - 38.5, 1.8, 1.8, m.wood);
    r.rect(cx - 11, by - 25, 22, 25, m.dark); lamp(P, cx, by - 14, 28, '#ffb860', 0.08); r.rect(cx - 21, by - 25, 9.6, 25, blue); r.rect(cx + 11.4, by - 25, 9.6, 25, blue); for (const s of [-20.5, 12]) r.line(cx + s, by - 24, cx + s + 8, by - 2, blue, 1, { w: 0.8 });
    // hung nets, floats and an oar
    const net = r.m('#c9b48a'); for (let k = 0; k <= 5; k++) { r.line(x0 + 4 + k * 2.6, by - 28, x0 + 1 + k * 3.4, by - 5, net, 3, { w: 0.4 }); r.line(x0 + 3, by - 26 + k * 4, x0 + 17, by - 24 + k * 4, net, 2, { w: 0.4 }); }
    for (let k = 0; k < 4; k++) r.ellipse(x0 + 4 + k * 4, by - 28 + Math.sin(k) * 1.2, 1.7, 1.7, k % 2 ? m.red : m.gold);
    r.capsule(x0 + w - 9, by - 1, x0 + w - 5, by - 30, 0.9, 0.9, white); r.ellipse(x0 + w - 4.6, by - 33, 2, 5, white);
  }
};
/** Painted in place of the stock house in the coastal town (see props.ts). */
export const wildHouse = house;

export const SIZES = {
  maple: [98, 106], haybale: [34, 25], pumpkins: [36, 20], scarecrow: [44, 54], lantern_post: [30, 48], harvest_cart: [62, 38], corn: [28, 40], leafpile: [32, 11], toadstool: [20, 17],
  rowboat: [68, 30], net_rack: [58, 46], lobster_pots: [36, 28], anchor: [30, 36], driftwood: [44, 16], seashells: [20, 9], starfish: [13, 7], dock_lamp: [26, 50], rope_coil: [20, 12], fish_barrel: [18, 22],
  reef_coral: [44, 46], sea_fan: [44, 42], tube_sponge: [36, 38], giant_clam: [50, 34], anemone: [26, 18], kelp: [38, 104], temple_column: [34, 76], amphora: [20, 25], brain_coral: [32, 19], polyps: [18, 11],
  bent_pine: [88, 74], lightning_rod: [34, 86], roc_nest: [60, 27], crag: [50, 48], rune_stone: [26, 48], roc_feather: [20, 26], stormgrass: [22, 13], storm_shards: [28, 30], pebbles: [26, 9],
} satisfies Record<string, [number, number]>;
export type WildPropKind = keyof typeof SIZES;

export const PAINT: Record<WildPropKind, Pt> = {
  // ---------------------------------------------------------------- autumn
  maple(P) {
    const { r, cx, by, R } = P, pal = LEAVES[Math.floor(R() * 3)], M = pal.map((q) => r.m(q, { dither: true, contrast: 0.95 })), bark = r.m('#6b4436', { dither: true });
    const h = 90 + R() * 8, lean = (R() - 0.5) * 8;
    for (const s of [-1, 1]) r.capsule(cx + s * 2, by - 3, cx + s * 9, by - 0.6, 2.6, 0.9, bark, { g: 77 });
    limb(P, [[cx, by - 1], [cx + lean * 0.3, by - h * 0.2], [cx + lean, by - h * 0.44]], 5, 3.4, bark);
    limb(P, [[cx + lean * 0.7, by - h * 0.34], [cx - 13, by - h * 0.5], [cx - 24, by - h * 0.6]], 2.4, 1.3, bark); limb(P, [[cx + lean, by - h * 0.4], [cx + 13, by - h * 0.53], [cx + 25, by - h * 0.62]], 2.4, 1.3, bark); limb(P, [[cx + lean, by - h * 0.44], [cx + 1, by - h * 0.62], [cx - 3, by - h * 0.76]], 3, 1.6, bark);
    for (const [y, l] of [[0.08, 3], [0.17, 4], [0.27, 3], [0.34, 2.4]]) r.line(cx - 1.6 + lean * y, by - h * y, cx - 1 + lean * y, by - h * y - l, bark, 1, { w: 0.5 });
    const B: [number, number, number, number][] = [[-27, 0.55, 15, 0], [28, 0.56, 15, 0], [0, 0.53, 16, 0], [-17, 0.68, 17, 1], [18, 0.69, 17, 1], [0, 0.66, 16, 0], [-7, 0.8, 16, 1], [9, 0.82, 14, 1]];
    for (const [ox, oy, rr, k] of B) {
      const X = cx + ox + (R() - 0.5) * 3, Y = by - h * oy, ry = rr * 0.8;
      // ragged leafy rim first, then the mass, then individual lit leaves
      for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + R() * 0.2; r.ellipse(X + Math.cos(a) * rr * 0.96, Y + Math.sin(a) * ry * 0.96, 2 + R() * 1.3, 1.6 + R(), M[k], { line: -1, bias: -0.12 - Math.sin(a) * 0.14 }); }
      r.ellipse(X, Y, rr, ry, M[k], { line: -1, bias: -0.04 });
      for (let i = 0; i < 46; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 0.94, ux = Math.cos(a) * d, uy = Math.sin(a) * d, v = -ux * 0.5 - uy * 0.8 + (R() - 0.5) * 0.7; r.ellipse(X + ux * rr, Y + uy * ry, 1.7 + R() * 0.9, 1.1 + R() * 0.5, M[v > 0.45 ? 2 : v > -0.25 ? Math.max(1, k) : 0], { line: -1, level: v > 0.75 ? 3 : v > -0.55 ? 2 : 1 }); }
    }
    for (let i = 0; i < 9; i++) r.ellipse(cx - 24 + R() * 48, by - 0.6, 1.7, 0.7, M[Math.floor(R() * 3)], { line: -1, level: 3 });
  },
  haybale(P) {
    const { r, m, cx, by, R } = P, hay = thatch(P);
    r.ellipse(cx - 1, by - 11, 13.5, 11.2, hay); r.ellipse(cx + 5, by - 11, 9.6, 10.8, hay, { bias: 0.1 });
    for (let k = 0; k < 4; k++) for (let a = 0; a < 6.28; a += 0.16) r.px(cx + 4.6 + Math.cos(a + k) * (2 + k * 2.1) * 0.86, by - 11.4 + Math.sin(a + k) * (2.2 + k * 2.3), hay, k % 2 ? 1 : 4, { r: 0.32 });
    strands(P, hay, cx - 13, cx - 5, by - 18, by - 4, 24, 0.1); r.rect(cx - 9, by - 21, 1.1, 20, m.wood, { clip: hay, line: -1 });
    for (let i = 0; i < 12; i++) { const x = cx - 14 + R() * 28; r.line(x, by - 1, x + (R() - 0.5) * 5, by - 2 - R() * 2.6, hay, 3, { w: 0.45 }); }
  },
  pumpkins(P) {
    const { r, m, cx, by, R } = P, o = r.m('#ee7c22', { spec: true }), o2 = r.m('#f3a03a', { spec: true }), leaf = r.m('#7f9a3c');
    pumpkin(P, cx - 9, by, 7.4, o, leaf); pumpkin(P, cx + 12, by, 5, o2, leaf); pumpkin(P, cx + 3.4, by + 0.4, 4.2, o, leaf);
    r.capsule(cx - 8, by - 12.6, cx - 1, by - 9, 0.5, 0.4, leaf); r.ellipse(cx - 1, by - 9, 3, 1.8, leaf);
    if (R() < 0.6) { for (const s of [-1, 1]) r.poly([cx - 9 + s * 1.3, by - 5.8, cx - 9 + s * 4.3, by - 6.4, cx - 9 + s * 3, by - 8.8], m.flame, { line: 1 }); r.poly([cx - 13.4, by - 4.6, cx - 11, by - 3.9, cx - 9, by - 4.4, cx - 7, by - 3.9, cx - 4.6, by - 4.6, cx - 6.6, by - 2, cx - 9, by - 2.6, cx - 11.4, by - 2], m.flame, { line: 1 }); lamp(P, cx - 9, by - 5, 17, '#ffa040', 0.3); }
  },
  scarecrow(P) {
    const { r, m, cx, by, R } = P, hay = thatch(P), shirt = r.m(R.pick(['#a8483a', '#4c7690', '#7a6a9a'])), sack = r.m('#d9bd8c', { contrast: 0.8 });
    r.rect(cx - 1.3, by - 28, 2.6, 28, m.wood); r.capsule(cx - 18, by - 31, cx + 18, by - 32.6, 1.1, 1.1, m.wood);
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) r.line(cx + s * 15, by - 32, cx + s * (19 + R() * 2.4), by - 36 + k * 1.8, hay, 3, { w: 0.6 });
    r.poly([cx - 16, by - 34.6, cx + 16, by - 36, cx + 16, by - 28.6, cx + 7, by - 29, cx + 8, by - 14, cx + 4, by - 11.6, cx, by - 14, cx - 4, by - 11.4, cx - 8, by - 14, cx - 6.6, by - 28.6, cx - 16, by - 27.8], shirt);
    r.rect(cx - 1, by - 29, 6, 6, r.m('#e8b448'), { line: 1 }); r.rect(cx - 7.4, by - 20, 15.2, 1.6, m.bark);
    for (let k = 0; k < 7; k++) r.line(cx - 5 + k * 1.7, by - 36, cx - 7 + k * 2.3, by - 32.6, hay, k % 2 ? 4 : 2, { w: 0.7 });
    r.ellipse(cx, by - 41, 5.6, 5.8, sack); r.px(cx - 2.6, by - 42.4, m.dark, 1, { r: 0.8 }); r.px(cx + 1.8, by - 42.4, m.dark, 1, { r: 0.8 });
    for (let k = 0; k < 5; k++) r.line(cx - 3 + k * 1.2, by - 39.4 + Math.sin(k * 0.8) * 0.9, cx - 2.8 + k * 1.2, by - 38 + Math.sin(k * 0.8) * 0.9, m.dark, 1, { w: 0.4 });
    r.ellipse(cx, by - 45.4, 9.4, 2, hay); r.poly([cx - 5, by - 45.6, cx + 5, by - 45.6, cx + 4.4, by - 51, cx + 1, by - 53, cx - 3, by - 51.6], hay); r.rect(cx - 5, by - 47.6, 10, 1.6, shirt, { line: 1 });
  },
  lantern_post(P) {
    const { r, m, cx, by, R } = P, paper = r.addMat({ ramp: [[120, 40, 20], [226, 98, 40], [255, 166, 74], [255, 208, 120], [255, 240, 190]] as RGB[], emissive: true });
    limb(P, [[cx - 7, by], [cx - 6, by - 22], [cx - 7, by - 44]], 1.7, 1.3, m.wood); limb(P, [[cx - 7, by - 41], [cx + 1, by - 44.6], [cx + 6, by - 42]], 1.1, 0.8, m.wood); r.line(cx - 7, by - 34, cx - 1, by - 42, m.wood, 2, { w: 1 });
    r.line(cx + 5, by - 42, cx + 5, by - 37, m.dark, 1, { w: 0.5 });
    r.ellipse(cx + 5.4, by - 30, 6, 6.8, paper); for (const k of [-4, -1.4, 1.4, 4]) r.rect(cx - 1, by - 30.2 + k, 13, 0.45, paper, { clip: paper, level: 1, line: -1 });
    r.rect(cx + 2.8, by - 37.8, 5.2, 1.8, m.dark); r.rect(cx + 3.2, by - 23.8, 4.4, 1.5, m.dark); for (const o of [-1, 0, 1]) r.line(cx + 5 + o, by - 22, cx + 5 + o * 1.3, by - 18.6, m.red, 3, { w: 0.5 });
    lamp(P, cx + 5.4, by - 30, 36, '#ffa048', 0.1); for (let i = 0; i < 6; i++) r.ellipse(cx - 13 + R() * 13, by - 0.7, 1.7, 0.7, r.m(LEAVES[i % 3][1]), { line: -1 });
  },
  harvest_cart(P) {
    const { r, m, cx, by, R } = P, hay = thatch(P), iron = m.metal, o = r.m('#ee7c22', { spec: true }), leaf = r.m('#7f9a3c');
    r.capsule(cx + 18, by - 13, cx + 30, by - 4, 1.2, 1, m.wood);
    for (const [ox, oy, rr] of [[-13, 24, 8], [0, 26, 9], [11, 24, 7]]) r.ellipse(cx + ox, by - oy, rr, rr * 0.7, hay, { line: 1 }); strands(P, hay, cx - 18, cx + 12, by - 30, by - 22, 36, 0.2);
    pumpkin(P, cx + 13, by - 23, 5, o, leaf); pumpkin(P, cx - 5, by - 27, 4.4, o, leaf);
    r.poly([cx - 24, by - 24, cx + 21, by - 24, cx + 18, by - 11, cx - 20, by - 11], m.wood); for (const y of [19.6, 15.4]) r.rect(cx - 24, by - y, 46, 0.7, m.wood, { clip: m.wood, level: 1, line: -1 }); for (const x of [-15, 0, 13]) r.rect(cx + x, by - 24.6, 2, 13.6, m.wood, { bias: 0.12 });
    const wh = (x: number, s: number) => { r.ellipse(x, by - s, s, s, iron); r.ellipse(x, by - s, s - 1.1, s - 1.1, m.wood, { bias: 0.1 }); r.ellipse(x, by - s, s - 2.8, s - 2.8, m.dark, { line: 1 }); for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.3; r.capsule(x, by - s, x + Math.cos(a) * (s - 2.2), by - s + Math.sin(a) * (s - 2.2), 0.7, 0.7, m.wood, { line: -1 }); } r.ellipse(x, by - s, 1.9, 1.9, iron); };
    wh(cx - 11, 9); void R;
  },
  corn(P) {
    const { r, cx, by, R } = P, st = r.m('#b99a4a', { dither: true }), lf = r.m('#cdb055'), ear = r.m('#ffc73e', { spec: true });
    for (let i = 0; i < 4; i++) { const x = cx - 8.5 + i * 5.6 + R(), h = 27 + R() * 9, ln = (R() - 0.5) * 3; r.capsule(x, by, x + ln, by - h, 1, 0.6, st);
      for (let k = 0; k < 4; k++) { const y = by - h * (0.25 + k * 0.19), s = k % 2 ? 1 : -1, X = x + ln * 0.5; r.capsule(X, y, X + s * 4, y - 4, 0.9, 1.1, lf); r.capsule(X + s * 4, y - 4, X + s * 7.4, y - 0.6 + R() * 2, 1.1, 0.3, lf); }
      if (i % 2) { r.capsule(x + 1.6, by - h * 0.5, x + 2.8, by - h * 0.5 - 5, 1.5, 0.9, ear); r.capsule(x + 1.2, by - h * 0.48, x + 1.7, by - h * 0.5 - 2.4, 1.3, 0.7, lf); }
      for (const o of [-1.8, 0, 1.8]) r.line(x + ln, by - h, x + ln + o, by - h - 3.4, lf, 4, { w: 0.5 }); }
  },
  leafpile(P) {
    const { r, cx, by, R } = P, M = LEAVES.flat().map((q) => r.m(q));
    r.ellipse(cx, by, 13, 6.4, M[0], { keep: (_, y) => y < by + 0.4 });
    for (let i = 0; i < 95; i++) { const t = (R() - 0.5) * 2, y = R(); r.ellipse(cx + t * 14, by - 0.4 - y * 7.4 * (1 - t * t), 1.7 + R() * 0.6, 0.9 + R() * 0.3, M[Math.floor(R() * 9)], { line: 1, lw: 0.2, level: y > 0.6 ? 3 : 2 }); }
  },
  toadstool(P) {
    const { r, m, cx, by } = P, cap = r.m('#c9632e', { spec: true });
    for (const [o, h, s] of [[-4, 9, 5.4], [4.4, 6, 4], [0.4, 3.4, 2.6]]) { r.capsule(cx + o, by, cx + o + 0.4, by - h, s * 0.32, s * 0.24, m.white); r.ellipse(cx + o + 0.4, by - h, s, s * 0.84, cap, { keep: (_, y) => y < by - h + 0.6 }); r.ellipse(cx + o + 0.4, by - h + 0.7, s * 0.9, s * 0.18, m.bone, { line: -1 }); r.px(cx + o - s * 0.4, by - h - s * 0.5, m.white, 4, { r: 0.5 }); }
  },
  // ---------------------------------------------------------------- coast
  rowboat(P) {
    const { r, m, cx, by, R } = P, hull = r.m(R.pick(['#c9503e', '#3f8ba0', '#e4b04a'])), white = r.m('#f8f0dd', { contrast: 0.7 });
    r.poly(curve([[cx - 31, by - 21], [cx - 27, by - 8], [cx - 15, by - 1], [cx + 10, by - 0.4], [cx + 24, by - 7], [cx + 32, by - 23], [cx + 10, by - 16], [cx - 14, by - 15.6]], 8), hull);
    r.poly(curve([[cx - 31, by - 22], [cx - 14, by - 17.6], [cx + 10, by - 18], [cx + 32, by - 24], [cx + 32, by - 21.2], [cx + 10, by - 14.6], [cx - 14, by - 14.2], [cx - 31, by - 19.2]], 6), white);
    for (const k of [0, 1]) for (let x = -26 + k * 4; x < 26 - k * 3; x += 1.4) r.rect(cx + x, by - 10.4 + k * 5 - Math.pow(x / 28, 2) * 4, 1.7, 0.6, hull, { clip: hull, level: 1, line: -1 });
    r.capsule(cx - 18, by - 18, cx + 17, by - 26, 0.9, 0.8, m.wood); r.ellipse(cx + 21, by - 27, 4.6, 1.8, m.wood);
    r.capsule(cx + 14, by - 1, cx + 20, by - 9, 1.2, 1.2, m.bark); r.ellipse(cx - 28.6, by - 16.6, 1.1, 1.1, m.gold);
  },
  net_rack(P) {
    const { r, m, cx, by, R } = P, net = r.m('#d9c598', { contrast: 0.8 }), white = m.white;
    for (const s of [-1, 1]) { r.capsule(cx + s * 25, by, cx + s * 21, by - 41, 1.4, 1.2, m.wood); r.capsule(cx + s * 17, by, cx + s * 22, by - 41, 1.3, 1.1, m.wood); }
    r.capsule(cx - 26, by - 39, cx + 26, by - 39, 1.4, 1.4, m.wood);
    const sag = (x: number) => by - 10 - 11 * Math.pow(Math.abs(x) / 20, 1.7) + Math.sin(x * 0.7) * 1.4;
    for (let x = -20; x <= 20; x += 2.9) { r.line(cx + x, by - 38, cx + x * 0.94 + 1.2, sag(x), net, 3, { w: 0.42 }); }
    for (let k = 1; k < 9; k++) for (let x = -20; x < 19; x += 2.9) { const y = (u: number) => by - 38 + (sag(u) - by + 38) * (k / 9) + (Math.round(u / 2.9) % 2 ? 0.7 : 0); r.line(cx + x, y(x), cx + x + 2.9, y(x + 2.9), net, 2, { w: 0.4 }); }
    for (let x = -19; x <= 19; x += 6.3) r.ellipse(cx + x, sag(x) + 0.5, 1.9, 1.9, Math.round(x) % 2 ? m.red : white);
    r.ellipse(cx - 7, by - 25, 4.6, 1.9, r.m('#9fc4d4', { spec: true })); r.poly([cx - 3, by - 25, cx + 0.6, by - 27.4, cx + 0.6, by - 22.6], m.crystal); void R;
  },
  lobster_pots(P) {
    const { r, m, cx, by } = P, net = r.m('#d9c598');
    const pot = (x: number, y: number) => { r.poly(curve([[x - 8, y], [x - 8, y - 6], [x - 5, y - 11], [x + 5, y - 11], [x + 8, y - 6], [x + 8, y]], 5), m.dark, { bias: 0.1 }); for (const k of [-7.4, -2.4, 2.4, 7.4]) r.capsule(x + k, y - 0.6, x + k * 0.72, y - 10.6, 0.75, 0.75, m.wood); for (const k of [0.8, 5.6, 10.6]) r.capsule(x - 8 + (k > 9 ? 2.4 : 0), y - k, x + 8 - (k > 9 ? 2.4 : 0), y - k, 0.75, 0.75, m.wood); for (let k = -6; k < 6; k += 2) { r.line(x + k, y - 9.6, x + k + 1.6, y - 1.6, net, 2, { w: 0.3 }); r.line(x + k + 1.6, y - 9.6, x + k, y - 1.6, net, 2, { w: 0.3 }); } };
    pot(cx - 9, by); pot(cx + 8.4, by); pot(cx - 1, by - 12); r.ellipse(cx + 13, by - 13.4, 3, 3.6, m.red); r.rect(cx + 10, by - 14.2, 6, 1.4, m.white, { clip: m.red, line: -1 });
  },
  anchor(P) {
    const { r, m, cx, by } = P, iron = r.m('#64748a', { spec: true, contrast: 1.1 });
    r.capsule(cx - 2, by - 4, cx + 3, by - 29, 1.8, 1.4, iron); r.ellipse(cx + 3.6, by - 31.6, 3, 3, iron); r.ellipse(cx + 3.6, by - 31.6, 1.5, 1.5, m.dark, { line: -1 });
    r.capsule(cx - 5, by - 25.6, cx + 10, by - 22.6, 1.3, 1.3, m.wood);
    limb(P, [[cx - 14, by - 13], [cx - 11, by - 6], [cx - 2, by - 2.4], [cx + 7, by - 3.4], [cx + 11.4, by - 9]], 1.5, 1.5, iron); r.poly([cx - 17, by - 11, cx - 9.6, by - 12.4, cx - 14.6, by - 17.4], iron); r.poly([cx + 8, by - 8.6, cx + 14, by - 7, cx + 13.4, by - 13.6], iron);
    limb(P, [[cx + 5, by - 30], [cx + 10, by - 20], [cx + 6, by - 9], [cx + 12, by - 1.4]], 0.7, 0.7, r.m('#d0ac78'));
  },
  driftwood(P) {
    const { r, cx, by, R } = P, w = r.m('#c3b09a', { dither: true }); limb(P, [[cx - 20, by - 3], [cx - 8, by - 4.6], [cx + 6, by - 3.6], [cx + 19, by - 6.6]], 3.4, 1.5, w); limb(P, [[cx - 6, by - 5], [cx - 1, by - 10], [cx + 1, by - 14]], 1.6, 0.5, w); limb(P, [[cx + 8, by - 5], [cx + 14, by - 10.4]], 1.1, 0.4, w);
    for (let i = 0; i < 8; i++) { const x = cx - 16 + R() * 28; r.line(x, by - 3 - R() * 2.4, x + 4, by - 3.4 - R() * 2, w, 1, { w: 0.4 }); }
  },
  seashells(P) {
    const { r, cx, by } = P, a = r.m('#f6b8a2', { spec: true }), b = r.m('#fff0d6', { spec: true }), c = r.m('#d59ac0');
    r.poly([cx - 9, by, cx - 11.6, by - 4.4, cx - 9, by - 7.4, cx - 5, by - 8, cx - 1.6, by - 6.4, cx, by - 3, cx - 2.6, by], a); for (const k of [-3, -1.4, 0.2, 1.8]) r.line(cx - 6, by - 1, cx - 6.4 + k * 1.7, by - 6.8, a, 1, { w: 0.35 });
    for (let i = 0; i < 5; i++) r.ellipse(cx + 3 + i * 1.3, by - 1.8 - i * 0.24, 2.3 - i * 0.4, 2 - i * 0.3, i % 2 ? c : b, { line: 1 });
  },
  starfish(P) { const { r, cx, by, R } = P, s = r.m(R.pick(['#f07a4a', '#e85c70', '#f2b04a']), { spec: true }); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; r.capsule(cx, by - 3, cx + Math.cos(a) * 5, by - 3 + Math.sin(a) * 2.9, 1.8, 0.7, s, { g: 5 }); r.px(cx + Math.cos(a) * 2.6 - 0.5, by - 3.5 + Math.sin(a) * 1.5, s, 4, { r: 0.35 }); } },
  dock_lamp(P) {
    const { r, m, cx, by } = P, iron = r.m('#4a6478', { spec: true });
    r.rect(cx - 4, by - 5, 6, 5, iron); r.capsule(cx - 1, by - 4, cx - 1, by - 42, 1.3, 1.1, iron); limb(P, [[cx - 1, by - 41], [cx + 2, by - 46], [cx + 7, by - 44], [cx + 7, by - 41]], 0.9, 0.7, iron);
    r.poly([cx + 2.4, by - 31, cx + 11.4, by - 31, cx + 10.4, by - 39, cx + 3.4, by - 39], m.glass); r.poly([cx + 1.4, by - 38.6, cx + 12.4, by - 38.6, cx + 9, by - 42, cx + 5, by - 42], iron); r.rect(cx + 2, by - 31.4, 9.8, 1.6, iron); r.rect(cx + 6.5, by - 39, 0.8, 8, iron, { line: -1 });
    r.ellipse(cx - 1, by - 22, 4.4, 4.4, m.red); for (const a of [0.8, 2.4, 3.9, 5.5]) r.ellipse(cx - 1 + Math.cos(a) * 3.3, by - 22 + Math.sin(a) * 3.3, 1.3, 1.3, m.white, { clip: m.red, line: -1 }); r.ellipse(cx - 1, by - 22, 2.1, 2.1, iron);
    lamp(P, cx + 7, by - 35, 32, '#ffe0a0', 0.06);
  },
  rope_coil(P) { const { r, cx, by } = P, c = r.m('#d8b27a'); for (let k = 0; k < 4; k++) { r.ellipse(cx, by - 1.6 - k * 2, 8 - k * 0.3, 2.5, c, { line: 1, lw: 0.5 }); for (let x = -7; x < 7; x += 1.7) r.line(cx + x, by - 1.4 - k * 2 + 0.9, cx + x + 0.8, by - k * 2 - 0.6, c, 1, { w: 0.3 }); } r.ellipse(cx, by - 8.4, 4.4, 1.3, c, { level: 0, line: 1 }); r.capsule(cx + 6, by - 2, cx + 9.4, by - 0.7, 0.9, 0.8, c); },
  fish_barrel(P) {
    const { r, m, cx, by } = P, fish = r.m('#9fc4d4', { spec: true }), pink = r.m('#f09a84', { spec: true });
    for (const [x, a, q] of [[-3.6, -0.3, fish], [0, 0.1, pink], [3.4, 0.35, fish]] as const) { r.capsule(cx + x, by - 14, cx + x + a * 7, by - 19, 2, 1.1, q); r.poly([cx + x + a * 7, by - 18.6, cx + x + a * 7 - 2.4, by - 21.8, cx + x + a * 7 + 2.4, by - 21.8], q); }
    r.poly(curve([[cx - 6, by], [cx - 7.6, by - 7.6], [cx - 6.4, by - 15], [cx + 6.4, by - 15], [cx + 7.6, by - 7.6], [cx + 6, by]], 5), m.wood); for (const k of [-3.4, 0, 3.4]) r.rect(cx + k, by - 15, 0.5, 15, m.wood, { clip: m.wood, level: 1, line: -1 }); for (const y of [12.6, 4]) r.rect(cx - 8, by - y, 16, 1.6, m.metal, { clipAny: true, line: -1 });
  },
  // ---------------------------------------------------------------- coral
  reef_coral(P) {
    const { r, cx, by, R } = P, q = R.pick(REEF), a = r.m(q, { spec: true }), tip = r.m(mix(q, [255, 246, 230], 0.6));
    const br = (x: number, y: number, ang: number, len: number, w: number, d: number) => { const ex = x + Math.sin(ang) * len, ey = y - Math.cos(ang) * len; r.capsule(x, y, ex, ey, w, w * 0.78, a, { g: 9, line: 1 }); if (!d) { r.ellipse(ex, ey, w * 0.95, w * 0.95, tip, { line: -1 }); return; } const n = R() < 0.3 ? 3 : 2; for (let i = 0; i < n; i++) br(ex, ey, ang + (i - (n - 1) / 2) * (0.7 + R() * 0.3), len * (0.68 + R() * 0.12), w * 0.76, d - 1); };
    for (const k of [-0.62, -0.05, 0.6]) br(cx + k * 6, by, k, 12, 3, 3);
  },
  sea_fan(P) {
    const { r, cx, by, R } = P, q = R.pick(REEF), web = r.m(q, { alpha: 0.72, contrast: 0.8, outline: false }), rib = r.m(mix(q, [255, 240, 220], 0.3)), rock = r.m('#54709c');
    const pts: P2[] = [[cx, by - 2]]; for (let i = 0; i <= 14; i++) { const a = Math.PI * (1.06 + (i / 14) * 0.88), k = 31 + Math.sin(i * 2.3) * 2.4 + R() * 1.6; pts.push([cx + Math.cos(a) * k * 0.64, by - 5 + Math.sin(a) * k]); } r.poly(pts.flat(), web);
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.09 + (i / 10) * 0.82), L = 28; let px = cx, py = by - 2; for (let t = 0.25; t <= 1; t += 0.25) { const x = cx + Math.cos(a) * L * 0.62 * Math.pow(t, 1.3), y = by - 3 + Math.sin(a) * L * t; r.capsule(px, py, x, y, 1.3 * (1.15 - t), 1.2 * (1 - t) + 0.35, rib, { g: 6, line: -1 }); px = x; py = y; } }
    for (const k of [10, 15, 20, 25]) for (let a = 1.12; a < 1.88; a += 0.04) r.line(cx + Math.cos(a * Math.PI) * k * 0.64, by - 5 + Math.sin(a * Math.PI) * k, cx + Math.cos((a + 0.04) * Math.PI) * k * 0.64, by - 5 + Math.sin((a + 0.04) * Math.PI) * k, web, 4, { w: 0.35 });
    r.ellipse(cx, by - 1.6, 8, 3.4, rock);
  },
  tube_sponge(P) {
    const { r, cx, by, R } = P, q = R.pick([[164, 104, 222], [250, 186, 84], [92, 196, 210]] as RGB[]), a = r.m(q, { spec: true }), lip = r.m(mix(q, [255, 255, 240], 0.45)), dk = r.m(adjust(q, -0.3));
    for (const [o, h, w] of [[-10, 20, 3.8], [9, 24, 4], [-2, 33, 4.6], [14, 12, 3], [-6, 11, 3.2]]) { const t = cx + o * 1.16; r.capsule(cx + o * 0.7, by, t, by - h, w * 0.78, w, a); r.ellipse(t, by - h - w * 0.5, w * 1.04, w * 0.5, lip); r.ellipse(t, by - h - w * 0.5, w * 0.66, w * 0.27, dk, { line: -1 }); for (let i = 0; i < 4; i++) r.px(t - w * 0.6 + R() * w, by - h * (0.3 + R() * 0.6), a, 1, { r: 0.45 }); }
  },
  giant_clam(P) {
    const { r, cx, by } = P, sh = r.m('#c7b8d8', { spec: true, contrast: 0.9 }), fl = r.m('#e8709c'), fl2 = r.m('#8a3c8c'), pearl = r.addMat({ ramp: [[150, 150, 190], [206, 216, 240], [240, 244, 255], [255, 255, 255], [255, 255, 255]] as RGB[], emissive: true });
    const lid: P2[] = [[cx - 21, by - 10]]; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 + i / 8); lid.push([cx + Math.cos(a) * 22, by - 11 + Math.sin(a) * (19 + (i % 2) * 2.6)]); } lid.push([cx + 21, by - 10]);
    r.poly(curve(lid, 4), sh); for (let i = 1; i < 8; i++) { const a = Math.PI * (1 + i / 8); r.capsule(cx + Math.cos(a) * 4, by - 12, cx + Math.cos(a) * 19, by - 11 + Math.sin(a) * 18, 0.4, 1, sh, { level: i % 2 ? 1 : 3, line: -1, clip: sh }); }
    r.ellipse(cx, by - 10.6, 19.4, 5.6, fl2); for (let i = 0; i <= 12; i++) r.ellipse(cx - 18 + i * 3, by - 8 - Math.sin((i / 12) * Math.PI) * 0.8 + (i % 2) * 0.8, 2.4, 2, fl, { line: 1 });
    const low: P2[] = [[cx - 21, by - 8]]; for (let i = 0; i <= 8; i++) low.push([cx - 21 + i * 5.25, by - 6.6 + (i % 2) * 2]); low.push([cx + 21, by - 8], [cx + 16, by], [cx - 16, by]); r.poly(curve(low, 4), sh);
    for (let i = 1; i < 8; i++) r.line(cx - 21 + i * 5.25, by - 5, cx - 15 + i * 3.7, by - 1, sh, 1, { w: 0.6 });
    r.ellipse(cx, by - 12.6, 4.2, 4.2, pearl); lamp(P, cx, by - 13, 30, '#d8f0ff', 0.1);
  },
  anemone(P) { const { r, cx, by, R } = P, q = R.pick([[250, 130, 170], [120, 232, 200], [255, 190, 110]] as RGB[]), a = r.m(q), tip = r.m(mix(q, [255, 255, 255], 0.5), { emissive: true }); r.ellipse(cx, by - 2, 8, 4, r.m(adjust(q, -0.16))); for (let i = 0; i < 13; i++) { const k = (i - 6) / 6, x = cx + k * 6.4, h = 12 - Math.abs(k) * 4 + R() * 2, ex = x + k * 4.4 + (R() - 0.5) * 2; r.capsule(x, by - 3, (x + ex) / 2 + (R() - 0.5) * 2, by - h * 0.6, 1.3, 1.1, a, { line: 1 }); r.capsule((x + ex) / 2, by - h * 0.6, ex, by - h, 1.1, 0.8, a, { line: -1 }); r.ellipse(ex, by - h, 1.25, 1.25, tip, { line: -1 }); } lamp(P, cx, by - 10, 15, q[1] > 200 ? '#70ffd8' : '#ff9ac0', 0.25); },
  kelp(P) {
    const { r, cx, by, R } = P, a = r.m('#3f9a6a'), b = r.m('#7cc668');
    for (const [o, H] of [[-7, 74], [6, 96], [0, 52]]) { const ph = R() * 6, at = (t: number): P2 => [cx + o + Math.sin(t * 4.6 + ph) * 5 * (0.3 + t), by - H * t]; const mm = o === 6 ? b : a;
      for (let t = 0.05; t < 0.98; t += 7.4 / H) { const [x, y] = at(t), s = Math.round((t * H) / 7.4) % 2 ? 1 : -1, L = 10 * (1 - t * 0.4); r.poly(curve([[x, y], [x + s * L * 0.45, y - 4.4], [x + s * L, y - 6 - R() * 2], [x + s * L * 0.6, y - 0.8]], 4), mm, { line: 1, lw: 0.3 }); }
      for (let t = 0; t < 1; t += 0.05) r.capsule(...at(t), ...at(t + 0.05), 1 - t * 0.4, 1 - t * 0.4, mm, { g: 30 + o, line: -1, bias: -0.1 }); }
  },
  temple_column(P) {
    const { r, m, cx, by, R } = P, s = r.m('#9fc6cc', { dither: true }), weed = r.m('#4fa07a'), h = 46 + R() * 20, q = r.m(R.pick(REEF));
    r.rect(cx - 13, by - 6, 26, 6, s); r.rect(cx - 10.6, by - 10, 21.2, 4.4, s); r.poly([cx - 8, by - 10, cx - 7.4, by - h, cx - 3, by - h - 4, cx + 1, by - h + 2, cx + 4.6, by - h - 2.4, cx + 7.4, by - h + 3, cx + 8, by - 10], s); for (const k of [-5, -1.8, 1.4, 4.6]) r.line(cx + k - 0.5, by - h + 5, cx + k - 0.5, by - 11, s, 1, { w: 0.9 });
    r.line(cx - 7, by - h * 0.6, cx + 1, by - h * 0.5, s, 0, { w: 0.5 }); for (let i = 0; i < 6; i++) { const x = cx - 7 + R() * 9; r.capsule(x, by - h + 1, x + (R() - 0.5) * 3, by - h + 9 + R() * 12, 0.9, 0.4, weed, { line: 1, lw: 0.25 }); }
    for (const [x, l] of [[8, 0.6], [11, 1], [14, 1.3]]) r.capsule(cx + 9, by - 6, cx + x, by - 13 - l * 3, 1.5, 1.1, q, { g: 8 }); void m;
  },
  amphora(P) { const { r, m, cx, by } = P, c = r.m('#d9875c', { spec: true }); for (const s of [-1, 1]) limb(P, [[cx + s * 2.6, by - 21], [cx + s * 6.4, by - 20], [cx + s * 6, by - 14]], 0.9, 0.9, c); r.poly(curve([[cx - 2.4, by], [cx - 7, by - 9], [cx - 5.6, by - 15], [cx - 2.4, by - 18.4], [cx - 2.8, by - 22], [cx + 2.8, by - 22], [cx + 2.4, by - 18.4], [cx + 5.6, by - 15], [cx + 7, by - 9], [cx + 2.4, by]], 5), c); r.rect(cx - 3.8, by - 24, 7.6, 2.4, c); for (let x = -7; x < 7; x += 2.4) r.line(cx + x, by - 10 + (Math.round(x) % 2 ? 1 : -1), cx + x + 2.4, by - 10 - (Math.round(x) % 2 ? 1 : -1), m.white, 3, { w: 0.6 }); },
  brain_coral(P) { const { r, cx, by, R } = P, q = r.m(R.pick(REEF), { spec: true }); r.ellipse(cx, by, 14, 16, q, { keep: (_, y) => y < by + 0.4 }); for (let i = 0; i < 9; i++) { let x = cx - 10 + R() * 18, y = by - 3 - R() * 8; for (let k = 0; k < 6; k++) { const nx = x + (R() - 0.35) * 3, ny = y + (R() - 0.5) * 3; if (Math.hypot((nx - cx) / 14, (ny - by) / 16) < 0.88) r.line(x, y, nx, ny, q, 1, { w: 0.6 }); x = nx; y = ny; } } },
  polyps(P) { const { r, cx, by, R } = P, q = R.pick(REEF), a = r.m(q), g = r.m(mix(q, [255, 255, 255], 0.55), { emissive: true }); for (let i = 0; i < 7; i++) { const x = cx - 6 + i * 2, h = 3 + R() * 5; r.capsule(x, by, x + (R() - 0.5) * 2, by - h, 0.9, 0.8, a); r.ellipse(x, by - h - 0.4, 1.5, 1, g, { line: 1 }); } },
  // ---------------------------------------------------------------- storm
  bent_pine(P) {
    const { r, cx, by, R } = P, bark = r.m('#5a4c58', { dither: true }), M = ['#2c5a5c', '#3d7a72', '#6aa894'].map((q) => r.m(q, { dither: true }));
    const at = (t: number): P2 => [cx - 26 + 42 * Math.pow(t, 1.7), by - 64 * t * (1 - t * 0.1)];
    r.capsule(cx - 26, by - 2, cx - 35, by - 0.4, 2.6, 0.8, bark); r.capsule(cx - 25, by - 2, cx - 17, by - 0.4, 2.4, 0.8, bark);
    limb(P, [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(at), 4.2, 1.2, bark);
    for (const [t, L, w] of [[0.4, 22, 5], [0.56, 28, 5.8], [0.72, 27, 5.6], [0.87, 23, 5], [1, 17, 4.2]]) {
      const [x, y] = at(t); r.capsule(x, y, x + L * 0.7, y - 4, 1.4, 0.7, bark);
      r.poly(curve([[x - 5, y - 1], [x + L * 0.25, y - w * 1.5], [x + L * 0.75, y - w * 1.5 - 1], [x + L, y - w * 0.7 - 1], [x + L * 0.6, y + 0.6], [x + L * 0.2, y + 1.4]], 5), M[1]);
      for (let i = 0; i < 62; i++) { const u = R(), v = R(), X = x - 5 + u * (L + 5), Y = y + 1.4 - v * w * 1.7 * Math.sin(0.35 + u * 2.4); r.capsule(X, Y, X + 3.6 + R() * 2.6, Y - 0.6 + (R() - 0.6) * 1.6, 0.75, 0.2, M[v > 0.62 ? 2 : v > 0.25 ? 1 : 0], { line: -1, level: v > 0.8 ? 3 : 2 }); }
    }
  },
  lightning_rod(P) {
    const { r, m, cx, by } = P, iron = r.m('#5d6a86', { spec: true, contrast: 1.15 }), cop = r.m('#d08a50', { spec: true }), sp = r.addMat({ ramp: [[70, 120, 255], [120, 180, 255], [190, 226, 255], [240, 250, 255], [255, 255, 255]] as RGB[], emissive: true });
    r.poly([cx - 11, by, cx + 11, by, cx + 7, by - 8, cx - 7, by - 8], m.stone); for (const s of [-1, 1]) r.capsule(cx + s * 9, by - 5, cx, by - 30, 1, 0.9, iron); r.capsule(cx, by - 8, cx, by - 76, 1.7, 1, iron);
    for (let k = 0; k < 7; k++) r.ellipse(cx, by - 33 - k * 3, 5.2 - k * 0.32, 1.7, k % 2 ? cop : iron, { line: 1 }); for (const [y, w] of [[58, 7], [64, 5]]) { r.capsule(cx - w, by - y - 2, cx, by - y, 0.6, 0.9, cop); r.capsule(cx + w, by - y - 2, cx, by - y, 0.6, 0.9, cop); r.ellipse(cx - w, by - y - 2.6, 1.3, 1.3, sp, { line: -1 }); r.ellipse(cx + w, by - y - 2.6, 1.3, 1.3, sp, { line: -1 }); }
    r.ellipse(cx, by - 78, 3.1, 3.1, sp); let x = cx, y = by - 78; for (let k = 0; k < 6; k++) { const nx = cx + (k % 2 ? -1 : 1) * (3.4 + k * 0.7), ny = y + 5; r.line(x, y, nx, ny, sp, 3, { w: 0.55 }); x = nx; y = ny; }
    lamp(P, cx, by - 78, 34, '#a0c8ff', 0.9); lamp(P, cx, by - 44, 20, '#7aa8ff', 0.6);
  },
  roc_nest(P) {
    const { r, cx, by, R } = P, tw = r.m('#8d7264', { dither: true }), tw2 = r.m('#b79a7c'), egg = r.m('#cfe0f0', { spec: true, contrast: 0.8 }), sp = r.m('#6d8ab8'), fe = r.m('#e8eefa');
    for (const [x, h] of [[-9, 8], [8, 8.6], [0, 9.6]]) { r.ellipse(cx + x, by - 15, 6.2, h, egg); for (let i = 0; i < 7; i++) r.px(cx + x - 3.6 + R() * 6, by - 21 + R() * 7, sp, 2, { r: 0.4 + R() * 0.4 }); }
    r.poly(curve([[cx - 25, by - 13], [cx - 20, by - 2], [cx, by], [cx + 20, by - 2], [cx + 25, by - 13], [cx, by - 9.6]], 6), tw, { bias: -0.12 });
    for (let i = 0; i < 80; i++) { const t = (R() - 0.5) * 2, x = cx + t * 22, y = by - 1.4 - R() * (9 + Math.abs(t) * 3.4), a = (R() - 0.5) * 0.9, L = 5 + R() * 5; r.capsule(x - L * Math.cos(a), y - L * Math.sin(a) * 0.6, x + L * Math.cos(a) * 0.6, y + L * Math.sin(a) * 0.4, 0.75, 0.45, i % 3 ? tw : tw2, { line: 1, lw: 0.25 }); }
    r.poly(curve([[cx + 14, by - 8], [cx + 22, by - 19], [cx + 26, by - 25], [cx + 20, by - 13]], 4), fe);
  },
  crag(P) {
    const { r, cx, by, R } = P, s = r.m('#5c6484', { dither: true }), h = 34 + R() * 11, snow = r.m('#9db8c4', { contrast: 0.7 });
    r.poly([cx - 20, by, cx - 16, by - h * 0.42, cx - 9, by - h * 0.55, cx - 5, by - h, cx + 3, by - h * 0.92, cx + 7, by - h * 0.6, cx + 14, by - h * 0.46, cx + 21, by], s); r.poly([cx - 1, by - h * 0.94, cx + 3, by - h * 0.92, cx + 7, by - h * 0.6, cx + 14, by - h * 0.46, cx + 21, by, cx + 5, by, cx + 1, by - h * 0.4], s, { line: -1, bias: -0.2 }); r.poly([cx - 15, by - h * 0.4, cx - 9, by - h * 0.54, cx - 6, by - h * 0.2, cx - 11, by], s, { line: -1, bias: 0.16 });
    r.poly([cx - 5.4, by - h, cx + 3.4, by - h * 0.92, cx + 1, by - h * 0.84, cx - 1.6, by - h * 0.89, cx - 5, by - h * 0.84], snow, { line: -1 }); r.poly([cx - 16.4, by - h * 0.42, cx - 9, by - h * 0.55, cx - 8.6, by - h * 0.48, cx - 14, by - h * 0.37], snow, { line: -1 });
    for (let i = 0; i < 5; i++) { const x = cx - 11 + R() * 22, y = by - 4 - R() * h * 0.4; r.line(x, y, x + 2, y + 4 + R() * 3, s, 1, { w: 0.5 }); }
  },
  rune_stone(P) {
    const { r, cx, by, R } = P, s = r.m('#6c7492', { dither: true }), g = r.addMat({ ramp: [[60, 130, 255], [110, 190, 255], [160, 226, 255], [220, 246, 255], [255, 255, 255]] as RGB[], emissive: true });
    r.poly(curve([[cx - 9, by], [cx - 9.4, by - 28], [cx - 6, by - 41], [cx + 2, by - 45], [cx + 7.6, by - 37], [cx + 9.6, by - 20], [cx + 9.4, by]], 5), s); r.ellipse(cx - 6, by - 1, 7, 2.6, r.m('#4a7a78')); const k = R() < 0.5 ? 1 : -1;
    const L: number[][] = [[0, 34, -3 * k, 27], [-3 * k, 27, 3 * k, 26], [3 * k, 26, -1 * k, 17], [-3.6, 13, 3.4, 13], [0, 13, 0, 9]]; for (const [a, b, c, d] of L) r.line(cx + a, by - b, cx + c, by - d, g, 3, { w: 1.2 }); lamp(P, cx, by - 25, 26, '#80c0ff', 0.4);
  },
  roc_feather(P) { const { r, cx, by } = P, a = r.m('#4e6aa8'), b = r.m('#dfe9fb'), q = r.m('#f5e2a0'); r.poly(curve([[cx - 3, by - 5], [cx - 6.4, by - 13], [cx + 0.6, by - 22], [cx + 7.4, by - 25.4], [cx + 6, by - 15], [cx + 1, by - 7]], 6), a); r.poly(curve([[cx - 3, by - 5], [cx - 5.4, by - 11], [cx, by - 14], [cx + 4.4, by - 13], [cx + 1, by - 7]], 5), b, { line: 1 }); limb(P, [[cx - 4, by], [cx - 1, by - 10], [cx + 6.4, by - 24]], 0.7, 0.35, q); for (const y of [9, 13, 17]) r.line(cx - 1 + (y - 9) * 0.4, by - y, cx - 5 + (y - 9) * 0.4, by - y - 2.6, a, 1, { w: 0.4 }); },
  stormgrass(P) { const { r, m, cx, by, R } = P, a = r.m('#4d8c84'), b = r.m('#93cbb8'); for (let i = 0; i < 13; i++) { const x = cx - 8 + i * 0.95, h = 5 + R() * 5, l = 4.4 + R() * 3; r.capsule(x, by, x + l * 0.4, by - h * 0.75, 0.7, 0.55, i % 3 ? a : b, { line: 1, lw: 0.2 }); r.capsule(x + l * 0.4, by - h * 0.75, x + l, by - h, 0.55, 0.15, i % 3 ? a : b, { line: -1 }); } if (R() < 0.6) for (const x of [-4, 1, 5]) { r.ellipse(cx + x, by - 5, 1.5, 1.2, m.white); r.px(cx + x - 0.5, by - 5.5, m.gold, 3, { r: 0.45 }); } },
  storm_shards(P) {
    const { r, cx, by } = P, c = r.m('#5f8ff0', { spec: true, contrast: 1.2 }), e = r.m('#cfe6ff', { emissive: true });
    for (const [o, h, w, l] of [[-7, 15, 3, -0.35], [7, 17, 3.2, 0.36], [0, 27, 4.4, 0.04], [3, 10, 2.6, 0.6]]) { const x = cx + o, t = x + l * h; r.poly([x - w, by, x + w, by, t + w * 0.6, by - h + 4, t, by - h, t - w * 0.7, by - h + 5], c); r.poly([x - w * 0.2, by, x + w, by, t + w * 0.6, by - h + 4, t, by - h], c, { line: -1, bias: -0.18 }); r.line(x - w * 0.4, by - 2, t - w * 0.4, by - h + 5, e, 3, { w: 0.6 }); } lamp(P, cx, by - 14, 25, '#80b0ff', 0.45);
  },
  pebbles(P) { const { r, cx, by, R } = P, s = r.m('#6c7492'), t = r.m('#878fae'); for (const [x, q] of [[-7, 4.4], [1, 3], [7, 3.8]]) r.ellipse(cx + x + R(), by - q * 0.55, q, q * 0.68, x === 1 ? t : s); },
};
