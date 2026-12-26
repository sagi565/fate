// ============================================================================
// Ambient backdrop for the out-of-game screens: smooth night sky, twinkling
// stars, drifting mountain silhouettes, haze and glowing motes. Laid out in a
// 320×180 space and painted at 4× (1280×720) with smooth vector shapes.
// ============================================================================
import { h, Scope } from '../core/dom';
import { hexToRgb } from '../core/icons';

const W = 320, H = 180;

export interface Backdrop { el: HTMLCanvasElement; setMood(m: Partial<Mood>): void; burst(color: string, n: number, x?: number, y?: number, speed?: number): void; destroy(): void }
export interface Mood { sky: [string, string, string]; mote: string; motes: number; mountains: boolean; stars: number; drift: number; dark: number; moon?: boolean }

const DEFAULT: Mood = { sky: ['#0a0818', '#1c1538', '#3a2850'], mote: '#f1d79a', motes: 26, mountains: true, stars: 1, drift: 1, dark: 0 };

interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; c: [number, number, number]; s: number; g: number }

const S = 4; // texels per backdrop unit: the 320×180 layout is painted at 1280×720

export function createBackdrop(initial: Partial<Mood> = {}): Backdrop {
  const el = h('canvas', { class: 'f-backdrop', width: W * S, height: H * S });
  const g = el.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  const scope = new Scope();
  let mood: Mood = { ...DEFAULT, ...initial };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 110 }, () => ({ x: rnd() * W, y: rnd() * H * 0.7, p: rnd() * 6.28, s: rnd() < 0.12 ? 2 : 1, b: 0.4 + rnd() * 0.6 }));
  const ridgeY = (amp: number, freq: number, base: number, off: number) => (x: number) =>
    base - amp * (0.55 * Math.sin(x * freq + off) + 0.3 * Math.sin(x * freq * 2.3 + off * 1.7) + 0.15 * Math.sin(x * freq * 5.1 + off * 0.3));
  const ridges = [ridgeY(22, 0.021, 128, 1), ridgeY(16, 0.034, 146, 4), ridgeY(10, 0.06, 164, 9)];
  // Sky: smooth vertical gradient with a warm horizon glow, rendered once per mood.
  let sky: HTMLCanvasElement | null = null; let skyKey = '';
  const skyCanvas = () => {
    const key = mood.sky.join();
    if (sky && key === skyKey) return sky;
    skyKey = key; sky = document.createElement('canvas'); sky.width = W * S; sky.height = H * S;
    const sg = sky.getContext('2d')!;
    const grad = sg.createLinearGradient(0, 0, 0, H * S);
    grad.addColorStop(0, mood.sky[0]); grad.addColorStop(0.55, mood.sky[1]); grad.addColorStop(1, mood.sky[2]);
    sg.fillStyle = grad; sg.fillRect(0, 0, W * S, H * S);
    const glow = sg.createRadialGradient(W * S * 0.5, H * S * 0.78, 0, W * S * 0.5, H * S * 0.78, W * S * 0.6);
    glow.addColorStop(0, 'rgba(255,190,150,0.10)'); glow.addColorStop(1, 'rgba(255,190,150,0)');
    sg.fillStyle = glow; sg.fillRect(0, 0, W * S, H * S);
    return sky;
  };
  const motes: P[] = [];
  const parts: P[] = [];
  const spawnMote = (): P => ({ x: rnd() * W, y: H + rnd() * 20, vx: (rnd() - 0.5) * 4, vy: -(4 + rnd() * 8), life: 0, max: 8 + rnd() * 10, c: hexToRgb(mood.mote), s: rnd() < 0.2 ? 2 : 1, g: 0 });
  const glowDot = (x: number, y: number, r: number, c: string, a: number) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.4);
    gr.addColorStop(0, `rgba(${c},${a.toFixed(3)})`); gr.addColorStop(0.35, `rgba(${c},${(a * 0.55).toFixed(3)})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.4, 0, 7); g.fill();
  };

  const draw = (t: number) => {
    const sec = t / 1000;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(skyCanvas(), 0, 0);
    g.setTransform(S, 0, 0, S, 0, 0);
    // stars
    if (mood.stars > 0) for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(sec * (1.2 + s.b) + s.p);
      const a = Math.min(1, s.b * tw * mood.stars);
      if (a < 0.12) continue;
      g.fillStyle = `rgba(255,248,230,${a.toFixed(2)})`;
      g.beginPath(); g.arc(s.x, s.y, s.s * 0.38, 0, 7); g.fill();
      if (s.s === 2) {
        glowDot(s.x, s.y, 0.9, '255,248,230', a * 0.35);
        if (a > 0.75) {
          g.strokeStyle = `rgba(255,248,230,${(a * 0.4).toFixed(2)})`; g.lineWidth = 0.22; g.lineCap = 'round';
          g.beginPath(); g.moveTo(s.x - 2.2, s.y); g.lineTo(s.x + 2.2, s.y); g.moveTo(s.x, s.y - 2.2); g.lineTo(s.x, s.y + 2.2); g.stroke();
        }
      }
    }
    // moon
    if (mood.mountains && mood.moon !== false) {
      // up in the corner, clear of the wide title logo
      g.save(); g.translate(37, -26);
      const halo = g.createRadialGradient(250, 46, 10, 250, 46, 34);
      halo.addColorStop(0, 'rgba(255,240,210,0.16)'); halo.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(250, 46, 34, 0, 7); g.fill();
      const disc = g.createRadialGradient(246, 42, 2, 250, 46, 13);
      disc.addColorStop(0, '#fff8e4'); disc.addColorStop(0.75, '#f0e0bc'); disc.addColorStop(1, '#d9c49c');
      g.fillStyle = disc; g.beginPath(); g.arc(250, 46, 13, 0, 7); g.fill();
      g.fillStyle = 'rgba(190,168,128,0.45)';
      for (const [cx, cy, r] of [[245.5, 43.5, 2], [255, 51.5, 2.4], [252, 40, 1.2], [247, 51, 1.1]]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
      g.restore();
    }
    // mountains with parallax drift
    if (mood.mountains) {
      const cols = ['#1a1430', '#120e22', '#0a0814'];
      ridges.forEach((r, i) => {
        const off = (sec * mood.drift * (2 + i * 3)) % (W * 2);
        g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W; x += 2) g.lineTo(x, r(x + off));
        g.lineTo(W, H); g.closePath();
        g.fillStyle = cols[i]; g.fill();
        if (i === 0) {
          // soft rim light on the far ridge
          g.beginPath();
          for (let x = 0; x <= W; x += 2) { const y = r(x + off); if (x) g.lineTo(x, y); else g.moveTo(x, y); }
          g.strokeStyle = 'rgba(140,118,190,0.35)'; g.lineWidth = 0.5; g.stroke();
        }
      });
      // ground haze
      const hz = g.createLinearGradient(0, 110, 0, H);
      hz.addColorStop(0, 'rgba(10,8,20,0)'); hz.addColorStop(1, 'rgba(10,8,20,0.55)');
      g.fillStyle = hz; g.fillRect(0, 110, W, H - 110);
    }
    // motes
    while (motes.length < mood.motes) motes.push(spawnMote());
    if (motes.length > mood.motes) motes.length = mood.motes;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i]; m.life += 1 / 60; m.x += (m.vx + Math.sin(sec + i) * 2) / 60; m.y += m.vy / 60;
      if (m.y < -4 || m.life > m.max) { motes[i] = spawnMote(); continue; }
      const a = Math.min(1, m.life / 1.5, (m.max - m.life) / 2) * 0.9;
      glowDot(m.x, m.y, m.s * 0.45, m.c.join(','), a);
    }
    // burst particles
    const drawParts = () => {
      for (const p of parts) { const a = 1 - p.life / p.max; glowDot(p.x, p.y, p.s * 0.5, p.c.join(','), a); }
    };
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += 1 / 60; p.vy += p.g / 60; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx / 60; p.y += p.vy / 60;
      if (p.life > p.max) parts.splice(i, 1);
    }
    drawParts();
    if (mood.dark > 0) { g.fillStyle = `rgba(4,3,8,${mood.dark})`; g.fillRect(0, 0, W, H); drawParts(); }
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
