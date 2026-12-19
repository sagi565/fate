// Procedural FX texture atlases.
//   fx-soft : smooth, LINEAR-filtered light (glows, smoke, slashes, shafts)  -> the "HD" layer
//   fx-px   : NEAREST pixel particles + pixel font glyphs                   -> the "pixel" layer
// Everything is drawn white/grey so it can be tinted per skill / element at runtime.
import Phaser from 'phaser';
import { GLYPHS } from './font';

export const SOFT = 'fx-soft';
export const PX = 'fx-px';

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
interface FrameDef { name: string; w: number; h: number; paint: Painter }

/** Simple shelf packer + painter. */
function buildAtlas(scene: Phaser.Scene, key: string, width: number, frames: FrameDef[], linear: boolean): void {
  if (scene.textures.exists(key)) return;
  const pad = 2;
  let x = pad, y = pad, rowH = 0;
  const placed: { f: FrameDef; x: number; y: number }[] = [];
  for (const f of frames) {
    if (x + f.w + pad > width) { x = pad; y += rowH + pad; rowH = 0; }
    placed.push({ f, x, y });
    x += f.w + pad; rowH = Math.max(rowH, f.h);
  }
  const height = Phaser.Math.Pow2.GetNext(y + rowH + pad);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  for (const p of placed) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.beginPath(); ctx.rect(0, 0, p.f.w, p.f.h); ctx.clip();
    p.f.paint(ctx, p.f.w, p.f.h);
    ctx.restore();
  }
  const tex = scene.textures.addCanvas(key, canvas)!;
  for (const p of placed) tex.add(p.f.name, 0, p.x, p.y, p.f.w, p.f.h);
  tex.setFilter(linear ? Phaser.Textures.FilterMode.LINEAR : Phaser.Textures.FilterMode.NEAREST);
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
const crescent = (thick: number): Painter => (ctx, w, h) => {
  const cx = w / 2, cy = h / 2, R = w / 2 - 2;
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
  ctx.drawImage(tmp, 0, 0);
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
  { name: 'flare', w: 64, h: 64, paint: (ctx, w, h) => {
    radial([[0, 0.9], [0.15, 0.5], [0.4, 0.08], [1, 0]])(ctx, w, h);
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
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI * 2) / 12; ctx.fillRect(cx + Math.cos(a) * (w / 2 - 7.5) - 1.5, cy + Math.sin(a) * (w / 2 - 7.5) - 1.5, 3, 3); }
  } },
];

// ------------------------------------------------------------------ pixel frames
const grid = (rows: string, shades: Record<string, string> = { '#': '#ffffff', '+': '#d8d8d8', '-': '#a8a8a8', 'o': '#ffffff' }): FrameDef['paint'] => (ctx) => {
  rows.split('|').forEach((r, y) => r.split('').forEach((c, x) => {
    const col = shades[c]; if (!col) return;
    ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
  }));
};
const gridFrame = (name: string, rows: string, shades?: Record<string, string>): FrameDef => {
  const r = rows.split('|');
  return { name, w: r[0].length, h: r.length, paint: grid(rows, shades) };
};

const PX_FRAMES: FrameDef[] = [
  gridFrame('p1', '#'),
  gridFrame('p2', '##|##'),
  gridFrame('p3', '+#+|###|+#+'),
  gridFrame('ember', '.+.|+#+|.+.'),
  gridFrame('spark', '+###+'),
  gridFrame('rain', '+|#|#|#|#|+'),
  gridFrame('drop', '.+.|+#+|###|+#+'),
  gridFrame('snow', '.+.|+#+|.+.'),
  gridFrame('snowBig', '..#..|.+#+.|##o##|.+#+.|..#..'),
  gridFrame('star4', '..#..|..#..|##o##|..#..|..#..'),
  gridFrame('star7', '...#...|...#...|..+#+..|###o###|..+#+..|...#...|...#...'),
  gridFrame('leaf0', '..++#|.+###|+###.|##+..'),
  gridFrame('leaf1', '.##..|+###+|.+###|...+#'),
  gridFrame('petal', '.##.|####|+##+|.++.'),
  gridFrame('petal1', '.#+|###|+#.'),
  gridFrame('bit', '##|#+'),
  gridFrame('confetti', '###|+++'),
  gridFrame('plus', '.#.|###|.#.'),
  gridFrame('plusBig', '..##..|..##..|######|######|..##..|..##..'),
  gridFrame('note', '..##|..#+|..#.|..#.|###.|###.'),
  gridFrame('ash', '+#|#+|.+'),
  gridFrame('shardPx', '.#.|+#+|###|+#+|.#.|.+.'),
  gridFrame('dust', '.++.|+##+|+##+|.++.'),
  gridFrame('chip', '##+|+#.'),
];

// Glyph frames: three sizes. s = small labels (cell 1), n = normal numbers (cell 2), c = crits (cell 3).
function glyphFrame(set: 's' | 'n' | 'c', ch: string): FrameDef {
  const g = GLYPHS[ch];
  const cell = set === 's' ? 1 : set === 'n' ? 2 : 3;
  const o = 1; // outline texels
  const w = g.w * cell + o * 2, h = g.h * cell + o * 2 + 1; // +1 drop shadow
  return {
    name: `${set}:${ch}`, w, h,
    paint: (ctx) => {
      const ink = (x: number, y: number) => {
        const gx = Math.floor((x - o) / cell), gy = Math.floor((y - o) / cell);
        return gx >= 0 && gy >= 0 && gx < g.w && gy < g.h && g.rows[gy][gx];
      };
      // drop shadow + outline (8-neighbourhood dilation of ink)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (ink(x, y)) continue;
        let near = false, shadow = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (ink(x + dx, y + dy)) near = true;
        if (!near && ink(x, y - 2)) shadow = true;
        if (near) { ctx.fillStyle = '#1b1026'; ctx.fillRect(x, y, 1, 1); }
        else if (shadow) { ctx.fillStyle = 'rgba(27,16,38,0.55)'; ctx.fillRect(x, y, 1, 1); }
      }
      const innerH = g.h * cell;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!ink(x, y)) continue;
        const t = (y - o) / Math.max(1, innerH - 1);
        // top highlight band, warm-white body, darker base: tint turns this into a lit gradient
        const v = t < 0.2 ? 255 : t < 0.55 ? 238 : t < 0.8 ? 205 : 172;
        ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, 1, 1);
      }
    },
  };
}

export function ensureFxTextures(scene: Phaser.Scene): void {
  buildAtlas(scene, SOFT, 512, SOFT_FRAMES, true);
  const glyphs: FrameDef[] = [];
  for (const ch of Object.keys(GLYPHS)) for (const set of ['s', 'n', 'c'] as const) glyphs.push(glyphFrame(set, ch));
  buildAtlas(scene, PX, 256, [...PX_FRAMES, ...glyphs], false);
}

export const SMOKE_FRAMES = ['smoke0', 'smoke1', 'smoke2'];

/** Glyph metrics for layout (texel width of a frame, minus outline overlap). */
export function glyphAdvance(set: 's' | 'n' | 'c', ch: string): number {
  const g = GLYPHS[ch] ?? GLYPHS[' '];
  const cell = set === 's' ? 1 : set === 'n' ? 2 : 3;
  return g.w * cell + 2 - 1 + (set === 's' ? 0 : 0);
}
