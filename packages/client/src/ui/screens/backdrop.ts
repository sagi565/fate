// ============================================================================
// Ambient pixel backdrop for the out-of-game screens: banded night sky, twinkling
// stars, drifting mountain silhouettes, fog and rising motes. Rendered at 320x180
// and upscaled with nearest-neighbour so it reads as true pixel art.
// ============================================================================
import { h, Scope } from '../core/dom';
import { hexToRgb } from '../core/icons';

const W = 320, H = 180;

export interface Backdrop { el: HTMLCanvasElement; setMood(m: Partial<Mood>): void; burst(color: string, n: number, x?: number, y?: number, speed?: number): void; destroy(): void }
export interface Mood { sky: [string, string, string]; mote: string; motes: number; mountains: boolean; stars: number; drift: number; dark: number }

const DEFAULT: Mood = { sky: ['#0a0818', '#1c1538', '#3a2850'], mote: '#f1d79a', motes: 26, mountains: true, stars: 1, drift: 1, dark: 0 };

interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; c: [number, number, number]; s: number; g: number }

export function createBackdrop(initial: Partial<Mood> = {}): Backdrop {
  const el = h('canvas', { class: 'f-backdrop', width: W, height: H });
  const g = el.getContext('2d')!;
  const scope = new Scope();
  let mood: Mood = { ...DEFAULT, ...initial };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 90 }, () => ({ x: rnd() * W, y: rnd() * H * 0.7, p: rnd() * 6.28, s: rnd() < 0.12 ? 2 : 1, b: 0.4 + rnd() * 0.6 }));
  const ridge = (amp: number, freq: number, base: number, off: number) => Array.from({ length: W * 3 }, (_, x) =>
    Math.round(base - amp * (0.55 * Math.sin(x * freq + off) + 0.3 * Math.sin(x * freq * 2.3 + off * 1.7) + 0.15 * Math.sin(x * freq * 5.1 + off * 0.3))));
  const ridges = [ridge(22, 0.021, 128, 1), ridge(16, 0.034, 146, 4), ridge(10, 0.06, 164, 9)];
  // Sky: 4x4 Bayer-dithered vertical gradient, rendered once per mood.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let sky: HTMLCanvasElement | null = null; let skyKey = '';
  const skyCanvas = () => {
    const key = mood.sky.join();
    if (sky && key === skyKey) return sky;
    skyKey = key; sky = document.createElement('canvas'); sky.width = W; sky.height = H;
    const sg = sky.getContext('2d')!; const img = sg.createImageData(W, H);
    const cols = mood.sky.map(hexToRgb); const LEVELS = 10;
    for (let y = 0; y < H; y++) {
      const t = y / (H - 1);
      const seg = t < 0.55 ? 0 : 1; const k = seg === 0 ? t / 0.55 : (t - 0.55) / 0.45;
      const a = cols[seg], b = cols[seg + 1];
      for (let x = 0; x < W; x++) {
        const q = k * LEVELS; const base = Math.floor(q); const frac = q - base;
        const lvl = (frac * 16 > BAYER[(y & 3) * 4 + (x & 3)] ? base + 1 : base) / LEVELS;
        const i = (y * W + x) * 4;
        img.data[i] = a[0] + (b[0] - a[0]) * lvl; img.data[i + 1] = a[1] + (b[1] - a[1]) * lvl; img.data[i + 2] = a[2] + (b[2] - a[2]) * lvl; img.data[i + 3] = 255;
      }
    }
    sg.putImageData(img, 0, 0);
    return sky;
  };
  let haze: HTMLCanvasElement | null = null;
  const hazeCanvas = () => {
    if (haze) return haze;
    haze = document.createElement('canvas'); haze.width = W; haze.height = H;
    const hg = haze.getContext('2d')!; const img = hg.createImageData(W, H);
    for (let y = 110; y < H; y++) for (let x = 0; x < W; x++) {
      const t = (y - 110) / (H - 110);
      if (t * 16 * 0.55 > BAYER[(y & 3) * 4 + (x & 3)]) { const i = (y * W + x) * 4; img.data[i] = 10; img.data[i + 1] = 8; img.data[i + 2] = 20; img.data[i + 3] = 150; }
    }
    hg.putImageData(img, 0, 0);
    return haze;
  };
  const motes: P[] = [];
  const parts: P[] = [];
  const spawnMote = (): P => ({ x: rnd() * W, y: H + rnd() * 20, vx: (rnd() - 0.5) * 4, vy: -(4 + rnd() * 8), life: 0, max: 8 + rnd() * 10, c: hexToRgb(mood.mote), s: rnd() < 0.2 ? 2 : 1, g: 0 });

  const draw = (t: number) => {
    const sec = t / 1000;
    g.drawImage(skyCanvas(), 0, 0);
    // stars
    if (mood.stars > 0) for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(sec * (1.2 + s.b) + s.p);
      const a = Math.min(1, s.b * tw * mood.stars);
      if (a < 0.15) continue;
      g.fillStyle = `rgba(255,248,230,${a.toFixed(2)})`;
      g.fillRect(Math.floor(s.x), Math.floor(s.y), s.s, s.s);
      if (s.s === 2 && a > 0.8) { g.fillStyle = `rgba(255,248,230,${(a * 0.35).toFixed(2)})`; g.fillRect(Math.floor(s.x) - 1, Math.floor(s.y), 4, 1); g.fillRect(Math.floor(s.x), Math.floor(s.y) - 1, 1, 4); }
    }
    // moon
    if (mood.mountains) {
      g.fillStyle = 'rgba(255,240,210,0.08)'; g.beginPath(); g.arc(250, 46, 26, 0, 7); g.fill();
      g.fillStyle = '#f4e6c8'; g.beginPath(); g.arc(250, 46, 13, 0, 7); g.fill();
      g.fillStyle = '#d8c6a4'; g.fillRect(244, 42, 3, 3); g.fillRect(253, 50, 4, 3); g.fillRect(251, 39, 2, 2);
    }
    // mountains with parallax drift
    if (mood.mountains) {
      const cols = ['#1a1430', '#120e22', '#0a0814'];
      ridges.forEach((r, i) => {
        const off = Math.floor(sec * mood.drift * (2 + i * 3)) % (W * 2);
        g.fillStyle = cols[i];
        for (let x = 0; x < W; x++) { const y = r[x + off]; g.fillRect(x, y, 1, H - y); }
        // rim light on the nearest ridge tops
        if (i === 0) { g.fillStyle = 'rgba(120,100,170,0.35)'; for (let x = 0; x < W; x++) { const y = r[x + off]; if (r[x + off - 1] > y) g.fillRect(x, y, 1, 1); } }
      });
      // ground haze
      g.drawImage(hazeCanvas(), 0, 0);
    }
    // motes
    while (motes.length < mood.motes) motes.push(spawnMote());
    if (motes.length > mood.motes) motes.length = mood.motes;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i]; m.life += 1 / 60; m.x += (m.vx + Math.sin(sec + i) * 2) / 60; m.y += m.vy / 60;
      if (m.y < -4 || m.life > m.max) { motes[i] = spawnMote(); continue; }
      const a = Math.min(1, m.life / 1.5, (m.max - m.life) / 2) * 0.9;
      g.fillStyle = `rgba(${m.c.join(',')},${a.toFixed(2)})`;
      g.fillRect(Math.floor(m.x), Math.floor(m.y), m.s, m.s);
    }
    // burst particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += 1 / 60; p.vy += p.g / 60; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx / 60; p.y += p.vy / 60;
      if (p.life > p.max) { parts.splice(i, 1); continue; }
      const a = 1 - p.life / p.max;
      g.fillStyle = `rgba(${p.c.join(',')},${a.toFixed(2)})`;
      g.fillRect(Math.floor(p.x), Math.floor(p.y), p.s, p.s);
    }
    if (mood.dark > 0) { g.fillStyle = `rgba(4,3,8,${mood.dark})`; g.fillRect(0, 0, W, H); for (const p of parts) { const a = 1 - p.life / p.max; g.fillStyle = `rgba(${p.c.join(',')},${a.toFixed(2)})`; g.fillRect(Math.floor(p.x), Math.floor(p.y), p.s, p.s); } }
  };
  scope.raf((t) => { draw(t); });

  return {
    el,
    setMood(m) { mood = { ...mood, ...m }; if (m.mote) motes.forEach((x) => (x.c = hexToRgb(m.mote!))); },
    burst(color, n, x = W / 2, y = H / 2, speed = 60) {
      const c = hexToRgb(color);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2; const v = speed * (0.3 + rnd());
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2, life: 0, max: 0.8 + rnd() * 1.6, c, s: rnd() < 0.3 ? 2 : 1, g: speed * 0.5 });
      }
    },
    destroy() { scope.dispose(); el.remove(); },
  };
}
