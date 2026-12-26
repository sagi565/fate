// Small canvas kit for the Fate Card: colours, text that always fits, light and simple shapes.
import { hexToRgb, mix, lighten, darken, rgba } from '../core/icons';
import { rng, type Rng } from '../../art/core/rng';

export { hexToRgb, mix, lighten, darken, rgba, rng, type Rng };
export type G = CanvasRenderingContext2D;
export type Pt = [number, number];

export const CARD_W = 1080, CARD_H = 1920;
export const INK = '#07060c';
export const TITLE = "Cinzel, Georgia, 'Times New Roman', serif";
export const LABEL = "Fredoka, Nunito, 'Segoe UI', system-ui, sans-serif";
export const BODY = "Nunito, 'Segoe UI', system-ui, sans-serif";

export function layer(w: number, h: number, scale: number): { c: HTMLCanvasElement; g: G } {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.scale(scale, scale);
  return { c, g };
}

export const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
export const hexOr = (c: unknown, fallback: string): string => (isHex(c) ? c : fallback);
/** 0 black … 1 white, as the eye weighs it */
export function luma(c: string): number { const [r, g, b] = hexToRgb(c); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; }
/** The same hue, light enough to read on a dark ground. */
export function readable(c: string, min = 0.62): string { let o = c; for (let i = 0; i < 12 && luma(o) < min; i++) o = lighten(o, 0.12); return o; }

export function linear(g: G, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const l = g.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of stops) l.addColorStop(t, c); return l;
}
export function glow(g: G, x: number, y: number, r: number, color: string, a: number, sy = 1): void {
  if (a <= 0 || r <= 0) return;
  g.save(); g.translate(x, y); g.scale(1, sy);
  const l = g.createRadialGradient(0, 0, 0, 0, 0, r);
  l.addColorStop(0, rgba(color, a)); l.addColorStop(0.35, rgba(color, a * 0.5)); l.addColorStop(0.7, rgba(color, a * 0.12)); l.addColorStop(1, rgba(color, 0));
  g.fillStyle = l; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
}
export function poly(g: G, pts: Pt[], close = true): void {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath();
}
/** Four-pointed glint. */
export function sparkle(g: G, x: number, y: number, r: number, color: string, a: number): void {
  glow(g, x, y, r * 1.3, color, a * 0.5);
  g.save(); g.globalAlpha *= a; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x, y - r);
  const q = r * 0.09;
  g.quadraticCurveTo(x + q, y - q, x + r, y); g.quadraticCurveTo(x + q, y + q, x, y + r); g.quadraticCurveTo(x - q, y + q, x - r, y); g.quadraticCurveTo(x - q, y - q, x, y - r);
  g.fill(); g.restore();
}
export function starPath(g: G, x: number, y: number, r1: number, r2: number, n: number, rot = -Math.PI / 2): void {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath();
}
/** A jagged strike from (x, y) downwards. */
export function boltPath(R: Rng, x: number, y: number, len: number, lean: number, step = 46): Pt[] {
  const pts: Pt[] = [[x, y]];
  for (let d = 0; d < len;) { const s = step * (0.6 + R() * 0.8); d += s; x += lean * s + (R() - 0.5) * step * 1.7; y += s; pts.push([x, y]); }
  return pts;
}

/** Letter spacing in canvas is new; older browsers simply draw without it. */
export function spacing(g: G, px: number): void { if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = `${px}px`; }

export interface Fitted { text: string; size: number; sx: number; width: number }
/**
 * Fits one line into `maxW`: first a smaller size, then a slight squeeze, and only then an ellipsis.
 * `font(size)` gives the CSS font; it is left set on `g`.
 */
export function fit(g: G, text: string, font: (size: number) => string, max: number, min: number, maxW: number, squeeze = 0.8): Fitted {
  const at = (s: number, t = text) => { g.font = font(s); return g.measureText(t).width; };
  const w = at(max);
  let size = max, sx = 1, t = text;
  if (w > maxW) {
    size = Math.max(min, Math.floor((max * maxW) / w / squeeze));
    size = Math.min(max, size);
    while (size > min && at(size) * squeeze > maxW) size--; // letter spacing does not shrink with the size
    sx = Math.min(1, maxW / at(size));
    if (sx < squeeze) {
      sx = squeeze;
      while (t.length > 1 && at(size, `${t}…`) * sx > maxW) t = t.slice(0, -1).trimEnd();
      t += '…';
    }
  }
  return { text: t, size, sx, width: at(size, t) * sx };
}
/** Draws a fitted line; `paint` receives the context already scaled, with the text origin at (0, 0). */
export function put(g: G, f: Fitted, x: number, y: number, align: CanvasTextAlign, paint: (t: string) => void): void {
  g.save(); g.translate(x, y); g.scale(f.sx, 1); g.textAlign = align; g.textBaseline = 'alphabetic'; g.direction = 'ltr'; paint(f.text); g.restore();
}
/** Breaks words into at most `lines` lines of `maxW`; null when they do not fit. */
export function wrap(g: G, text: string, maxW: number, lines: number): string[] | null {
  const out: string[] = []; let cur = '';
  for (const w of text.split(/\s+/)) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width <= maxW) { cur = next; continue; }
    if (!cur || out.length >= lines - 1) return null;
    out.push(cur); cur = w;
    if (g.measureText(w).width > maxW) return null;
  }
  return cur ? [...out, cur] : out;
}
