// Rank badges: E (worn stone) .. S (gilded crest with gem, rays and glint).
import type { Rank } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from './core/raster';
import { hexToRgb, mix, ramp, RANK_HEX, rgba } from './core/color';

export function renderBadge(rank: Rank, size = 32): HTMLCanvasElement {
  const B = 32;
  const Q = Math.max(2, Math.min(8, Math.ceil(size / B)));
  const r = new Raster(B, B, Q);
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
  void letter; // the letter is lettered after resolve (smooth type)
  if (rank === 'S' || rank === 'A') r.ellipse(16, 5.5, 2, 2, gem, { raw: true });
  if (rank === 'E') { r.line(8, 9, 11, 14, plate, 0, { raw: true }); r.line(22, 20, 24, 16, plate, 0, { raw: true }); }
  const art = r.resolve({ rim: null, glowAlpha: 1, outlineWidth: 0.7 });
  const out = makeCanvas(B * Q, B * Q);
  const x = ctx2d(out);
  x.scale(Q, Q);
  if (rank === 'S') {
    // soft golden aura behind the crest
    const g = x.createRadialGradient(16, 16, 4, 16, 16, 16);
    g.addColorStop(0, rgba([255, 220, 120], 0.55)); g.addColorStop(1, rgba([255, 200, 80], 0));
    x.fillStyle = g; x.fillRect(0, 0, B, B);
  }
  x.drawImage(art, 0, 0, B, B);
  // engraved letter: dark bevel, bright face with a vertical sheen
  x.font = `900 13px "Cinzel", "Fredoka", Georgia, "Times New Roman", serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const ly = 17.2;
  x.lineJoin = 'round';
  x.lineWidth = 2.4; x.strokeStyle = rgba(mix(base, [10, 6, 16], 0.8), 0.95); x.strokeText(rank, 16, ly + 0.4);
  const lg = x.createLinearGradient(0, 11, 0, 23);
  const face = rank === 'S' ? hexToRgb('#fff8d8') : mix(base, [255, 255, 255], 0.75);
  lg.addColorStop(0, rgba(mix(face, [255, 255, 255], 0.6), 1)); lg.addColorStop(0.55, rgba(face, 1)); lg.addColorStop(1, rgba(mix(face, base, 0.45), 1));
  x.fillStyle = lg; x.fillText(rank, 16, ly);
  if (rank === 'S') {
    x.fillStyle = 'rgba(255,255,255,0.95)';
    const sx = 22.5, sy = 9;
    x.beginPath(); x.moveTo(sx, sy - 3.4); x.quadraticCurveTo(sx + 0.4, sy - 0.4, sx + 3.4, sy); x.quadraticCurveTo(sx + 0.4, sy + 0.4, sx, sy + 3.4);
    x.quadraticCurveTo(sx - 0.4, sy + 0.4, sx - 3.4, sy); x.quadraticCurveTo(sx - 0.4, sy - 0.4, sx, sy - 3.4); x.fill();
  }
  if (out.width === size) return out;
  const fin = makeCanvas(size, size);
  const fx = ctx2d(fin);
  fx.drawImage(out, 0, 0, size, size);
  return fin;
}
