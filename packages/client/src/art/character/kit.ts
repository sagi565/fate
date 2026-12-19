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
  average: { leg: 8.6, torso: 8.2, sh: 4.7, waist: 3.7, hip: 4.0, limb: 1.45, upper: 3.8, fore: 3.6, headRx: 8.2, headRy: 7.5, headScale: 1.24 },
  slim:    { leg: 9.0, torso: 8.2, sh: 4.2, waist: 3.2, hip: 3.6, limb: 1.3, upper: 3.8, fore: 3.6, headRx: 8.0, headRy: 7.4, headScale: 1.22 },
  broad:   { leg: 8.4, torso: 8.6, sh: 6.0, waist: 4.9, hip: 4.9, limb: 1.85, upper: 4.0, fore: 3.8, headRx: 8.3, headRy: 7.5, headScale: 1.22 },
  small:   { leg: 7.0, torso: 7.2, sh: 4.1, waist: 3.4, hip: 3.7, limb: 1.35, upper: 3.3, fore: 3.1, headRx: 8.0, headRy: 7.4, headScale: 1.2 },
};

export interface Kit {
  mats: (Mat | null)[];
  id: Record<string, number>;
  body: BodyMetrics;
  seed: number;
  rim: RGB;
  glow: RGB;
  elem: RGB;
  /** Resolved design-v2 detail layer (never partial). */
  style: FullStyle;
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
  def('skin', skin, { flatten: 0.25, contrast: 0.8 });
  { const sk = mats[id.skin]!; sk.ramp[0] = mix(sk.ramp[0], [64, 34, 40], 0.55); sk.ramp[1] = mix(sk.ramp[1], adjust(skin, -0.12, -0.1), 0.4); }
  def('hair', hair, { spec: true, contrast: 1.05 });
  def('prim', prim, { flatten: 0.1 });
  def('sec', sec, { flatten: 0.1 });
  def('acc', acc, { spec: true });
  // darker variant of secondary for trousers so legs read separately from torso
  def('pants', mix(adjust(sec, -0.12, -0.05), [40, 36, 60], 0.25), { flatten: 0.1 });
  def('primDark', adjust(prim, -0.14, 0.02), {});
  def('light', mix(sec, [244, 238, 226], 0.78), { flatten: 0.2 });
  def('white', [240, 236, 228], { flatten: 0.3, contrast: 0.7 });
  def('ink', [34, 24, 44], { rim: false });
  // eyes: iris tinted by glow (or hair if glow is too pale)
  const irisBase = style.eyeColor ? hexToRgb(style.eyeColor) : luminance(glow) > 0.78 ? mix(hair, [60, 120, 200], 0.4) : glow;
  def('iris', irisBase, { spec: true, rim: false });
  def('irisGlow', mix(style.eyeColor ? irisBase : glow, [255, 255, 255], 0.1), { emissive: true, bloom: false, rim: false, outline: false });
  def('tongue', [236, 110, 120], { rim: false, outline: false });
  def('eyeWhite', [250, 248, 244], { rim: false, contrast: 0.4 });
  def('mouth', mix(skin, [120, 30, 40], 0.65), { rim: false });
  def('blush', mix(skin, [255, 110, 130], 0.5), { rim: false });
  def('blushSoft', mix(skin, [255, 120, 150], 0.7), { rim: false, outline: false, alpha: 0.5, contrast: 0.5 });
  def('metal', mix([176, 186, 204], acc, 0.18), { spec: true, contrast: 1.25 });
  def('metalT', mix([170, 180, 196], prim, 0.45), { spec: true, contrast: 1.2 });
  def('gold', [236, 184, 64], { spec: true, contrast: 1.15 });
  def('leather', mix([112, 72, 48], sec, 0.15), {});
  def('wood', [150, 100, 60], {});
  def('straw', [236, 200, 110], { contrast: 0.9 });
  def('red', [206, 50, 56], {});
  def('leaf', mix([80, 170, 70], acc, 0.15), {});
  def('bone', [236, 226, 204], { contrast: 0.9 });
  def('fur', mix(sec, [230, 220, 200], 0.35), { flatten: 0.2, dither: true });
  def('glowE', glow, { emissive: true, rim: false, outline: false });
  def('elemE', mix(elem, [255, 255, 255], 0.25), { emissive: true, rim: false, outline: false });
  def('smear', mix(glow, [255, 255, 255], 0.65), { emissive: true, rim: false, outline: false, alpha: 0.85 });
  def('shadowStrip', mix(prim, [20, 10, 30], 0.6), {});
  // ---- design v2 materials
  const tint = style.hairTint ? hexToRgb(style.hairTint) : null;
  def('hairTip', tint ?? adjust(hair, 0.1), { spec: true, contrast: 1.05 });
  def('hairDark', adjust(hair, -0.1, 0.04), { contrast: 1 });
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
  def('scar', mix(skin, [255, 236, 220], 0.45), { rim: false, outline: false, contrast: 0.6 });
  def('skinDark', mix(adjust(skin, -0.22, 0.05), [60, 30, 40], 0.25), { rim: false, outline: false, contrast: 0.6 });
  def('tattoo', luminance(skin) > 0.45 ? mix(acc, [20, 20, 60], 0.35) : mix(acc, [255, 255, 255], 0.3), { rim: false, outline: false, contrast: 0.5 });
  def('gemE', mix(glow, acc, 0.3), { emissive: true, bloom: false, rim: false, spec: true });
  def('blushHot', mix(skin, [236, 40, 40], 0.75), { rim: false, contrast: 0.6 });
  def('beard', adjust(hair, -0.04), { contrast: 0.95 });
  def('stubble', mix(skin, adjust(hair, 0.02), 0.5), { rim: false, outline: false, flatten: 0.4, contrast: 0.6 });
  def('earIn', mix(skin, [255, 150, 170], 0.45), { rim: false, contrast: 0.7 });
  def('sole', [58, 44, 52], { contrast: 0.8 });
  def('strap', mix([100, 64, 40], acc, 0.2), {});
  def('steel', [182, 192, 210], { spec: true, contrast: 1.3 });
  def('felt', mix(prim, [30, 26, 40], 0.18), { flatten: 0.12 });

  return {
    mats, id, body: BODIES[app.bodyType] ?? BODIES.average,
    seed, style,
    rim: mix(glow, [255, 250, 236], 0.7),
    glow, elem,
  };
}
