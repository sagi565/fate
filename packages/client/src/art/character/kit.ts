// Materials + body metrics derived once per look.
import type { Appearance, Palette } from '@fate/shared';
import { Mat } from '../core/raster';
import { RGB, hexToRgb, mix, ramp, adjust, luminance, ELEMENT_HEX } from '../core/color';
import { hashStr } from '../core/rng';
import { resolveStyle, FullStyle } from './style';

export interface BodyMetrics {
  leg: number; torso: number; sh: number; waist: number; hip: number;
  limb: number; upper: number; fore: number;
  /** head radii in HEAD-LOCAL units (the head is drawn scaled by headScale about S.hx/S.hy) */
  headRx: number; headRy: number;
  /** chibi head scale: everything drawn on the head (face, hair, headwear, mask) is scaled by this */
  headScale: number;
}

export const BODIES: Record<Appearance['bodyType'], BodyMetrics> = {
  // chibi adventure-MMO proportions: big head (~45% of the height), short compact body, short limbs
  average: { leg: 9.8, torso: 8.8, sh: 4.9, waist: 3.9, hip: 4.2, limb: 1.5, upper: 4.0, fore: 3.8, headRx: 8.2, headRy: 7.5, headScale: 1.12 },
  slim:    { leg: 10.2, torso: 8.8, sh: 4.4, waist: 3.4, hip: 3.8, limb: 1.35, upper: 4.0, fore: 3.8, headRx: 8.0, headRy: 7.4, headScale: 1.1 },
  broad:   { leg: 9.6, torso: 9.2, sh: 6.2, waist: 5.1, hip: 5.0, limb: 1.9, upper: 4.2, fore: 4.0, headRx: 8.3, headRy: 7.5, headScale: 1.1 },
  small:   { leg: 7.8, torso: 7.6, sh: 4.3, waist: 3.6, hip: 3.9, limb: 1.4, upper: 3.5, fore: 3.3, headRx: 8.0, headRy: 7.4, headScale: 1.08 },
};

export interface Kit {
  mats: (Mat | null)[];
  id: Record<string, number>;
  body: BodyMetrics;
  seed: number;
  rim: RGB;
  glow: RGB;
  elem: RGB;
  /** light tints of the painter: warm glow at skin shadow edges, cool bounce from the ground */
  flesh: RGB;
  bounce: RGB;
  /** Resolved design-v2 detail layer (never partial). */
  style: FullStyle;
}

/** Women are drawn with narrower shoulders, a waist and slimmer limbs in every build. */
function bodyOf(app: Appearance, st: FullStyle): BodyMetrics {
  const b = BODIES[app.bodyType] ?? BODIES.average;
  return st.gender === 'female' && !st.bodyTint ? { ...b, sh: b.sh * 0.9, waist: b.waist * 0.84, hip: b.hip * 1.02, limb: b.limb * 0.9 } : b;
}

const add = (mats: (Mat | null)[], m: Mat) => { mats.push(m); return mats.length - 1; };

export function makeKit(app: Appearance, pal: Palette, elements: string[], seedStr: string): Kit {
  const mats: (Mat | null)[] = [null];
  const id: Record<string, number> = {};
  const P = (k: keyof Palette) => hexToRgb(pal[k] || '#888888');
  const seed = hashStr(seedStr);
  const style = resolveStyle(app, pal, seed);
  const elem = hexToRgb(ELEMENT_HEX[elements[0] ?? 'none'] ?? '#c8d0e0');
  const glow = P('glow');
  const skin = style.bodyTint ? hexToRgb(style.bodyTint) : P('skin');
  const hair = P('hair');
  const prim = P('primary');
  const sec = P('secondary');
  const acc = P('accent');

  const def = (k: string, base: RGB | string, o: Partial<Mat> & { contrast?: number } = {}) => {
    id[k] = add(mats, { ...o, ramp: ramp(base, o.contrast ?? 1) });
  };
  def('skin', skin, { kind: 'skin', flatten: 0.25, contrast: 0.8 });
  { const sk = mats[id.skin]!; sk.ramp[0] = mix(sk.ramp[0], [64, 34, 40], 0.55); sk.ramp[1] = mix(sk.ramp[1], adjust(skin, -0.12, -0.1), 0.4); }
  def('hair', hair, { kind: 'hair', spec: true, contrast: 1.05 });
  def('prim', prim, { flatten: 0.1 });
  def('sec', sec, { flatten: 0.1 });
  def('acc', acc, { spec: true });
  if (style.hatTint) def('hat', hexToRgb(style.hatTint), { flatten: 0.1 });
  // darker variant of secondary for trousers so legs read separately from torso
  def('pants', style.pantsTint ? hexToRgb(style.pantsTint) : mix(adjust(sec, -0.12, -0.05), [40, 36, 60], 0.25), { flatten: 0.1 });
  def('primDark', adjust(prim, -0.14, 0.02), {});
  def('light', mix(sec, [244, 238, 226], 0.78), { flatten: 0.2 });
  def('white', [240, 236, 228], { flatten: 0.3, contrast: 0.7 });
  def('ink', [34, 24, 44], { flat: true, rim: false });
  // eyes: iris tinted by glow (or hair if glow is too pale)
  const irisBase = style.eyeColor ? hexToRgb(style.eyeColor) : luminance(glow) > 0.78 ? mix(hair, [60, 120, 200], 0.4) : glow;
  def('iris', irisBase, { flat: true, spec: true, rim: false });
  def('irisGlow', mix(style.eyeColor ? irisBase : glow, [255, 255, 255], 0.1), { emissive: true, bloom: false, rim: false, outline: false });
  def('tongue', [236, 110, 120], { flat: true, rim: false, outline: false });
  def('eyeWhite', [250, 248, 244], { flat: true, rim: false, contrast: 0.4 });
  def('mouth', mix(skin, [120, 30, 40], 0.65), { flat: true, rim: false });
  def('blush', mix(skin, [255, 110, 130], 0.5), { flat: true, rim: false });
  def('blushSoft', mix(skin, [255, 120, 150], 0.7), { rim: false, outline: false, alpha: 0.5, contrast: 0.5 });
  def('metal', mix([176, 186, 204], acc, 0.18), { kind: 'metal', spec: true, contrast: 1.25 });
  def('metalT', mix([170, 180, 196], prim, 0.45), { kind: 'metal', spec: true, contrast: 1.2 });
  def('gold', [236, 184, 64], { kind: 'metal', spec: true, contrast: 1.15 });
  def('leather', mix([112, 72, 48], sec, 0.15), { kind: 'leather' });
  def('wood', [150, 100, 60], { kind: 'leather' });
  def('straw', [236, 200, 110], { contrast: 0.9 });
  def('red', [206, 50, 56], {});
  def('leaf', mix([80, 170, 70], acc, 0.15), {});
  def('bone', [236, 226, 204], { contrast: 0.9 });
  def('fur', mix(sec, [230, 220, 200], 0.35), { kind: 'fur', flatten: 0.2, dither: true });
  def('glowE', glow, { emissive: true, rim: false, outline: false });
  def('elemE', mix(elem, [255, 255, 255], 0.25), { emissive: true, rim: false, outline: false });
  def('smear', mix(glow, [255, 255, 255], 0.65), { emissive: true, rim: false, outline: false, alpha: 0.85 });
  def('shadowStrip', mix(prim, [20, 10, 30], 0.6), {});
  // ---- design v2 materials
  const tint = style.hairTint ? hexToRgb(style.hairTint) : null;
  def('hairTip', tint ?? adjust(hair, 0.1), { kind: 'hair', spec: true, contrast: 1.05 });
  def('hairDark', adjust(hair, -0.1, 0.04), { kind: 'hair', contrast: 1 });
  def('hairGlow', mix(tint ?? hair, [255, 255, 255], 0.35), { emissive: true, rim: false, outline: false, alpha: 0.55 });
  def('hairFlick', mix(tint ?? glow, [255, 255, 240], 0.3), { emissive: true, rim: false, outline: false });
  const trimC = style.trim ? hexToRgb(style.trim) : acc;
  // keep the trim readable against the main cloth
  const trimV = Math.abs(luminance(trimC) - luminance(prim)) < 0.08 ? adjust(trimC, luminance(prim) > 0.5 ? -0.25 : 0.25) : trimC;
  def('trim', trimV, { spec: true, flatten: 0.15 });
  const embC = Math.abs(luminance(trimV) - luminance(prim)) > 0.18 ? trimV : luminance(prim) > 0.55 ? [44, 34, 60] as RGB : [246, 240, 226] as RGB;
  def('emblem', embC, { flatten: 0.3, contrast: 0.8 });
  def('emblemBg', luminance(prim) > 0.55 ? mix(prim, [255, 255, 255], 0.55) : mix(prim, [255, 255, 255], 0.8), { flatten: 0.4, contrast: 0.7 });
  def('under', mix(sec, [30, 30, 50], 0.35), { flatten: 0.15 });
  def('cloth', mix(sec, acc, 0.35), { flatten: 0.15 });
  def('scar', mix(skin, [255, 236, 220], 0.45), { flat: true, rim: false, outline: false, contrast: 0.6 });
  def('skinDark', mix(adjust(skin, -0.22, 0.05), [60, 30, 40], 0.25), { flat: true, rim: false, outline: false, contrast: 0.6 });
  def('tattoo', luminance(skin) > 0.45 ? mix(acc, [20, 20, 60], 0.35) : mix(acc, [255, 255, 255], 0.3), { flat: true, rim: false, outline: false, contrast: 0.5 });
  def('gemE', mix(glow, acc, 0.3), { emissive: true, bloom: false, rim: false, spec: true });
  def('blushHot', mix(skin, [236, 40, 40], 0.75), { flat: true, rim: false, contrast: 0.6 });
  def('beard', adjust(hair, -0.04), { kind: 'hair', contrast: 0.95 });
  def('stubble', mix(skin, adjust(hair, 0.02), 0.5), { flat: true, rim: false, outline: false, flatten: 0.4, contrast: 0.6 });
  def('earIn', mix(skin, [255, 150, 170], 0.45), { rim: false, contrast: 0.7 });
  def('sole', [58, 44, 52], { kind: 'leather', contrast: 0.8 });
  def('strap', mix([100, 64, 40], acc, 0.2), { kind: 'leather' });
  def('steel', [182, 192, 210], { kind: 'metal', spec: true, contrast: 1.3 });
  def('felt', mix(prim, [30, 26, 40], 0.18), { flatten: 0.12 });

  return {
    mats, id, body: bodyOf(app, style),
    seed, style,
    rim: mix(glow, [255, 250, 236], 0.7),
    glow, elem,
    // creature skins glow in their own hue, human ones toward red
    flesh: style.bodyTint ? adjust(skin, -0.06, 0.2) : mix(adjust(skin, -0.12, 0.25), [232, 84, 62], 0.55),
    bounce: mix([96, 116, 190], glow, 0.12),
  };
}
