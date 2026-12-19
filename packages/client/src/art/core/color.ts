// ---------------------------------------------------------------------------
// Color math for Fate's procedural pixel art.
// Ramps are hue-shifted the way a pixel artist would paint them: shadows slide
// toward cool violet/blue and gain saturation, highlights slide toward warm
// yellow and lose a bit of saturation. Never "just darker/lighter".
// ---------------------------------------------------------------------------

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  let h = (hex || '#ff00ff').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [255, 0, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360 / 360;
  s = clamp01(s); l = clamp01(l);
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
export function mixHex(a: string, b: string, t: number): string {
  return rgbToHex(mix(hexToRgb(a), hexToRgb(b), t));
}

/** Rotate hue `h` toward `target` by at most `amount` degrees along the short arc. */
function hueToward(h: number, target: number, amount: number): number {
  let d = ((target - h + 540) % 360) - 180;
  if (Math.abs(d) < amount) return target;
  return h + Math.sign(d) * amount;
}

export function adjust(c: RGB, dl: number, ds = 0, dh = 0): RGB {
  const [h, s, l] = rgbToHsl(c);
  return hslToRgb(h + dh, s + ds, l + dl);
}

export function luminance([r, g, b]: RGB): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Five-step painterly ramp: [outline, shadow, base, light, highlight].
 * `contrast` scales the lightness spread; `warm` how much highlights warm up.
 */
export function ramp(base: RGB | string, contrast = 1, warm = 1): RGB[] {
  const c = typeof base === 'string' ? hexToRgb(base) : base;
  const [h, s, l] = rgbToHsl(c);
  const shadowHue = 255; // cool violet
  const lightHue = 55;   // warm yellow
  // Keep very dark / very light bases from clipping into mud or paper.
  const L = clamp(l, 0.12, 0.86);
  const lowSat = s < 0.12; // greys: shift only a little so they stay neutral
  const hs = lowSat ? 0.35 : 1;
  const step = 0.13 * contrast;
  const out: RGB[] = [];
  const mk = (k: number): RGB => {
    if (k < 0) {
      const hh = hueToward(h, shadowHue, 14 * -k * hs);
      return hslToRgb(hh, s + (lowSat ? 0.04 : 0.08) * -k, L + step * k * (k === -2 ? 1.05 : 1));
    }
    if (k > 0) {
      const hh = hueToward(h, lightHue, 11 * k * hs * warm);
      return hslToRgb(hh, s - 0.05 * k, L + step * 0.85 * k);
    }
    return hslToRgb(h, s, L);
  };
  // outline = deeper than shadow, pulled toward a shared ink color
  const ink: RGB = [26, 16, 34];
  if (s < 0.3 || L > 0.72) {
    // pale / neutral colors: cool slate outline instead of muddy brown
    const coolOut = hslToRgb(hueToward(h, 250, 60 * (1 - s)), clamp(s * 0.6 + 0.12, 0, 0.45), clamp(L - 0.5, 0.14, 0.3));
    out.push(mix(coolOut, ink, 0.35));
  } else out.push(mix(mk(-2.4), ink, 0.45));
  out.push(mk(-1));
  out.push(mk(0));
  out.push(mk(1));
  out.push(mk(2));
  return out;
}

export function rgba([r, g, b]: RGB, a = 1): string {
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
}

/** Element signature colors (used for glows, auras, portal tints, ramps). */
export const ELEMENT_HEX: Record<string, string> = {
  none: '#c8d0e0', fire: '#ff6a2a', water: '#3aa0ff', earth: '#b08040', wind: '#6fe0b0',
  lightning: '#ffe04a', ice: '#9fe6ff', light: '#fff2a8', dark: '#8a4ad8', nature: '#5ad05a',
  void: '#b048ff', metal: '#c0ccd8', spirit: '#a8f0ff',
};

export const RANK_HEX: Record<string, string> = { E: '#8a8f98', D: '#6fae5b', C: '#4f9fd8', B: '#9a6be0', A: '#f0a030', S: '#ffd84a' };
