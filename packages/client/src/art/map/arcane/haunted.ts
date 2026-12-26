// ---------------------------------------------------------------------------
// Haunted biome: Gloamveil Cemetery (moonlit graves, iron fences, will-o'-wisps)
// and Ravenmoor Manor (the web-hung great hall behind the hill). Both share the
// props' bone-and-iron vocabulary; the manor swaps theme, layers and ground.
// ---------------------------------------------------------------------------
import { pnoise, silhouette } from '../background';
import type { Theme } from '../theme';
import { X2D, RGB, Rng, LCtx, PCtx, TAU, WHITE, rgba, mix, adjust, hx, lin, glow, stamp, seedOf, mist, path, gothicArch, bareTree, light, over, rng, lump } from './brush';

// ------------------------------------------------------------------ skies
export function skyMoonlit(x: X2D, w: number, h: number, t: Theme, seed: number): void {
  const R = rng(seed + 5), cx = t.sun!.x * w, cy = t.sun!.y * h, r = t.sun!.r, halo = hx(t.sun!.color), c = hx('#f6eecb');
  glow(x, cx, cy, r * 5.2, halo, 0.22); glow(x, cx, cy, r * 2.2, mix(halo, c, 0.5), 0.5);
  x.save();
  x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.clip();
  const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r * 1.05);
  g.addColorStop(0, rgba(mix(c, WHITE, 0.8))); g.addColorStop(0.6, rgba(c)); g.addColorStop(1, rgba(mix(c, hx('#8fa0b8'), 0.5)));
  x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  // maria and craters
  const mare = mix(c, hx('#8694b0'), 0.62);
  for (const [dx, dy, rr, a] of [[-0.3, -0.25, 0.42, 0.55], [0.18, -0.42, 0.3, 0.45], [0.35, 0.1, 0.36, 0.5], [-0.12, 0.3, 0.3, 0.35], [-0.55, 0.12, 0.2, 0.4]]) glow(x, cx + dx * r, cy + dy * r, rr * r * 1.35, mare, a, rr * r);
  for (let i = 0; i < 13; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * r * 0.86, cr = r * (0.03 + R() * 0.07), px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
    x.fillStyle = rgba(mare, 0.45); x.beginPath(); x.arc(px, py, cr, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(255,255,250,0.55)'; x.lineWidth = cr * 0.28; x.beginPath(); x.arc(px, py, cr, 0.2, 2); x.stroke();
  }
  x.restore();
  // thin clouds sliding across the disc
  const dark = mix(hx(t.sky[1]), hx(t.sky[0]), 0.35);
  for (let i = 0; i < 9; i++) {
    const px = cx + (R() - 0.5) * r * 6, py = cy + (R() - 0.35) * r * 2.4, rw = 70 + R() * 110;
    glow(x, px, py - 1.6, rw, mix(c, WHITE, 0.3), 0.18, 3 + R() * 3); glow(x, px, py + 1, rw * 0.94, dark, 0.62, 3.4 + R() * 5);
  }
}

// ------------------------------------------------------------------ gothic architecture
interface TowerDef { dx: number; w: number; h: number; roof: number }
/** A tower with a flared slate roof, string courses and lancet windows. Base at by. */
function tower(x: X2D, R: Rng, T: TowerDef, by: number, col: RGB, lit: RGB, win: RGB, on: number): void {
  const l = T.dx - T.w / 2, r = T.dx + T.w / 2, y = by - T.h;
  x.fillStyle = lin(x, l, 0, r, 0, [0, mix(col, lit, 0.3)], [0.3, col], [1, adjust(col, -0.05)]); x.fillRect(l, y, T.w, T.h + 1);
  x.fillStyle = rgba(mix(col, lit, 0.25), 0.8);
  for (let yy = y + 1; yy < by - 6; yy += 17) x.fillRect(l - 0.7, yy, T.w + 1.4, 1);
  const roof = adjust(col, -0.05, 0.03);
  x.beginPath(); x.moveTo(l - 2.6, y + 1.5); x.quadraticCurveTo(l + T.w * 0.22, y - T.roof * 0.22, T.dx, y - T.roof); x.quadraticCurveTo(r - T.w * 0.22, y - T.roof * 0.22, r + 2.6, y + 1.5); x.closePath();
  x.fillStyle = lin(x, l, 0, r, 0, [0, mix(roof, lit, 0.38)], [0.35, roof], [1, adjust(roof, -0.05)]); x.fill();
  x.strokeStyle = rgba(roof); x.lineWidth = 0.8; x.beginPath(); x.moveTo(T.dx, y - T.roof + 1); x.lineTo(T.dx, y - T.roof - 6); x.moveTo(T.dx - 1.6, y - T.roof - 3.6); x.lineTo(T.dx + 1.6, y - T.roof - 3.6); x.stroke();
  const n = Math.max(1, Math.floor(T.w / 7));
  for (let yy = y + 6; yy < by - 12; yy += 17) for (let i = 0; i < n; i++) {
    const wx = l + (T.w * (i + 0.5)) / n, isLit = R() < on;
    if (isLit) glow(x, wx, yy + 4, 8, win, 0.5);
    x.beginPath(); gothicArch(x, wx - 1.5, yy, 3, 7.6); x.fillStyle = isLit ? lin(x, 0, yy, 0, yy + 8, [0, win], [1, mix(win, WHITE, 0.45)]) : rgba(adjust(col, -0.08), 0.9); x.fill();
  }
}
function gothicHouse(x: X2D, R: Rng, by: number, s: number, col: RGB, lit: RGB, win: RGB, on = 0.5): void {
  x.save(); x.translate(0, by); x.scale(s, s);
  const body: TowerDef[] = [{ dx: -46, w: 26, h: 30, roof: 20 }, { dx: 44, w: 30, h: 34, roof: 22 }, { dx: -26, w: 15, h: 58, roof: 34 }, { dx: 0, w: 44, h: 42, roof: 30 }, { dx: 25, w: 13, h: 74, roof: 42 }, { dx: -8, w: 11, h: 82, roof: 38 }, { dx: 60, w: 9, h: 48, roof: 26 }];
  for (const T of body) tower(x, R, T, 0, col, lit, win, on);
  x.restore();
}

/** Tombstones, crosses and obelisks standing on y, lit from the moon side. */
function graveSilhouette(x: X2D, R: Rng, y: number, s: number, col: RGB, lit: RGB): void {
  const k = Math.floor(R() * 5), lean = (R() - 0.5) * 0.28;
  x.save(); x.translate(0, y + 1.5); x.rotate(lean); x.scale(s, s);
  const g = lin(x, -6, 0, 6, 0, [0, mix(col, lit, 0.42)], [0.35, mix(col, lit, 0.08)], [1, adjust(col, -0.04)]);
  x.fillStyle = g;
  x.beginPath();
  if (k === 0 || k === 1) { x.moveTo(-5, 0); x.lineTo(-5, -11); x.arc(0, -11, 5, Math.PI, 0); x.lineTo(5, 0); }
  else if (k === 2) { path(x, [-1.4, 0, -1.4, -9, -5, -9, -5, -11.8, -1.4, -11.8, -1.4, -17, 1.4, -17, 1.4, -11.8, 5, -11.8, 5, -9, 1.4, -9, 1.4, 0]); }
  else if (k === 3) { path(x, [-3.4, 0, -2.2, -23, 0, -27, 2.2, -23, 3.4, 0]); }
  else { x.moveTo(-6, 0); x.lineTo(-6, -8); x.quadraticCurveTo(-6, -11, -3, -11); x.quadraticCurveTo(0, -15, 3, -11); x.quadraticCurveTo(6, -11, 6, -8); x.lineTo(6, 0); }
  x.closePath(); x.fill();
  if (k > 2 || k < 2) { x.fillStyle = rgba(mix(col, lit, 0.2)); x.fillRect(-7, -1.8, 14, 3); }
  x.restore();
}

/** Wrought-iron railing across the whole layer (seamless: the bay divides W). */
function ironRail(c: LCtx, yAt: (x: number) => number, h: number, col: RGB, lit: RGB, bay: number, keep: (i: number) => boolean): void {
  const { x, W } = c, n = Math.round(W / bay), s = W / n;
  for (let i = -1; i <= n; i++) {
    const m = ((i % n) + n) % n;
    if (!keep(m)) continue;
    const X = i * s, y0 = yAt(((X % W) + W) % W), y1 = yAt((((X + s) % W) + W) % W);
    const tilt = Math.sin(m * 12.9) * 0.05;
    x.lineCap = 'round';
    x.save(); x.translate(X + s / 2, (y0 + y1) / 2); x.rotate(Math.atan2(y1 - y0, s) + tilt);
    for (const [cc, dx, w] of [[col, 0, 1.4], [mix(col, lit, 0.55), -0.45, 0.4]] as [RGB, number, number][]) {
      x.strokeStyle = rgba(cc); x.lineWidth = w; x.beginPath();
      for (const yy of [-h * 0.8, -h * 0.22]) { x.moveTo(-s / 2, yy + dx); x.lineTo(s / 2, yy + dx); }
      for (let k = 0; k < 4; k++) { const bx = -s / 2 + (k + 0.5) * (s / 4) + dx; x.moveTo(bx, 2); x.lineTo(bx, -h); }
      x.stroke();
    }
    x.fillStyle = rgba(col);
    for (let k = 0; k < 4; k++) { const bx = -s / 2 + (k + 0.5) * (s / 4); x.beginPath(); x.moveTo(bx - 1.8, -h + 0.6); x.lineTo(bx, -h - 5); x.lineTo(bx + 1.8, -h + 0.6); x.closePath(); x.fill(); }
    x.restore();
  }
}

// ------------------------------------------------------------------ cemetery layers
function hillsWithManor(c: LCtx, seed: number): void {
  const { x, W, col, light: lt, acc, haze } = c;
  const n = pnoise(seed + 3, W, 4, 1.3), ty = (px: number) => 276 - n(px) * 62;
  // fainter ridge behind
  const n2 = pnoise(seed + 9, W, 6, 1.1);
  silhouette(c, (px) => 262 - n2(px) * 70, mix(col, haze, 0.35), false);
  const hill = W * 0.27;
  stamp(c, hill, 110, seedOf(c.R), (_x, R) => gothicHouse(_x, R, ty(hill) + 6, 1.12, mix(col, haze, 0.08), lt, acc, 0.55));
  const chapel = W * 0.77;
  stamp(c, chapel, 50, seedOf(c.R), (_x, R) => {
    const by = ty(chapel) + 5, cc = mix(col, haze, 0.1);
    tower(_x, R, { dx: -10, w: 13, h: 46, roof: 38 }, by, cc, lt, acc, 0.4); tower(_x, R, { dx: 10, w: 30, h: 24, roof: 20 }, by, cc, lt, acc, 0.6);
  });
  silhouette(c, ty, col, true);
  for (let i = 0; i < 26; i++) { const px = c.R() * W; stamp(c, px, 12, seedOf(c.R), (_x, R) => graveSilhouette(_x, R, ty(px), 0.42 + R() * 0.2, mix(col, lt, 0.05), lt)); }
  for (let i = 0; i < 7; i++) { const px = c.R() * W; stamp(c, px, 34, seedOf(c.R), (_x, R) => bareTree(_x, R, ty(px) + 2, 34 + R() * 22, 2.6, adjust(col, -0.05), lt, 0.25)); }
  mist(c, 292, 30, mix(haze, lt, 0.4), 0.5, 11);
}

function gravesMid(c: LCtx, seed: number): void {
  const { x, W, col, light: lt, haze } = c;
  const n = pnoise(seed + 21, W, 5, 1.1), ty = (px: number) => 318 - n(px) * 42;
  for (let i = 0; i < 6; i++) { const px = ((i + 0.2 + c.R() * 0.6) / 6) * W; stamp(c, px, 110, seedOf(c.R), (_x, R) => bareTree(_x, R, ty(px) + 4, 118 + R() * 62, 7.5 + R() * 2.5, mix(col, haze, 0.04), lt, 0.3)); }
  mist(c, 286, 40, mix(haze, lt, 0.25), 0.26, 9);
  silhouette(c, ty, col, true);
  // mausoleum on the rise
  for (const f of [0.14, 0.63]) { const px = W * f; stamp(c, px, 40, seedOf(c.R), (_x) => {
    const by = ty(px) + 6, s = mix(col, lt, 0.1);
    _x.fillStyle = lin(_x, -26, 0, 26, 0, [0, mix(s, lt, 0.35)], [0.3, s], [1, adjust(s, -0.06)]);
    _x.fillRect(-24, by - 34, 48, 36); path(_x, [-29, by - 33, 0, by - 50, 29, by - 33]); _x.fill(); _x.fillRect(-28, by - 4, 56, 7);
    _x.fillStyle = rgba(adjust(col, -0.09)); _x.beginPath(); gothicArch(_x, -7, by - 27, 14, 25); _x.fill();
    _x.fillStyle = lin(_x, -26, 0, 26, 0, [0, mix(s, lt, 0.5)], [1, s]); for (const k of [-21, -12.5, 9.5, 18]) _x.fillRect(k - 0.5, by - 32, 3.4, 28);
    glow(_x, 0, by - 12, 15, c.acc, 0.35);
  }); }
  for (let i = 0; i < 30; i++) { const px = c.R() * W, dy = c.R() * 14; stamp(c, px, 20, seedOf(c.R), (_x, R) => graveSilhouette(_x, R, ty(px) + dy, 0.95 + dy * 0.03 + R() * 0.25, mix(col, lt, 0.03), lt)); }
  mist(c, 332, 34, mix(haze, lt, 0.35), 0.42, 12);
}

function fenceNear(c: LCtx, seed: number): void {
  const { x, W, col, light: lt, haze, acc } = c;
  const n = pnoise(seed + 41, W, 4, 1.2), ty = (px: number) => 338 - n(px) * 22;
  for (const f of [0.09, 0.47, 0.82]) { const px = W * f + c.R() * 30; stamp(c, px, 170, seedOf(c.R), (_x, R) => bareTree(_x, R, ty(px) + 6, 196 + R() * 50, 15, col, lt, 0.22)); }
  ironRail(c, (px) => ty(px) + 3, 40, mix(col, [0, 0, 0], 0.05), lt, 32, (i) => i % 8 !== 5 && i % 11 !== 7);
  silhouette(c, ty, col, false);
  // wisps caged in crooked lanterns
  for (const f of [0.28, 0.68]) { const px = W * f; stamp(c, px, 40, 1, (_x) => {
    const by = ty(px) + 4; _x.strokeStyle = rgba(col); _x.lineCap = 'round'; _x.lineWidth = 3; _x.beginPath(); _x.moveTo(-2, by); _x.quadraticCurveTo(2, by - 34, -1, by - 60); _x.quadraticCurveTo(1, by - 72, 14, by - 68); _x.stroke();
    _x.lineWidth = 0.8; _x.beginPath(); _x.moveTo(14, by - 68); _x.lineTo(14, by - 61); _x.stroke();
    glow(_x, 14, by - 54, 34, acc, 0.55); _x.fillStyle = rgba(mix(acc, WHITE, 0.55)); _x.beginPath(); _x.ellipse(14, by - 54, 2.4, 3.6, 0, 0, TAU); _x.fill();
    _x.strokeStyle = rgba(col); _x.lineWidth = 1.1; _x.strokeRect(9.6, by - 61, 8.8, 13); path(_x, [8, by - 61, 14, by - 66, 20, by - 61]); _x.fillStyle = rgba(col); _x.fill();
  }); }
  for (let i = 0; i < 90; i++) { const px = c.R() * W, hh = 4 + c.R() * 9; stamp(c, px, 10, seedOf(c.R), (_x, R) => { const y = ty(px) + 2; _x.strokeStyle = rgba(mix(col, lt, 0.08)); _x.lineWidth = 0.9; _x.lineCap = 'round'; for (let k = -1; k < 2; k++) { _x.beginPath(); _x.moveTo(k, y); _x.quadraticCurveTo(k * 1.4, y - hh * 0.6, k * 2.6 + R() * 2, y - hh); _x.stroke(); } }); }
  mist(c, 346, 30, mix(haze, lt, 0.2), 0.36, 12);
}

// ------------------------------------------------------------------ manor layers
/** Outside the windows: storm cloud, moonlit towers and bare crowns. */
function manorOutside(c: LCtx, seed: number): void {
  const { x, W, col, light: lt, acc, haze } = c;
  for (let i = 0; i < 16; i++) { const px = c.R() * W, py = 60 + c.R() * 130, r = 60 + c.R() * 80; stamp(c, px, r, 1, (_x) => { glow(_x, 0, py, r, mix(col, lt, 0.35), 0.3, 16); glow(_x, 0, py + 8, r, col, 0.4, 14); }); }
  for (const [f, s] of [[0.2, 1.7], [0.68, 1.5]]) stamp(c, W * f, 140, seedOf(c.R), (_x, R) => gothicHouse(_x, R, 292, s, mix(col, haze, 0.1), lt, acc, 0.35));
  const n = pnoise(seed + 5, W, 5, 1.1); silhouette(c, (px) => 286 - n(px) * 26, col, false);
}

/** The great hall wall: damask panels, tall lancet windows cut through to the night, drapes, portraits, chandeliers. */
function manorHall(c: LCtx, seed: number): void {
  const { x, W, H, col, acc, light: lt } = c;
  const bays = 4, bw = W / bays, WAIN = 288;
  // wall
  x.fillStyle = lin(x, 0, 0, 0, 340, [0, adjust(col, -0.06)], [0.35, col], [0.8, mix(col, lt, 0.07)], [1, adjust(col, -0.03)]); x.fillRect(0, 0, W, H);
  // damask: soft lattice of leaf medallions
  const mw = W / 32;
  for (let j = 0; j < 16; j++) for (let i = 0; i <= 32; i++) {
    const px = i * mw + (j % 2 ? mw / 2 : 0), py = 6 + j * 19;
    x.fillStyle = rgba(mix(col, lt, 0.35), 0.13);
    x.beginPath(); x.moveTo(px, py - 8); x.bezierCurveTo(px + 7, py - 3, px + 4, py + 4, px, py + 8); x.bezierCurveTo(px - 4, py + 4, px - 7, py - 3, px, py - 8); x.fill();
    x.fillStyle = rgba(adjust(col, -0.05), 0.5); x.beginPath(); x.ellipse(px, py, 1.3, 3.2, 0, 0, TAU); x.fill();
  }
  const wood = hx('#3c2a2a'), woodL = mix(wood, lt, 0.3), gold = hx('#c89a48');
  // windows
  for (let b = 0; b < bays; b++) {
    const cx = (b + 0.5) * bw, ww = 62, t = 74, h = 186, l = cx - ww / 2;
    x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); gothicArch(x, l, t, ww, h, 0.36); x.fill(); x.restore();
    // night glass: cool sheen, coloured rose at the head
    x.save(); x.beginPath(); gothicArch(x, l, t, ww, h, 0.36); x.clip();
    x.fillStyle = lin(x, l, t, l + ww, t + h, [0, hx('#9ec0ff'), 0.2], [0.5, hx('#5a78c0'), 0.06], [1, hx('#9ec0ff'), 0.14]); x.fillRect(l, t, ww, h);
    const ry = t + 40;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; x.fillStyle = rgba([hx('#a83c54'), hx('#3f5fa0')][k % 2], 0.5); x.beginPath(); x.moveTo(cx, ry); x.arc(cx, ry, 15, a + 0.05, a + TAU / 8 - 0.05); x.closePath(); x.fill(); }
    glow(x, cx, ry, 24, hx('#ffd8a0'), 0.25);
    x.strokeStyle = rgba(adjust(wood, -0.04)); x.lineWidth = 2.6; x.beginPath(); x.arc(cx, ry, 15.6, 0, TAU); x.moveTo(cx, ry + 15); x.lineTo(cx, t + h); x.moveTo(cx - ww / 4, ry + 12); x.lineTo(cx - ww / 4, t + h); x.moveTo(cx + ww / 4, ry + 12); x.lineTo(cx + ww / 4, t + h); x.stroke();
    x.lineWidth = 1.5; x.beginPath(); for (let y = t + 74; y < t + h; y += 26) { x.moveTo(l, y); x.lineTo(l + ww, y); } x.stroke();
    x.strokeStyle = rgba(adjust(wood, -0.05), 0.8); x.lineWidth = 0.6; x.beginPath(); for (let k = -10; k < 24; k++) { x.moveTo(l + k * 9, t + 62); x.lineTo(l + k * 9 + 120, t + 62 + 200); x.moveTo(l + ww - k * 9, t + 62); x.lineTo(l + ww - k * 9 - 120, t + 262); } x.globalAlpha = 0.35; x.stroke(); x.globalAlpha = 1;
    x.restore();
    // stone reveal
    x.lineJoin = 'round';
    x.strokeStyle = rgba(mix(col, [20, 16, 24], 0.55)); x.lineWidth = 8; x.beginPath(); gothicArch(x, l - 2, t - 3, ww + 4, h + 4, 0.36); x.stroke();
    x.strokeStyle = rgba(mix(wood, lt, 0.24)); x.lineWidth = 4.6; x.stroke(); x.strokeStyle = rgba(mix(wood, lt, 0.6), 0.6); x.lineWidth = 0.8; x.stroke();
    x.fillStyle = lin(x, 0, t + h, 0, t + h + 8, [0, woodL], [1, wood]); x.fillRect(l - 9, t + h - 1, ww + 18, 7);
    // drapes swagged to both sides
    for (const s of [-1, 1]) {
      const ex = cx + s * (ww / 2 + 12), red = hx('#6e2434');
      x.save(); x.translate(ex, 0); x.scale(s, 1);
      x.beginPath(); x.moveTo(-19, t - 14); x.lineTo(13, t - 14); x.lineTo(12, 280); x.lineTo(-4, 280); x.quadraticCurveTo(-1, 222, 2, 206); x.quadraticCurveTo(-9, 150, -19, t - 14); x.closePath();
      x.fillStyle = lin(x, -16, 0, 13, 0, [0, adjust(red, -0.05)], [0.25, mix(red, lt, 0.2)], [0.45, adjust(red, -0.04)], [0.65, mix(red, lt, 0.14)], [1, adjust(red, -0.09)]); x.fill();
      x.strokeStyle = rgba(adjust(red, -0.12), 0.6); x.lineWidth = 0.9; for (const k of [-8, 0, 7]) { x.beginPath(); x.moveTo(k, t - 13); x.quadraticCurveTo(k * 0.6 + 4, 160, 4 + k * 0.3, 206); x.lineTo(4 + k * 0.6, 279); x.stroke(); }
      x.fillStyle = rgba(gold); x.beginPath(); x.roundRect(0, 203, 11, 4.4, 2); x.fill(); x.fillRect(-19, t - 15, 32, 2);
      x.restore();
    }
    x.fillStyle = rgba(gold); x.fillRect(cx - ww / 2 - 28, t - 18, ww + 56, 2.4);
    for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * (ww / 2 + 29), t - 16.8, 3.2, 0, TAU); x.fill(); }
    // torn webs in the window corner
    web(x, l + (b % 2 ? ww : 0), t + 66, b % 2 ? Math.PI * 0.75 : Math.PI * 0.25, 40, 0.3);
  }
  // between the windows: portraits, sconces and pilasters
  for (let b = 0; b < bays; b++) {
    const cx = b * bw;
    for (const dx of [0, W]) {
      const X = cx + dx; if (X > W + 60) continue;
      const fw = 36, fh = 48, fy = 128;
      x.fillStyle = 'rgba(8,8,16,0.35)'; x.fillRect(X - fw / 2 - 2, fy + 3, fw + 8, fh + 4);
      x.fillStyle = lin(x, X - fw / 2, fy, X + fw / 2, fy + fh, [0, mix(gold, WHITE, 0.25)], [0.4, gold], [1, adjust(gold, -0.2)]); x.beginPath(); x.roundRect(X - fw / 2 - 3, fy - 3, fw + 6, fh + 6, 2); x.fill();
      x.fillStyle = lin(x, 0, fy, 0, fy + fh, [0, hx('#2a2430')], [1, hx('#4a3430')]); x.fillRect(X - fw / 2 + 1, fy + 1, fw - 2, fh - 2);
      // a sitter with one bright pair of eyes
      const skin = mix(hx('#b8a89c'), col, 0.25), cl = [hx('#44304a'), hx('#2e4048'), hx('#5a2a34'), hx('#3a3a30')][b];
      x.fillStyle = rgba(cl); x.beginPath(); x.moveTo(X - 15, fy + fh - 1); x.quadraticCurveTo(X - 13, fy + 31, X, fy + 29); x.quadraticCurveTo(X + 13, fy + 31, X + 15, fy + fh - 1); x.fill();
      x.fillStyle = rgba(skin); x.beginPath(); x.ellipse(X, fy + 20, 6.2, 8, 0, 0, TAU); x.fill();
      x.fillStyle = rgba(adjust(cl, -0.05)); x.beginPath(); x.ellipse(X, fy + 14, 7.6, 5.4, 0, Math.PI, 0); x.fill();
      x.fillStyle = rgba(acc); for (const s of [-1, 1]) { x.beginPath(); x.arc(X + s * 2.4, fy + 19.6, 0.8, 0, TAU); x.fill(); }
      glow(x, X, fy + 19.6, 9, acc, 0.25);
      // twin sconces
      for (const s of [-1, 1]) { const sx = X + s * 29, sy = 206; glow(x, sx, sy - 9, 38, acc, 0.42); x.strokeStyle = rgba(gold); x.lineWidth = 1.5; x.beginPath(); x.moveTo(sx, sy + 8); x.quadraticCurveTo(sx, sy + 2, sx, sy); x.stroke(); x.fillStyle = rgba(hx('#e8dcc4')); x.fillRect(sx - 1.4, sy - 6, 2.8, 6); flame(x, sx, sy - 6, 5.6, acc); }
    }
  }
  // wainscot
  x.fillStyle = lin(x, 0, WAIN, 0, WAIN + 70, [0, mix(wood, lt, 0.12)], [1, adjust(wood, -0.05)]); x.fillRect(0, WAIN, W, H - WAIN);
  x.fillStyle = lin(x, 0, WAIN - 3, 0, WAIN + 3, [0, woodL], [1, wood]); x.fillRect(0, WAIN - 3, W, 6);
  const pn = 24, ps = W / pn;
  for (let i = 0; i < pn; i++) { const l = i * ps + 4, w2 = ps - 8; x.strokeStyle = rgba(adjust(wood, -0.08)); x.lineWidth = 1.6; x.strokeRect(l, WAIN + 11, w2, 60); x.strokeStyle = rgba(mix(wood, lt, 0.25), 0.7); x.lineWidth = 0.6; x.strokeRect(l + 1.4, WAIN + 12.4, w2 - 2.8, 57.2); }
  // cornice
  x.fillStyle = lin(x, 0, 0, 0, 34, [0, adjust(wood, -0.08)], [0.8, wood], [1, woodL]); x.fillRect(0, 0, W, 32);
  x.fillStyle = rgba(gold, 0.7); x.fillRect(0, 32, W, 1.6);
  void seed;
}
/** Chandeliers and long webs hanging free in the hall. */
function manorChandeliers(c: LCtx, _seed: number): void {
  const { W, acc, light: lt, col, x, H } = c;
  const n = pnoise(_seed + 3, W, 6, 1);
  for (const f of [0.125, 0.625]) { const px = W * f; stamp(c, px, 60, 1, (_x) => {
    const y = 146, iron = mix(col, lt, 0.06), ed = mix(iron, lt, 0.4);
    _x.strokeStyle = rgba(iron); _x.lineWidth = 1.2; _x.beginPath(); _x.moveTo(0, -10); _x.lineTo(0, y); _x.stroke();
    glow(_x, 0, y + 2, 78, acc, 0.34, 46);
    _x.lineCap = 'round';
    for (const [cc, o, w] of [[iron, 0, 2.6], [ed, -0.5, 0.7]] as [RGB, number, number][]) { _x.strokeStyle = rgba(cc); _x.lineWidth = w; _x.beginPath(); for (const s of [-1, 1]) for (const k of [40, 21]) { _x.moveTo(o, y + 16); _x.bezierCurveTo(s * k * 0.5, y + 30, s * k, y + 22, s * k, y + 5 + o); } _x.moveTo(o, y - 8); _x.lineTo(o, y + 22); _x.stroke(); }
    _x.fillStyle = rgba(iron); _x.beginPath(); _x.arc(0, y + 20, 4.4, 0, TAU); _x.arc(0, y - 6, 3, 0, TAU); _x.fill();
    for (const k of [-40, -21, 0, 21, 40]) { const yy = k ? y + 5 : y - 12; _x.fillStyle = rgba(ed); _x.fillRect(k - 3.4, yy - 1, 6.8, 1.8); _x.fillStyle = rgba(hx('#e8dcc4')); _x.fillRect(k - 1.5, yy - 9, 3, 8); flame(_x, k, yy - 9, 7, acc); glow(_x, k, yy - 12, 15, acc, 0.5); }
    // crystal drops and a dusty web between the arms
    _x.fillStyle = 'rgba(210,226,255,0.7)'; for (const k of [-31, -12, 12, 31]) { _x.beginPath(); _x.moveTo(k, y + 24); _x.lineTo(k + 1.5, y + 28); _x.lineTo(k, y + 32); _x.lineTo(k - 1.5, y + 28); _x.fill(); }
    _x.strokeStyle = 'rgba(214,224,240,0.35)'; _x.lineWidth = 0.5; _x.beginPath(); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { _x.moveTo(0, y - 4 - k * 9); _x.quadraticCurveTo(s * 18, y - 6 + k * 2, s * (40 - k * 5), y + 1); } _x.stroke();
  }); }
  // low foreground: balustrade shadows with urns, softened by dust
  const base = (px: number) => 334 - n(px) * 4;
  const bn = 48, bs = W / bn, dk = col;
  x.fillStyle = rgba(dk); x.fillRect(0, 336, W, H - 336);
  for (let i = 0; i <= bn; i++) { const px = i * bs; if (i % 12 < 1) continue; x.beginPath(); x.moveTo(px - 2, 338); x.bezierCurveTo(px - 5.4, 330, px - 4.6, 325, px - 1.6, 320); x.lineTo(px - 1.6, 312); x.lineTo(px + 1.6, 312); x.lineTo(px + 1.6, 320); x.bezierCurveTo(px + 4.6, 325, px + 5.4, 330, px + 2, 338); x.closePath(); x.fillStyle = lin(x, px - 5, 0, px + 5, 0, [0, mix(dk, lt, 0.2)], [0.4, dk], [1, adjust(dk, -0.03)]); x.fill(); }
  x.fillStyle = lin(x, 0, 306, 0, 313, [0, mix(dk, lt, 0.16)], [1, dk]); x.fillRect(0, 307, W, 6);
  for (let i = 0; i <= 4; i++) { const px = (i * W) / 4; for (const dx of [0]) { const X = px + dx; x.fillStyle = lin(x, X - 9, 0, X + 9, 0, [0, mix(dk, lt, 0.2)], [0.4, dk], [1, adjust(dk, -0.03)]); x.fillRect(X - 8, 302, 16, 40); x.fillRect(X - 10, 299, 20, 4); x.beginPath(); x.arc(X, 294, 5.4, 0, TAU); x.fill(); } }
  void base;
  // gallery wall under the balustrade, seen from the upper floors: moulding and shadowed niches
  x.fillStyle = rgba(mix(dk, lt, 0.1)); x.fillRect(0, 343, W, 3); x.fillStyle = rgba(adjust(dk, -0.04)); x.fillRect(0, 346, W, 2);
  for (let i = 0; i < 16; i++) { const cx = ((i + 0.5) * W) / 16; x.beginPath(); gothicArch(x, cx - 15, 358, 30, 140); x.fillStyle = rgba(adjust(dk, -0.05)); x.fill(); x.strokeStyle = rgba(mix(dk, lt, 0.12)); x.lineWidth = 1.6; x.stroke(); if (i % 4 === 1) glow(x, cx, 420, 30, hx('#ffb45a'), 0.16, 44); }
}

/** Spider web fan: spokes and sagging threads from a corner. */
export function web(x: X2D, cx: number, cy: number, dir: number, r: number, a: number): void {
  const n = 6, spread = Math.PI * 0.62;
  x.strokeStyle = `rgba(226,234,248,${a})`; x.lineWidth = 0.55; x.beginPath();
  const pt = (i: number, k: number) => { const t = dir - spread / 2 + (spread * i) / (n - 1), rr = r * k * (0.8 + 0.2 * Math.sin(i * 2.1 + 1)); return [cx + Math.cos(t) * rr, cy + Math.sin(t) * rr] as const; };
  for (let i = 0; i < n; i++) { const [px, py] = pt(i, 1); x.moveTo(cx, cy); x.lineTo(px, py); }
  for (const k of [0.25, 0.42, 0.6, 0.78, 0.94]) for (let i = 0; i < n - 1; i++) { const [ax, ay] = pt(i, k), [bx, by] = pt(i + 1, k); x.moveTo(ax, ay); x.quadraticCurveTo((ax + bx) / 2 * 0.9 + cx * 0.1, (ay + by) / 2 * 0.9 + cy * 0.1, bx, by); }
  x.stroke();
}
/** Candle or lamp flame standing on (cx, y). */
export function flame(x: X2D, cx: number, y: number, h: number, c: RGB): void {
  const w = h * 0.36;
  const f = (k: number, col: string) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx, y - h * k); x.bezierCurveTo(cx + w * k * 1.2, y - h * k * 0.45, cx + w * k, y, cx, y); x.bezierCurveTo(cx - w * k, y, cx - w * k * 1.2, y - h * k * 0.45, cx, y - h * k); x.fill(); };
  f(1, rgba(c)); f(0.62, rgba(mix(c, hx('#fffbe0'), 0.75)));
}

export const HAUNTED_LAYERS = { gl_hills: hillsWithManor, gl_graves: gravesMid, gl_fence: fenceNear, rm_outside: manorOutside, rm_hall: manorHall, rm_chandeliers: manorChandeliers };

// ------------------------------------------------------------------ props
const raw = { raw: true } as const;
const stoneOf = (P: PCtx) => P.r.m('#7f8b9e', { dither: true, contrast: 1.05 });
const ironOf = (P: PCtx) => P.r.m('#4a5468', { spec: true, contrast: 1.1 });
const mossOf = (P: PCtx) => P.r.m('#4f7a62', { dither: true });
const WISP = '#7af0dc', CANDLE = '#ffb45a';

function wispFlame(P: PCtx, cx: number, y: number, s: number): void {
  over(P, (x) => { glow(x, cx, y - s * 0.4, s * 2.2, hx(WISP), 0.75); flame(x, cx, y + s * 0.2, s * 1.35, hx(WISP)); });
}
/** Moss and lichen sitting on a stone's shoulders. */
function moss(P: PCtx, m: number, x0: number, x1: number, y: number, n: number): void { for (let i = 0; i < n; i++) P.r.ellipse(x0 + P.R() * (x1 - x0), y + P.R() * 1.6, 1.6 + P.R() * 2.2, 0.9 + P.R() * 0.7, m, { ...raw, clipAny: true, line: -1 }); }

export const HAUNTED_PROP_SIZE = {
  h_deadtree: [104, 104], h_mausoleum: [92, 84], h_tombstone: [26, 30], h_cross: [26, 34], h_obelisk: [24, 44], h_fence: [62, 32], h_angel: [40, 66], h_lantern: [30, 56], h_grass: [22, 14], h_candles: [18, 14], h_skulls: [20, 13], h_freshgrave: [44, 26],
  h_candelabra: [34, 54], h_clock: [28, 72], h_armor: [32, 62], h_bookshelf: [58, 70], h_webbed: [54, 44], h_vase: [18, 24], h_books: [20, 13], h_cocoon: [22, 34], h_piano: [64, 46],
} as const satisfies Record<string, readonly [number, number]>;
export type HauntedProp = keyof typeof HAUNTED_PROP_SIZE;
export const HAUNTED_BIG: HauntedProp[] = ['h_deadtree', 'h_mausoleum', 'h_tombstone', 'h_cross', 'h_obelisk', 'h_fence', 'h_angel', 'h_lantern', 'h_freshgrave', 'h_candelabra', 'h_clock', 'h_armor', 'h_bookshelf', 'h_webbed', 'h_cocoon', 'h_piano'];

export const HAUNTED_PROPS: Record<HauntedProp, (P: PCtx) => void> = {
  h_deadtree(P) {
    const { cx, by } = P, s = seedOf(P.R), h = 84 + P.R() * 18;
    over(P, (x) => {
      x.translate(cx, 0);
      bareTree(x, rng(s), by + 1, h, 11.6, hx('#0e1424'), hx('#0e1424'), 0);       // ink contour
      bareTree(x, rng(s), by + 1, h, 9.8, hx('#4a4c62'), hx('#b9cbe6'), 0.75);
    });
  },
  h_mausoleum(P) {
    const { r, cx, by } = P, st = stoneOf(P), st2 = r.m('#68748a', { dither: true }), dk = r.m('#1c2434'), gold = r.m('#c8a050', { spec: true }), mo = mossOf(P);
    r.rect(cx - 40, by - 6, 80, 6, st2, raw); r.rect(cx - 37, by - 10, 74, 5, st, raw);
    r.rect(cx - 32, by - 50, 64, 41, st2, raw);
    // ashlar joints
    for (let i = 1; i < 6; i++) r.line(cx - 31, by - 10 - i * 6.6, cx + 30, by - 10 - i * 6.6, st2, 1, { raw: true, w: 0.45 });
    r.poly([cx - 13, by - 9, cx - 13, by - 32, cx - 8, by - 40, cx, by - 44, cx + 8, by - 40, cx + 13, by - 32, cx + 13, by - 9], st, raw);
    r.poly([cx - 9.5, by - 9, cx - 9.5, by - 31, cx - 6, by - 37, cx, by - 40, cx + 6, by - 37, cx + 9.5, by - 31, cx + 9.5, by - 9], dk, raw);
    for (const k of [-30, -20, 15, 25]) { r.rect(k + cx, by - 46, 6, 36, st, raw); r.rect(k + cx - 1, by - 48, 8, 3, st, raw); r.rect(k + cx - 1, by - 13, 8, 3, st, raw); }
    r.rect(cx - 37, by - 54, 74, 5, st, { ...raw, bias: 0.08 });
    r.poly([cx - 40, by - 54, cx, by - 74, cx + 40, by - 54], st, raw); r.poly([cx - 28, by - 56, cx, by - 69, cx + 28, by - 56], st2, raw);
    r.ellipse(cx, by - 60.5, 4.6, 4.2, gold, raw); r.ellipse(cx, by - 60.5, 2.4, 2.1, dk, { ...raw, line: -1 });
    r.rect(cx - 1.4, by - 82, 2.8, 10, st, raw); r.rect(cx - 4.2, by - 79.4, 8.4, 2.6, st, raw);
    moss(P, mo, cx - 38, cx + 36, by - 54.5, 9); moss(P, mo, cx - 38, cx + 38, by - 8, 8);
    over(P, (x) => { // iron gate over a cold inner light
      glow(x, cx, by - 20, 15, hx(WISP), 0.7);
      x.strokeStyle = 'rgba(14,18,30,0.95)'; x.lineWidth = 1.1; x.beginPath(); for (const k of [-6, -3, 0, 3, 6]) { x.moveTo(cx + k, by - 9.4); x.lineTo(cx + k, by - 38 + Math.abs(k) * 0.9); } x.moveTo(cx - 9, by - 17); x.lineTo(cx + 9, by - 17); x.moveTo(cx - 9, by - 29); x.lineTo(cx + 9, by - 29); x.stroke();
    });
    light(P, cx, by - 20, 30, WISP, 0.22);
  },
  h_tombstone(P) {
    const { r, R, cx, by } = P, st = r.m(R.pick(['#8793a6', '#79869c', '#949aa8']), { dither: true }), mo = mossOf(P), k = Math.floor(R() * 2), ln = (R() - 0.5) * 3.4;
    r.poly(lump(R, cx - 11, cx + 11, by + 1, 4), r.m('#4a4a50', { dither: true }), raw);
    if (k === 0) { r.poly([cx - 7, by - 2, cx - 7 + ln, by - 17, cx - 5 + ln, by - 21.5, cx + ln, by - 23.5, cx + 5 + ln, by - 21.5, cx + 7 + ln, by - 17, cx + 7, by - 2], st, raw); for (const y of [15, 12.4, 9.8]) r.line(cx - 3.6 + ln * y / 20, by - y, cx + 3 + ln * y / 20, by - y, st, 1, { raw: true, w: 0.7 }); }
    else { r.poly([cx - 8.5, by - 2, cx - 8.5, by - 14, cx - 4, by - 17, cx - 1, by - 13, cx + 2, by - 18, cx + 5, by - 15.6, cx + 8, by - 16.8, cx + 8.5, by - 2], st, raw); r.line(cx + 2, by - 17, cx - 1, by - 6, st, 0, { raw: true, w: 0.5 }); r.line(cx - 6, by - 9, cx - 1.6, by - 9, st, 1, { raw: true, w: 0.7 }); }
    moss(P, mo, cx - 8, cx + 8, by - 4, 4);
  },
  h_cross(P) {
    const { r, R, cx, by } = P, st = r.m(R.pick(['#8793a6', '#79869c', '#949aa8']), { dither: true }), mo = mossOf(P), celt = R() < 0.5, ln = (R() - 0.5) * 3;
    r.poly(lump(R, cx - 11, cx + 11, by + 1, 4), r.m('#4a4a50', { dither: true }), raw); r.rect(cx - 6, by - 6, 12, 5, st, raw);
    if (celt) { r.ellipse(cx + ln * 0.8, by - 21, 7.4, 7.4, st, { ...raw, bias: -0.08 }); r.ellipse(cx + ln * 0.8, by - 21, 4.6, 4.6, r.m('#2c3448'), { ...raw, line: -1 }); }
    r.poly([cx - 2.4, by - 6, cx - 2 + ln * 0.7, by - 18.8, cx - 8.4 + ln * 0.8, by - 19, cx - 8.4 + ln * 0.8, by - 23.2, cx - 2 + ln, by - 23, cx - 2 + ln, by - 31, cx + 2.2 + ln, by - 31, cx + 2.2 + ln, by - 23, cx + 8.4 + ln * 0.8, by - 23.2, cx + 8.4 + ln * 0.8, by - 19, cx + 2.2 + ln * 0.7, by - 18.8, cx + 2.6, by - 6], st, raw);
    moss(P, mo, cx - 7, cx + 7, by - 5, 4);
  },
  h_obelisk(P) {
    const { r, R, cx, by } = P, st = r.m('#8a97ac', { dither: true }), s2 = r.m('#6c7890', { dither: true }), g = r.m('#c8a050', { spec: true }), mo = mossOf(P), h = 34 + R() * 5;
    r.rect(cx - 9.5, by - 5, 19, 5, s2, raw); r.rect(cx - 7.6, by - 11, 15.2, 6.4, s2, raw); r.rect(cx - 8.6, by - 12.6, 17.2, 2.4, st, raw);
    r.poly([cx - 5.4, by - 12, cx - 3.4, by - h, cx, by - h - 4, cx + 3.4, by - h, cx + 5.4, by - 12], st, raw); r.ellipse(cx, by - 21, 2.4, 2.8, g, raw); r.line(cx - 2.6, by - 29, cx + 1.8, by - 29, st, 1, { raw: true, w: 0.6 }); r.line(cx - 2.6, by - 27, cx + 1.8, by - 27, st, 1, { raw: true, w: 0.6 });
    moss(P, mo, cx - 9, cx + 9, by - 5, 5);
  },
  h_freshgrave(P) {
    const { r, R, cx, by } = P, so = r.m('#5a4a50', { dither: true }), wo = r.m('#7a5a48'), st = r.m('#8390a4', { dither: true }), ir = ironOf(P);
    r.poly([cx - 19, by - 2, cx - 19, by - 16, cx - 17, by - 20, cx - 12, by - 22, cx - 7, by - 20, cx - 5, by - 16, cx - 5, by - 2], st, raw);
    r.line(cx - 15.4, by - 14, cx - 9.4, by - 14, st, 1, { raw: true, w: 0.7 }); r.line(cx - 15.4, by - 11, cx - 10.6, by - 11, st, 1, { raw: true, w: 0.7 });
    r.poly(lump(R, cx - 14, cx + 20, by + 1, 7.4, 9), so, raw);
    r.capsule(cx + 11, by - 4, cx + 15, by - 24, 0.8, 0.8, wo, raw); r.poly([cx + 8, by - 9, cx + 12.6, by - 8, cx + 11, by - 1, cx + 7.6, by - 2.6], ir, raw); r.capsule(cx + 13, by - 24.4, cx + 17, by - 23.6, 0.8, 0.8, wo, raw);
  },
  h_fence(P) {
    const { r, R, by } = P, ir = ironOf(P), st = stoneOf(P), k = 1 + R() * 2;
    for (const yy of [21, 7]) r.poly([4, by - yy, 58, by - yy + k, 58, by - yy + k + 1.7, 4, by - yy + 1.7], ir, raw);
    for (let i = 0; i < 9; i++) { const X = 9 + i * 5.4, dr = (k * i) / 9, t = i === 5 && R() < 0.6 ? 3.4 : (R() - 0.5) * 0.7; r.capsule(X, by, X + t, by - 23 + dr, 0.75, 0.75, ir, raw); r.poly([X + t - 1.9, by - 22.6 + dr, X + t, by - 28.4 + dr, X + t + 1.9, by - 22.6 + dr], ir, raw); }
    for (const X of [3.5, 58.5]) { r.rect(X - 3.5, by - 26, 7, 26, st, raw); r.rect(X - 3.5, by - 28, 7, 3, st, { ...raw, bias: 0.12 }); r.ellipse(X, by - 29.4, 2.4, 2.4, st, raw); }
  },
  h_angel(P) {
    const { r, cx, by } = P, st = r.m('#93a0b4', { dither: true }), s2 = r.m('#76839a', { dither: true }), mo = mossOf(P);
    r.rect(cx - 13, by - 6, 26, 6, s2, raw); r.rect(cx - 10.5, by - 16, 21, 11, s2, raw); r.rect(cx - 12, by - 18, 24, 3, st, raw);
    // folded wings behind the robe
    for (const s of [-1, 1]) { r.poly([cx + s * 2, by - 44, cx + s * 8, by - 56, cx + s * 14, by - 61, cx + s * 16.6, by - 50, cx + s * 14, by - 36, cx + s * 9.6, by - 24, cx + s * 4, by - 30], st, { ...raw, bias: -0.06 }); for (let k = 0; k < 4; k++) r.line(cx + s * (14.6 - k * 2.4), by - 54 + k * 2, cx + s * (12 - k * 1.8), by - 33 + k * 2, st, 1, { raw: true, w: 0.6 }); }
    r.poly([cx - 7.4, by - 18, cx - 6, by - 30, cx - 4.6, by - 42, cx + 4.6, by - 42, cx + 6, by - 30, cx + 7.4, by - 18], st, raw);
    for (const k of [-3.6, -0.6, 2.8]) r.line(cx + k, by - 34, cx + k * 1.3, by - 19, st, 1, { raw: true, w: 0.6 });
    r.capsule(cx - 5, by - 40, cx - 1, by - 34, 1.9, 1.5, st, raw); r.capsule(cx + 5, by - 40, cx + 0.8, by - 34, 1.9, 1.5, st, raw);
    r.ellipse(cx, by - 46.6, 3.9, 4.6, st, raw); r.ellipse(cx, by - 49, 4.6, 3.2, s2, { ...raw, line: -1 });
    moss(P, mo, cx - 11, cx + 11, by - 17, 5); moss(P, mo, cx - 13, cx + 12, by - 5, 5);
    over(P, (x) => { x.strokeStyle = 'rgba(28,34,52,0.55)'; x.lineWidth = 0.7; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 1.6, by - 45); x.lineTo(cx - 1.9, by - 41.6); x.moveTo(cx + 1.7, by - 45); x.lineTo(cx + 1.9, by - 40.8); x.stroke(); });
  },
  h_lantern(P) {
    const { r, cx, by } = P, ir = ironOf(P);
    r.poly([cx - 9.6, by, cx - 8.4, by - 5, cx - 3.2, by - 5, cx - 2, by], ir, raw);
    r.capsule(cx - 6, by - 4, cx - 7, by - 28, 1.6, 1.3, ir, raw); r.capsule(cx - 7, by - 28, cx - 5, by - 46, 1.3, 1.2, ir, raw); r.capsule(cx - 5, by - 46, cx + 1, by - 51, 1.2, 1, ir, raw); r.capsule(cx + 1, by - 51, cx + 6, by - 48.6, 1, 0.9, ir, raw);
    r.line(cx + 5.6, by - 48, cx + 5.6, by - 43, ir, 2, { raw: true, w: 0.8 });
    r.poly([cx + 0.4, by - 39.6, cx + 6, by - 45, cx + 11.6, by - 39.6], ir, raw); r.rect(cx + 1.4, by - 26.4, 9.4, 2.4, ir, raw);
    over(P, (x) => { const g = lin(x, 0, by - 40, 0, by - 26, [0, hx('#1c5a5c'), 0.75], [1, hx('#bdfff0'), 0.85]); x.fillStyle = g; x.fillRect(cx + 2, by - 39.6, 8.2, 13.4); x.strokeStyle = 'rgba(22,28,42,1)'; x.lineWidth = 1; x.strokeRect(cx + 2, by - 39.6, 8.2, 13.4); });
    wispFlame(P, cx + 6.1, by - 29.4, 5); over(P, (x) => { x.strokeStyle = 'rgba(22,28,42,0.9)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx + 6.1, by - 39.6); x.lineTo(cx + 6.1, by - 26.4); x.stroke(); });
    light(P, cx + 6, by - 32, 38, WISP, 0.25);
  },
  h_grass(P) {
    const { cx, by, R } = P, s = seedOf(R);
    over(P, (x) => { const q = rng(s); x.lineCap = 'round'; for (let i = 0; i < 15; i++) { const X = cx - 8 + i * 1.15, h = 4 + q() * 8.5, l = (q() - 0.5) * 6; x.fillStyle = rgba(q.pick([hx('#5d8078'), hx('#7ea69a'), hx('#466a68')])); x.beginPath(); x.moveTo(X - 0.8, by + 1); x.quadraticCurveTo(X, by - h * 0.6, X + l, by - h); x.quadraticCurveTo(X + 1, by - h * 0.5, X + 0.8, by + 1); x.fill(); } });
  },
  h_candles(P) {
    const { r, R, by } = P, wax = r.m('#e6dcc6', { contrast: 0.8 });
    for (const [X, h] of [[4, 4 + R() * 2], [9, 7 + R() * 2], [13.6, 3 + R() * 2]]) { r.ellipse(X, by - 0.4, 2.8, 1.2, wax, raw); r.rect(X - 1.5, by - h, 3, h, wax, raw); over(P, (x) => { glow(x, X, by - h - 2, 8, hx(CANDLE), 0.55); flame(x, X, by - h + 0.2, 4.6, hx(CANDLE)); }); }
    light(P, 9, by - 9, 20, CANDLE, 0.25);
  },
  h_skulls(P) {
    const { r, by } = P, b = r.m('#d9d2bd', { contrast: 0.85 }), dk = r.m('#2a2230');
    const sk = (X: number, y: number, s: number) => { r.ellipse(X, y, 4 * s, 3.7 * s, b, raw); r.rect(X - 2.3 * s, y + 2.2 * s, 4.6 * s, 2.2 * s, b, { ...raw, line: -1 }); r.ellipse(X - 1.5 * s, y + 0.4, 1 * s, 1.2 * s, dk, { ...raw, line: -1 }); r.ellipse(X + 1.7 * s, y + 0.4, 1 * s, 1.2 * s, dk, { ...raw, line: -1 }); };
    r.capsule(1.6, by - 1.2, 17.6, by - 2, 1, 1, b, raw); sk(5.6, by - 4.2, 0.92); sk(13.6, by - 4.2, 0.95); sk(9.6, by - 8.6, 0.88);
  },
  // ---------------------------------------------------------------- manor furniture
  h_candelabra(P) {
    const { r, cx, by } = P, g = r.m('#b98a42', { spec: true }), wax = r.m('#efe6d0', { contrast: 0.8 });
    r.poly([cx - 8, by, cx - 3, by - 5, cx + 3, by - 5, cx + 8, by], g, raw); r.capsule(cx, by - 4, cx, by - 34, 1.4, 1.2, g, raw); for (const y of [12, 24]) r.ellipse(cx, by - y, 2.6, 1.8, g, raw);
    for (const s of [-1, 1]) { r.capsule(cx, by - 27, cx + s * 7, by - 26, 1, 1, g, raw); r.capsule(cx + s * 7, by - 26, cx + s * 11.4, by - 33, 1, 1, g, raw); }
    for (const [dx, y] of [[-11.4, 34], [0, 37], [11.4, 34]]) { r.rect(cx + dx - 3, by - y, 6, 1.8, g, raw); r.rect(cx + dx - 1.4, by - y - 7, 2.8, 7, wax, raw); over(P, (x) => { glow(x, cx + dx, by - y - 9.5, 11, hx(CANDLE), 0.6); flame(x, cx + dx, by - y - 6.8, 6.4, hx(CANDLE)); }); }
    light(P, cx, by - 42, 42, CANDLE, 0.22);
  },
  h_clock(P) {
    const { r, cx, by } = P, w = r.m('#6a4236'), w2 = r.m('#4c2e2a'), g = r.m('#d0a050', { spec: true }), f = r.m('#ece2c8', { contrast: 0.6 });
    r.rect(cx - 11, by - 6, 22, 6, w, raw); r.rect(cx - 9, by - 20, 18, 15, w, raw); r.rect(cx - 7, by - 46, 14, 27, w, raw); r.rect(cx - 10, by - 63, 20, 18, w, raw);
    r.poly([cx - 11.4, by - 62, cx - 8, by - 66, cx - 3, by - 66, cx, by - 71, cx + 3, by - 66, cx + 8, by - 66, cx + 11.4, by - 62], w, raw);
    r.rect(cx - 4.6, by - 44, 9.2, 23, w2, raw); r.ellipse(cx, by - 54, 7, 7, g, raw); r.ellipse(cx, by - 54, 5.8, 5.8, f, { ...raw, line: 1 });
    r.line(cx, by - 43, cx + 1.4, by - 30, g, 3, { raw: true, w: 0.8 }); r.ellipse(cx + 1.8, by - 28, 2.6, 2.6, g, raw); r.rect(cx - 6, by - 16.6, 12, 8, w2, { ...raw, line: 1 });
    over(P, (x) => { x.strokeStyle = 'rgba(40,24,30,0.95)'; x.lineWidth = 0.8; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, by - 54); x.lineTo(cx - 1.4, by - 58); x.moveTo(cx, by - 54); x.lineTo(cx, by - 59.2); x.stroke(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; x.fillStyle = 'rgba(60,40,40,0.9)'; x.beginPath(); x.arc(cx + Math.cos(a) * 4.8, by - 54 + Math.sin(a) * 4.8, 0.35, 0, TAU); x.fill(); } web(x, cx + 7, by - 45, Math.PI * 0.2, 12, 0.6); });
  },
  h_armor(P) {
    const { r, cx, by } = P, m = r.m('#8c98ac', { spec: true, contrast: 1.2 }), d = r.m('#566074', { spec: true }), red = r.m('#8c2c3e'), b = r.m('#5a4038'), dk = r.m('#161a26');
    r.rect(cx - 11, by - 5, 22, 5, b, raw);
    for (const s of [-1, 1]) { r.capsule(cx + s * 3, by - 22, cx + s * 3.6, by - 13, 2.6, 2.2, m, raw); r.capsule(cx + s * 3.6, by - 13, cx + s * 3.8, by - 7, 2.2, 1.9, m, raw); r.ellipse(cx + s * 4.6, by - 6, 3.2, 1.7, d, raw); r.ellipse(cx + s * 3.6, by - 13.4, 2.2, 2, d, raw); }
    r.poly([cx - 6, by - 20, cx + 6, by - 20, cx + 4.6, by - 27, cx - 4.6, by - 27], d, raw); r.poly([cx - 4.6, by - 26, cx - 7.4, by - 38, cx - 3, by - 41, cx + 3, by - 41, cx + 7.4, by - 38, cx + 4.6, by - 26], m, raw);
    for (const s of [-1, 1]) { r.capsule(cx + s * 8, by - 37, cx + s * 9.6, by - 29, 2, 1.8, m, raw); r.ellipse(cx + s * 7.8, by - 38, 3.6, 3, d, raw); }
    r.capsule(cx + 9.6, by - 29, cx + 11, by - 26, 1.8, 1.5, m, raw); r.capsule(cx - 9.6, by - 29, cx - 4, by - 26, 1.8, 1.5, m, raw);
    r.capsule(cx + 12, by - 5, cx + 12, by - 52, 0.8, 0.8, b, raw); r.poly([cx + 9.6, by - 51, cx + 12, by - 60, cx + 14.4, by - 51], m, raw); r.poly([cx + 12, by - 51, cx + 6, by - 47, cx + 8, by - 42, cx + 12, by - 43], m, { ...raw, bias: -0.05 });
    r.ellipse(cx, by - 45.6, 4.4, 5.2, m, raw); r.rect(cx - 4, by - 46.6, 8, 1.4, dk, { ...raw, line: -1 }); for (const k of [-2, 0, 2]) r.line(cx + k - 0.5, by - 44.4, cx + k - 0.5, by - 42.6, dk, 1, { raw: true, w: 0.5 });
    r.capsule(cx, by - 50, cx - 5, by - 54, 1.5, 1.2, red, raw); r.capsule(cx - 5, by - 54, cx - 8, by - 48, 1.3, 0.4, red, raw);
    over(P, (x) => { for (const k of [-1.8, 1.8]) { glow(x, cx + k, by - 45.8, 3.4, hx('#ff5a50'), 0.9); x.fillStyle = '#ffd0b0'; x.beginPath(); x.arc(cx + k, by - 45.8, 0.55, 0, TAU); x.fill(); } });
  },
  h_bookshelf(P) {
    const { r, R, cx, by } = P, w = r.m('#5e3c34'), dk = r.m('#2a1c22'), cs = ['#8a3440', '#36586e', '#8a7038', '#4a6a4c', '#6a4a72', '#9a8a70'].map((c) => r.m(c));
    r.rect(cx - 26, by - 62, 52, 62, w, raw); r.poly([cx - 28, by - 61, cx - 24, by - 66, cx + 24, by - 66, cx + 28, by - 61], w, { ...raw, bias: 0.1 });
    for (let s = 0; s < 4; s++) { const y = by - 57 + s * 14; r.rect(cx - 23, y, 46, 11.6, dk, { ...raw, line: 1 }); let X = cx - 22; while (X < cx + 19) { if (R() < 0.13) { X += 4; continue; } const bw = 2.2 + R() * 2, bh = 7 + R() * 3.6; r.rect(X, y + 11.4 - bh, bw, bh, R.pick(cs), { ...raw, line: 0, lw: 0.3 }); X += bw + 0.15; } }
    r.rect(cx - 28, by - 3, 56, 3, w, raw);
    over(P, (x) => { web(x, cx - 23, by - 57, Math.PI * 0.28, 19, 0.7); web(x, cx + 23, by - 29, Math.PI * 0.75, 13, 0.55); });
  },
  h_webbed(P) {
    const { r, cx, by } = P, red = r.m('#7c3244', { flatten: 0.2 }), w = r.m('#5a382e'), g = r.m('#c49a4e', { spec: true });
    // a velvet settee the spiders have claimed
    for (const k of [-19, 19]) r.capsule(cx + k, by - 6, cx + k * 1.06, by, 1.6, 1, w, raw);
    r.poly([cx - 21, by - 14, cx - 20, by - 29, cx - 9, by - 27, cx, by - 34, cx + 9, by - 27, cx + 20, by - 29, cx + 21, by - 14], red, raw); r.capsule(cx - 20, by - 29.6, cx - 1, by - 34.4, 1.1, 1.1, w, raw); r.capsule(cx + 20, by - 29.6, cx + 1, by - 34.4, 1.1, 1.1, w, raw);
    r.rect(cx - 22, by - 15, 44, 7, red, { ...raw, bias: 0.08 }); r.rect(cx - 23, by - 8.6, 46, 3, w, raw);
    for (const s of [-1, 1]) r.ellipse(cx + s * 22, by - 17, 3.6, 5.6, red, raw);
    for (const [a, b] of [[-10, 21], [0, 24], [10, 21], [-5, 18], [5, 18]]) r.px(cx + a - 0.5, by - b, g, 3, { raw: true, r: 0.7 });
    over(P, (x) => { web(x, cx + 21, by - 28, Math.PI * 0.8, 30, 0.75); web(x, cx - 22, by - 22, -Math.PI * 0.2, 17, 0.5); });
  },
  h_piano(P) {
    const { r, cx, by } = P, b = r.m('#3a3040', { spec: true }), w = r.m('#e8e2d6', { contrast: 0.6 }), k2 = r.m('#1a1620');
    for (const k of [-24, 6, 25]) r.capsule(cx + k, by - 17, cx + k, by - 1, 1.8, 1.1, b, raw);
    r.poly([cx - 14, by - 26, cx - 10, by - 44, cx + 8, by - 42, cx + 28, by - 30, cx + 29, by - 26], b, { ...raw, bias: -0.04 }); r.capsule(cx + 4, by - 27, cx + 2, by - 41, 0.6, 0.6, w, raw);
    r.poly([cx - 28, by - 26, cx + 29, by - 26, cx + 28, by - 16, cx - 28, by - 16], b, raw); r.rect(cx - 30, by - 21, 14, 3, w, { ...raw, line: 1 }); for (let i = 0; i < 6; i++) r.rect(cx - 29 + i * 2.2, by - 21, 1, 1.7, k2, { ...raw, line: -1 }); r.rect(cx - 30, by - 18, 15, 3, b, raw);
    over(P, (x) => { web(x, cx - 10, by - 43, Math.PI * 0.35, 16, 0.6); });
  },
  h_vase(P) {
    const { r, R, cx, by } = P, v = r.m(R.pick(['#4a6a8a', '#7a3a4a', '#4a7a6a']), { spec: true }), g = r.m('#d0a050', { spec: true }), st = r.m('#5c5a50'), fl = r.m('#5a3440');
    for (const [dx, h] of [[-4, 20], [0.6, 22], [4.6, 18]]) { r.capsule(cx, by - 11, cx + dx, by - h, 0.45, 0.35, st, raw); r.ellipse(cx + dx, by - h, 1.9, 1.6, fl, raw); }
    r.ellipse(cx, by - 6, 5, 5.6, v, raw); r.rect(cx - 2.6, by - 13, 5.2, 4, v, raw); r.rect(cx - 3.6, by - 14, 7.2, 1.7, g, raw); r.rect(cx - 3.2, by - 1.6, 6.4, 1.6, g, raw); r.rect(cx - 5, by - 7, 10, 1.1, g, { ...raw, clip: v, line: -1 });
  },
  h_books(P) {
    const { r, R, cx, by } = P, cs = ['#8a3440', '#36586e', '#8a7038', '#4a6a4c'], pg = r.m('#e4d9bf', { contrast: 0.6 });
    let y = by; for (let i = 0; i < 3; i++) { const w = 13 - i * 1.6, dx = (R() - 0.5) * 3, c = r.m(cs[(i + Math.floor(R() * 4)) % 4]); y -= 3; r.rect(cx - w / 2 + dx, y, w, 3, c, raw); r.rect(cx - w / 2 + dx + 1.4, y + 0.8, w - 1.2, 1.4, pg, { ...raw, line: -1 }); }
  },
  h_cocoon(P) {
    const { r, cx, by } = P, s = r.m('#c9d0de', { contrast: 0.8 });
    r.ellipse(cx, by - 13, 7.4, 13, s, raw); r.ellipse(cx + 0.6, by - 25, 4, 4.4, s, raw);
    over(P, (x) => { x.save(); x.beginPath(); x.ellipse(cx, by - 13, 7.2, 12.8, 0, 0, TAU); x.ellipse(cx + 0.6, by - 25, 3.8, 4.2, 0, 0, TAU); x.clip(); x.strokeStyle = 'rgba(96,108,140,0.55)'; x.lineWidth = 0.6; for (let i = -4; i < 16; i++) { x.beginPath(); x.moveTo(cx - 9, by - i * 2.4); x.quadraticCurveTo(cx, by - i * 2.4 + 5, cx + 9, by - i * 2.4 - 3); x.stroke(); x.beginPath(); x.moveTo(cx - 9, by - i * 3 - 4); x.quadraticCurveTo(cx, by - i * 3 + 4, cx + 9, by - i * 3); x.stroke(); } x.restore(); x.strokeStyle = 'rgba(226,234,248,0.75)'; x.lineWidth = 0.6; x.beginPath(); for (const s2 of [-1, 1]) for (const k of [2, 9, 17]) { x.moveTo(cx + s2 * 6, by - k); x.lineTo(cx + s2 * 10.6, by - k + (k < 5 ? 2 : 3 + k * 0.15)); } x.stroke(); });
  },
};
