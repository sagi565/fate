// ---------------------------------------------------------------------------
// Skill visual bases (projectiles, summons, zones). Every base is redrawn per
// frame procedurally, so spins are true rotations (no blurry resampling) and
// flames/bolts get a fresh silhouette each frame. Tinted by the skill colors.
//
// Two painters work together:
//  - the Raster (cel-shaded, outlined) paints solid OBJECTS: shuriken, coin,
//    rock, skull, summons...
//  - a Canvas2D "light" painter (`under` / `over`) paints ENERGY: soft halos,
//    white-hot cores, glowing strokes and sparkles, so orbs, fireballs, bolts,
//    beams, waves, rings and slashes read as smooth glowing VFX.
// ---------------------------------------------------------------------------
import type { VisualBase } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from './core/raster';
import { artRes, tagRes } from './core/res';
import { hexToRgb, mix, ramp, RGB, adjust, rgba } from './core/color';
import { rng } from './core/rng';

interface VM { c: number; c2: number; w: number; ink: number; glow: number; glow2: number; dark: number; skin: number; wood: number; metal: number; gold: number; leaf: number; yellow: number; ghost: number; paper: number; pink: number }
/** Light-painter palette: base, secondary, white-hot and deep tones of the skill color. */
interface FC { c: RGB; c2: RGB; hot: RGB; deep: RGB }
type Ctx = CanvasRenderingContext2D;
type Light = (x: Ctx, C: FC, f: number, n: number) => void;
interface VDef { w: number; h: number; frames: number; fps: number; draw?: (r: Raster, m: VM, f: number, n: number) => void; under?: Light; over?: Light }

const TAU = Math.PI * 2;
const rad = (d: number) => (d * Math.PI) / 180;
const rot = (cx: number, cy: number, a: number, pts: [number, number][]) => {
  const out: number[] = [];
  for (const [x, y] of pts) out.push(cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a));
  return out;
};
const R0 = { raw: true } as const;
const RF = (level: number) => ({ raw: true, line: -1, level });

/** Smooth flat-colored stroke through frame points (round caps). */
function stroke(r: Raster, pts: number[], w: number, m: number, level = 2) {
  for (let i = 0; i + 3 < pts.length; i += 2) r.capsule(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], w, w, m, RF(level));
}

// ------------------------------------------------------------ light painter
const css = (c: RGB, a = 1) => rgba(c, Math.max(0, Math.min(1, a)));

/** Soft radial glow. */
function halo(x: Ctx, cx: number, cy: number, r: number, c: RGB, a = 0.6, rx = 1, ry = 1) {
  x.save();
  x.translate(cx, cy); x.scale(rx, ry);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, css(c, a)); g.addColorStop(0.4, css(c, a * 0.5)); g.addColorStop(1, css(c, 0));
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
  x.restore();
}

/** Four-point twinkle. */
function sparkle(x: Ctx, cx: number, cy: number, s: number, c: RGB, a = 1) {
  halo(x, cx, cy, s * 1.3, c, 0.45 * a);
  x.fillStyle = css(mix(c, [255, 255, 255], 0.75), a);
  const k = s * 0.16;
  x.beginPath();
  x.moveTo(cx, cy - s);
  x.quadraticCurveTo(cx + k, cy - k, cx + s, cy); x.quadraticCurveTo(cx + k, cy + k, cx, cy + s);
  x.quadraticCurveTo(cx - k, cy + k, cx - s, cy); x.quadraticCurveTo(cx - k, cy - k, cx, cy - s);
  x.fill();
}

/** Glowing polyline: wide soft color, saturated body, white-hot core. */
function glowLine(x: Ctx, pts: number[], w: number, C: FC, a = 1) {
  x.save();
  x.lineCap = 'round'; x.lineJoin = 'round';
  const path = () => { x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); };
  for (const [k, col, al] of [[4.2, C.c, 0.16], [2.6, C.c, 0.32], [1.5, C.c2, 0.85], [0.6, C.hot, 1]] as [number, RGB, number][]) {
    path(); x.lineWidth = w * k; x.strokeStyle = css(col, al * a); x.stroke();
  }
  x.restore();
}

/** Teardrop flame pointing up (tip at cx+lean, cy-h), round base at (cx, cy). */
function flamePath(x: Ctx, cx: number, cy: number, r: number, h: number, lean: number) {
  x.beginPath();
  x.moveTo(cx - r, cy);
  x.bezierCurveTo(cx - r, cy - h * 0.45, cx + lean - r * 0.2, cy - h * 0.7, cx + lean, cy - h);
  x.bezierCurveTo(cx + lean + r * 0.25, cy - h * 0.7, cx + r, cy - h * 0.45, cx + r, cy);
  x.arc(cx, cy, r, 0, Math.PI);
  x.closePath();
}

function radial(x: Ctx, cx: number, cy: number, r: number, stops: [number, RGB, number][]) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (const [t, c, a] of stops) g.addColorStop(t, css(c, a));
  return g;
}

const DEFS: Record<VisualBase, VDef> = {
  ball: { w: 16, h: 16, frames: 4, fps: 14,
    under(x, C) { halo(x, 8, 8, 8, C.c, 0.35); },
    draw(r, m, f) {
      r.ellipse(8, 8, 6, 6, m.w, R0);
      const a = rad(f * 18);
      const inside = (lx: number, ly: number) => (lx - 8) ** 2 + (ly - 8) ** 2 < 30;
      const pent = (cx: number, cy: number, s: number, q: number) => {
        const pts: [number, number][] = [];
        for (let i = 0; i < 5; i++) { const t = q + (i / 5) * TAU; pts.push([Math.cos(t) * s, Math.sin(t) * s]); }
        r.poly(rot(cx, cy, 0, pts), m.c, { raw: true, line: -1, keep: inside });
      };
      pent(8 + Math.cos(a) * 0.8, 8 + Math.sin(a) * 0.8, 1.9, a);
      for (let i = 0; i < 5; i++) { const q = a + (i / 5) * TAU + 0.6; pent(8 + Math.cos(q) * 4.9, 8 + Math.sin(q) * 4.9, 1.7, q); }
      r.ellipse(6, 5.6, 1.8, 1.2, m.w, RF(4));
    } },
  orb: { w: 16, h: 16, frames: 8, fps: 12,
    under(x, C, f, n) {
      const q = (f / n) * TAU, p = 1 + Math.sin(q) * 0.07;
      halo(x, 8, 8, 8, C.c, 0.5 * p);
      x.fillStyle = radial(x, 7, 7, 5.6 * p, [[0, C.c2, 0.95], [0.45, C.c, 0.95], [0.85, C.deep, 0.95], [1, C.deep, 0]]);
      x.beginPath(); x.arc(8, 8, 5.5 * p, 0, TAU); x.fill();
      // two arms of light wind into the core
      x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      for (let k = 0; k < 2; k++) for (let i = 0; i < 14; i++) {
        const t = i / 14, a0 = q + k * Math.PI + t * 3.2, a1 = q + k * Math.PI + (t + 1 / 14) * 3.2, r0 = 4.9 * (1 - t * 0.85), r1 = 4.9 * (1 - (t + 1 / 14) * 0.85);
        x.beginPath(); x.moveTo(8 + Math.cos(a0) * r0, 8 + Math.sin(a0) * r0); x.lineTo(8 + Math.cos(a1) * r1, 8 + Math.sin(a1) * r1);
        x.lineWidth = 0.35 + Math.sin(t * Math.PI) * 1.1; x.strokeStyle = css(C.hot, 0.2 + t * 0.55); x.stroke();
      }
      x.restore();
      halo(x, 8, 8, 2.9 * p, C.hot, 1);
    },
    over(x, C, f, n) {
      const a = (f / n) * TAU;
      x.lineCap = 'round'; x.lineWidth = 0.4; x.strokeStyle = css(C.hot, 0.6); x.beginPath(); x.arc(8, 8, 5.2, rad(170), rad(285)); x.stroke();
      x.fillStyle = css([255, 255, 255], 0.85); x.beginPath(); x.ellipse(5.9, 5.2, 1.2, 0.7, -0.6, 0, TAU); x.fill();
      for (let i = 0; i < 2; i++) { const q = -a + i * Math.PI; sparkle(x, 8 + Math.cos(q) * 6.4, 8 + Math.sin(q) * 6.4, 1.2, C.c2, 0.9); }
    } },
  shuriken: { w: 16, h: 16, frames: 4, fps: 20,
    under(x, C, f) {
      x.save(); x.lineCap = 'round';
      x.beginPath(); x.arc(8, 8, 6.2, rad(f * 22.5) - 1.6, rad(f * 22.5)); x.lineWidth = 1.4; x.strokeStyle = css(C.c2, 0.35); x.stroke();
      x.restore();
    },
    draw(r, m, f) {
      const a = rad(f * 22.5);
      const pts: [number, number][] = [];
      for (let i = 0; i < 4; i++) {
        const q = (i / 4) * TAU;
        pts.push([Math.cos(q) * 7.2, Math.sin(q) * 7.2]);
        pts.push([Math.cos(q + 0.5) * 2.6, Math.sin(q + 0.5) * 2.6]);
        pts.push([Math.cos(q + TAU / 8) * 1.9, Math.sin(q + TAU / 8) * 1.9]);
      }
      r.poly(rot(8, 8, a, pts), m.metal, R0);
      // bevel: one lit edge per blade
      for (let i = 0; i < 4; i++) {
        const q = (i / 4) * TAU;
        r.poly(rot(8, 8, a, [[Math.cos(q) * 7.2, Math.sin(q) * 7.2], [Math.cos(q + 0.5) * 2.6, Math.sin(q + 0.5) * 2.6], [0, 0]]), m.metal, { raw: true, line: -1, clip: m.metal, bias: 0.25 });
      }
      r.ellipse(8, 8, 1.6, 1.6, m.c, { raw: true, line: 0 });
      r.ellipse(8, 8, 0.7, 0.7, m.dark, RF(1));
    } },
  leaf: { w: 16, h: 16, frames: 4, fps: 10, draw(r, m, f) {
    const a = rad(-30 + Math.sin((f / 4) * TAU) * 25);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, xx = -7 + t * 14; pts.push([xx, -Math.sin(t * Math.PI) * 3.6 * (1 - t * 0.25)]); }
    for (let i = 8; i >= 0; i--) { const t = i / 8, xx = -7 + t * 14; pts.push([xx, Math.sin(t * Math.PI) * 3.0 * (1 - t * 0.25)]); }
    r.poly(rot(8, 8, a, pts), m.c, R0);
    const mid = rot(8, 8, a, [[-7.5, 0.3], [-2, -0.2], [5.6, 0]]);
    stroke(r, mid, 0.32, m.c, 3.4);
    for (const t of [-3, 0, 3]) stroke(r, rot(8, 8, a, [[t, 0], [t + 1.8, -2.2]]), 0.2, m.c, 3.2);
  } },
  seed: { w: 12, h: 12, frames: 1, fps: 1, draw(r, m) {
    r.ellipse(6, 6.4, 3, 4, m.wood, R0);
    r.capsule(6, 2.6, 6.6, 1.2, 0.6, 0.3, m.leaf, { raw: true, line: -1 });
    r.ellipse(5, 4.8, 0.9, 1.4, m.c, RF(3.6));
  } },
  fireball: { w: 24, h: 16, frames: 8, fps: 16,
    under(x, C, f, n) {
      const q = (f / n) * TAU;
      halo(x, 15, 8, 9, C.c, 0.5, 1.2, 0.85);
      // the tail is a set of tongues; a wave runs along each one, away from the head
      const tongue = (y0: number, half: number, len: number, ph: number, amp: number, g: CanvasGradient) => {
        const top: number[] = [], bot: number[] = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12, X = 16.5 - t * len, Y = y0 + Math.sin(ph - t * 4.6) * amp * t, w = half * Math.pow(1 - t, 0.75) * (1 + Math.sin(ph * 2 - t * 9) * 0.13 * t);
          top.push(X, Y - w); bot.unshift(X, Y + w);
        }
        x.beginPath(); x.moveTo(top[0], top[1]);
        for (let i = 2; i < top.length; i += 2) x.lineTo(top[i], top[i + 1]);
        for (let i = 0; i < bot.length; i += 2) x.lineTo(bot[i], bot[i + 1]);
        x.arc(16.5, y0, half, Math.PI / 2, -Math.PI / 2, true); x.closePath(); x.fillStyle = g; x.fill();
      };
      const g = x.createLinearGradient(0, 0, 22, 0);
      g.addColorStop(0, css(C.c, 0)); g.addColorStop(0.3, css(C.c, 0.8)); g.addColorStop(0.7, css(C.c2, 0.95)); g.addColorStop(1, css(C.hot, 1));
      tongue(5.2, 2.6, 12 + Math.sin(q) * 1.5, q + 1, 1.8, g);
      tongue(10.8, 2.6, 11.5 - Math.sin(q) * 1.5, q + 3.6, 1.8, g);
      tongue(8, 5.3, 16 + Math.sin(q * 2) * 0.6, q, 1.7, g);
      const g2 = x.createLinearGradient(5, 0, 20, 0);
      g2.addColorStop(0, css(C.c2, 0)); g2.addColorStop(0.5, css(C.hot, 0.85)); g2.addColorStop(1, css([255, 255, 255], 1));
      tongue(8, 3.2, 10.5 + Math.sin(q + 2) * 0.8, q + 0.4, 1.1, g2);
      // embers slip back along the tail
      for (let i = 0; i < 4; i++) { const t = ((f / n) + i * 0.27) % 1; halo(x, 12 - t * 11, 3.4 + ((i * 3.1) % 9.4), 1.2 * (1 - t * 0.5), C.c2, 0.95 * Math.sin(t * Math.PI)); }
    } },
  bolt: { w: 32, h: 14, frames: 4, fps: 18,
    under(x, C, f) {
      const R = rng(f * 7 + 3);
      const pts = [1, 7];
      let px = 1, py = 7;
      while (px < 31) { px = Math.min(31, px + 2.5 + R() * 3); py = 7 + (R() - 0.5) * 8; pts.push(px, py); }
      pts[pts.length - 1] = 7;
      // a forked branch
      const bi = 2 + Math.floor(R() * Math.max(1, pts.length / 2 - 3)) * 2;
      const br = [pts[bi], pts[bi + 1], pts[bi] + 3 + R() * 3, pts[bi + 1] + (R() < 0.5 ? -1 : 1) * (2 + R() * 2.5)];
      halo(x, 16, 7, 16, C.c, 0.22, 1, 0.45);
      glowLine(x, br, 0.6, C, 0.7);
      glowLine(x, pts, 0.95, C);
      sparkle(x, 31, 7, 2.2, C.c2);
    } },
  beam: { w: 32, h: 14, frames: 4, fps: 14,
    under(x, C, f) {
      const p = Math.sin((f / 4) * TAU);
      const hw = 4.8 + p * 0.5;
      // body band with a tapered tail and a round head
      const band = (half: number, cols: [number, RGB, number][]) => {
        const g = x.createLinearGradient(0, 7 - half, 0, 7 + half);
        for (const [t, c, a] of cols) g.addColorStop(t, css(c, a));
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(0, 7);
        x.quadraticCurveTo(6, 7 - half, 12, 7 - half);
        x.lineTo(32 - half, 7 - half);
        x.arc(32 - half, 7, half, -Math.PI / 2, Math.PI / 2);
        x.lineTo(12, 7 + half);
        x.quadraticCurveTo(6, 7 + half, 0, 7);
        x.fill();
      };
      band(hw + 1.6, [[0, C.c, 0], [0.3, C.c, 0.35], [0.5, C.c, 0.5], [0.7, C.c, 0.35], [1, C.c, 0]]);
      band(hw, [[0, C.c, 0.2], [0.25, C.c, 0.85], [0.5, C.c2, 1], [0.75, C.c, 0.85], [1, C.c, 0.2]]);
      band(hw * 0.42, [[0, C.hot, 0.6], [0.5, [255, 255, 255], 1], [1, C.hot, 0.6]]);
    },
    over(x, C, f) {
      // energy streaks flowing toward the head
      x.save(); x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const sx = ((i * 9 + f * 3.5) % 30) + 1, sy = i % 2 ? 4.4 : 9.6;
        x.fillStyle = css(C.hot, 0.7);
        x.beginPath(); x.ellipse(sx, sy, 2.4, 0.35, 0, 0, TAU); x.fill();
      }
      x.restore();
      halo(x, 29, 7, 4, C.hot, 0.6);
    } },
  wave: { w: 24, h: 32, frames: 8, fps: 14,
    under(x, C, f, n) {
      const q = (f / n) * TAU, bow = (y: number) => Math.max(0, 1 - ((y - 16) / 14.5) ** 2);
      const front = (y: number) => 9 + bow(y) * 10.5 + Math.sin(y * 0.55 - q) * 0.9;
      const back = (y: number) => 5 + bow(y) * 2.5 + Math.sin(y * 0.4 + q) * 1.3;
      halo(x, 13, 16, 13, C.c, 0.3, 0.8, 1.2);
      const g = x.createLinearGradient(3, 0, 21, 0);
      g.addColorStop(0, css(C.c, 0)); g.addColorStop(0.35, css(C.c, 0.7)); g.addColorStop(0.75, css(C.c2, 0.92)); g.addColorStop(1, css(C.hot, 1));
      x.beginPath();
      for (let y = 1.5; y <= 30.5; y += 1) { if (y === 1.5) x.moveTo(front(y), y); else x.lineTo(front(y), y); }
      for (let y = 30.5; y >= 1.5; y -= 1) x.lineTo(back(y), y);
      x.closePath(); x.fillStyle = g; x.fill();
      // currents inside the sheet, drawn toward the lip
      x.save(); x.clip(); x.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const o = (i + f / n) / 5;
        x.beginPath(); for (let y = 2; y <= 30; y += 1) { const X = back(y) + (front(y) - back(y)) * o; if (y === 2) x.moveTo(X, y); else x.lineTo(X, y); }
        x.lineWidth = 0.35 + o * 0.7; x.strokeStyle = css(C.hot, 0.55 * o); x.stroke();
      }
      x.restore();
      x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); for (let y = 3; y <= 29; y += 1) { const X = front(y) - 0.7; if (y === 3) x.moveTo(X, y); else x.lineTo(X, y); }
      x.lineWidth = 1; x.strokeStyle = css([255, 255, 255], 0.92); x.stroke(); x.restore();
      // foam beads run along the lip and are thrown off it
      for (let i = 0; i < 9; i++) {
        const y = 3 + (((i + f / n) * 2.95) % 26.5), r = 0.55 + ((i * 7) % 4) * 0.2, k = bow(y);
        x.fillStyle = css([255, 255, 255], 0.35 + k * 0.6); x.beginPath(); x.arc(front(y) + 0.2 + ((i * 5) % 3) * 0.7 * k, y, r, 0, TAU); x.fill();
      }
    } },
  peel: { w: 16, h: 14, frames: 1, fps: 1, draw(r, m) {
    r.capsule(7, 9, 2, 4, 2, 1, m.yellow, R0); r.capsule(9, 9, 14, 5, 2, 1, m.yellow, R0); r.capsule(8, 9, 8, 3, 1.8, 1, m.yellow, R0);
    r.ellipse(8, 10, 4, 2.5, m.yellow, R0);
    r.ellipse(8, 9.6, 2.2, 1.2, m.paper, RF(3));
    for (const [x0, y0] of [[2, 4], [14, 5], [8, 3]]) r.ellipse(x0, y0, 0.5, 0.5, m.wood, RF(1));
  } },
  pan: { w: 20, h: 20, frames: 4, fps: 14, draw(r, m, f) {
    const a = rad(f * 90 + 20);
    r.capsule(10, 10, 10 + Math.cos(a) * 9.5, 10 + Math.sin(a) * 9.5, 1.2, 1, m.dark, R0);
    r.ellipse(10 - Math.cos(a) * 2, 10 - Math.sin(a) * 2, 6, 6, m.dark, R0);
    r.ellipse(9.5 - Math.cos(a) * 2, 9.5 - Math.sin(a) * 2, 4.4, 4.4, m.metal, { raw: true, line: -1, bias: -0.2 });
    r.ellipse(8.2 - Math.cos(a) * 2, 8 - Math.sin(a) * 2, 1.5, 0.9, m.metal, RF(4));
  } },
  blade: { w: 28, h: 12, frames: 1, fps: 1,
    under(x, C) { halo(x, 15, 6, 13, C.c, 0.3, 1, 0.4); },
    draw(r, m) {
      r.poly([2, 6, 6, 3, 24, 4.5, 27, 6, 24, 7.5, 6, 9], m.metal, R0);
      r.poly([6, 3, 24, 4.5, 27, 6, 6, 6], m.metal, { raw: true, line: -1, clip: m.metal, bias: 0.3 });
      stroke(r, [7, 6, 24, 6], 0.25, m.glow2, 3);
    } },
  arrow: { w: 28, h: 9, frames: 1, fps: 1, draw(r, m) {
    r.capsule(4, 4.5, 22, 4.5, 0.75, 0.75, m.wood, R0);
    r.poly([20.5, 1.6, 27.2, 4.5, 20.5, 7.4, 21.6, 4.5], m.metal, R0);
    r.poly([1, 0.8, 6.4, 3.8, 8, 4.2, 3, 4.2], m.c, R0); r.poly([1, 8.2, 6.4, 5.2, 8, 4.8, 3, 4.8], m.c, R0);
  } },
  rock: { w: 16, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const a = rad(f * 90);
    const P: [number, number][] = [[-6, -2], [-3, -6], [3, -5.5], [6.5, -1], [4, 5], [-2, 6], [-6, 3]];
    r.poly(rot(8, 8, a, P), m.c, R0);
    r.poly(rot(8, 8, a, [[-6, -2], [-3, -6], [3, -5.5], [0.5, -0.5]]), m.c, { raw: true, line: -1, clip: m.c, bias: 0.22 });
    r.poly(rot(8, 8, a, [[6.5, -1], [4, 5], [-2, 6], [0.5, -0.5]]), m.c, { raw: true, line: -1, clip: m.c, bias: -0.2 });
  } },
  bubble: { w: 16, h: 16, frames: 4, fps: 8,
    under(x, C, f) {
      const p = 1 + Math.sin((f / 4) * TAU) * 0.08;
      x.save(); x.translate(8, 8); x.scale(p, 1 / p);
      x.fillStyle = radial(x, 0, 0, 6, [[0, C.c, 0.08], [0.7, C.c, 0.2], [0.92, C.c2, 0.75], [1, C.c2, 0]]);
      x.beginPath(); x.arc(0, 0, 6, 0, TAU); x.fill();
      x.lineWidth = 0.45; x.strokeStyle = css(mix(C.c2, [255, 255, 255], 0.4), 0.9);
      x.beginPath(); x.arc(0, 0, 5.6, 0, TAU); x.stroke();
      x.lineCap = 'round'; x.lineWidth = 0.9; x.strokeStyle = css([255, 255, 255], 0.95);
      x.beginPath(); x.arc(0, 0, 4.2, rad(195), rad(250)); x.stroke();
      x.fillStyle = css([255, 255, 255], 0.9); x.beginPath(); x.arc(2.8, 2.8, 0.7, 0, TAU); x.fill();
      x.restore();
    } },
  star: { w: 16, h: 16, frames: 4, fps: 12,
    under(x, C) { halo(x, 8, 8, 8, [255, 220, 120], 0.45); },
    draw(r, m, f) {
      const a = rad(f * 18);
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) { const rr = i % 2 ? 3 : 7; const q = (i / 10) * TAU - Math.PI / 2; pts.push([Math.cos(q) * rr, Math.sin(q) * rr]); }
      r.poly(rot(8, 8, a, pts), m.yellow, R0);
      for (let i = 0; i < 5; i++) {
        const q = (i / 5) * TAU - Math.PI / 2;
        r.poly(rot(8, 8, a, [[0, 0], [Math.cos(q) * 7, Math.sin(q) * 7], [Math.cos(q + TAU / 10) * 3, Math.sin(q + TAU / 10) * 3]]), m.yellow, { raw: true, line: -1, clip: m.yellow, bias: -0.18 });
      }
      r.ellipse(7, 6.8, 1.2, 0.8, m.yellow, RF(4));
    },
    over(x, C, f) { sparkle(x, 12.5, 3.5, 1.6 + (f % 2) * 0.4, [255, 240, 200], 0.9); } },
  feather: { w: 18, h: 10, frames: 1, fps: 1, draw(r, m) {
    r.poly([1.5, 7.5, 5, 3.2, 10, 1.6, 16.5, 2.4, 13, 5.6, 8, 7.6], m.w, R0);
    for (let i = 0; i < 4; i++) stroke(r, [5 + i * 2.6, 5.8 - i * 0.7, 6.4 + i * 2.6, 2.8 - i * 0.3], 0.14, m.w, 1.4);
    stroke(r, [0.6, 8.6, 6, 5.6, 16.4, 2.6], 0.32, m.c, 2.6);
  } },
  coin: { w: 12, h: 12, frames: 4, fps: 12,
    over(x, C, f) { if (f === 0) sparkle(x, 8.6, 3.2, 1.6, [255, 240, 190], 0.95); },
    draw(r, m, f) {
      const s = [1, 0.6, 0.15, 0.6][f];
      r.ellipse(6, 6, Math.max(0.8, 4.8 * s), 4.8, m.gold, R0);
      if (s > 0.3) {
        r.ellipse(6, 6, Math.max(0.5, 3.4 * s), 3.4, m.gold, { raw: true, line: 0, bias: -0.18 });
        const pts: [number, number][] = [];
        for (let i = 0; i < 10; i++) { const rr = i % 2 ? 0.9 : 2.1; const q = (i / 10) * TAU - Math.PI / 2; pts.push([Math.cos(q) * rr * s, Math.sin(q) * rr]); }
        r.poly(rot(6, 6.1, 0, pts), m.gold, { raw: true, line: -1, bias: 0.3 });
      }
    } },
  skull: { w: 16, h: 16, frames: 4, fps: 10,
    under(x, C, f) { halo(x, 8, 9, 8, C.c, 0.35 + (f % 2) * 0.1); },
    draw(r, m, f) {
      const b = (f % 2) * 0.5;
      r.ellipse(8, 6.8 + b, 6, 5.4, m.w, R0);
      r.ellipse(8, 10.4 + b, 4.2, 3, m.w, R0);
      r.ellipse(5.7, 7.6 + b, 1.6, 1.8, m.ink, RF(1)); r.ellipse(10.3, 7.6 + b, 1.6, 1.8, m.ink, RF(1));
      r.ellipse(5.8, 7.9 + b, 0.75, 0.75, m.glow, { raw: true, line: -1 }); r.ellipse(10.2, 7.9 + b, 0.75, 0.75, m.glow, { raw: true, line: -1 });
      r.poly([8, 9.4 + b, 7.2, 10.8 + b, 8.8, 10.8 + b], m.ink, { raw: true, line: -1, level: 1 });
      for (let i = 0; i < 3; i++) stroke(r, [6.6 + i * 1.4, 11.8 + b, 6.6 + i * 1.4, 13 + b], 0.18, m.ink, 1);
      r.ellipse(6.2, 4, 1.6, 0.9, m.w, RF(4));
    } },
  note: { w: 14, h: 16, frames: 4, fps: 8,
    under(x, C, f) { halo(x, 6, 11 + Math.sin((f / 4) * TAU), 6, C.c, 0.35); },
    draw(r, m, f) {
      const y = Math.sin((f / 4) * TAU) * 1;
      r.ellipse(5, 12 + y, 3, 2.3, m.c, R0); r.rect(7, 2 + y, 1.6, 10, m.c, R0);
      r.poly([8, 2 + y, 12.4, 4 + y, 12, 6.8 + y, 8, 4.8 + y], m.c, R0);
      r.ellipse(4, 11.2 + y, 1.1, 0.6, m.c, RF(4));
    } },
  tree: { w: 36, h: 52, frames: 4, fps: 6, draw(r, m, f) {
    const s = Math.sin((f / 4) * TAU) * 1.2;
    r.capsule(14, 50, 8, 51.4, 2.2, 1, m.wood, R0); r.capsule(22, 50, 28.4, 51.4, 2.2, 1, m.wood, R0);
    r.poly([13.4, 51, 22.6, 51, 21, 30, 15, 30], m.wood, { raw: true, cx: 18, hw: 5 });
    r.capsule(17, 32, 11 + s * 0.5, 24, 1.6, 1.0, m.wood, R0);
    for (const [dx, dy, rr] of [[-9, 23, 7.5], [9, 23, 7.5], [-4, 14, 8.5], [5, 13, 8.5], [0, 24, 9]] as const) r.ellipse(18 + dx + s * (dy < 18 ? 1 : 0.6), dy, rr, rr * 0.85, m.leaf, R0);
    for (const [dx, dy] of [[-6, 10], [4, 8], [-10, 20]] as const) r.ellipse(18 + dx + s, dy, 2.4, 1.6, m.leaf, { raw: true, line: -1, bias: 0.25 });
    // fruit
    for (const [dx, dy] of [[-8, 26], [7, 19], [2, 28], [-3, 15]] as const) { r.ellipse(18 + dx + s, dy, 1.4, 1.4, m.c, { raw: true, line: 0 }); r.ellipse(17.6 + dx + s, dy - 0.5, 0.45, 0.4, m.w, RF(4)); }
    // friendly guardian face in the bark
    r.ellipse(16, 38, 0.9, 1.2, m.ink, RF(1)); r.ellipse(20.4, 38, 0.9, 1.2, m.ink, RF(1));
    r.ellipse(15.8, 37.6, 0.3, 0.35, m.w, RF(4)); r.ellipse(20.2, 37.6, 0.3, 0.35, m.w, RF(4));
    stroke(r, [16.4, 41, 18.2, 42, 20, 41], 0.3, m.ink, 1);
    r.ellipse(14.4, 40.4, 1.1, 0.6, m.pink, RF(2)); r.ellipse(22, 40.4, 1.1, 0.6, m.pink, RF(2));
  } },
  plant: { w: 28, h: 36, frames: 4, fps: 8, draw(r, m, f) {
    const s = Math.sin((f / 4) * TAU);
    r.poly([14, 34, 8, 29, 2, 28, 4, 32, 7, 34], m.leaf, R0); r.poly([14, 34, 20, 28.4, 26, 27, 24, 32, 21, 34], m.leaf, R0);
    r.capsule(14, 34, 12 + s, 18, 1.8, 1.6, m.leaf, R0);
    const open = 2 + (f % 2) * 2;
    r.ellipse(14 + s, 13 + open * 0.4, 6.5, 4, m.c, { raw: true, keep: (x, y) => y > 12 + open * 0.4 - 0.5 });
    r.ellipse(15 + s, 12.3, 5, open * 0.5 + 0.3, m.dark, RF(1.4));
    r.ellipse(14 + s, 12 - open * 0.3, 7, 5, m.c, { raw: true, keep: (x, y) => y < 12 });
    for (let i = 0; i < 3; i++) {
      r.poly([11.4 + i * 2.4 + s, 11.6, 13 + i * 2.4 + s, 11.6, 12.2 + i * 2.4 + s, 13.2], m.w, { raw: true, line: -1, level: 3 });
      r.poly([12.4 + i * 2.4 + s, 12.6 + open * 0.8, 13.8 + i * 2.4 + s, 12.6 + open * 0.8, 13.1 + i * 2.4 + s, 11.4 + open * 0.8], m.w, { raw: true, line: -1, level: 3 });
    }
    for (let i = 0; i < 3; i++) r.ellipse(10 + i * 2.6 + s, 8.4 - Math.abs(i - 1) * 0.7, 0.9, 0.9, m.w, RF(3));
  } },
  clone: { w: 48, h: 64, frames: 4, fps: 8,
    under(x, C, f) { halo(x, 25, 42 + (f % 2), 22, C.c, 0.22, 0.7, 1); },
    draw(r, m, f) {
      const b = f % 2;
      // translucent echo of a fighter
      r.capsule(22, 50, 21, 60, 2, 1.8, m.ghost, R0); r.capsule(28, 50, 29, 60, 2, 1.8, m.ghost, R0);
      r.poly([19, 38 + b, 31, 38 + b, 30, 50, 20, 50], m.ghost, R0);
      r.capsule(30, 40 + b, 36, 46, 1.8, 1.6, m.ghost, R0); r.capsule(20, 40 + b, 16, 47, 1.8, 1.6, m.ghost, R0);
      r.ellipse(25, 30 + b, 8, 7.4, m.ghost, R0);
      r.rect(17, 27 + b, 17, 2, m.c, { raw: true, line: -1 });
      r.capsule(17.4, 28 + b, 13, 30 + b + (f % 2), 0.8, 0.5, m.c, { raw: true, line: -1 });
      r.ellipse(27, 31.6 + b, 0.9, 1.2, m.glow2, { raw: true, line: -1 }); r.ellipse(31, 31.6 + b, 0.8, 1.1, m.glow2, { raw: true, line: -1 });
    } },
  beast: { w: 40, h: 30, frames: 8, fps: 17,
    under(x, C) { halo(x, 20, 16, 20, C.c, 0.25, 1, 0.7); },
    draw(r, m, f, n) {
      const ph = (f / n) * TAU;
      const leg = (x0: number, p: number, back: boolean) => {
        const sw = Math.sin(ph + p) * 3, g = r.newGroup(), mm = back ? m.dark : m.c;
        r.capsule(x0, 16, x0 + sw * 0.5, 22.5, 2.4, 1.5, mm, { raw: true, g });
        r.capsule(x0 + sw * 0.5, 22.5, x0 + sw, 27, 1.4, 1.2, mm, { raw: true, g });
        r.ellipse(x0 + sw + 0.8, 27.6, 1.9, 1.1, mm, { raw: true, g });
      };
      leg(10, 0, true); leg(25, Math.PI, true);
      // flowing tail
      r.capsule(9, 13, 4, 9 + Math.sin(ph) * 1.5, 2.6, 2.0, m.c, R0);
      r.capsule(4, 9 + Math.sin(ph) * 1.5, 1.4, 4.4 + Math.sin(ph + 1) * 2, 2.0, 0.6, m.c, R0);
      r.ellipse(19, 15, 11, 6, m.c, R0);
      r.ellipse(20, 18, 7.5, 2.6, m.w, { raw: true, line: -1, keep: (x, y) => y > 16.6 });
      // glowing spirit markings
      stroke(r, [12, 12, 15, 13.2, 18, 12], 0.4, m.glow2, 3); stroke(r, [17, 10.6, 20, 11.8, 23, 10.6], 0.4, m.glow2, 3);
      leg(13, Math.PI, false); leg(27, 0, false);
      // head
      r.ellipse(30, 10.5, 4.6, 4.2, m.c, R0);
      r.poly([31.6, 8.8, 37.6, 10.2, 38.6, 11.6, 32, 13.4], m.c, R0);
      r.ellipse(38.2, 10.6, 0.8, 0.7, m.ink, RF(1));
      r.poly([27, 7.4, 29.6, 6.6, 27.4, 1.4], m.c, R0); r.poly([30.2, 6.6, 32.6, 7.4, 32.4, 2], m.c, R0);
      r.poly([28.2, 6.8, 29.2, 6.6, 28, 3.6], m.pink, { raw: true, line: -1 });
      r.poly([26, 11.6, 28.6, 13.6, 25.8, 15], m.w, { raw: true, line: -1 });
      r.ellipse(32.6, 9.4, 1.0, 0.8, m.glow2, { raw: true, line: -1 });
    } },
  wall: { w: 24, h: 40, frames: 1, fps: 1, draw(r, m) {
    for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
      const x0 = (row % 2 ? -5.5 : 0) + col * 11 + 1;
      if (x0 > 23) continue;
      const w = Math.min(11, 23 - x0) - 0.6;
      r.poly([Math.max(1, x0 + 0.3), 2.4 + row * 7.5, x0 + w, 2.4 + row * 7.5, x0 + w, 9.4 + row * 7.5, Math.max(1, x0 + 0.3), 9.4 + row * 7.5], m.c, { raw: true, bias: (row + col) % 3 === 0 ? 0.08 : (row + col) % 3 === 1 ? -0.06 : 0 });
    }
    r.rect(0, 0, 24, 3, m.c, { raw: true, bias: 0.2 });
  } },
  spike: { w: 24, h: 24, frames: 1, fps: 1, draw(r, m) {
    for (const [x, h] of [[5, 14], [12, 22], [19, 16]] as const) {
      r.poly([x - 4, 23, x + 4, 23, x + 0.5, 23 - h], m.c, R0);
      r.poly([x - 4, 23, x + 0.5, 23 - h, x - 0.4, 23], m.c, { raw: true, line: -1, clip: m.c, bias: 0.22 });
    }
  } },
  ring: { w: 32, h: 32, frames: 4, fps: 12,
    under(x, C, f) {
      const a = rad(f * 22.5);
      x.save(); x.lineCap = 'round';
      for (const [w, col, al] of [[4.4, C.c, 0.16], [2.4, C.c, 0.4], [1.1, C.c2, 0.9], [0.4, C.hot, 1]] as [number, RGB, number][]) {
        x.beginPath(); x.arc(16, 16, 12.6, 0, TAU); x.lineWidth = w; x.strokeStyle = css(col, al); x.stroke();
      }
      // racing highlights
      x.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const q = a + (k / 3) * TAU;
        x.beginPath(); x.arc(16, 16, 12.6, q, q + 0.7); x.lineWidth = 1.2; x.strokeStyle = css(C.hot, 0.8); x.stroke();
      }
      // inner rune ring
      x.globalCompositeOperation = 'source-over';
      x.setLineDash([1.6, 2.2]); x.lineDashOffset = -f * 1.9;
      x.beginPath(); x.arc(16, 16, 9.6, 0, TAU); x.lineWidth = 0.7; x.strokeStyle = css(C.c2, 0.8); x.stroke();
      x.setLineDash([]);
      x.restore();
    },
    over(x, C, f) {
      for (let k = 0; k < 4; k++) { const q = -rad(f * 22.5) + (k / 4) * TAU + 0.4; sparkle(x, 16 + Math.cos(q) * 12.6, 16 + Math.sin(q) * 12.6, 1.5, C.c2, 0.9); }
    } },
  cloud: { w: 32, h: 20, frames: 4, fps: 6,
    over(x, C, f) {
      const bx = f % 2 ? 11 : 20;
      glowLine(x, [bx + 1, 15.4, bx - 1, 17.6, bx + 0.6, 17.8, bx - 1.4, 19.6], 0.5, C, 0.95);
    },
    draw(r, m, f) {
      const s = Math.sin((f / 4) * TAU);
      for (const [x, y, rr] of [[8, 12, 5.6], [24, 12, 5.6], [16, 8.6, 7.4], [11.6, 8.6, 4.4], [16, 13, 6]] as const) r.ellipse(x + s * 0.5, y, rr, rr * 0.82, m.c2, R0);
      r.ellipse(14 + s * 0.5, 6, 3.2, 1.6, m.c2, { raw: true, line: -1, bias: 0.25 });
      r.ellipse(16 + s * 0.5, 15.2, 10, 1.6, m.c2, { raw: true, line: -1, bias: -0.25, clipAny: true });
    } },
  fist: { w: 20, h: 16, frames: 1, fps: 1,
    under(x, C) { halo(x, 12, 8, 9, C.c, 0.3); },
    draw(r, m) {
      r.rect(2, 5.5, 6, 5, m.c, R0);
      r.ellipse(12, 8, 6, 5.5, m.skin, R0);
      for (let i = 0; i < 4; i++) r.capsule(13.6, 4.2 + i * 2.4, 16.4, 4.2 + i * 2.4, 1.25, 1.25, m.skin, R0);
      r.capsule(10, 11.8, 14, 11, 1.3, 1.2, m.skin, R0);
    } },
  card: { w: 12, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const s = [1, 0.6, 0.2, 0.6][f];
    r.rect(6 - 5 * s, 1, Math.max(1, 10 * s), 14, m.w, R0);
    if (s > 0.5) {
      r.poly([6, 5, 6 + 2.4 * s, 8, 6, 11, 6 - 2.4 * s, 8], m.c, { raw: true, line: -1 });
      r.ellipse(6 - 3.4 * s, 3, 0.7 * s, 0.7, m.c, RF(2)); r.ellipse(6 + 3.4 * s, 13, 0.7 * s, 0.7, m.c, RF(2));
    }
  } },
  hammer: { w: 20, h: 20, frames: 1, fps: 1, draw(r, m) {
    r.rect(8.6, 8, 3, 11.5, m.c, R0); r.rect(2, 1.5, 16, 8, m.metal, R0); r.rect(4.6, 1.5, 1.4, 8, m.w, R0); r.rect(14, 1.5, 1.4, 8, m.w, R0);
  } },
  bird: { w: 22, h: 14, frames: 1, fps: 1, draw(r, m) {
    r.poly([11, 6, 5, 0.6, 0.6, 6, 5, 6, 7, 9.4, 11, 10], m.c, R0); r.poly([11, 6, 17, 0.6, 21.4, 6, 17, 6, 15, 9.4, 11, 10], m.c, R0);
    r.ellipse(11, 8, 2.4, 4.4, m.c, R0); r.ellipse(11, 4.6, 1, 0.8, m.yellow, R0);
  } },
  web: { w: 18, h: 18, frames: 1, fps: 1, draw(r, m) {
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, x = Math.cos(a) * 8, y = Math.sin(a) * 8; r.capsule(9 - x, 9 - y, 9 + x, 9 + y, 0.5, 0.5, m.w, R0); }
    for (const q of [3.4, 6.6]) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, b = a + Math.PI / 4; r.capsule(9 + Math.cos(a) * q, 9 + Math.sin(a) * q, 9 + Math.cos(b) * q, 9 + Math.sin(b) * q, 0.5, 0.5, m.w, R0); }
  } },
  anchor: { w: 20, h: 22, frames: 1, fps: 1, draw(r, m) {
    r.ellipse(10, 3.4, 2.4, 2.4, m.metal, R0); r.eraseEllipse(10, 3.4, 1.0, 1.0);
    r.rect(9, 5, 2.4, 13, m.metal, R0);
    r.capsule(5, 7, 15.4, 7, 1, 1, m.metal, R0);
    r.capsule(3, 13.6, 10.2, 19, 1.4, 1.4, m.metal, R0); r.capsule(17.4, 13.6, 10.2, 19, 1.4, 1.4, m.metal, R0);
    r.poly([1.4, 12, 4.8, 12.6, 3, 15.6], m.metal, R0); r.poly([19, 12, 15.6, 12.6, 17.4, 15.6], m.metal, R0);
  } },
  flame: { w: 16, h: 22, frames: 8, fps: 13,
    under(x, C, f, n) {
      const q = (f / n) * TAU;
      halo(x, 8, 13, 9.5, C.c, 0.5, 0.8, 1);
      const fade = (y0: number, y1: number, a: [RGB, number][]) => {
        const g = x.createLinearGradient(0, y0, 0, y1);
        a.forEach(([c, al], i) => g.addColorStop(i / (a.length - 1), css(c, al)));
        return g;
      };
      // a flicker climbs each tongue from root to tip, so the shape flows instead of jumping
      const tongue = (cx: number, base: number, half: number, h: number, ph: number, amp: number, lean: number) => {
        const L: number[] = [], Rr: number[] = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14, c = cx + lean * t * t + Math.sin(ph - t * 4.4) * amp * t, w = half * Math.pow(1 - t, 0.8) * (1 + 0.35 * Math.sin(t * Math.PI) - 0.1 * Math.sin(ph * 2 - t * 8) * t);
          L.push(c - w, base - t * h); Rr.unshift(c + w, base - t * h);
        }
        x.beginPath(); x.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) x.lineTo(L[i], L[i + 1]);
        for (let i = 0; i < Rr.length; i += 2) x.lineTo(Rr[i], Rr[i + 1]);
        x.quadraticCurveTo(cx, base + half * 1.3, L[0], L[1]); x.closePath();
      };
      for (const d of [-1, 1]) {
        tongue(8 + d * 3, 17.4, 2.5, 9.5 + Math.sin(q + d) * 1.6, q + d * 1.4, 1.2, d * 2);
        x.fillStyle = fade(6, 19, [[C.c, 0], [C.c, 0.85], [C.c2, 0.95]]); x.fill();
      }
      tongue(8, 17.2, 4.3, 15.6 + Math.sin(q * 2) * 0.7, q, 1.9, 0.4);
      x.fillStyle = fade(1, 21, [[C.c, 0.1], [C.c, 0.95], [C.c2, 1], [C.hot, 1]]); x.fill();
      tongue(8, 17.6, 2.6, 9.6 + Math.sin(q * 2 + 1) * 0.7, q + 0.5, 1.2, 0.2);
      x.fillStyle = fade(7, 20, [[C.hot, 0], [C.hot, 0.95], [[255, 255, 255], 1]]); x.fill();
      for (let i = 0; i < 3; i++) { const t = ((f / n) + i / 3) % 1; halo(x, 4.5 + i * 3.4 + Math.sin(t * 6 + i) * 1, 10 - t * 9, 1.1 * (1 - t * 0.5), C.c2, Math.sin(t * Math.PI)); }
    } },
  shard: { w: 16, h: 16, frames: 4, fps: 9,
    under(x, C) { halo(x, 8, 8, 8, C.c, 0.35); },
    draw(r, m) {
      // a double-pointed crystal cut into four planes; it flies point first
      const a = rad(-8), P = (p: [number, number][], bias: number) => r.poly(rot(8, 8, a, p), m.c2, { raw: true, line: -1, clip: m.c2, bias });
      r.poly(rot(8, 8, a, [[-7, 0.2], [-2.6, -3.1], [2.2, -2.5], [7.4, 0], [1.6, 2.9], [-3, 2.4]]), m.c2, R0);
      P([[-7, 0.2], [-2.6, -3.1], [2.2, -2.5], [7.4, 0], [0.6, -0.5]], 0.24);
      P([[-2.6, -3.1], [2.2, -2.5], [0.6, -0.5]], 0.36);
      P([[7.4, 0], [1.6, 2.9], [0.6, -0.5]], -0.06); P([[-7, 0.2], [0.6, -0.5], [1.6, 2.9], [-3, 2.4]], -0.2);
      stroke(r, rot(8, 8, a, [[-6.2, 0.1], [0.6, -0.5], [6.4, 0]]), 0.2, m.w, 4);
      stroke(r, rot(8, 8, a, [[0.6, -0.5], [1.5, 2.3]]), 0.14, m.w, 4);
    },
    over(x, C, f) { const k = [0, 0.6, 1, 0.5][f]; if (k) sparkle(x, 5 + f * 2.6, 6.4, 1.7 * k, C.c2, 0.95); } },
  vine: { w: 16, h: 40, frames: 4, fps: 8, draw(r, m, f) {
    const X = (y: number) => 8 + Math.sin(y * 0.3 + f * 0.8) * 3;
    for (let y = 39; y > 3; y -= 2) r.capsule(X(y), y, X(y - 2), y - 2, 1.1 + (y / 40) * 0.5, 1.1 + ((y - 2) / 40) * 0.5, m.leaf, { raw: true, g: 1 });
    for (let y = 35; y > 4; y -= 7) {
      const side = (y % 14) > 6 ? 1 : -1, x0 = X(y);
      r.poly([x0, y, x0 + side * 2.4, y - 2.6, x0 + side * 4.4, y - 1.6, x0 + side * 2.4, y + 0.6], m.leaf, { raw: true, bias: 0.12 });
    }
    r.ellipse(X(3), 3, 1.3, 1.3, m.leaf, R0);
  } },
  slash: { w: 32, h: 32, frames: 4, fps: 20,
    under(x, C, f) {
      const span = [70, 150, 190, 200][f], fade = f === 3 ? 0.45 : 1;
      const a0 = -100;
      const P = (deg: number, rr: number): [number, number] => [16 + Math.sin(rad(deg)) * rr, 16 - Math.cos(rad(deg)) * rr];
      const crescent = (outer: number, thick: number) => {
        x.beginPath();
        for (let i = 0; i <= 24; i++) { const [px, py] = P(a0 + (span * i) / 24, outer); if (i) x.lineTo(px, py); else x.moveTo(px, py); }
        for (let i = 24; i >= 0; i--) { const t = i / 24; const [px, py] = P(a0 + span * t, outer - thick * Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.8) * (0.35 + t * 0.65)); x.lineTo(px, py); }
        x.closePath();
      };
      const g = x.createConicGradient(rad(a0 - 90), 16, 16);
      const e = span / 360;
      g.addColorStop(0, css(C.c, 0)); g.addColorStop(e * 0.45, css(C.c, 0.75 * fade)); g.addColorStop(e * 0.85, css(C.c2, fade)); g.addColorStop(Math.min(1, e), css(C.hot, fade)); g.addColorStop(Math.min(1, e + 0.01), css(C.c, 0));
      x.save(); x.filter = 'blur(0.8px)'; crescent(15.2, 7.4 * fade + 1.4); x.fillStyle = g; x.globalAlpha = 0.55; x.fill(); x.restore();
      crescent(14.6, 6.4 * fade + 1); x.fillStyle = g; x.fill();
      const g2 = x.createConicGradient(rad(a0 - 90), 16, 16);
      g2.addColorStop(0, css([255, 255, 255], 0)); g2.addColorStop(e * 0.5, css([255, 255, 255], 0.7 * fade)); g2.addColorStop(Math.min(1, e), css([255, 255, 255], fade)); g2.addColorStop(Math.min(1, e + 0.01), css([255, 255, 255], 0));
      crescent(14.3, 2.4 * fade + 0.5); x.fillStyle = g2; x.fill();
    } },
  book: { w: 18, h: 14, frames: 4, fps: 10,
    under(x, C, f) { halo(x, 9, 7, 9, C.c, 0.3 + (f % 2) * 0.1); },
    draw(r, m, f) {
      const fl = f % 2;
      r.poly([1, 4 + fl, 9, 6, 17, 4 + fl, 17, 11, 9, 13, 1, 11], m.c, R0);
      r.poly([2, 3.5 + fl, 9, 5, 16, 3.5 + fl, 16, 10, 9, 12, 2, 10], m.paper, R0);
      stroke(r, [9, 5.2, 9, 11.8], 0.22, m.wood, 1);
      for (let i = 0; i < 3; i++) { stroke(r, [3.4, 6 + i * 1.6 + fl * 0.4, 7.4, 6.6 + i * 1.6], 0.14, m.wood, 2); stroke(r, [10.6, 6.6 + i * 1.6, 14.6, 6 + i * 1.6 + fl * 0.4], 0.14, m.wood, 2); }
      r.ellipse(5.4, 8.4, 0.8, 0.8, m.glow, { raw: true, line: -1 }); r.ellipse(12.6, 8.4, 0.8, 0.8, m.glow, { raw: true, line: -1 });
    } },
  crown: { w: 20, h: 14, frames: 1, fps: 1, draw(r, m) {
    for (const x of [4, 10, 16]) { r.poly([x - 2.2, 9, x + 2.2, 9, x, x === 10 ? 1.6 : 2.6], m.gold, R0); r.ellipse(x, x === 10 ? 1.8 : 2.8, 0.9, 0.9, m.gold, R0); }
    r.rect(3, 8, 14, 4, m.gold, R0);
    r.ellipse(10, 10, 1.4, 1.2, m.c, { raw: true, line: 0 });
    r.ellipse(5.6, 10, 0.8, 0.8, m.c, { raw: true, line: 0 }); r.ellipse(14.4, 10, 0.8, 0.8, m.c, { raw: true, line: 0 });
  } },
  banana: { w: 18, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const a = rad(f * 90);
    const pts: number[] = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; const q = rad(200 + t * 120); pts.push(...rot(9, 8, a, [[Math.cos(q) * 7, Math.sin(q) * 7 + 4]])); }
    for (let i = 10; i >= 0; i--) { const t = i / 10; const q = rad(200 + t * 120); const th = 0.8 + Math.sin(t * Math.PI) * 2.8; pts.push(...rot(9, 8, a, [[Math.cos(q) * (7 - th), Math.sin(q) * (7 - th) + 4]])); }
    r.poly(pts, m.yellow, R0);
    const tip = rot(9, 8, a, [[Math.cos(rad(200)) * 6.5, Math.sin(rad(200)) * 6.5 + 4]]);
    r.ellipse(tip[0], tip[1], 0.8, 0.8, m.wood, RF(1));
  } },
  food: { w: 16, h: 16, frames: 1, fps: 1, draw(r, m) {
    r.ellipse(8, 11, 6.5, 3, m.w, R0);
    r.ellipse(8, 8.4, 5, 4, m.c, R0);
    r.ellipse(6.2, 6.6, 1.4, 0.9, m.c, RF(4));
    r.capsule(9.6, 5, 11.6, 2, 0.8, 0.5, m.leaf, R0);
    r.ellipse(12.6, 2.6, 1.4, 0.8, m.leaf, R0);
  } },
  wing: { w: 24, h: 20, frames: 8, fps: 16,
    under(x, C) { halo(x, 13, 9, 12, C.c, 0.25, 1, 0.8); },
    draw(r, m, f, n) {
      const fl = Math.sin((f / n) * TAU) * 2.4;
      const feather = (x0: number, y0: number, x1: number, y1: number, w: number, bias: number) => {
        const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        r.capsule(x0, y0, x0 + dx * 0.72, y0 + dy * 0.72, w, w * 0.92, m.w, { raw: true, bias });
        r.capsule(x0 + dx * 0.72, y0 + dy * 0.72, x1, y1, w * 0.92, w * 0.5, m.w, { raw: true, bias, line: -1 });
        void nx; void ny;
      };
      // primaries (longest, top) down to secondaries: soft rounded feathers fanning out-left
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const rx = 15 - t * 2.5, ry = 6.4 + t * 4.6 - fl * (0.5 - t * 0.3);
        const tx = 2 + t * 6.6, ty = 3.2 - fl + t * 12.4 + Math.sin(t * Math.PI) * 0.8;
        feather(rx, ry, tx, ty, 1.7 - t * 0.25, -0.12 + t * 0.06);
      }
      // coverts: the rounded shoulder of the wing
      const g = r.newGroup();
      r.ellipse(18.2, 9.2, 4.6, 3.7, m.w, { raw: true, bias: 0.1, g });
      r.ellipse(13, 7 - fl * 0.6, 4.6, 2.7, m.w, { raw: true, bias: 0.16, g });
      for (let i = 0; i < 4; i++) r.ellipse(10.4 + i * 3, 9.2 - fl * (0.45 - i * 0.1) + i * 0.6, 1.8, 1.25, m.w, { raw: true, bias: 0.02, line: -1 });
    } },
};

/** emissive / tint materials per call */
function mats(r: Raster, color: string, secondary?: string): VM {
  const c = hexToRgb(color || '#ffffff');
  const c2 = hexToRgb(secondary || mixHex(color));
  const M = (v: RGB, o: { emissive?: boolean; spec?: boolean; alpha?: number; outline?: boolean; contrast?: number; rim?: boolean } = {}) => r.addMat({ ramp: ramp(v, o.contrast ?? 1), ...o });
  return {
    c: M(c, { spec: true }), c2: M(c2), w: M([246, 244, 236], { contrast: 0.6 }), ink: M([30, 20, 36]),
    glow: M(c, { emissive: true, outline: true }), glow2: M(mix(c, [255, 255, 255], 0.65), { emissive: true, outline: false }),
    dark: M(adjust(c, -0.3, -0.2)), skin: M([240, 200, 160]), wood: M([150, 100, 60]), metal: M(mix([186, 194, 210], c, 0.2), { spec: true, contrast: 1.2 }),
    gold: M([240, 190, 70], { spec: true }), leaf: M(mix([80, 170, 70], c, 0.2)), yellow: M([250, 214, 70], { spec: true }),
    ghost: M(c, { alpha: 0.7, spec: true }), paper: M([244, 236, 214], { contrast: 0.6 }), pink: M([246, 140, 150], { rim: false, contrast: 0.5 }),
  };
}
function mixHex(color: string): string {
  const c = hexToRgb(color || '#ffffff');
  const m = mix(c, [255, 255, 255], 0.45);
  return `#${m.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

export interface VisualSheet { canvas: HTMLCanvasElement; frameW: number; frameH: number; frames: number; fps: number }

export function buildVisualSheet(v: VisualBase, color: string, secondary?: string): VisualSheet {
  const d = DEFS[v] ?? DEFS.orb;
  const K = artRes();
  const sheet = tagRes(makeCanvas(d.w * d.frames * K, d.h * K), K);
  const sx = ctx2d(sheet);
  const c = hexToRgb(color || '#ffffff');
  const C: FC = { c, c2: hexToRgb(secondary || mixHex(color)), hot: mix(c, [255, 255, 255], 0.78), deep: adjust(c, -0.25, 0.1) };
  for (let f = 0; f < d.frames; f++) {
    const fc = makeCanvas(d.w * K, d.h * K);
    const x = ctx2d(fc);
    x.scale(K, K);
    if (d.under) { x.save(); d.under(x, C, f, d.frames); x.restore(); }
    if (d.draw) {
      const r = new Raster(d.w, d.h, K);
      const m = mats(r, color, secondary);
      d.draw(r, m, f, d.frames);
      x.drawImage(r.resolve({ rim: null, glowAlpha: 0.9 }), 0, 0, d.w, d.h);
    }
    if (d.over) { x.save(); d.over(x, C, f, d.frames); x.restore(); }
    sx.drawImage(fc, f * d.w * K, 0);
  }
  return { canvas: sheet, frameW: d.w, frameH: d.h, frames: d.frames, fps: d.fps };
}

export const VISUAL_BASES = Object.keys(DEFS) as VisualBase[];
