// Garment cuts and cloth patterns. Chest space: (0,0) is the middle of the neckline in the 3/4 view,
// +y runs down to the belt at ~8.8, shoulders reach about -6.5 .. +3.3. Sprite and portrait share it.
import type { Appearance, AppearanceStyle, Cut } from '@fate/shared';
import { box, heart, leaf, line, smooth, star, type Col, type Pen } from './pen';

export interface CutSpec {
  legs: 'pants' | 'match' | 'bare' | 'tights' | 'shorts';
  /** cloth of the sleeves (default: main colour) */
  arm?: 'sec' | 'light';
  /** skirt: length below the hip, flare per side, colour, waist-high */
  skirt?: { len: number; flare: number; c: Col; folds: number };
  /** open coat skirts below the hip */
  coat?: number;
  /** fills the outfit out (mascot suits, down jackets, space suits) */
  puff?: number;
  belt?: Col;
}
export const CUT_SPEC: Record<Cut, CutSpec> = {
  coat: { legs: 'pants', coat: 5.6 }, suit: { legs: 'match', coat: 1.6 }, tuxedo: { legs: 'match', coat: 1.6 }, uniform: { legs: 'pants', belt: '#2a2230' }, admiral: { legs: 'pants', coat: 3.4 },
  racing: { legs: 'match' }, overalls: { legs: 'match', arm: 'sec' }, scrubs: { legs: 'match' }, hoodie: { legs: 'pants', puff: 0.3 }, tee: { legs: 'pants' }, sweater: { legs: 'pants', puff: 0.2 },
  puffer: { legs: 'pants', puff: 0.8 }, spacesuit: { legs: 'match', puff: 0.8 }, raincoat: { legs: 'pants', coat: 4.6, puff: 0.3 }, bodysuit: { legs: 'match', belt: 'trim' }, costume: { legs: 'tights', puff: 2.2 },
  gown: { legs: 'bare', skirt: { len: 8.6, flare: 5.2, c: 'prim', folds: 4 } }, skirt: { legs: 'bare', skirt: { len: 4.4, flare: 2.4, c: 'sec', folds: 5 } }, sundress: { legs: 'bare', skirt: { len: 5.4, flare: 2.8, c: 'prim', folds: 3 } },
  kimono: { legs: 'match', skirt: { len: 7.8, flare: 0.9, c: 'prim', folds: 1 } }, toga: { legs: 'bare', skirt: { len: 5, flare: 1.4, c: 'prim', folds: 5 } }, tunic: { legs: 'pants', skirt: { len: 3.2, flare: 1.4, c: 'prim', folds: 2 }, belt: 'leather' },
  tank: { legs: 'pants' }, pajamas: { legs: 'match', puff: 0.3 }, hivis: { legs: 'pants' },
};
/** Outfits that dress a rank up without burying the clothes under fantasy straps and tabards. */
export const plainGear = (a: Appearance) => !!a.style?.cut;

const INK = '#2a2230', W = '#f4f1ea', GOLD = 'gold';
const buttons = (p: Pen, x: number, y0: number, y1: number, n: number, c: Col = GOLD) => { for (let i = 0; i < n; i++) p.ell(x, y0 + ((y1 - y0) * i) / Math.max(1, n - 1), 0.42, 0.42, c, { flat: true }); };
const lapels = (p: Pen, c: Col, y = 5.4, w = 2) => { p.poly([-2.6, -0.4, -1.4 - w, 0.6, -2 - w * 0.4, 2.6, 0.2, y], c); p.poly([2.2, -0.4, 2 + w * 0.55, 0.6, 2.4 + w * 0.2, 2.4, 0.2, y], c); };
const shirtV = (p: Pen, c: Col, y = 5.4) => p.poly([-2.6, -0.6, 2.4, -0.6, 0.3, y], c);
const tie = (p: Pen, c: Col, y = 5) => { p.poly([-0.7, 0, 0.9, 0, 0.6, 1.1, -0.4, 1.1], c); p.poly([-0.4, 1.1, 0.6, 1.1, 1, y - 1, 0.2, y + 0.4, -0.7, y - 1], c); };
const epaulettes = (p: Pen, c: Col) => { p.cap(-6, 1, -3.6, 0.2, 0.7, 0.6, c); p.cap(2.8, 0.4, 3.6, 1, 0.55, 0.55, c); };
const crewneck = (p: Pen, c: Col) => line(p, [-2.8, -0.4, -1, 1, 1, 1, 2.6, -0.4], 0.5, 0.45, c);

/** Everything that shows on the chest; the base silhouette is already painted in `prim`. */
export function drawCutChest(p: Pen, cut: Cut, s: Partial<AppearanceStyle>) {
  if (p.back) { if (cut === 'overalls') { line(p, [-3.6, 0, -1.6, 4.6], 0.6, 0.6, 'prim'); line(p, [2, 0, -0.4, 4.6], 0.6, 0.6, 'prim'); } if (cut === 'hivis' || cut === 'racing') p.poly(box(-7.4, 4, 12, 1.4), 'trim', { on: 'prim', flat: true }); return; }
  switch (cut) {
    case 'coat': shirtV(p, 'sec', 9.6); p.poly([-0.6, 1.4, 1, 1.4, 1.4, 9.6, -1, 9.6], 'sec', { flat: true }); lapels(p, 'prim', 5.6, 2.2); p.poly(box(-5, 3.6, 2.2, 0.36), 'primDark', { flat: true }); p.cap(-4.4, 2.8, -4.4, 4, 0.2, 0.2, '#d8323c', { flat: true }); p.cap(-3.6, 2.6, -3.6, 4, 0.2, 0.2, '#3f7fd0', { flat: true }); buttons(p, 1.9, 6.4, 8.6, 2, 'primDark'); break;
    case 'suit': shirtV(p, '#f7f5f0'); tie(p, 'acc', 4.8); lapels(p, 'prim'); buttons(p, 0.6, 6.4, 7.8, 2, 'primDark'); p.poly([-4.8, 3.2, -3, 3, -3.4, 1.9, -4, 2.6, -4.5, 1.9], 'acc', { flat: true }); break;
    case 'tuxedo': shirtV(p, '#ffffff', 6.4); buttons(p, 0.2, 2.6, 5.2, 3, INK); lapels(p, 'trim', 6.4, 1.8); p.poly([0.2, 0.9, -1.9, -0.2, -1.9, 2, 0.2, 1, 2.1, 2, 2.1, -0.2], 'acc'); break;
    case 'uniform': p.poly([-2.4, -0.6, 0.2, 2, 2.4, -0.6, 3, 0.6, 0.3, 3.2, -3.4, 0.8], 'prim'); tie(p, 'sec', 6); buttons(p, 0.4, 6.8, 8.2, 2, GOLD); for (const x of [-4.8, 1.6]) { p.poly(box(x, 3.4, 2, 1.9), 'primDark'); p.ell(x + 1, 3.8, 0.24, 0.24, GOLD, { flat: true }); } p.poly(star(-3.8, 2.4, 1.15, 0.55), 'trim', { metal: true, flat: true }); epaulettes(p, 'primDark'); break;
    case 'admiral': p.poly([-2.2, -0.8, 2.2, -0.8, 2.4, 0.8, -2.6, 0.8], 'sec'); p.poly([-3, 1.2, 2.6, 1.2, 1.9, 9.4, -1.6, 9.4], 'prim'); buttons(p, -1.8, 2.4, 8.2, 4); buttons(p, 1.6, 2.4, 8.2, 4); epaulettes(p, GOLD); line(p, [-5.6, 1.6, -4, 4, -1.8, 3], 0.25, 0.25, GOLD, { flat: true }); break;
    case 'racing': p.poly([-2.4, -1.6, 2.4, -1.6, 2.8, 0.8, -2.8, 0.8], 'sec'); p.poly(box(-7.4, 3, 12, 2.2), 'sec', { on: 'prim', flat: true }); p.poly(box(-7.4, 5.4, 12, 0.5), 'trim', { on: 'prim', flat: true }); line(p, [0.3, 0.6, 0.4, 8.6], 0.2, 0.2, INK, { flat: true }); p.poly(box(-5, 3.4, 2.6, 1.3), INK, { flat: true }); for (let i = 0; i < 4; i++) p.poly(box(-5 + i * 0.65, 3.4 + (i % 2) * 0.65, 0.65, 0.65), '#ffffff', { flat: true }); p.ell(2, 1.9, 0.75, 0.6, '#ffd23a', { flat: true }); break;
    case 'overalls': crewneck(p, 'sec'); p.poly(smooth([-3.4, 3.6, 2.6, 3.4, 3.4, 9.4, -5.6, 9.4], 2), 'prim'); line(p, [-3.2, 4.2, -4.2, 0.4], 0.65, 0.65, 'prim'); line(p, [2.4, 4, 2.4, 0.4], 0.6, 0.6, 'prim'); for (const x of [-3, 2.2]) p.ell(x, 4.4, 0.55, 0.55, GOLD, { metal: true }); p.poly([-1.6, 5.6, 1.4, 5.5, 1.3, 8, -0.1, 8.6, -1.5, 8], 'primDark'); break;
    case 'scrubs': p.poly([-2.4, -0.6, 2.2, -0.6, 0.2, 3.6], 'skin'); line(p, [-2.5, -0.5, 0.2, 3.7, 2.3, -0.5], 0.35, 0.35, 'trim', { flat: true }); p.poly(box(-4.8, 4.2, 2.4, 2.4), 'primDark'); p.poly(box(-4.3, 2.9, 1.4, 1.9), W); p.cap(-3.6, 3.4, -3.6, 4.2, 0.16, 0.16, '#d8323c', { flat: true }); break;
    case 'hoodie': p.poly(smooth([-4.8, 0.8, -3.4, -1.8, 0, -1, 2.8, -1.8, 3.4, 0.6, 0.4, 1.8]), 'prim'); p.poly(smooth([-2.8, 0, 0.2, -0.8, 2.2, 0, 0.3, 1.2]), 'primDark', { flat: true }); for (const x of [-0.8, 1.2]) { line(p, [x, 1.2, x - 0.1, 4 + p.sw * 0.05], 0.2, 0.2, W, { flat: true }); p.ell(x - 0.1, 4.2, 0.3, 0.35, W, { flat: true }); } p.poly([-3.4, 6.2, 3, 6.1, 3.8, 8.4, -4.4, 8.6], 'primDark'); break;
    case 'tee': crewneck(p, 'trim'); break;
    case 'sweater': line(p, [-3, -0.6, 0, 0.6, 2.6, -0.6], 1, 0.9, 'prim'); for (let i = 0; i < 6; i++) p.cap(-5.6 + i * 1.8, 8, -5.6 + i * 1.8, 9, 0.12, 0.12, 'primDark', { flat: true }); break;
    case 'puffer': for (const y of [2.6, 4.8, 7]) line(p, [-7, y, 0, y + 0.5, 4.6, y], 0.2, 0.2, 'primDark', { flat: true, on: 'prim' }); line(p, [0.4, 0, 0.5, 9], 0.26, 0.26, 'trim', { flat: true }); p.poly(smooth([-3.2, 0.8, -3, -1.8, 0, -1.2, 2.6, -1.8, 3, 0.6]), 'prim'); break;
    case 'spacesuit': p.ell(-0.6, -0.2, 4.2, 1.4, 'steel', { metal: true }); p.poly(smooth([-3, 3, 2.6, 2.8, 2.8, 6.6, -3, 6.8], 2), 'steel'); for (const [x, c] of [[-1.8, '#e2483d'], [-0.2, '#ffd23a'], [1.4, '#4fd87a']] as const) p.ell(x, 4.2, 0.5, 0.5, c, { glow: true, flat: true }); p.poly(box(-2.2, 5.2, 3.8, 0.8), '#5a8fd0', { flat: true }); line(p, [-3, 5.6, -5.6, 7.4, -4.8, 9.4], 0.45, 0.45, 'trim'); p.poly(box(-7.6, 8, 12, 0.6), 'trim', { on: 'prim', flat: true }); break;
    case 'raincoat': p.poly(smooth([-4.6, 1, -3.4, -1.6, 0, -0.6, 2.8, -1.6, 3.4, 0.8, 0.4, 1.8]), 'prim'); line(p, [0.7, 1.4, 0.8, 9.6], 0.16, 0.16, 'primDark', { flat: true }); buttons(p, 0, 3, 8, 3, 'trim'); break;
    case 'bodysuit': p.poly([-5.6, 0.4, -2.4, 0.4, 0, 3.4, 2, 0.4, 3.4, 0.4, 3, 2, 0.1, 5.6, -5, 2.2], 'sec', { flat: true, on: 'prim' }); if ((s.emblem ?? 'none') === 'none') { p.ell(-0.6, 3.8, 2, 1.7, 'trim'); p.poly(star(-0.6, 3.8, 1.3, 0.55), 'primDark', { flat: true }); } break;
    case 'costume': p.poly(smooth([-3.6, 3, 0, 2, 2.8, 3, 3.6, 7, 0, 9.6, -3.8, 7.4]), 'light', { flat: true }); break;
    case 'gown': p.poly(smooth([-4, -0.8, 0.2, -0.8, 3.2, -0.8, 2.4, 1.6, 0.2, 2.4, -3.2, 1.8]), 'skin', { flat: true }); line(p, [-4.2, 1.4, -1.8, 2.6, 0.2, 1.9, 2, 2.4, 3.4, 1.2], 0.42, 0.42, 'trim'); p.poly(heart(0.2, 3.2, 0.9), 'acc'); for (const y of [5, 6.4]) { p.cap(-0.8, y, 1.2, y + 0.9, 0.14, 0.14, 'trim', { flat: true }); p.cap(1.2, y, -0.8, y + 0.9, 0.14, 0.14, 'trim', { flat: true }); } break;
    case 'skirt': p.poly([-2.4, -0.6, 0.2, 1.6, 2.4, -0.6, 3, 0.8, 0.3, 3, -3.4, 1], W); p.poly([0.2, 1.8, -2.4, 0.8, -2.2, 3.4], 'acc'); p.poly([0.2, 1.8, 2.6, 0.8, 2.4, 3.4], 'acc'); p.ell(0.2, 2, 0.7, 0.7, 'acc'); break;
    case 'sundress': p.poly(smooth([-4.4, -0.8, 0, -1, 3.4, -0.8, 2.6, 2.2, 0.2, 2.8, -3.6, 2.4]), 'skin', { flat: true }); line(p, [-3.4, 2.6, -3.8, -0.2], 0.4, 0.4, 'prim'); line(p, [2.4, 2.4, 2.3, -0.2], 0.4, 0.4, 'prim'); line(p, [-4, 2.5, 0.2, 3.1, 2.8, 2.3], 0.35, 0.35, 'trim', { flat: true }); break;
    case 'kimono': p.poly([-2.8, -0.6, 2.4, -0.6, 0.6, 4.4], 'light'); line(p, [2.6, -0.4, -0.4, 5.4], 0.75, 0.7, 'trim'); line(p, [-3, -0.4, 1.8, 6], 0.8, 0.8, 'trim'); p.poly(box(-7, 6, 11, 2.8), 'acc'); line(p, [-6.6, 7.4, 3.6, 7.4], 0.3, 0.3, 'trim', { flat: true }); break;
    case 'toga': p.poly([-0.6, -0.8, 4, -0.8, 4.4, 4.2, 2.8, 4.4], 'skin', { flat: true, on: 'prim' }); for (const k of [0, 1, 2]) line(p, [-5.4 + k * 1.6, 0.4, -1.4 + k * 1.4, 4.8, 3.6, 7.4 + k * 0.4], 0.16, 0.16, 'primDark', { flat: true, on: 'prim' }); line(p, [-1, -0.4, 1.4, 3, 4, 4.6], 0.5, 0.5, 'trim'); p.ell(-4.4, 0.8, 1, 1, GOLD, { metal: true }); break;
    case 'tunic': p.poly([-1.8, -0.6, 1.8, -0.6, 0.1, 3.4], 'light'); line(p, [-1.9, -0.5, 0.1, 3.5, 1.9, -0.5], 0.3, 0.3, 'trim', { flat: true }); for (const y of [0.8, 1.8]) p.cap(-1 + y * 0.2, y, 1 - y * 0.2, y + 0.5, 0.12, 0.12, 'leather', { flat: true }); break;
    case 'tank': p.poly(smooth([-3.6, -0.9, 0, -1, 2.8, -0.9, 1.8, 1.8, 0, 2.4, -2.6, 1.8]), 'skin', { flat: true }); line(p, [-3.2, -0.2, -2.4, 1.8, 0, 2.5, 1.7, 1.8, 2.4, -0.2], 0.28, 0.28, 'trim', { flat: true }); break;
    case 'pajamas': p.poly([-2.4, -0.6, 0.2, 2, 2.4, -0.6, 3.2, 0.8, 0.3, 3.4, -3.6, 1], 'trim'); line(p, [0.5, 2.8, 0.5, 9], 0.14, 0.14, 'primDark', { flat: true }); buttons(p, -0.2, 4, 8, 3, W); p.poly(box(-4.8, 3.8, 2, 1.9), 'primDark'); break;
    case 'hivis': p.poly([-2.4, -0.6, 2.2, -0.6, 1.2, 9.6, -0.8, 9.6], 'sec'); p.poly(box(-7.4, 5, 12, 1.5), '#e8edf2', { on: 'prim', flat: true }); for (const x of [-4.8, 2.6]) p.poly(box(x, -0.6, 1.1, 5.8), '#e8edf2', { on: 'prim', flat: true }); break;
  }
}

/** Cloth pattern over a colour already on the canvas. `area` = the painted region in chest space. */
export function drawPattern(p: Pen, kind: string, on: Col, c1: Col, c2: Col, area = { x0: -8, y0: -1, x1: 8, y1: 18 }, k = 1) {
  const o = { on, flat: true } as const, { x0, y0, x1, y1 } = area;
  const jit = (i: number) => (((Math.sin(i * 91.7 + (p.seed % 97)) * 43758.5) % 1) + 1) % 1;
  const each = (dx: number, dy: number, fn: (x: number, y: number, i: number) => void) => { let i = 0; for (let y = y0 + dy / 2, r = 0; y < y1; y += dy, r++) for (let x = x0 + (r % 2 ? dx / 2 : 0); x < x1; x += dx) fn(x, y, i++); };
  switch (kind) {
    case 'stripes': for (let x = x0 + 0.6; x < x1; x += 2 * k) p.cap(x, y0, x, y1, 0.34 * k, 0.34 * k, c1, o); break;
    case 'hoops': for (let y = y0 + 1.4; y < y1; y += 2.6 * k) p.poly(box(x0, y, x1 - x0, 1.25 * k), c1, o); break;
    case 'checks': for (let x = x0; x < x1; x += 2.4 * k) p.cap(x, y0, x, y1, 0.3 * k, 0.3 * k, c1, o); for (let y = y0 + 1; y < y1; y += 2.4 * k) p.cap(x0, y, x1, y, 0.3 * k, 0.3 * k, c1, o); for (let y = y0 + 2.2; y < y1; y += 2.4 * k) p.cap(x0, y, x1, y, 0.1, 0.1, c2, o); break;
    case 'dots': each(2.4 * k, 1.9 * k, (x, y) => p.ell(x, y, 0.5 * k, 0.5 * k, c1, o)); break;
    case 'stars': each(3.2 * k, 2.7 * k, (x, y, i) => p.poly(star(x, y, (0.75 + jit(i) * 0.3) * k, 0.32 * k), c1, o)); break;
    case 'hearts': each(3 * k, 2.6 * k, (x, y) => p.poly(heart(x, y, 0.75 * k), c1, o)); break;
    case 'petals': each(3.4 * k, 3 * k, (x, y) => { for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283; p.ell(x + Math.cos(t) * 0.62 * k, y + Math.sin(t) * 0.62 * k, 0.42 * k, 0.42 * k, c1, o); } p.ell(x, y, 0.34 * k, 0.34 * k, c2, o); }); break;
    case 'splatter': each(3 * k, 2.5 * k, (x, y, i) => { const q = jit(i), c = ['#e2483d', '#3f9fe0', '#ffd23a', '#5ac05a', c1][i % 5]; p.ell(x + q * 1.6 - 0.8, y + jit(i + 40) * 1.4 - 0.7, (0.4 + q * 0.6) * k, (0.36 + q * 0.5) * k, c, o); if (q > 0.5) p.cap(x + q, y, x + q, y + 1.2, 0.2, 0.26, c, o); }); break;
    case 'spots': case 'camo': each(3.1 * k, 2.4 * k, (x, y, i) => { const q = jit(i), a = jit(i + 9) - 0.5; p.poly(smooth([x - 1.2 * k, y + a, x - 0.2, y - (0.6 + q * 0.6) * k, x + (0.8 + q) * k, y - 0.2, x + 0.4, y + (0.5 + q * 0.6) * k], 3), kind === 'camo' && i % 2 ? c2 : c1, o); }); break;
    case 'patches': each(4.6 * k, 4 * k, (x, y, i) => { const a = jit(i) - 0.5; p.poly([x - 1.1, y - 1 + a, x + 1, y - 1.1 - a, x + 1.1, y + 1 + a * 0.4, x - 1, y + 1.1], i % 2 ? c2 : c1, o); for (const s of [-1, 1]) p.cap(x + s * 1.1, y - 0.3, x + s * 1.5, y + 0.2, 0.09, 0.09, W, o); }); break;
    case 'scales': each(1.9 * k, 1.35 * k, (x, y) => line(p, [x - 0.95 * k, y - 0.5 * k, x - 0.6 * k, y + 0.3 * k, x, y + 0.6 * k, x + 0.6 * k, y + 0.3 * k, x + 0.95 * k, y - 0.5 * k], 0.13, 0.13, c1, o)); break;
    case 'zigzag': for (let y = y0 + 1.6; y < y1; y += 2.6 * k) { const pts: number[] = []; for (let i = 0; x0 + i * 1.3 * k < x1 + 2; i++) pts.push(x0 + i * 1.3 * k, y + (i % 2 ? 0.7 : -0.7) * k); line(p, pts, 0.3, 0.3, c1, o); } break;
    case 'circuit': each(3.6 * k, 2.6 * k, (x, y, i) => { const q = jit(i) > 0.5 ? 1 : -1; line(p, [x - 1.6, y, x, y, x + 0.7, y + 0.8 * q, x + 1.9, y + 0.8 * q], 0.13, 0.13, c1, { ...o, glow: true }); p.ell(x - 1.6, y, 0.34, 0.34, c1, { ...o, glow: true }); }); break;
    case 'cracks': each(3.8 * k, 3 * k, (x, y, i) => { const a = jit(i) * 2 - 1; line(p, [x - 1.6, y - 1 * a, x - 0.4, y + 0.2, x + 0.5, y - 0.5 * a, x + 1.8, y + 1], 0.2, 0.1, c1, o); line(p, [x - 0.4, y + 0.2, x - 0.9, y + 1.5], 0.14, 0.06, c1, o); }); break;
    case 'bricks': for (let y = y0 + 1, r = 0; y < y1; y += 1.5 * k, r++) { p.cap(x0, y, x1, y, 0.12, 0.12, c1, o); for (let x = x0 + (r % 2 ? 1.4 : 0); x < x1; x += 2.8 * k) p.cap(x, y, x, y + 1.5 * k, 0.12, 0.12, c1, o); } break;
  }
}
void leaf;
