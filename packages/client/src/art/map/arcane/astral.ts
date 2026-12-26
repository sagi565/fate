// ---------------------------------------------------------------------------
// Astral biome: the Observatory. White marble and gold adrift in a nebula:
// ring planets, drawn constellations, brass telescopes and a colossal orrery.
// ---------------------------------------------------------------------------
import { pnoise } from '../background';
import type { Theme } from '../theme';
import { X2D, RGB, Rng, LCtx, PCtx, TAU, WHITE, rgba, mix, adjust, hx, lin, glow, stamp, seedOf, mist, path, roundArch, tube, sparkle, light, over, rng } from './brush';

const GOLD = hx('#e2b256'), GOLDL = hx('#fff0b8'), GOLDD = hx('#8a5a24');

/** Lit sphere with soft bands, a crescent of shade and a thin atmosphere. */
function planet(x: X2D, R: Rng, cx: number, cy: number, r: number, col: RGB, band: RGB, bands: number, tilt: number, ring?: RGB): void {
  const ringHalf = (front: boolean) => { if (!ring) return; x.save(); x.translate(cx, cy); x.rotate(tilt); x.beginPath(); x.rect(-r * 3, front ? 0 : -r * 3, r * 6, r * 3); x.clip(); for (const [k, w, a] of [[2.12, 0.05, 0.4], [1.93, 0.16, 0.8], [1.7, 0.13, 0.55], [1.5, 0.11, 0.85], [1.37, 0.03, 0.4]]) { x.strokeStyle = lin(x, -r * k, 0, r * k, 0, [0, mix(ring, WHITE, 0.5), a], [0.6, ring, a], [1, adjust(ring, -0.25), a * 0.8]); x.lineWidth = r * w; x.beginPath(); x.ellipse(0, 0, r * k, r * k * 0.24, 0, 0, TAU); x.stroke(); } x.restore(); };
  glow(x, cx, cy, r * 1.7, mix(col, WHITE, 0.2), 0.35); ringHalf(false);
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = rgba(col); x.fill(); x.clip(); x.translate(cx, cy); x.rotate(tilt);
  for (let i = 0; i < bands; i++) { const y = -r + (2 * r * (i + 0.2 + R() * 0.6)) / bands, h = (r / bands) * (0.3 + R() * 0.7); x.fillStyle = rgba(i % 2 ? band : mix(col, WHITE, 0.35), 0.3 + R() * 0.35); x.beginPath(); x.moveTo(-r, y - h); x.bezierCurveTo(-r * 0.3, y - h + r * 0.1, r * 0.3, y - h + r * 0.1, r, y - h); x.lineTo(r, y + h); x.bezierCurveTo(r * 0.3, y + h + r * 0.1, -r * 0.3, y + h + r * 0.1, -r, y + h); x.fill(); }
  x.rotate(-tilt);
  const g = x.createRadialGradient(-r * 0.45, -r * 0.5, r * 0.1, -r * 0.2, -r * 0.2, r * 1.35); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(0.3, 'rgba(255,255,255,0.06)'); g.addColorStop(0.6, 'rgba(14,10,50,0.28)'); g.addColorStop(1, 'rgba(10,8,40,0.92)'); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2);
  x.restore(); ringHalf(true);
}
function constellation(x: X2D, pts: number[], links: number[], s: number, ox: number, oy: number, a: number): void {
  x.strokeStyle = `rgba(190,214,255,${a * 0.55})`; x.lineWidth = 0.55; x.beginPath(); for (let i = 0; i < links.length; i += 2) { const p = links[i] * 2, q = links[i + 1] * 2; x.moveTo(ox + pts[p] * s, oy + pts[p + 1] * s); x.lineTo(ox + pts[q] * s, oy + pts[q + 1] * s); } x.stroke();
  for (let i = 0; i < pts.length; i += 2) sparkle(x, ox + pts[i] * s, oy + pts[i + 1] * s, i % 6 ? 2.6 : 4.4, i % 4 ? hx('#d6e4ff') : hx('#ffe9b0'), a);
}

export function skyNebula(x: X2D, w: number, h: number, _t: Theme, seed: number): void {
  const R = rng(seed + 21);
  x.save(); x.globalCompositeOperation = 'lighter';
  // the nebula: a diagonal river of rose, violet and teal gas
  const at = (k: number) => [k * w, h * (0.74 - k * 0.58) + Math.sin(k * 7) * 24] as const;
  for (let i = 0; i < 90; i++) { const k = -0.1 + R() * 1.2, [cx, cy] = at(k), off = (R() + R() + R() - 1.5) * 95, r = 26 + R() * 74, c = Math.abs(off) < 26 ? R.pick(['#e07ab0', '#ffb08a', '#c070d8']) : R.pick(['#3a58c8', '#2a8ab8', '#6a40b8', '#8a48c0']); glow(x, cx + R() * 20, cy + off, r, hx(c), 0.1 + R() * 0.13, r * (0.45 + R() * 0.5)); }
  x.restore();
  // dust lanes
  for (let i = 0; i < 26; i++) { const k = R(), [cx, cy] = at(k), r = 16 + R() * 44; glow(x, cx, cy + (R() - 0.5) * 60, r, hx('#120e34'), 0.3, r * 0.3); }
  for (let i = 0; i < 260; i++) { const k = R(), [cx, cy] = at(k), y = cy + (R() + R() - 1) * 86, s = 0.25 + R() * 0.5; x.fillStyle = rgba(R.pick([WHITE, hx('#cfe0ff'), hx('#ffe0c0')]), 0.25 + R() * 0.6); x.beginPath(); x.arc(cx + R() * 30, y, s, 0, TAU); x.fill(); }
  for (let i = 0; i < 9; i++) sparkle(x, R() * w, R() * h * 0.6, 3 + R() * 5, R.pick([WHITE, hx('#ffe6b8'), hx('#bcd6ff')]), 0.85);
  planet(x, R, w * 0.79, h * 0.27, 37, hx('#e8a878'), hx('#a85a78'), 8, -0.34, hx('#f0d8a8'));
  planet(x, R, w * 0.17, h * 0.17, 12, hx('#7ab8e8'), hx('#4a70c8'), 5, 0.3); planet(x, R, w * 0.61, h * 0.1, 5, hx('#e8c0f0'), hx('#a070c0'), 3, 0);
  constellation(x, [0, 10, 14, 2, 30, 8, 42, 0, 36, 22, 20, 28, 52, 20], [0, 1, 1, 2, 2, 3, 2, 4, 4, 5, 5, 0, 4, 6], 2.1, w * 0.27, h * 0.07, 0.85);
  constellation(x, [0, 0, 10, 12, 24, 14, 34, 26, 48, 24, 20, 30], [0, 1, 1, 2, 2, 3, 3, 4, 2, 5], 1.7, w * 0.02, h * 0.36, 0.6);
}

// ------------------------------------------------------------------ architecture
function column(x: X2D, px: number, top: number, bot: number, w: number, col: RGB, lt: RGB, broken = false): void {
  x.fillStyle = tube(x, px - w / 2, px + w / 2, col, lt, 0.5);
  if (broken) { path(x, [px - w / 2, bot, px - w / 2, top + 6, px - w * 0.2, top, px + w * 0.1, top + 8, px + w / 2, top + 3, px + w / 2, bot]); x.fill(); } else x.fillRect(px - w / 2, top, w, bot - top);
  x.strokeStyle = rgba(adjust(col, -0.1), 0.5); x.lineWidth = 0.6; x.beginPath(); for (const k of [-0.25, 0, 0.25]) { x.moveTo(px + w * k, top + 8); x.lineTo(px + w * k, bot - 3); } x.stroke();
  x.fillStyle = tube(x, px - w * 0.75, px + w * 0.75, mix(col, lt, 0.12), lt, 0.6);
  if (!broken) { x.fillRect(px - w * 0.75, top - 3, w * 1.5, 4); x.beginPath(); x.moveTo(px - w * 0.72, top + 1); x.quadraticCurveTo(px - w * 0.5, top + 6, px - w * 0.5, top + 7); x.lineTo(px + w * 0.5, top + 7); x.quadraticCurveTo(px + w * 0.5, top + 6, px + w * 0.72, top + 1); x.fill(); x.fillStyle = rgba(GOLD, 0.85); x.fillRect(px - w * 0.52, top + 7, w * 1.04, 1.4); }
  x.fillStyle = tube(x, px - w * 0.75, px + w * 0.75, mix(col, lt, 0.12), lt, 0.6); x.fillRect(px - w * 0.72, bot - 4, w * 1.44, 5);
}
/** Observatory dome with an open slit, a brass telescope and gilded ribs; base centre at (0, by). */
function dome(x: X2D, by: number, r: number, col: RGB, lt: RGB, acc: RGB, tele = true): void {
  if (tele) { x.save(); x.translate(r * 0.1, by - r * 0.72); x.rotate(-0.72); x.fillStyle = lin(x, 0, -r * 0.13, 0, r * 0.13, [0, GOLDL], [0.35, mix(GOLD, col, 0.2)], [1, mix(GOLDD, col, 0.2)]); x.fillRect(0, -r * 0.1, r * 1.02, r * 0.2); x.fillRect(r * 0.92, -r * 0.14, r * 0.16, r * 0.28); x.restore(); }
  x.fillStyle = lin(x, -r, 0, r, 0, [0, mix(col, lt, 0.35)], [0.3, mix(col, lt, 0.12)], [1, adjust(col, -0.12)]); x.beginPath(); x.arc(0, by - r * 0.32, r, Math.PI, 0); x.closePath(); x.fill();
  x.fillStyle = rgba(adjust(col, -0.24)); x.beginPath(); x.moveTo(r * 0.04, by - r * 1.32); x.quadraticCurveTo(r * 0.52, by - r * 1.2, r * 0.62, by - r * 0.33); x.lineTo(r * 0.26, by - r * 0.33); x.quadraticCurveTo(r * 0.26, by - r, r * 0.04, by - r * 1.32); x.fill();
  x.strokeStyle = rgba(mix(GOLD, col, 0.15), 0.9); x.lineWidth = Math.max(0.6, r * 0.028); x.beginPath(); for (const k of [-0.75, -0.35]) { x.moveTo(0, by - r * 1.32); x.quadraticCurveTo(r * k * 1.05, by - r * 1.1, r * k * 1.18, by - r * 0.33); } x.stroke();
  x.fillStyle = lin(x, -r, 0, r, 0, [0, mix(col, lt, 0.45)], [0.3, mix(col, lt, 0.16)], [1, adjust(col, -0.1)]); x.fillRect(-r * 1.04, by - r * 0.36, r * 2.08, r * 0.38); x.fillStyle = rgba(GOLD); x.fillRect(-r * 1.08, by - r * 0.38, r * 2.16, r * 0.05);
  for (let i = -3; i <= 3; i++) { const wx = i * r * 0.27; glow(x, wx, by - r * 0.16, r * 0.17, acc, 0.4); x.beginPath(); roundArch(x, wx - r * 0.055, by - r * 0.27, r * 0.11, r * 0.22); x.fillStyle = rgba(mix(acc, WHITE, 0.3)); x.fill(); }
}
/** Floating rock keel below a terrace. */
function keel(x: X2D, R: Rng, y: number, hw: number, h: number, col: RGB, lt: RGB): void {
  const p = [-hw, y]; const n = 11; for (let i = 0; i <= n; i++) { const k = i / n; p.push(-hw + 2 * hw * k + (R() - 0.5) * hw * 0.08, y + 3 + h * Math.pow(Math.sin(k * Math.PI), 0.9) * (0.62 + R() * 0.42)); } p.push(hw, y);
  path(x, p); x.fillStyle = lin(x, -hw, y, hw * 0.6, y + h, [0, mix(col, lt, 0.4)], [0.4, col], [1, adjust(col, -0.14)]); x.fill();
  x.save(); x.clip(); for (let i = 0; i < 12; i++) { const kx = (R() - 0.5) * hw * 1.8; path(x, [kx, y, kx + hw * 0.2, y, kx * 0.7 + hw * 0.06, y + h * (0.4 + R() * 0.6)]); x.fillStyle = R() < 0.5 ? rgba(lt, 0.08) : rgba(adjust(col, -0.16), 0.3); x.fill(); } x.restore();
}

// ------------------------------------------------------------------ layers
function farIslands(c: LCtx, _seed: number): void {
  const { W, col, light: lt, acc } = c;
  for (const [f, y, s, t] of [[0.12, 196, 30, 1], [0.36, 252, 20, 0], [0.55, 168, 17, 0], [0.7, 238, 38, 1], [0.92, 214, 15, 0]]) stamp(c, W * f, s * 2.6, seedOf(c.R), (x, R) => {
    keel(x, R, y, s * 1.9, s * 1.7, col, lt); x.fillStyle = lin(x, -s * 2, 0, s * 2, 0, [0, mix(col, lt, 0.65)], [1, col]); x.fillRect(-s * 2, y - 2, s * 4, 4); x.fillStyle = rgba(GOLD, 0.8); x.fillRect(-s * 2, y + 1.6, s * 4, 0.9);
    dome(x, y - 1, s, mix(col, lt, 0.22), lt, acc, !!t); for (const k of [-1.65, -1.35, 1.35, 1.65]) column(x, s * k, y - s * 0.85, y - 1, s * 0.13, mix(col, lt, 0.2), lt);
  });
  mist(c, 300, 70, hx('#9a7ae0'), 0.3, 11); mist(c, 326, 40, hx('#6ac0f0'), 0.24, 10);
}

/** The colossal orrery and the broken colonnade that rings it. */
function orrery(c: LCtx, seed: number): void {
  const { x, W, H, col, light: lt, acc } = c;
  const ringP = (_x: X2D, cy: number, r: number, k: number, rot: number, w: number, half: 0 | 1 | 2) => { _x.save(); _x.translate(0, cy); _x.rotate(rot); const a0 = half === 0 ? 0 : half === 1 ? Math.PI : 0, a1 = half === 0 ? TAU : half === 1 ? TAU : Math.PI; for (const [ww, cc] of [[w + 1.4, mix(GOLDD, col, 0.45)], [w, mix(GOLD, col, 0.22)], [w * 0.35, mix(GOLDL, col, 0.12)]] as [number, RGB][]) { _x.strokeStyle = rgba(cc); _x.lineWidth = ww; _x.beginPath(); _x.ellipse(0, 0, r, r * k, 0, a0, a1); _x.stroke(); } _x.restore(); };
  stamp(c, W * 0.42, 170, 7, (_x, R) => {
    const cy = 186; ringP(_x, cy, 128, 0.3, -0.36, 3.4, 1); ringP(_x, cy, 98, 0.36, 0.42, 3, 1); ringP(_x, cy, 66, 0.4, -0.1, 2.6, 1);
    _x.fillStyle = tube(_x, -4, 4, mix(GOLD, col, 0.25), lt); _x.fillRect(-3.6, cy, 7.2, 150); 
    glow(_x, 0, cy, 88, hx('#ffd890'), 0.6); const g = _x.createRadialGradient(-7, cy - 8, 2, 0, cy, 24); g.addColorStop(0, '#fffdf0'); g.addColorStop(0.5, '#ffe09a'); g.addColorStop(1, '#f0a050'); _x.fillStyle = g; _x.beginPath(); _x.arc(0, cy, 23, 0, TAU); _x.fill();
    ringP(_x, cy, 66, 0.4, -0.1, 2.6, 2); ringP(_x, cy, 98, 0.36, 0.42, 3, 2); ringP(_x, cy, 128, 0.3, -0.36, 3.4, 2);
    planet(_x, R, -88, cy + 52, 11, hx('#6ab0e0'), hx('#3a68c0'), 5, 0.3); planet(_x, R, 80, cy + 48, 8, hx('#e08a70'), hx('#a04a60'), 4, 0.1); planet(_x, R, 57, cy + 10, 5.6, hx('#9ae0b8'), hx('#4a9a88'), 3, 0); planet(_x, R, 100, cy - 64, 9, hx('#d8a8f0'), hx('#8a58c0'), 4, -0.3, hx('#f0dcb0'));
  });
  // colonnade
  const B = 336, cols: [number, number, boolean][] = [[0.03, 204, false], [0.1, 204, false], [0.17, 204, false], [0.24, 262, true], [0.62, 246, true], [0.7, 190, false], [0.77, 190, false], [0.84, 190, false], [0.91, 228, true]];
  for (const [f, t, br] of cols) stamp(c, W * f, 14, 1, (_x) => column(_x, 0, t, B, 14, col, lt, br));
  for (const [a, b, t] of [[0.03, 0.17, 204], [0.7, 0.84, 190]]) stamp(c, W * a, W * (b - a) + 20, 1, (_x) => { const w = W * (b - a); _x.fillStyle = lin(_x, 0, t - 16, 0, t - 2, [0, mix(col, lt, 0.5)], [0.4, mix(col, lt, 0.15)], [1, adjust(col, -0.06)]); path(_x, [-13, t - 3, -13, t - 14, w + 13, t - 14, w + 13, t - 3]); _x.fill(); path(_x, [-17, t - 14, w / 2, t - 42, w + 17, t - 14]); _x.fill(); path(_x, [-5, t - 16, w / 2, t - 37, w + 5, t - 16]); _x.fillStyle = rgba(adjust(col, -0.12)); _x.fill(); glow(_x, w / 2, t - 23, 17, acc, 0.6); _x.strokeStyle = rgba(GOLD); _x.lineWidth = 1.1; _x.beginPath(); _x.arc(w / 2, t - 23, 5, 0, TAU); _x.stroke(); sparkle(_x, w / 2, t - 23, 5, GOLDL); _x.fillStyle = rgba(GOLD, 0.85); _x.fillRect(-13, t - 11, w + 26, 1.5); for (let i = 0; i < 6; i++) sparkle(_x, (w * (i + 0.5)) / 6, t - 6.6, 2.4, GOLDL, 0.8); });
  // no floor: everything rises out of a slow sea of star-lit cloud
  const n = pnoise(seed + 2, W, 4, 0.9), sea = x.createLinearGradient(0, 300, 0, H); sea.addColorStop(0, rgba(hx('#8a78d8'), 0)); sea.addColorStop(0.12, rgba(hx('#7466c4'), 0.85)); sea.addColorStop(0.3, rgba(hx('#5a4fae'))); sea.addColorStop(1, rgba(hx('#2c2874'))); x.fillStyle = sea; x.fillRect(0, 300, W, H - 300);
  for (let row = 0; row < 7; row++) for (let i = 0; i < 13; i++) { const px = ((i + c.R()) / 13) * W, y = 312 + row * 24 + n(px) * 14, rr = 34 + c.R() * 34, k = row / 7; stamp(c, px, rr, 1, (_x) => { glow(_x, 0, y + 7, rr, hx('#2e2878'), 0.3, 13); glow(_x, -5, y, rr * 0.85, mix(hx('#c8b8ff'), hx('#5a58c0'), k), 0.34, 9); }); }
  for (let i = 0; i < 40; i++) { const px = c.R() * W, y = 330 + c.R() * 170, s2 = 1.4 + c.R() * 2.4; stamp(c, px, 6, 1, (_x) => sparkle(_x, 0, y, s2, hx('#dfe6ff'), 0.6)); }
  mist(c, 318, 44, hx('#a88cf0'), 0.34, 10); mist(c, 334, 30, acc, 0.16, 9);
}

/** Near terrace: marble balustrade, urns of starlight and cloud pouring over the edge. */
function terrace(c: LCtx, _seed: number): void {
  const { x, W, H, col, light: lt, acc } = c, T = 312, B = 340, n = 40, s = W / n;
  for (const [f, r] of [[0.2, 34], [0.72, 27]]) stamp(c, W * f, r * 1.6, 1, (_x) => dome(_x, B, r, mix(col, lt, 0.05), lt, acc, true));
  for (let i = 0; i < n; i++) { const px = (i + 0.5) * s; x.beginPath(); x.moveTo(px - 2, B - 2); x.bezierCurveTo(px - 6, B - 9, px - 5, B - 15, px - 1.8, B - 19); x.lineTo(px - 2.6, T + 4); x.lineTo(px + 2.6, T + 4); x.lineTo(px + 1.8, B - 19); x.bezierCurveTo(px + 5, B - 15, px + 6, B - 9, px + 2, B - 2); x.closePath(); x.fillStyle = tube(x, px - 5, px + 5, col, lt, 0.4); x.fill(); }
  x.fillStyle = lin(x, 0, T - 2, 0, T + 5, [0, mix(col, lt, 0.42)], [0.5, col], [1, adjust(col, -0.06)]); x.fillRect(0, T - 1, W, 6); x.fillStyle = rgba(GOLD, 0.55); x.fillRect(0, T + 4.4, W, 1);
  x.fillStyle = lin(x, 0, B - 3, 0, B + 26, [0, mix(col, lt, 0.4)], [0.15, col], [1, adjust(col, -0.05)]); x.fillRect(0, B - 3, W, H - B + 3);
  for (let i = 0; i < 4; i++) stamp(c, (i * W) / 4 + 8, 40, 1, (_x) => { _x.fillStyle = tube(_x, -9, 9, col, lt, 0.4); _x.fillRect(-8.5, T - 5, 17, B - T + 5); _x.fillRect(-10.5, T - 8, 21, 4); _x.fillStyle = rgba(GOLD, 0.7); _x.fillRect(-10.5, T - 4.4, 21, 1.2); glow(_x, 0, T - 20, 26, acc, 0.5); _x.strokeStyle = rgba(mix(GOLD, col, 0.3)); _x.lineWidth = 1.2; for (const k of [1, 0.35]) { _x.beginPath(); _x.ellipse(0, T - 19, 9.5, 9.5 * k, k === 1 ? 0 : -0.4, 0, TAU); _x.stroke(); } _x.fillStyle = rgba(mix(acc, WHITE, 0.6)); _x.beginPath(); _x.arc(0, T - 19, 3, 0, TAU); _x.fill(); });
  mist(c, 350, 26, hx('#8a7ae8'), 0.34, 12); mist(c, 344, 18, hx('#bfe0ff'), 0.16, 10);
}
export const ASTRAL_LAYERS = { as_islands: farIslands, as_orrery: orrery, as_terrace: terrace };

// ------------------------------------------------------------------ props
const raw = { raw: true } as const;
export const ASTRAL_PROP_SIZE = { a_telescope: [72, 72], a_orrery: [70, 80], a_armillary: [42, 58], a_column: [30, 88], a_statue: [40, 78], a_banner: [30, 70], a_globe: [22, 30], a_lamp: [22, 52], a_scrolls: [22, 14], a_crystalball: [16, 20], a_starflower: [20, 18] } as const satisfies Record<string, readonly [number, number]>;
export type AstralProp = keyof typeof ASTRAL_PROP_SIZE;
export const ASTRAL_BIG: AstralProp[] = ['a_telescope', 'a_orrery', 'a_armillary', 'a_column', 'a_statue', 'a_banner', 'a_lamp', 'a_globe'];
const marble = (P: PCtx) => P.r.m('#dcdcf0', { contrast: 0.85 }), gold = (P: PCtx) => P.r.m('#dca848', { spec: true, contrast: 1.15 }), navy = (P: PCtx) => P.r.m('#3a3f86', { spec: true });
function hoop(x: X2D, cx: number, cy: number, r: number, k: number, rot: number, w: number, a0 = 0, a1 = TAU): void { x.save(); x.translate(cx, cy); x.rotate(rot); for (const [ww, c] of [[w + 1.3, '#3a2418'], [w, '#d8a448'], [w * 0.4, '#fff0b8']] as [number, string][]) { x.strokeStyle = c; x.lineWidth = ww; x.beginPath(); x.ellipse(0, 0, r, r * k, 0, a0, a1); x.stroke(); } x.restore(); }

export const ASTRAL_PROPS: Record<AstralProp, (P: PCtx) => void> = {
  a_telescope(P) {
    const { r, cx, by } = P, g = gold(P), nv = navy(P), mb = marble(P);
    r.poly([cx - 20, by, cx - 16, by - 5, cx + 12, by - 5, cx + 16, by], mb, raw); for (const [a, b] of [[-15, -3], [11, -1], [-2, -2]]) r.capsule(cx + a, by - 4, cx + b, by - 32, 1.8, 1.5, g, raw);
    r.ellipse(cx - 2, by - 33, 5.4, 5.4, g, raw);
    const A = -0.66, at = (d: number, o: number) => [cx - 2 + Math.cos(A) * d - Math.sin(A) * o, by - 37 + Math.sin(A) * d + Math.cos(A) * o] as const;
    const barrel = (d0: number, d1: number, w0: number, w1: number, m: number) => { const p = [at(d0, -w0), at(d1, -w1), at(d1, w1), at(d0, w0)].flat() as number[]; r.poly(p, m, raw); r.capsule(...at(d0, -w0 * 0.42), ...at(d1, -w1 * 0.42), 0.55, 0.55, m, { ...raw, clip: m, line: -1, bias: 0.4 }); };
    barrel(-27, -14, 2.8, 2.8, g); barrel(-15, 12, 5, 5.6, nv); barrel(10, 33, 6.6, 7.6, nv); for (const [d, w] of [[-15, 6], [10, 7.4], [31, 9]]) barrel(d, d + 3.6, w, w, g);
    over(P, (x) => { const [lx, ly] = at(35.2, 0); glow(x, lx, ly, 10, hx('#a8d8ff'), 0.8); x.save(); x.translate(lx, ly); x.rotate(A); x.fillStyle = '#d8f2ff'; x.beginPath(); x.ellipse(0, 0, 2, 7.6, 0, 0, TAU); x.fill(); x.restore(); for (const d of [-6, 2, 18, 25]) { const [sx, sy] = at(d, 1.4); sparkle(x, sx, sy, 2.4, GOLDL); } });
    light(P, cx + 25, by - 59, 26, '#a8d8ff', 0.1);
  },
  a_orrery(P) {
    const { r, R, cx, by } = P, g = gold(P), mb = marble(P), y = by - 48, s = seedOf(R);
    r.rect(cx - 16, by - 5, 32, 5, mb, raw); r.rect(cx - 12, by - 9, 24, 5, mb, raw); r.capsule(cx, by - 9, cx, y + 8, 2.2, 1.6, g, raw); r.ellipse(cx, by - 20, 4, 2.6, g, raw);
    over(P, (x) => { const q = rng(s); hoop(x, cx, y, 31, 0.3, -0.3, 1.5, Math.PI, TAU); hoop(x, cx, y, 23, 0.36, 0.4, 1.4, Math.PI, TAU); hoop(x, cx, y, 14, 0.42, -0.1, 1.2, Math.PI, TAU); glow(x, cx, y, 25, hx('#ffd888'), 0.75); const gr = x.createRadialGradient(cx - 2, y - 2.4, 0.5, cx, y, 7.4); gr.addColorStop(0, '#fffdf0'); gr.addColorStop(0.55, '#ffe09a'); gr.addColorStop(1, '#ee9a48'); x.fillStyle = gr; x.beginPath(); x.arc(cx, y, 7, 0, TAU); x.fill(); hoop(x, cx, y, 14, 0.42, -0.1, 1.2, 0, Math.PI); hoop(x, cx, y, 23, 0.36, 0.4, 1.4, 0, Math.PI); hoop(x, cx, y, 31, 0.3, -0.3, 1.5, 0, Math.PI); planet(x, q, cx - 24.6, y + 13.6, 4.8, hx('#6ab8ea'), hx('#3a68c0'), 4, 0.3); planet(x, q, cx + 17.4, y + 14, 3.8, hx('#ea9070'), hx('#a04a60'), 3, 0); planet(x, q, cx + 25.8, y - 14.6, 4.3, hx('#d8a8f0'), hx('#8a58c0'), 4, -0.3, hx('#f0dcb0')); });
    light(P, cx, y, 50, '#ffd890', 0.08);
  },
  a_armillary(P) {
    const { r, cx, by } = P, g = gold(P), mb = marble(P), nv = navy(P), y = by - 38;
    r.poly([cx - 13, by, cx - 11, by - 5, cx + 11, by - 5, cx + 13, by], mb, raw); r.poly([cx - 7, by - 5, cx - 3, by - 14, cx + 3, by - 14, cx + 7, by - 5], mb, raw); r.capsule(cx, by - 13, cx, by - 20, 1.8, 1.8, g, raw); r.ellipse(cx, y, 5, 5, nv, raw);
    over(P, (x) => { x.strokeStyle = '#3a2418'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx - 11.5, y + 13.5); x.lineTo(cx + 11.5, y - 13.5); x.stroke(); x.strokeStyle = '#ffe6a0'; x.lineWidth = 0.9; x.stroke(); hoop(x, cx, y, 17, 1, 0, 1.6); hoop(x, cx, y, 16.4, 0.3, -0.86, 1.6); hoop(x, cx, y, 16, 0.3, 0.4, 1.1); sparkle(x, cx - 1.4, y - 1.8, 3, WHITE); });
  },
  a_column(P) {
    const { r, R, cx, by } = P, mb = marble(P), g = gold(P), h = R() < 0.4 ? 50 + R() * 14 : 78;
    r.rect(cx - 12, by - 5, 24, 5, mb, raw); r.rect(cx - 10, by - 8, 20, 3.4, g, raw); 
    if (h === 78) { r.rect(cx - 7.4, by - 74, 14.8, 67, mb, raw); r.rect(cx - 9, by - 75, 18, 3, g, raw); r.poly([cx - 8, by - 75, cx - 12, by - 81, cx + 12, by - 81, cx + 8, by - 75], mb, raw); r.rect(cx - 13, by - 84, 26, 3.6, mb, raw); }
    else r.poly([cx - 7.4, by - 8, cx - 7.4, by - h + 5, cx - 3, by - h, cx + 1, by - h + 7, cx + 5, by - h + 2, cx + 7.4, by - h + 5, cx + 7.4, by - 8], mb, raw);
    for (const k of [-4.4, -0.6, 3.2]) r.line(cx + k, by - Math.min(h, 72) + 9, cx + k, by - 11, mb, 1, { raw: true, w: 0.7 });
    over(P, (x) => { x.save(); x.beginPath(); x.rect(cx - 7.2, by - h + 8, 14.4, h - 18); x.clip(); x.strokeStyle = '#d8a448'; x.lineWidth = 1.2; x.beginPath(); for (let k = 0; k < 5; k++) { x.moveTo(cx - 8, by - 12 - k * 16); x.quadraticCurveTo(cx, by - 14 - k * 16, cx + 8, by - 24 - k * 16); } x.stroke(); x.restore(); });
  },
  a_statue(P) {
    // the stargazer: robed astronomer lifting a star
    const { r, cx, by } = P, mb = marble(P), g = gold(P), nv = navy(P);
    r.rect(cx - 14, by - 6, 28, 6, mb, raw); r.rect(cx - 11, by - 17, 22, 12, nv, raw); r.rect(cx - 13, by - 19, 26, 3, g, raw);
    r.poly([cx - 8, by - 19, cx - 6.4, by - 34, cx - 5.4, by - 46, cx + 4.6, by - 46, cx + 6, by - 34, cx + 8, by - 19], mb, raw); for (const k of [-4, -0.6, 3]) r.line(cx + k, by - 38, cx + k * 1.3, by - 20, mb, 1, { raw: true, w: 0.6 });
    r.capsule(cx - 5, by - 44, cx - 9, by - 35, 2.3, 1.8, mb, raw); r.rect(cx - 13, by - 38, 7, 5.6, g, raw); r.capsule(cx + 4.4, by - 44, cx + 10, by - 55, 2.3, 1.7, mb, raw); r.capsule(cx + 10, by - 55, cx + 10.6, by - 62, 1.7, 1.4, mb, raw);
    r.ellipse(cx, by - 51, 4.2, 4.8, mb, raw); r.poly([cx - 6, by - 47, cx - 5, by - 56, cx, by - 58.6, cx + 4.4, by - 56, cx + 3.6, by - 53, cx - 2.6, by - 52, cx - 3, by - 46], mb, { ...raw, bias: -0.05 }); r.rect(cx - 6, by - 35, 12, 1.7, g, { ...raw, line: -1 });
    over(P, (x) => { x.lineJoin = 'round'; x.strokeStyle = '#4a3018'; x.lineWidth = 1; x.fillStyle = '#ffe9a0'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, q = i % 2 ? 2.7 : 6.4; x.lineTo(cx + 10.6 + Math.cos(a) * q, by - 68.6 + Math.sin(a) * q); } x.closePath(); x.stroke(); x.fill(); glow(x, cx + 10.6, by - 68.6, 9, hx('#fff2c0'), 0.9); emblem(x, cx, by - 11.4, 3.8); }); light(P, cx + 10.6, by - 68, 34, '#ffe6a0', 0.1);
  },
  a_banner(P) {
    const { r, cx, by } = P, g = gold(P), nv = navy(P), mb = marble(P);
    r.rect(cx - 8, by - 4, 16, 4, mb, raw); r.capsule(cx, by - 4, cx, by - 64, 1.3, 1.2, g, raw); r.capsule(cx - 11, by - 60, cx + 11, by - 60, 1.2, 1.2, g, raw); for (const k of [-11.4, 11.4]) r.ellipse(cx + k, by - 60, 2, 2, g, raw); r.ellipse(cx, by - 66, 2.4, 2.8, g, raw);
    r.poly([cx - 9.6, by - 58, cx + 9.6, by - 58, cx + 9.6, by - 24, cx, by - 15, cx - 9.6, by - 24], nv, raw);
    over(P, (x) => { x.strokeStyle = '#e6b858'; x.lineWidth = 1; path(x, [cx - 7.8, by - 56.4, cx + 7.8, by - 56.4, cx + 7.8, by - 25, cx, by - 17.8, cx - 7.8, by - 25]); x.stroke(); emblem(x, cx, by - 44, 5); constellation(x, [0, 0, 4, 3, 8, 1, 10, 6, 5, 8], [0, 1, 1, 2, 2, 3, 1, 4], 0.95, cx - 4.8, by - 33.5, 0.9); });
  },
  a_lamp(P) {
    const { r, cx, by } = P, g = gold(P), mb = marble(P); r.rect(cx - 7, by - 4, 14, 4, mb, raw); r.capsule(cx, by - 4, cx, by - 32, 1.6, 1.2, g, raw); r.ellipse(cx, by - 17, 2.6, 1.9, g, raw); r.poly([cx - 5, by - 36, cx + 5, by - 36, cx + 2, by - 31, cx - 2, by - 31], g, raw);
    over(P, (x) => { glow(x, cx, by - 42, 13, hx('#a8ccff'), 0.85); hoop(x, cx, by - 42, 7.4, 1, 0, 1); hoop(x, cx, by - 42, 7.2, 0.3, 0.5, 0.8); sparkle(x, cx, by - 42, 7.4, hx('#e4f0ff')); }); light(P, cx, by - 42, 38, '#a8c8ff', 0.1);
  },
  a_globe(P) {
    const { r, cx, by } = P, g = gold(P), nv = navy(P); r.poly([cx - 7, by, cx - 2, by - 4, cx + 2, by - 4, cx + 7, by], g, raw); r.capsule(cx, by - 3, cx, by - 8, 1.3, 1.3, g, raw); r.ellipse(cx, by - 17, 7.4, 7.4, nv, raw);
    over(P, (x) => { constellation(x, [0, 4, 3, 0, 7, 3, 9, 8, 4, 9], [0, 1, 1, 2, 2, 3, 2, 4], 0.95, cx - 4.4, by - 21.4, 0.95); hoop(x, cx, by - 17, 9, 1, 0, 1.1, Math.PI * 0.32, Math.PI * 1.45); });
  },
  a_scrolls(P) { const { r, by } = P, pp = r.m('#f0e2c0', { contrast: 0.8 }), nv = navy(P), g = gold(P); r.rect(2.6, by - 3.6, 12, 3.6, nv, raw); r.rect(3.6, by - 6.8, 11, 3.3, r.m('#8a3a5a'), raw); for (const [X, y, l] of [[9, 8.6, 9], [12, 2, 8]]) { r.capsule(X, by - y, X + l, by - y, 1.9, 1.9, pp, raw); r.rect(X + l * 0.42, by - y - 2, 1.5, 4, g, { ...raw, line: -1 }); } },
  a_crystalball(P) { const { r, cx, by } = P, g = gold(P); r.poly([cx - 5, by, cx - 2.6, by - 4, cx + 2.6, by - 4, cx + 5, by], g, raw); r.ellipse(cx, by - 4.4, 4, 1.4, g, raw); over(P, (x) => { const y = by - 10.4; glow(x, cx, y, 8, hx('#b090ff'), 0.8); const q = x.createRadialGradient(cx - 2, y - 2, 0.4, cx, y, 6); q.addColorStop(0, '#ffffff'); q.addColorStop(0.35, '#c8b8ff'); q.addColorStop(1, '#4a3aa8'); x.fillStyle = q; x.strokeStyle = '#241c50'; x.lineWidth = 0.7; x.beginPath(); x.arc(cx, y, 5.6, 0, TAU); x.fill(); x.stroke(); sparkle(x, cx + 1, y + 0.8, 3.4, hx('#ffe9b0')); }); light(P, cx, by - 10, 18, '#b090ff', 0.18); },
  a_starflower(P) {
    const { R, cx, by } = P, s = seedOf(R);
    over(P, (x) => { const q = rng(s); for (const dx of [-5.6, 0, 5.4]) { const h = 6 + q() * 7, X = cx + dx, l = (q() - 0.5) * 3; x.lineCap = 'round'; x.strokeStyle = '#2c4a78'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X, by + 1); x.quadraticCurveTo(X + l, by - h * 0.5, X + l, by - h); x.stroke(); x.strokeStyle = '#7ac0d0'; x.lineWidth = 0.7; x.stroke(); glow(x, X + l, by - h, 6, hx('#a8c8ff'), 0.7); x.fillStyle = '#eef4ff'; x.strokeStyle = '#4a5aa0'; x.lineWidth = 0.5; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, rr = i % 2 ? 1.3 : 3.3; x.lineTo(X + l + Math.cos(a) * rr, by - h + Math.sin(a) * rr); } x.closePath(); x.stroke(); x.fill(); x.fillStyle = '#ffd870'; x.beginPath(); x.arc(X + l, by - h, 0.9, 0, TAU); x.fill(); } });
  },
};
/** Gold sun-and-crescent seal of the Observatory. */
function emblem(x: X2D, cx: number, cy: number, r: number): void {
  x.fillStyle = '#ffdf90'; x.beginPath(); x.arc(cx, cy, r, 0.7, TAU - 0.7); x.arc(cx + r * 0.42, cy, r * 0.72, TAU - 0.95, 0.95, true); x.closePath(); x.fill(); sparkle(x, cx + r * 0.5, cy, r * 0.6, GOLDL);
}
