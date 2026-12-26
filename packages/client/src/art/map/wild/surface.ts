// World-space terrain touches for the wild biomes: fallen leaves, shells, seabed light, frost-bitten rock,
// and the plank piers of Port Brineholm.
import type { Platform } from '@fate/shared';
import type { Theme } from '../theme';
import type { TerrainPalette } from '../terrain';
import { RGB, mix, adjust, rgba } from '../../core/color';
import { makeCanvas, ctx2d } from '../../core/raster';
import { tagRes } from '../../core/res';
import { X, TAU, WHITE, h2, lin, causticTile } from './kit';
import { REEF } from './layers-deep';

export type Surface = (x: X, t: Theme, P: TerrainPalette, xa: number, xb: number, sy: number, seed: number, ground: boolean) => void;

/** World-anchored cells of width `step` covering [xa, xb]: identical on both sides of a chunk seam. */
function cells(xa: number, xb: number, step: number, fn: (i: number, x0: number) => void) {
  for (let i = Math.floor(xa / step) - 1; i <= Math.ceil(xb / step); i++) fn(i, i * step);
}
const inside = (px: number, xa: number, xb: number, ground: boolean) => ground || (px > xa + 2 && px < xb - 2);

const FALL: RGB[] = [[206, 74, 40], [236, 132, 42], [248, 186, 66], [168, 52, 40]];
export const autumnSurface: Surface = (x, _t, _P, xa, xb, sy, seed, ground) => cells(xa, xb, 3.2, (i, x0) => {
  const v = h2(i, 31, seed); if (v > 0.52) return;
  const px = x0 + h2(i, 32, seed) * 3, y = sy + 0.2 + h2(i, 33, seed) * 3.6, a = (h2(i, 34, seed) - 0.5) * 1.1, s = 1.2 + h2(i, 35, seed) * 0.9;
  if (!inside(px, xa, xb, ground)) return;
  const q = FALL[Math.floor(h2(i, 36, seed) * 4)];
  x.save(); x.translate(px, y); x.rotate(a);
  x.fillStyle = rgba(adjust(q, -0.16), 0.5); x.beginPath(); x.ellipse(0.2, 0.4, s, s * 0.45, 0, 0, TAU); x.fill();
  x.fillStyle = rgba(q); x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(-s * 0.2, -s * 0.85, s, 0); x.quadraticCurveTo(-s * 0.1, s * 0.6, -s, 0); x.fill();
  x.strokeStyle = rgba(mix(q, WHITE, 0.45), 0.8); x.lineWidth = 0.22; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s * 0.8, 0); x.stroke(); x.restore();
});

export const coastSurface: Surface = (x, _t, P, xa, xb, sy, seed, ground) => {
  if (ground) cells(xa, xb, 34, (i, x0) => { // damp, wind-packed bands and buried shells
    const y = sy + 13 + h2(i, 41, seed) * 40, px = x0 + h2(i, 42, seed) * 30, a = 0.5 * (1 - (y - sy) / 70);
    if (h2(i, 43, seed) < 0.6) { x.fillStyle = rgba([255, 232, 204], a); x.beginPath(); x.arc(px, y, 1.9, Math.PI, 0); x.lineTo(px, y + 1.5); x.fill(); x.strokeStyle = rgba(P.soil[1], a); x.lineWidth = 0.3; for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(px, y + 1.2); x.lineTo(px + k, y - 1.6); x.stroke(); } }
  });
  cells(xa, xb, 11, (i, x0) => { const px = x0 + h2(i, 44, seed) * 9; if (h2(i, 45, seed) > 0.4 || !inside(px, xa, xb, ground)) return; x.fillStyle = rgba(i % 3 ? WHITE : [246, 170, 150], 0.9); x.beginPath(); x.ellipse(px, sy + 1.3 + h2(i, 46, seed) * 2, 0.7, 0.5, 0, 0, TAU); x.fill(); });
};

export const coralSurface: Surface = (x, _t, _P, xa, xb, sy, seed, ground) => {
  // moving-water light frozen on the seabed; the tile repeats every 160 world units so chunks line up
  const depth = ground ? 74 : 9;
  x.save(); x.beginPath(); x.rect(xa, sy, xb - xa, depth); x.clip();
  for (let k = Math.floor(xa / 160); k * 160 < xb; k++) for (let b = 0; b < (ground ? 5 : 1); b++) { x.globalAlpha = 0.5 * Math.pow(0.62, b); x.drawImage(causticTile(), 0, (b * 48) % 208, 256, 48, k * 160, sy + b * 15, 160, 15); }
  x.restore();
  cells(xa, xb, 8.5, (i, x0) => {
    const px = x0 + h2(i, 51, seed) * 7, v = h2(i, 52, seed); if (v > 0.5 || !inside(px, xa, xb, ground)) return;
    const q = REEF[Math.floor(h2(i, 53, seed) * REEF.length)], n = 2 + Math.floor(h2(i, 54, seed) * 3);
    for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 1.5, h = 1.6 + h2(i, 55 + k, seed) * 2.6; x.lineCap = 'round'; x.strokeStyle = rgba(adjust(q, -0.14)); x.lineWidth = 1.3; x.beginPath(); x.moveTo(px + o * 0.4, sy + 1); x.lineTo(px + o, sy - h); x.stroke(); x.strokeStyle = rgba(q); x.lineWidth = 0.9; x.stroke(); x.fillStyle = rgba(mix(q, WHITE, 0.55)); x.beginPath(); x.arc(px + o - 0.1, sy - h, 0.5, 0, TAU); x.fill(); }
  });
};

export const stormSurface: Surface = (x, _t, P, xa, xb, sy, seed, ground) => {
  if (ground) cells(xa, xb, 58, (i, x0) => { // blue fulgurite veins left by old strikes
    if (h2(i, 61, seed) > 0.62) return; let px = x0 + h2(i, 62, seed) * 50, py = sy + 11; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 7; k++) { px += (h2(i, 63 + k, seed) - 0.5) * 13; py += 4 + h2(i, 73 + k, seed) * 5; x.lineTo(px, py); }
    const g = lin(x, 0, sy + 8, 0, sy + 62, [0, [150, 200, 255], 0.75], [1, [90, 130, 240], 0]); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = lin(x, 0, sy + 8, 0, sy + 62, [0, [100, 150, 255], 0.22], [1, [90, 130, 240], 0]); x.lineWidth = 3.4; x.stroke(); x.strokeStyle = g; x.lineWidth = 0.8; x.stroke();
  });
  void P;
};

// ------------------------------------------------------------------ Port Brineholm piers
const PLANK: RGB = [178, 128, 86], DARK: RGB = [92, 62, 52];

function planks(x: X, xa: number, xb: number, y: number, h: number, seed: number, clipL: number, clipR: number) {
  x.save(); x.beginPath(); x.roundRect(clipL, y, clipR - clipL, h, clipR - clipL > 640 ? 0 : 1.2); x.clip();
  cells(xa, xb, 13, (i, x0) => {
    const v = h2(i, 81, seed), q = mix(mix(PLANK, [206, 168, 126], v * 0.7), [128, 128, 126], h2(i, 82, seed) * 0.35);
    x.fillStyle = lin(x, 0, y, 0, y + h, [0, mix(q, [255, 238, 204], 0.55)], [0.16, mix(q, [255, 238, 204], 0.18)], [0.6, q], [1, adjust(q, -0.14)]); x.fillRect(x0, y, 13.05, h);
    x.strokeStyle = rgba(adjust(q, -0.16), 0.45); x.lineWidth = 0.3; for (let k = 0; k < 2; k++) { const yy = y + h * (0.35 + k * 0.3) + h2(i, 83 + k, seed); x.beginPath(); x.moveTo(x0 + 1, yy); x.quadraticCurveTo(x0 + 6, yy + (h2(i, 85 + k, seed) - 0.5) * 1.6, x0 + 12, yy); x.stroke(); }
    x.fillStyle = 'rgba(52,34,34,0.85)'; x.fillRect(x0 - 0.35, y, 0.8, h);
    x.fillStyle = 'rgba(70,62,72,0.9)'; for (const nx of [2, 11]) { x.beginPath(); x.arc(x0 + nx, y + h * 0.42, 0.5, 0, TAU); x.fill(); }
  });
  x.fillStyle = 'rgba(255,240,206,0.85)'; x.fillRect(clipL, y, clipR - clipL, 0.7); x.restore();
}

function pile(x: X, cx: number, y0: number, y1: number, w: number, water: number, seed: number, i: number) {
  x.fillStyle = rgba(adjust(DARK, -0.12)); x.fillRect(cx - w / 2 - 0.6, y0, w + 1.2, y1 - y0);
  x.fillStyle = lin(x, cx - w / 2, 0, cx + w / 2, 0, [0, mix(PLANK, DARK, 0.25)], [0.3, mix(PLANK, DARK, 0.5)], [1, adjust(DARK, -0.05)]); x.fillRect(cx - w / 2, y0, w, y1 - y0);
  x.fillStyle = lin(x, 0, water - 9, 0, y1, [0, [60, 112, 84], 0], [0.12, [60, 112, 84], 0.85], [0.3, [36, 88, 92], 0.7], [1, [18, 58, 78], 0.92]); x.fillRect(cx - w / 2, water - 9, w, y1 - water + 9);
  for (let k = 0; k < 9; k++) { x.fillStyle = 'rgba(236,228,208,0.85)'; x.beginPath(); x.arc(cx - w / 2 + 1 + h2(i, 90 + k, seed) * (w - 2), water - 5 + h2(i, 100 + k, seed) * 8, 0.7, 0, TAU); x.fill(); }
  x.strokeStyle = rgba([222, 184, 126]); x.lineWidth = 1; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(cx - w / 2 - 0.4, y0 + 5 + k * 1.3); x.lineTo(cx + w / 2 + 0.4, y0 + 5.6 + k * 1.3); x.stroke(); }
}

/** Paints the quay over the ground strip: boards, stringer, piles and the green water moving beneath. */
export function paintPier(x: X, xa: number, w: number, gy: number, bottom: number, seed: number): void {
  const xb = xa + w, wl = gy + 40;
  x.save(); x.beginPath(); x.rect(xa, gy, w, bottom - gy); x.clip();
  x.fillStyle = lin(x, 0, gy, 0, bottom, [0, [20, 44, 58]], [0.36, [28, 74, 88]], [0.4, [58, 150, 158]], [0.56, [34, 112, 130]], [1, [14, 54, 80]]); x.fillRect(xa, gy, w, bottom - gy);
  // far row of piles in the shade
  cells(xa, xb, 48, (_i, x0) => { x.fillStyle = 'rgba(16,40,54,0.65)'; x.fillRect(x0 + 20, gy + 8, 6, 60); });
  for (let k = Math.floor(xa / 160); k * 160 < xb; k++) for (let b = 0; b < 4; b++) { x.globalAlpha = 0.3 * Math.pow(0.66, b); x.drawImage(causticTile(), 0, b * 50, 256, 50, k * 160, wl + 2 + b * 14, 160, 14); }
  x.globalAlpha = 1;
  cells(xa, xb, 9, (i, x0) => { const y = wl + 1 + Math.pow(h2(i, 111, seed), 1.6) * 46, l = 5 + h2(i, 112, seed) * 13; x.strokeStyle = rgba([196, 246, 238], 0.5 * (1 - (y - wl) / 60)); x.lineWidth = 0.7; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y); x.quadraticCurveTo(x0 + l / 2, y - 1.2, x0 + l, y); x.stroke(); });
  cells(xa, xb, 96, (i, x0) => {
    const c = x0 + 30; x.lineCap = 'butt'; x.strokeStyle = rgba(adjust(DARK, -0.03)); x.lineWidth = 3.4; x.beginPath(); x.moveTo(c, gy + 34); x.lineTo(c + 34, gy + 13); x.moveTo(c, gy + 34); x.lineTo(c - 34, gy + 13); x.stroke();
    pile(x, c, gy + 9, bottom, 9, wl, seed, i); x.fillStyle = 'rgba(224,252,246,0.75)'; x.beginPath(); x.ellipse(c, wl, 7.6, 1.1, 0, 0, TAU); x.fill();
    if (h2(i, 113, seed) < 0.45) { // tyre-like rope fender
      const q = c + 48; x.strokeStyle = rgba([214, 176, 118]); x.lineWidth = 0.8; x.beginPath(); x.moveTo(q, gy + 14); x.lineTo(q, gy + 21); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(q, gy + 26, 4.6, 0, TAU); x.stroke(); x.strokeStyle = 'rgba(120,84,56,0.7)'; x.lineWidth = 0.5; for (let a = 0; a < 6.28; a += 0.5) { x.beginPath(); x.moveTo(q + Math.cos(a) * 3.2, gy + 26 + Math.sin(a) * 3.2); x.lineTo(q + Math.cos(a + 0.3) * 6, gy + 26 + Math.sin(a + 0.3) * 6); x.stroke(); }
    }
  });
  x.fillStyle = lin(x, 0, gy + 8, 0, gy + 17, [0, mix(DARK, PLANK, 0.3)], [1, adjust(DARK, -0.06)]); x.fillRect(xa, gy + 8, w, 8);
  x.fillStyle = lin(x, 0, gy + 16, 0, gy + 27, [0, [10, 24, 34], 0.6], [1, [10, 24, 34], 0]); x.fillRect(xa, gy + 16, w, 11);
  planks(x, xa, xb, gy, 9, seed, xa - 2, xb + 2);
  x.fillStyle = 'rgba(40,26,28,0.55)'; x.fillRect(xa, gy + 9, w, 1);
  x.restore();
}

/** A timber landing: boards on two joists with rope lashings, brackets and a hanging float or two. */
export function pierPlatform(p: Platform, seed: number, K: number) {
  const pad = 6, h = 30, w = p.w + pad * 2, x0 = p.x - pad, y0 = p.y - 6;
  const cv = tagRes(makeCanvas(w * K, h * K), K), x = ctx2d(cv);
  x.scale(K, K); x.translate(-x0, -y0);
  x.fillStyle = 'rgba(48,30,32,0.95)'; x.beginPath(); x.roundRect(p.x + 3, p.y + 5, p.w - 6, 8.4, 1.4); x.fill();
  x.fillStyle = lin(x, 0, p.y + 6, 0, p.y + 13, [0, mix(DARK, PLANK, 0.45)], [1, adjust(DARK, -0.04)]); x.beginPath(); x.roundRect(p.x + 3.8, p.y + 5, p.w - 7.6, 7.6, 1); x.fill();
  const n = Math.max(2, Math.round(p.w / 58));
  for (let i = 0; i <= n; i++) {
    const c = p.x + 9 + ((p.w - 18) * i) / n;
    x.fillStyle = 'rgba(48,30,32,0.95)'; x.beginPath(); x.roundRect(c - 3.6, p.y + 6, 7.2, 10.6, 1.6); x.fill();
    x.fillStyle = lin(x, c - 3, 0, c + 3, 0, [0, mix(PLANK, WHITE, 0.15)], [1, DARK]); x.beginPath(); x.roundRect(c - 2.9, p.y + 6, 5.8, 9.9, 1.2); x.fill();
    x.strokeStyle = rgba([226, 190, 134]); x.lineWidth = 0.9; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(c - 3.2, p.y + 9.2 + k * 1.2); x.lineTo(c + 3.2, p.y + 9.8 + k * 1.2); x.stroke(); }
    if (i < n) { const d = p.x + 9 + ((p.w - 18) * (i + 1)) / n; x.strokeStyle = rgba([206, 168, 112]); x.lineWidth = 0.8; x.beginPath(); x.moveTo(c + 3, p.y + 12); x.quadraticCurveTo((c + d) / 2, p.y + 21, d - 3, p.y + 12); x.stroke(); if (h2(i, Math.round(p.x), seed) < 0.6) { x.fillStyle = 'rgba(48,30,32,0.9)'; x.beginPath(); x.arc((c + d) / 2, p.y + 18.6, 2.7, 0, TAU); x.fill(); x.fillStyle = i % 2 ? '#f4ead2' : '#dc5a48'; x.beginPath(); x.arc((c + d) / 2, p.y + 18.6, 2.1, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,0.6)'; x.beginPath(); x.arc((c + d) / 2 - 0.7, p.y + 17.8, 0.6, 0, TAU); x.fill(); } }
  }
  x.fillStyle = 'rgba(48,30,32,0.95)'; x.beginPath(); x.roundRect(p.x - 0.6, p.y - 0.3, p.w + 1.2, 8.3, 1.8); x.fill();
  planks(x, p.x, p.x + p.w, p.y, 7.2, seed + Math.round(p.x), p.x, p.x + p.w);
  return { x: x0, y: y0, w, h, canvas: cv };
}
