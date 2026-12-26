// ---------------------------------------------------------------------------
// Ground materials of the arcane biomes. Each spec paints the walking surface,
// the body under it and the trim that turns a floating slab into architecture
// (grave turf, carpeted oak gallery, faceted mineral, riveted brass, marble).
// All details are anchored to world coordinates so ground chunks join cleanly.
// ---------------------------------------------------------------------------
import type { Platform } from '@fate/shared';
import type { TerrainPalette } from '../terrain';
import { noise2 } from '../../core/rng';
import { X2D, RGB, TAU, WHITE, rgba, mix, adjust, glow, crystal, rng, hx, lin, tubeV, sparkle } from './brush';

export type ArcaneCap = 'grave' | 'gallery' | 'prism' | 'brass' | 'astral';
export type ArcaneRope = 'silk' | 'brassladder' | 'starchain' | 'crystalvine';

export interface CapSpec {
  /** hard-edged (built) surface: no scalloped turf lip */
  hard: boolean;
  depth?: number;
  /** platform thickness for flat, built undersides */
  under?: number;
  cap?(x: number, y: number, d: number, cd: number, seed: number, P: TerrainPalette, o: number[]): void;
  body?(x: number, y: number, d: number, seed: number, P: TerrainPalette, o: number[]): void;
  surface?(x: X2D, P: TerrainPalette, xa: number, xb: number, sy: number, seed: number): void;
  ground?(x: X2D, P: TerrainPalette, xa: number, xb: number, gy: number, bottom: number, seed: number): void;
  trim?(x: X2D, P: TerrainPalette, p: Platform, seed: number): void;
}

const ss = (a: number, b: number, v: number) => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };
const set = (o: number[], c: RGB) => { o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; };
const to = (o: number[], c: RGB, k: number) => { o[0] += (c[0] - o[0]) * k; o[1] += (c[1] - o[1]) * k; o[2] += (c[2] - o[2]) * k; };
function hash(a: number, b: number, s: number): number {
  let h = Math.imul(a * 374761393 + b * 668265263 + s * 2246822519, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function rr(px: number, py: number, w: number, h: number, r: number): number {
  const qx = Math.abs(px - w / 2) - w / 2 + r, qy = Math.abs(py - h / 2) - h / 2 + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}
const sink = (d: number, reach = 100, k = 0.82) => Math.min(0.92, Math.pow(Math.max(0, d) / reach, k));
/** Iterates world-anchored cells of size s overlapping [xa, xb] (±pad). */
const cells = (xa: number, xb: number, s: number, pad: number, fn: (c: number, wx: number) => void) => { for (let c = Math.floor((xa - pad) / s); c <= Math.ceil((xb + pad) / s); c++) fn(c, c * s); };

const GOLD = hx('#e0b050'), GOLD_HI = hx('#ffe9a8'), GOLD_LO = hx('#8a5c24');
/** A gilded moulding between two depths. */
function gilt(o: number[], k: number): void { set(o, k < 0.35 ? mix(GOLD_HI, GOLD, k / 0.35) : mix(GOLD, GOLD_LO, (k - 0.35) / 0.65)); }

// ------------------------------------------------------------------ specs
export const ARCANE_CAPS: Partial<Record<ArcaneCap, CapSpec>> = {
  // cold turf over grave soil: pale blades, bones and forgotten coffins below
  grave: {
    hard: false,
    surface(x, P, xa, xb, sy, seed) {
      cells(xa, xb, 0.9, 1, (c, wx) => {
        const v = noise2(wx * 0.5, 0.3, seed + 11), r = hash(c, 1, seed);
        if (v + r * 0.35 < 0.5) return;
        const hh = 1.2 + (v - 0.3) * 6 * (0.5 + r) , lean = (noise2(wx * 0.12, 5, seed) - 0.5) * 3.4 + (r - 0.5);
        x.fillStyle = rgba(r > 0.82 ? P.capLight : r > 0.45 ? mix(P.cap[3], P.capLight, 0.3) : P.cap[2]);
        x.beginPath(); x.moveTo(wx - 0.5, sy + 0.7); x.quadraticCurveTo(wx + lean * 0.2, sy - hh * 0.6, wx + lean, sy - hh); x.quadraticCurveTo(wx + lean * 0.2 + 0.4, sy - hh * 0.4, wx + 0.5, sy + 0.7); x.fill();
      });
      // small night-blooming flowers
      cells(xa, xb, 11, 2, (c, wx) => {
        if (hash(c, 7, seed) > 0.16) return;
        const fx = wx + hash(c, 8, seed) * 9, fy = sy - 3.6;
        x.strokeStyle = rgba(P.cap[2]); x.lineWidth = 0.45; x.beginPath(); x.moveTo(fx, sy); x.lineTo(fx + 0.3, fy); x.stroke();
        glow(x, fx, fy, 3.4, hx('#a8f0ff'), 0.4);
        x.fillStyle = 'rgba(236,250,255,1)'; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; x.beginPath(); x.arc(fx + Math.cos(a) * 0.65, fy + Math.sin(a) * 0.65, 0.5, 0, TAU); x.fill(); }
      });
    },
    ground(x, P, xa, xb, gy, bottom, seed) {
      const bone = hx('#cfc8b4'), wood = hx('#5a4238');
      cells(xa, xb, 92, 60, (c, wx) => {
        const h = hash(c, 21, seed), X = wx + 20 + hash(c, 22, seed) * 50, Y = gy + 26 + hash(c, 23, seed) * 30, rot = (hash(c, 24, seed) - 0.5) * 0.7;
        const fade = Math.min(0.62, (Y - gy) / 95);
        x.save(); x.translate(X, Y); x.rotate(rot);
        if (h < 0.3) {
          // a coffin working its way out of the clay
          x.beginPath(); x.moveTo(-17, -4); x.lineTo(-8, -7); x.lineTo(17, -4.5); x.lineTo(17, 4.5); x.lineTo(-8, 7); x.lineTo(-17, 4); x.closePath();
          x.fillStyle = rgba(mix(mix(wood, WHITE, 0.08), P.deep, fade)); x.fill();
          x.strokeStyle = rgba(mix(hx('#241a22'), P.deep, fade * 0.5)); x.lineWidth = 1.1; x.stroke();
          x.strokeStyle = rgba(mix(hx('#9a7a60'), P.deep, fade), 0.7); x.lineWidth = 0.5; x.beginPath(); x.moveTo(-16, -3.4); x.lineTo(-8, -6.2); x.lineTo(16, -3.9); x.stroke();
          x.strokeStyle = rgba(mix(GOLD, P.deep, fade)); x.lineWidth = 1; x.beginPath(); x.moveTo(-10, 0); x.lineTo(1, 0); x.moveTo(-6.4, -2.6); x.lineTo(-6.4, 2.6); x.stroke();
        } else if (h < 0.62) {
          const b = mix(bone, P.deep, fade); x.strokeStyle = rgba(b); x.fillStyle = rgba(b); x.lineCap = 'round';
          x.lineWidth = 1.7; x.beginPath(); x.moveTo(-8, 1); x.lineTo(6, -1); x.stroke();
          for (const [bx, by] of [[-8.6, 0], [-8.2, 2], [6.6, -2], [6.8, 0]]) { x.beginPath(); x.arc(bx, by, 1.5, 0, TAU); x.fill(); }
          if (h < 0.48) { // skull
            x.beginPath(); x.ellipse(13, -1, 4.4, 4, 0, 0, TAU); x.fill(); x.fillRect(10.8, 1.6, 4.6, 2.8);
            x.fillStyle = rgba(mix(hx('#201820'), P.deep, 0.4)); x.beginPath(); x.ellipse(11.6, -0.6, 1.1, 1.3, 0, 0, TAU); x.ellipse(14.8, -0.6, 1.1, 1.3, 0, 0, TAU); x.fill();
          }
        }
        x.restore();
      });
      // roots
      x.lineCap = 'round';
      cells(xa, xb, 34, 14, (c, wx) => {
        if (hash(c, 31, seed) > 0.6) return;
        const X = wx + hash(c, 32, seed) * 30, len = 9 + hash(c, 33, seed) * 18, sw = (hash(c, 34, seed) - 0.5) * 14;
        x.strokeStyle = rgba(mix(P.soil[0], P.deep, 0.3), 0.6); x.lineWidth = 1.1;
        x.beginPath(); x.moveTo(X, gy + 6); x.bezierCurveTo(X + sw * 0.2, gy + 6 + len * 0.4, X + sw, gy + 6 + len * 0.5, X + sw * 0.8, gy + 6 + len); x.stroke();
      });
      void bottom;
    },
  },

  // crimson runner with gold selvedge over panelled oak
  gallery: {
    hard: true, depth: 5, under: 11,
    cap(x, _y, d, cd, seed, P, o) {
      const C = P.cap, k = d / cd;
      const weave = noise2(x * 1.6, d * 1.6, seed) * 0.5 + (Math.sin(x * 4.2) * Math.sin(d * 5) * 0.5 + 0.5) * 0.25;
      set(o, mix(C[3], C[1], Math.min(1, k * 0.95 + weave * 0.25)));
      // woven diamond motif
      const m = Math.abs(((x % 22) + 22) % 22 - 11) / 11 + Math.abs(d - 2.2) / 2.2;
      if (m < 0.42) to(o, GOLD, 0.75 * ss(0.42, 0.3, m));
      if (d > cd - 1) gilt(o, (d - cd + 1));
    },
    body(x, y, d, seed, P, o) {
      const S = P.soil, grainV = noise2(x * 0.9, y * 0.07, seed + 3) * 0.6 + noise2(x * 0.35, y * 0.03, seed + 4) * 0.4;
      set(o, mix(S[2], S[1], grainV));
      if (d < 8.4) { // top rail
        to(o, S[3], ss(8.4, 5, d) * 0.45);
      } else if (d < 9.4) to(o, P.outline, 0.7);
      else if (d < 56) {
        // raised panels between stiles
        const pw = 38, ph = 40, lx = ((x % pw) + pw) % pw, ly = d - 12;
        const sd = rr(lx - 5, ly, pw - 10, ph, 2);
        if (sd < 0) {
          const inner = -sd;
          if (inner < 2.2) { const lit = (ly < 2.2 || lx < 7.2) ? 1 : 0; to(o, lit ? P.outline : S[3], 0.55); }        // carved bevel (sunk)
          else if (inner < 4.6) to(o, S[1], 0.5);
          else if (inner < 6.2) { const lit = (ly < 6.4 || lx < 11.4) ? 1 : 0; to(o, lit ? S[3] : P.outline, lit ? 0.6 : 0.5); } // raised field
          const q = Math.abs(lx - pw / 2) / 6 + Math.abs(ly - ph / 2) / 11;
          if (q < 1 && q > 0.8) to(o, GOLD, 0.6);
        }
      } else if (d < 60) to(o, S[3], ss(60, 56, d) * 0.4);
      to(o, P.deep, sink(d, 92));
    },
    trim(x, P, p) {
      const y = p.y + 11, S = P.soil;
      // gilded edge under the runner and carved brackets
      x.fillStyle = rgba(GOLD); x.fillRect(p.x + 1, p.y + 4.6, p.w - 2, 0.9);
      x.fillStyle = rgba(GOLD_HI, 0.7); x.fillRect(p.x + 1, p.y + 4.6, p.w - 2, 0.35);
      // carpet ends hanging over both sides
      for (const s of [0, 1]) {
        const X = s ? p.x + p.w - 9 : p.x;
        x.fillStyle = lin(x, 0, p.y, 0, p.y + 14, [0, P.cap[2]], [1, P.cap[1]]); x.fillRect(X, p.y + 0.6, 9, 13);
        x.fillStyle = rgba(GOLD); x.fillRect(X, p.y + 11.6, 9, 1.3);
        x.strokeStyle = rgba(GOLD); x.lineWidth = 0.6; for (let i = 0.8; i < 9; i += 1.5) { x.beginPath(); x.moveTo(X + i, p.y + 13); x.lineTo(X + i, p.y + 15.4); x.stroke(); }
      }
      const n = Math.max(2, Math.round(p.w / 74));
      for (let i = 0; i <= n; i++) {
        const X = p.x + 17 + ((p.w - 34) * i) / n;
        x.beginPath(); x.moveTo(X - 5, y - 0.6); x.lineTo(X + 5, y - 0.6); x.bezierCurveTo(X + 5, y + 4, X + 1.8, y + 4, X + 1.6, y + 9); x.arc(X, y + 9, 1.6, 0, Math.PI); x.bezierCurveTo(X - 1.8, y + 4, X - 5, y + 4, X - 5, y - 0.6); x.closePath();
        x.fillStyle = lin(x, X - 5, 0, X + 5, 0, [0, S[3]], [0.5, S[2]], [1, S[1]]); x.fill();
        x.strokeStyle = rgba(P.outline); x.lineWidth = 0.8; x.stroke();
        x.fillStyle = rgba(GOLD); x.beginPath(); x.arc(X, y + 2.4, 1.1, 0, TAU); x.fill();
        // dusty cobwebs in the corner of every bracket
        if (i < n) { x.strokeStyle = 'rgba(225,232,240,0.5)'; x.lineWidth = 0.35; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(X + 4 + k * 3, y); x.quadraticCurveTo(X + 3.4 + k * 0.7, y + k * 0.8, X + 2.4, y + k * 2.4); x.stroke(); } x.beginPath(); x.moveTo(X + 3, y); x.lineTo(X + 8, y + 5); x.stroke(); }
      }
    },
  },

  // pale mineral crust over faceted slate; gems glint in the depth
  prism: {
    hard: true, depth: 6,
    cap(x, y, d, cd, seed, P, o) {
      const C = P.cap;
      const f = facet(x, y, 9, 7, seed + 40);
      set(o, mix(C[3], C[1], Math.min(1, d / cd * 0.8 + f.v * 0.55)));
      if (f.v > 0.72) to(o, WHITE, 0.35);
      if (f.e < 0.6) to(o, WHITE, 0.4 * ss(0.6, 0, f.e));
      if (d > cd - 1.2) to(o, P.outline, ss(cd - 1.2, cd, d) * 0.5);
      if (d < 1.4) to(o, P.capLight, 1 - d / 1.8);
    },
    body(x, y, d, seed, P, o) {
      const f = facet(x, y, 26, 19, seed);
      const S = P.soil;
      set(o, f.v < 0.5 ? mix(S[1], S[2], f.v * 2) : mix(S[2], S[3], (f.v - 0.5) * 1.3));
      to(o, S[3], Math.max(0, f.s) * 0.35);
      if (f.e < 1.1) to(o, f.lit > 0 ? S[4] : P.outline, ss(1.1, 0.1, f.e) * (f.lit > 0 ? 0.4 : 0.6));
      to(o, S[1], (noise2(x * 0.5, y * 0.5, seed + 5) - 0.4) * 0.3);
      to(o, P.deep, sink(d, 104, 0.9));
    },
    surface(x, P, xa, xb, sy, seed) {
      const cols = PRISM.map(hx);
      cells(xa, xb, 15, 8, (c, wx) => {
        const h = hash(c, 1, seed);
        if (h > 0.42) return;
        const X = wx + hash(c, 2, seed) * 12;
        if (X < xa + 2 || X > xb - 2) return;
        const col = mix(P.cap[3], cols[Math.floor(hash(c, 3, seed) * cols.length)], 0.55);
        for (let k = 0; k < 3; k++) {
          x.save(); x.translate(X + (k - 1) * 1.5, sy + 0.6); x.rotate((k - 1) * 0.5 + (h - 0.2));
          crystal(x, rng(c * 7 + k + seed), 3 + hash(c, 4 + k, seed) * 4.5, 1.7, col); x.restore();
        }
      });
    },
    ground(x, P, xa, xb, gy, _b, seed) {
      const cols = PRISM.map(hx);
      cells(xa, xb, 74, 40, (c, wx) => {
        const X = wx + hash(c, 51, seed) * 60, Y = gy + 24 + hash(c, 52, seed) * 46, col = cols[Math.floor(hash(c, 53, seed) * cols.length)];
        if (hash(c, 54, seed) < 0.28) return;
        const n = 3 + Math.floor(hash(c, 55, seed) * 3), fade = 1 - (Y - gy) / 125;
        glow(x, X, Y, 30, col, 0.3 * fade);
        for (let k = 0; k < n; k++) { x.save(); x.translate(X, Y); x.rotate(((k - (n - 1) / 2) * 1.35) / Math.max(1, n - 2) + (hash(c, 56, seed) - 0.5) * 1.2); crystal(x, rng(c * 31 + k), 6 + hash(c, 60 + k, seed) * 9, 4, mix(col, P.deep, 0.25), 0.4 + fade * 0.55); x.restore(); }
      });
    },
    trim(x, P, p, seed) {
      // crystals of every colour hang under the ledge
      const R = rng(p.x * 13 + p.y + seed), cols = PRISM.map(hx);
      for (let X = p.x + 7; X < p.x + p.w - 7; X += 7 + R() * 17) {
        const col = cols[Math.floor(R() * cols.length)], n = 1 + Math.floor(R() * 3), edge = Math.min(1, Math.min(X - p.x, p.x + p.w - X) / 26);
        for (let k = 0; k < n; k++) { x.save(); x.translate(X + k * 2.4, p.y + 9); x.rotate(Math.PI + (k - (n - 1) / 2) * -0.28 + (R() - 0.5) * 0.15); crystal(x, R, (5 + R() * 9) * (0.55 + edge * 0.45), 2.6 + R() * 1.2, mix(P.cap[2], col, 0.75)); x.restore(); }
      }
    },
  },

  // riveted brass deck on iron beams
  brass: {
    hard: true, depth: 5, under: 11,
    cap(x, y, d, cd, seed, P, o) {
      const C = P.cap, seg = Math.floor(x / 48), lx = x - seg * 48;
      const brushed = noise2(x * 0.14, y * 3.2, seed) * 0.5 + noise2(x * 0.02, y * 0.2, seed + 2) * 0.5;
      set(o, mix(C[3], C[1], Math.min(1, (d / cd) * 0.85 + brushed * 0.35)));
      if (hash(seg, 3, seed) > 0.72) to(o, hx('#5aa08c'), 0.28 * noise2(x * 0.2, y * 0.4, seed + 5) * 1.6); // verdigris
      // tread plate dashes
      const tx = ((x % 7) + 7) % 7, up = Math.floor(x / 7) % 2 ? 1 : -1;
      const td = Math.abs((tx - 3.5) * 0.8 + up * (d - 2.6) * 0.8);
      if (d > 1.5 && d < 4 && td < 0.7) to(o, C[4], 0.6 * ss(0.7, 0.2, td));
      if (lx < 0.7) to(o, P.outline, 0.75); else if (lx < 1.5) to(o, C[4], 0.5);
      if (d > cd - 0.9) to(o, P.outline, 0.75);
      if (d < 1) to(o, C[4], 0.9 - d * 0.7);
    },
    body(x, y, d, seed, P, o) {
      const S = P.soil;
      if (d < 16) {
        // I-beam: flange, web, flange
        const dd = d - 5;
        const br = noise2(x * 0.1, y * 2.4, seed + 9);
        set(o, mix(S[2], S[1], br * 0.6));
        if (dd < 1.6) to(o, S[3], 0.75); else if (dd < 2.6) to(o, P.outline, 0.7); else if (dd > 9.4 && dd < 10.2) to(o, P.outline, 0.7); else if (dd >= 10.2) to(o, S[3], 0.45);
      } else {
        const ph = 27, row = Math.floor((d - 16) / ph), pw = 58, ox = (row % 2) * 29, bx = Math.floor((x + ox) / pw), lx = x + ox - bx * pw, ly = d - 16 - row * ph;
        const v = hash(bx, row, seed);
        const br = noise2(x * 0.08, y * 1.6, seed + 6) * 0.6 + noise2(x * 0.05, y * 0.05, seed + 8) * 0.4;
        set(o, mix(S[2], S[1], br * 0.7 + v * 0.35));
        if (v > 0.72) to(o, P.cap[1], 0.4);                                 // copper patch
        const rust = ss(0.62, 0.85, noise2(x * 0.09, y * 0.12, seed + 14)); to(o, hx('#8a4a24'), rust * 0.4);
        const sd = rr(lx, ly, pw, ph, 1.2);
        if (sd > -1.5) to(o, (ly < 2 || lx < 2) ? S[3] : P.outline, ss(-1.5, -0.4, sd) * 0.6);
        if (sd > -0.5) to(o, P.outline, 0.7);
        const qx = Math.min(Math.abs(lx - 4.5), Math.abs(lx - pw + 4.5), Math.abs(lx - pw / 2)), qy = Math.min(Math.abs(ly - 4.5), Math.abs(ly - ph + 4.5));
        const q = Math.hypot(qx, qy);
        if (q < 2) to(o, q < 1.2 ? S[4] : P.outline, q < 1.2 ? 0.55 * ss(1.2, 0.5, q) : 0.35);
      }
      to(o, P.deep, sink(d, 108, 0.95));
    },
    ground(x, P, xa, xb, gy, _b, seed) {
      const S = P.soil;
      cells(xa, xb, 24, 4, (_c, wx) => { // beam rivets
        x.fillStyle = rgba(P.outline, 0.8); x.beginPath(); x.arc(wx + 0.3, gy + 11.2, 1.5, 0, TAU); x.fill();
        x.fillStyle = lin(x, wx - 1, gy + 9.6, wx + 1, gy + 12, [0, P.cap[4]], [1, P.cap[1]]); x.beginPath(); x.arc(wx, gy + 10.8, 1.25, 0, TAU); x.fill();
      });
      // copper main running through the deck, with flanges
      const py = gy + 34, pr = 4.6, cop = hx('#b8683a'), hot = hx('#ffcf9a');
      x.fillStyle = rgba(P.outline, 0.55); x.fillRect(xa - 2, py - pr + 1.2, xb - xa + 4, pr * 2 + 1.6);
      x.fillStyle = tubeV(x, py - pr, py + pr, mix(cop, P.deep, 0.22), hot); x.fillRect(xa - 2, py - pr, xb - xa + 4, pr * 2);
      cells(xa, xb, 96, 8, (_c, wx) => { x.fillStyle = tubeV(x, py - pr - 2, py + pr + 2, mix(P.cap[2], P.deep, 0.2), hot); x.beginPath(); x.roundRect(wx, py - pr - 1.8, 5, pr * 2 + 3.6, 1); x.fill(); x.strokeStyle = rgba(P.outline, 0.7); x.lineWidth = 0.7; x.stroke(); });
      // furnace slots glowing between the plates
      cells(xa, xb, 210, 60, (c, wx) => {
        const X = wx + 40 + hash(c, 71, seed) * 110, Y = gy + 49;
        if (hash(c, 72, seed) < 0.3) return;
        glow(x, X + 15, Y + 9, 46, hx('#ff8a30'), 0.42);
        x.fillStyle = rgba(hx('#241410')); x.beginPath(); x.roundRect(X - 2, Y - 2, 34, 22, 3); x.fill();
        x.strokeStyle = rgba(S[3], 0.8); x.lineWidth = 1; x.stroke();
        for (let i = 0; i < 4; i++) { x.fillStyle = lin(x, 0, Y + i * 4.8, 0, Y + 3 + i * 4.8, [0, hx('#fff0a0')], [1, hx('#ff7a20')]); x.beginPath(); x.roundRect(X + 2, Y + 0.6 + i * 4.8, 26, 2.7, 1.2); x.fill(); }
      });
    },
    trim(x, P, p) {
      const S = P.soil;
      const n = Math.max(3, Math.round(p.w / 22));
      for (let i = 0; i <= n; i++) {
        const X = p.x + 5 + ((p.w - 10) * i) / n;
        x.fillStyle = rgba(P.outline, 0.8); x.beginPath(); x.arc(X + 0.3, p.y + 8.3, 1.35, 0, TAU); x.fill();
        x.fillStyle = lin(x, X - 1, p.y + 7, X + 1, p.y + 9, [0, P.cap[4]], [1, P.cap[1]]); x.beginPath(); x.arc(X, p.y + 8, 1.1, 0, TAU); x.fill();
      }
      // lattice truss below, tapering to the ends
      const m = Math.max(3, Math.round(p.w / 20)), y0 = p.y + 11.4, y1 = p.y + 19;
      const xs = (i: number) => p.x + 10 + ((p.w - 20) * i) / m;
      const strut = (a: number, b: number, c: number, d: number, w: number) => { x.lineCap = 'round'; x.strokeStyle = rgba(P.outline); x.lineWidth = w + 1.1; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
      const face = (a: number, b: number, c: number, d: number, w: number) => { x.strokeStyle = rgba(mix(S[2], S[3], 0.5)); x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
      for (const f of [strut, face]) {
        for (let i = 0; i < m; i++) { const mid = (xs(i) + xs(i + 1)) / 2; f(xs(i), y0, mid, y1, 1.1); f(mid, y1, xs(i + 1), y0, 1.1); }
        f((xs(0) + xs(1)) / 2, y1, (xs(m - 1) + xs(m)) / 2, y1, 1.5);
      }
    },
  },

  // white marble and gold inlay over night-blue stone set with stars
  astral: {
    hard: true, depth: 6, under: 11,
    cap(x, y, d, cd, seed, P, o) {
      const C = P.cap;
      const vein = Math.abs(Math.sin(x * 0.055 + noise2(x * 0.06, y * 0.12, seed) * 7));
      set(o, mix(WHITE, C[2], Math.min(1, d / cd + 0.12)));
      if (vein < 0.07) to(o, C[1], 0.4 * ss(0.07, 0, vein));
      const lx = ((x % 40) + 40) % 40; if (lx < 0.6) to(o, C[1], 0.7);
      if (d > cd - 2) gilt(o, (d - cd + 2) / 2);
    },
    body(x, y, d, seed, P, o) {
      const S = P.soil;
      const bh = 31, row = Math.floor((d - 6) / bh), bw = 78, ox = (row % 2) * 39, bx = Math.floor((x + ox) / bw), lx = x + ox - bx * bw, ly = d - 6 - row * bh;
      const n = noise2(x * 0.03, y * 0.045, seed) * 0.6 + noise2(x * 0.11, y * 0.13, seed + 1) * 0.4;
      set(o, mix(S[1], S[3], n * 0.75 + hash(bx, row, seed) * 0.16));
      const vein = Math.abs(noise2(x * 0.045 + 9, y * 0.075, seed + 3) - 0.5);
      if (vein < 0.018) to(o, S[4], 0.42 * ss(0.018, 0, vein));
      const sd = rr(lx, ly, bw, bh, 0.8);
      if (sd > -1.8) to(o, (ly < 2 || lx < 2) ? S[3] : S[0], ss(-1.8, -0.7, sd) * 0.5);
      if (sd > -0.55) to(o, GOLD, 0.5);
      if (d < 9) to(o, S[0], ss(9, 6, d) * 0.6);
      to(o, P.deep, sink(d, 122, 0.95));
    },
    ground(x, P, xa, xb, gy, _b, seed) {
      // inlaid constellations and moon medallions
      cells(xa, xb, 156, 80, (c, wx) => {
        const X = wx + 30 + hash(c, 81, seed) * 70, Y = gy + 37;
        const R = rng(c * 991 + seed);
        if (hash(c, 82, seed) < 0.4) {
          x.strokeStyle = rgba(GOLD, 0.85); x.lineWidth = 0.9; x.beginPath(); x.arc(X, Y, 13, 0, TAU); x.stroke();
          x.lineWidth = 0.4; x.beginPath(); x.arc(X, Y, 11, 0, TAU); x.stroke();
          for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r1 = i % 3 ? 14.6 : 17; x.beginPath(); x.moveTo(X + Math.cos(a) * 13, Y + Math.sin(a) * 13); x.lineTo(X + Math.cos(a) * r1, Y + Math.sin(a) * r1); x.stroke(); }
          x.fillStyle = lin(x, X - 8, Y - 8, X + 8, Y + 8, [0, GOLD_HI], [1, GOLD]); x.beginPath(); x.arc(X, Y, 8, 0.6, TAU - 0.6); x.arc(X + 3.4, Y, 5.7, TAU - 0.9, 0.9, true); x.closePath(); x.fill();
          sparkle(x, X + 4.4, Y, 3, GOLD_HI);
        } else {
          const pts = Array.from({ length: 5 + Math.floor(R() * 3) }, (_, i) => [X - 34 + i * 13 + R() * 6, Y - 10 + R() * 24] as const);
          x.strokeStyle = rgba(hx('#a8c8ff'), 0.45); x.lineWidth = 0.45; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
          pts.forEach(([a, b], i) => sparkle(x, a, b, i % 2 ? 2.2 : 3.4, i % 3 ? hx('#cfe0ff') : GOLD_HI, 0.9));
        }
      });
    },
    trim(x, P, p) {
      // stepped gold cornice with a hanging star lantern in the middle of each bay
      const y = p.y + 11;
      x.fillStyle = rgba(P.outline); x.beginPath(); x.roundRect(p.x + 7, y - 0.4, p.w - 14, 4.4, 1.6); x.fill();
      x.fillStyle = lin(x, 0, y, 0, y + 3.6, [0, P.soil[3]], [1, P.soil[1]]); x.beginPath(); x.roundRect(p.x + 7.7, y - 0.4, p.w - 15.4, 3.7, 1.4); x.fill();
      x.fillStyle = rgba(GOLD); x.fillRect(p.x + 8, y - 0.5, p.w - 16, 0.9);
      const n = Math.max(1, Math.round(p.w / 90));
      for (let i = 0; i < n; i++) {
        const X = p.x + (p.w * (i + 0.5)) / n;
        x.strokeStyle = rgba(GOLD); x.lineWidth = 0.6; x.beginPath(); x.moveTo(X, y + 3); x.lineTo(X, y + 7.4); x.stroke();
        glow(x, X, y + 9, 9, hx('#bcd4ff'), 0.6); sparkle(x, X, y + 9, 3.8, GOLD_HI);
      }
      for (let X = p.x + 14; X < p.x + p.w - 10; X += 18) { x.fillStyle = rgba(GOLD, 0.9); x.beginPath(); x.moveTo(X, p.y + 7); x.lineTo(X + 1.6, p.y + 8.6); x.lineTo(X, p.y + 10.2); x.lineTo(X - 1.6, p.y + 8.6); x.fill(); }
    },
  },
};

/** The spectrum used by crystals, beams and glints in the caverns. */
export const PRISM = ['#58e8ff', '#ff7ab0', '#ffc860', '#7cf0a8', '#7ea2ff', '#f4f8ff'];

/** Voronoi facets: value, slope light, distance to the nearest edge and edge lighting. */
function facet(x: number, y: number, cw: number, ch: number, seed: number): { v: number; s: number; e: number; lit: number } {
  const cx = Math.floor(x / cw), cy = Math.floor(y / ch);
  let d1 = 1e9, d2 = 1e9, bx = 0, by = 0, ex = 0, ey = 0, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const px = (cx + i + 0.15 + hash(cx + i, cy + j, seed) * 0.7) * cw, py = (cy + j + 0.15 + hash(cx + i, cy + j, seed + 1) * 0.7) * ch;
    const dx = (x - px) / cw, dy = (y - py) / ch, d = dx * dx + dy * dy;
    if (d < d1) { d2 = d1; ex = bx; ey = by; d1 = d; bx = px; by = py; id = hash(cx + i, cy + j, seed + 2); } else if (d < d2) { d2 = d; ex = px; ey = py; }
  }
  const dir = (bx - ex) / cw + (by - ey) / ch * 1.4;
  return { v: id, s: -((x - bx) / cw + (y - by) / ch), e: (Math.sqrt(d2) - Math.sqrt(d1)) * cw * 0.5, lit: dir };
}

// ------------------------------------------------------------------ ropes
type RopePainter = (x: X2D, X: number, y1: number, y2: number) => void;
export const ARCANE_ROPES: Partial<Record<ArcaneRope, RopePainter>> = {
  /** thick braided spider silk */
  silk(x, X, y1, y2) {
    x.lineCap = 'round';
    const strand = (ph: number, w: number, c: RGB, a: number) => { x.strokeStyle = rgba(c, a); x.lineWidth = w; x.beginPath(); for (let y = y1; y <= y2; y += 1) { const s = X + Math.sin(y * 0.42 + ph) * 1.5; if (y === y1) x.moveTo(s, y); else x.lineTo(s, y); } x.stroke(); };
    strand(0, 3.2, hx('#2a2636'), 0.9); strand(Math.PI, 3.2, hx('#2a2636'), 0.9);
    strand(0, 1.9, hx('#b8c0d4'), 1); strand(Math.PI, 1.9, hx('#e4eaf6'), 1); strand(Math.PI + 0.3, 0.6, WHITE, 0.9);
    x.lineWidth = 0.5; x.strokeStyle = 'rgba(232,238,250,0.75)';
    for (let y = y1 + 9; y < y2 - 4; y += 17) { const s = Math.floor(y / 17) % 2 ? 1 : -1; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + s * 4, y + 1, X + s * 6, y + 5); x.stroke(); }
    // anchoring web at the top
    for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(X, y1 + 7); x.lineTo(X + k * 3.6, y1 - 1); x.stroke(); }
    x.beginPath(); x.moveTo(X - 4.6, y1 + 1.4); x.quadraticCurveTo(X, y1 + 5, X + 4.6, y1 + 1.4); x.stroke();
  },
  brassladder(x, X, y1, y2) {
    const c = hx('#c08a3e'), d = hx('#3a2418'), l = hx('#ffe2a0');
    for (let y = y1 + 5; y <= y2 - 1; y += 8) {
      x.fillStyle = rgba(d); x.beginPath(); x.roundRect(X - 5.4, y - 1.5, 10.8, 3.2, 1.4); x.fill();
      x.fillStyle = tubeV(x, y - 1.1, y + 1.1, c, l, 0.7); x.beginPath(); x.roundRect(X - 5.4, y - 1, 10.8, 2.1, 1); x.fill();
    }
    for (const s of [-1, 1]) {
      const cx = X + s * 5.6;
      x.fillStyle = rgba(d); x.beginPath(); x.roundRect(cx - 1.7, y1 - 2.4, 3.4, y2 - y1 + 2.8, 1.5); x.fill();
      x.fillStyle = lin(x, cx - 1.2, 0, cx + 1.2, 0, [0, l], [0.45, c], [1, adjust(c, -0.18)]); x.beginPath(); x.roundRect(cx - 1.2, y1 - 2, 2.4, y2 - y1 + 2, 1.2); x.fill();
      for (let y = y1 + 1; y < y2; y += 32) { x.fillStyle = rgba(d); x.fillRect(cx - 1.9, y - 0.4, 3.8, 2.8); x.fillStyle = rgba(mix(c, l, 0.4)); x.fillRect(cx - 1.6, y, 3.2, 2); }
    }
  },
  /** golden chain set with small stars */
  starchain(x, X, y1, y2) {
    const d = hx('#4a3416');
    for (let y = y1, i = 0; y <= y2 - 1; y += 3.4, i++) {
      const v = i % 2 === 0;
      for (const [w, c] of [[1.9, d], [1.05, v ? GOLD_HI : GOLD]] as [number, RGB][]) { x.strokeStyle = rgba(c); x.lineWidth = w; x.beginPath(); x.ellipse(X, y + 1.7, v ? 1.6 : 0.6, 2.3, 0, 0, TAU); x.stroke(); }
    }
    for (let y = y1 + 17; y < y2 - 8; y += 34) { glow(x, X, y, 7, hx('#9ec4ff'), 0.7); sparkle(x, X, y, 5, WHITE); }
    x.fillStyle = rgba(d); x.beginPath(); x.roundRect(X - 4.6, y1 - 2.4, 9.2, 3.4, 1.5); x.fill();
    x.fillStyle = lin(x, 0, y1 - 2, 0, y1 + 0.8, [0, GOLD_HI], [1, GOLD]); x.beginPath(); x.roundRect(X - 4, y1 - 2, 8, 2.6, 1.2); x.fill();
  },
  /** a mineral root studded with small crystals */
  crystalvine(x, X, y1, y2) {
    const cols = PRISM.map(hx), sx = (y: number) => X + Math.sin(y * 0.13) * 1.3;
    const run = (w: number, c: RGB, o = 0) => { x.strokeStyle = rgba(c); x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); for (let y = y1; y <= y2; y += 1.5) if (y === y1) x.moveTo(sx(y) + o, y); else x.lineTo(sx(y) + o, y); x.stroke(); };
    run(4.2, hx('#123040')); run(2.8, hx('#5aa4b4')); run(0.9, hx('#d0fbff'), -0.7);
    let i = 0;
    for (let y = y1 + 6; y < y2 - 3; y += 8, i++) { const s = i % 2 ? 1 : -1; x.save(); x.translate(sx(y) + s * 0.8, y); x.rotate(s * 1.05); crystal(x, rng(i * 17 + Math.floor(X)), 5.5, 2.3, cols[i % cols.length]); x.restore(); }
  },
};
