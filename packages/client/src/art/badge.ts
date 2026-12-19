// Rank badges: E (worn stone) .. S (gilded crest with gem, rays and glint).
import type { Rank } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from './core/raster';
import { hexToRgb, mix, ramp, RANK_HEX, rgba } from './core/color';
import { glyphPixels } from './core/font';

export function renderBadge(rank: Rank, size = 32): HTMLCanvasElement {
  const B = 32;
  const r = new Raster(B, B);
  const base = hexToRgb(RANK_HEX[rank] ?? '#888888');
  const M = (c: [number, number, number] | string, o: { spec?: boolean; emissive?: boolean; contrast?: number; outline?: boolean } = {}) => r.addMat({ ramp: ramp(c, o.contrast ?? 1), ...o });
  const plate = M(rank === 'E' ? '#7a7e88' : mix(base, [40, 30, 50], rank === 'S' || rank === 'A' ? 0.0 : 0.15), { spec: true, contrast: 1.2 });
  const rim = M(rank === 'S' || rank === 'A' ? '#f4c850' : rank === 'B' ? '#c8c0e0' : '#9aa0aa', { spec: true, contrast: 1.2 });
  const inner = M(mix(base, [20, 14, 30], 0.62), { contrast: 0.8 });
  const letter = M(rank === 'S' ? '#fff8d8' : mix(base, [255, 255, 255], 0.75), { spec: true, contrast: 0.6 });
  const gem = M(rank === 'S' ? '#ff4a6a' : '#60d8ff', { spec: true, emissive: rank === 'S' });
  // wings / rays behind for A and S
  if (rank === 'S') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      r.capsule(16, 16, 16 + Math.cos(a) * 15, 16 + Math.sin(a) * 15, 1.6, 0.3, rim, { raw: true });
    }
  }
  if (rank === 'A' || rank === 'S') {
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) r.poly([16 + k * 9, 12 + i * 4, 16 + k * (15 - i * 1.5), 9 + i * 5, 16 + k * 10, 15 + i * 4], rim, { raw: true, line: 0 });
  }
  // shield shape
  const shield = (pad: number) => [16, 3 + pad, 27 - pad, 7 + pad, 26 - pad, 17, 16, 29 - pad, 6 + pad, 17, 5 + pad, 7 + pad];
  r.poly(shield(0), rim, { raw: true });
  r.poly(shield(2), plate, { raw: true, line: 0 });
  r.poly(shield(4.5), inner, { raw: true, line: 0, bias: -0.1 });
  // letter
  for (const [x, y] of glyphPixels(rank)) r.px(13 + x * 1 - 0.5, 11 + y, letter, y < 2 ? 4 : y > 4 ? 2 : 3, { raw: true });
  if (rank === 'S' || rank === 'A') r.ellipse(16, 5.5, 2, 2, gem, { raw: true });
  if (rank === 'E') { r.line(8, 9, 11, 14, plate, 0, { raw: true }); r.line(22, 20, 24, 16, plate, 0, { raw: true }); }
  let cv = r.resolve({ rim: null, glowAlpha: 1 });
  if (rank === 'S') {
    // soft golden aura + glint
    const out = makeCanvas(B, B);
    const x = ctx2d(out);
    const g = x.createRadialGradient(16, 16, 4, 16, 16, 16);
    g.addColorStop(0, rgba([255, 220, 120], 0.55)); g.addColorStop(1, rgba([255, 200, 80], 0));
    x.fillStyle = g; x.fillRect(0, 0, B, B);
    x.drawImage(cv, 0, 0);
    x.fillStyle = 'rgba(255,255,255,0.95)';
    for (const [px, py] of [[22, 8], [21, 9], [23, 9], [22, 10], [22, 7], [22, 11], [20, 9], [24, 9]]) x.fillRect(px, py, 1, 1);
    cv = out;
  }
  if (size === B) return cv;
  const out = makeCanvas(size, size);
  const x = ctx2d(out);
  x.imageSmoothingEnabled = size < B;
  x.drawImage(cv, 0, 0, size, size);
  return out;
}
