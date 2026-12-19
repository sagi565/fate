// ---------------------------------------------------------------------------
// Rank aura companion sheet (draw BEHIND the character with additive blend).
// 64x80 frames, feet at (32, 77) -> same bottom-center origin as the 48x64
// character frame (feet at 24,61), so origin (0.5, 1) on both aligns them.
// B: faint breath of light, A: full aura + particles, S: living aura with
// ground ring, rays and denser particles. rankPower scales intensity.
// ---------------------------------------------------------------------------
import type { Appearance } from '@fate/shared';
import { makeCanvas, ctx2d } from './core/raster';
import { artRes, tagRes } from './core/res';
import { hexToRgb, mix, rgba, RGB, ELEMENT_HEX } from './core/color';
import { rng } from './core/rng';

export const AURA_W = 64, AURA_H = 80, AURA_FRAMES = 8;

export function auraIntensity(rank: string, rankPower: number): number {
  const base = rank === 'S' ? 0.8 : rank === 'A' ? 0.5 : rank === 'B' ? 0.25 : 0;
  return base === 0 ? 0 : base + 0.2 * (rankPower / 100);
}

export function renderAuraSheet(style: Appearance['auraStyle'], glowHex: string, element: string, rank: string, rankPower: number): HTMLCanvasElement | null {
  const k = auraIntensity(rank, rankPower);
  if (k <= 0) return null;
  const glow = hexToRgb(glowHex || ELEMENT_HEX[element] || '#ffffff');
  const el = hexToRgb(ELEMENT_HEX[element] ?? glowHex);
  const col: RGB = mix(glow, el, 0.35);
  const st = style === 'none' ? defaultStyle(element) : style;
  const K = artRes();
  const sheet = tagRes(makeCanvas(AURA_W * AURA_FRAMES * K, AURA_H * K), K);
  const sx = ctx2d(sheet);
  const cx = AURA_W / 2, feet = AURA_H - 3, mid = feet - 20;
  for (let f = 0; f < AURA_FRAMES; f++) {
    const ph = (f / AURA_FRAMES) * Math.PI * 2;
    const c = makeCanvas(AURA_W * K, AURA_H * K);
    const x = ctx2d(c);
    x.scale(K, K);
    // body glow (soft, breathing)
    const br = 1 + Math.sin(ph) * 0.08;
    x.save(); x.translate(cx, mid); x.scale(0.72 * br, 1.08 * br);
    const g = x.createRadialGradient(0, 0, 2, 0, 0, 26);
    g.addColorStop(0, rgba(col, 0.55 * k)); g.addColorStop(0.55, rgba(col, 0.22 * k)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(-40, -40, 80, 80); x.restore();
    if (rank === 'S') {
      // ground ring + rays
      x.save(); x.translate(cx, feet - 1); x.scale(1, 0.22);
      const rg = x.createRadialGradient(0, 0, 10, 0, 0, 24);
      rg.addColorStop(0, rgba(col, 0)); rg.addColorStop(0.75, rgba(mix(col, [255, 255, 255], 0.4), 0.55 * k)); rg.addColorStop(1, rgba(col, 0));
      x.fillStyle = rg; x.fillRect(-30, -30, 60, 60); x.restore();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.32 + Math.sin(ph + i) * 0.05;
        const len = 26 + Math.sin(ph * 2 + i) * 4;
        // soft light shaft: a narrow wedge fading out along its length
        const ex = cx + Math.cos(a) * len, ey = mid + Math.sin(a) * len;
        const lg = x.createLinearGradient(cx, mid, ex, ey);
        lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(0.35, rgba(mix(col, [255, 255, 255], 0.3), 0.22 * k)); lg.addColorStop(1, rgba(col, 0));
        const sp = 0.07, nx = -Math.sin(a), ny = Math.cos(a);
        x.fillStyle = lg; x.beginPath(); x.moveTo(cx, mid);
        x.lineTo(ex + nx * len * sp, ey + ny * len * sp); x.lineTo(ex - nx * len * sp, ey - ny * len * sp); x.closePath(); x.fill();
      }
    }
    // style particles: soft glowing motes
    const R = rng(1234);
    const n = Math.round((rank === 'S' ? 16 : rank === 'A' ? 10 : 4) * (0.7 + k * 0.4));
    const px = (X: number, Y: number, c2: RGB, a: number, s = 1) => {
      if (a <= 0.01) return;
      const rr = 0.55 * s + 0.15;
      const gl = x.createRadialGradient(X + 0.5, Y + 0.5, 0, X + 0.5, Y + 0.5, rr * 3.2);
      gl.addColorStop(0, rgba(c2, a * 0.45)); gl.addColorStop(1, rgba(c2, 0));
      x.fillStyle = gl; x.fillRect(X + 0.5 - rr * 3.2, Y + 0.5 - rr * 3.2, rr * 6.4, rr * 6.4);
      x.fillStyle = rgba(c2, a); x.beginPath(); x.arc(X + 0.5, Y + 0.5, rr, 0, Math.PI * 2); x.fill();
    };
    const light = mix(col, [255, 255, 255], 0.6);
    for (let i = 0; i < n; i++) {
      const off = R(), sp = 0.6 + R() * 0.8, ang = R() * Math.PI * 2, rad = 10 + R() * 9;
      const t = ((f / AURA_FRAMES) * sp + off) % 1;
      switch (st) {
        case 'flames': {
          const X = cx + Math.cos(ang) * rad * 0.8, Y = feet - 4 - t * 40;
          const a = (1 - t) * k;
          px(X, Y, light, a); px(X, Y + 1, col, a * 0.8); px(X + (i % 2 ? 1 : -1), Y + 2, col, a * 0.5);
          break;
        }
        case 'sparks': case 'electric': {
          if (st === 'electric' && i % 3 === 0 && (f + i) % 4 === 0) {
            let X = cx + Math.cos(ang) * rad, Y = mid + Math.sin(ang) * rad * 1.3;
            x.save(); x.shadowColor = rgba(col, 0.9); x.shadowBlur = 2.5 * K;
            x.strokeStyle = rgba(light, 0.85 * k); x.lineWidth = 0.45; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(X + 0.5, Y + 0.5);
            for (let s = 0; s < 5; s++) { const nx = X + (R() - 0.5) * 5, ny = Y + (R() - 0.5) * 5; x.lineTo(nx + 0.5, ny + 0.5); X = nx; Y = ny; }
            x.stroke(); x.restore();
          } else {
            const X = cx + Math.cos(ang) * rad * (0.6 + t * 0.6), Y = mid + Math.sin(ang) * rad * 1.2 - t * 14;
            px(X, Y, light, (1 - t) * k);
          }
          break;
        }
        case 'leaves': {
          const a2 = ang + t * Math.PI * 2;
          const X = cx + Math.cos(a2) * rad, Y = mid + Math.sin(a2) * rad * 0.5 - t * 6;
          px(X, Y, mix(col, [90, 200, 80], 0.5), 0.9 * k, 2); px(X + 1, Y + 1, mix(col, [40, 140, 60], 0.5), 0.8 * k);
          break;
        }
        case 'frost': {
          const X = cx + Math.cos(ang) * rad, Y = mid + Math.sin(ang) * rad * 1.3 + t * 8;
          const tw = Math.sin(ph * 2 + i) > 0.3;
          px(X, Y, light, k * (tw ? 1 : 0.4));
          if (tw) { px(X - 1, Y, light, k * 0.5); px(X + 1, Y, light, k * 0.5); px(X, Y - 1, light, k * 0.5); px(X, Y + 1, light, k * 0.5); }
          break;
        }
        case 'shadow': {
          const X = cx + Math.cos(ang) * rad * 0.9 + Math.sin(t * 6 + i) * 2, Y = feet - 2 - t * 34;
          px(X, Y, mix(col, [80, 20, 120], 0.5), (1 - t) * 0.8 * k, 2);
          break;
        }
        case 'halo': {
          const a2 = ang + ph;
          const X = cx + Math.cos(a2) * 14, Y = feet - 46 + Math.sin(a2) * 3;
          px(X, Y, light, 0.8 * k);
          break;
        }
        default: { // motes
          const X = cx + Math.cos(ang) * rad + Math.sin(t * 5 + i) * 1.5, Y = feet - 2 - t * 44;
          px(X, Y, light, Math.sin(t * Math.PI) * k);
        }
      }
    }
    sx.drawImage(c, f * AURA_W * K, 0);
  }
  return sheet;
}

function defaultStyle(element: string): Appearance['auraStyle'] {
  switch (element) {
    case 'fire': return 'flames';
    case 'lightning': return 'electric';
    case 'nature': case 'earth': return 'leaves';
    case 'ice': case 'water': return 'frost';
    case 'dark': case 'void': return 'shadow';
    case 'light': return 'halo';
    case 'wind': return 'sparks';
    default: return 'motes';
  }
}
