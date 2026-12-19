// ---------------------------------------------------------------------------
// World-space terrain: main ground, floating/solid platforms, ropes/ladders.
// Built on a 16px cell grid (each cell picks a variant) so it reads as tiles
// without a visible grid. Rendered in vertical chunks for the GPU.
// ---------------------------------------------------------------------------
import type { MapDef, Platform, Rope } from '@fate/shared';
import { Theme } from './theme';
import { PixBuf } from '../core/pixbuf';
import { RGB, hexToRgb, mix, ramp } from "../core/color";
import { noise2, rng, hashStr, bayer, fbm1 } from '../core/rng';

export const CELL = 16;
const MASONRY = new Set(['cobble', 'marble', 'stone']);

export interface TerrainPalette {
  soil: RGB[]; deep: RGB; stone: RGB[]; cap: RGB[]; capLight: RGB; outline: RGB; light: RGB;
}

export function terrainPalette(t: Theme): TerrainPalette {
  const soil = ramp(t.soil, 0.75);
  const cap = ramp(t.capColor, 0.8);
  cap[4] = hexToRgb(t.capLight);
  return {
    soil, deep: hexToRgb(t.soilDeep), stone: ramp(t.stone, 0.9), cap,
    capLight: hexToRgb(t.capLight), outline: mix(soil[0], [16, 10, 20], 0.5), light: hexToRgb(t.light),
  };
}

/** Pixel color of solid ground material at world (x,y), d = depth below the surface. */
function bodyColor(t: Theme, P: TerrainPalette, x: number, y: number, d: number, seed: number): RGB {
  const masonry = MASONRY.has(t.cap);
  if (masonry) {
    const bh = 8, bw = 16;
    const row = Math.floor(y / bh);
    const ox = row % 2 ? bw / 2 : 0;
    const bx = Math.floor((x + ox) / bw);
    const lx = (x + ox) - bx * bw, ly = y - row * bh;
    const v = noise2(bx * 3.1, row * 2.7, seed);
    const grain = noise2(x * 0.5, y * 0.5, seed + 7);
    let c = mix(P.stone[2], P.stone[1], v * 0.55 + (grain > 0.75 ? 0.15 : 0));
    if (lx === 0 || ly === 0) c = mix(P.stone[0], P.stone[1], 0.35);
    else if (ly === 1 || lx === 1) c = mix(c, P.stone[3], 0.55);
    else if (lx === bw - 1 || ly === bh - 1) c = mix(c, P.stone[1], 0.7);
    if (v > 0.82 && lx > 3 && lx < 12 && ly === 4) c = mix(c, P.stone[1], 0.6); // crack
    if (t.cap === 'marble' && (ly === 4 && lx > 3 && lx < 12) && v > 0.7) c = mix(c, [236, 196, 90], 0.6);
    if (t.cap === 'stone' && noise2(x * 0.15, y * 0.15, seed + 3) > 0.72) c = mix(c, [90, 130, 70], 0.55); // moss creep
    return mix(c, P.deep, Math.min(0.85, Math.pow(d / 120, 0.8)));
  }
  // natural soil: layered value noise -> 3 tones, embedded stones per 16px cell
  const n = noise2(x * 0.09, y * 0.12, seed) * 0.6 + noise2(x * 0.3, y * 0.3, seed + 1) * 0.4;
  let c = n > 0.68 ? mix(P.soil[2], P.soil[3], 0.35) : n > 0.34 ? P.soil[2] : mix(P.soil[2], P.soil[1], 0.38);
  // soft strata bands
  const band = Math.sin(y * 0.22 + fbm1(x * 0.015, seed) * 5);
  if (band > 0.93) c = mix(c, P.soil[1], 0.5);
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  const R = rng(hashStr(`${cx},${cy},${seed}`));
  if (R() < 0.22) {
    const sx = cx * CELL + 3 + R() * 10, sy = cy * CELL + 3 + R() * 10, rx = 1.5 + R() * 2.5, ry = 1.2 + R() * 1.6;
    const dx = (x + 0.5 - sx) / rx, dy = (y + 0.5 - sy) / ry;
    const q = dx * dx + dy * dy;
    if (q <= 1) c = dx + dy < -0.6 ? P.stone[3] : dx + dy > 0.7 ? P.stone[1] : P.stone[2];
    else if (q <= 1.35 && dx + dy > 0) c = P.soil[1];
  }
  const fade = Math.min(0.9, Math.pow(d / 110, 0.8));
  return mix(c, P.deep, Math.max(0, fade + (bayer(x, y) - 0.5) * 0.1));
}

/** cap thickness at world x */
function capDepth(t: Theme, x: number, seed: number): number {
  const base = t.cap === 'snow' ? 7 : t.cap === 'cloud' ? 8 : t.cap === 'sand' ? 5 : MASONRY.has(t.cap) ? 5 : 6;
  return base + Math.round(fbm1(x * 0.12, seed + 5, 3) * 3);
}

function capColor(t: Theme, P: TerrainPalette, x: number, y: number, row: number, depth: number, seed: number): RGB {
  if (row === 0) return P.capLight;
  if (t.cap === 'crystal') {
    const v = noise2(x * 0.3, y * 0.3, seed);
    return v > 0.7 ? P.capLight : v > 0.4 ? P.cap[3] : P.cap[2];
  }
  if (t.cap === 'cobble') {
    const off = row % 2 ? 3 : 0;
    const cx = Math.floor((x + off) / 7), lx = (x + off) % 7, v = noise2(cx, row * 0.5, seed);
    if (row === depth - 1) return P.cap[0];
    if (lx === 0) return P.cap[1];
    return lx === 1 || row === 1 ? P.cap[3] : v > 0.5 ? P.cap[2] : mix(P.cap[2], P.cap[1], 0.35);
  }
  if (t.cap === 'marble') return row === depth - 1 ? [150, 110, 50] : row === depth - 2 ? [226, 182, 80] : row === 1 ? P.cap[3] : P.cap[2];
  if (t.cap === 'stone') {
    const seg = Math.floor(x / 24), lx = x - seg * 24;
    if (lx === 0) return P.cap[1];
    if (row === depth - 1) return P.cap[0];
    return row === 1 || lx === 1 ? P.cap[3] : noise2(seg, 0.5, seed) > 0.5 ? P.cap[2] : mix(P.cap[2], P.cap[1], 0.4);
  }
  if (row >= depth - 1) return P.cap[1];
  const v = noise2(x * 0.5, y * 0.5, seed);
  if (t.cap === 'ash' && v > 0.86) return [255, 120, 50];
  return row === 1 ? P.cap[3] : v > 0.55 ? P.cap[2] : mix(P.cap[2], P.cap[1], 0.5);
}

export interface TerrainChunk { x0: number; w: number; canvas: HTMLCanvasElement }

export function renderTerrain(map: MapDef, t: Theme, P: TerrainPalette, x0: number, w: number, seed: number, into?: PixBuf): PixBuf {
  const H = map.height;
  const b = into ?? new PixBuf(w, H);
  const gy = map.groundY;
  // ---- main ground
  for (let lx = 0; lx < w; lx++) {
    const x = x0 + lx;
    const cd = capDepth(t, x, seed);
    for (let y = gy; y < H; y++) {
      const d = y - gy;
      if (d < cd) b.set(lx, y, capColor(t, P, x, y, d, cd, seed));
      else {
        let c = bodyColor(t, P, x, y, d, seed);
        // cap drips / scallops over the soil
        if (d < cd + 3 && !MASONRY.has(t.cap) && noise2(x * 0.45, 0, seed + 9) > 0.55 + (d - cd) * 0.12) c = P.cap[1];
        if (d === cd && !MASONRY.has(t.cap)) c = mix(c, P.outline, 0.35);
        b.set(lx, y, c);
      }
    }
    surfaceDetail(b, t, P, lx, x, gy, seed);
  }
  return b;
}

/** grass blades, snow lumps, sand ripples, crystal shards above a surface */
function surfaceDetail(b: PixBuf, t: Theme, P: TerrainPalette, lx: number, x: number, sy: number, seed: number) {
  const v = noise2(x * 0.9, 0.3, seed + 11);
  switch (t.cap) {
    case 'grass': case 'moss': {
      if (v > 0.45) b.set(lx, sy - 1, P.cap[3]);
      if (v > 0.72) b.set(lx, sy - 2, P.cap[3]);
      if (v > 0.88) b.set(lx, sy - 3, P.capLight);
      break;
    }
    case 'snow': case 'cloud': {
      if (v > 0.6) b.set(lx, sy - 1, P.capLight);
      break;
    }
    case 'crystal': {
      if (v > 0.9) for (let k = 1; k < 5; k++) b.set(lx, sy - k, k > 3 ? P.capLight : P.cap[3]);
      break;
    }
    case 'sand': if (v > 0.8) b.set(lx, sy - 1, P.cap[2]); break;
  }
}

/** Floating / solid platforms drawn into the chunk buffer. */
export function drawPlatform(b: PixBuf, t: Theme, P: TerrainPalette, p: Platform, x0: number, seed: number) {
  const solid = !p.oneWay;
  const thick = solid ? 24 : 12;
  const R = rng(hashStr(`${p.x},${p.y},${seed}`));
  for (let x = Math.floor(p.x); x < p.x + p.w; x++) {
    const lx = x - x0;
    if (lx < -2 || lx >= b.w + 2) continue;
    const fromL = x - p.x, fromR = p.x + p.w - 1 - x;
    const edge = Math.min(fromL, fromR);
    // rounded ends + irregular underside
    const under = solid ? thick : thick - 2 + Math.round(fbm1(x * 0.15, seed + 21, 3) * 7);
    const taper = edge < 6 ? Math.round((6 - edge) * (solid ? 0.4 : 1.1)) : 0;
    const bottom = p.y + Math.max(4, under - taper);
    const topY = p.y + (edge === 0 ? 1 : 0);
    const cd = Math.min(capDepth(t, x, seed), 5);
    for (let y = topY; y < bottom; y++) {
      const d = y - p.y;
      let c: RGB;
      if (d < cd) c = capColor(t, P, x, y, d, cd, seed);
      else c = bodyColor(t, P, x, y, d * 2.2, seed);
      if (y === bottom - 1 || edge === 0) c = mix(c, P.outline, 0.6);
      else if (y === bottom - 2) c = mix(c, P.outline, 0.25);
      if (edge === 1 && d >= cd) c = mix(c, P.light, 0.15);
      b.set(lx, y, c);
    }
    // hanging stuff under floating platforms
    if (!solid && edge > 3 && R() < 0.07) {
      const len = 3 + Math.floor(R() * 9);
      for (let k = 0; k < len; k++) {
        let c: RGB;
        if (t.cap === 'snow') { if (k > len * 0.6) break; c = k === 0 ? P.capLight : mix([200, 230, 255], [255, 255, 255], 0.3); }
        else if (t.cap === 'crystal') c = k === len - 1 ? P.capLight : P.cap[3];
        else if (t.cap === 'grass' || t.cap === 'moss' || t.cap === 'stone') c = k % 3 === 2 ? P.cap[3] : P.cap[2];
        else c = P.soil[1];
        b.set(lx, bottom + k, c);
      }
    }
    surfaceDetail(b, t, P, lx, x, p.y, seed);
  }
}

export function drawRope(b: PixBuf, t: Theme, P: TerrainPalette, rp: Rope, x0: number) {
  const x = Math.round(rp.x - x0);
  const y1 = Math.round(Math.min(rp.y1, rp.y2)), y2 = Math.round(Math.max(rp.y1, rp.y2));
  const wood = ramp('#9a6a3a', 0.9), rope = ramp('#c8a070', 0.8), metal = ramp('#9098a8', 1.1), vine = ramp(mix(hexToRgb(t.capColor), [60, 140, 60], 0.5), 0.9);
  switch (t.rope) {
    case 'ladder': {
      for (let y = y1; y <= y2; y++) {
        for (const rx of [x - 6, x + 5]) { b.set(rx, y, wood[3]); b.set(rx + 1, y, wood[2]); b.set(rx + 2, y, wood[0]); }
        if ((y - y1) % 7 === 3) for (let k = x - 4; k <= x + 4; k++) { b.set(k, y, wood[3]); b.set(k, y + 1, wood[1]); }
      }
      break;
    }
    case 'chain': {
      for (let y = y1; y <= y2; y++) {
        const k = (y - y1) % 6;
        if (k < 4) { b.set(x - 1, y, k === 0 || k === 3 ? metal[2] : metal[3]); b.set(x + 1, y, k === 0 || k === 3 ? metal[2] : metal[1]); if (k === 0 || k === 3) b.set(x, y, metal[3]); }
        else { b.set(x, y, metal[4 - (k - 4)]); }
        b.set(x - 2, y, metal[0], k < 4 ? 0.5 : 0); b.set(x + 2, y, metal[0], k < 4 ? 0.5 : 0);
      }
      break;
    }
    case 'vine': {
      for (let y = y1; y <= y2; y++) {
        const sx = x + Math.round(Math.sin(y * 0.25) * 1.2);
        b.set(sx - 1, y, vine[3]); b.set(sx, y, vine[2]); b.set(sx + 1, y, vine[1]);
        if ((y - y1) % 9 === 4) { const dir = (y >> 3) % 2 ? 1 : -1; b.set(sx + dir * 2, y, vine[3]); b.set(sx + dir * 3, y - 1, vine[3]); b.set(sx + dir * 3, y, vine[2]); }
      }
      break;
    }
    default: {
      for (let y = y1; y <= y2; y++) {
        const k = (y - y1) % 4;
        b.set(x - 1, y, k < 2 ? rope[3] : rope[2]); b.set(x, y, k === 1 || k === 2 ? rope[3] : rope[1]); b.set(x + 1, y, k < 2 ? rope[1] : rope[2]);
        b.set(x - 2, y, rope[0], 0.6); b.set(x + 2, y, rope[0], 0.6);
      }
      // knot at the bottom
      for (let k = 0; k < 3; k++) { b.set(x - 1, y2 + k, rope[2]); b.set(x, y2 + k, rope[3]); b.set(x + 1, y2 + k, rope[1]); }
    }
  }
  // anchor peg at the top
  for (let i = -3; i <= 3; i++) { b.set(x + i, y1 - 1, wood[2]); b.set(x + i, y1, wood[1]); }
  b.set(x - 3, y1 - 1, wood[3]);
}

