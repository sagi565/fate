// ============================================================================
// Procedural glyphs for the UI (skill icons, element icons, small UI marks).
// Shapes are vector paths on a 16x16 grid, painted smoothly at 6× with a soft
// top-left light, a rounded dark outline and (optionally) a lit rounded tile, so
// every glyph shares one consistent, crisp style at any UI scale.
// ============================================================================
import type { Element } from '@fate/shared';
import { ELEMENT_COLORS } from './format';

const N = 16;
type Draw = (g: CanvasRenderingContext2D) => void;
interface Glyph { a: Draw; b?: Draw; cut?: Draw }

const circle = (x: number, y: number, r: number): Draw => (g) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const poly = (...pts: number[]): Draw => (g) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
const rect = (x: number, y: number, w: number, h: number): Draw => (g) => g.fillRect(x, y, w, h);
const all = (...d: Draw[]): Draw => (g) => d.forEach((f) => f(g));
const star = (cx: number, cy: number, r1: number, r2: number, n = 5, rot = -Math.PI / 2): Draw => (g) => {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1; const a = rot + (i * Math.PI) / n; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  g.closePath(); g.fill();
};
const stroke = (w: number, ...pts: number[]): Draw => (g) => { g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };

export const GLYPHS: Record<string, Glyph> = {
  ball: { a: circle(8, 8, 6.2), b: all(poly(8, 5, 10.4, 6.8, 9.5, 9.6, 6.5, 9.6, 5.6, 6.8), rect(3, 9, 1.6, 2), rect(12, 9, 1.6, 2), rect(7, 13, 2, 1.5)) },
  orb: { a: circle(8, 8, 6), b: circle(6.5, 6.5, 2.6) },
  ring: { a: circle(8, 8, 6.5), cut: circle(8, 8, 3.2) },
  star: { a: star(8, 8.5, 7.2, 3.1), b: star(8, 8.5, 3, 1.4) },
  shuriken: { a: star(8, 8, 7.4, 2.2, 4, Math.PI / 4), cut: circle(8, 8, 1.4) },
  leaf: { a: (g) => { g.beginPath(); g.moveTo(2.5, 13.5); g.quadraticCurveTo(2, 3, 13.5, 2.5); g.quadraticCurveTo(13, 13, 2.5, 13.5); g.fill(); }, b: stroke(1, 3.5, 12.5, 11, 5) },
  flame: { a: (g) => { g.beginPath(); g.moveTo(8, 1.5); g.quadraticCurveTo(14, 8, 12.5, 11); g.quadraticCurveTo(11, 14.5, 8, 14.5); g.quadraticCurveTo(4, 14.5, 3.5, 11); g.quadraticCurveTo(3, 7, 6, 5); g.quadraticCurveTo(6, 8, 7.5, 8.5); g.quadraticCurveTo(7, 5, 8, 1.5); g.fill(); }, b: (g) => { g.beginPath(); g.moveTo(8.5, 7.5); g.quadraticCurveTo(11.5, 11, 10, 13); g.lineTo(6.5, 13); g.quadraticCurveTo(5.5, 11, 8.5, 7.5); g.fill(); } },
  bolt: { a: poly(10, 1, 3.5, 9, 7.5, 9, 5.5, 15, 12.5, 6.5, 8.5, 6.5, 10.5, 1) },
  drop: { a: (g) => { g.beginPath(); g.moveTo(8, 1.5); g.quadraticCurveTo(13.5, 8, 13, 10.5); g.arc(8, 10, 5, 0.1, Math.PI - 0.1); g.quadraticCurveTo(2.5, 8, 8, 1.5); g.fill(); }, b: circle(6, 10, 1.4) },
  wave: { a: (g) => { g.beginPath(); g.moveTo(1, 13); g.quadraticCurveTo(2, 4, 9, 3.5); g.quadraticCurveTo(14, 3.5, 14.5, 7.5); g.quadraticCurveTo(11, 5.5, 9.5, 8.5); g.quadraticCurveTo(12, 8, 13, 10); g.quadraticCurveTo(10, 14, 1, 13); g.fill(); } },
  crescent: { a: circle(8, 8, 6.5), cut: circle(11, 5.5, 5.5) },
  banana: { a: (g) => { g.beginPath(); g.moveTo(2, 4); g.quadraticCurveTo(3, 13.5, 14, 12); g.quadraticCurveTo(14, 14.5, 9, 14.5); g.quadraticCurveTo(1, 14, 2, 4); g.fill(); }, b: all(rect(1.5, 2.5, 2, 2.5), rect(13, 11, 2, 2)) },
  pan: { a: all(circle(6.5, 9.5, 5.2), poly(10, 6, 14.5, 1.5, 15.5, 2.5, 11, 7)), b: circle(6.5, 9.5, 3.2) },
  blade: { a: poly(14.5, 1.5, 15, 1, 15, 3.5, 6, 12.5, 3.5, 10), b: all(poly(2, 9, 7, 14, 6, 15, 1, 10), rect(1, 13, 3, 2.5)) },
  slash: { a: (g) => { g.beginPath(); g.arc(3, 13, 12, -1.45, -0.12); g.arc(3, 13, 8.5, -0.25, -1.3, true); g.closePath(); g.fill(); } },
  arrow: { a: all(stroke(1.6, 2.5, 13.5, 12, 4), poly(14.5, 1.5, 14, 7.5, 8.5, 2)), b: all(poly(1, 12, 4.5, 11.5, 4.5, 15, 3.5, 15), poly(4, 11, 4.5, 12, 1.5, 15, 1, 13.5)) },
  feather: { a: (g) => { g.beginPath(); g.moveTo(14.5, 1.5); g.quadraticCurveTo(14, 11, 4, 12.5); g.quadraticCurveTo(5, 3, 14.5, 1.5); g.fill(); }, b: stroke(1, 2, 14.5, 12, 4) },
  rock: { a: poly(3, 13.5, 1.5, 9, 4.5, 4, 10, 2.5, 14, 6, 14.5, 12, 11, 14) , b: poly(5, 5, 9.5, 3.5, 8, 7) },
  shard: { a: poly(8, 1, 12.5, 6, 10.5, 15, 5.5, 15, 3.5, 6), b: poly(8, 1, 8, 15, 5.5, 15, 3.5, 6) },
  spike: { a: all(poly(1, 15, 4, 3, 7, 15), poly(5, 15, 9, 1, 13, 15), poly(10, 15, 13, 6, 15.5, 15)) },
  wall: { a: rect(2, 3, 12, 11), b: all(rect(2, 6, 12, 1), rect(2, 10, 12, 1), rect(7, 3, 1, 3), rect(4, 7, 1, 3), rect(10, 7, 1, 3), rect(7, 11, 1, 3)) },
  coin: { a: circle(8, 8, 6.4), b: all(rect(7, 4, 2, 8), rect(5.5, 5, 5, 1.5), rect(5.5, 9.5, 5, 1.5)) },
  shop: { a: all(poly(3, 1.5, 13, 1.5, 15.2, 6.5, 0.8, 6.5), circle(2.6, 6.5, 1.8), circle(6.2, 6.5, 1.8), circle(9.8, 6.5, 1.8), circle(13.4, 6.5, 1.8), rect(2, 8.6, 1.6, 6), rect(12.4, 8.6, 1.6, 6), rect(1.4, 10.8, 13.2, 3.8)), b: all(poly(5.6, 1.5, 8, 1.5, 8, 6.5, 4.4, 6.5), poly(10.4, 1.5, 13, 1.5, 15.2, 6.5, 11.6, 6.5)) },
  crown: { a: poly(2, 13, 2, 5, 5, 8.5, 8, 3, 11, 8.5, 14, 5, 14, 13), b: all(rect(2, 11, 12, 2), circle(8, 3.2, 1.3)) },
  skull: { a: all(circle(8, 7, 5.8), rect(5, 10, 6, 4.5)), cut: all(rect(4.5, 6.5, 2.5, 2.5), rect(9, 6.5, 2.5, 2.5), rect(7, 11.5, 0.9, 3), rect(8.9, 11.5, 0.9, 3)) },
  note: { a: all((g) => { g.beginPath(); g.ellipse(5, 12, 3.3, 2.5, -0.4, 0, Math.PI * 2); g.fill(); }, rect(7, 2, 1.8, 10), poly(7, 2, 13.5, 4, 13.5, 7, 8.8, 5.2)) },
  tree: { a: all(circle(8, 6, 5.2), circle(4.5, 8.5, 3.2), circle(11.5, 8.5, 3.2)), b: rect(6.8, 10, 2.4, 5.5) },
  plant: { a: all((g) => { g.beginPath(); g.moveTo(8, 9); g.quadraticCurveTo(1, 9, 2, 3); g.quadraticCurveTo(8, 3, 8, 9); g.fill(); }, (g) => { g.beginPath(); g.moveTo(8, 8); g.quadraticCurveTo(15, 7, 14, 1.5); g.quadraticCurveTo(8, 2, 8, 8); g.fill(); }), b: rect(7.2, 7, 1.6, 8.5) },
  vine: { a: stroke(2.2, 3, 15, 4, 10, 9, 8, 10, 4, 6, 2), b: all(circle(4, 6, 2), circle(12, 11, 2)) },
  fist: { a: all(rect(3, 4, 10, 9), rect(2, 6, 1.5, 5)), b: all(rect(5.5, 4, 0.9, 4), rect(8, 4, 0.9, 4), rect(10.5, 4, 0.9, 4), rect(3, 8.5, 6, 1)) },
  card: { a: rect(3.5, 1.5, 9, 13), b: all(star(8, 8, 3.2, 1.4, 4, 0), rect(5, 3, 1.5, 1.5), rect(9.5, 11.5, 1.5, 1.5)) },
  book: { a: all(poly(1, 3.5, 7.4, 4.5, 7.4, 14, 1, 13), poly(8.6, 4.5, 15, 3.5, 15, 13, 8.6, 14)), b: all(poly(2.5, 5, 6.5, 5.8, 6.5, 6.8, 2.5, 6), poly(2.5, 7.6, 6.5, 8.4, 6.5, 9.4, 2.5, 8.6), poly(9.5, 5.8, 13.5, 5, 13.5, 6, 9.5, 6.8)) },
  anchor: { a: all(rect(7, 3, 2, 10), rect(4, 5.5, 8, 1.6), (g) => { g.lineWidth = 2; g.beginPath(); g.arc(8, 8, 5.5, 0.2, Math.PI - 0.2); g.stroke(); }), b: circle(8, 2.8, 1.6) },
  cloud: { a: all(circle(5, 10, 3.2), circle(8.5, 7.5, 4), circle(12, 10, 3), rect(5, 10, 7, 3.2)) },
  bubble: { a: circle(8, 8, 6.4), cut: circle(8, 8, 4.8), b: circle(6, 6, 1.3) },
  clone: { a: all(circle(8, 4.5, 3), poly(3, 15, 4, 9, 6, 7.5, 10, 7.5, 12, 9, 13, 15)) },
  beast: { a: all(circle(8, 10.5, 3.8), circle(3.5, 6.5, 1.9), circle(6.5, 3.5, 1.9), circle(9.8, 3.5, 1.9), circle(12.6, 6.5, 1.9)) },
  wing: { a: (g) => { g.beginPath(); g.moveTo(2, 13); g.quadraticCurveTo(2, 3, 14.5, 2); g.quadraticCurveTo(12, 6, 13, 6.5); g.quadraticCurveTo(10, 9, 11, 9.5); g.quadraticCurveTo(7, 12, 2, 13); g.fill(); } },
  food: { a: all(circle(8, 9.5, 5.5), rect(2.5, 9, 11, 3)), b: all(circle(6, 6.5, 1.3), circle(10, 7.5, 1.3), rect(2.5, 9, 11, 1.2)) },
  beam: { a: all(rect(1, 6, 14, 4)), b: rect(1, 7.2, 14, 1.6) },
  heart: { a: (g) => { g.beginPath(); g.moveTo(8, 14.5); g.bezierCurveTo(0, 9, 1, 2, 5, 2.5); g.quadraticCurveTo(7, 3, 8, 5); g.quadraticCurveTo(9, 3, 11, 2.5); g.bezierCurveTo(15, 2, 16, 9, 8, 14.5); g.fill(); }, b: circle(5, 5.5, 1.3) },
  shield: { a: (g) => { g.beginPath(); g.moveTo(2.5, 2.5); g.lineTo(13.5, 2.5); g.lineTo(13.5, 8); g.quadraticCurveTo(13, 13, 8, 15); g.quadraticCurveTo(3, 13, 2.5, 8); g.closePath(); g.fill(); }, b: rect(7.2, 2.5, 1.6, 12) },
  hammer: { a: all(rect(2.5, 1.5, 11, 6), rect(7, 7, 2, 8)), b: all(rect(2.5, 1.5, 2, 6), rect(11.5, 1.5, 2, 6), rect(7, 12.5, 2, 1)) },
  bird: { a: poly(0.8, 3, 5.6, 5, 8, 8, 10.4, 5, 15.2, 3, 12.6, 8.4, 9.6, 10.4, 10.4, 14.4, 8, 12.8, 5.6, 14.4, 6.4, 10.4, 3.4, 8.4), b: poly(8, 6.2, 9.4, 8.6, 8, 11, 6.6, 8.6) },
  web: { a: (g) => { g.lineWidth = 0.9; for (const r of [2.4, 4.6, 6.8]) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(8 + Math.cos(i * Math.PI / 4) * r, 8 + Math.sin(i * Math.PI / 4) * r); g.stroke(); } for (let i = 0; i < 4; i++) { const c = Math.cos(i * Math.PI / 4) * 7.4, d = Math.sin(i * Math.PI / 4) * 7.4; g.beginPath(); g.moveTo(8 - c, 8 - d); g.lineTo(8 + c, 8 + d); g.stroke(); } } },
  sword: { a: all(poly(8, 0.8, 9.6, 2.8, 9.6, 10.5, 6.4, 10.5, 6.4, 2.8)), b: all(rect(4, 10.5, 8, 1.8), rect(7, 12.3, 2, 3.2)) },
  lock: { a: all(rect(2.5, 7, 11, 8), (g) => { g.lineWidth = 2.2; g.beginPath(); g.arc(8, 6.5, 3.6, Math.PI, 0); g.lineTo(11.6, 7.5); g.moveTo(4.4, 7.5); g.lineTo(4.4, 6.5); g.stroke(); }), b: all(rect(7, 9.5, 2, 3.5)) },
  moon: { a: circle(8, 8, 6.5), cut: circle(4.5, 5.5, 5.2) },
  swirl: { a: (g) => { g.lineWidth = 2.2; g.beginPath(); for (let t = 0; t < 12; t += 0.2) { const r = 0.55 * t; g.lineTo(8 + Math.cos(t) * r, 8 + Math.sin(t) * r); } g.stroke(); } },
  keyboard: { a: rect(0.8, 3.8, 14.4, 8.6), cut: all(rect(2.6, 5.5, 1.7, 1.5), rect(5.6, 5.5, 1.7, 1.5), rect(8.6, 5.5, 1.7, 1.5), rect(11.6, 5.5, 1.7, 1.5), rect(4.4, 8.9, 7.2, 1.6)) },
  gear: { a: all(star(8, 8, 7.2, 5.4, 8, 0), circle(8, 8, 5.4)), cut: circle(8, 8, 2.2) },
  potion: { a: all(circle(8, 10, 5), rect(6.5, 2.5, 3, 4)), b: all((g) => { g.beginPath(); g.arc(8, 10, 4, 0.1, Math.PI - 0.1); g.fill(); }), cut: rect(7, 1, 2, 1.2) },
  scroll: { a: rect(3, 3, 10, 10), b: all(rect(2, 2, 12, 2), rect(2, 12, 12, 2), rect(5, 6, 6, 0.9), rect(5, 8.5, 5, 0.9)) },
  helmet: { a: all((g) => { g.beginPath(); g.arc(8, 9, 6, Math.PI, 0); g.fill(); }, rect(2, 9, 12, 4)), cut: rect(4.5, 9.5, 7, 1.6), b: rect(7.3, 2.5, 1.4, 6) },
  boots: { a: all(rect(4, 2, 5, 9), rect(4, 9, 9, 4.5)), b: rect(4, 11.5, 9.5, 2) },
  gloves: { a: all(rect(3.5, 5, 8, 8), rect(3.5, 2, 1.8, 4), rect(5.7, 1.5, 1.8, 4), rect(7.9, 1.5, 1.8, 4), rect(10.1, 2.5, 1.6, 4), poly(11, 9, 14.5, 6.5, 15, 8, 12, 11)), b: rect(3.5, 11.5, 8, 2) },
  armor: { a: poly(4, 2, 6, 2, 8, 4, 10, 2, 12, 2, 15, 5, 13, 7.5, 12, 7, 12, 14.5, 4, 14.5, 4, 7, 3, 7.5, 1, 5), b: rect(4, 10, 8, 1.4) },
  gem: { a: poly(4, 2.5, 12, 2.5, 15, 6, 8, 14.5, 1, 6), b: poly(4, 2.5, 8, 6, 1, 6) },
  bag: { a: all(circle(8, 10, 5.2), rect(5.5, 3, 5, 4)), b: rect(4.5, 5.5, 7, 1.2) },
  question: { a: all((g) => { g.lineWidth = 2.4; g.beginPath(); g.arc(8, 5.5, 3.5, Math.PI * 1.05, Math.PI * 0.45); g.lineTo(8, 10); g.stroke(); }, rect(6.8, 12, 2.4, 2.4)) },
  bang: { a: all(rect(6.6, 1.5, 2.8, 9), rect(6.6, 12, 2.8, 2.6)) },
  hourglass: { a: all(poly(3, 1.5, 13, 1.5, 8.6, 8, 13, 14.5, 3, 14.5, 7.4, 8)), b: all(poly(5, 13.5, 11, 13.5, 8, 10.5), rect(2.5, 1, 11, 1.5), rect(2.5, 14, 11, 1.5)) },
  home: { a: poly(8, 1.2, 15.2, 7.6, 13, 7.6, 13, 14.6, 3, 14.6, 3, 7.6, 0.8, 7.6), cut: rect(6.6, 9.6, 2.8, 5), b: rect(10.8, 2.2, 1.8, 3.6) },
  eye: { a: (g) => { g.beginPath(); g.moveTo(1, 8); g.quadraticCurveTo(8, 1, 15, 8); g.quadraticCurveTo(8, 15, 1, 8); g.fill(); }, b: circle(8, 8, 2.6), cut: circle(8, 8, 1) },
};

const ALIAS: Record<string, string> = {
  fireball: 'flame', seed: 'leaf', peel: 'banana', blade: 'blade', clone: 'clone', wave: 'wave',
  water: 'drop', fire: 'flame', earth: 'rock', wind: 'swirl', lightning: 'bolt', ice: 'shard', light: 'star',
  dark: 'moon', nature: 'leaf', void: 'ring', metal: 'gear', spirit: 'orb', none: 'orb',
  weapon: 'sword', accessory: 'gem', consumable: 'potion', material: 'gem', cosmetic: 'star',
};

function resolveGlyph(name: string): Glyph {
  const key = GLYPHS[name] ? name : (ALIAS[name] && GLYPHS[ALIAS[name]] ? ALIAS[name] : 'orb');
  return GLYPHS[key];
}

// ---- color helpers -----------------------------------------------------------
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a), y = hexToRgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export const lighten = (c: string, t: number) => mix(c, '#ffffff', t);
export const darken = (c: string, t: number) => mix(c, '#000000', t);
export function rgba(hex: string, a: number): string { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }

export interface GlyphPaint { primary: string; secondary?: string; outline?: string; bg?: string; bgEdge?: string; border?: string; scale?: number; pad?: number }

/** Texels per glyph cell: glyphs are drawn as smooth vector art at this resolution. */
const Q = 6;

/** Paints a glyph (optional framed background tile) as smooth, lit vector art. */
function paint(name: string, p: GlyphPaint): HTMLCanvasElement {
  const gl = resolveGlyph(name);
  const pad = p.pad ?? 0;
  const S = N + pad * 2;
  const c = document.createElement('canvas'); c.width = c.height = S * Q;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  if (p.bg) {
    g.save(); g.scale(Q, Q);
    const r = Math.min(4, S * 0.2);
    const fill = g.createLinearGradient(0, 0, S, S);
    fill.addColorStop(0, lighten(p.bg, 0.14)); fill.addColorStop(1, darken(p.bg, 0.38));
    g.beginPath(); g.roundRect(0.5, 0.5, S - 1, S - 1, r);
    g.fillStyle = fill; g.fill();
    const sheen = g.createLinearGradient(0, 0, 0, S * 0.5);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.fill();
    g.lineWidth = 1; g.strokeStyle = p.border ?? p.bgEdge ?? darken(p.bg, 0.5); g.stroke();
    g.restore();
  }
  // the glyph body on its own layer
  const sh = document.createElement('canvas'); sh.width = sh.height = N * Q;
  const sg = sh.getContext('2d')!;
  sg.scale(Q, Q);
  const sec = p.secondary ?? lighten(p.primary, 0.45);
  sg.fillStyle = sg.strokeStyle = p.primary; gl.a(sg);
  if (gl.b) { sg.fillStyle = sg.strokeStyle = sec; gl.b(sg); }
  if (gl.cut) { sg.globalCompositeOperation = 'destination-out'; sg.fillStyle = sg.strokeStyle = '#000'; gl.cut(sg); }
  // soft top-left light / bottom-right shade
  sg.globalCompositeOperation = 'source-atop';
  const lit = sg.createLinearGradient(1, 1, N - 1, N - 1);
  lit.addColorStop(0, 'rgba(255,255,255,0.38)'); lit.addColorStop(0.42, 'rgba(255,255,255,0)');
  lit.addColorStop(0.62, 'rgba(0,0,0,0)'); lit.addColorStop(1, 'rgba(0,0,0,0.34)');
  sg.fillStyle = lit; sg.fillRect(0, 0, N, N);
  // outline: the silhouette, tinted, stamped around in a ring
  const ol = document.createElement('canvas'); ol.width = ol.height = N * Q;
  const og = ol.getContext('2d')!;
  og.drawImage(sh, 0, 0);
  og.globalCompositeOperation = 'source-in';
  og.fillStyle = p.outline ?? '#0b0a12'; og.fillRect(0, 0, N * Q, N * Q);
  const ow = 0.9 * Q;
  for (let i = 0; i < 16; i++) {
    const an = (i / 16) * Math.PI * 2;
    g.drawImage(ol, pad * Q + Math.cos(an) * ow, pad * Q + Math.sin(an) * ow);
  }
  g.drawImage(sh, pad * Q, pad * Q);
  return c;
}

const urlCache = new Map<string, string>();
export function glyphUrl(name: string, p: GlyphPaint): string {
  const key = name + '|' + JSON.stringify(p);
  let u = urlCache.get(key);
  if (!u) { u = paint(name, p).toDataURL(); urlCache.set(key, u); }
  return u;
}

/** <img> of a glyph, scaled by CSS. */
export function glyphImg(name: string, color: string, cls = 'f-glyph', secondary?: string): HTMLImageElement {
  const img = document.createElement('img');
  img.className = cls; img.alt = ''; img.draggable = false;
  img.src = glyphUrl(name, { primary: color, secondary });
  return img;
}

export function elementIcon(e: Element | string): string {
  return glyphUrl(ALIAS[e] ?? 'orb', { primary: ELEMENT_COLORS[e as Element] ?? '#b8b2c4' });
}

/** A bare outlined glyph as a canvas (N cells wide at `GLYPH_Q` texels each), for painters that compose their own scene. */
export const GLYPH_Q = Q;
const spriteCache = new Map<string, HTMLCanvasElement>();
export function glyphSprite(name: string, primary: string, secondary: string): HTMLCanvasElement {
  const key = `${name}|${primary}|${secondary}`;
  let c = spriteCache.get(key);
  if (!c) { c = paint(name, { primary, secondary, pad: 1 }); spriteCache.set(key, c); }
  return c;
}
