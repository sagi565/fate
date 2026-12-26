// Parallax silhouettes for the coral sanctum (under water) and the thunderroost peaks.
import { RGB, mix, adjust, rgba } from '../../core/color';
import type { Rng } from '../../core/rng';
import { pnoise, silhouette, glowDot, type LCtx } from '../background';
import { X, P2, WHITE, TAU, item, wrapX, polyPath, lin, glow, foliage, bolt, causticTile } from './kit';

const base = (c: LCtx) => c.H - 160;

// ------------------------------------------------------------------ coral
function fluted(c: LCtx, l: number, by: number, w: number, h: number, q: RGB, broken: boolean, r: Rng) {
  const { x, light } = c;
  x.fillStyle = lin(x, l, 0, l + w, 0, [0, mix(q, light, 0.5)], [0.35, q], [1, adjust(q, -0.1)]);
  x.beginPath(); x.moveTo(l + w * 0.06, by);
  x.lineTo(l + w * 0.12, by - h);
  if (broken) { x.lineTo(l + w * 0.3, by - h - r() * w * 0.7); x.lineTo(l + w * 0.52, by - h + w * 0.2); x.lineTo(l + w * 0.75, by - h - w * 0.3); }
  x.lineTo(l + w * 0.88, by - h + (broken ? w * 0.3 : 0)); x.lineTo(l + w * 0.94, by); x.closePath(); x.fill();
  x.strokeStyle = rgba(adjust(q, -0.1), 0.6); x.lineWidth = w * 0.05;
  for (let k = 1; k < 5; k++) { const u = l + w * (0.1 + k * 0.16); x.beginPath(); x.moveTo(u, by - h + (broken ? w * 0.4 : 1)); x.lineTo(u, by); x.stroke(); }
  x.fillStyle = rgba(mix(q, light, 0.3)); x.fillRect(l - w * 0.08, by - w * 0.3, w * 1.16, w * 0.3);
  if (!broken) { x.fillRect(l - w * 0.06, by - h - w * 0.26, w * 1.12, w * 0.28); x.beginPath(); x.moveTo(l, by - h); x.lineTo(l + w, by - h); x.lineTo(l + w * 0.86, by - h + w * 0.24); x.lineTo(l + w * 0.14, by - h + w * 0.24); x.fill(); }
}

function weeds(x: X, r: Rng, l: number, w: number, y: number, len: number, q: RGB, n: number) {
  x.lineCap = 'round'; x.strokeStyle = rgba(q, 0.8);
  for (let i = 0; i < n; i++) { const px = l + r() * w, h = len * (0.4 + r() * 0.8); x.lineWidth = 0.8 + r() * 0.7; x.beginPath(); x.moveTo(px, y); x.bezierCurveTo(px + 2, y + h * 0.3, px - 2.4, y + h * 0.6, px + r() * 2, y + h); x.stroke(); }
}

/** The drowned temple: a colonnaded front, a domed rotunda and an aqueduct, under a skin of moving light. */
export function sunkenTemple(c: LCtx, seed: number) {
  const { x, W, col, acc, haze, light, top } = c, B = base(c), S = B - top;
  // light breaking through the surface far above
  x.save(); x.globalAlpha = 0.5;
  for (let i = 0; i < 6; i++) { x.globalAlpha = 0.42 * (1 - i / 6); x.drawImage(causticTile(), 0, 0, 256, 256, 0, i * 15, W / 2, 24 + i * 7); x.drawImage(causticTile(), 0, 0, 256, 256, W / 2, i * 15, W / 2, 24 + i * 7); }
  x.restore();
  const n = pnoise(seed + 1, W, 5, 1.1), sea = (px: number) => B - 34 - n(px) * 26;
  silhouette(c, (px) => sea(px) - 20 - n(wrapX(px + 200, W)) * 26, mix(col, haze, 0.45), false);
  const far = mix(col, haze, 0.32), weed = mix(acc, col, 0.4);
  // aqueduct
  item(c, 470, 300, (dx, r) => {
    const by = B - 26, h = S * 0.5, l0 = 478 + dx;
    for (let i = 0; i < 6; i++) {
      const l = l0 + i * 46; if (i === 3) { fluted(c, l + 8, by, 12, h * 0.4, far, true, r); continue; }
      x.save(); x.beginPath(); x.rect(l, by - h, 47, h + 4); x.moveTo(l + 9, by + 6); x.lineTo(l + 9, by - h * 0.52); x.arc(l + 23.5, by - h * 0.52, 14.5, Math.PI, 0); x.lineTo(l + 38, by + 6); x.closePath(); x.clip('evenodd');
      x.fillStyle = lin(x, 0, by - h, 0, by, [0, mix(far, light, 0.25)], [1, far]); x.fillRect(l, by - h, 47, h + 4);
      x.strokeStyle = rgba(adjust(far, -0.06), 0.55); x.lineWidth = 0.5; for (let y = by - h + 6; y < by; y += 6) { x.beginPath(); x.moveTo(l, y); x.lineTo(l + 47, y); x.stroke(); }
      x.restore();
      x.fillStyle = rgba(mix(far, light, 0.42)); x.fillRect(l, by - h - 2, 47, 3);
      weeds(x, r, l + 4, 40, by - h, 16, weed, 6);
    }
  });
  // temple front
  item(c, 40, 290, (dx, r) => {
    const l = 60 + dx, w = 230, by = B - 30, ch = S * 0.5, q = col;
    for (let k = 0; k < 4; k++) { x.fillStyle = lin(x, l, 0, l + w, 0, [0, mix(q, light, 0.4 - k * 0.05)], [1, adjust(q, -0.05)]); x.fillRect(l - 16 + k * 5, by - 4 - k * 4, w + 32 - k * 10, 4.4); }
    const cy = by - 16;
    x.fillStyle = lin(x, 0, cy - ch, 0, cy, [0, adjust(q, -0.12)], [1, adjust(q, -0.05)]); x.fillRect(l + 10, cy - ch, w - 20, ch);
    // doorway glow
    x.fillStyle = rgba(adjust(q, -0.16)); x.fillRect(l + w / 2 - 15, cy - ch * 0.8, 30, ch * 0.8); glow(x, l + w / 2, cy - ch * 0.36, 40, [130, 255, 236], 0.55);
    for (let i = 0; i < 7; i++) fluted(c, l + 5 + i * 34, cy, 15, i === 5 ? ch * 0.55 : ch, q, i === 5, r);
    const ey = cy - ch;
    polyPath(x, [[l - 4, ey - 4], [l + w * 0.71, ey - 4], [l + w * 0.68, ey - 9], [l + w * 0.72, ey - 16], [l - 4, ey - 16]]); x.fillStyle = lin(x, 0, ey - 16, 0, ey - 4, [0, mix(q, light, 0.45)], [1, q]); x.fill();
    polyPath(x, [[l + w * 0.88, ey - 2], [l + w + 4, ey - 4], [l + w + 4, ey - 16], [l + w * 0.86, ey - 14]]); x.fill();
    for (let i = 0; i < 12; i++) { x.fillStyle = rgba(adjust(q, -0.08), 0.8); x.fillRect(l + 4 + i * 13, ey - 13, 5, 6); }
    polyPath(x, [[l - 9, ey - 16], [l + w / 2, ey - 58], [l + w * 0.66, ey - 45], [l + w * 0.63, ey - 34], [l + w * 0.71, ey - 16]]); x.fillStyle = lin(x, l, 0, l + w * 0.7, 0, [0, mix(q, light, 0.45)], [1, q]); x.fill();
    polyPath(x, [[l + 16, ey - 20], [l + w / 2, ey - 50], [l + w * 0.6, ey - 38], [l + w * 0.6, ey - 20]]); x.fillStyle = rgba(adjust(q, -0.08)); x.fill();
    // relief: a sun disc between two waves
    x.strokeStyle = rgba(mix(q, light, 0.55)); x.lineWidth = 1.3; x.beginPath(); x.arc(l + w * 0.46, ey - 31, 7, 0, TAU); x.stroke();
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(l + w * 0.46 + s * 11, ey - 23); x.quadraticCurveTo(l + w * 0.46 + s * 18, ey - 34, l + w * 0.46 + s * 25, ey - 23); x.stroke(); }
    weeds(x, r, l, w * 0.7, ey - 6, 26, weed, 20); weeds(x, r, l, w, cy - ch * 0.98, 20, weed, 10);
  });
  // rotunda
  item(c, 330, 130, (dx, r) => {
    const X0 = 392 + dx, by = B - 32, w = 78, ch = S * 0.36, q = mix(col, haze, 0.14);
    x.fillStyle = rgba(adjust(q, -0.09)); x.fillRect(X0 - w * 0.42, by - ch, w * 0.84, ch);
    glow(x, X0, by - ch * 0.4, 30, [130, 255, 236], 0.4);
    for (let i = 0; i < 5; i++) fluted(c, X0 - w / 2 + i * ((w - 9) / 4), by - 3, 9, ch - 4, q, false, r);
    x.fillStyle = lin(x, X0 - w / 2, 0, X0 + w / 2, 0, [0, mix(q, light, 0.5)], [1, adjust(q, -0.05)]); x.fillRect(X0 - w * 0.55, by - 4, w * 1.1, 5); x.fillRect(X0 - w * 0.55, by - ch - 6, w * 1.1, 6);
    x.beginPath(); x.ellipse(X0, by - ch - 5.6, w * 0.47, w * 0.42, 0, Math.PI, 0); x.closePath();
    const g = x.createRadialGradient(X0 - w * 0.2, by - ch - w * 0.34, 2, X0, by - ch, w * 0.6); g.addColorStop(0, rgba(mix(q, light, 0.75))); g.addColorStop(0.5, rgba(q)); g.addColorStop(1, rgba(adjust(q, -0.1))); x.fillStyle = g; x.fill();
    x.strokeStyle = rgba(adjust(q, -0.08), 0.6); x.lineWidth = 0.7; for (const k of [-0.6, -0.25, 0.1, 0.5]) { x.beginPath(); x.moveTo(X0 + k * w * 0.47, by - ch - 6); x.quadraticCurveTo(X0 + k * w * 0.42, by - ch - w * 0.32, X0, by - ch - w * 0.47); x.stroke(); }
    x.fillStyle = rgba(mix(q, light, 0.4)); x.fillRect(X0 - 1, by - ch - w * 0.42 - 12, 2, 9); glowDot(x, X0, by - ch - w * 0.42 - 13, 1.6, [150, 255, 236]);
    weeds(x, r, X0 - w / 2, w, by - ch - 1, 15, weed, 9);
  });
  silhouette(c, sea, mix(col, [40, 110, 140], 0.4));
}

function fishSchool(c: LCtx, px: number, y: number, w: number, q: RGB, n: number, s: number) {
  item(c, px - w, w * 2, (dx, r) => {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()), fx = px + dx + Math.cos(a) * d * w, fy = y + Math.sin(a) * d * w * 0.3 + Math.cos(a) * d * 5, k = s * (0.7 + r() * 0.6);
      c.x.fillStyle = lin(c.x, 0, fy - k, 0, fy + k, [0, mix(q, c.light, 0.5)], [1, q]);
      c.x.beginPath(); c.x.moveTo(fx - k * 2.4, fy); c.x.quadraticCurveTo(fx, fy - k * 1.5, fx + k * 1.8, fy); c.x.lineTo(fx + k * 3, fy - k * 0.9); c.x.lineTo(fx + k * 3, fy + k * 0.9); c.x.lineTo(fx + k * 1.8, fy); c.x.quadraticCurveTo(fx, fy + k * 1.5, fx - k * 2.4, fy); c.x.fill();
    }
  });
}

/** Long ribbons of kelp with paired blades, rising out of a rocky reef. */
export function kelpForest(c: LCtx, seed: number) {
  const { x, W, col, acc, light, haze, top, R } = c, B = base(c), S = B - top;
  const n = pnoise(seed + 6, W, 6, 0.9), ty = (px: number) => B - 26 - n(wrapX(px, W)) * 38;
  fishSchool(c, W * 0.26, top + S * 0.36, 40, mix([190, 236, 240], col, 0.35), 26, 1.5);
  fishSchool(c, W * 0.74, top + S * 0.52, 30, mix([255, 204, 130], col, 0.3), 16, 1.8);
  const clumps = [0.03, 0.15, 0.4, 0.5, 0.63, 0.86, 0.95];
  for (const f of clumps) for (let i = 0; i < 4; i++) {
    const px = f * W + (i - 1.5) * 11 + R() * 7, h = S * (0.5 + R() * 0.5), sw = 5 + R() * 7, ph = R() * 6;
    item(c, px - 26, 52, (dx, r) => {
      const by = ty(px) + 8, q = mix(r() < 0.5 ? col : acc, haze, r() * 0.22), at = (t: number): P2 => [px + dx + Math.sin(t * 5 + ph) * sw * t, by - h * t];
      x.lineCap = 'round';
      for (let t = 0.06; t < 1; t += 9 / h) for (const s of [-1, 1]) {
        const [ax, ay] = at(t), L = (15 + r() * 6) * (1 - t * 0.45), up = 3 + r() * 7;
        x.beginPath(); x.moveTo(ax, ay); x.bezierCurveTo(ax + s * L * 0.35, ay - up - 3, ax + s * L * 0.75, ay - up * 0.6, ax + s * L, ay - up - r() * 5); x.bezierCurveTo(ax + s * L * 0.7, ay + 1 - up * 0.2, ax + s * L * 0.3, ay + 2.6, ax, ay); 
        x.fillStyle = lin(x, ax, 0, ax + s * L, 0, [0, adjust(q, -0.05)], [1, mix(q, light, s < 0 ? 0.42 : 0.2)]); x.fill();
      }
      x.strokeStyle = rgba(mix(q, light, 0.25)); x.lineWidth = 1.5; x.beginPath(); for (let t = 0; t <= 1.001; t += 0.04) x.lineTo(...at(t)); x.stroke();
    });
  }
  silhouette(c, ty, mix(col, [30, 74, 110], 0.55));
  for (let i = 0; i < 26; i++) { const px = R() * W; item(c, px - 14, 28, (dx, r) => coral(x, r, px + dx, ty(px) + 3, 9 + r() * 12, mix(r.pick(REEF_FAR), mix(col, haze, 0.4), 0.5), light)); }
}

export const REEF: RGB[] = [[238, 104, 124], [250, 150, 96], [178, 110, 214], [250, 196, 96], [86, 200, 190], [230, 120, 190]];

/** The same reef through a lot of water: warm hues go first, so distance keeps pinks, violets and teals. */
const REEF_FAR: RGB[] = [[240, 96, 142], [214, 92, 200], [150, 104, 226], [96, 208, 206], [255, 132, 150], [110, 160, 240]];

/** One reef growth in a random form: antler branches, a sea fan, tube sponges, a leafy rosette, or a brain dome. */
export function coral(x: X, r: Rng, X0: number, by: number, s: number, q: RGB, light: RGB) {
  const form = r();
  const lit = mix(q, light, 0.5), dk = adjust(q, -0.12, 0.04, -8);
  x.lineCap = 'round';
  if (form < 0.34) {
    const br = (px: number, py: number, a: number, len: number, w: number, d: number) => {
      const ex = px + Math.sin(a) * len, ey = py - Math.cos(a) * len, mx = (px + ex) / 2 + (r() - 0.5) * len * 0.3, my = (py + ey) / 2;
      x.strokeStyle = rgba(dk); x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(mx, my, ex, ey); x.stroke();
      x.strokeStyle = rgba(q); x.lineWidth = w * 0.74; x.beginPath(); x.moveTo(px - w * 0.08, py); x.quadraticCurveTo(mx - w * 0.08, my, ex - w * 0.08, ey); x.stroke();
      x.strokeStyle = rgba(lit, 0.8); x.lineWidth = w * 0.24; x.beginPath(); x.moveTo(px - w * 0.2, py); x.quadraticCurveTo(mx - w * 0.2, my, ex - w * 0.2, ey); x.stroke();
      if (d > 0) { const k = 2 + (r() < 0.35 ? 1 : 0); for (let i = 0; i < k; i++) br(ex, ey, a + (i - (k - 1) / 2) * (0.75 + r() * 0.3), len * (0.66 + r() * 0.16), w * 0.72, d - 1); }
    };
    for (const a of [-0.45, 0.02, 0.5]) br(X0 + a * s * 0.25, by, a, s * 0.36, s * 0.13, 3);
  } else if (form < 0.55) {
    const R0 = s * 1.05, cy = by - s * 0.12;
    x.fillStyle = rgba(q, 0.35); x.beginPath(); x.arc(X0, cy, R0, Math.PI * 1.08, Math.PI * 1.92); x.lineTo(X0, cy); x.fill();
    x.strokeStyle = rgba(q); for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.08 + (i / 12) * 0.84), k = 0.88 + r() * 0.14; x.lineWidth = s * 0.05; x.beginPath(); x.moveTo(X0, by); x.quadraticCurveTo(X0 + Math.cos(a) * R0 * 0.35, cy + Math.sin(a) * R0 * 0.6, X0 + Math.cos(a) * R0 * k, cy + Math.sin(a) * R0 * k); x.stroke(); }
    x.strokeStyle = rgba(lit, 0.55); x.lineWidth = s * 0.028; for (let k = 0.3; k < 1; k += 0.13) { x.beginPath(); x.arc(X0, cy, R0 * k, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
  } else if (form < 0.75) {
    for (const [o, h] of [[-0.42, 0.75], [0.4, 0.9], [-0.05, 1.3], [0.68, 0.5]]) {
      const w = s * 0.17, px = X0 + o * s, hh = h * s * (0.85 + r() * 0.3), lean = o * s * 0.18;
      polyPath(x, [[px - w * 0.7, by], [px + lean - w, by - hh], [px + lean + w, by - hh], [px + w * 0.7, by]]); x.fillStyle = lin(x, px + lean - w, 0, px + lean + w, 0, [0, lit], [0.4, q], [1, dk]); x.fill();
      x.fillStyle = rgba(lit); x.beginPath(); x.ellipse(px + lean, by - hh, w, w * 0.42, 0, 0, TAU); x.fill(); x.fillStyle = rgba(adjust(q, -0.26)); x.beginPath(); x.ellipse(px + lean, by - hh + 0.1 * w, w * 0.66, w * 0.24, 0, 0, TAU); x.fill();
    }
  } else if (form < 0.88) {
    // lettuce coral: a rosette of ruffled, overlapping leaves
    for (let i = 0; i < 9; i++) {
      const o = [-4, 4, -3, 3, -2, 2, -1, 1, 0][i], a = o * 0.33, L = s * (1.02 - Math.abs(o) * 0.05 - i * 0.03), w = s * 0.3, ex = X0 + Math.sin(a) * L, ey = by - Math.cos(a) * L;
      const nx = Math.cos(a) * w, ny = Math.sin(a) * w;
      x.beginPath(); x.moveTo(X0 + o, by); x.quadraticCurveTo(X0 + Math.sin(a) * L * 0.5 - nx, by - Math.cos(a) * L * 0.5 - ny, ex - nx, ey - ny + s * 0.06);
      for (let k = 0; k < 4; k++) { const u = -1 + (k + 0.5) / 2, v = -1 + (k + 1) / 2; x.quadraticCurveTo(ex + nx * u + Math.sin(a) * s * 0.16, ey + ny * u - Math.cos(a) * s * 0.16, ex + nx * v, ey + ny * v + s * 0.03); }
      x.quadraticCurveTo(X0 + Math.sin(a) * L * 0.5 + nx, by - Math.cos(a) * L * 0.5 + ny, X0 + o, by); x.closePath();
      x.fillStyle = lin(x, X0, by, ex, ey, [0, dk], [0.6, q], [1, lit]); x.fill(); x.strokeStyle = rgba(dk, 0.45); x.lineWidth = s * 0.025; x.stroke();
    }
  } else {
    const g = x.createRadialGradient(X0 - s * 0.3, by - s * 0.55, 0, X0, by, s); g.addColorStop(0, rgba(lit)); g.addColorStop(0.5, rgba(q)); g.addColorStop(1, rgba(dk));
    x.fillStyle = g; x.beginPath(); x.ellipse(X0, by, s * 0.8, s * 0.68, 0, Math.PI, 0); x.fill();
    x.strokeStyle = rgba(dk, 0.6); x.lineWidth = s * 0.05; for (let i = 0; i < 7; i++) { const u = X0 + (r() - 0.5) * s, v = by - s * (0.1 + r() * 0.38); x.beginPath(); x.moveTo(u - s * 0.14, v); x.bezierCurveTo(u - s * 0.05, v - s * 0.12, u + s * 0.05, v + s * 0.12, u + s * 0.16, v - s * 0.02); x.stroke(); }
  }
}

export function coralGarden(c: LCtx, seed: number) {
  const { x, W, col, acc, haze, light, R } = c, B = base(c), S = B - c.top;
  const n = pnoise(seed + 12, W, 5, 1.0), ty = (px: number) => B - 28 - Math.pow(n(wrapX(px, W)), 1.4) * S * 0.62;
  for (let i = 0; i < 20; i++) { const px = (i + R() * 0.8) * (W / 20), k = R(); item(c, px - 40, 80, (dx, r) => coral(x, r, px + dx, ty(px) + 5, 13 + k * 20, mix(mix(r.pick(REEF_FAR), col, 0.36), haze, 0.12), light)); }
  silhouette(c, ty, col);
  x.save(); x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 2) x.lineTo(px, ty(px)); x.lineTo(W + 2, c.H); x.clip();
  // boulders + dappled light on the reef face
  for (let i = 0; i < 60; i++) { const px = R() * W, y = ty(px) + 6 + R() * 60, rr = 7 + R() * 13; for (const dx of [-W, 0, W]) { x.fillStyle = lin(x, px + dx - rr, y - rr * 0.6, px + dx + rr * 0.6, y + rr * 0.6, [0, mix(col, acc, 0.5), 0.5], [1, adjust(col, -0.06), 0.5]); x.beginPath(); x.ellipse(px + dx, y, rr, rr * 0.62, 0, 0, TAU); x.fill(); } }
  // (in thin strips that fade with depth, so the pattern has no lower edge)
  for (let j = 0; j < 40; j++) { x.globalAlpha = 0.24 * Math.pow(1 - j / 40, 1.3); for (let k = 0; k < 4; k++) x.drawImage(causticTile(), 0, (j * 6) % 250, 256, 6, (k * W) / 4, B - S + j * 4, W / 4, 4.02); }
  x.globalAlpha = 1;
  x.restore();
  for (let i = 0; i < 24; i++) { const px = R() * W, d = 6 + R() * 22, k = R(); item(c, px - 20, 40, (dx, r) => coral(x, r, px + dx, ty(px) + d, 6 + k * 9, mix(r.pick(REEF_FAR), col, 0.3), light)); }
}

// ------------------------------------------------------------------ storm
/** A bank of billowing cloud: lobes stacked from a wandering crest down to the base, each lit along its crown. */
function cloudBank(c: LCtx, crest: (x: number) => number, floor: number, r0: number, r1: number, q: RGB, lift: number, step: number) {
  const { x, W, light, R } = c, L: [number, number, number, number][] = [];
  for (let px = 0; px < W; px += step) {
    const y0 = crest(px); let y = y0;
    while (y < floor) { const t = Math.min(1, (y - y0) / 70), rr = (r0 + (r1 - r0) * t) * (0.75 + R() * 0.5); L.push([px + (R() - 0.5) * step * 2, y + rr * 0.8, rr, t]); y += rr * (0.65 + R() * 0.3); }
  }
  L.sort((a, b) => a[1] - a[2] - (b[1] - b[2]));
  for (const [px, y, rr, t] of L) for (const dx of [-W, 0, W]) {
    if (px + dx + rr < 0 || px + dx - rr > W) continue;
    x.fillStyle = lin(x, px + dx - rr * 0.3, y - rr, px + dx + rr * 0.15, y + rr * 0.55, [0, mix(q, light, lift * Math.pow(1 - t, 1.4) + lift * 0.12)], [0.4, mix(q, light, lift * 0.4 * (1 - t))], [1, q]);
    x.beginPath(); x.arc(px + dx, y, rr, 0, TAU); x.fill();
  }
  x.fillStyle = lin(x, 0, floor - 10, 0, floor + 40, [0, q, 0], [1, q, 1]); x.fillRect(0, floor - 10, W, c.H - floor + 10);
}

/** Towering thunderheads lit from within. */
export function thunderheads(c: LCtx, seed: number) {
  const { x, W, col, acc, top } = c, S = base(c) - top;
  const n1 = pnoise(seed + 21, W, 4, 0.7), n2 = pnoise(seed + 22, W, 6, 0.7);
  cloudBank(c, (px) => top + S * 0.72 - Math.pow(n1(px), 1.7) * S * 1.25, top + S * 0.8, 11, 30, mix(col, acc, 0.1), 0.42, 11);
  x.save(); x.globalCompositeOperation = 'source-atop';
  for (const [f, y, r, a] of [[0.2, 0.34, 130, 0.8], [0.72, 0.42, 110, 0.7], [0.47, 0.6, 70, 0.4]]) for (const dx of [-W, 0, W]) glow(x, W * f + dx, top + S * y, r, acc, a);
  x.restore();
  cloudBank(c, (px) => top + S * 0.86 - n2(px) * S * 0.3, top + S * 0.95, 8, 20, col, 0.26, 9);
}

/** One jagged peak: displaced ridges, a lit west face, a shadowed east face, gullies and wind-packed snow. */
function peak(c: LCtx, r: Rng, ax: number, ay: number, by: number, hw: number, q: RGB, snow: RGB) {
  const { x, light } = c, h = by - ay;
  const ridge = (ex: number, n: number, j: number): P2[] => { const o: P2[] = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push([ax + (ex - ax) * Math.pow(t, 1.18) + (i && i < n ? (r() - 0.5) * j : 0), ay + h * t + (i && i < n ? (r() - 0.5) * j * 0.6 : 0)]); } return o; };
  const L = ridge(ax - hw, 13, h * 0.05), Rr = ridge(ax + hw * (0.8 + r() * 0.3), 13, h * 0.05), M = ridge(ax + hw * (0.1 + r() * 0.25), 11, h * 0.09);
  polyPath(x, [...L, ...M.slice().reverse()]); x.fillStyle = lin(x, ax - hw, ay, ax, by, [0, mix(q, light, 0.34)], [1, mix(q, light, 0.08)]); x.fill();
  polyPath(x, [...M, ...Rr.slice().reverse()]); x.fillStyle = lin(x, 0, ay, 0, by, [0, adjust(q, -0.1, 0.03, 6)], [1, adjust(q, -0.05)]); x.fill();
  // facets
  for (let i = 0; i < 11; i++) {
    const t = 0.08 + r() * 0.7, left = r() < 0.55, e = left ? L : Rr, k = Math.min(12, Math.floor(t * 12)), m = M[Math.min(10, k)], p = e[k], u = 0.15 + r() * 0.6;
    const sx = m[0] + (p[0] - m[0]) * u, sy = m[1] + (p[1] - m[1]) * u, len = h * (0.1 + r() * 0.2), dir = left ? -1 : 1;
    polyPath(x, [[sx, sy], [sx + dir * len * 0.26, sy + len], [sx + dir * len * 0.02, sy + len * 0.9]]); x.fillStyle = left ? rgba(adjust(q, -0.08), 0.42) : rgba(mix(q, light, 0.24), 0.32); x.fill();
  }
  // snow lying on the lit side of the crest
  const cap = (e: P2[], a: number, lim: number) => { const p: P2[] = [[ax, ay]]; for (let i = 1; i <= lim; i++) p.push(e[i]); for (let i = lim; i >= 1; i--) { const m = M[Math.min(10, i)]; const u = 0.28 + (i % 2 ? 0.3 : 0.02); p.push([e[i][0] + (m[0] - e[i][0]) * u, e[i][1] + (m[1] - e[i][1]) * u + (i % 2 ? h * 0.05 : 0)]); } polyPath(x, p); x.fillStyle = rgba(snow, a); x.fill(); };
  cap(L, 0.85, 5); cap(Rr, 0.3, 3);
  x.strokeStyle = rgba(mix(light, WHITE, 0.4), 0.55); x.lineWidth = 0.8; x.beginPath(); L.slice(0, 11).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
}

function nest(x: X, X0: number, y: number, w: number, q: RGB, light: RGB, r: Rng) {
  x.lineCap = 'round';
  for (let i = 0; i < 34; i++) { const t = r() - 0.5, yy = y - r() * w * 0.24; x.strokeStyle = rgba(r() < 0.35 ? mix(q, light, 0.5) : r() < 0.5 ? q : adjust(q, -0.08)); x.lineWidth = w * 0.03; const s = w * (0.12 + r() * 0.16); x.beginPath(); x.moveTo(X0 + t * w - s, yy + (r() - 0.5) * 3 - Math.abs(t) * w * 0.14); x.lineTo(X0 + t * w + s, yy + (r() - 0.5) * 3 - Math.abs(t) * w * 0.14); x.stroke(); }
}

export function stormPeaks(c: LCtx) {
  const { x, W, col, acc, haze, light, top, R } = c, B = base(c), S = B - top;
  const N = 9, list: [number, number, number, boolean][] = [];
  for (let i = 0; i < N; i++) list.push([(i + 0.1 + R() * 0.7) * (W / N), S * (0.45 + (i % 3 === 0 ? 0.55 : R() * 0.36)), 0, i % 3 === 0]);
  list.sort((a, b) => b[1] - a[1]);
  // strikes between the summits, behind the rock
  for (const [f, y, l, w] of [[0.21, -0.22, 1.05, 1.5], [0.72, -0.22, 0.95, 1.2]]) item(c, W * f - 90, 180, (dx, r) => { glow(x, W * f + dx, top + S * (y + l * 0.4), 90, [150, 184, 255], 0.3); bolt(x, r, W * f + dx, top + S * y, S * l, [168, 196, 255], w); });
  for (const [px, h, , big] of list) {
    const hw = h * (0.36 + R() * 0.14), ay = B + 8 - h, back = mix(col, haze, Math.min(0.4, (h / S) * 0.3));
    item(c, px - hw * 1.3, hw * 2.6, (dx, r) => {
      peak(c, r, px + dx, ay, B + 40, hw * 1.25, back, acc);
      if (big && r() < 0.8) {
        // iron rod raised on the summit, still sparking
        const rx = px + dx; x.strokeStyle = rgba(mix([60, 62, 84], haze, 0.15)); x.lineWidth = 1.5; x.beginPath(); x.moveTo(rx, ay + 3); x.lineTo(rx, ay - 24); x.stroke();
        x.lineWidth = 0.9; for (const [k, w] of [[-10, 4.5], [-14, 3.5], [-18, 2.5]]) { x.beginPath(); x.moveTo(rx - w, ay + k); x.lineTo(rx + w, ay + k); x.stroke(); }
        glow(x, rx, ay - 24, 16, [170, 210, 255], 0.75); glowDot(x, rx, ay - 24, 1.5, [210, 232, 255]);
      }
      else if (h > S * 0.55) nest(x, px + dx, ay + 7, 15, mix([112, 92, 90], haze, 0.2), light, r);
    });
  }
}

/** Near bank: a dark sea of cloud with black crags and wind-bent pines standing out of it. */
export function cloudCrags(c: LCtx) {
  const { x, W, col, acc, light, R } = c, B = base(c), S = B - c.top;
  const n = pnoise(Math.floor(R() * 1e6), W, 5, 1);
  const bank = (px: number) => B - 34 - n(wrapX(px, W)) * 18;
  const rock = adjust(col, -0.07, 0.02, 0);
  for (const f of [0.08, 0.31, 0.38, 0.62, 0.88]) {
    const px = f * W + R() * 20, h = S * (0.5 + R() * 0.48);
    item(c, px - h, h * 2, (dx, r) => {
      const X0 = px + dx, by = B + 6;
      const L: P2[] = [], Q: P2[] = [], w0 = h * 0.34;
      for (let i = 0; i <= 8; i++) { const t = i / 8, ww = w0 * (0.34 + 0.66 * Math.pow(1 - t, 0.8)); L.push([X0 - ww + (r() - 0.5) * 6, by - h * t]); Q.push([X0 + ww + (r() - 0.5) * 6, by - h * t + (i === 8 ? 5 : 0)]); }
      polyPath(x, [...L, ...Q.reverse()]); x.fillStyle = lin(x, X0 - w0, 0, X0 + w0, 0, [0, mix(rock, light, 0.38)], [0.32, rock], [1, adjust(rock, -0.05)]); x.fill();
      x.save(); x.clip(); for (let i = 0; i < 16; i++) { const u = X0 + (r() - 0.6) * w0 * 1.7, v = by - r() * h, l = 9 + r() * 22; polyPath(x, [[u, v], [u + 5 + r() * 5, v + l], [u - 2, v + l * 0.8]]); x.fillStyle = r() < 0.45 ? rgba(mix(rock, light, 0.42), 0.4) : rgba(adjust(rock, -0.06), 0.55); x.fill(); } x.restore();
      x.fillStyle = rgba(mix(acc, light, 0.2)); x.beginPath(); x.moveTo(L[8][0] - 1, L[8][1] + 3); x.quadraticCurveTo(X0, L[8][1] - 5, Q[0][0] + 1, Q[0][1] + 2); x.lineTo(Q[0][0] - 3, Q[0][1] + 5); x.quadraticCurveTo(X0, L[8][1] + 3, L[8][0] + 2, L[8][1] + 7); x.fill();
      bentPine(x, r, X0 - 2, L[8][1] + 2, 26 + r() * 20, adjust(rock, -0.05), [adjust(acc, -0.1), acc, mix(acc, light, 0.45)]);
    });
  }
  cloudBank(c, (px) => bank(px), B + 6, 13, 24, col, 0.42, 15);
}

/** Pine combed to one side by the wind. */
function bentPine(x: X, r: Rng, X0: number, by: number, h: number, trunk: RGB, leaf: [RGB, RGB, RGB]) {
  x.lineCap = 'round'; x.strokeStyle = rgba(trunk); x.lineWidth = h * 0.07;
  const at = (t: number): P2 => [X0 + h * 0.55 * t * t, by - h * t * (1 - t * 0.16)];
  x.beginPath(); for (let t = 0; t <= 1.001; t += 0.1) x.lineTo(...at(t)); x.stroke();
  for (const [t, w] of [[0.42, 0.3], [0.6, 0.34], [0.78, 0.3], [0.95, 0.22]]) { const [a, b] = at(t); foliage(x, r, a + h * w * 0.62, b - h * 0.03, h * w, h * 0.085, leaf, 46, h * 0.034); }
}
