// Procedural FX texture atlases, painted at high resolution (world-unit frames).
//   fx-soft : soft light (glows, smoke, slashes, shafts)
//   fx-px   : small crisp particles (sparks, flakes, leaves, notes...)
//   fx-paint: painted matter (flame tongues, water, ice, foliage, lightning, ribbon trails)
//   fx-floor: ground surfaces seen in perspective (scorched, frozen, flooded, overgrown...)
//   fx-num  : damage-number glyphs, lettered in a bold rounded game face
// Everything is drawn white/grey so it can be tinted per skill / element at runtime.
import type Phaser from 'phaser';
import { addCanvasTexture } from '../art/phaser';
import { tagRes } from '../art/core/res';
import { FONT_LABEL } from '../core/fonts';

export const SOFT = 'fx-soft';
export const PX = 'fx-px';
export const NUM = 'fx-num';
export const PAINT = 'fx-paint';
export const FLOOR = 'fx-floor';

const TAU = Math.PI * 2;

/** Painters work in WORLD units: the context is pre-scaled by the atlas resolution `f`. */
type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, f: number) => void;
interface FrameDef { name: string; w: number; h: number; paint: Painter }

/**
 * Shelf packer + painter. Frames are laid out in world units and painted at
 * `f` texels per unit; the texture source reports world size (see
 * art/phaser.ts) so sprites keep their world dimensions while the GPU samples
 * the hi-res painting with linear filtering.
 */
function buildAtlas(scene: Phaser.Scene, key: string, width: number, frames: FrameDef[], f: number): void {
  if (scene.textures.exists(key)) return;
  const pad = 2;
  let x = pad, y = pad, rowH = 0;
  const placed: { f: FrameDef; x: number; y: number }[] = [];
  for (const fr of frames) {
    if (x + fr.w + pad > width) { x = pad; y += rowH + pad; rowH = 0; }
    placed.push({ f: fr, x, y });
    x += fr.w + pad; rowH = Math.max(rowH, fr.h);
  }
  const height = Math.ceil(y + rowH + pad);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * f); canvas.height = Math.ceil(height * f);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  for (const p of placed) {
    ctx.save();
    ctx.scale(f, f);
    ctx.translate(p.x, p.y);
    ctx.beginPath(); ctx.rect(0, 0, p.f.w, p.f.h); ctx.clip();
    p.f.paint(ctx, p.f.w, p.f.h, f);
    ctx.restore();
  }
  tagRes(canvas, f);
  const tex = addCanvasTexture(scene, key, canvas);
  if (!tex) return;
  for (const p of placed) tex.add(p.f.name, 0, p.x, p.y, p.f.w, p.f.h);
}

// ------------------------------------------------------------------ soft frames
const radial = (stops: [number, number][]): Painter => (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) / 2);
  for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
};

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ per-pixel painting
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const LATTICE = (() => { const r = seeded(4242), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return a; })();
/** Smooth value noise, 0..1. `wrap` makes it repeat along y (seamless flipbooks scroll by whole periods). */
function noise(x: number, y: number, wrap = 64): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const y0 = (((yi % wrap) + wrap) % wrap) * 64, y1 = ((((yi + 1) % wrap) + wrap) % wrap) * 64, x0 = xi & 63, x1 = (xi + 1) & 63;
  const a = LATTICE[y0 + x0], b = LATTICE[y0 + x1], c = LATTICE[y1 + x0], d = LATTICE[y1 + x1];
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}
const fbm = (x: number, y: number, wrap = 64): number => noise(x, y, wrap) * 0.57 + noise(x * 2 + 17, y * 2, Math.min(64, wrap * 2)) * 0.29 + noise(x * 4 + 31, y * 4, Math.min(64, wrap * 4)) * 0.14;

/** Paint a frame pixel by pixel. `fn` gets world coordinates and writes brightness (0..1) and alpha (0..1) into `o`. */
const field = (fn: (x: number, y: number, o: { l: number; a: number }) => void): Painter => (ctx, W, H, f) => {
  const w = Math.round(W * f), h = Math.round(H * f), img = ctx.createImageData(w, h), d = img.data, o = { l: 1, a: 0 };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    o.l = 1; o.a = 0;
    fn((x + 0.5) / f, (y + 0.5) / f, o);
    if (o.a <= 0) continue;
    d[i] = d[i + 1] = d[i + 2] = clamp01(o.l) * 255; d[i + 3] = clamp01(o.a) * 255;
  }
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
  tmp.getContext('2d')!.putImageData(img, 0, 0);
  ctx.drawImage(tmp, 0, 0, W, H);
};

/** Distance to the nearest cell border of a jittered grid (0 on the border): cracks, slabs, caustics. */
function cells(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const k = ((yi + j) & 63) * 64 + ((xi + i) & 63), dx = xi + i + LATTICE[k] - x, dy = yi + j + LATTICE[(k * 7 + 13) & 4095] - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}

/** A billow of smoke: overlapping puffs lit from the upper left, with a torn, curling edge. */
const smoke = (seed: number): Painter => {
  const r = seeded(seed), L: [number, number, number][] = [[32, 33, 19]];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + r() * 0.8, d = 11 + r() * 5; L.push([32 + Math.cos(a) * d, 32 + Math.sin(a) * d * 0.92, 11 + r() * 4]); }
  return field((x, y, o) => {
    const wx = x + (noise(x * 0.13 + seed, y * 0.13) - 0.5) * 8, wy = y + (noise(x * 0.13, y * 0.13 + seed) - 0.5) * 8;
    let hx = 0, hy = 0, ws = 0, sum = 0;
    for (const [cx, cy, R] of L) {
      const dx = wx - cx, dy = wy - cy, q = 1 - (dx * dx + dy * dy) / (R * R);
      if (q <= 0) continue;
      const w = q * q * q;
      sum += q * q; ws += w; hx += (dx / R) * w; hy += (dy / R) * w;
    }
    if (ws <= 0) return;
    const n = fbm(x * 0.17 + seed, y * 0.17);
    o.l = 0.8 - ((hx / ws) * 0.26 + (hy / ws) * 0.4) + (n - 0.5) * 0.16;
    o.a = sstep(0, 1.05, sum + (n - 0.5) * 0.55) * 0.82;
  });
};

/** Crescent smear used by melee slashes. `thick` = relative thickness of the blade arc. */
const crescent = (thick: number): Painter => (ctx, W, H, f) => {
  const w = Math.round(W * f), h = Math.round(H * f);
  const cx = w / 2, cy = h / 2, R = w / 2 - 2 * f;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    const d = Math.sqrt(dx * dx + dy * dy) / R;
    const ang = Math.atan2(dy, dx); // -PI..PI, sweep spans -100deg..+100deg around +x
    const span = (80 * Math.PI) / 180;
    if (Math.abs(ang) > span) continue;
    const along = 1 - Math.abs(ang) / span;              // 1 at center of sweep
    const tipT = (ang + span) / (2 * span);              // 0..1 along sweep
    const thickHere = thick * Math.pow(Math.sin(Math.PI * Math.min(1, tipT * 1.02)), 0.8);
    const inner = 1 - thickHere;
    if (d > 1 || d < inner) continue;
    const across = (d - inner) / Math.max(0.0001, thickHere); // 0 inner edge .. 1 outer edge
    const edge = Math.pow(across, 3);                    // brightest at outer edge
    const a = Math.min(1, edge * 1.25) * Math.pow(along, 0.35);
    const i = (y * w + x) * 4;
    img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255);
  }
  // putImageData ignores transforms/clips, so stage through a scratch canvas
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
  tmp.getContext('2d')!.putImageData(img, 0, 0);
  ctx.drawImage(tmp, 0, 0, W, H);
};

const SOFT_FRAMES: FrameDef[] = [
  { name: 'glow', w: 64, h: 64, paint: radial([[0, 1], [0.18, 0.75], [0.45, 0.28], [0.75, 0.07], [1, 0]]) },
  { name: 'core', w: 32, h: 32, paint: radial([[0, 1], [0.35, 0.95], [0.6, 0.35], [1, 0]]) },
  { name: 'halo', w: 128, h: 128, paint: radial([[0, 0.55], [0.3, 0.3], [0.65, 0.09], [1, 0]]) },
  { name: 'ring', w: 64, h: 64, paint: radial([[0, 0], [0.62, 0], [0.8, 0.9], [0.88, 0.5], [1, 0]]) },
  { name: 'shock', w: 128, h: 128, paint: radial([[0, 0], [0.84, 0], [0.92, 1], [0.96, 0.4], [1, 0]]) },
  { name: 'smoke0', w: 64, h: 64, paint: smoke(11) },
  { name: 'smoke1', w: 64, h: 64, paint: smoke(23) },
  { name: 'smoke2', w: 64, h: 64, paint: smoke(37) },
  { name: 'fog', w: 160, h: 64, paint: (ctx, w, h) => {
    const r = seeded(99);
    for (let i = 0; i < 14; i++) {
      const cx = w * (0.15 + r() * 0.7), cy = h * (0.35 + r() * 0.3), rad = h * (0.25 + r() * 0.25);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  } },
  { name: 'streak', w: 64, h: 8, paint: (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    const v = ctx.createLinearGradient(0, 0, 0, h);
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  } },
  { name: 'beam', w: 16, h: 64, paint: (ctx, w, h) => { // horizontal profile across width, constant along height
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  } },
  { name: 'shaft', w: 48, h: 192, paint: (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    const v = ctx.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.15, 'rgba(0,0,0,1)'); v.addColorStop(0.7, 'rgba(0,0,0,0.6)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  } },
  { name: 'flare', w: 64, h: 64, paint: (ctx, w, h, f) => {
    radial([[0, 0.9], [0.15, 0.5], [0.4, 0.08], [1, 0]])(ctx, w, h, f);
    ctx.globalCompositeOperation = 'lighter';
    for (const [sx, sy] of [[1, 0.09], [0.09, 1]]) {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(sx, sy); ctx.translate(-w / 2, -h / 2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
    }
  } },
  { name: 'arc', w: 128, h: 128, paint: crescent(0.22) },
  { name: 'arcWide', w: 128, h: 128, paint: crescent(0.6) },
  { name: 'decal', w: 128, h: 64, paint: (ctx, w, h) => {
    // ground decal: soft fill with a brighter rim, kept 2px inside the frame so edges never clip
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2 - 3);
    g.addColorStop(0, 'rgba(255,255,255,0.6)'); g.addColorStop(0.65, 'rgba(255,255,255,0.3)'); g.addColorStop(0.88, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(1, h / w); ctx.translate(-w / 2, -w / 2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w); ctx.restore();
  } },
  { name: 'vignette', w: 128, h: 72, paint: (ctx, w, h) => {
    ctx.save(); ctx.scale(1, h / w);
    const g = ctx.createRadialGradient(w / 2, w / 2, w * 0.22, w / 2, w / 2, w * 0.62);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w); ctx.restore();
  } },
  { name: 'gradV', w: 8, h: 128, paint: (ctx, w, h) => { // top opaque -> bottom clear
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  } },
  { name: 'white', w: 8, h: 8, paint: (ctx, w, h) => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); } },
  { name: 'disk', w: 64, h: 64, paint: (ctx, w, h) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2); ctx.fill(); } },
  { name: 'rune', w: 128, h: 128, paint: (ctx, w, h) => { // summoning circle
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.2;
    const cx = w / 2, cy = h / 2;
    ctx.beginPath(); ctx.arc(cx, cy, w / 2 - 3, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, cy, w / 2 - 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, w / 4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) { const a = (i * 2 * Math.PI * 2) / 6 - Math.PI / 2; const px = cx + Math.cos(a) * (w / 2 - 12), py = cy + Math.sin(a) * (w / 2 - 12); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI * 2) / 12; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * (w / 2 - 7.5), cy + Math.sin(a) * (w / 2 - 7.5), 1.6, 0, Math.PI * 2); ctx.fill(); }
  } },
];

// ------------------------------------------------------------------ small particles
// Same names and world sizes as the old pixel sprites, now drawn as smooth
// vector shapes (white / light grey facets so per-element tints still read).
const W1 = '#ffffff', W2 = '#dcdcdc', W3 = '#a9a9a9';

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, core = 1, soft = 0.35): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${core})`);
  g.addColorStop(Math.max(0.05, 1 - soft), `rgba(255,255,255,${core * 0.9})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, r: number, n = 4, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n, rad = i % 2 ? r : R;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}
function leaf(rot: number, shade = W2): Painter {
  return (ctx, w, h) => {
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(rot);
    const L = Math.max(w, h) * 0.5, Wd = Math.min(w, h) * 0.42;
    ctx.beginPath(); ctx.moveTo(-L, 0);
    ctx.quadraticCurveTo(0, -Wd * 1.5, L, 0); ctx.quadraticCurveTo(0, Wd * 1.5, -L, 0); ctx.closePath();
    // two halves folded along the midrib: one catches the light, one is in shade
    ctx.save(); ctx.clip();
    ctx.fillStyle = W1; ctx.fillRect(-L, -Wd * 2, L * 2, Wd * 2);
    ctx.fillStyle = shade; ctx.fillRect(-L, 0, L * 2, Wd * 2);
    ctx.strokeStyle = 'rgba(120,120,120,0.55)'; ctx.lineWidth = L * 0.05;
    for (let i = -2; i <= 2; i++) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(i * L * 0.3, 0); ctx.lineTo(i * L * 0.3 + L * 0.28, sd * Wd * 0.75); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = W3; ctx.lineWidth = L * 0.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-L * 1.0, 0); ctx.lineTo(L * 0.8, 0); ctx.stroke();
    ctx.restore();
  };
}
function petalShape(rot: number): Painter {
  return (ctx, w, h) => {
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(rot);
    const r = Math.min(w, h) * 0.48;
    ctx.beginPath(); ctx.moveTo(0, r);
    ctx.bezierCurveTo(-r * 1.25, r * 0.2, -r * 0.7, -r * 1.05, 0, -r * 0.55);
    ctx.bezierCurveTo(r * 0.7, -r * 1.05, r * 1.25, r * 0.2, 0, r); ctx.closePath();
    const g = ctx.createRadialGradient(0, -r * 0.3, 0, 0, 0, r * 1.1);
    g.addColorStop(0, W1); g.addColorStop(1, W2);
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  };
}

const PX_FRAMES: FrameDef[] = [
  { name: 'p1', w: 1, h: 1, paint: (c) => dot(c, 0.5, 0.5, 0.62, 1, 0.45) },
  { name: 'p2', w: 2, h: 2, paint: (c) => dot(c, 1, 1, 1, 1, 0.35) },
  { name: 'p3', w: 3, h: 3, paint: (c) => dot(c, 1.5, 1.5, 1.5, 1, 0.5) },
  { name: 'ember', w: 3, h: 3, paint: (c) => { dot(c, 1.5, 1.5, 1.5, 0.75, 0.85); dot(c, 1.5, 1.5, 0.8, 1, 0.3); } },
  { name: 'spark', w: 5, h: 1, paint: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.2)'); g.addColorStop(0.5, W1); g.addColorStop(1, 'rgba(255,255,255,0.2)');
    c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2, h * 0.45, 0, 0, TAU); c.fill();
  } },
  { name: 'rain', w: 1, h: 6, paint: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.1)'); g.addColorStop(0.75, W1); g.addColorStop(1, W2);
    c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.38, h / 2, 0, 0, TAU); c.fill();
  } },
  { name: 'drop', w: 3, h: 4, paint: (c, w, h) => {
    c.beginPath(); c.moveTo(w / 2, 0.1);
    c.bezierCurveTo(w * 0.62, h * 0.35, w, h * 0.5, w, h * 0.68);
    c.arc(w / 2, h * 0.68, w / 2, 0, Math.PI); c.bezierCurveTo(0, h * 0.5, w * 0.38, h * 0.35, w / 2, 0.1); c.closePath();
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, W1); g.addColorStop(1, W3);
    c.fillStyle = g; c.fill(); dot(c, w * 0.35, h * 0.6, 0.45, 1, 0.2);
  } },
  { name: 'snow', w: 3, h: 3, paint: (c) => { dot(c, 1.5, 1.5, 1.45, 0.9, 0.6); dot(c, 1.5, 1.5, 0.85, 1, 0.3); } },
  { name: 'snowBig', w: 5, h: 5, paint: (c, w, h) => {
    c.strokeStyle = W1; c.lineCap = 'round'; c.lineWidth = 0.55;
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + Math.PI / 2; c.beginPath(); c.moveTo(w / 2 - Math.cos(a) * 2.1, h / 2 - Math.sin(a) * 2.1); c.lineTo(w / 2 + Math.cos(a) * 2.1, h / 2 + Math.sin(a) * 2.1); c.stroke(); }
    dot(c, w / 2, h / 2, 1, 1, 0.3);
  } },
  { name: 'star4', w: 5, h: 5, paint: (c, w, h) => { dot(c, w / 2, h / 2, 1.6, 0.5, 0.9); star(c, w / 2, h / 2, 2.45, 0.6); c.fillStyle = W1; c.fill(); } },
  { name: 'star7', w: 7, h: 7, paint: (c, w, h) => {
    dot(c, w / 2, h / 2, 2.4, 0.55, 0.9);
    star(c, w / 2, h / 2, 2.2, 0.45, 4, -Math.PI / 4); c.fillStyle = W2; c.fill();
    star(c, w / 2, h / 2, 3.45, 0.62); c.fillStyle = W1; c.fill();
  } },
  { name: 'leaf0', w: 5, h: 4, paint: leaf(-0.6) },
  { name: 'leaf1', w: 5, h: 4, paint: leaf(0.55, W3) },
  { name: 'petal', w: 4, h: 4, paint: petalShape(0.3) },
  { name: 'petal1', w: 3, h: 3, paint: petalShape(-0.7) },
  { name: 'bit', w: 2, h: 2, paint: (c, w, h) => {
    c.beginPath(); c.roundRect(0.1, 0.1, w - 0.2, h - 0.2, 0.55);
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, W1); g.addColorStop(1, W3); c.fillStyle = g; c.fill();
  } },
  { name: 'confetti', w: 3, h: 2, paint: (c, w, h) => {
    c.beginPath(); c.roundRect(0.1, 0.15, w - 0.2, h - 0.3, 0.35);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0.45, W1); g.addColorStop(0.55, W2); c.fillStyle = g; c.fill();
  } },
  { name: 'plus', w: 3, h: 3, paint: (c, w, h) => {
    c.fillStyle = W1; c.beginPath(); c.roundRect(w / 2 - 0.55, 0.1, 1.1, h - 0.2, 0.5); c.roundRect(0.1, h / 2 - 0.55, w - 0.2, 1.1, 0.5); c.fill();
  } },
  { name: 'plusBig', w: 6, h: 6, paint: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, W1); g.addColorStop(1, W2);
    c.fillStyle = g; c.beginPath(); c.roundRect(w / 2 - 1.1, 0.2, 2.2, h - 0.4, 0.9); c.roundRect(0.2, h / 2 - 1.1, w - 0.4, 2.2, 0.9); c.fill();
  } },
  { name: 'note', w: 4, h: 6, paint: (c, w, h) => {
    c.fillStyle = W1;
    c.beginPath(); c.ellipse(1.35, h - 1.05, 1.25, 0.9, -0.35, 0, TAU); c.fill();
    c.fillRect(2.15, 0.4, 0.55, h - 1.4);
    c.beginPath(); c.moveTo(2.4, 0.3); c.quadraticCurveTo(4.1, 1.1, 3.5, 2.9); c.quadraticCurveTo(3.3, 1.7, 2.4, 1.6); c.closePath(); c.fill();
  } },
  { name: 'ash', w: 2, h: 3, paint: (c) => {
    c.beginPath(); c.moveTo(0.3, 0.5); c.lineTo(1.7, 0.2); c.lineTo(1.8, 1.6); c.lineTo(1.1, 2.8); c.lineTo(0.2, 1.8); c.closePath();
    const g = c.createLinearGradient(0, 0, 2, 3); g.addColorStop(0, W1); g.addColorStop(1, W3); c.fillStyle = g; c.fill();
  } },
  { name: 'shardPx', w: 3, h: 6, paint: (c, w, h) => {
    c.beginPath(); c.moveTo(w / 2, 0.1); c.lineTo(w - 0.15, h * 0.42); c.lineTo(w / 2, h - 0.1); c.lineTo(0.15, h * 0.42); c.closePath();
    c.fillStyle = W2; c.fill();
    c.beginPath(); c.moveTo(w / 2, 0.1); c.lineTo(w - 0.15, h * 0.42); c.lineTo(w / 2, h - 0.1); c.closePath(); c.fillStyle = W1; c.fill();
  } },
  { name: 'dust', w: 4, h: 4, paint: (c, w, h) => dot(c, w / 2, h / 2, 1.95, 0.85, 0.75) },
  { name: 'chip', w: 3, h: 2, paint: (c) => {
    c.beginPath(); c.moveTo(0.15, 0.4); c.lineTo(2.2, 0.15); c.lineTo(2.85, 1.0); c.lineTo(1.4, 1.85); c.lineTo(0.3, 1.5); c.closePath();
    const g = c.createLinearGradient(0, 0, 0, 2); g.addColorStop(0.3, W1); g.addColorStop(1, W3); c.fillStyle = g; c.fill();
  } },
];

// ------------------------------------------------------------------ painted matter
/** A tongue of fire: `k` of `n` frames of a seamless flicker, base at the bottom edge. */
const flame = (k: number, n: number): Painter => field((x, y, o) => {
  const u = (x - 16) / 16, v = 1 - y / 48;                                   // v: 0 base .. 1 tip
  const flow = (k / n) * 4;                                                   // noise scrolls one whole period per loop
  const lick = (noise(x * 0.11 + 5, y * 0.09 + flow, 4) - 0.5) * v * 1.25 + (noise(x * 0.24 + 40, y * 0.2 + flow * 2, 8) - 0.5) * v * 0.5;
  const body = 0.62 * Math.pow(1 - v, 0.62) * sstep(-0.04, 0.14, v) + 0.03;
  const e = 1 - Math.abs(u + lick) / body - sstep(0.62, 1, v) * 0.9 - (noise(x * 0.2, y * 0.13 + flow, 4) - 0.45) * v * 1.3;
  if (e <= 0) return;
  const heat = clamp01(e * 1.15 + (1 - v) * 0.25);
  o.l = 0.62 + 0.38 * sstep(0.12, 0.55, heat);
  o.a = sstep(0, 0.28, e) * (0.55 + 0.45 * heat) * sstep(0, 0.07, v);
});

/** A curl of ghostly vapour that thins toward the top. */
const wispy = (seed: number): Painter => field((x, y, o) => {
  const v = 1 - y / 44, u = (x - 14) / 14;
  const c = Math.sin(v * 5.2 + seed) * 0.42 * v, w = 0.1 + 0.42 * Math.sin(Math.PI * Math.pow(v, 0.7)) * (1 - v * 0.6);
  const e = 1 - Math.abs(u - c) / w - (fbm(x * 0.16 + seed * 9, y * 0.1) - 0.5) * 1.1;
  if (e <= 0) return;
  o.l = 0.74 + 0.26 * clamp01(e); o.a = sstep(0, 0.75, e) * sstep(0, 0.12, v) * sstep(1, 0.55, v) * 0.9;
});

/** An ice crystal cut into flat facets, standing on the bottom edge. */
const crystal = (lean: number, w0: number): Painter => (c, w, h) => {
  const cx = w / 2, tx = cx + lean, b = h - 0.3, hw = w0 / 2, sh = h * 0.26;
  const poly = (p: number[], l: number, a: number) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = `rgba(${l},${l},${l},${a})`; c.fill(); };
  const xl = cx - hw, xr = cx + hw, ml = cx - hw * 0.25 + lean * 0.4;
  poly([tx, 0.4, tx - hw * 0.8, sh, xl, b, ml, b, ml + lean * 0.3, sh * 1.35], 255, 0.95);
  poly([tx, 0.4, ml + lean * 0.3, sh * 1.35, ml, b, xr, b, tx + hw * 0.85, sh * 1.15], 190, 0.9);
  poly([tx, 0.4, ml + lean * 0.3, sh * 1.35, tx + hw * 0.85, sh * 1.15], 232, 0.95);
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 0.45; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(tx, 0.4); c.lineTo(ml + lean * 0.3, sh * 1.35); c.lineTo(ml, b); c.stroke();
  // trapped light
  const g = c.createLinearGradient(0, h, 0, h * 0.35); g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, w, h);
};

const rubble = (seed: number): Painter => (c, w, h) => {
  const r = seeded(seed), P: [number, number][] = [];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + r() * 0.4, k = 0.36 + r() * 0.12; P.push([w / 2 + Math.cos(a) * w * k, h / 2 + Math.sin(a) * h * k]); }
  const m: [number, number] = [w * 0.46, h * 0.42];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], a = Math.atan2((p[1] + q[1]) / 2 - m[1], (p[0] + q[0]) / 2 - m[0]);
    const l = Math.round(196 - Math.sin(a) * 58 - Math.cos(a) * 26 + r() * 12);
    c.beginPath(); c.moveTo(m[0], m[1]); c.lineTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.closePath();
    c.fillStyle = c.strokeStyle = `rgb(${l},${l},${l})`; c.lineWidth = 0.25; c.fill(); c.stroke();
  });
};

/** A drop of water: bright rim, clear body, hard highlight. */
const bigDrop: Painter = (c, w, h) => {
  const m = w / 2, r = w * 0.44, y = h - r - 0.3;
  c.beginPath(); c.moveTo(m, 0.3); c.bezierCurveTo(m + r * 0.35, h * 0.32, m + r, h * 0.42, m + r, y); c.arc(m, y, r, 0, Math.PI); c.bezierCurveTo(m - r, h * 0.42, m - r * 0.35, h * 0.32, m, 0.3); c.closePath();
  const g = c.createRadialGradient(m - r * 0.2, y - r * 0.2, 0, m, y, r * 1.5); g.addColorStop(0, 'rgba(190,190,190,0.6)'); g.addColorStop(0.62, 'rgba(225,225,225,0.85)'); g.addColorStop(1, '#fff');
  c.fillStyle = g; c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(m - r * 0.4, y - r * 0.15, r * 0.2, r * 0.42, 0.35, 0, TAU); c.fill();
};

const foam = (seed: number): Painter => (c, w, h) => {
  const r = seeded(seed);
  for (let i = 0; i < 11; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * w * 0.33, R = w * (0.07 + r() * 0.1), x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * 0.75;
    c.fillStyle = 'rgba(235,235,235,0.5)'; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 0.35; c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x - R * 0.35, y - R * 0.35, R * 0.28, 0, TAU); c.fill();
  }
};

/** A rolling breaker seen from the side: long back, curling lip, foam on the crest (travels to the right). */
const breaker: Painter = (c, w, h) => {
  const body = () => {
    c.beginPath(); c.moveTo(1, h); c.bezierCurveTo(16, h - 1, 22, 5, 41, 4.5);
    c.bezierCurveTo(52, 4.5, 58, 11, 57, 18.5); c.bezierCurveTo(54, 13.5, 49, 11.5, 45, 14);
    c.bezierCurveTo(39, 18, 41, 27, 54, h); c.closePath();
  };
  const g = c.createLinearGradient(0, 3, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.98)'); g.addColorStop(0.3, 'rgba(205,205,205,0.85)'); g.addColorStop(1, 'rgba(150,150,150,0.5)');
  c.fillStyle = g; body(); c.fill();
  c.save(); body(); c.clip(); c.lineCap = 'round';
  for (let i = 0; i < 6; i++) { // water drawn up the face
    c.strokeStyle = `rgba(255,255,255,${0.5 - i * 0.05})`; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(10 + i * 7, h); c.bezierCurveTo(20 + i * 5, h - 6, 27 + i * 2.6, 12 + i * 1.6, 44 + i, 7 + i * 1.5); c.stroke();
  }
  c.restore();
  const r = seeded(77);
  for (let i = 0; i < 30; i++) {
    const t = i / 29, x = 27 + t * 30.5, y = t < 0.6 ? 9.5 - Math.sin((t / 0.6) * Math.PI * 0.5) * 5 : 4.5 + Math.pow((t - 0.6) / 0.4, 1.7) * 14, R = 0.8 + r() * 1.5;
    dot(c, x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, R, 0.95, 0.4);
  }
  for (let i = 0; i < 9; i++) dot(c, 52 + r() * 11, 8 + r() * 14, 0.4 + r() * 0.6, 0.9, 0.4);
};

/** Jagged current between the two ends of the frame. */
const filament = (seed: number): Painter => (c, w, h) => {
  const r = seeded(seed), pts: [number, number][] = [];
  const mid = (x0: number, y0: number, x1: number, y1: number, d: number, lv: number): void => {
    if (!lv) { pts.push([x1, y1]); return; }
    const mx = (x0 + x1) / 2 + (r() - 0.5) * d * 0.5, my = (y0 + y1) / 2 + (r() - 0.5) * d;
    mid(x0, y0, mx, my, d * 0.55, lv - 1); mid(mx, my, x1, y1, d * 0.55, lv - 1);
  };
  pts.push([1, h / 2]); mid(1, h / 2, w - 1, h / 2, h * 0.95, 4);
  const line = (p: [number, number][], lw: number, a: number) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = lw; c.strokeStyle = `rgba(255,255,255,${a})`; c.stroke(); };
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [lw, a] of [[4, 0.1], [2.2, 0.25], [0.9, 1]] as const) line(pts, lw, a);
  for (let k = 0; k < 3; k++) {
    const [x, y] = pts[3 + Math.floor(r() * (pts.length - 6))], s = r() < 0.5 ? -1 : 1;
    const br: [number, number][] = [[x, y], [x + 3 + r() * 3, y + s * (1.5 + r() * 2)], [x + 6 + r() * 5, y + s * (2 + r() * 4)]];
    line(br, 1.6, 0.2); line(br, 0.5, 0.9);
  }
};

/** A gust: a few fine hairlines sweeping together along a shallow curve. */
const gust = (seed: number): Painter => (c, w, h) => {
  const r = seeded(seed);
  for (let i = 0; i < 6; i++) {
    const y = h * (0.42 + i * 0.09), x0 = w * r() * 0.25, x1 = w * (0.74 + r() * 0.25), up = h * (0.45 + r() * 0.35), W = 0.5 + r() * 1.3, m = (x0 + x1) / 2;
    const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.65, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0.2)');
    c.fillStyle = g; c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo(m, y - up - W, x1, y + h * 0.1); c.quadraticCurveTo(m, y - up + W, x0, y); c.fill();
  }
};

const grass = (seed: number, n: number): Painter => (c, w, h) => {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const x = w * (0.3 + (0.4 * i) / Math.max(1, n - 1)), L = h * (0.55 + r() * 0.4), tip = x + (i / Math.max(1, n - 1) - 0.5) * w * 0.8 + (r() - 0.5) * 2, bw = 0.7 + r() * 0.6;
    const g = c.createLinearGradient(0, h, 0, h - L); g.addColorStop(0, '#7a7a7a'); g.addColorStop(1, i % 2 ? '#ffffff' : '#d2d2d2');
    c.fillStyle = g; c.beginPath(); c.moveTo(x - bw, h); c.quadraticCurveTo(x - bw, h - L * 0.55, tip, h - L); c.quadraticCurveTo(x + bw * 1.2, h - L * 0.5, x + bw, h); c.closePath(); c.fill();
  }
};

const flower: Painter = (c, w) => {
  const m = w / 2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2, x = m + Math.cos(a) * w * 0.24, y = m + Math.sin(a) * w * 0.24;
    const g = c.createRadialGradient(m, m, 0, x, y, w * 0.26); g.addColorStop(0, '#b4b4b4'); g.addColorStop(1, '#ffffff');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, w * 0.23, w * 0.17, a, 0, TAU); c.fill();
  }
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(m, m, w * 0.12, 0, TAU); c.fill();
};

/** Ribbon trails: tail on the left, head on the right. Width is applied by the ribbon, so these fill their frame. */
const ribbon = (fn: (u: number, v: number, x: number, y: number, o: { l: number; a: number }) => void): Painter =>
  field((x, y, o) => fn(x / 96, (y / 16) * 2 - 1, x, y, o)); // u 0..1 along, v -1..1 across

const RIBBONS: Record<string, Painter> = {
  soft: ribbon((u, v, _x, _y, o) => { const e = 1 - v * v; o.l = 0.75 + 0.25 * e; o.a = (Math.pow(e, 2.2) * 0.6 + Math.pow(e, 14) * 0.5) * sstep(0, 0.5, u); }),
  fire: ribbon((u, v, x, y, o) => {
    const n = fbm(x * 0.09, y * 0.26 + 3), e = 1 - Math.abs(v) / (0.35 + 0.65 * n) - (1 - u) * (0.2 + n * 0.75);
    if (e <= 0) return;
    o.l = 0.66 + 0.34 * sstep(0.25, 0.7, e); o.a = sstep(0, 0.35, e);
  }),
  water: ribbon((u, v, x, y, o) => {
    const n = noise(x * 0.14, y * 0.4), a = Math.abs(v), edge = sstep(0.2, 0.08, Math.abs(a - 0.74 + n * 0.16));
    const e = sstep(0.95, 0.7, a + n * 0.12);
    o.l = 0.66 + 0.34 * edge + 0.2 * sstep(0.6, 0.75, noise(x * 0.1 + 9, y * 0.8)); o.a = e * (0.42 + 0.58 * edge) * sstep(0, 0.35, u);
  }),
  frost: ribbon((u, v, x, y, o) => {
    const c = cells(x * 0.22, y * 0.34 + 4), e = 1 - Math.abs(v) - (1 - u) * 0.45 + (noise(x * 0.2, y * 0.3) - 0.5) * 0.7;
    if (e <= 0) return;
    const facet = sstep(0.16, 0.03, c);
    o.l = 0.78 + 0.22 * facet; o.a = sstep(0, 0.6, e) * (0.4 + 0.6 * facet) * sstep(0, 0.25, u);
  }),
  dark: ribbon((u, v, x, y, o) => {
    const n = fbm(x * 0.07 + 20, y * 0.22), e = 1 - Math.abs(v + (n - 0.5) * 0.7) / 0.72 - (1 - u) * n * 0.8;
    if (e <= 0) return;
    o.l = 0.55 + 0.45 * sstep(0.5, 0.1, e); o.a = sstep(0, 0.4, e) * 0.95;
  }),
  wind: ribbon((u, v, _x, _y, o) => {
    let a = 0;
    for (const [c, w, g] of [[0, 0.09, 1], [-0.5, 0.05, 0.75], [0.46, 0.06, 0.8], [0.8, 0.035, 0.5], [-0.82, 0.03, 0.45]]) a += Math.exp(-(((v - c * (0.6 + u * 0.4)) / w) ** 2)) * g;
    o.l = 1; o.a = (a + Math.pow(1 - v * v, 2) * 0.14) * sstep(0, 0.5, u);
  }),
  spark: ribbon((u, v, _x, _y, o) => { const a = Math.abs(v); o.l = 1; o.a = (Math.exp(-((a / 0.13) ** 2)) + Math.exp(-((a / 0.5) ** 2)) * 0.32) * sstep(0, 0.25, u); }),
};

const FLAMES = 6;
const PAINT_FRAMES: FrameDef[] = [
  ...Array.from({ length: FLAMES }, (_, i): FrameDef => ({ name: `flame${i}`, w: 32, h: 48, paint: flame(i, FLAMES) })),
  ...[1, 2.6, 4.4].map((sd, i): FrameDef => ({ name: `vapor${i}`, w: 28, h: 44, paint: wispy(sd) })),
  { name: 'breaker', w: 64, h: 32, paint: breaker },
  { name: 'crystal0', w: 12, h: 28, paint: crystal(0.6, 7) },
  { name: 'crystal1', w: 12, h: 20, paint: crystal(-2, 6) },
  { name: 'crystal2', w: 14, h: 22, paint: crystal(3, 6.5) },
  { name: 'rubble0', w: 10, h: 9, paint: rubble(3) },
  { name: 'rubble1', w: 8, h: 7, paint: rubble(8) },
  { name: 'dropBig', w: 6, h: 9, paint: bigDrop },
  { name: 'foam0', w: 12, h: 10, paint: foam(4) },
  { name: 'foam1', w: 12, h: 10, paint: foam(19) },
  { name: 'leafBig0', w: 11, h: 7, paint: leaf(0) },
  { name: 'leafBig1', w: 9, h: 7, paint: leaf(-0.35, W3) },
  { name: 'flower', w: 9, h: 9, paint: flower },
  { name: 'grass0', w: 16, h: 16, paint: grass(2, 6) },
  { name: 'grass1', w: 12, h: 12, paint: grass(12, 4) },
  ...[5, 21, 48].map((sd, i): FrameDef => ({ name: `arc${i}`, w: 64, h: 18, paint: filament(sd) })),
  { name: 'gust0', w: 72, h: 20, paint: gust(6) },
  { name: 'gust1', w: 72, h: 20, paint: gust(15) },
  ...Object.entries(RIBBONS).map(([k, paint]): FrameDef => ({ name: `rib_${k}`, w: 96, h: 16, paint })),
];

// ------------------------------------------------------------------ ground surfaces
/** An irregular disc seen in perspective. `fn` gets polar coordinates (d: 0 centre .. 1 rim) and world-ish x/y. */
const surface = (rough: number, fn: (d: number, a: number, x: number, y: number, o: { l: number; a: number }) => void): Painter => field((px, py, o) => {
  const x = (px - 96) / 92, y = (py - 32) / 29, a = Math.atan2(y, x);
  const d = Math.hypot(x, y) + (noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9) - 0.5) * rough;
  if (d >= 1) return;
  fn(d, a, x, y, o);
  o.a *= sstep(1, 0.95, d);
});
const rim = (d: number, w: number): number => Math.exp(-(((d - 0.93) / w) ** 2));

const FLOOR_FRAMES: FrameDef[] = ([
  // embers glowing in the cracks of charred ground
  ['fire', surface(0.18, (d, _a, x, y, o) => { const e = cells(x * 5.5 + 9 + noise(x * 9, y * 7) * 0.6, y * 3.6 + 4), c = sstep(0.22, 0, e); o.a = 0.26 * (1 - d * 0.4) + c * c * 0.75 * (1.1 - d * 0.5) + rim(d, 0.06) * 0.8; o.l = 0.6 + c * 0.4 + rim(d, 0.06) * 0.3; })],
  // frost ferns reaching out from the middle, hard icy rim
  ['frost', surface(0.2, (d, a, x, y, o) => { const f = Math.pow(Math.abs(Math.sin(a * 6 + Math.sin(d * 14) * 0.35)), 14) + Math.pow(Math.abs(Math.sin(a * 13 + d * 16)), 10) * 0.45 * d; o.a = 0.36 + f * 0.6 * sstep(0, 0.2, d) + rim(d, 0.045) * 0.7 + sstep(0.12, 0.02, cells(x * 11, y * 7)) * 0.16; o.l = 0.82 + f * 0.2; })],
  // caustic light on shallow water
  ['water', surface(0.07, (d, _a, x, y, o) => { const w = noise(x * 5, y * 4) * 0.9, c = sstep(0.3, 0, cells(x * 6 + w, y * 3.6 + 12 + w)); o.a = 0.42 + c * c * 0.34 + rim(d, 0.035) * 0.7; o.l = 0.66 + c * c * 0.26 + rim(d, 0.05) * 0.4; })],
  // moss and clover
  ['grow', surface(0.22, (d, _a, x, y, o) => { const n = fbm(x * 8, y * 5), t = cells(x * 13, y * 8 + 5); o.a = sstep(1.02, 0.5, d + (n - 0.5) * 0.8) * (0.5 + sstep(0, 0.4, t) * 0.4); o.l = 0.5 + sstep(0, 0.45, t) * 0.4 + (n - 0.5) * 0.5; })],
  // broken, dusty slabs
  ['earth', surface(0.24, (d, _a, x, y, o) => { const e = cells(x * 4.4 + 2 + noise(x * 8, y * 6) * 0.35, y * 2.9 + 1), c = sstep(0.1, 0.02, e), lip = sstep(0.24, 0.1, e) * (1 - c); o.a = 0.5 * (1 - d * 0.35) + c * 0.45 * (1.1 - d * 0.6); o.l = 0.62 + lip * 0.38 - c * 0.5; })],
  // a slow whirlpool
  ['void', surface(0.12, (d, a, x, y, o) => { const s = 0.5 + 0.5 * Math.sin(a * 3 + Math.log(d + 0.06) * 6 + fbm(x * 4, y * 4) * 2); o.a = 0.5 + s * 0.4 * d + rim(d, 0.04) * 0.6; o.l = 0.22 + s * s * 0.6 * sstep(0.05, 0.5, d) + rim(d, 0.045) * 0.7; })],
  // streaks combed round by the wind
  ['wind', surface(0.05, (d, a, _x, _y, o) => { const s = noise(d * 20 + Math.sin(a + d * 4) * 1.4, 12 + Math.cos(a * 2 + d * 5) * 1.6) * sstep(0.1, 0.5, d); o.a = Math.pow(s, 2.2) * 0.9 + rim(d, 0.03) * 0.5 * (0.5 + 0.5 * Math.sin(a * 2 + 1)); o.l = 1; })],
  // sun disc: rays and two fine rings
  ['light', surface(0, (d, a, _x, _y, o) => { const r = Math.pow(Math.abs(Math.cos(a * 8)), 8) * sstep(0.35, 0.8, d) * 0.45; o.a = 0.5 * (1 - d) + 0.14 + r + rim(d, 0.022) + Math.exp(-(((d - 0.78) / 0.014) ** 2)) * 0.6; o.l = 1; })],
] as [string, Painter][]).map(([name, paint]) => ({ name, w: 192, h: 64, paint }));

// ------------------------------------------------------------------ number glyphs
// Three sizes: s = small labels, n = normal numbers, c = crits / banners.
// Every glyph is painted as TWO aligned frames so the runtime can colour them
// independently (a single multiplicative tint would muddy everything):
//   `${set}:${ch}`    fill : bold rounded face, near-white with a glossy top band
//                            (corner tints turn it into a rich vertical gradient)
//   `${set}:${ch}:e`  edge : thick rounded outline + soft drop shadow + faint outer glow
//                            (tinted with a deep shade of the number's colour)
type GlyphSet = 's' | 'n' | 'c';
const GLYPH_SIZE: Record<GlyphSet, { size: number; outline: number; shadow: number }> = {
  s: { size: 10, outline: 1.6, shadow: 0.9 },
  n: { size: 18, outline: 2.5, shadow: 1.5 },
  c: { size: 29, outline: 3.4, shadow: 2.1 },
};
/** Characters the number atlas can draw. */
export const NUMBER_CHARS = '0123456789+-!%,. ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const ADV = new Map<string, number>();
let measureCtx: CanvasRenderingContext2D | null = null;
function glyphFont(set: GlyphSet): string { return `700 ${GLYPH_SIZE[set].size}px ${FONT_LABEL}`; }
function measure(set: GlyphSet, ch: string): { w: number; asc: number } {
  measureCtx ??= document.createElement('canvas').getContext('2d')!;
  measureCtx.font = glyphFont(set);
  const m = measureCtx.measureText(ch === ' ' ? 'n' : ch);
  const cap = measureCtx.measureText('H').actualBoundingBoxAscent || GLYPH_SIZE[set].size * 0.7;
  return { w: ch === ' ' ? m.width * 0.55 : m.width, asc: cap };
}

function glyphFrames(set: GlyphSet, ch: string): FrameDef[] {
  const { size, outline, shadow } = GLYPH_SIZE[set];
  const { w: tw, asc } = measure(set, ch);
  const glow = outline * 0.9;
  const pad = outline + glow + 0.4;
  const desc = size * 0.08;
  const w = Math.ceil(tw + pad * 2), h = Math.ceil(asc + desc + pad * 2 + shadow);
  // numbers sit snug (outlines overlap a touch, like hand-kerned MMO digits)
  ADV.set(`${set}:${ch}`, tw + outline * 0.45);
  const bx = pad, by = pad + asc;
  const prep = (ctx: CanvasRenderingContext2D) => {
    ctx.font = glyphFont(set);
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.miterLimit = 2;
  };
  const fill: FrameDef = {
    name: `${set}:${ch}`, w, h,
    paint: (ctx) => {
      if (ch === ' ') return;
      prep(ctx);
      const g = ctx.createLinearGradient(0, by - asc, 0, by);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#fafafa'); g.addColorStop(1, '#e2e2e2');
      ctx.fillStyle = g;
      ctx.fillText(ch, bx, by);
      // glossy top band (stays bright under any tint)
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const gl = ctx.createLinearGradient(0, by - asc, 0, by - asc * 0.45);
      gl.addColorStop(0, 'rgba(255,255,255,0.9)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 0, w, by - asc * 0.45);
      ctx.restore();
    },
  };
  const edge: FrameDef = {
    name: `${set}:${ch}:e`, w, h,
    paint: (ctx, _w, _h, f) => {
      if (ch === ' ') return;
      prep(ctx);
      // faint outer glow, soft drop shadow, then the solid rounded outline
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,0.35)'; ctx.shadowBlur = glow * f; // shadowBlur ignores the transform: convert to texels
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = outline * 2;
      ctx.strokeText(ch, bx, by);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = outline * 2;
      ctx.strokeText(ch, bx, by + shadow); ctx.fillText(ch, bx, by + shadow);
      ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff';
      ctx.strokeText(ch, bx, by); ctx.fillText(ch, bx, by);
    },
  };
  return [edge, fill];
}

// ------------------------------------------------------------------ sigils (casting circles, element glyphs, impact decals)
export const SIGIL = 'fx-sigil';

type Ctx = CanvasRenderingContext2D;
const strokeGlow = (c: Ctx, width: number, draw: () => void): void => {
  // soft bloom pass + crisp pass: reads as glowing ink once tinted & added
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = width * 3.2; draw(); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,1)'; c.lineWidth = width; draw(); c.stroke();
  c.restore();
};
const fillGlow = (c: Ctx, draw: () => void): void => {
  c.save(); c.shadowColor = 'rgba(255,255,255,0.8)'; c.shadowBlur = 3; c.fillStyle = '#fff'; draw(); c.fill(); c.restore();
};
const circ = (c: Ctx, x: number, y: number, r: number) => () => { c.beginPath(); c.arc(x, y, r, 0, TAU); };

/** Tiny angular "runes" between the rings of a casting circle. */
function runeMark(c: Ctx, x: number, y: number, a: number, s: number, k: number): void {
  c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
  c.beginPath();
  switch (k % 6) {
    case 0: c.moveTo(-s, s); c.lineTo(0, -s); c.lineTo(s, s); c.moveTo(-s * 0.5, 0); c.lineTo(s * 0.5, 0); break;
    case 1: c.moveTo(0, -s); c.lineTo(0, s); c.moveTo(-s, -s * 0.3); c.lineTo(s, s * 0.3); break;
    case 2: c.arc(0, 0, s * 0.8, 0.3, Math.PI * 1.7); c.moveTo(0, -s); c.lineTo(0, s); break;
    case 3: c.moveTo(-s, -s); c.lineTo(s, -s); c.lineTo(-s, s); c.lineTo(s, s); break;
    case 4: c.moveTo(-s, 0); c.lineTo(0, -s); c.lineTo(s, 0); c.lineTo(0, s); c.closePath(); break;
    default: c.moveTo(-s, -s); c.lineTo(-s, s); c.lineTo(s, s); c.moveTo(s, -s); c.lineTo(0, 0); break;
  }
  c.lineWidth = 0.9; c.strokeStyle = '#fff'; c.lineCap = 'round'; c.stroke();
  c.restore();
}

function polyPath(c: Ctx, cx: number, cy: number, r: number, n: number, step: number, rot = -Math.PI / 2): void {
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = rot + (i * step * TAU) / n;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i) c.lineTo(x, y); else c.moveTo(x, y);
  }
}

const GLYPHS: Record<string, (c: Ctx, w: number) => void> = {
  fire: (c, w) => { const m = w / 2; strokeGlow(c, 2, () => { c.beginPath(); c.moveTo(m, 8); c.bezierCurveTo(m + 16, 24, m + 14, 40, m, 54); c.bezierCurveTo(m - 14, 40, m - 16, 24, m, 8); }); strokeGlow(c, 1.4, () => { c.beginPath(); c.moveTo(m, 26); c.bezierCurveTo(m + 7, 34, m + 6, 42, m, 48); c.bezierCurveTo(m - 6, 42, m - 7, 34, m, 26); }); strokeGlow(c, 1.2, () => polyPath(c, m, m + 4, 27, 3, 1, Math.PI / 2)); },
  water: (c, w) => { const m = w / 2; strokeGlow(c, 1.4, circ(c, m, m, 26)); for (let i = -1; i <= 1; i++) strokeGlow(c, 2, () => { c.beginPath(); const y = m + i * 10; c.moveTo(m - 18, y); c.bezierCurveTo(m - 9, y - 7, m - 3, y + 7, m + 4, y); c.bezierCurveTo(m + 10, y - 6, m + 14, y + 4, m + 18, y); }); },
  ice: (c, w) => { const m = w / 2; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; strokeGlow(c, 1.8, () => { c.beginPath(); c.moveTo(m, m); c.lineTo(m + Math.cos(a) * 26, m + Math.sin(a) * 26); const bx = m + Math.cos(a) * 15, by = m + Math.sin(a) * 15; c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + 0.7) * 8, by + Math.sin(a + 0.7) * 8); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - 0.7) * 8, by + Math.sin(a - 0.7) * 8); }); } strokeGlow(c, 1.2, () => polyPath(c, m, m, 8, 6, 1)); },
  lightning: (c, w) => { const m = w / 2; strokeGlow(c, 1.3, () => polyPath(c, m, m, 28, 4, 1)); fillGlow(c, () => { c.beginPath(); c.moveTo(m + 6, 8); c.lineTo(m - 10, m + 3); c.lineTo(m - 1, m + 3); c.lineTo(m - 6, w - 8); c.lineTo(m + 11, m - 4); c.lineTo(m + 2, m - 4); c.closePath(); }); },
  nature: (c, w) => { const m = w / 2; strokeGlow(c, 1.8, () => { c.beginPath(); c.moveTo(m, w - 8); c.lineTo(m, 16); }); for (const sgn of [-1, 1]) for (const y of [24, 38]) strokeGlow(c, 1.6, () => { c.beginPath(); c.moveTo(m, y + 8); c.quadraticCurveTo(m + sgn * 18, y + 4, m + sgn * 16, y - 8); c.quadraticCurveTo(m + sgn * 4, y - 4, m, y + 8); }); strokeGlow(c, 1.2, circ(c, m, m, 28)); },
  dark: (c, w) => { const m = w / 2; strokeGlow(c, 1.8, () => { c.beginPath(); c.moveTo(m - 24, m); c.quadraticCurveTo(m, m - 20, m + 24, m); c.quadraticCurveTo(m, m + 20, m - 24, m); }); fillGlow(c, circ(c, m, m, 6)); strokeGlow(c, 1.2, () => { c.beginPath(); c.arc(m, m, 28, -2.6, -0.54); }); strokeGlow(c, 1.2, () => { c.beginPath(); c.arc(m, m, 28, 0.54, 2.6); }); },
  void: (c, w) => { const m = w / 2; strokeGlow(c, 1.8, () => { c.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * Math.PI * 4.2, r = 3 + t * 24; const x = m + Math.cos(a) * r, y = m + Math.sin(a) * r; if (i) c.lineTo(x, y); else c.moveTo(x, y); } }); fillGlow(c, circ(c, m, m, 3)); },
  light: (c, w) => { const m = w / 2; strokeGlow(c, 1.6, circ(c, m, m, 10)); for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, r0 = 14, r1 = i % 2 ? 22 : 29; strokeGlow(c, i % 2 ? 1.2 : 1.9, () => { c.beginPath(); c.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); c.lineTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1); }); } },
  earth: (c, w) => { const m = w / 2; strokeGlow(c, 1.6, () => { c.beginPath(); c.rect(m - 22, m - 22, 44, 44); }); strokeGlow(c, 2, () => { c.beginPath(); c.moveTo(m - 16, m + 12); c.lineTo(m - 4, m - 10); c.lineTo(m + 3, m + 1); c.lineTo(m + 8, m - 5); c.lineTo(m + 17, m + 12); c.closePath(); }); },
  wind: (c, w) => { const m = w / 2; for (let i = 0; i < 3; i++) strokeGlow(c, 1.8, () => { c.beginPath(); const y = m - 12 + i * 12, x0 = m - 22 + i * 4; c.moveTo(x0, y); c.lineTo(m + 10 - i * 4, y); c.arc(m + 10 - i * 4, y - 5, 5, Math.PI / 2, -Math.PI * 0.9, true); }); },
  metal: (c, w) => { const m = w / 2; strokeGlow(c, 1.8, () => polyPath(c, m, m, 24, 8, 1, -Math.PI / 8)); strokeGlow(c, 1.6, circ(c, m, m, 11)); for (const a of [Math.PI / 4, -Math.PI / 4]) strokeGlow(c, 2, () => { c.beginPath(); c.moveTo(m - Math.cos(a) * 20, m - Math.sin(a) * 20); c.lineTo(m + Math.cos(a) * 20, m + Math.sin(a) * 20); }); },
  spirit: (c, w) => { const m = w / 2; strokeGlow(c, 1.6, circ(c, m, m - 10, 9)); strokeGlow(c, 1.8, () => { c.beginPath(); c.moveTo(m, m - 1); c.lineTo(m, w - 8); c.moveTo(m - 15, m + 6); c.lineTo(m + 15, m + 6); }); strokeGlow(c, 1.1, () => { c.beginPath(); c.arc(m, m, 29, 0, TAU); }); },
  none: (c, w) => { const m = w / 2; strokeGlow(c, 1.6, () => polyPath(c, m, m, 26, 5, 2)); strokeGlow(c, 1.2, circ(c, m, m, 28)); },
};

const SIGIL_FRAMES: FrameDef[] = [
  { name: 'circle', w: 128, h: 128, paint: (c, w) => {
    const m = w / 2;
    strokeGlow(c, 1.8, circ(c, m, m, 60));
    strokeGlow(c, 1, circ(c, m, m, 55));
    strokeGlow(c, 1.4, circ(c, m, m, 42));
    for (let i = 0; i < 48; i++) { const a = (i * TAU) / 48, r0 = 55, r1 = i % 4 ? 57.5 : 60; c.strokeStyle = '#fff'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); c.lineTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1); c.stroke(); }
    for (let i = 0; i < 16; i++) { const a = (i * TAU) / 16 + 0.1; runeMark(c, m + Math.cos(a) * 48.5, m + Math.sin(a) * 48.5, a, 2.6, i * 7 + 3); }
    strokeGlow(c, 1.3, () => polyPath(c, m, m, 42, 6, 2));
    strokeGlow(c, 1.3, () => polyPath(c, m, m, 42, 6, 2, Math.PI / 2));
    strokeGlow(c, 1.2, circ(c, m, m, 20));
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6 - Math.PI / 2; fillGlow(c, circ(c, m + Math.cos(a) * 42, m + Math.sin(a) * 42, 2.4)); }
  } },
  { name: 'circleInner', w: 128, h: 128, paint: (c, w) => {
    const m = w / 2;
    for (let i = 0; i < 24; i++) { const a0 = (i * TAU) / 24, a1 = a0 + TAU / 48; strokeGlow(c, 1.6, () => { c.beginPath(); c.arc(m, m, 34, a0, a1); }); }
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; strokeGlow(c, 1.1, () => { c.beginPath(); c.moveTo(m + Math.cos(a) * 14, m + Math.sin(a) * 14); c.lineTo(m + Math.cos(a) * 30, m + Math.sin(a) * 30); }); }
    strokeGlow(c, 1.2, () => polyPath(c, m, m, 26, 4, 1));
    strokeGlow(c, 1.2, () => polyPath(c, m, m, 26, 4, 1, -Math.PI / 4));
  } },
  { name: 'swirl', w: 128, h: 128, paint: (c, w) => {
    const m = w / 2;
    for (let k = 0; k < 3; k++) {
      const off = (k * TAU) / 3;
      for (let i = 0; i < 60; i++) {
        const t = i / 60, a = off + t * 2.6, r = 10 + t * 50, al = Math.sin(t * Math.PI) * 0.95;
        const g = c.createRadialGradient(m + Math.cos(a) * r, m + Math.sin(a) * r, 0, m + Math.cos(a) * r, m + Math.sin(a) * r, 2 + t * 5);
        g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, 2 + t * 5, 0, TAU); c.fill();
      }
    }
  } },
  { name: 'rays', w: 128, h: 128, paint: (c, w) => {
    const m = w / 2, r = seeded(5);
    for (let i = 0; i < 22; i++) {
      const a = (i * TAU) / 22 + (r() - 0.5) * 0.15, L = 40 + r() * 22, wd = 0.8 + r() * 1.8;
      c.save(); c.translate(m, m); c.rotate(a);
      const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, -wd); c.lineTo(L, 0); c.lineTo(0, wd); c.closePath(); c.fill();
      c.restore();
    }
  } },
  { name: 'cross', w: 128, h: 128, paint: (c, w) => {
    const m = w / 2;
    for (const [a, L, wd] of [[Math.PI / 4, 62, 3.2], [-Math.PI / 4, 62, 3.2], [0, 40, 1.4], [Math.PI / 2, 40, 1.4]] as const) {
      c.save(); c.translate(m, m); c.rotate(a);
      const g = c.createLinearGradient(-L, 0, L, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(0, -wd, L, 0); c.quadraticCurveTo(0, wd, -L, 0); c.fill();
      c.restore();
    }
  } },
  { name: 'crack', w: 128, h: 128, paint: (c, w) => {
    const m = w / 2, r = seeded(17);
    c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 9; i++) {
      let a = (i * TAU) / 9 + (r() - 0.5) * 0.5, x = m, y = m, wd = 3.2;
      c.beginPath(); c.moveTo(x, y);
      const L = 34 + r() * 26;
      for (let d = 0; d < L; d += 6) {
        a += (r() - 0.5) * 0.7; x += Math.cos(a) * 6; y += Math.sin(a) * 6;
        c.lineWidth = wd; c.lineTo(x, y); c.stroke(); c.beginPath(); c.moveTo(x, y); wd = Math.max(0.6, wd * 0.82);
        if (r() < 0.2) { c.save(); c.lineWidth = wd * 0.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a + 0.9) * 9, y + Math.sin(a + 0.9) * 9); c.stroke(); c.restore(); c.beginPath(); c.moveTo(x, y); }
      }
    }
    const g = c.createRadialGradient(m, m, 0, m, m, 14); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  } },
  { name: 'seal', w: 128, h: 128, paint: (c, w) => {
    const m = w / 2;
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(m, m, 60, 0, TAU); c.arc(m, m, 50, 0, TAU, true); c.fill();
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; c.save(); c.translate(m + Math.cos(a) * 55, m + Math.sin(a) * 55); c.rotate(a); c.clearRect(-1.5, -6, 3, 12); c.restore(); }
    c.beginPath(); c.arc(m, m, 44, 0, TAU); c.arc(m, m, 41, 0, TAU, true); c.fill();
    star(c, m, m, 34, 14, 6); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(m, m, 9, 0, TAU); c.fill();
  } },
  { name: 'blot', w: 64, h: 64, paint: (c, w) => {
    const m = w / 2, r = seeded(31);
    c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i <= 24; i++) { const a = (i * TAU) / 24, rad = 16 + r() * 9; const x = m + Math.cos(a) * rad, y = m + Math.sin(a) * rad; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.closePath(); c.fill();
    for (let i = 0; i < 7; i++) { const a = r() * TAU, d = 22 + r() * 8; c.beginPath(); c.arc(m + Math.cos(a) * d, m + Math.sin(a) * d, 1.5 + r() * 3, 0, TAU); c.fill(); }
  } },
  { name: 'bolt', w: 128, h: 32, paint: (c, w, h) => {
    // a horizontal forked lightning strand, fades at both ends
    const r = seeded(9);
    const pts: [number, number][] = [];
    for (let x = 2; x <= w - 2; x += 8) pts.push([x, h / 2 + (x < 6 || x > w - 8 ? 0 : (r() - 0.5) * 18)]);
    strokeGlow(c, 1.6, () => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); });
    for (let k = 0; k < 3; k++) { const i = 2 + Math.floor(r() * (pts.length - 5)); const [x, y] = pts[i]; strokeGlow(c, 0.8, () => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + r() * 6, y + (r() - 0.5) * 16); c.lineTo(x + 14 + r() * 6, y + (r() - 0.5) * 22); }); }
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.12, 'rgba(0,0,0,1)'); g.addColorStop(0.88, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  } },
  { name: 'pillar', w: 48, h: 128, paint: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in';
    const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.35, 'rgba(0,0,0,0.85)'); v.addColorStop(0.95, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0.6)');
    c.fillStyle = v; c.fillRect(0, 0, w, h);
  } },
  { name: 'wisp', w: 64, h: 24, paint: (c, w, h) => {
    // a soft comet-tail ribbon (head on the right)
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.85, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, h / 2); c.quadraticCurveTo(w * 0.6, h * 0.15, w - h / 2, h * 0.2); c.arc(w - h / 2, h / 2, h * 0.3, -Math.PI / 2, Math.PI / 2); c.quadraticCurveTo(w * 0.6, h * 0.85, 0, h / 2); c.fill();
  } },
  ...Object.entries(GLYPHS).map(([el, paint]): FrameDef => ({ name: `g_${el}`, w: 64, h: 64, paint: (c, w) => paint(c, w) })),
];

/** Atlas resolution: soft light needs little, small sprites and glyphs need a lot. */
const SOFT_RES = 3;
const PX_RES = 6;
const PAINT_RES = 4;
const FLOOR_RES = 2;
/** Number glyphs are drawn up to ~1.7x during the pop: give them headroom. */
const NUM_RES = 6;

export function ensureFxTextures(scene: Phaser.Scene): void {
  buildAtlas(scene, SOFT, 512, SOFT_FRAMES, SOFT_RES);
  buildAtlas(scene, PX, 160, PX_FRAMES, PX_RES);
  buildAtlas(scene, SIGIL, 512, SIGIL_FRAMES, SOFT_RES);
  buildAtlas(scene, PAINT, 256, PAINT_FRAMES, PAINT_RES);
  buildAtlas(scene, FLOOR, 386, FLOOR_FRAMES, FLOOR_RES);
  const glyphs: FrameDef[] = [];
  for (const set of ['s', 'n', 'c'] as const) for (const ch of NUMBER_CHARS) glyphs.push(...glyphFrames(set, ch));
  buildAtlas(scene, NUM, 600, glyphs, NUM_RES);
}

export const SMOKE_FRAMES = ['smoke0', 'smoke1', 'smoke2'];
/** Painted frames in the `fx-paint` atlas. Flames are a seamless 6-frame flipbook (Emit.frames), base on the bottom edge. */
export const FLAME_FRAMES = ['flame0', 'flame1', 'flame2', 'flame3', 'flame4', 'flame5'];
export const VAPOR_FRAMES = ['vapor0', 'vapor1', 'vapor2'];
export const CRYSTAL_FRAMES = ['crystal0', 'crystal1', 'crystal2'];
export const ARC_FRAMES = ['arc0', 'arc1', 'arc2'];
export const GUST_FRAMES = ['gust0', 'gust1'];
export const RUBBLE_FRAMES = ['rubble0', 'rubble1'];
export const FOAM_FRAMES = ['foam0', 'foam1'];

/** Pen advance (world units) after a glyph frame, including a little outline overlap. */
export function glyphAdvance(set: GlyphSet, ch: string): number {
  const a = ADV.get(`${set}:${ch}`);
  if (a !== undefined) return a;
  const m = measure(set, ch);
  return m.w + GLYPH_SIZE[set].outline * 0.7;
}
