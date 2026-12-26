// Hotbar pictures of the signature forms: each one is a tiny loop of the move itself, drawn on the
// same 20 x 20 stage as skillArt. Forms not listed here use the general scenes.
import type { SkillForm } from '@fate/shared';
import { darken, lighten, mix, rgba } from './icons';

type G = CanvasRenderingContext2D;
export interface FormTones { primary: string; secondary: string; glow: string; seed: number; glyph: string }
interface Pen {
  g: G; c: FormTones; hot: string; deep: string;
  /** Tapered stroke along a path: dark rim, colour, white heart. */
  stroke: (path: (u: number) => [number, number], w: number, a: number, from?: number, to?: number, shape?: (u: number) => number) => void;
  glow: (x: number, y: number, r: number, col: string, a: number) => void;
  oval: (x: number, y: number, rx: number, ry: number, w: number, col: string, a: number) => void;
  sprite: (x: number, y: number, size: number, rot?: number, a?: number) => void;
}
const TAU = Math.PI * 2;
const bump = (t: number): number => Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
const frac = (t: number): number => t - Math.floor(t);
const clamp = (t: number): number => Math.max(0, Math.min(1, t));
const out = (t: number): number => 1 - (1 - clamp(t)) ** 3;
const leaf = (u: number): number => Math.sin(Math.PI * u);
const head = (u: number): number => u;

/** A straight cut through (x, y), opening and closing over k = 0..1. */
function cut(p: Pen, x: number, y: number, ang: number, len: number, w: number, k: number): void {
  if (k <= 0 || k >= 1) return;
  const c = Math.cos(ang) * len / 2, d = Math.sin(ang) * len / 2;
  p.stroke((u) => [x - c + 2 * c * u, y - d + 2 * d * u], w, 1 - k * k, clamp((k - 0.45) * 1.8), out(k * 4), leaf);
}
const fistAt = (p: Pen, x: number, y: number, r: number, a = 1): void => {
  const { g } = p, skin = mix('#f2c49a', p.c.primary, 0.12);
  g.save(); g.globalAlpha *= a; g.translate(x, y); g.lineWidth = r * 0.2; g.strokeStyle = '#2a1420';
  const part = (px: number, py: number, w: number, h: number, q: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.roundRect(px * r, py * r, w * r, h * r, q * r); g.stroke(); g.fill(); };
  part(-1.35, -0.62, 0.62, 1.24, 0.14, lighten(p.c.primary, 0.1)); part(-0.85, -0.8, 1.2, 1.6, 0.4, skin);
  for (let i = 0; i < 4; i++) part(0.02, -0.9 + i * 0.45, 0.95 - Math.abs(i - 1.3) * 0.08, 0.45, 0.2, lighten(skin, 0.12 - i * 0.05));
  part(-0.35, 0.2, 0.95, 0.42, 0.2, lighten(skin, 0.16)); g.restore();
};

const DRAW: Partial<Record<SkillForm, (p: Pen, t: number) => void>> = {
  crossdash(p, t) { const k = t * 1.25; cut(p, 10, 10, 0.78, 21, 2.6, k); cut(p, 10, 10, -0.78, 21, 2.6, k - 0.12); cut(p, 10, 10, 0, 22, 3, k - 0.24); p.glow(10, 10, 7, p.hot, 0.8 * bump(t)); },
  iai(p, t) { cut(p, 10, 11, -0.12, 24, 1.7, t * 1.1); for (let i = 0; i < 4; i++) cut(p, 4 + i * 4, 10, i % 2 ? 1.1 : -1.1, 11, 1.4, (t - 0.32 - i * 0.05) * 2); p.glow(16, 9, 4, '#ffffff', bump(t * 3) * 0.9); },
  flurry(p, t) { for (let i = 0; i < 7; i++) cut(p, 5 + ((i * 5.3 + p.c.seed) % 10), 5 + ((i * 7.7) % 10), (i % 2 ? 1 : -1) * (0.3 + (i % 3) * 0.4), 16, 1.6, (frac(t + i / 7)) * 1.6); },
  flyslash(p, t) { const x = -3 + t * 21; for (let i = 3; i >= 0; i--) p.stroke((u) => { const a = u * 2 - 1; return [x - i * 2.4 + 3 - a * a * 5.5, 10 + a * 8 * (1 - i * 0.08)]; }, 3 - i * 0.4, (1 - i * 0.26) * Math.min(1, bump(t) * 2.4), 0, 1, leaf); },
  greatcut(p, t) { const k = out(t * 2.6), a0 = -2.5; p.stroke((u) => { const a = a0 + (0.95 - a0) * u * k; return [4 + Math.cos(a) * 13, 14 + Math.sin(a) * 13]; }, 5.4, t < 0.45 ? 1 : clamp(1 - (t - 0.45) * 2.2), Math.max(0, t - 0.3), 1, head); if (t > 0.3) { p.stroke((u) => [14 - u * 0.6, u * 20], 2.4 * (1 - t), 1.3 * (1 - t), 0, 1, leaf); p.oval(14, 18, 9 * out((t - 0.3) * 1.6), 2.2, 1.1, p.hot, 1 - t); } },
  phantom(p, t) {
    const { g } = p, b = 0.5 + 0.5 * bump(frac(t * 2)); p.glow(10, 9, 11, p.c.primary, 0.75);
    g.fillStyle = rgba(p.deep, 0.92); g.beginPath(); g.moveTo(3, 20); g.quadraticCurveTo(4, 12, 6.4, 10); g.quadraticCurveTo(5, 2.4, 10, 2); g.quadraticCurveTo(15, 2.4, 13.6, 10); g.quadraticCurveTo(16, 12, 17, 20); g.fill(); g.strokeStyle = rgba(p.c.glow, 0.7); g.lineWidth = 0.6; g.stroke();
        for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (0.55 + i * 0.5 + 0.12 * Math.sin(t * TAU + i)); p.stroke((u) => [10 + Math.cos(a) * (4.5 + u * 8), 11 + Math.sin(a) * (4.5 + u * 8)], 1.3, 0.95, 0, 1, (u) => 1 - u * 0.8); }
    for (const s of [-1, 1]) { p.glow(10 + s * 1.9, 7, 2.4, p.c.glow, b); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(10 + s * 0.5, 8); g.lineTo(10 + s * 3.3, 5.7); g.lineTo(10 + s * 2.8, 8.4); g.fill(); }
  },
  tornado(p, t) { for (let i = 0; i < 6; i++) { const v = i / 5, r = 2 + 6.4 * v, y = 18 - v * 15.5, a0 = t * TAU * 2 + i * 1.4, sw = Math.sin(t * TAU + v * 3) * 1.1 * v; p.stroke((u) => [10 + sw + Math.cos(a0 + u * 4.4) * r, y + Math.sin(a0 + u * 4.4) * r * 0.26], 1.9, 0.95, 0, 1, head); } },
  bigfist(p, t) { const { g } = p, k = t < 0.5 ? out(t * 2.4) : 1 - clamp((t - 0.7) / 0.3), x = -2 + k * 14.5; g.lineCap = 'butt'; for (const [w, c] of [[6.4, '#2a1420'], [5, p.c.primary], [1.3, lighten(p.c.primary, 0.45)]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-2, 13); g.lineTo(x, 10.4); g.stroke(); } if (t > 0.3 && t < 0.7) for (let i = 0; i < 2; i++) p.oval(x + 4 + i, 10, 1.4 + (t - 0.3) * 6, 4 + (t - 0.3) * 13, 1, p.hot, 1 - (t - 0.3) * 2.5); fistAt(p, x + 1, 10.2, 5.2); },
  fistrain(p, t) { for (let i = 0; i < 6; i++) { const k = frac(t * 2 + i / 6), y = 4 + ((i * 5.7) % 12), x = k * 15; p.stroke((u) => [x * u, 10 + (y - 10) * k * u], 2.2, 0.6 * bump(k), 0, 1, head); fistAt(p, x + 1, 10 + (y - 10) * k, 2.6 + k * 0.8, Math.min(1, bump(k) * 2)); } },
  uppercut(p, t) { const k = out(t * 1.7), y = 19 - k * 13, a = clamp((1 - t) * 3); p.stroke((u) => [10, 21 - (21 - y) * u], 6, 0.8 * a, 0, 1, head); for (let i = 0; i < 3; i++) p.oval(10, 18 - i * 4.4 * k, 3 + i * 2 + t * 3, 1.2 + i * 0.3, 0.9, p.hot, a * 0.8); p.g.save(); p.g.translate(10, y); p.g.rotate(-Math.PI / 2); fistAt(p, 0, 0, 4.4, a); p.g.restore(); },
  slam(p, t) { const k = clamp(t / 0.35), y = 1 + k * k * 11, q = clamp((t - 0.35) / 0.65); if (q > 0) { for (let i = 0; i < 2; i++) p.oval(10, 17, (5 + i * 3) * out(q * 1.4) * 1.3, 2.4 * out(q), 1.3, i ? p.c.glow : p.hot, 1 - q); for (let i = 0; i < 6; i++) { const s = i / 2.5 - 1; p.stroke((u) => [10 + s * (3 + 7 * out(q)) * (0.6 + 0.4 * u), 17 - bump(q) * 9 * (1 - Math.abs(s) * 0.4) * u], 1.8, 1 - q, 0, 1, (u) => 1 - u); } } fistAt(p, 10, y + 1, 4.8, t > 0.85 ? (1 - t) / 0.15 : 1); },
  kickarc(p, t) { const a = t * TAU * 1.5; for (let j = 0; j < 2; j++) p.stroke((u) => { const q = a + j * Math.PI - 2.6 * (1 - u); return [10 + Math.cos(q) * (7.6 - j), 10 + Math.sin(q) * (5.4 - j)]; }, 4, 0.95, 0, 1, head); p.glow(10, 10, 4, p.hot, 0.8); },
  onepunch(p, t) { const k = out(t * 1.8), w = 1 - t * t; for (let i = 0; i < 9; i++) { const a = -0.7 + (i / 8) * 1.4, s = frac(t * 2 + i * 0.37) * 0.5; p.stroke((u) => [5 + Math.cos(a) * 17 * k * (s + u * 0.5), 10 + Math.sin(a) * 17 * k * (s + u * 0.5)], 1.3, w, 0, 1, leaf); } for (let i = 0; i < 3; i++) p.oval(8 + i * 4 * k, 10, 1 + i * 0.7, (3 + i * 2.6) * k, 1, i ? p.c.glow : '#ffffff', w); fistAt(p, 3.8 + bump(t * 2) * 1.6, 10, 4.6); },
  megabeam(p, t) { const { g } = p, q = 0.85 + 0.15 * Math.sin(t * TAU * 4); for (const [w, c, a] of [[13, p.c.primary, 0.35], [8.6, p.c.primary, 0.95], [5.6, p.c.glow, 0.95], [2.8, '#ffffff', 1]] as const) { g.fillStyle = rgba(c, a); g.beginPath(); g.moveTo(2, 10); for (let i = 0; i <= 10; i++) g.lineTo(4 + i * 1.7, 10 - (w / 2) * q * (1 + 0.14 * Math.sin(i * 1.8 - t * TAU * 3)) * Math.min(1, 0.4 + i * 0.3)); for (let i = 10; i >= 0; i--) g.lineTo(4 + i * 1.7, 10 + (w / 2) * q * (1 + 0.14 * Math.sin(i * 1.6 - t * TAU * 3 + 2)) * Math.min(1, 0.4 + i * 0.3)); g.fill(); } for (let i = 0; i < 2; i++) { const x = 4 + frac(t * 2 + i / 2) * 15; p.oval(x, 10, 1.1, 5.8, 0.8, '#ffffff', 0.7); } p.glow(3.4, 10, 5.4, '#ffffff', 0.95); },
  orbthrust(p, t) { ball(p, 10, 10, 5.4 + 0.5 * bump(frac(t * 3)), t); for (let i = 0; i < 4; i++) { const a = t * TAU * 2 + i * 1.57; p.stroke((u) => [10 + Math.cos(a + u * 1.7) * (9.6 - u * 3), 10 + Math.sin(a + u * 1.7) * (9.6 - u * 3)], 1.3, 0.9, 0, 1, head); } },
  megaball(p, t) { const k = out(t * 1.7); ball(p, 10, 11.5 - k * 2, 2 + 6 * k, t); for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 12 * (1 - frac(t * 2 + i / 6)); p.glow(10 + Math.cos(a) * r, 10 + Math.sin(a) * r, 1.6, p.hot, 0.8); } },
  disc(p, t) { const { g } = p; g.save(); g.translate(10, 10); g.rotate(-0.35); p.glow(0, 0, 9, p.c.primary, 0.8); g.scale(1, 0.42); g.rotate(t * TAU * 2); g.fillStyle = p.c.glow; g.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 6.6 : 9.4, a = (i / 24) * TAU + (i % 2 ? 0 : 0.16); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = p.deep; g.beginPath(); g.arc(0, 0, 5.4, 0, TAU); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.1; g.stroke(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(i * 2.1) * 5, Math.sin(i * 2.1) * 5); g.stroke(); } g.restore(); },
  breath(p, t) { const { g } = p; for (const [c, z] of [[darken(p.c.primary, 0.15), 1], [p.c.primary, 0.72], [p.hot, 0.38]] as const) for (let i = 0; i < 11; i++) { const u = frac(t * 2 + i / 11), r = (0.9 + 4.4 * u) * z; g.fillStyle = rgba(c, 0.9 * (1 - u * u)); g.beginPath(); g.arc(1.5 + u * 17, 10 + Math.sin(i * 12.9) * 5 * u, r, 0, TAU); g.fill(); } },
  dome(p, t) { const { g } = p, r = 8.6 * out(t * 3) * (t > 0.88 ? 1 + (t - 0.88) * 2 : 1), a = t > 0.88 ? (1 - t) / 0.12 : 1; g.fillStyle = rgba(p.c.primary, 0.42 * a); g.beginPath(); g.arc(10, 10, r, 0, TAU); g.fill(); p.oval(10, 10, r, r, 1.4, p.c.glow, a); for (let i = 0; i < 2; i++) p.oval(10, 10, Math.abs(Math.cos(t * 3 + i * 1.4)) * r, r, 0.6, p.hot, 0.7 * a); p.oval(10, 12, r * 0.97, r * 0.24, 0.8, p.hot, 0.8 * a); for (let i = 0; i < 3; i++) cut(p, 7 + i * 3, 9 + (i % 2) * 3, i % 2 ? 0.8 : -0.8, 10, 1.3, (t - 0.32 - i * 0.12) * 2.6); p.g.strokeStyle = rgba('#ffffff', 0.9 * a); p.g.lineWidth = 1; p.g.beginPath(); p.g.arc(10, 10, r * 0.78, -2.4, -1.6); p.g.stroke(); },
  skybolt(p, t) { const { g } = p, k = frac(t * 2), a = k < 0.6 ? 1 : (1 - k) / 0.4, s = Math.floor(t * 2) * 3; g.lineJoin = 'miter'; const pts = [[12 - s, -1], [8, 6.6], [11.4, 7.6], [7.4 + s * 0.4, 13], [10.6, 13.4], [10, 18]]; for (const [w, c] of [[4.4, p.c.primary], [2.4, p.c.glow], [1, '#ffffff']] as const) { g.strokeStyle = rgba(c, a); g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } p.glow(10, 18, 8, p.hot, a); p.oval(10, 17.6, 2 + k * 8, 0.8 + k * 1.8, 1, p.hot, 1 - k); },
  meteor(p, t) { const { g } = p, k = clamp(t / 0.6), x = 20 - k * 10, y = -4 + k * 19; if (t < 0.6) { p.stroke((u) => [x + (1 - u) * 9, y - (1 - u) * 14], 8, 1, 0, 1, head); g.fillStyle = '#3c2a26'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + t * 5, r = i % 2 ? 3.4 : 4.2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); g.strokeStyle = p.hot; g.lineWidth = 0.7; g.stroke(); } else { const q = (t - 0.6) / 0.4; p.glow(10, 16, 13, p.hot, 1 - q); p.oval(10, 16, 10 * out(q), 3 * out(q), 1.6, p.c.glow, 1 - q); for (let i = 0; i < 7; i++) { const a = -Math.PI * (i + 0.5) / 7, r = 11 * out(q); p.stroke((u) => [10 + Math.cos(a) * r * (0.4 + u * 0.6), 16 + Math.sin(a) * r * (0.4 + u * 0.6)], 1.8, 1 - q, 0, 1, leaf); } } },
  spikes(p, t) { const { g } = p; for (let i = 0; i < 5; i++) { const k = out((t - i * 0.09) * 4) * (t > 0.85 ? (1 - t) / 0.15 : 1), x = 2.4 + i * 3.9, h = (8 + (i % 3) * 3 + i) * k; if (k <= 0) continue; for (const [w, c] of [[2.5, p.deep], [1.8, p.c.primary]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x - w, 20); g.lineTo(x + 1.6, 20 - h - (w > 2 ? 1 : 0)); g.lineTo(x + w, 20); g.fill(); } g.fillStyle = p.hot; g.beginPath(); g.moveTo(x - 0.4, 20); g.lineTo(x + 1.5, 20 - h * 0.92); g.lineTo(x + 0.5, 20); g.fill(); } p.glow(10, 20, 9, p.c.glow, 0.5); },
  grasp(p, t) { const k = 0.5 - 0.5 * Math.cos(t * TAU); p.glow(10, 10, 4 + k * 3, p.hot, 0.5 + k * 0.5); for (let i = 0; i < 5; i++) { const s = i / 2 - 1, bx = 10 + s * 5, tx = 10 + s * (8.6 - 7.4 * k); p.stroke((u) => [(1 - u) ** 2 * bx + 2 * u * (1 - u) * (bx + s * 4) + u * u * tx, (1 - u) ** 2 * 20 + 2 * u * (1 - u) * (5 - k) + u * u * (3 + k * 5 + Math.abs(s) * 2)], 2.6, 1, 0, 1, (u) => 1 - u * 0.5); } },
  vortex(p, t) { const { g } = p; for (let i = 0; i < 6; i++) { const a = t * TAU + (i / 6) * TAU; p.stroke((u) => { const r = 10.6 * (1 - u) + 2.8, q = a + u * 3; return [10 + Math.cos(q) * r, 10 + Math.sin(q) * r * 0.72]; }, 1.6, 0.95, 0, 1, head); } g.fillStyle = '#05030a'; g.beginPath(); g.arc(10, 10, 3.7, 0, TAU); g.fill(); p.oval(10, 10, 3.7, 3.7, 0.9, p.hot, 1); p.oval(10, 10, 7.4, 1.5, 0.9, p.c.glow, 0.9); },
  timestop(p, t) { const { g } = p, tick = Math.floor(t * 8) / 8; p.glow(10, 10, 11, p.c.primary, 0.7); g.fillStyle = rgba(p.deep, 0.85); g.beginPath(); g.arc(10, 10, 7.4, 0, TAU); g.fill(); p.oval(10, 10, 7.4, 7.4, 1.4, p.c.glow, 1); g.strokeStyle = p.hot; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.lineWidth = i % 3 ? 0.5 : 1; g.beginPath(); g.moveTo(10 + Math.cos(a) * 5.6, 10 + Math.sin(a) * 5.6); g.lineTo(10 + Math.cos(a) * 6.5, 10 + Math.sin(a) * 6.5); g.stroke(); } for (const [a, l, w] of [[tick * TAU - 1.57, 5, 0.9], [tick * 0.5 - 0.6, 3.2, 1.3]] as const) { g.lineWidth = w; g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(10, 10); g.lineTo(10 + Math.cos(a) * l, 10 + Math.sin(a) * l); g.stroke(); } },
  aura(p, t) { p.glow(10, 13, 11, p.c.primary, 0.9); for (let i = 0; i < 9; i++) { const s = i / 4 - 1, h = (18 - Math.abs(s) * 9) * (0.8 + 0.22 * Math.sin(t * TAU * 3 + i * 2.3)); p.stroke((u) => [10 + s * (6 + u * 2.6) + Math.sin(u * 5 - t * TAU * 3 + i) * 0.7 * u, 20 - h * u], 3.6, 0.95, 0, 1, (u) => 1 - u); } p.sprite(10, 12, 9.5 + bump(frac(t * 2))); },
  dragon(p, t) {
    const { g } = p; p.glow(12, 9, 9, p.c.primary, 0.7);
    p.stroke((u) => [-2 + u * 15, 11 + Math.sin(u * 5.4 - t * TAU) * 3.6 * (1 - u * 0.5)], 4.8, 1, 0, 1, (u) => 0.3 + 0.7 * u); const y = 11 + Math.sin(5.4 - t * TAU) * 1.8, j = 0.5 + 0.6 * bump(frac(t * 2)); g.save(); g.translate(13, y);
    for (const [z, c] of [[1.16, p.deep], [1, p.c.primary]] as const) { g.save(); g.scale(z, z); g.fillStyle = c; g.beginPath(); g.moveTo(-2.4, -2.6); g.lineTo(1, -2.8); g.lineTo(3.2, -1.2); g.lineTo(6, -0.9 - j * 0.3); g.lineTo(5.6, 0.2 - j * 0.3); g.lineTo(0.6, 0.6); g.lineTo(5, 1.1 + j); g.lineTo(4.4, 2.1 + j); g.lineTo(-0.4, 2.7); g.lineTo(-2.6, 1.6); g.fill(); g.restore(); }
    g.strokeStyle = p.c.glow; g.lineWidth = 0.9; g.lineCap = 'round'; for (const h of [0, 1.3]) { g.beginPath(); g.moveTo(-0.6 - h, -2.6); g.lineTo(-4.4 - h, -5.6 + h); g.stroke(); } g.fillStyle = '#ffffff'; g.beginPath(); g.arc(1.4, -1.4, 0.75, 0, TAU); g.fill(); g.restore();
  },
  gunfire(p, t) { for (let i = 0; i < 4; i++) { const k = frac(t * 3 + i / 4), y = 6 + i * 2.6; p.stroke((u) => [4 + k * 20 - 6 * (1 - u), y], 1.2, 1, 0, 1, head); } const f = 1 - frac(t * 6); p.glow(4, 10, 6, '#ffd060', f); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; p.stroke((u) => [4 + Math.cos(a) * 6 * u * f, 10 + Math.sin(a) * 6 * u * f], 1.6, f, 0, 1, leaf); } },
  whip(p, t) { const L = 17 * bump(0.1 + t * 0.9); p.stroke((u) => [1.5 + L * u, 10 + Math.sin(u * 6.5 - t * 10) * 5 * u * (1 - u * 0.35)], 2.6, 1, 0, 1, (u) => 1 - u * 0.65); if (t > 0.32 && t < 0.66) { const k = (t - 0.32) / 0.34; p.glow(17, 10, 5, '#ffffff', 1 - k); for (let i = 0; i < 6; i++) { const a = i * 1.05; p.stroke((u) => [17 + Math.cos(a) * 5 * k * (0.4 + 0.6 * u), 10 + Math.sin(a) * 5 * k * (0.4 + 0.6 * u)], 1, 1 - k, 0, 1, leaf); } } },
  roar(p, t) { for (let i = 0; i < 4; i++) { const k = frac(t * 1.5 + i / 4), r = 3 + k * 15; p.stroke((u) => { const a = (u * 2 - 1) * 0.85; return [1.5 + Math.cos(a) * r, 10 + Math.sin(a) * r]; }, 2.3, bump(k), 0, 1, leaf); } p.glow(2, 10, 6, p.hot, 0.9); },
  wave(p, t) {
    const { g } = p, b = Math.sin(t * TAU) * 0.8, x = Math.sin(t * TAU + 1) * 0.8;
    for (const [z, c] of [[0, p.deep], [0.9, p.c.primary]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(-1, 20); g.quadraticCurveTo(4 + x, 16 + z, 7 + x, 7 + b + z); g.quadraticCurveTo(10 + x, 0.4 + b + z, 16.4 + x, 3.4 + b + z); g.quadraticCurveTo(19 + x, 6 + b, 17.4 + x, 9 + b); g.quadraticCurveTo(14.6 + x, 5.4 + b, 12.4 + x, 9.4 + b); g.quadraticCurveTo(11.6 + x, 16, 21, 20); g.fill(); }
    for (let i = 0; i < 3; i++) p.stroke((u) => [1 + i * 2.6 + u * (7.6 - i) + x, 19 - 12.5 * u ** 0.75 + b * u + i * 1.2], 0.8, 0.9, 0, 1, leaf);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { const q = i / 6; g.beginPath(); g.arc(9 + q * 8.6 + x, 3.6 - Math.sin(q * 2.6) * 1.6 + q * q * 5.6 + b, 1 + 0.4 * Math.sin(i * 2 + t * TAU), 0, TAU); g.fill(); }
  },
};

function ball(p: Pen, x: number, y: number, r: number, t: number): void {
  const { g } = p; p.glow(x, y, r * 1.9, p.c.primary, 0.9);
  const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, '#ffffff'); f.addColorStop(0.35, p.hot); f.addColorStop(0.75, p.c.primary); f.addColorStop(1, p.deep); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  for (let i = 0; i < 4; i++) { const a = t * TAU * (i % 2 ? 2 : -2) + i * 1.6, sq = 0.35 + (i % 3) * 0.25; p.stroke((u) => [x + Math.cos(a + u * 2.4) * r * 0.9, y + Math.sin(a + u * 2.4) * r * 0.9 * sq], r * 0.2, 0.9, 0, 1, head); }
  p.oval(x, y, r, r, 0.7, p.c.glow, 0.95);
}

/** Draw a form's loop at `t` (0..1). False when this form has no picture of its own. */
export function drawForm(g: G, form: SkillForm, c: FormTones, t: number, sprite: Pen['sprite']): boolean {
  const draw = DRAW[form];
  if (!draw) return false;
  const deep = darken(c.primary, 0.68), hot = lighten(c.glow, 0.45);
  draw({
    g, c, hot, deep, sprite,
    stroke(path, w, a, from = 0, to = 1, shape = leaf) {
      if (a <= 0.01 || to <= from) return;
      const n = 12, L: number[] = [], R: number[] = [], pts = Array.from({ length: n + 1 }, (_, i) => path(from + ((to - from) * i) / n));
      for (const [k, col, al] of [[1.35, deep, 0.75], [1, c.primary, 1], [0.62, c.glow, 1], [0.24, '#ffffff', 1]] as const) {
        L.length = R.length = 0;
        for (let i = 0; i <= n; i++) { const [x, y] = pts[i], [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[Math.min(n, i + 1)], l = Math.hypot(x1 - x0, y1 - y0) || 1, h = (w / 2) * k * Math.max(0.04, shape(i / n)); L.push(x - ((y1 - y0) / l) * h, y + ((x1 - x0) / l) * h); R.push(x + ((y1 - y0) / l) * h, y - ((x1 - x0) / l) * h); }
        g.fillStyle = rgba(col, Math.min(1, a) * al); g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(L[i * 2], L[i * 2 + 1]); for (let i = n; i >= 0; i--) g.lineTo(R[i * 2], R[i * 2 + 1]); g.fill();
      }
    },
    glow(x, y, r, col, a) { if (a <= 0.01 || r <= 0) return; const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, rgba(col, Math.min(1, a))); f.addColorStop(1, rgba(col, 0)); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); },
    oval(x, y, rx, ry, w, col, a) { if (a <= 0.01 || rx <= 0 || ry <= 0) return; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.lineWidth = w; g.strokeStyle = rgba(col, Math.min(1, a)); g.stroke(); },
  }, t);
  return true;
}
export const hasFormArt = (form: SkillForm | undefined): form is SkillForm => !!form && form in DRAW;
