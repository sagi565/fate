// Small color toolkit for FX. Colors are 0xRRGGBB integers inside the engine.

export function hexToInt(hex: string | number | undefined, fallback = 0xffffff): number {
  if (typeof hex === 'number') return hex >>> 0;
  if (!hex) return fallback;
  let h = hex.trim().replace(/^#/, '').replace(/^0x/i, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);
  const v = parseInt(h, 16);
  return Number.isFinite(v) ? v : fallback;
}

export function toCss(c: number, a = 1): string {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}

export function mix(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

export const lighten = (c: number, t: number): number => mix(c, 0xffffff, t);
export const darken = (c: number, t: number): number => mix(c, 0x000000, t);

/** Perceived luminance 0..1 */
export function luma(c: number): number {
  return (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255;
}

/** Shift hue by `deg` degrees (HSV), keeps saturation/value. */
export function hueShift(c: number, deg: number): number {
  const [h, s, v] = rgbToHsv(c);
  return hsvToRgb((h + deg / 360 + 1) % 1, s, v);
}

/** Push saturation towards `s` (0..1) and value towards `v`. */
export function saturate(c: number, amount: number): number {
  const [h, s, v] = rgbToHsv(c);
  return hsvToRgb(h, Math.max(0, Math.min(1, s + amount)), v);
}

export function rgbToHsv(c: number): [number, number, number] {
  const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6; if (h < 0) h += 1;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

export function hsvToRgb(h: number, s: number, v: number): number {
  const i = Math.floor(h * 6), f = h * 6 - i;
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  let r = 0, g = 0, b = 0;
  switch (((i % 6) + 6) % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    default: r = v; g = p; b = q; break;
  }
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}

/** Element palette used for hit sparks, damage numbers and fallback styling. */
export interface ElementStyle { main: number; light: number; dark: number; number: number }

export const ELEMENT_STYLE: Record<string, ElementStyle> = {
  none:      { main: 0xffd7a0, light: 0xfff4e0, dark: 0xb0603a, number: 0xffc46a },
  fire:      { main: 0xff7a2a, light: 0xffd36a, dark: 0xb02a10, number: 0xff8a3c },
  water:     { main: 0x3aa8ff, light: 0xa8e4ff, dark: 0x1a4ab0, number: 0x5cc0ff },
  earth:     { main: 0xc8904a, light: 0xf0d09a, dark: 0x6a4420, number: 0xe0a860 },
  wind:      { main: 0x7ff0c0, light: 0xe0fff0, dark: 0x2a9a7a, number: 0x9ff5cf },
  lightning: { main: 0xffe23a, light: 0xffffc0, dark: 0xb08010, number: 0xfff060 },
  ice:       { main: 0x9ae8ff, light: 0xf0ffff, dark: 0x3a8ac0, number: 0xb8f0ff },
  light:     { main: 0xfff0a0, light: 0xffffff, dark: 0xc0a040, number: 0xfff6c8 },
  dark:      { main: 0x9a5aff, light: 0xd8b8ff, dark: 0x3a1a70, number: 0xc08aff },
  nature:    { main: 0x6ad84a, light: 0xc8ff9a, dark: 0x2a7a2a, number: 0x8ae860 },
  void:      { main: 0xd04aff, light: 0xf4b8ff, dark: 0x4a0a6a, number: 0xe07aff },
  metal:     { main: 0xc8d0dc, light: 0xffffff, dark: 0x5a6270, number: 0xd8e0ea },
  spirit:    { main: 0x8af0ff, light: 0xe8ffff, dark: 0x3a7ab0, number: 0xa8f4ff },
};

export function elementStyle(el: string | undefined): ElementStyle {
  return ELEMENT_STYLE[el ?? 'none'] ?? ELEMENT_STYLE.none;
}
