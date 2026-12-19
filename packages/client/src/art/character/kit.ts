// Materials + body metrics derived once per look.
import type { Appearance, Palette } from '@fate/shared';
import { Mat } from '../core/raster';
import { RGB, hexToRgb, mix, ramp, adjust, luminance, ELEMENT_HEX } from '../core/color';
import { hashStr } from '../core/rng';

export interface BodyMetrics {
  leg: number; torso: number; sh: number; waist: number; hip: number;
  limb: number; upper: number; fore: number; headRx: number; headRy: number;
}

export const BODIES: Record<Appearance['bodyType'], BodyMetrics> = {
  average: { leg: 11, torso: 10, sh: 5.4, waist: 4.3, hip: 4.6, limb: 1.8, upper: 4.8, fore: 4.6, headRx: 8.2, headRy: 7.5 },
  slim:    { leg: 11.5, torso: 10, sh: 4.8, waist: 3.7, hip: 4.0, limb: 1.55, upper: 4.8, fore: 4.6, headRx: 8.0, headRy: 7.4 },
  broad:   { leg: 10.5, torso: 10.5, sh: 7.0, waist: 5.8, hip: 5.6, limb: 2.3, upper: 5.0, fore: 4.8, headRx: 8.3, headRy: 7.5 },
  small:   { leg: 8.5, torso: 8.5, sh: 4.7, waist: 3.9, hip: 4.2, limb: 1.65, upper: 4.0, fore: 3.8, headRx: 8.0, headRy: 7.4 },
};

export interface Kit {
  mats: (Mat | null)[];
  id: Record<string, number>;
  body: BodyMetrics;
  seed: number;
  rim: RGB;
  glow: RGB;
  elem: RGB;
}

const add = (mats: (Mat | null)[], m: Mat) => { mats.push(m); return mats.length - 1; };

export function makeKit(app: Appearance, pal: Palette, elements: string[], seedStr: string): Kit {
  const mats: (Mat | null)[] = [null];
  const id: Record<string, number> = {};
  const P = (k: keyof Palette) => hexToRgb(pal[k] || '#888888');
  const elem = hexToRgb(ELEMENT_HEX[elements[0] ?? 'none'] ?? '#c8d0e0');
  const glow = P('glow');
  const skin = P('skin');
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
  const irisBase = luminance(glow) > 0.78 ? mix(hair, [60, 120, 200], 0.4) : glow;
  def('iris', irisBase, { spec: true, rim: false });
  def('irisGlow', mix(glow, [255, 255, 255], 0.1), { emissive: true, bloom: false, rim: false, outline: false });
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

  return {
    mats, id, body: BODIES[app.bodyType] ?? BODIES.average,
    seed: hashStr(seedStr),
    rim: mix(glow, [255, 250, 236], 0.7),
    glow, elem,
  };
}
