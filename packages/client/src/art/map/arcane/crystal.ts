// ---------------------------------------------------------------------------
// Crystal biome: Prism Caverns. A sunlit teal cavern, not an abyss: daylight
// falls through a crack in the roof, splits inside giant prisms and lies in
// coloured bands over an underground lake.
// ---------------------------------------------------------------------------
import { pnoise, silhouette } from '../background';
import type { Theme } from '../theme';
import { X2D, RGB, Rng, LCtx, PCtx, TAU, WHITE, rgba, mix, adjust, hx, lin, glow, stamp, seedOf, mist, path, crystal, crystalCluster, sparkle, light, over, rng, lump } from './brush';
import { PRISM } from './caps';

const COLS = PRISM.map(hx);
const RAINBOW = ['#ff6a86', '#ffab5c', '#fff08a', '#8cf5a4', '#6fd8ff', '#9a8cff'].map(hx);

/** A white beam entering at (x0, y0) and leaving as a fan of spectral colours along `ang`. */
function spectrum(x: X2D, x0: number, y0: number, ang: number, len: number, spread: number, a: number): void {
  x.save(); x.translate(x0, y0); x.rotate(ang); x.globalCompositeOperation = 'lighter';
  const n = RAINBOW.length, st = spread / n;
  for (let i = 0; i < n; i++) {
    const a0 = -spread / 2 + i * st - st * 0.35, a1 = a0 + st * 1.7;
    const g = x.createRadialGradient(0, 0, 0, 0, 0, len);
    g.addColorStop(0, rgba(mix(RAINBOW[i], WHITE, 0.4), a)); g.addColorStop(0.35, rgba(RAINBOW[i], a * 0.62)); g.addColorStop(1, rgba(RAINBOW[i], 0));
    x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, len, a0, a1); x.closePath(); x.fill();
  }
  x.restore();
}

export function skyCavern(x: X2D, w: number, h: number, _t: Theme, seed: number): void {
  // daylight pouring through the roof into cave haze
  const R = rng(seed + 3), cx = w * 0.42;
  glow(x, cx, h * 0.5, w * 0.62, hx('#8ff0e4'), 0.5, h * 0.62); glow(x, cx, h * 0.1, w * 0.3, hx('#f2fff4'), 0.7, h * 0.4);
  for (let i = 0; i < 10; i++) glow(x, R() * w, h * (0.4 + R() * 0.4), 60 + R() * 90, hx(R() < 0.5 ? '#c8fff0' : '#8adcf0'), 0.13, 20 + R() * 20);
}

/** Rock mass hanging from the ceiling (or a floor when flipped) with a periodic edge, facet strokes and a lit rim. */
function ceiling(c: LCtx, seed: number, depth: number, amp: number, col: RGB, teeth: number): void {
  const { x, W, light: lt } = c;
  const n = pnoise(seed, W, 7, 0.9), y = (px: number) => depth + n(((px % W) + W) % W) * amp;
  for (let i = 0; i < teeth; i++) { // stalactites
    const px = c.R() * W, len = 20 + c.R() * 70, w2 = 5 + c.R() * 9;
    stamp(c, px, 20, seedOf(c.R), (_x, R) => { const y0 = y(px) - 8; path(_x, [-w2, y0, w2, y0, w2 * 0.35, y0 + len * 0.55, (R() - 0.5) * 2, y0 + len, -w2 * 0.4, y0 + len * 0.5]); _x.fillStyle = lin(_x, -w2, 0, w2, 0, [0, mix(col, lt, 0.32)], [0.4, col], [1, adjust(col, -0.05)]); _x.fill(); });
  }
  x.beginPath(); x.moveTo(-2, -4); for (let px = -2; px <= W + 2; px += 2) x.lineTo(px, y(px)); x.lineTo(W + 2, -4); x.closePath();
  x.fillStyle = lin(x, 0, 0, 0, depth + amp, [0, adjust(col, -0.08)], [1, mix(col, lt, 0.08)]); x.fill();
  facets(c, seed, 0, depth + amp, (px, py) => py < y(px) - 2, col);
}
/** Large flat planes scattered over a rock mass so it reads as cut mineral. */
function facets(c: LCtx, seed: number, y0: number, y1: number, inside: (x: number, y: number) => boolean, col: RGB): void {
  const R = rng(seed + 77), { W, light: lt } = c;
  for (let i = 0; i < 70; i++) {
    const px = R() * W, py = y0 + R() * (y1 - y0), s = 9 + R() * 22; if (!inside(px, py)) continue;
    stamp(c, px, s * 1.5, seedOf(R), (x, Q) => {
      const p: number[] = []; const n = 4 + Math.floor(Q() * 2); for (let k = 0; k < n; k++) { const a = (k / n) * TAU + Q() * 0.5; p.push(Math.cos(a) * s, py + Math.sin(a) * s * 0.55); }
      for (let k = 0; k < p.length; k += 2) if (!inside(((px + p[k]) % W + W) % W, p[k + 1])) return;
      path(x, p); x.fillStyle = Q() < 0.5 ? rgba(lt, 0.05 + Q() * 0.05) : rgba(adjust(col, -0.12), 0.14); x.fill();
    });
  }
}

/** Far wall: hazy giant prisms in front of the light well. */
function cavern(c: LCtx, seed: number): void {
  const { x, W, col, haze } = c;
  for (let i = 0; i < 9; i++) {
    const px = ((i + c.R() * 0.7) / 9) * W, s = seedOf(c.R), up = i % 3 !== 1;
    stamp(c, px, 150, s, (_x, R) => { _x.save(); _x.translate(0, up ? 330 : 40); if (!up) _x.scale(1, -1); crystalCluster(_x, R, 130 + R() * 90, [mix(haze, hx('#d6fff6'), 0.35), mix(haze, COLS[Math.floor(R() * 5)], 0.4), mix(col, haze, 0.55)], 4, 0.62, 0.5, 1.15); _x.restore(); });
  }
  ceiling(c, seed + 4, 38, 54, mix(col, haze, 0.18), 16);
  const n = pnoise(seed + 8, W, 5, 1.1); silhouette(c, (px) => 300 - n(px) * 44, mix(col, haze, 0.25), true);
  // light well
  for (const f of [0.36]) stamp(c, W * f, 90, 1, (_x) => { _x.globalCompositeOperation = 'lighter'; path(_x, [-10, 0, 16, 0, 74, 340, -62, 340]); _x.fillStyle = lin(_x, 0, 0, 0, 340, [0, hx('#eafff4'), 0.45], [0.6, hx('#c0fff0'), 0.16], [1, hx('#c0fff0'), 0]); _x.fill(); });
  mist(c, 268, 60, hx('#bdf6ee'), 0.3, 9); void x;
}

/** Mid cavern: the lake, its mirrored prisms, and beams breaking into colour. */
function lake(c: LCtx, seed: number): void {
  const { x, W, H, col, light: lt } = c;
  const SH = 296;
  ceiling(c, seed + 14, 74, 40, adjust(col, -0.05), 24);
  // hanging crystals
  for (let i = 0; i < 9; i++) { const px = ((i + c.R() * 0.8) / 9) * W; stamp(c, px, 50, seedOf(c.R), (_x, R) => { _x.translate(0, 88 + R() * 14); _x.scale(1, -1); crystalCluster(_x, R, 24 + R() * 34, [COLS[i % COLS.length], mix(COLS[i % COLS.length], col, 0.4)], 3 + Math.floor(R() * 2), 0.92, 0.5); }); }
  // water
  x.fillStyle = lin(x, 0, SH, 0, SH + 76, [0, hx('#b6fff2')], [0.12, hx('#5fd6dc')], [0.5, hx('#2a96b4')], [1, hx('#155878')]); x.fillRect(0, SH, W, H - SH);
  const groves: [number, number, number, RGB][] = [[0.1, 128, 5, COLS[0]], [0.33, 82, 4, COLS[2]], [0.56, 150, 5, COLS[1]], [0.79, 96, 4, COLS[3]], [0.93, 66, 3, COLS[4]]];
  for (const [f, h, n, cc] of groves) {
    const px = W * f, s = seedOf(c.R), pal = [cc, mix(cc, WHITE, 0.25), mix(cc, hx('#4aa8d0'), 0.45)];
    // mirrored in the lake, then standing on a rock islet
    stamp(c, px, 130, s, (_x, R) => { _x.save(); _x.beginPath(); _x.rect(-150, SH + 1, 300, 90); _x.clip(); _x.translate(0, SH + 6); _x.scale(1, -0.62); crystalCluster(_x, R, h, pal, n, 0.4, 0.56, 1.1); _x.restore(); });
    stamp(c, px, 130, s, (_x, R) => { _x.save(); _x.translate(0, SH + 2); crystalCluster(_x, R, h, pal, n, 0.97, 0.56, 1.1); _x.restore(); path(_x, [-h * 0.42, SH + 5, -h * 0.3, SH - 6, -h * 0.12, SH - 11, h * 0.1, SH - 9, h * 0.3, SH - 5, h * 0.44, SH + 5]); _x.fillStyle = lin(_x, 0, SH - 11, 0, SH + 5, [0, mix(col, lt, 0.4)], [1, adjust(col, -0.04)]); _x.fill(); });
  }
  // white light in, spectrum out
  for (const [f, h, dir] of [[0.12, 78, 0.42], [0.57, 96, 2.62]]) stamp(c, W * f, 300, 1, (_x) => {
    const y = SH - h; _x.save(); _x.globalCompositeOperation = 'lighter'; const s = dir < 1.5 ? 1 : -1;
    path(_x, [-s * 110, 60, -s * 98, 60, 2, y + 2, -2, y - 2]); _x.fillStyle = lin(_x, -s * 104, 60, 0, y, [0, WHITE, 0], [0.4, WHITE, 0.24], [1, WHITE, 0.6]); _x.fill(); _x.restore();
    spectrum(_x, 0, y, dir, 290, 0.44, 0.5); sparkle(_x, 0, y, 13, WHITE, 0.95);
  });
  // glints and ripples
  x.lineCap = 'round';
  for (let i = 0; i < 90; i++) { const k = c.R(), y = SH + 2 + k * k * 58, px = c.R() * W, l = 5 + k * 22 + c.R() * 10, a = 0.55 * (1 - k * 0.6), cc = c.R() < 0.3 ? c.R.pick(COLS) : WHITE; stamp(c, px, l, 1, (_x) => { _x.strokeStyle = rgba(cc, a); _x.lineWidth = 0.7 + k * 0.5; _x.beginPath(); _x.moveTo(-l / 2, y); _x.quadraticCurveTo(0, y - 0.8, l / 2, y); _x.stroke(); }); }
  mist(c, SH - 2, 16, hx('#d8fff6'), 0.24, 10);
}

/** Near shore: dark slate knolls with small clusters, leaving bays where the lake shows. */
function shore(c: LCtx, seed: number): void {
  const { W, col, light: lt } = c;
  const n = pnoise(seed + 31, W, 5, 0.9), n2 = pnoise(seed + 32, W, 22, 0.5);
  const ty = (px: number) => 352 - Math.pow(n(px), 1.6) * 62 - n2(px) * 8;
  for (let i = 0; i < 12; i++) { const px = ((i + c.R() * 0.8) / 12) * W, h = 26 + c.R() * 40, cc = COLS[(i * 2 + 1) % COLS.length]; stamp(c, px, 60, seedOf(c.R), (_x, R) => { _x.translate(0, ty(px) + 7); crystalCluster(_x, R, h, [adjust(mix(cc, col, 0.24), -0.15, 0.1), adjust(mix(cc, col, 0.36), -0.2, 0.1)], 3 + Math.floor(R() * 3), 1, 0.7, 1.05); }); }
  silhouette(c, ty, col, true);
  facets(c, seed + 5, 290, 400, (px, py) => py > ty(px) + 3, col); void lt;
}
export const CRYSTAL_LAYERS = { pr_cavern: cavern, pr_lake: lake, pr_shore: shore };

// ------------------------------------------------------------------ props
const raw = { raw: true } as const;
export const CRYSTAL_PROP_SIZE = { c_cluster: [48, 46], c_prism: [56, 88], c_geode: [40, 30], c_stalagmite: [30, 46], c_floating: [64, 78], c_bloom: [18, 20], c_shards: [22, 14], c_pebbles: [20, 10], c_arch: [84, 74] } as const satisfies Record<string, readonly [number, number]>;
export type CrystalProp = keyof typeof CRYSTAL_PROP_SIZE;
export const CRYSTAL_BIG: CrystalProp[] = ['c_cluster', 'c_prism', 'c_geode', 'c_stalagmite', 'c_floating', 'c_arch'];
const rockOf = (P: PCtx) => P.r.m('#4f8496', { dither: true, contrast: 1.05 });
const pal = (R: Rng, bright = 0.1): RGB[] => { const c = R.pick(COLS.slice(0, 5)); return [c, mix(c, WHITE, 0.2 + bright), mix(c, hx('#4a90d8'), 0.3)]; };
const rootRock = (P: PCtx, w: number, h: number) => P.r.poly(lump(P.R, P.cx - w, P.cx + w, P.by + 1, h, 8), rockOf(P), raw);
/** Dark contour behind vector crystals so they sit with the outlined sprites. */
function inked(P: PCtx, fn: (x: X2D) => void): void {
  over(P, (x) => {
    const K = P.r.K, c = document.createElement('canvas'); c.width = P.r.W; c.height = P.r.H; const q = c.getContext('2d')!; q.scale(K, K); fn(q);
    const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; const z = s.getContext('2d')!; z.drawImage(c, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#123448'; z.fillRect(0, 0, s.width, s.height);
    x.save(); x.scale(1 / K, 1 / K); const o = K * 0.6; for (let i = 0; i < 12; i++) x.drawImage(s, Math.cos((i / 12) * TAU) * o, Math.sin((i / 12) * TAU) * o); x.drawImage(c, 0, 0); x.restore();
  });
}

export const CRYSTAL_PROPS: Record<CrystalProp, (P: PCtx) => void> = {
  c_cluster(P) {
    const { R, cx, by } = P, c = pal(R), s = seedOf(R), n = 4 + Math.floor(R() * 2);
    inked(P, (x) => { x.translate(cx, by - 2); crystalCluster(x, rng(s), 36, c, n, 1, 0.66, 1.1); }); 
    over(P, (x) => { sparkle(x, cx - 4, by - 26, 5, WHITE, 0.9); }); rootRock(P, 17, 7); light(P, cx, by - 18, 36, rgbHex(c[0]), 0.1);
  },
  c_prism(P) {
    const { R, cx, by } = P, s = seedOf(R), c = R.pick([hx('#dff8ff'), hx('#c8fff0'), hx('#ffe2f0')]), sat = pal(R);
    over(P, (x) => { x.translate(cx - 1, by - 50); spectrum(x, 0, 0, 0.5, 34, 0.7, 0.42); });
    inked(P, (x) => { x.translate(cx, by - 2); x.save(); x.rotate(-0.42); x.translate(-5, 0); crystal(x, rng(s + 1), 40, 10, sat[0]); x.restore(); x.save(); x.rotate(0.5); x.translate(6, 0); crystal(x, rng(s + 2), 32, 9, sat[2]); x.restore(); x.save(); x.rotate(0.05); crystal(x, rng(s), 80, 21, mix(c, hx('#2fa6d8'), 0.72)); x.restore(); });
    over(P, (x) => sparkle(x, cx + 1, by - 62, 8, WHITE, 0.95)); rootRock(P, 21, 8); light(P, cx, by - 44, 48, '#5fd0e0', 0.03);
  },
  c_geode(P) {
    const { r, R, cx, by } = P, rk = rockOf(P), c = pal(R, 0.2), s = seedOf(R);
    r.ellipse(cx, by - 11, 17, 13, rk, raw); r.poly([cx - 18, by + 1, cx + 18, by + 1, cx + 15, by - 5, cx - 15, by - 5], rk, raw);
    over(P, (x) => { x.save(); x.beginPath(); x.ellipse(cx + 1, by - 12, 12.4, 9.2, -0.12, 0, TAU); x.fillStyle = '#eafcff'; x.fill(); x.beginPath(); x.ellipse(cx + 1, by - 12, 10.8, 7.8, -0.12, 0, TAU); x.clip(); x.fillStyle = lin(x, 0, by - 20, 0, by - 4, [0, adjust(c[0], -0.35)], [1, adjust(c[0], -0.15)]); x.fillRect(cx - 14, by - 24, 30, 24); const q = rng(s); for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU; x.save(); x.translate(cx + 1 + Math.cos(a) * 11.4, by - 12 + Math.sin(a) * 8.4); x.rotate(a - Math.PI / 2); crystal(x, q, 5 + q() * 4.4, 3.2, c[i % 3]); x.restore(); } glow(x, cx + 1, by - 12, 9, c[1], 0.7); x.restore(); sparkle(x, cx - 5, by - 15, 4, WHITE); });
    light(P, cx, by - 12, 28, rgbHex(c[0]), 0.12);
  },
  c_stalagmite(P) {
    const { r, R, cx, by } = P, rk = rockOf(P), h = 32 + R() * 10;
    r.poly([cx - 11, by + 1, cx - 7, by - 9, cx - 5, by - h * 0.55, cx - 1, by - h, cx + 3, by - h * 0.6, cx + 6, by - 12, cx + 11, by + 1], rk, raw); r.poly([cx + 3, by + 1, cx + 6, by - 13, cx + 9, by - 18, cx + 11, by - 9, cx + 13.5, by + 1], rk, raw);
    r.line(cx - 3, by - h * 0.8, cx - 5, by - 6, rk, 3, { raw: true, w: 0.7 }); r.line(cx + 1.4, by - h * 0.62, cx + 3, by - 5, rk, 1, { raw: true, w: 0.7 });
    const c = pal(R), s = seedOf(R); inked(P, (x) => { x.translate(cx - 7, by - 3); x.rotate(-0.35); crystalCluster(x, rng(s), 13, c, 3, 1, 0.7, 1.1); });
  },
  c_floating(P) {
    // a levitating octahedral prism over a carved plinth, splitting the daylight
    const { r, R, cx, by } = P, rk = rockOf(P), g = r.m('#dff4f4', { contrast: 0.7 }), y = by - 46;
    r.rect(cx - 13, by - 5, 26, 5, rk, raw); r.poly([cx - 9, by - 5, cx - 7, by - 15, cx + 7, by - 15, cx + 9, by - 5], rk, raw); r.rect(cx - 10, by - 18, 20, 3.4, g, raw); void R;
    over(P, (x) => {
      glow(x, cx, by - 20, 16, hx('#9ff8ff'), 0.6, 7); spectrum(x, cx + 3, y, 0.35, 31, 0.8, 0.62); x.save(); x.globalCompositeOperation = 'lighter'; path(x, [0, y - 24, 0, y - 20, cx - 4, y + 1, cx - 4, y - 2]); x.fillStyle = lin(x, 0, 0, cx, 0, [0, WHITE, 0], [1, WHITE, 0.7]); x.fill(); x.restore();
      const w = 12, h = 21, f = (p: number[], c: RGB) => { path(x, p); x.fillStyle = rgba(c); x.fill(); };
      x.lineJoin = 'round'; path(x, [cx, y - h, cx + w, y, cx, y + h, cx - w, y]); x.strokeStyle = '#1a4a60'; x.lineWidth = 1.8; x.stroke();
      f([cx, y - h, cx - w, y, cx - 3, y + 3], hx('#d2f8ff')); f([cx, y - h, cx - 3, y + 3, cx + w, y], hx('#5cc8e8')); f([cx, y + h, cx - w, y, cx - 3, y + 3], hx('#48a4d8')); f([cx, y + h, cx - 3, y + 3, cx + w, y], hx('#8f7ee0'));
      x.globalAlpha = 0.55; f([cx - 3, y + 3, cx + w, y, cx + 2, y + 9], hx('#ff8ab8')); f([cx - 1, y - 12, cx - 3, y + 3, cx + 5, y - 2], hx('#fff4b8')); x.globalAlpha = 1;
      x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 0.55; x.beginPath(); x.moveTo(cx, y - h); x.lineTo(cx - 3, y + 3); x.lineTo(cx, y + h); x.moveTo(cx - w, y); x.lineTo(cx - 3, y + 3); x.lineTo(cx + w, y); x.stroke(); sparkle(x, cx - 4, y - 7, 8, WHITE);
    }); light(P, cx, y, 46, '#5fd0e0', 0.03);
  },
  c_arch(P) {
    // two leaning giants meeting overhead
    const { R, cx, by } = P, c = pal(R), d = pal(R), s = seedOf(R);
    inked(P, (x) => { for (const [dx, a, len, w, cc] of [[-32, 0.5, 72, 15, c[0]], [32, -0.52, 70, 14, d[0]], [-36, -0.12, 30, 8, c[2]], [35, 0.16, 27, 8, d[2]], [-22, 0.75, 26, 7, c[1]], [24, -0.8, 24, 7, d[1]]] as [number, number, number, number, RGB][]) { x.save(); x.translate(cx + dx, by); x.rotate(a); crystal(x, rng(s + dx), len, w, cc); x.restore(); } });
    over(P, (x) => sparkle(x, cx, by - 61, 10, WHITE)); const rk = rockOf(P); P.r.poly(lump(R, 1, 21, by + 1, 6), rk, raw); P.r.poly(lump(R, P.cx * 2 - 21, P.cx * 2 - 1, by + 1, 6), rk, raw); light(P, cx, by - 52, 50, rgbHex(c[1]), 0.08);
  },
  c_bloom(P) {
    // mineral flower: translucent petals on a glassy stem
    const { R, cx, by } = P, c = pal(R, 0.1), h = 11 + R() * 3;
    over(P, (x) => { x.strokeStyle = '#2a6a78'; x.lineWidth = 1.7; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, by + 1); x.quadraticCurveTo(cx - 2, by - h * 0.5, cx, by - h); x.stroke(); x.strokeStyle = '#8ce8dc'; x.lineWidth = 0.8; x.stroke(); });
    inked(P, (x) => { x.translate(cx, by - h); for (const a of [-1.45, 1.45, -0.8, 0.8, 0]) { x.save(); x.rotate(a); crystal(x, rng(5), 7.6, 3.6, c[Math.abs(a) > 1 ? 2 : 0]); x.restore(); } x.save(); x.translate(-1, h); for (const a of [-1.1, 1.1]) { x.save(); x.rotate(a); crystal(x, rng(7), 6, 2.2, hx('#5ec8a8')); x.restore(); } x.restore(); });
    over(P, (x) => glow(x, cx, by - h - 2, 7, c[1], 0.7)); light(P, cx, by - h - 1, 16, rgbHex(c[0]), 0.2);
  },
  c_shards(P) { const { R, cx, by } = P, c = pal(R), s = seedOf(R); inked(P, (x) => { x.translate(cx, by + 1); crystalCluster(x, rng(s), 11, c, 5, 1, 1.0, 1.25); }); },
  c_pebbles(P) { const { r, by } = P, rk = rockOf(P); for (const [X, w, h] of [[5, 4.4, 3.4], [14, 5, 4.4], [9.6, 3.2, 2.4]]) r.ellipse(X, by - h * 0.7, w, h, rk, raw);  const mo = r.m('#8fd8d0'); r.ellipse(13, by - 6.4, 3, 1, mo, { ...raw, clip: rk, line: -1 }); r.ellipse(4, by - 4.6, 2.4, 0.8, mo, { ...raw, clip: rk, line: -1 }); },
};
function rgbHex(c: RGB): string { return '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
