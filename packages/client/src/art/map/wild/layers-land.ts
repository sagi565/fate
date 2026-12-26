// Parallax silhouettes for the autumn vale and the coast (beach and harbour).
import { RGB, mix, adjust, rgba } from '../../core/color';
import type { Rng } from '../../core/rng';
import { pnoise, silhouette, type LCtx } from '../background';
import { X, P2, WHITE, TAU, item, wrapX, smooth, polyPath, lin, glow, foliage, isPort } from './kit';

const base = (c: LCtx) => c.H - 160;

/** Clips to the area under a periodic top curve. */
function underClip(c: LCtx, ty: (x: number) => number) {
  const { x, W } = c;
  x.beginPath(); x.moveTo(-2, c.H);
  for (let px = -2; px <= W + 2; px += 1.5) x.lineTo(px, ty(wrapX(px, W)));
  x.lineTo(W + 2, c.H); x.closePath(); x.clip();
}

// ------------------------------------------------------------------ autumn
/** Patchwork fields lying on a hill: bands that follow the slope, each with its own crop and furrows. */
function fields(c: LCtx, ty: (x: number) => number, crops: RGB[], count: number, rows: number, a: number) {
  const { x, W } = c;
  x.save(); underClip(c, ty);
  for (let i = 0; i < count; i++) {
    const l = (i / count) * W + c.R() * 20, w = (W / count) * (0.7 + c.R() * 0.45), d0 = 6 + c.R() * 22, dh = 14 + c.R() * 20;
    item(c, l, w, (dx, r) => {
      const crop = r.pick(crops), skew = (r() - 0.5) * 30;
      const at = (t: number, k: number): P2 => { const px = l + w * t; return [px + dx + skew * k, ty(wrapX(px, W)) + d0 + dh * k]; };
      const edge: P2[] = [];
      for (let t = 0; t <= 1.001; t += 0.05) edge.push(at(t, 0));
      for (let t = 1; t >= -0.001; t -= 0.05) edge.push(at(t, 1));
      polyPath(x, edge); x.fillStyle = rgba(crop, a); x.fill();
      x.save(); x.clip();
      x.strokeStyle = rgba(adjust(crop, -0.1), a * 0.55); x.lineWidth = 0.8;
      for (let k = 0; k <= rows; k++) { x.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) { const [ax, ay] = at(t, k / rows); if (t === 0) x.moveTo(ax, ay); else x.lineTo(ax, ay); } x.stroke(); }
      x.strokeStyle = rgba(mix(crop, c.light, 0.5), a * 0.5); x.lineWidth = 0.5;
      for (let k = 0; k <= rows; k++) { x.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) { const [ax, ay] = at(t, (k - 0.35) / rows); if (t === 0) x.moveTo(ax, ay); else x.lineTo(ax, ay); } x.stroke(); }
      x.restore();
    });
  }
  x.restore();
}

const MAPLES: [RGB, RGB, RGB][] = [
  [[116, 34, 30], [190, 66, 38], [246, 142, 70]],
  [[134, 58, 22], [214, 112, 34], [255, 190, 86]],
  [[140, 92, 26], [222, 164, 50], [255, 226, 124]],
  [[96, 30, 40], [160, 46, 44], [226, 104, 72]],
];

function windmill(x: X, X0: number, by: number, h: number, wall: RGB, roof: RGB, light: RGB, ang: number) {
  const w = h * 0.2;
  polyPath(x, [[X0 - w, by], [X0 - w * 0.62, by - h * 0.72], [X0 + w * 0.62, by - h * 0.72], [X0 + w, by]]);
  x.fillStyle = lin(x, X0 - w, 0, X0 + w, 0, [0, mix(wall, light, 0.4)], [0.4, wall], [1, adjust(wall, -0.16)]); x.fill();
  x.beginPath(); x.moveTo(X0 - w * 0.8, by - h * 0.71); x.quadraticCurveTo(X0 - w * 0.5, by - h * 0.95, X0, by - h); x.quadraticCurveTo(X0 + w * 0.5, by - h * 0.95, X0 + w * 0.8, by - h * 0.71); x.closePath();
  x.fillStyle = lin(x, X0 - w, 0, X0 + w, 0, [0, mix(roof, light, 0.35)], [0.5, roof], [1, adjust(roof, -0.12)]); x.fill();
  // gallery, door, warm windows
  x.fillStyle = rgba(adjust(roof, -0.12)); x.fillRect(X0 - w * 1.05, by - h * 0.32, w * 2.1, h * 0.022);
  x.beginPath(); x.roundRect(X0 - w * 0.24, by - h * 0.14, w * 0.48, h * 0.14, [w * 0.24, w * 0.24, 0, 0]); x.fill();
  for (const [ox, oy] of [[-0.3, 0.46], [0.28, 0.46], [0, 0.6]]) { x.fillStyle = 'rgba(255,214,120,0.95)'; x.beginPath(); x.roundRect(X0 + ox * w - h * 0.014, by - h * oy, h * 0.028, h * 0.045, h * 0.012); x.fill(); }
  // lattice sails
  const hx = X0, hy = by - h * 0.79, L = h * 0.52;
  for (let k = 0; k < 4; k++) {
    x.save(); x.translate(hx, hy); x.rotate(ang + (k * Math.PI) / 2);
    x.fillStyle = rgba(mix([244, 226, 196], light, 0.2), 0.88); x.fillRect(L * 0.18, 0, L * 0.82, h * 0.085);
    x.strokeStyle = rgba(adjust(roof, -0.1)); x.lineWidth = h * 0.012;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(L, 0); x.stroke();
    x.lineWidth = h * 0.006; x.beginPath();
    for (let q = 0.18; q <= 1.001; q += 0.137) { x.moveTo(L * q, 0); x.lineTo(L * q, h * 0.085); }
    x.moveTo(L * 0.18, h * 0.045); x.lineTo(L, h * 0.045); x.moveTo(L * 0.18, h * 0.085); x.lineTo(L, h * 0.085); x.stroke();
    x.restore();
  }
  x.fillStyle = rgba(adjust(roof, -0.15)); x.beginPath(); x.arc(hx, hy, h * 0.022, 0, TAU); x.fill();
}

function barn(x: X, l: number, by: number, w: number, wall: RGB, roof: RGB, light: RGB) {
  const h = w * 0.42, rh = w * 0.36;
  x.fillStyle = lin(x, l, 0, l + w, 0, [0, mix(wall, light, 0.25)], [1, adjust(wall, -0.07)]); x.fillRect(l, by - h, w, h + 3);
  polyPath(x, [[l - w * 0.06, by - h + 1], [l + w * 0.12, by - h - rh * 0.65], [l + w * 0.3, by - h - rh], [l + w * 0.98, by - h - rh], [l + w * 1.08, by - h + 1]]);
  x.fillStyle = lin(x, 0, by - h - rh, 0, by - h, [0, mix(roof, light, 0.35)], [1, adjust(roof, -0.05)]); x.fill();
  x.strokeStyle = rgba(mix(wall, WHITE, 0.6), 0.8); x.lineWidth = w * 0.02;
  x.strokeRect(l + w * 0.12, by - h * 0.62, w * 0.24, h * 0.62); x.beginPath(); x.moveTo(l + w * 0.12, by - h * 0.62); x.lineTo(l + w * 0.36, by); x.moveTo(l + w * 0.36, by - h * 0.62); x.lineTo(l + w * 0.12, by); x.stroke();
  for (let k = 0; k < 2; k++) { x.fillStyle = 'rgba(255,214,120,0.9)'; x.fillRect(l + w * (0.52 + k * 0.22), by - h * 0.62, w * 0.09, w * 0.1); }
}

export function harvestFar(c: LCtx, seed: number) {
  const { x, W, top, col, acc, light, R } = c, S = c.L.height * base(c);
  const n0 = pnoise(seed + 3, W, 5, 1.1), n1 = pnoise(seed + 9, W, 4, 1.3);
  const t0 = (px: number) => top + (1 - n0(px)) * S * 0.7, t1 = (px: number) => top + S * 0.42 + (1 - n1(px)) * S * 0.45;
  silhouette(c, t0, mix(col, c.haze, 0.45));
  silhouette(c, t1, col);
  fields(c, t1, [mix(col, acc, 0.6), mix(col, light, 0.35), mix(col, [150, 120, 70], 0.4), mix(col, [196, 110, 60], 0.4)], 8, 7, 0.7);
  // hedgerows of tiny maples along the ridges
  for (const [ty, n, s] of [[t0, 34, 0.8], [t1, 46, 1.15]] as const) for (let i = 0; i < n; i++) {
    const px = R() * W, d = s === 0.8 ? 0 : R() < 0.5 ? 0 : 6 + R() * 40;
    item(c, px - 8, 16, (dx, r) => {
      const m = r.pick(MAPLES).map((q) => mix(q, col, 0.5)) as [RGB, RGB, RGB], rr = (2.6 + r() * 3.4) * s;
      foliage(x, r, px + dx, ty(wrapX(px, W)) + d - rr * 0.6, rr * 1.15, rr, m, 16, rr * 0.34);
    });
  }
}

export function harvestMid(c: LCtx, seed: number) {
  const { x, W, top, col, acc, light, R } = c, S = c.L.height * base(c);
  const n = pnoise(seed + 5, W, 4, 1.25);
  const ty = (px: number) => top + S * 0.4 + (1 - n(px)) * S * 0.42;
  silhouette(c, ty, col);
  fields(c, ty, [mix(col, acc, 0.7), mix(col, [120, 100, 50], 0.35), mix(col, [170, 80, 50], 0.4), mix(col, light, 0.22)], 6, 9, 0.75);
  // the vale's landmark: a mill on the highest shoulder, a barn further along
  let bx = 0; for (let px = 0; px < W; px += 4) if (ty(px) < ty(bx)) bx = px;
  item(c, bx - 60, 120, (dx) => windmill(x, bx + dx, ty(bx) + 3, S * 0.78, [214, 178, 136], [140, 62, 48], light, 0.42));
  const barnX = wrapX(bx + W * 0.42, W);
  item(c, barnX, 50, (dx) => barn(x, barnX + dx, ty(wrapX(barnX + 20, W)) + 5, 44, [168, 74, 54], [110, 58, 54], light));
  const barn2 = wrapX(bx + W * 0.74, W);
  item(c, barn2, 40, (dx) => barn(x, barn2 + dx, ty(wrapX(barn2 + 12, W)) + 10, 28, [206, 172, 128], [146, 84, 52], light));
  for (let i = 0; i < 26; i++) {
    const px = R() * W; if (Math.abs(px - bx) < 34 || Math.abs(px - barnX - 22) < 32) { R(); R(); continue; }
    const d = R() * 34;
    item(c, px - 16, 32, (dx, r) => {
      const m = r.pick(MAPLES).map((q) => mix(q, col, 0.32)) as [RGB, RGB, RGB], rr = 6 + r() * 6, y = ty(wrapX(px, W)) + d;
      x.fillStyle = rgba(mix(col, [70, 40, 34], 0.6)); x.fillRect(px + dx - 0.8, y - rr * 0.7, 1.6, rr * 0.9);
      foliage(x, r, px + dx, y - rr * 1.25, rr, rr * 0.86, m, 60, rr * 0.2);
    });
  }
  // round bales scattered over the stubble
  for (let i = 0; i < 16; i++) {
    const px = R() * W, d = 10 + R() * 44;
    item(c, px - 6, 12, (dx) => {
      const y = ty(wrapX(px, W)) + d, s = 2.4 + d * 0.03, hay: RGB = mix([226, 176, 88], col, 0.2);
      x.fillStyle = rgba([70, 40, 30], 0.25); x.beginPath(); x.ellipse(px + dx + 1, y + s * 0.8, s * 1.5, s * 0.4, 0, 0, TAU); x.fill();
      x.fillStyle = lin(x, 0, y - s, 0, y + s, [0, mix(hay, light, 0.5)], [1, adjust(hay, -0.16)]); x.beginPath(); x.ellipse(px + dx, y, s * 1.25, s, 0, 0, TAU); x.fill();
      x.strokeStyle = rgba(adjust(hay, -0.2), 0.7); x.lineWidth = 0.4; x.beginPath(); x.arc(px + dx - s * 0.2, y, s * 0.55, 0, TAU); x.stroke();
    });
  }
}

/** Near grove: bare forking trunks under layered crowns of leaf clusters, over a dusky leaf-strewn bank. */
export function mapleGrove(c: LCtx, seed: number) {
  const { x, W, col, acc, light, haze, top, R } = c, S = c.L.height * base(c);
  const n = pnoise(seed + 2, W, 4, 1.1);
  const ty = (px: number) => top + S * 0.6 + (1 - n(wrapX(px, W))) * 16;
  // hazy crowns behind
  for (let i = 0; i < 20; i++) {
    const px = (i + R() * 0.7) * (W / 20), y = ty(px) - S * (0.16 + R() * 0.2), rr = 17 + R() * 12;
    item(c, px - rr, rr * 2, (dx, r) => foliage(x, r, px + dx, y, rr, rr * 0.8, MAPLES[Math.floor(r() * 4)].map((q) => mix(mix(q, col, 0.45), haze, 0.4)) as [RGB, RGB, RGB], 90, 2.6));
  }
  x.beginPath(); x.moveTo(-4, c.H); for (let px = -4; px <= W + 4; px += 2) x.lineTo(px, ty(px)); x.lineTo(W + 4, c.H); x.closePath();
  x.fillStyle = lin(x, 0, top + S * 0.55, 0, base(c), [0, mix(mix(col, acc, 0.55), light, 0.16)], [0.3, mix(col, acc, 0.14)], [1, adjust(col, -0.04)]); x.fill();
  // leaf litter glinting on the bank
  for (let i = 0; i < 420; i++) {
    const px = R() * W, y = ty(px) + 2 + Math.pow(R(), 1.5) * 60, q = R.pick(MAPLES)[R() < 0.4 ? 2 : 1];
    x.fillStyle = rgba(mix(q, col, 0.4), 0.7); x.beginPath(); x.ellipse(px, y, 1.7, 0.7, (R() - 0.5) * 0.8, 0, TAU); x.fill();
  }
  const trunk: RGB = mix(col, [52, 28, 30], 0.62);
  const T = 11;
  for (let i = 0; i < T; i++) {
    const tx = (i + 0.15 + R() * 0.6) * (W / T), by = ty(tx) + 6, h = S * (0.62 + R() * 0.36);
    item(c, tx - h * 0.6, h * 1.2, (dx, r) => {
      const X0 = tx + dx, lean = (r() - 0.5) * h * 0.14, tw = h * 0.034 + 1;
      const fork = by - h * 0.46;
      x.lineCap = 'round';
      const limb = (ax: number, ay: number, mx: number, my: number, ex: number, ey: number, w: number) => {
        x.strokeStyle = rgba(trunk); x.lineWidth = w; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(mx, my, ex, ey); x.stroke();
        x.strokeStyle = rgba(mix(trunk, light, 0.4), 0.6); x.lineWidth = w * 0.28; x.beginPath(); x.moveTo(ax - w * 0.28, ay); x.quadraticCurveTo(mx - w * 0.28, my, ex - w * 0.2, ey); x.stroke();
      };
      x.beginPath(); x.moveTo(X0 + lean - tw * 0.8, fork); x.quadraticCurveTo(X0 - tw * 0.95, by - h * 0.12, X0 - tw * 1.25, by - h * 0.05); x.quadraticCurveTo(X0 - tw * 1.6, by, X0 - tw * 2.7, by + 3.5);
      x.quadraticCurveTo(X0 - tw * 1.2, by + 2.4, X0 - tw * 0.5, by + 5); x.quadraticCurveTo(X0 + tw * 0.2, by + 2.6, X0 + tw, by + 4.4); x.quadraticCurveTo(X0 + tw * 1.6, by + 2.6, X0 + tw * 2.8, by + 3.2);
      x.quadraticCurveTo(X0 + tw * 1.6, by - 0.5, X0 + tw * 1.2, by - h * 0.05); x.quadraticCurveTo(X0 + tw * 0.95, by - h * 0.12, X0 + lean + tw * 0.8, fork); x.closePath();
      x.fillStyle = lin(x, X0 - tw * 1.4, 0, X0 + tw * 1.4, 0, [0, mix(trunk, light, 0.38)], [0.4, trunk], [1, adjust(trunk, -0.08)]); x.fill();
      // bark furrows, then fallen leaves drifted round the roots
      x.lineWidth = 0.7;
      for (let k = 0; k < 5; k++) { const o = (k - 2) * tw * 0.34, a0 = by - h * (0.03 + r() * 0.08), a1 = by - h * (0.26 + r() * 0.16); x.strokeStyle = rgba(k < 2 ? mix(trunk, light, 0.42) : adjust(trunk, -0.1), 0.5); x.beginPath(); x.moveTo(X0 + o * 1.25, a0); x.quadraticCurveTo(X0 + o, (a0 + a1) / 2, X0 + lean * 0.6 + o * 0.8, a1); x.stroke(); }
      for (let k = 0; k < 46; k++) { const u = (r() + r() - 1) * tw * 4, q = r.pick(MAPLES)[r() < 0.5 ? 2 : 1]; x.fillStyle = rgba(mix(q, col, 0.3), 0.9); x.beginPath(); x.ellipse(X0 + u, by + 4.6 - (1 - Math.abs(u) / (tw * 4)) * 3.4 * r() + r() * 1.6, 1.8, 0.85, (r() - 0.5) * 1.2, 0, TAU); x.fill(); }
      const cy = by - h * 0.68, cx = X0 + lean;
      limb(cx, fork + 4, cx - h * 0.1, fork - h * 0.06, cx - h * 0.24, cy, tw * 0.95);
      limb(cx, fork + 4, cx + h * 0.1, fork - h * 0.08, cx + h * 0.26, cy - h * 0.02, tw * 0.95);
      limb(cx, fork + 2, cx + h * 0.02, cy, cx - h * 0.03, cy - h * 0.12, tw * 0.9);
      const pal = MAPLES[Math.floor(r() * 4)].map((q) => mix(mix(q, col, 0.36), haze, 0.13)) as [RGB, RGB, RGB];
      const blobs: [number, number, number][] = [[-0.27, 0.06, 0.15], [0.28, 0.05, 0.15], [0, 0.08, 0.17], [-0.17, -0.06, 0.18], [0.18, -0.07, 0.18], [0.01, -0.15, 0.19], [-0.08, -0.02, 0.14]];
      for (const [ox, oy, rr] of blobs) {
        const k = 0.88 + r() * 0.24;
        foliage(x, r, cx + ox * h, cy + oy * h, rr * h * k, rr * h * 0.8 * k, pal, 120, h * 0.021);
      }
    });
  }
  // a split-rail fence wandering along the bank, and dry grass round its posts
  const rail = mix(col, [150, 104, 78], 0.5), dry = mix(col, [214, 160, 84], 0.55);
  const fy = (px: number) => ty(px) + 19 + Math.sin((wrapX(px, W) * TAU * 3) / W) * 4;
  for (const [a, b] of [[20, 250], [330, 470], [560, 730]]) for (let px = a; px < b; px += 23) item(c, px - 8, 40, (dx, r) => {
    const X0 = px + dx, y = fy(px), h = 13 + r() * 2;
    x.lineCap = 'round';
    if (px + 23 < b) for (const k of [0.82, 0.45]) { const y2 = fy(px + 23); x.strokeStyle = rgba(adjust(rail, -0.07)); x.lineWidth = 2; x.beginPath(); x.moveTo(X0, y - h * k + r() * 1.4); x.lineTo(X0 + 23, y2 - h * k); x.stroke(); x.strokeStyle = rgba(mix(rail, light, 0.4), 0.8); x.lineWidth = 0.6; x.beginPath(); x.moveTo(X0, y - h * k - 0.4); x.lineTo(X0 + 23, y2 - h * k - 0.6); x.stroke(); }
    x.strokeStyle = rgba(rail); x.lineWidth = 2.8; x.beginPath(); x.moveTo(X0, y + 1); x.lineTo(X0 + (r() - 0.5) * 2, y - h); x.stroke();
    x.strokeStyle = rgba(mix(rail, light, 0.45), 0.8); x.lineWidth = 0.7; x.beginPath(); x.moveTo(X0 - 0.9, y); x.lineTo(X0 - 0.9, y - h + 0.6); x.stroke();
  });
  for (let i = 0; i < 70; i++) {
    const px = R() * W, y = ty(px) + 3 + R() * 44;
    item(c, px - 8, 16, (dx, r) => { for (let k = 0; k < 8; k++) { x.strokeStyle = rgba(r() < 0.4 ? mix(dry, light, 0.3) : mix(dry, col, 0.4), 0.85); x.lineWidth = 0.7; const l = (k - 3.5) * 0.9 + r() * 2, h = 4 + r() * 5; x.beginPath(); x.moveTo(px + dx + (k - 3.5) * 0.5, y); x.quadraticCurveTo(px + dx + (k - 3.5) * 0.6, y - h * 0.7, px + dx + l, y - h); x.stroke(); } });
  }
}

// ------------------------------------------------------------------ coast
const SAIL: RGB = [255, 250, 236];

function gulls(c: LCtx, n: number, y0: number, y1: number, s: number, a: number) {
  const { x, W, R } = c;
  for (let i = 0; i < n; i++) {
    const px = R() * W, y = y0 + R() * (y1 - y0), k = s * (0.6 + R() * 0.7), t = 0.4 + R() * 0.5;
    item(c, px - 8, 16, (dx) => {
      const X0 = px + dx;
      x.strokeStyle = rgba([250, 253, 255], a); x.lineWidth = k * 0.42; x.lineCap = 'round';
      x.beginPath(); x.moveTo(X0 - k * 3, y - k * t); x.quadraticCurveTo(X0 - k * 1.4, y - k * 1.5, X0, y); x.quadraticCurveTo(X0 + k * 1.4, y - k * 1.5, X0 + k * 3, y - k * t * 0.7); x.stroke();
      x.strokeStyle = rgba([80, 110, 130], a * 0.8); x.lineWidth = k * 0.3;
      x.beginPath(); x.moveTo(X0 - k * 3, y - k * t); x.lineTo(X0 - k * 2.5, y - k * (t + 0.28)); x.moveTo(X0 + k * 3, y - k * t * 0.7); x.lineTo(X0 + k * 2.5, y - k * (t * 0.7 + 0.32)); x.stroke();
    });
  }
}

/** Open ocean to a crisp horizon: depth bands, sun glitter, far islands, sails and gulls. */
export function openSea(c: LCtx, seed: number) {
  const { x, W, top, col, acc, haze, light, R } = c, B = base(c), S = B - top;
  gulls(c, 9, top - 90, top - 12, 1.7, 0.9);
  // far islands behind the horizon line
  for (let i = 0; i < 4; i++) {
    const l = (i + R() * 0.5) * (W / 4), w = 60 + R() * 90, h = 9 + R() * 17;
    item(c, l, w, (dx, r) => {
      const pts: P2[] = [[l + dx, top + 1]];
      for (let t = 0.08; t < 1; t += 0.09) pts.push([l + dx + w * t, top - h * Math.pow(Math.sin(t * Math.PI), 0.7) * (0.65 + r() * 0.4)]);
      pts.push([l + dx + w, top + 1]);
      x.beginPath(); smooth(x, pts); x.closePath();
      x.fillStyle = lin(x, 0, top - h, 0, top, [0, mix([104, 156, 168], haze, 0.35)], [1, mix([150, 196, 206], haze, 0.6)]); x.fill();
    });
  }
  x.fillStyle = lin(x, 0, top, 0, c.H, [0, mix(acc, haze, 0.18)], [0.05, acc], [0.26, mix(acc, col, 0.65)], [0.42, col], [1, mix(col, [120, 220, 210], 0.4)]);
  x.fillRect(0, top, W, c.H - top);
  x.fillStyle = rgba(mix(light, WHITE, 0.5), 0.75); x.fillRect(0, top - 0.3, W, 0.8);
  // swell lines and glitter: small and dense far away, long and loose near the shore
  x.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const t = Math.pow(R(), 1.7), y = top + 2 + t * (S + 60), px = R() * W, len = 2 + t * 26 * (0.5 + R());
    const lit = R() < 0.55;
    x.strokeStyle = lit ? rgba(mix(light, WHITE, 0.6), 0.2 + R() * 0.4) : rgba(adjust(acc, -0.12), 0.22); x.lineWidth = 0.35 + t * 1.1;
    for (const dx of [-W, 0, W]) { if (px + dx + len < 0 || px + dx > W) continue; x.beginPath(); x.moveTo(px + dx, y); x.quadraticCurveTo(px + dx + len / 2, y - 0.5 - t * 1.6, px + dx + len, y); x.stroke(); }
  }
  // sails near the horizon
  for (let i = 0; i < 5; i++) {
    const px = (i + 0.2 + R() * 0.6) * (W / 5), k = 0.7 + R() * 0.8, y = top + 3 + k * 5;
    item(c, px - 14, 28, (dx, r) => {
      const X0 = px + dx, h = 13 * k, red = r() < 0.35;
      x.fillStyle = rgba([255, 255, 255], 0.35); x.beginPath(); x.ellipse(X0, y + 1.4 * k, 7 * k, 0.8 * k, 0, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(X0 + 0.6 * k, y - h); x.quadraticCurveTo(X0 + 7.5 * k, y - h * 0.45, X0 + 6 * k, y - 1.6 * k); x.lineTo(X0 + 0.6 * k, y - 1.6 * k); x.closePath();
      x.fillStyle = rgba(red ? [230, 110, 84] : SAIL); x.fill();
      x.beginPath(); x.moveTo(X0 - 0.4 * k, y - h * 0.9); x.quadraticCurveTo(X0 - 4 * k, y - h * 0.4, X0 - 4.6 * k, y - 1.8 * k); x.lineTo(X0 - 0.4 * k, y - 1.8 * k); x.closePath();
      x.fillStyle = rgba(mix(SAIL, [150, 180, 200], 0.35)); x.fill();
      x.beginPath(); x.moveTo(X0 - 5.4 * k, y - 1.4 * k); x.lineTo(X0 + 6.4 * k, y - 1.4 * k); x.quadraticCurveTo(X0 + 4.6 * k, y + 1.3 * k, X0, y + 1.3 * k); x.quadraticCurveTo(X0 - 4 * k, y + 1.3 * k, X0 - 5.4 * k, y - 1.4 * k);
      x.fillStyle = rgba([110, 74, 62]); x.fill();
    });
  }
}

export function lighthouse(x: X, X0: number, by: number, h: number, light: RGB, haze: RGB, hz: number) {
  const H = (q: RGB) => mix(q, haze, hz), w = h * 0.105, ht = h * 0.74;
  const at = (k: number) => w * (1 - k * 0.36);
  const seg = (k0: number, k1: number, q: RGB) => {
    polyPath(x, [[X0 - at(k0), by - ht * k0], [X0 - at(k1), by - ht * k1], [X0 + at(k1), by - ht * k1], [X0 + at(k0), by - ht * k0]]);
    x.fillStyle = lin(x, X0 - w, 0, X0 + w, 0, [0, mix(H(q), light, 0.45)], [0.35, H(q)], [1, adjust(H(q), -0.16)]); x.fill();
  };
  // beam
  for (const s of [-1, 1]) {
    polyPath(x, [[X0, by - h * 0.83], [X0 + s * h * 1.05, by - h * 0.98], [X0 + s * h * 1.05, by - h * 0.7]]);
    x.fillStyle = lin(x, X0, 0, X0 + s * h * 1.05, 0, [0, [255, 246, 200], 0.42], [1, [255, 246, 200], 0]); x.fill();
  }
  for (let i = 0; i < 6; i++) seg(i / 6, (i + 1.01) / 6, i % 2 ? [214, 74, 62] : [250, 246, 236]);
  x.fillStyle = rgba(H([70, 82, 100]));
  x.beginPath(); x.roundRect(X0 - w * 0.92, by - ht - h * 0.028, w * 1.84, h * 0.028, 0.6); x.fill();
  x.fillStyle = 'rgba(255,240,170,1)'; x.fillRect(X0 - w * 0.48, by - ht - h * 0.12, w * 0.96, h * 0.094);
  x.strokeStyle = rgba(H([70, 82, 100])); x.lineWidth = h * 0.006;
  for (const o of [-0.48, 0, 0.48]) { x.beginPath(); x.moveTo(X0 + o * w, by - ht - h * 0.12); x.lineTo(X0 + o * w, by - ht - h * 0.02); x.stroke(); }
  x.beginPath(); x.moveTo(X0 - w * 0.7, by - ht - h * 0.118); x.quadraticCurveTo(X0 - w * 0.3, by - ht - h * 0.19, X0, by - h); x.quadraticCurveTo(X0 + w * 0.3, by - ht - h * 0.19, X0 + w * 0.7, by - ht - h * 0.118); x.closePath();
  x.fillStyle = lin(x, X0 - w, 0, X0 + w, 0, [0, mix(H([196, 62, 54]), light, 0.35)], [1, H([140, 40, 44])]); x.fill();
  glow(x, X0, by - h * 0.82, h * 0.24, [255, 236, 160], 0.7);
  for (const k of [0.22, 0.55]) { x.fillStyle = rgba(H([60, 80, 110])); x.beginPath(); x.roundRect(X0 - h * 0.012, by - ht * k - h * 0.05, h * 0.024, h * 0.05, h * 0.012); x.fill(); }
}

/** Weathered sea cliff: pale strata, sunlit west faces, a green crown and surf at its feet. `holes` cut arches. */
function cliff(c: LCtx, r: Rng, l: number, w: number, by: number, h: number, rock: RGB, grass: RGB, arch = false) {
  const { x, light } = c;
  const topP: P2[] = [], left: P2[] = [], right: P2[] = [];
  const nT = Math.max(4, Math.round(w / 9));
  const crown = (t: number) => by - h * (0.86 + 0.14 * Math.sin(t * 2.6 + 0.5));
  for (let i = 0; i <= 7; i++) { const t = i / 7; left.push([l + w * 0.09 * (1 - Math.pow(1 - t, 2)) + (r() - 0.5) * w * 0.022 - (1 - t) * 3, by + (crown(0) - by) * t]); right.push([l + w - w * 0.07 * (1 - Math.pow(1 - t, 2)) + (r() - 0.5) * w * 0.022 + (1 - t) * 4, by + (crown(1) - by) * t]); }
  const xl = left[7][0], xr = right[7][0];
  for (let i = 1; i < nT; i++) topP.push([xl + (xr - xl) * (i / nT), crown(i / nT) + (r() - 0.5) * 3]);
  const outline: P2[] = [...left, ...topP, ...right.slice().reverse()];
  const ax = l + w * 0.56, aw = w * 0.17, ah = h * 0.56;
  x.save();
  x.beginPath(); outline.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath();
  if (arch) { x.moveTo(ax - aw, by + 2); x.bezierCurveTo(ax - aw * 1.1, by - ah * 0.7, ax - aw * 0.5, by - ah, ax, by - ah); x.bezierCurveTo(ax + aw * 0.7, by - ah, ax + aw * 1.2, by - ah * 0.5, ax + aw, by + 2); x.closePath(); }
  x.clip('evenodd');
  x.fillStyle = lin(x, l, 0, l + w, 0, [0, mix(rock, light, 0.55)], [0.3, mix(rock, light, 0.16)], [0.7, rock], [1, adjust(rock, -0.14, 0.04, 10)]); x.fillRect(l - 12, by - h * 1.1, w + 24, h * 1.1 + 4);
  // strata
  let y = by - h; let k = 0;
  while (y < by) {
    const th = 2 + r() * 5, ph = r() * 9;
    x.fillStyle = rgba(k % 2 ? adjust(rock, -0.09, 0.02, 6) : mix(rock, light, 0.4), 0.22 + r() * 0.16);
    x.beginPath(); for (let q = l - 12; q <= l + w + 12; q += 5) x.lineTo(q, y + Math.sin(q * 0.07 + ph) * 1.3); for (let q = l + w + 12; q >= l - 12; q -= 5) x.lineTo(q, y + th + Math.sin(q * 0.07 + ph + 0.6) * 1.3); x.closePath(); x.fill();
    y += th + r() * 4; k++;
  }
  // buttresses: vertical planes, each lit left / shaded right
  const nb = Math.max(2, Math.round(w / 16));
  for (let i = 0; i < nb; i++) {
    const bx = l + (i + 0.3 + r() * 0.5) * (w / nb), bw = 4 + r() * 7, y0 = by - h * (0.55 + r() * 0.35);
    polyPath(x, [[bx, y0], [bx + bw * 0.5, y0 + 6], [bx + bw, by + 2], [bx - 1, by + 2]]); x.fillStyle = rgba(adjust(rock, -0.15, 0.05, 12), 0.36); x.fill();
    polyPath(x, [[bx, y0], [bx - 1, by + 2], [bx - bw * 0.7, by + 2]]); x.fillStyle = rgba(mix(rock, WHITE, 0.55), 0.32); x.fill();
  }
  x.strokeStyle = rgba(adjust(rock, -0.24, 0.04, 12), 0.4); x.lineWidth = 0.55;
  for (let i = 0; i < w / 6; i++) { const fx = l + r() * w, y0 = by - r() * h * 0.85, ln = 6 + r() * 18; x.beginPath(); x.moveTo(fx, y0); x.lineTo(fx + (r() - 0.5) * 3, y0 + ln * 0.5); x.lineTo(fx + (r() - 0.5) * 4, y0 + ln); x.stroke(); }
  x.fillStyle = lin(x, 0, by - 16, 0, by, [0, [40, 80, 96], 0], [1, [40, 80, 96], 0.5]); x.fillRect(l - 12, by - 16, w + 24, 20);
  x.restore();
  if (arch) { x.strokeStyle = rgba(adjust(rock, -0.22, 0.04, 12), 0.55); x.lineWidth = 1.6; x.beginPath(); x.moveTo(ax - aw, by); x.bezierCurveTo(ax - aw * 1.1, by - ah * 0.7, ax - aw * 0.5, by - ah, ax, by - ah); x.stroke(); }
  // green crown drooping over the edge
  const gp: P2[] = [left[7], ...topP, right[7]];
  x.beginPath(); gp.forEach(([a, b], i) => (i ? x.lineTo(a, b - 1.4) : x.moveTo(a - 1.5, b - 0.5)));
  for (let i = gp.length - 1; i >= 0; i--) { const q = gp[i]; x.quadraticCurveTo(q[0] + 3, q[1] + 7 + r() * 6, q[0] - 1, q[1] + 3 + r() * 3); }
  x.closePath(); x.fillStyle = lin(x, 0, by - h - 3, 0, by - h + 12, [0, mix(grass, light, 0.5)], [0.5, grass], [1, adjust(grass, -0.12)]); x.fill();
  // surf
  for (let i = 0; i < w / 5; i++) { const fx = l - 5 + r() * (w + 10); x.fillStyle = rgba([255, 255, 255], 0.5 + r() * 0.4); x.beginPath(); x.ellipse(fx, by + 0.6 + r() * 2, 3 + r() * 5, 0.9 + r() * 1.1, 0, 0, TAU); x.fill(); }
}

/** A three-masted ship at anchor (l = stern … bow at the right). */
function tallShip(x: X, r: Rng, cx: number, wl: number, k: number, hull: RGB, trim: RGB, light: RGB, haze: RGB, hz: number) {
  const H = (q: RGB) => mix(q, haze, hz), P = (u: number, v: number): P2 => [cx + u * k, wl - v * k];
  const line = (a: P2, b: P2, w: number, q: RGB, al = 1) => { x.strokeStyle = rgba(q, al); x.lineWidth = w * k; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); };
  x.lineCap = 'round';
  const wood = H([104, 66, 46]), rope = H([66, 54, 58]);
  const masts: [number, number][] = [[-40, 104], [0, 126], [38, 108]];
  // bowsprit, stays and shrouds behind the sails
  line(P(60, 26), P(98, 44), 1.8, wood);
  for (const [mx, mh] of masts) { for (const s of [-13, -7, 7, 13]) line(P(mx + s, 20), P(mx, mh * 0.72), 0.35, rope, 0.7); }
  line(P(96, 43), P(38, 104), 0.4, rope, 0.8); line(P(78, 35), P(38, 78), 0.4, rope, 0.8); line(P(38, 107), P(0, 124), 0.35, rope, 0.8); line(P(0, 124), P(-40, 103), 0.35, rope, 0.8); line(P(-40, 103), P(-72, 36), 0.35, rope, 0.8);
  // jib
  x.beginPath(); x.moveTo(...P(90, 41)); x.quadraticCurveTo(...P(60, 58), ...P(42, 92)); x.quadraticCurveTo(...P(48, 56), ...P(52, 36)); x.closePath(); x.fillStyle = rgba(H(mix(SAIL, [150, 180, 205], 0.25))); x.fill();
  for (const [mx, mh] of masts) {
    line(P(mx, 16), P(mx, mh), 2.1, wood); line(P(mx - 0.6, 16), P(mx - 0.6, mh), 0.6, mix(wood, light, 0.5));
    const levels = mh > 110 ? 3 : 2;
    for (let i = 0; i < levels; i++) {
      const y1 = 36 + (i * (mh - 48)) / levels, y2 = 36 + ((i + 1) * (mh - 48)) / levels - 4, w0 = 19 - i * 3.6, w1 = 16.5 - i * 3.6;
      line(P(mx - w1 - 2, y2 + 1), P(mx + w1 + 2, y2 + 1), 1.2, wood);
      x.beginPath(); x.moveTo(...P(mx - w1, y2)); x.lineTo(...P(mx + w1, y2)); x.quadraticCurveTo(...P(mx + w0 + 5, (y1 + y2) / 2), ...P(mx + w0, y1)); x.quadraticCurveTo(...P(mx + 2, y1 + 6), ...P(mx - w0, y1)); x.quadraticCurveTo(...P(mx - w0 + 3, (y1 + y2) / 2), ...P(mx - w1, y2)); x.closePath();
      x.fillStyle = lin(x, ...P(mx - w0, 0), ...P(mx + w0 + 4, 0), [0, H(mix(SAIL, light, 0.4))], [0.55, H(SAIL)], [1, H([204, 214, 222])]); x.fill();
      x.strokeStyle = rgba(H([172, 180, 192]), 0.7); x.lineWidth = 0.4 * k;
      for (const s of [-0.5, 0, 0.5]) { x.beginPath(); x.moveTo(...P(mx + w1 * s, y2)); x.quadraticCurveTo(...P(mx + w0 * s + 3, (y1 + y2) / 2), ...P(mx + w0 * s, y1 + 2)); x.stroke(); }
    }
    // pennant
    const sway = r() * 2; x.beginPath(); x.moveTo(...P(mx, mh)); x.quadraticCurveTo(...P(mx - 7, mh + 2 + sway), ...P(mx - 15, mh - 2)); x.quadraticCurveTo(...P(mx - 7, mh - 2 + sway), ...P(mx, mh - 5)); x.closePath(); x.fillStyle = rgba(H(trim)); x.fill();
  }
  // hull with raised stern, wales and a row of ports
  x.beginPath(); x.moveTo(...P(-74, 38)); x.lineTo(...P(-50, 36)); x.lineTo(...P(-48, 26)); x.quadraticCurveTo(...P(4, 14), ...P(48, 24)); x.lineTo(...P(66, 30)); x.quadraticCurveTo(...P(58, 8), ...P(46, 0)); x.lineTo(...P(-60, 0)); x.quadraticCurveTo(...P(-70, 14), ...P(-74, 38)); x.closePath();
  x.fillStyle = lin(x, ...P(0, 38), ...P(0, 0), [0, mix(H(hull), light, 0.28)], [0.45, H(hull)], [1, adjust(H(hull), -0.12)]); x.fill();
  x.save(); x.clip();
  const wale = (v: number, w: number, q: RGB) => { x.strokeStyle = rgba(q); x.lineWidth = w * k; x.beginPath(); x.moveTo(...P(-76, v + 10)); x.quadraticCurveTo(...P(0, v - 5), ...P(70, v + 10)); x.stroke(); };
  wale(16, 4.2, H([240, 222, 184])); wale(20.5, 1, H(trim)); wale(9, 0.8, adjust(H(hull), -0.14)); wale(4, 0.8, adjust(H(hull), -0.14));
  for (let i = 0; i < 9; i++) { const u = -46 + i * 11.5, v = 14.2 + Math.pow((u + 3) / 70, 2) * 9; x.fillStyle = rgba(H([58, 40, 40])); x.beginPath(); x.roundRect(P(u, 0)[0] - 1.9 * k, P(0, v)[1] - 1.7 * k, 3.8 * k, 3.4 * k, 0.6 * k); x.fill(); }
  x.restore();
  for (let i = 0; i < 3; i++) { const q = P(-69 + i * 6, 34); x.fillStyle = 'rgba(255,220,130,0.95)'; x.beginPath(); x.roundRect(q[0], q[1], 3.4 * k, 4 * k, 0.8 * k); x.fill(); }
  // reflection + ripple line
  x.fillStyle = lin(x, 0, wl, 0, wl + 16 * k, [0, H(adjust(hull, -0.05)), 0.4], [1, H(hull), 0]); x.beginPath(); x.moveTo(...P(-62, 0)); x.lineTo(...P(50, 0)); x.lineTo(...P(36, -14)); x.lineTo(...P(-48, -14)); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.65)'; x.beginPath(); x.ellipse(cx - 6 * k, wl + 0.4, 60 * k, 0.9 * k, 0, 0, TAU); x.fill();
}

export function seaMid(c: LCtx, seed: number) {
  const { x, col, acc, haze, light, top } = c, B = base(c), S = B - top;
  if (isPort(seed)) {
    // harbour roads: a breakwater with the lighthouse, tall ships and a sloop riding at anchor
    const wl = B - 40;
    item(c, 380, 380, (dx, r) => {
      const l = 480 + dx;
      for (let i = 0; i < 44; i++) { const t = r(), px = l + t * 160, hh = (6 + r() * 7) * (1 - Math.abs(t - 0.5) * 0.9); const s: RGB = mix([146, 152, 160], haze, 0.24 + r() * 0.12); x.fillStyle = lin(x, px, wl - hh, px + 5, wl, [0, mix(s, light, 0.5)], [1, adjust(s, -0.14)]); x.beginPath(); x.ellipse(px, wl - hh * 0.5, 5 + r() * 4, hh * 0.62, (r() - 0.5) * 0.5, 0, TAU); x.fill(); }
      lighthouse(x, l + 82, wl - 7, S * 0.82, light, haze, 0.12);
      for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.ellipse(l + r() * 160, wl + 1 + r() * 2, 4 + r() * 4, 1, 0, 0, TAU); x.fill(); }
    });
    item(c, 0, 340, (dx, r) => tallShip(x, r, 160 + dx, wl + 8, S * 0.0072, [128, 64, 46], [206, 66, 58], light, haze, 0.13));
    item(c, 280, 240, (dx, r) => tallShip(x, r, 392 + dx, wl - 2, S * 0.0046, [62, 88, 116], [236, 180, 70], light, haze, 0.3));
    item(c, 600, 220, (dx, r) => tallShip(x, r, 706 + dx, wl - 4, S * 0.0038, [150, 112, 74], [70, 150, 150], light, haze, 0.34));
    return;
  }
  const wl = B - 34, rock = col, grass = acc;
  item(c, -110, 400, (dx, r) => { cliff(c, r, 40 + dx, 200, wl, S * 0.74, rock, grass, true); lighthouse(x, 84 + dx, wl - S * 0.7, S * 0.44, light, haze, 0.18); });
  item(c, 220, 130, (dx, r) => { cliff(c, r, 262 + dx, 30, wl + 3, S * 0.5, rock, grass); cliff(c, r, 306 + dx, 17, wl + 6, S * 0.28, rock, grass); });
  item(c, 460, 280, (dx, r) => { cliff(c, r, 560 + dx, 136, wl - 2, S * 0.54, mix(rock, haze, 0.22), mix(grass, haze, 0.2)); cliff(c, r, 520 + dx, 26, wl + 4, S * 0.36, rock, grass); });
  gulls(c, 7, top + 4, top + S * 0.5, 2.2, 0.95);
}

/** Gabled waterfront house with coloured plaster, shutters and a tiled roof. */
function quayHouse(c: LCtx, r: Rng, l: number, by: number, w: number, h: number, wall: RGB, roof: RGB) {
  const { x, light } = c, ov = 2.4, rh = w * (0.42 + r() * 0.14);
  x.fillStyle = lin(x, l, 0, l + w, 0, [0, mix(wall, light, 0.35)], [0.25, wall], [1, adjust(wall, -0.09, 0, 8)]); x.fillRect(l, by - h, w, h + 6);
  // chimney
  x.fillStyle = rgba(adjust(roof, -0.08)); x.fillRect(l + w * 0.7, by - h - rh * 0.85, 4, rh * 0.7); x.fillRect(l + w * 0.7 - 0.8, by - h - rh * 0.87, 5.6, 1.6);
  polyPath(x, [[l - ov, by - h + 1.4], [l + w / 2, by - h - rh], [l + w + ov, by - h + 1.4]]);
  x.fillStyle = lin(x, l - ov, 0, l + w + ov, 0, [0, mix(roof, light, 0.34)], [0.49, mix(roof, light, 0.1)], [0.51, adjust(roof, -0.07)], [1, adjust(roof, -0.12)]); x.fill();
  x.save(); x.clip(); x.strokeStyle = rgba(adjust(roof, -0.16), 0.5); x.lineWidth = 0.5;
  for (let y = by - h - rh; y < by - h; y += 2.6) { x.beginPath(); for (let q = l - 4; q < l + w + 4; q += 3) x.arc(q + 1.5, y, 1.5, 0, Math.PI); x.stroke(); }
  x.restore();
  x.fillStyle = lin(x, 0, by - h + 1, 0, by - h + 6, [0, adjust(wall, -0.25), 0.5], [1, wall, 0]); x.fillRect(l, by - h + 1.4, w, 5);
  const cols = Math.max(2, Math.floor(w / 11)), sh = r.pick([[86, 130, 142], [60, 104, 130], [150, 84, 68], [96, 126, 92]] as RGB[]);
  for (let y = by - h + 7; y < by - 16; y += 14) for (let k = 0; k < cols; k++) {
    const wx = l + (k + 0.5) * (w / cols) - 2, lit = r() < 0.35;
    x.fillStyle = rgba([252, 248, 236], 0.9); x.fillRect(wx - 0.7, y - 0.7, 5.4, 7.6);
    x.fillStyle = lin(x, 0, y, 0, y + 6, lit ? [0, [255, 236, 170]] : [0, [120, 170, 196]], lit ? [1, [246, 186, 96]] : [1, [70, 116, 146]]); x.fillRect(wx, y, 4, 6.2);
    x.fillStyle = rgba([252, 248, 236], 0.9); x.fillRect(wx + 1.8, y, 0.4, 6.2); x.fillRect(wx, y + 2.8, 4, 0.4);
    x.fillStyle = rgba(sh); x.fillRect(wx - 2.7, y - 0.4, 1.9, 7); x.fillRect(wx + 4.8, y - 0.4, 1.9, 7);
  }
  // awninged shop front
  const aw = w * 0.62, al = l + w * 0.19, ay = by - 11, q = r.pick([[222, 92, 76], [70, 140, 160], [236, 176, 78]] as RGB[]);
  x.fillStyle = 'rgba(70,52,56,0.85)'; x.fillRect(al + 1, ay, aw - 2, 13);
  x.fillStyle = 'rgba(255,214,130,0.5)'; x.fillRect(al + 2.4, ay + 1, aw - 5, 7);
  const n = Math.max(4, Math.round(aw / 3.4)); for (let i = 0; i < n; i++) { const a = al - 1 + (i * (aw + 2)) / n, s = (aw + 2) / n; x.fillStyle = rgba(i % 2 ? [250, 244, 230] : q); x.beginPath(); x.moveTo(a + 0.6, ay - 3); x.lineTo(a + s + 0.05, ay - 3); x.lineTo(a + s + 0.05, ay + 2); x.arc(a + s / 2, ay + 2, s / 2, 0, Math.PI); x.closePath(); x.fill(); }
}

/** Harbour crane: timber A-frame with a jib and a hanging crate. */
function crane(x: X, X0: number, by: number, h: number, wood: RGB, light: RGB) {
  const ln = (a: number, b: number, d: number, e: number, w: number, q = wood) => { x.strokeStyle = rgba(q); x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); };
  x.lineCap = 'round';
  ln(X0 - 8, by, X0, by - h * 0.8, 3); ln(X0 + 8, by, X0, by - h * 0.8, 3); ln(X0 - 5, by - h * 0.3, X0 + 5, by - h * 0.3, 2);
  ln(X0 - 12, by - h * 0.62, X0 + h * 0.5, by - h, 2.6); ln(X0 - 12.4, by - h * 0.62 - 0.7, X0 + h * 0.5, by - h - 0.7, 0.8, mix(wood, light, 0.6));
  ln(X0, by - h * 0.8, X0 + h * 0.28, by - h * 0.84, 1.4);
  ln(X0 + h * 0.5, by - h, X0 + h * 0.5, by - h * 0.56, 0.6, adjust(wood, -0.1));
  const s = h * 0.12; x.fillStyle = lin(x, X0 + h * 0.5 - s, 0, X0 + h * 0.5 + s, 0, [0, mix([176, 126, 80], light, 0.3)], [1, [128, 84, 56]]); x.fillRect(X0 + h * 0.5 - s, by - h * 0.56, s * 2, s * 1.6);
  x.strokeStyle = rgba([92, 58, 42], 0.8); x.lineWidth = 0.6; x.strokeRect(X0 + h * 0.5 - s + 0.6, by - h * 0.56 + 0.6, s * 2 - 1.2, s * 1.6 - 1.2);
}

/** Coconut palm leaning off a dune, fronds combed by the sea wind. */
function palm(x: X, r: Rng, X0: number, by: number, h: number, dir: number, haze: RGB, light: RGB) {
  const H = (q: RGB) => mix(q, haze, 0.14), bark = H([158, 122, 92]);
  const at = (t: number): P2 => [X0 + dir * h * 0.34 * t * t, by - h * t];
  for (let i = 0; i < 24; i++) { const a = at(i / 24), b = at((i + 1) / 24), w = h * (0.04 - 0.017 * (i / 24)); polyPath(x, [[a[0] - w, a[1] + 1], [b[0] - w * 1.12, b[1]], [b[0] + w * 1.12, b[1]], [a[0] + w, a[1] + 1]]); x.fillStyle = lin(x, a[0] - w, 0, a[0] + w, 0, [0, mix(bark, light, 0.45)], [0.5, i % 2 ? bark : adjust(bark, -0.04)], [1, adjust(bark, -0.16)]); x.fill(); }
  const [tx, ty] = at(1), g: RGB[] = [H([48, 118, 84]), H([82, 156, 88]), H([142, 196, 100])];
  x.lineCap = 'round';
  const frond = (a: number, L: number, q: RGB, droop: number) => {
    const p = (t: number): P2 => [tx + Math.cos(a) * L * t, ty + Math.sin(a) * L * t + droop * t * t];
    for (const s of [-1, 1]) {
      const leaf: P2[] = [p(0)]; const n = 15;
      for (let i = 1; i <= n; i++) { const t = i / n, [u, v] = p(t), w = L * 0.24 * Math.sin(Math.min(1, t * 1.1 + 0.12) * Math.PI) + 0.4; const vx = Math.cos(a) < 0 ? -s : s, k = s > 0 ? 1 : 0.55, ox = -Math.sin(a) * vx * w * k, oy = Math.abs(Math.cos(a)) * s * w * k + w * 0.3; leaf.push([u + ox + Math.cos(a) * L * 0.05, v + oy], [u + ox * 0.35, v + oy * 0.3]); }
      for (let i = n; i >= 0; i--) leaf.push(p(i / n));
      polyPath(x, leaf); x.fillStyle = rgba(s > 0 ? q : mix(q, light, 0.3)); x.fill();
    }
    x.strokeStyle = rgba(mix(q, light, 0.5)); x.lineWidth = L * 0.022; x.beginPath(); for (let t = 0; t <= 1.001; t += 0.1) x.lineTo(...p(t)); x.stroke();
  };
  const L = h * 0.44;
  for (const [a, k, q, d] of [[-2.8, 1, 0, 0.62], [-0.34, 1, 0, 0.62], [-2.2, 0.86, 0, 0.35], [-0.95, 0.88, 0, 0.35], [-3, 0.92, 1, 0.85], [-0.12, 0.92, 1, 0.85], [-2.5, 1, 1, 0.5], [-0.62, 1, 1, 0.5], [-1.75, 0.8, 2, 0.2], [-1.3, 0.8, 2, 0.22]]) frond(a + (r() - 0.5) * 0.14, L * k, g[q], L * d);
  for (const [ox, oy] of [[-0.03, 0.03], [0.035, 0.035], [0, 0.055]]) { x.fillStyle = lin(x, tx - 3, ty, tx + 3, ty + 6, [0, H([190, 130, 84])], [1, H([98, 60, 44])]); x.beginPath(); x.arc(tx + ox * h, ty + oy * h, h * 0.026, 0, TAU); x.fill(); }
}

export function shoreNear(c: LCtx, seed: number) {
  const { x, W, col, acc, haze, light, top, R } = c, B = base(c), S = B - top;
  if (isPort(seed)) {
    const by = B - 18;
    const walls: RGB[] = [[238, 206, 160], [226, 152, 122], [170, 200, 200], [244, 228, 190], [214, 176, 150], [186, 204, 170]];
    const roofs: RGB[] = [[176, 82, 62], [150, 74, 66], [84, 104, 132], [168, 104, 68]];
    const soft = (q: RGB, k = 0.2) => mix(q, haze, k);
    const groups: [number, number][] = [[6, 5], [330, 3], [560, 4]];
    for (const [gx, n] of groups) {
      let l = gx;
      for (let i = 0; i < n; i++) {
        const w = 27 + R() * 16, h = S * (0.4 + R() * 0.36), wall = soft(walls[Math.floor(R() * walls.length)]), roof = soft(roofs[Math.floor(R() * roofs.length)]);
        const l0 = l; item(c, l0 - 6, w + 12, (dx, r) => quayHouse(c, r, l0 + dx, by, w, h, wall, roof));
        l += w + (R() < 0.3 ? 3 : 0);
      }
    }
    item(c, 262, 70, (dx) => crane(x, 272 + dx, by, S * 0.78, soft([112, 78, 62], 0.12), light));
    item(c, 486, 70, (dx) => crane(x, 492 + dx, by, S * 0.62, soft([112, 78, 62], 0.12), light));
    // festoon flags from roof to roof over the water gaps
    const flags: RGB[] = [[226, 92, 78], [248, 238, 214], [72, 148, 170], [240, 186, 84]];
    for (const [a, b, y] of [[180, 332, S * 0.52], [430, 562, S * 0.5], [716, 776, S * 0.5]] as const) item(c, a, b - a, (dx) => {
      const n = Math.round((b - a) / 8), yy = (t: number) => by - y + Math.sin(t * Math.PI) * 15;
      x.strokeStyle = 'rgba(90,80,90,0.7)'; x.lineWidth = 0.5; x.beginPath(); for (let i = 0; i <= n; i++) x.lineTo(a + dx + (b - a) * (i / n), yy(i / n)); x.stroke();
      for (let i = 0; i < n; i++) { const px = a + dx + (b - a) * ((i + 0.5) / n), y0 = yy((i + 0.5) / n); x.fillStyle = rgba(soft(flags[i % 4], 0.12)); x.beginPath(); x.moveTo(px - 2.4, y0); x.lineTo(px + 2.4, y0); x.lineTo(px, y0 + 6); x.fill(); }
    });
    // the quay wall itself
    x.fillStyle = lin(x, 0, by - 1, 0, c.H, [0, soft([196, 176, 158])], [0.06, soft([150, 132, 126])], [0.4, soft([96, 104, 116])], [1, soft([70, 104, 116])]); x.fillRect(0, by - 1, W, c.H - by + 1);
    x.fillStyle = rgba(mix([226, 208, 184], light, 0.4)); x.fillRect(0, by - 1.4, W, 1.6);
    x.strokeStyle = 'rgba(84,72,80,0.35)'; x.lineWidth = 0.5;
    for (let k = 0; k < 5; k++) { const y = by + 5 + k * 7; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); for (let px = (k % 2) * 8; px < W; px += 16) { x.beginPath(); x.moveTo(px, y - 7); x.lineTo(px, y); x.stroke(); } }
    return;
  }
  // beach: wet sand, a line of surf behind it and dunes with marram grass, one old wreck
  const n = pnoise(seed + 4, W, 4, 1.4), n2 = pnoise(seed + 8, W, 5, 1.1);
  const surf = (px: number) => B - 40 + (n2(px) - 0.5) * 7, ty = (px: number) => B - 34 - Math.pow(n(px), 2) * S * 0.62;
  x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 2) x.lineTo(px, surf(wrapX(px, W)) - 6); x.lineTo(W + 2, c.H); x.closePath(); x.fillStyle = 'rgba(150,226,220,0.75)'; x.fill();
  for (const [o, a, w] of [[-5, 0.55, 1.4], [-1.5, 0.9, 2.4], [3, 0.6, 1.2]]) { x.beginPath(); for (let px = -2; px <= W + 2; px += 2) x.lineTo(px, surf(wrapX(px, W)) + o + Math.sin(px * TAU * 12 / W) * 0.9); x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; x.stroke(); }
  // wreck: ribs and a broken mast, half swallowed by the dune
  item(c, 430, 190, (dx, r) => {
    const X0 = 520 + dx, by = ty(520) + 8, w: RGB = mix([104, 80, 72], haze, 0.12);
    x.lineCap = 'round';
    const rib = (a: P2, m: P2, e: P2, lw: number) => { x.strokeStyle = rgba(adjust(w, -0.06)); x.lineWidth = lw; x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(...m, ...e); x.stroke(); x.strokeStyle = rgba(mix(w, light, 0.5), 0.75); x.lineWidth = lw * 0.3; x.beginPath(); x.moveTo(a[0] - lw * 0.25, a[1]); x.quadraticCurveTo(m[0] - lw * 0.25, m[1], e[0] - lw * 0.2, e[1]); x.stroke(); };
    rib([X0 - 6, by], [X0 + 2, by - 40], [X0 + 22, by - 78], 3.6); rib([X0 + 13, by - 60], [X0 + 24, by - 57], [X0 + 36, by - 50], 2);
    x.beginPath(); x.moveTo(X0 + 14, by - 60); x.quadraticCurveTo(X0 + 24, by - 40, X0 + 14, by - 22); x.lineTo(X0 + 34, by - 34); x.lineTo(X0 + 28, by - 40); x.lineTo(X0 + 35, by - 50); x.closePath(); x.fillStyle = 'rgba(232,222,204,0.75)'; x.fill();
    polyPath(x, [[X0 - 62, by - 40], [X0 - 50, by - 22], [X0 + 10, by - 9], [X0 + 60, by - 14], [X0 + 58, by + 14], [X0 - 40, by + 14]]);
    x.fillStyle = lin(x, 0, by - 40, 0, by + 6, [0, mix(w, light, 0.34)], [1, adjust(w, -0.06)]); x.fill();
    x.strokeStyle = rgba(adjust(w, -0.16), 0.6); x.lineWidth = 0.7; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(X0 - 56 + k * 4, by - 32 + k * 8); x.quadraticCurveTo(X0, by - 7 + k * 6, X0 + 60, by - 9 + k * 6); x.stroke(); }
    for (let i = 0; i < 7; i++) { const px = X0 - 30 + i * 14, hh = 22 + r() * 14 - Math.abs(i - 3) * 2; rib([px, by + 2], [px - 7, by - hh * 0.6], [px - 1, by - hh], 2.6); }
  });
  x.save();
  silhouette(c, ty, col); underClip(c, ty);
  for (let i = 0; i < 90; i++) { const px = R() * W, y = ty(px) + 4 + R() * 46, len = 14 + R() * 34; x.strokeStyle = rgba(R() < 0.5 ? mix(acc, WHITE, 0.3) : adjust(col, -0.09), 0.4); x.lineWidth = 0.8; for (const dx of [-W, 0, W]) { x.beginPath(); x.moveTo(px + dx, y); x.quadraticCurveTo(px + dx + len / 2, y - 2.4, px + dx + len, y); x.stroke(); } }
  x.restore();
  for (const [f, k, dir] of [[0.12, 1.5, 1], [0.165, 1.12, 1], [0.44, 1.3, -1], [0.9, 1.62, -1], [0.94, 1.15, 1]]) item(c, f * W - 90, 180, (dx, r) => palm(x, r, f * W + dx, ty(f * W) + 9, S * k * 0.86, dir, haze, light));
  const g0: RGB = mix([122, 160, 104], haze, 0.12);
  for (let i = 0; i < 44; i++) {
    const px = R() * W; if (Math.abs(px - 520) < 60) { R(); continue; }
    const d = R() * 12;
    item(c, px - 12, 24, (dx, r) => { const y = ty(px) + d + 1; for (let k = 0; k < 11; k++) { const hh = 7 + r() * 10, ln = (k - 5) * 1.3 + r() * 5; x.strokeStyle = rgba(r() < 0.4 ? mix(g0, light, 0.55) : r() < 0.5 ? g0 : adjust(g0, -0.1), 0.95); x.lineWidth = 0.75; x.beginPath(); x.moveTo(px + dx + (k - 5) * 0.6, y); x.quadraticCurveTo(px + dx + (k - 5) * 0.7, y - hh * 0.7, px + dx + ln, y - hh); x.stroke(); } });
  }
}
