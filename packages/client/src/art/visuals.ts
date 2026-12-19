// ---------------------------------------------------------------------------
// Skill visual bases (projectiles, summons, zones). Every base is redrawn per
// frame procedurally, so spins are true rotations (no blurry resampling) and
// flames/bolts get a fresh silhouette each frame. Tinted by the skill colors.
// ---------------------------------------------------------------------------
import type { VisualBase } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from './core/raster';
import { artRes, tagRes } from './core/res';
import { hexToRgb, mix, ramp, RGB, adjust } from './core/color';
import { rng } from './core/rng';

interface VM { c: number; c2: number; w: number; ink: number; glow: number; glow2: number; dark: number; skin: number; wood: number; metal: number; gold: number; leaf: number; yellow: number; ghost: number }
interface VDef { w: number; h: number; frames: number; fps: number; draw: (r: Raster, m: VM, f: number, n: number) => void }

const rad = (d: number) => (d * Math.PI) / 180;
const rot = (cx: number, cy: number, a: number, pts: [number, number][]) => {
  const out: number[] = [];
  for (const [x, y] of pts) out.push(cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a));
  return out;
};
const R0 = { raw: true } as const;

const DEFS: Record<VisualBase, VDef> = {
  ball: { w: 16, h: 16, frames: 4, fps: 14, draw(r, m, f) {
    r.ellipse(8, 8, 6, 6, m.w, R0);
    const a = rad(f * 30);
    for (let i = 0; i < 5; i++) { const q = a + (i / 5) * Math.PI * 2; const x = 8 + Math.cos(q) * 3.6, y = 8 + Math.sin(q) * 3.6; if (Math.cos(q - 2.2) > -0.3) r.ellipse(x, y, 1.3, 1.3, m.c, { raw: true, line: -1 }); }
    r.ellipse(8 + Math.cos(a) * 0.6, 8 + Math.sin(a) * 0.6, 1.4, 1.4, m.c, { raw: true, line: -1 });
  } },
  orb: { w: 16, h: 16, frames: 4, fps: 10, draw(r, m, f) {
    const p = 1 + Math.sin((f / 4) * Math.PI * 2) * 0.12;
    r.ellipse(8, 8, 5.5 * p, 5.5 * p, m.glow, R0); r.ellipse(7, 7, 2.5, 2.5, m.glow2, { raw: true, line: -1 });
  } },
  shuriken: { w: 16, h: 16, frames: 4, fps: 20, draw(r, m, f) {
    const a = rad(f * 22.5);
    const pts: [number, number][] = [];
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? 2.2 : 7; const q = (i / 8) * Math.PI * 2; pts.push([Math.cos(q) * rr, Math.sin(q) * rr]); }
    r.poly(rot(8, 8, a, pts), m.metal, R0);
    r.ellipse(8, 8, 1.3, 1.3, m.c, { raw: true, line: -1 });
  } },
  leaf: { w: 16, h: 16, frames: 4, fps: 10, draw(r, m, f) {
    const a = rad(-30 + Math.sin((f / 4) * Math.PI * 2) * 25);
    r.poly(rot(8, 8, a, [[-7, 0], [-3, -3.5], [3, -3.5], [7, 0], [3, 3], [-3, 3]]), m.c, R0);
    r.line(...(rot(8, 8, a, [[-6, 0]]) as [number, number]), ...(rot(8, 8, a, [[6, 0]]) as [number, number]), m.c, 3, R0);
  } },
  seed: { w: 12, h: 12, frames: 1, fps: 1, draw(r, m) { r.ellipse(6, 6, 3, 4, m.wood, R0); r.ellipse(5, 4.5, 1, 1.4, m.c, { raw: true, line: -1, level: 3 }); } },
  fireball: { w: 24, h: 16, frames: 4, fps: 14, draw(r, m, f) {
    const R = rng(f + 1);
    for (let i = 0; i < 5; i++) r.ellipse(8 - i * 2.4 + R() * 1.2, 8 + (R() - 0.5) * 3, 4.5 - i * 0.7, 3.6 - i * 0.5, i < 2 ? m.glow2 : m.glow, R0);
    r.ellipse(15, 8, 6, 5.2, m.glow, R0); r.ellipse(16, 7.5, 3.6, 3, m.glow2, { raw: true, line: -1 });
  } },
  bolt: { w: 32, h: 14, frames: 4, fps: 18, draw(r, m, f) {
    const R = rng(f * 7 + 3);
    let x = 1, y = 7;
    while (x < 31) { const nx = x + 3 + R() * 3, ny = 7 + (R() - 0.5) * 9; r.line(x, y, nx, ny, m.glow2, 4, R0); r.line(x, y + 1, nx, ny + 1, m.glow, 3, R0); x = nx; y = ny; }
  } },
  beam: { w: 32, h: 14, frames: 4, fps: 14, draw(r, m, f) {
    const p = Math.sin((f / 4) * Math.PI * 2);
    r.rect(0, 7 - 4.5 - p * 0.6, 32, 9 + p * 1.2, m.glow, { raw: true, line: -1 });
    r.rect(0, 7 - 1.5, 32, 3, m.glow2, { raw: true, line: -1 });
    for (let i = 0; i < 4; i++) r.px((i * 9 + f * 3) % 32, 3 + (i % 2) * 8, m.glow2, 4, R0);
  } },
  wave: { w: 24, h: 32, frames: 4, fps: 12, draw(r, m, f) {
    const off = f * 1.5;
    const pts: number[] = [];
    for (let y = 2; y <= 30; y += 2) pts.push(12 + Math.sin(y * 0.35 + off) * 2.5 + (1 - Math.abs(y - 16) / 14) * 5, y);
    for (let y = 30; y >= 2; y -= 2) pts.push(6 + Math.sin(y * 0.35 + off) * 2 + (1 - Math.abs(y - 16) / 14) * 2, y);
    r.poly(pts, m.c, R0);
    for (let y = 6; y < 28; y += 5) r.px(13 + Math.sin(y * 0.35 + off) * 2.5 + (1 - Math.abs(y - 16) / 14) * 5, y, m.w, 4, R0);
  } },
  peel: { w: 16, h: 14, frames: 1, fps: 1, draw(r, m) {
    r.ellipse(8, 10, 4, 2.5, m.yellow, R0);
    r.capsule(7, 9, 2, 4, 2, 1, m.yellow, R0); r.capsule(9, 9, 14, 5, 2, 1, m.yellow, R0); r.capsule(8, 9, 8, 3, 1.8, 1, m.yellow, R0);
    r.px(8, 10, m.w, 3, R0);
  } },
  pan: { w: 20, h: 20, frames: 4, fps: 14, draw(r, m, f) {
    const a = rad(f * 90 + 20);
    const [hx, hy] = [10 + Math.cos(a) * 6, 10 + Math.sin(a) * 6];
    r.capsule(10, 10, 10 + Math.cos(a) * 9.5, 10 + Math.sin(a) * 9.5, 1.2, 1, m.dark, R0);
    r.ellipse(10 - Math.cos(a) * 2, 10 - Math.sin(a) * 2, 6, 6, m.dark, R0);
    r.ellipse(9.5 - Math.cos(a) * 2, 9.5 - Math.sin(a) * 2, 4.4, 4.4, m.metal, { raw: true, line: -1, bias: -0.2 });
    void hx; void hy;
  } },
  blade: { w: 28, h: 12, frames: 1, fps: 1, draw(r, m) { r.poly([2, 6, 6, 3, 24, 4.5, 27, 6, 24, 7.5, 6, 9], m.metal, R0); r.line(6, 6, 24, 6, m.glow2, 4, R0); } },
  arrow: { w: 28, h: 9, frames: 1, fps: 1, draw(r, m) {
    r.line(4, 4, 22, 4, m.wood, 3, R0); r.line(4, 5, 22, 5, m.wood, 1, R0);
    r.poly([21, 1.5, 27, 4.5, 21, 7.5], m.metal, R0);
    r.poly([1, 1, 6, 4, 1, 4], m.c, R0); r.poly([1, 8, 6, 5, 1, 5], m.c, R0);
  } },
  rock: { w: 16, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const a = rad(f * 90);
    r.poly(rot(8, 8, a, [[-6, -2], [-3, -6], [3, -5.5], [6.5, -1], [4, 5], [-2, 6], [-6, 3]]), m.c, R0);
    r.px(6, 6, m.w, 3, R0);
  } },
  bubble: { w: 16, h: 16, frames: 4, fps: 8, draw(r, m, f) {
    const p = 1 + Math.sin((f / 4) * Math.PI * 2) * 0.08;
    r.ellipse(8, 8, 6 * p, 6 / p, m.ghost, R0);
    r.ellipse(6, 5.5, 1.6, 1.2, m.w, { raw: true, line: -1, level: 4 }); r.px(10, 11, m.w, 3, R0);
  } },
  star: { w: 16, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const a = rad(f * 18);
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? 2.8 : 7; const q = (i / 10) * Math.PI * 2 - Math.PI / 2; pts.push([Math.cos(q) * rr, Math.sin(q) * rr]); }
    r.poly(rot(8, 8, a, pts), m.yellow, R0); r.ellipse(8, 8, 2, 2, m.glow2, { raw: true, line: -1 });
  } },
  feather: { w: 18, h: 10, frames: 1, fps: 1, draw(r, m) { r.poly([1, 7, 6, 2, 16, 2, 17, 4, 10, 8], m.w, R0); r.line(1, 8, 16, 3, m.c, 2, R0); } },
  coin: { w: 12, h: 12, frames: 4, fps: 12, draw(r, m, f) {
    const s = [1, 0.6, 0.15, 0.6][f];
    r.ellipse(6, 6, Math.max(0.8, 4.6 * s), 4.6, m.gold, R0);
    if (s > 0.5) r.line(6, 4, 6, 8, m.gold, 1, R0);
  } },
  skull: { w: 16, h: 16, frames: 4, fps: 10, draw(r, m, f) {
    const b = f % 2;
    r.ellipse(8, 7 + b * 0.5, 6, 5.5, m.w, R0); r.rect(5, 10 + b * 0.5, 6, 3, m.w, R0);
    r.ellipse(6, 7.5, 1.4, 1.6, m.glow, { raw: true, line: -1 }); r.ellipse(10.5, 7.5, 1.4, 1.6, m.glow, { raw: true, line: -1 });
  } },
  note: { w: 14, h: 16, frames: 4, fps: 8, draw(r, m, f) {
    const y = Math.sin((f / 4) * Math.PI * 2) * 1;
    r.ellipse(5, 12 + y, 3, 2.3, m.c, R0); r.rect(7, 2 + y, 1.6, 10, m.c, R0);
    r.poly([8, 2 + y, 12, 4 + y, 12, 6.5 + y, 8, 4.5 + y], m.c, R0);
  } },
  tree: { w: 36, h: 52, frames: 4, fps: 6, draw(r, m, f) {
    const s = Math.sin((f / 4) * Math.PI * 2) * 1.2;
    r.capsule(18, 50, 18 + s * 0.3, 26, 4.5, 3.2, m.wood, R0);
    r.capsule(14, 50, 8, 52, 2, 1, m.wood, R0); r.capsule(22, 50, 28, 52, 2, 1, m.wood, R0);
    for (const [dx, dy, rr] of [[-8, 22, 8], [8, 22, 8], [0, 14, 10], [0, 24, 9]] as const) r.ellipse(18 + dx + s, dy, rr, rr * 0.85, m.leaf, R0);
    // face in the bark: friendly guardian
    r.px(16, 36, m.ink, 1, R0); r.px(20, 36, m.ink, 1, R0); r.line(16, 40, 20, 40, m.ink, 1, R0);
    r.px(12 + s, 18, m.c, 3, R0); r.px(24 + s, 24, m.c, 3, R0);
  } },
  plant: { w: 28, h: 36, frames: 4, fps: 8, draw(r, m, f) {
    const s = Math.sin((f / 4) * Math.PI * 2);
    r.poly([14, 34, 2, 28, 6, 34], m.leaf, R0); r.poly([14, 34, 26, 27, 22, 34], m.leaf, R0);
    r.capsule(14, 34, 12 + s, 18, 1.8, 1.6, m.leaf, R0);
    const open = 2 + (f % 2) * 2;
    r.ellipse(14 + s, 12 - open * 0.3, 7, 5, m.c, { raw: true, keep: (x, y) => y < 12 });
    r.ellipse(14 + s, 13 + open * 0.4, 6.5, 4, m.c, { raw: true, keep: (x, y) => y > 12 + open * 0.4 - 0.5 });
    r.ellipse(15 + s, 12.3, 5, open * 0.5, m.dark, { raw: true, line: -1 });
    for (let i = 0; i < 3; i++) r.px(12 + i * 2.2 + s, 12, m.w, 3, R0);
  } },
  clone: { w: 48, h: 64, frames: 4, fps: 8, draw(r, m, f) {
    const b = f % 2;
    // translucent echo of a fighter
    r.ellipse(25, 30 + b, 8, 7.4, m.ghost, R0);
    r.poly([19, 38 + b, 31, 38 + b, 30, 50, 20, 50], m.ghost, R0);
    r.capsule(22, 50, 21, 60, 2, 1.8, m.ghost, R0); r.capsule(28, 50, 29, 60, 2, 1.8, m.ghost, R0);
    r.capsule(30, 40 + b, 36, 46, 1.8, 1.6, m.ghost, R0); r.capsule(20, 40 + b, 16, 47, 1.8, 1.6, m.ghost, R0);
    r.rect(17, 27 + b, 17, 2, m.c, { raw: true, line: -1 });
    r.px(26, 31 + b, m.glow2, 4, R0); r.px(30, 31 + b, m.glow2, 4, R0);
  } },
  beast: { w: 40, h: 30, frames: 4, fps: 10, draw(r, m, f) {
    const ph = (f / 4) * Math.PI * 2;
    for (const [x, p, back] of [[10, 0, true], [26, Math.PI, true], [12, Math.PI, false], [28, 0, false]] as const) r.capsule(x, 18, x + Math.sin(ph + p) * 3, 28, 2, 1.6, back ? m.dark : m.c, R0);
    r.ellipse(19, 15, 11, 6, m.c, R0);
    r.capsule(8, 13, 2, 8 + Math.sin(ph) * 2, 2, 1, m.c, R0);
    r.ellipse(31, 10, 5, 4.4, m.c, R0); r.poly([33, 9, 39, 11, 33, 13], m.c, R0);
    r.poly([28, 7, 30, 6, 28, 1], m.c, R0); r.poly([31, 6, 33, 7, 33, 2], m.c, R0);
    r.px(32, 9, m.glow2, 4, R0);
  } },
  wall: { w: 24, h: 40, frames: 1, fps: 1, draw(r, m) {
    for (let row = 0; row < 5; row++) for (let col = 0; col < 2; col++) r.rect(1 + col * 11 + (row % 2) * 5 - (row % 2 ? 5 : 0), 2 + row * 7.5, 11, 7.5, m.c, R0);
    r.rect(0, 0, 24, 3, m.c, { raw: true, bias: 0.2 });
  } },
  spike: { w: 24, h: 24, frames: 1, fps: 1, draw(r, m) {
    for (const [x, h] of [[5, 14], [12, 22], [19, 16]] as const) r.poly([x - 4, 23, x + 4, 23, x + 0.5, 23 - h], m.c, R0);
  } },
  ring: { w: 32, h: 32, frames: 4, fps: 12, draw(r, m, f) {
    for (let i = 0; i < 40; i++) {
      const q = (i / 40) * Math.PI * 2 + rad(f * 9);
      r.px(16 + Math.cos(q) * 13, 16 + Math.sin(q) * 13, i % 5 === 0 ? m.glow2 : m.glow, i % 5 === 0 ? 4 : 3, R0);
      if (i % 4 === f % 4) r.px(16 + Math.cos(q) * 11, 16 + Math.sin(q) * 11, m.glow, 3, R0);
    }
  } },
  cloud: { w: 32, h: 20, frames: 4, fps: 6, draw(r, m, f) {
    const s = Math.sin((f / 4) * Math.PI * 2);
    for (const [x, y, rr] of [[9, 12, 6], [16, 9, 7.5], [24, 12, 6], [16, 13, 6]] as const) r.ellipse(x + s * 0.5, y, rr, rr * 0.8, m.c2, R0);
    if (f % 2) r.line(12, 17, 10, 20, m.glow, 3, R0); else r.line(20, 17, 18, 20, m.glow, 3, R0);
  } },
  fist: { w: 20, h: 16, frames: 1, fps: 1, draw(r, m) {
    r.ellipse(12, 8, 6, 5.5, m.skin, R0); r.rect(2, 5.5, 6, 5, m.c, R0);
    for (let i = 0; i < 3; i++) r.line(14, 4 + i * 2.6, 17, 4 + i * 2.6, m.skin, 1, R0);
  } },
  card: { w: 12, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const s = [1, 0.6, 0.2, 0.6][f];
    r.rect(6 - 5 * s, 1, Math.max(1, 10 * s), 14, m.w, R0);
    if (s > 0.5) { r.ellipse(6, 8, 2.2 * s, 2.6, m.c, { raw: true, line: -1 }); }
  } },
  anchor: { w: 20, h: 22, frames: 1, fps: 1, draw(r, m) {
    r.rect(9, 3, 2.5, 15, m.metal, R0); r.ellipse(10, 3, 2.6, 2.6, m.metal, R0);
    r.rect(5, 6, 10, 2, m.metal, R0);
    r.capsule(3, 14, 10, 19, 1.4, 1.4, m.metal, R0); r.capsule(17, 14, 10, 19, 1.4, 1.4, m.metal, R0);
  } },
  flame: { w: 16, h: 22, frames: 4, fps: 12, draw(r, m, f) {
    const R = rng(f + 11);
    r.ellipse(8, 15, 6, 6, m.glow, R0);
    r.poly([2, 15, 8 + (R() - 0.5) * 3, 1 + R() * 3, 14, 15], m.glow, R0);
    r.poly([5, 15, 8 + (R() - 0.5) * 2, 6 + R() * 2, 11, 15], m.glow2, R0);
    r.ellipse(8, 16, 3, 3, m.glow2, R0);
  } },
  shard: { w: 16, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const a = rad(f * 15 - 20);
    r.poly(rot(8, 8, a, [[-7, 0], [-1, -3], [7, 0], [-1, 3]]), m.c2, R0);
    r.line(...(rot(8, 8, a, [[-5, 0]]) as [number, number]), ...(rot(8, 8, a, [[5, 0]]) as [number, number]), m.w, 4, R0);
  } },
  vine: { w: 16, h: 40, frames: 4, fps: 8, draw(r, m, f) {
    for (let y = 39; y > 2; y -= 1) { const x = 8 + Math.sin(y * 0.3 + f * 0.8) * 3; r.px(x, y, m.leaf, 2, R0); r.px(x + 1, y, m.leaf, 3, R0); if (y % 7 === 0) r.ellipse(x + (y % 14 ? 3 : -3), y, 2.2, 1.4, m.leaf, R0); }
  } },
  slash: { w: 32, h: 32, frames: 4, fps: 20, draw(r, m, f) {
    const span = [70, 150, 190, 200][f], fade = f === 3;
    const pts: number[] = [];
    const a0 = -100;
    for (let i = 0; i <= 12; i++) { const q = rad(a0 + (span * i) / 12); pts.push(16 + Math.sin(q) * 14, 16 - Math.cos(q) * 14); }
    for (let i = 12; i >= 0; i--) { const q = rad(a0 + (span * i) / 12); const th = (fade ? 0.5 : 1) * (1 + Math.sin((i / 12) * Math.PI) * 5); pts.push(16 + Math.sin(q) * (14 - th), 16 - Math.cos(q) * (14 - th)); }
    r.poly(pts, m.glow2, { raw: true, line: -1, level: 3 });
  } },
  book: { w: 18, h: 14, frames: 4, fps: 10, draw(r, m, f) {
    const fl = f % 2;
    r.poly([1, 4 + fl, 9, 6, 17, 4 + fl, 17, 11, 9, 13, 1, 11], m.c, R0);
    r.poly([2, 3.5 + fl, 9, 5, 16, 3.5 + fl, 16, 10, 9, 12, 2, 10], m.w, R0);
    r.line(9, 5, 9, 12, m.ink, 1, R0);
    r.px(5, 7, m.glow, 4, R0); r.px(13, 8, m.glow, 4, R0);
  } },
  crown: { w: 20, h: 14, frames: 1, fps: 1, draw(r, m) {
    r.rect(3, 8, 14, 4, m.gold, R0);
    for (const x of [4, 10, 16]) r.poly([x - 2, 9, x + 2, 9, x, 2], m.gold, R0);
    r.px(10, 10, m.c, 4, R0);
  } },
  banana: { w: 18, h: 16, frames: 4, fps: 12, draw(r, m, f) {
    const a = rad(f * 90);
    const pts: number[] = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; const q = rad(200 + t * 120); pts.push(...rot(9, 8, a, [[Math.cos(q) * 7, Math.sin(q) * 7 + 4]])); }
    for (let i = 8; i >= 0; i--) { const t = i / 8; const q = rad(200 + t * 120); const th = 1 + Math.sin(t * Math.PI) * 2.6; pts.push(...rot(9, 8, a, [[Math.cos(q) * (7 - th), Math.sin(q) * (7 - th) + 4]])); }
    r.poly(pts, m.yellow, R0);
  } },
  food: { w: 16, h: 16, frames: 1, fps: 1, draw(r, m) {
    r.ellipse(8, 11, 6.5, 3, m.w, R0);
    r.ellipse(8, 8, 5, 4, m.c, R0); r.px(6, 6, m.glow2, 4, R0);
    r.capsule(10, 5, 12, 2, 0.8, 0.6, m.leaf, R0);
  } },
  wing: { w: 24, h: 20, frames: 4, fps: 12, draw(r, m, f) {
    const fl = Math.sin((f / 4) * Math.PI * 2) * 4;
    r.poly([22, 12, 14, 3 - fl, 2, 2 - fl, 6, 8, 2, 12, 8, 16, 16, 17], m.w, R0);
    for (let i = 0; i < 3; i++) r.line(20 - i, 13, 4 + i * 2, 6 + i * 4 - fl * (1 - i / 3), m.c2, 2, R0);
  } },
};

/** emissive / tint materials per call */
function mats(r: Raster, color: string, secondary?: string): VM {
  const c = hexToRgb(color || '#ffffff');
  const c2 = hexToRgb(secondary || mixHex(color));
  const M = (v: RGB, o: { emissive?: boolean; spec?: boolean; alpha?: number; outline?: boolean; contrast?: number } = {}) => r.addMat({ ramp: ramp(v, o.contrast ?? 1), ...o });
  return {
    c: M(c, { spec: true }), c2: M(c2), w: M([246, 244, 236], { contrast: 0.6 }), ink: M([30, 20, 36]),
    glow: M(c, { emissive: true, outline: true }), glow2: M(mix(c, [255, 255, 255], 0.65), { emissive: true, outline: false }),
    dark: M(adjust(c, -0.3, -0.2)), skin: M([240, 200, 160]), wood: M([150, 100, 60]), metal: M(mix([186, 194, 210], c, 0.2), { spec: true, contrast: 1.2 }),
    gold: M([240, 190, 70], { spec: true }), leaf: M(mix([80, 170, 70], c, 0.2)), yellow: M([250, 214, 70], { spec: true }),
    ghost: M(c, { alpha: 0.7, spec: true }),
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
  for (let f = 0; f < d.frames; f++) {
    const r = new Raster(d.w, d.h, K);
    const m = mats(r, color, secondary);
    d.draw(r, m, f, d.frames);
    sx.drawImage(r.resolve({ rim: null, glowAlpha: 0.9 }), f * d.w * K, 0);
  }
  return { canvas: sheet, frameW: d.w, frameH: d.h, frames: d.frames, fps: d.fps };
}

export const VISUAL_BASES = Object.keys(DEFS) as VisualBase[];
