// ---------------------------------------------------------------------------
// World-space terrain, painted at high resolution: the main ground strip,
// floating / solid platforms and ropes / ladders / chains / vines.
//
// Ground materials are evaluated per texel from continuous functions (value
// noise, rounded masonry, embedded pebbles, soft strata) so they read as
// hand-painted texture, not pixels. Surfaces get a lit top edge, a soft drop
// shadow under the cap, and vector grass blades / snow lips / crystal shards.
// Platforms are cut out with an anti-aliased path and outlined like sprites.
// ---------------------------------------------------------------------------
import type { MapDef, Platform, Rope } from '@fate/shared';
import { Theme } from './theme';
import { makeCanvas, ctx2d } from '../core/raster';
import { RGB, hexToRgb, mix, ramp, rgba, adjust } from '../core/color';
import { noise2, rng, hashStr, fbm1 } from '../core/rng';
import { tagRes } from '../core/res';
import { ARCANE_CAPS, ARCANE_ROPES, type ArcaneCap, type ArcaneRope } from './themes-arcane';
import { wildSurface, isPort, paintPier, pierPlatform } from './themes-wild';

export const CELL = 16;
const MASONRY = new Set(['cobble', 'marble', 'stone']);
/** Caps painted by the arcane biomes (undefined for the built-in ones). */
const arcane = (t: Theme) => ARCANE_CAPS[t.cap as ArcaneCap];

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

const sstep = (a: number, b: number, v: number) => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };
const lerpC = (a: RGB, b: RGB, t: number, o: number[]) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; };
function hash3(a: number, b: number, s: number): number {
  let h = Math.imul(a * 374761393 + b * 668265263 + s * 2246822519, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Rounded-rectangle signed distance (negative inside). */
function rrect(px: number, py: number, w: number, h: number, r: number): number {
  const qx = Math.abs(px - w / 2) - w / 2 + r, qy = Math.abs(py - h / 2) - h / 2 + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}

/** Colour of solid ground at world (x,y); d = depth below the surface. Writes into `o`. */
function bodyColor(t: Theme, P: TerrainPalette, x: number, y: number, d: number, seed: number, o: number[], fbx = fbm1(x * 0.015, seed)) {
  const A = arcane(t);
  if (A?.body) { A.body(x, y, d, seed, P, o); return; }
  const fade = Math.min(0.9, Math.pow(Math.max(0, d) / 115, 0.8));
  if (MASONRY.has(t.cap)) {
    // dressed stone courses: alternating course heights, per-course block widths
    const bh = 8, row = Math.floor(y / bh);
    const bw = 14 + Math.floor(hash3(row, 99, seed) * 3) * 3;
    const ox = hash3(row, 98, seed) * bw;
    const bx = Math.floor((x + ox) / bw);
    const lx = (x + ox) - bx * bw, ly = y - row * bh;
    const v = hash3(bx, row, seed);
    const grain = noise2(x * 0.45, y * 0.45, seed + 7);
    lerpC(P.stone[2], P.stone[1], v * 0.55 + sstep(0.62, 0.9, grain) * 0.22, o);
    const tint = hash3(bx, row, seed + 5);
    if (tint > 0.75) lerpC([o[0], o[1], o[2]], P.stone[3], (tint - 0.75) * 1.2, o);           // sun-bleached block
    else if (tint < 0.15) lerpC([o[0], o[1], o[2]], mix(P.stone[1], [120, 90, 70], 0.4), 0.35, o); // warm, older block
    // grime pooling at the bottom of each block
    lerpC([o[0], o[1], o[2]], P.stone[1], sstep(bh * 0.45, bh, ly) * 0.25, o);
    // rounded stone with a bevel: lit top-left, shaded bottom-right, mortar between
    const sd = rrect(lx - 0.5, ly - 0.5, bw - 1, bh - 1, 2.2);
    if (sd > -1.2) {
      const nx = (lx - bw / 2) / bw, ny = (ly - bh / 2) / bh;
      const edge = sstep(-1.2, 0, sd);
      const lit = -(nx + ny * 1.6);
      const tgt = lit > 0 ? P.stone[3] : P.stone[1];
      o[0] += (tgt[0] - o[0]) * edge * 0.6; o[1] += (tgt[1] - o[1]) * edge * 0.6; o[2] += (tgt[2] - o[2]) * edge * 0.6;
    }
    if (sd > 0) { const m = mix(P.stone[0], P.stone[1], 0.4); const k = sstep(0, 0.6, sd); o[0] += (m[0] - o[0]) * k; o[1] += (m[1] - o[1]) * k; o[2] += (m[2] - o[2]) * k; }
    if (v > 0.84 && Math.abs(ly - 4 - Math.sin(lx) * 0.4) < 0.35 && lx > 4 && lx < 12) lerpC([o[0], o[1], o[2]], P.stone[1], 0.6, o); // hairline crack
    if (t.cap === 'marble' && Math.abs(ly - 4) < 0.45 && lx > 3 && lx < 12 && v > 0.7) lerpC([o[0], o[1], o[2]], [236, 196, 90], 0.6, o);
    if (t.cap === 'stone') { const mo = sstep(0.66, 0.8, noise2(x * 0.15, y * 0.15, seed + 3)); if (mo > 0) lerpC([o[0], o[1], o[2]], [90, 130, 70], mo * 0.55, o); }
    const mf = Math.min(0.94, Math.pow(Math.max(0, d) / 95, 0.85) + (noise2(x * 0.05, y * 0.05, seed + 31) - 0.5) * 0.1);
    lerpC([o[0], o[1], o[2]], P.deep, Math.max(0, mf), o);
    return;
  }
  // natural soil: soft value-noise tones, gentle strata, pebbles per 16-unit cell
  const n = noise2(x * 0.09, y * 0.12, seed) * 0.6 + noise2(x * 0.3, y * 0.3, seed + 1) * 0.4;
  const hi = sstep(0.64, 0.72, n), lo = 1 - sstep(0.3, 0.38, n);
  const base = P.soil[2];
  o[0] = base[0]; o[1] = base[1]; o[2] = base[2];
  if (hi > 0) { const c = mix(P.soil[2], P.soil[3], 0.35); o[0] += (c[0] - o[0]) * hi; o[1] += (c[1] - o[1]) * hi; o[2] += (c[2] - o[2]) * hi; }
  if (lo > 0) { const c = mix(P.soil[2], P.soil[1], 0.38); o[0] += (c[0] - o[0]) * lo; o[1] += (c[1] - o[1]) * lo; o[2] += (c[2] - o[2]) * lo; }
  const band = Math.sin(y * 0.22 + fbx * 5);
  const bk = sstep(0.9, 0.97, band) * 0.5;
  if (bk > 0) { const c = P.soil[1]; o[0] += (c[0] - o[0]) * bk; o[1] += (c[1] - o[1]) * bk; o[2] += (c[2] - o[2]) * bk; }
  if (d < 130) {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    if (hash3(cx, cy, seed) < 0.24) {
      const h1 = hash3(cx, cy, seed + 1), h2 = hash3(cx, cy, seed + 2), h3 = hash3(cx, cy, seed + 3), h4 = hash3(cx, cy, seed + 4);
      const sx = cx * CELL + 3 + h1 * 10, sy = cy * CELL + 3 + h2 * 10, rx = 1.6 + h3 * 2.6, ry = 1.2 + h4 * 1.6;
      const dx = (x - sx) / rx, dy = (y - sy) / ry;
      const q = dx * dx + dy * dy;
      if (q <= 1.45) {
        // shadow ring, then a softly shaded pebble
        if (q > 1) { const k = (1 - (q - 1) / 0.45) * (dx + dy > 0 ? 0.7 : 0.25); const c = P.soil[1]; o[0] += (c[0] - o[0]) * k; o[1] += (c[1] - o[1]) * k; o[2] += (c[2] - o[2]) * k; }
        else {
          const aa = sstep(1, 0.86, q);
          const lit = -(dx + dy) * 0.5 + 0.5;
          const c = lit > 0.6 ? mix(P.stone[2], P.stone[3], (lit - 0.6) / 0.4) : mix(P.stone[1], P.stone[2], lit / 0.6);
          o[0] += (c[0] - o[0]) * aa; o[1] += (c[1] - o[1]) * aa; o[2] += (c[2] - o[2]) * aa;
        }
      }
    }
  }
  const f = Math.max(0, fade + (noise2(x * 0.7, y * 0.7, seed + 13) - 0.5) * 0.08);
  o[0] += (P.deep[0] - o[0]) * f; o[1] += (P.deep[1] - o[1]) * f; o[2] += (P.deep[2] - o[2]) * f;
}

/** cap thickness at world x */
function capDepth(t: Theme, x: number, seed: number): number {
  const A = arcane(t);
  if (A?.depth) return A.depth;
  const base = t.cap === 'snow' ? 7 : t.cap === 'cloud' ? 8 : t.cap === 'sand' ? 5 : MASONRY.has(t.cap) ? 5 : 6;
  return base + fbm1(x * 0.12, seed + 5, 3) * 3;
}

/** Colour of the surface cap at depth d (0 = surface) of thickness cd. Writes into `o`. */
function capColor(t: Theme, P: TerrainPalette, x: number, y: number, d: number, cd: number, seed: number, o: number[]) {
  const C = P.cap, A = arcane(t);
  if (A?.cap) { A.cap(x, y, d, cd, seed, P, o); return; }
  if (t.cap === 'cobble') {
    // rounded cobblestones in staggered courses
    const rowH = cd / 2;
    const row = Math.floor(d / rowH);
    const off = row % 2 ? 3.5 : 0;
    const cx = Math.floor((x + off) / 7), lx = (x + off) - cx * 7, ly = d - row * rowH;
    const v = hash3(cx, row, seed);
    lerpC(C[2], C[1], v * 0.45, o);
    const sd = rrect(lx, ly, 7, rowH, 1.3);
    const lit = 1 - ly / rowH;
    lerpC([o[0], o[1], o[2]], C[3], Math.max(0, lit - 0.45) * 0.9, o);
    if (sd > -0.5) lerpC([o[0], o[1], o[2]], C[0], sstep(-0.5, 0.2, sd) * 0.85, o);
  } else if (t.cap === 'marble') {
    const c = d > cd - 1 ? [150, 110, 50] as RGB : d > cd - 2 ? [226, 182, 80] as RGB : d < 2 ? C[3] : C[2];
    o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
    const vein = Math.abs(Math.sin(x * 0.11 + noise2(x * 0.08, d * 0.5, seed) * 6));
    if (d < cd - 2 && vein < 0.05) lerpC(c, C[1], 0.35, o);
  } else if (t.cap === 'stone') {
    const seg = Math.floor(x / 24), lx = x - seg * 24;
    lerpC(C[2], C[1], hash3(seg, 0, seed) > 0.5 ? 0 : 0.4, o);
    if (d < 2) lerpC([o[0], o[1], o[2]], C[3], 1 - d / 2, o);
    if (lx < 0.8 || lx > 23.6) lerpC([o[0], o[1], o[2]], C[0], 0.7, o);
    if (d > cd - 1) lerpC([o[0], o[1], o[2]], C[0], 0.8, o);
  } else if (t.cap === 'crystal') {
    const v = noise2(x * 0.3, y * 0.3, seed);
    const c = v > 0.7 ? P.capLight : v > 0.4 ? C[3] : C[2];
    lerpC(c, C[2], 0, o);
    const f = noise2(x * 0.6 + d, y * 0.2, seed + 3);
    if (f > 0.75) lerpC([o[0], o[1], o[2]], P.capLight, 0.5, o);
  } else {
    // grass / moss / snow / sand / ash / cloud: soft painted gradient with speckle
    const v = noise2(x * 0.5, y * 0.5, seed);
    const k = d / cd;
    if (k < 0.35) lerpC(C[3], C[2], k / 0.35, o);
    else lerpC(C[2], C[1], sstep(0.55, 1, k), o);
    if (v > 0.6) lerpC([o[0], o[1], o[2]], C[3], (v - 0.6) * 0.8, o);
    if (v < 0.3) lerpC([o[0], o[1], o[2]], C[1], (0.3 - v) * 0.8, o);
    if (t.cap === 'ash' && noise2(x * 0.9, y * 0.9, seed + 4) > 0.86) lerpC([o[0], o[1], o[2]], [255, 120, 50], 0.85, o);
  }
  // lit lip along the very top
  if (d < 1.1) lerpC([o[0], o[1], o[2]], P.capLight, (1 - d / 1.1) * 0.9, o);
}

export interface TerrainPiece { x: number; y: number; w: number; h: number; canvas: HTMLCanvasElement }

/** Per-texel fill helper: fn(worldX, worldY, out) → rgb, alpha from optional mask fn. */
function paintTexels(K: number, x0: number, y0: number, w: number, h: number, fn: (x: number, y: number, o: number[], tx: number) => number): HTMLCanvasElement {
  const W = Math.ceil(w * K), H = Math.ceil(h * K);
  const cv = makeCanvas(W, H);
  const cx = cv.getContext('2d')!;
  const img = cx.createImageData(W, H);
  const d = img.data;
  const o = [0, 0, 0];
  for (let ty = 0; ty < H; ty++) {
    const y = y0 + (ty + 0.5) / K;
    for (let tx = 0; tx < W; tx++) {
      const x = x0 + (tx + 0.5) / K;
      const a = fn(x, y, o, tx);
      if (a <= 0) continue;
      const i = (ty * W + tx) * 4;
      d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = a >= 1 ? 255 : Math.round(a * 255);
    }
  }
  cx.putImageData(img, 0, 0);
  return tagRes(cv, K);
}

/** The main ground strip for [x0, x0+w): from a little above groundY to the map bottom. */
export function renderGround(map: MapDef, t: Theme, P: TerrainPalette, x0: number, w: number, seed: number, K: number): TerrainPiece {
  const gy = map.groundY;
  const top = gy - 8;
  const h = map.height - top;
  const masonry = MASONRY.has(t.cap);
  // per-column terms, computed once per texel column
  const TW = Math.ceil(w * K);
  const CD = new Float32Array(TW), LIP = new Float32Array(TW), FB = new Float32Array(TW);
  for (let tx = 0; tx < TW; tx++) {
    const x = x0 + (tx + 0.5) / K;
    CD[tx] = capDepth(t, x, seed);
    LIP[tx] = CD[tx] + 1.2 + (noise2(x * 0.45, 0, seed + 9) - 0.5) * 3.2;
    FB[tx] = fbm1(x * 0.015, seed);
  }
  const base = paintTexels(K, x0, top, w, h, (x, y, o, tx) => {
    const d = y - gy;
    if (d < 0) return 0;
    const cd = CD[tx];
    if (d < cd) { capColor(t, P, x, y, d, cd, seed, o); return 1; }
    bodyColor(t, P, x, y, d, seed, o, FB[tx]);
    if (arcane(t)?.hard) return 1;
    if (!masonry) {
      // scalloped cap lip hanging over the soil + a soft contact shadow beneath it
      const lip = LIP[tx];
      if (d < lip) { const k = sstep(lip, lip - 0.6, d); lerpC([o[0], o[1], o[2]], P.cap[1], k, o); }
      const sh = sstep(lip + 3, lip, d) * 0.45;
      if (sh > 0) lerpC([o[0], o[1], o[2]], P.outline, sh, o);
    } else {
      const CURB = 7;
      if (d < cd + CURB) {
        // dressed curb course: long, pale, bevelled blocks right under the street
        const bw = 26, ox = (Math.floor(x / 2000) * 7) % bw;
        const bx = Math.floor((x + ox) / bw), lx = x + ox - bx * bw, ly = d - cd;
        const v = hash3(bx, 7, seed);
        lerpC(P.stone[3], P.stone[2], 0.35 + v * 0.3, o);
        const g = 1 - ly / CURB;
        lerpC([o[0], o[1], o[2]], P.capLight, g * g * 0.25, o);
        const sd = rrect(lx - 0.5, ly, bw - 1, CURB - 0.6, 1.6);
        if (sd > -1) lerpC([o[0], o[1], o[2]], ly > CURB / 2 || lx > bw / 2 ? P.stone[1] : P.stone[3], sstep(-1, 0, sd) * 0.7, o);
        if (sd > 0) lerpC([o[0], o[1], o[2]], P.outline, sstep(0, 0.5, sd) * 0.7, o);
      } else {
        // the wall below sits in the curb's shadow
        const sh = sstep(cd + CURB + 6, cd + CURB, d) * 0.5;
        if (sh > 0) lerpC([o[0], o[1], o[2]], P.outline, sh, o);
      }
      if (d < cd + 1.5) lerpC([o[0], o[1], o[2]], P.outline, sstep(cd + 1.5, cd, d) * 0.45, o);
    }
    return 1;
  });
  const x = ctx2d(base);
  x.scale(K, K);
  x.translate(-x0, -top);
  if (isPort(seed)) { paintPier(x, x0, w, gy, map.height, seed); return { x: x0, y: top, w, h, canvas: base }; }
  arcane(t)?.ground?.(x, P, x0, x0 + w, gy, map.height, seed);
  if (!masonry && !arcane(t)?.body) soilDetail(x, t, P, x0, x0 + w, gy, map.height, seed);
  surfaceDetail(x, t, P, x0 - 2, x0 + w + 2, gy, seed);
  wildSurface(x, t, P, x0 - 2, x0 + w + 2, gy, seed, true);
  return { x: x0, y: top, w, h, canvas: base };
}

/** Painted features inside natural ground: hanging roots under the cap and half-buried boulders. */
function soilDetail(x: CanvasRenderingContext2D, t: Theme, P: TerrainPalette, xa: number, xb: number, gy: number, bottom: number, seed: number) {
  const organic = t.cap === 'grass' || t.cap === 'moss';
  x.lineCap = 'round'; x.lineJoin = 'round';
  // world-anchored cells so chunk seams continue the same features
  const c0 = Math.floor((xa - 40) / 40), c1 = Math.ceil((xb + 40) / 40);
  for (let c = c0; c <= c1; c++) {
    const h1 = hash3(c, 11, seed), h2 = hash3(c, 12, seed), h3 = hash3(c, 13, seed), h4 = hash3(c, 14, seed);
    // roots
    if (organic && h1 < 0.7) {
      const rx = c * 40 + h2 * 40, ry = gy + capDepth(t, rx, seed) + 1;
      const len = 7 + h3 * 16, sway = (h4 - 0.5) * 8;
      const root = (w: number, a: number) => {
        x.strokeStyle = rgba(mix(P.soil[0], P.deep, 0.3), a); x.lineWidth = w;
        x.beginPath(); x.moveTo(rx, ry - 0.5);
        x.bezierCurveTo(rx + sway * 0.4, ry + len * 0.3, rx + sway * 1.1, ry + len * 0.55, rx + sway * 0.7, ry + len);
        x.stroke();
        x.lineWidth = w * 0.6;
        x.beginPath(); x.moveTo(rx + sway * 0.35, ry + len * 0.28);
        x.bezierCurveTo(rx + sway * 0.6 - 2, ry + len * 0.4, rx - 4 + sway * 0.2, ry + len * 0.5, rx - 5 + sway * 0.3, ry + len * 0.72);
        x.moveTo(rx + sway * 0.9, ry + len * 0.55);
        x.quadraticCurveTo(rx + sway + 3, ry + len * 0.62, rx + sway + 4.5, ry + len * 0.8);
        x.stroke();
      };
      root(1.1, 0.42);
    }
    // half-buried boulder
    if (h3 > 0.72) {
      const bx = c * 40 + h1 * 40, by = gy + 22 + h4 * 50;
      if (by > bottom - 6) continue;
      const rx = 4 + h2 * 6, ry = rx * (0.55 + h4 * 0.25);
      const fade = Math.min(0.75, Math.max(0, (by - gy) / 120));
      const st = P.stone.map((cc) => mix(cc, P.deep, fade)) as RGB[];
      x.fillStyle = rgba(st[0], 0.8); x.beginPath(); x.ellipse(bx + 0.4, by + 0.6, rx + 0.8, ry + 0.8, 0, 0, Math.PI * 2); x.fill();
      const g = x.createRadialGradient(bx - rx * 0.4, by - ry * 0.5, 0, bx, by, rx * 1.1);
      g.addColorStop(0, rgba(st[3])); g.addColorStop(0.5, rgba(st[2])); g.addColorStop(1, rgba(st[1]));
      x.fillStyle = g; x.beginPath(); x.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = rgba(st[1], 0.7); x.lineWidth = 0.4;
      x.beginPath(); x.moveTo(bx - rx * 0.2, by - ry * 0.7); x.lineTo(bx + rx * 0.1, by - ry * 0.1); x.lineTo(bx + rx * 0.45, by + ry * 0.2); x.stroke();
    }
  }
}

/** Grass blades, snow lips, sand ripples, crystal shards along a surface at y = sy (vector). */
function surfaceDetail(x: CanvasRenderingContext2D, t: Theme, P: TerrainPalette, xa: number, xb: number, sy: number, seed: number) {
  x.lineCap = 'round';
  arcane(t)?.surface?.(x, P, xa, xb, sy, seed);
  switch (t.cap) {
    case 'grass': case 'moss': {
      for (let px = xa; px < xb; px += 0.85) {
        const v = noise2(px * 0.9, 0.3, seed + 11);
        if (v < 0.42) continue;
        const hh = 0.8 + (v - 0.42) * 7 + hash3(Math.round(px * 10), 1, seed) * 0.8;
        const lean = (noise2(px * 0.2, 5, seed) - 0.5) * 1.6;
        const c = v > 0.8 ? P.capLight : v > 0.6 ? mix(P.cap[3], P.capLight, 0.4) : P.cap[3];
        x.fillStyle = rgba(c);
        x.beginPath(); x.moveTo(px - 0.5, sy + 0.6); x.quadraticCurveTo(px + lean * 0.3, sy - hh * 0.5, px + lean, sy - hh); x.quadraticCurveTo(px + lean * 0.2 + 0.2, sy - hh * 0.4, px + 0.55, sy + 0.6); x.fill();
      }
      // a few flowers
      for (let px = xa; px < xb; px += 5) {
        const v = hash3(Math.floor(px), 7, seed);
        if (v > 0.06) continue;
        const fc = [[255, 120, 150], [255, 220, 80], [180, 140, 255], [255, 255, 255]][Math.floor(hash3(Math.floor(px), 8, seed) * 4)] as RGB;
        const fx = px + 2, fy = sy - 2.6;
        x.strokeStyle = rgba(P.cap[2]); x.lineWidth = 0.4; x.beginPath(); x.moveTo(fx, sy); x.lineTo(fx, fy); x.stroke();
        x.fillStyle = rgba(fc); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; x.beginPath(); x.arc(fx + Math.cos(a) * 0.6, fy + Math.sin(a) * 0.6, 0.45, 0, Math.PI * 2); x.fill(); }
        x.fillStyle = 'rgba(255,230,120,1)'; x.beginPath(); x.arc(fx, fy, 0.35, 0, Math.PI * 2); x.fill();
      }
      break;
    }
    case 'snow': case 'cloud': {
      x.fillStyle = rgba(P.capLight);
      for (let px = xa; px < xb; px += 2.5) {
        const v = noise2(px * 0.35, 0.3, seed + 11);
        if (v < 0.5) continue;
        x.beginPath(); x.ellipse(px, sy + 0.4, 2 + v * 2, 0.6 + (v - 0.5) * 2, 0, Math.PI, 0); x.fill();
      }
      break;
    }
    case 'crystal': {
      for (let px = xa; px < xb; px += 1.3) {
        const v = noise2(px * 0.9, 0.3, seed + 11);
        if (v < 0.86) continue;
        const hh = 2 + (v - 0.86) * 30;
        const g = x.createLinearGradient(0, sy - hh, 0, sy);
        g.addColorStop(0, rgba(P.capLight)); g.addColorStop(1, rgba(P.cap[3]));
        x.fillStyle = g;
        x.beginPath(); x.moveTo(px - 0.9, sy + 0.5); x.lineTo(px - 0.2, sy - hh); x.lineTo(px + 0.9, sy + 0.5); x.fill();
      }
      break;
    }
    case 'sand': {
      x.strokeStyle = rgba(P.cap[3], 0.6); x.lineWidth = 0.5;
      for (let px = xa; px < xb; px += 9) { if (hash3(Math.floor(px), 3, seed) < 0.5) continue; x.beginPath(); x.moveTo(px, sy + 2.2); x.quadraticCurveTo(px + 2, sy + 1.6, px + 4, sy + 2.2); x.stroke(); }
      break;
    }
  }
}

/** A floating (one-way) or solid platform as its own anti-aliased piece. */
export function renderPlatform(t: Theme, P: TerrainPalette, p: Platform, seed: number, K: number): TerrainPiece {
  if (isPort(seed)) return pierPlatform(p, seed, K);
  const solid = !p.oneWay;
  const A = arcane(t);
  const thick = solid ? 24 : 12;
  const R = rng(hashStr(`${p.x},${p.y},${seed}`));
  const pad = 6;
  const x0 = p.x - pad, y0 = p.y - 6;
  const w = p.w + pad * 2;
  const bottomAt = (x: number) => {
    const fromL = x - p.x, fromR = p.x + p.w - x;
    const edge = Math.max(0, Math.min(fromL, fromR));
    const under = solid ? thick : A?.under ? A.under : thick - 2 + fbm1(x * 0.15, seed + 21, 3) * 7;
    const taper = edge < 6 ? (6 - edge) * (solid ? 0.4 : 1.1) : 0;
    return p.y + Math.max(4, under - taper);
  };
  // hanging bits (icicles, vines, roots, crystals) under floating platforms
  const hang: { x: number; len: number }[] = [];
  if (!solid && !A?.trim) for (let x = p.x + 4; x < p.x + p.w - 4; x += 1) if (R() < 0.07) hang.push({ x, len: 3 + R() * 9 });
  const h = thick + 18;
  // shape path (world coords)
  const shape = (x: CanvasRenderingContext2D) => {
    x.beginPath();
    x.moveTo(p.x + 1.5, p.y);
    x.lineTo(p.x + p.w - 1.5, p.y);
    x.quadraticCurveTo(p.x + p.w, p.y, p.x + p.w, p.y + 1.5);
    for (let px = p.x + p.w; px >= p.x; px -= 1) x.lineTo(px, bottomAt(px) - (px === p.x + p.w || px === p.x ? 0.5 : 0));
    x.lineTo(p.x, p.y + 1.5);
    x.quadraticCurveTo(p.x, p.y, p.x + 1.5, p.y);
    x.closePath();
  };
  const cv = paintTexels(K, x0, y0, w, h, (x, y, o) => {
    const d = y - p.y;
    if (d < -0.5 || x < p.x - 1 || x > p.x + p.w + 1) return 0;
    const cd = Math.min(capDepth(t, x, seed), 5);
    if (d < cd) { capColor(t, P, x, y, Math.max(0, d), cd, seed, o); return 1; }
    bodyColor(t, P, x, y, d * (A?.hard ? 1 : 2.2), seed, o);
    if (!A?.hard && !MASONRY.has(t.cap)) {
      // the cap hangs over the body in soft scallops, with a contact shadow beneath
      const lip = cd + 1 + (noise2(x * 0.5, p.y, seed + 9) - 0.35) * 2.6;
      if (d < lip) lerpC([o[0], o[1], o[2]], P.cap[1], sstep(lip, lip - 0.6, d), o);
      const sh = sstep(lip + 2.5, lip, d) * 0.5;
      if (sh > 0) lerpC([o[0], o[1], o[2]], P.outline, sh, o);
    }
    return 1;
  });
  const x = ctx2d(cv);
  x.scale(K, K);
  x.translate(-x0, -y0);
  // cut the silhouette with an anti-aliased mask
  x.globalCompositeOperation = 'destination-in';
  shape(x); x.fillStyle = '#fff'; x.fill();
  x.globalCompositeOperation = 'source-over';
  // inner shading: darker underside, light end caps
  x.save(); shape(x); x.clip();
  const ug = x.createLinearGradient(0, p.y + 4, 0, p.y + thick);
  ug.addColorStop(0, rgba(P.outline, 0)); ug.addColorStop(1, rgba(P.outline, 0.45));
  x.fillStyle = ug; x.fillRect(p.x - 2, p.y + 4, p.w + 4, thick + 6);
  x.restore();
  // hanging bits
  for (const hb of hang) {
    const by = bottomAt(hb.x) - 0.5;
    let c: RGB, len = hb.len;
    if (t.cap === 'snow') { len *= 0.6; c = mix([200, 230, 255], [255, 255, 255], 0.3); }
    else if (t.cap === 'crystal') c = P.cap[3];
    else if (t.cap === 'grass' || t.cap === 'moss' || t.cap === 'stone') c = P.cap[2];
    else c = P.soil[1];
    if (t.cap === 'grass' || t.cap === 'moss' || t.cap === 'stone') {
      // vine with a couple of leaves
      x.strokeStyle = rgba(c); x.lineWidth = 0.7; x.lineCap = 'round';
      x.beginPath(); x.moveTo(hb.x, by); x.bezierCurveTo(hb.x + 1, by + len * 0.4, hb.x - 1, by + len * 0.7, hb.x + 0.3, by + len); x.stroke();
      x.fillStyle = rgba(P.cap[3]);
      for (let k = 1; k < len / 3; k++) { const ly = by + k * 3; x.beginPath(); x.ellipse(hb.x + (k % 2 ? 1 : -1), ly, 1, 0.5, (k % 2 ? 0.5 : -0.5), 0, Math.PI * 2); x.fill(); }
    } else {
      const g = x.createLinearGradient(0, by, 0, by + len);
      g.addColorStop(0, rgba(c)); g.addColorStop(1, rgba(t.cap === 'snow' || t.cap === 'crystal' ? P.capLight : c, t.cap === 'snow' ? 0.9 : 1));
      x.fillStyle = g;
      x.beginPath(); x.moveTo(hb.x - 0.9, by - 0.5); x.lineTo(hb.x + 0.9, by - 0.5); x.lineTo(hb.x + 0.1, by + len); x.closePath(); x.fill();
    }
  }
  // outline (darker below, lighter on the lit top) — drawn behind the fill edge
  x.save();
  x.globalCompositeOperation = 'destination-over';
  shape(x); x.strokeStyle = rgba(P.outline, 0.95); x.lineWidth = 1.5; x.lineJoin = 'round'; x.stroke();
  x.restore();
  // top lip highlight + grass
  x.strokeStyle = rgba(P.capLight, 0.9); x.lineWidth = 0.7;
  x.beginPath(); x.moveTo(p.x + 1.6, p.y + 0.35); x.lineTo(p.x + p.w - 1.6, p.y + 0.35); x.stroke();
  A?.trim?.(x, P, p, seed);
  surfaceDetail(x, t, P, p.x + 1.5, p.x + p.w - 1.5, p.y, seed);
  wildSurface(x, t, P, p.x + 1.5, p.x + p.w - 1.5, p.y, seed, false);
  return { x: x0, y: y0, w, h, canvas: cv };
}

/** Ropes, ladders, chains and vines as vector art. */
export function renderRope(t: Theme, rp: Rope, K: number): TerrainPiece {
  const y1 = Math.min(rp.y1, rp.y2), y2 = Math.max(rp.y1, rp.y2);
  const w = 18, x0 = rp.x - w / 2, y0 = y1 - 4, h = y2 - y1 + 10;
  const cv = tagRes(makeCanvas(w * K, h * K), K);
  const x = ctx2d(cv);
  x.scale(K, K);
  x.translate(-x0, -y0);
  const X = rp.x;
  x.lineCap = 'round'; x.lineJoin = 'round';
  const wood = ramp('#9a6a3a', 0.9), rope = ramp('#c8a070', 0.8), metal = ramp('#9098a8', 1.1), vine = ramp(mix(hexToRgb(t.capColor), [60, 140, 60], 0.5), 0.9);
  const rail = (cx: number, c: RGB[], width: number) => {
    const g = x.createLinearGradient(cx - width / 2, 0, cx + width / 2, 0);
    g.addColorStop(0, rgba(c[3])); g.addColorStop(0.5, rgba(c[2])); g.addColorStop(1, rgba(c[1]));
    x.fillStyle = rgba(c[0]); x.beginPath(); x.roundRect(cx - width / 2 - 0.4, y1 - 0.4, width + 0.8, y2 - y1 + 0.8, width / 2); x.fill();
    x.fillStyle = g; x.beginPath(); x.roundRect(cx - width / 2, y1, width, y2 - y1, width / 2); x.fill();
  };
  const custom = ARCANE_ROPES[t.rope as ArcaneRope];
  if (custom) { custom(x, X, y1, y2); return { x: x0, y: y0, w, h, canvas: cv }; }
  switch (t.rope) {
    case 'ladder': {
      for (let y = y1 + 3; y <= y2 - 1; y += 7) {
        x.strokeStyle = rgba(wood[0]); x.lineWidth = 2.2; x.beginPath(); x.moveTo(X - 5, y + 0.3); x.lineTo(X + 5, y + 0.3); x.stroke();
        x.strokeStyle = rgba(wood[3]); x.lineWidth = 1.4; x.beginPath(); x.moveTo(X - 5, y); x.lineTo(X + 5, y); x.stroke();
      }
      rail(X - 5.5, wood, 2.2); rail(X + 5.5, wood, 2.2);
      break;
    }
    case 'chain': {
      for (let y = y1; y <= y2; y += 3.2) {
        const vert = Math.round((y - y1) / 3.2) % 2 === 0;
        x.strokeStyle = rgba(metal[0]); x.lineWidth = 1.5;
        x.beginPath(); x.ellipse(X, y + 1.6, vert ? 1.4 : 0.6, 2.2, 0, 0, Math.PI * 2); x.stroke();
        x.strokeStyle = rgba(vert ? metal[3] : metal[2]); x.lineWidth = 0.8;
        x.beginPath(); x.ellipse(X, y + 1.6, vert ? 1.4 : 0.6, 2.2, 0, 0, Math.PI * 2); x.stroke();
      }
      break;
    }
    case 'vine': {
      x.strokeStyle = rgba(vine[0]); x.lineWidth = 3;
      const path = () => { x.beginPath(); for (let y = y1; y <= y2; y += 1) { const sx = X + Math.sin(y * 0.25) * 1.2; if (y === y1) x.moveTo(sx, y); else x.lineTo(sx, y); } };
      path(); x.stroke();
      x.strokeStyle = rgba(vine[2]); x.lineWidth = 2; path(); x.stroke();
      x.strokeStyle = rgba(vine[3], 0.8); x.lineWidth = 0.7; x.save(); x.translate(-0.5, 0); path(); x.stroke(); x.restore();
      for (let y = y1 + 4; y < y2; y += 9) {
        const dir = Math.floor(y / 8) % 2 ? 1 : -1, sx = X + Math.sin(y * 0.25) * 1.2;
        x.fillStyle = rgba(vine[3]); x.beginPath(); x.ellipse(sx + dir * 2.6, y - 0.6, 2.2, 1.1, dir * 0.5, 0, Math.PI * 2); x.fill();
        x.strokeStyle = rgba(vine[1], 0.8); x.lineWidth = 0.35; x.beginPath(); x.moveTo(sx, y); x.lineTo(sx + dir * 4, y - 1.2); x.stroke();
      }
      break;
    }
    default: {
      x.strokeStyle = rgba(rope[0]); x.lineWidth = 3.4; x.beginPath(); x.moveTo(X, y1); x.lineTo(X, y2); x.stroke();
      const g = x.createLinearGradient(X - 1.4, 0, X + 1.4, 0);
      g.addColorStop(0, rgba(rope[3])); g.addColorStop(0.6, rgba(rope[2])); g.addColorStop(1, rgba(rope[1]));
      x.strokeStyle = g; x.lineWidth = 2.6; x.beginPath(); x.moveTo(X, y1); x.lineTo(X, y2); x.stroke();
      // twist
      x.strokeStyle = rgba(rope[1], 0.75); x.lineWidth = 0.45;
      for (let y = y1 + 1; y < y2; y += 2.2) { x.beginPath(); x.moveTo(X - 1.2, y); x.lineTo(X + 1.2, y + 1.4); x.stroke(); }
      // knot
      x.fillStyle = rgba(rope[2]); x.beginPath(); x.ellipse(X, y2 + 1.4, 1.9, 1.7, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = rgba(rope[3]); x.beginPath(); x.ellipse(X - 0.5, y2 + 0.9, 0.8, 0.6, 0, 0, Math.PI * 2); x.fill();
    }
  }
  // anchor peg at the top
  x.fillStyle = rgba(wood[0]); x.beginPath(); x.roundRect(X - 4, y1 - 2.2, 8, 3, 1.2); x.fill();
  x.fillStyle = rgba(wood[2]); x.beginPath(); x.roundRect(X - 3.6, y1 - 1.9, 7.2, 2.3, 1); x.fill();
  x.fillStyle = rgba(wood[3]); x.fillRect(X - 3, y1 - 1.7, 5, 0.6);
  return { x: x0, y: y0, w, h, canvas: cv };
}

export { adjust };
