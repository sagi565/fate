// Procedural FX texture atlases, painted at high resolution (world-unit frames).
//   fx-soft : soft light (glows, smoke, slashes, shafts)
//   fx-px   : small crisp particles (sparks, flakes, leaves, notes...)
//   fx-num  : damage-number glyphs, lettered in a bold rounded game face
// Everything is drawn white/grey so it can be tinted per skill / element at runtime.
import type Phaser from 'phaser';
import { addCanvasTexture } from '../art/phaser';
import { tagRes } from '../art/core/res';
import { FONT_LABEL } from '../core/fonts';

export const SOFT = 'fx-soft';
export const PX = 'fx-px';
export const NUM = 'fx-num';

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

const smoke = (seed: number): Painter => (ctx, w, h) => {
  const r = seeded(seed);
  for (let i = 0; i < 9; i++) {
    const cx = w / 2 + (r() - 0.5) * w * 0.38, cy = h / 2 + (r() - 0.5) * h * 0.38, rad = w * (0.18 + r() * 0.16);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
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
const TAU = Math.PI * 2;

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
    const g = ctx.createLinearGradient(0, -Wd, 0, Wd);
    g.addColorStop(0, W1); g.addColorStop(1, shade);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = W3; ctx.lineWidth = 0.28; ctx.beginPath(); ctx.moveTo(-L * 0.8, 0); ctx.lineTo(L * 0.85, 0); ctx.stroke();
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
/** Number glyphs are drawn up to ~1.7x during the pop: give them headroom. */
const NUM_RES = 6;

export function ensureFxTextures(scene: Phaser.Scene): void {
  buildAtlas(scene, SOFT, 512, SOFT_FRAMES, SOFT_RES);
  buildAtlas(scene, PX, 160, PX_FRAMES, PX_RES);
  buildAtlas(scene, SIGIL, 512, SIGIL_FRAMES, SOFT_RES);
  const glyphs: FrameDef[] = [];
  for (const set of ['s', 'n', 'c'] as const) for (const ch of NUMBER_CHARS) glyphs.push(...glyphFrames(set, ch));
  buildAtlas(scene, NUM, 600, glyphs, NUM_RES);
}

export const SMOKE_FRAMES = ['smoke0', 'smoke1', 'smoke2'];

/** Pen advance (world units) after a glyph frame, including a little outline overlap. */
export function glyphAdvance(set: GlyphSet, ch: string): number {
  const a = ADV.get(`${set}:${ch}`);
  if (a !== undefined) return a;
  const m = measure(set, ch);
  return m.w + GLYPH_SIZE[set].outline * 0.7;
}
