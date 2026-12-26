// ---------------------------------------------------------------------------
// Rank aura companion sheet (draw BEHIND the character with additive blend).
// 64x80 frames, feet at (32, 77) -> same bottom-center origin as the 48x64
// character frame (feet at 24,61), so origin (0.5, 1) on both aligns them.
// B: faint breath of light, A: full aura + particles, S: denser and brighter.
// Floor light and the flames that react to movement live in fx/aura.ts. Every
// element runs a whole number of cycles per sheet, so the loop has no seam.
// rankPower scales intensity.
// ---------------------------------------------------------------------------
import type { Appearance } from '@fate/shared';
import { makeCanvas, ctx2d } from './core/raster';
import { artRes, tagRes } from './core/res';
import { hexToRgb, mix, rgba, RGB, ELEMENT_HEX } from './core/color';
import { rng } from './core/rng';

export const AURA_W = 64, AURA_H = 80, AURA_FRAMES = 16;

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
  const K = Math.min(2, artRes()); // soft light needs no more, and there are 16 frames of it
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
    x.save(); x.translate(cx, mid); x.scale(0.72 * br, 1.02 * (2 - br));
    const g = x.createRadialGradient(0, 0, 2, 0, 0, 26);
    g.addColorStop(0, rgba(col, 0.42 * k)); g.addColorStop(0.55, rgba(col, 0.2 * k)); g.addColorStop(1, rgba(col, 0));
    x.fillStyle = g; x.fillRect(-40, -40, 80, 80); x.restore();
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
    /** A tapering, bending wisp: base at (X, Y), tip `len` above and `bend` aside. */
    const lick = (X: number, Y: number, w: number, len: number, bend: number, base: RGB, tip: RGB, a: number) => {
      if (a <= 0.01) return;
      const g2 = x.createLinearGradient(X, Y, X + bend * 0.6, Y - len);
      g2.addColorStop(0, rgba(base, 0)); g2.addColorStop(0.2, rgba(base, a)); g2.addColorStop(0.6, rgba(tip, a * 0.7)); g2.addColorStop(1, rgba(tip, 0));
      x.fillStyle = g2; x.beginPath(); x.moveTo(X - w, Y);
      x.bezierCurveTo(X - w, Y - len * 0.45, X + bend * 0.2 - w * 0.4, Y - len * 0.7, X + bend, Y - len);
      x.bezierCurveTo(X + bend * 0.4 + w * 0.5, Y - len * 0.6, X + w, Y - len * 0.4, X + w, Y);
      x.quadraticCurveTo(X, Y + w, X - w, Y); x.fill();
    };
    const leaf = (X: number, Y: number, L: number, turn: number, flip: number, c2: RGB, a: number) => {
      x.save(); x.translate(X, Y); x.rotate(turn); x.scale(1, 0.25 + 0.75 * Math.abs(flip));
      x.fillStyle = rgba(c2, a); x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(-L * 0.1, -L * 0.85, L, 0); x.quadraticCurveTo(-L * 0.1, L * 0.85, -L, 0); x.fill();
      x.strokeStyle = rgba(light, a * 0.7); x.lineWidth = 0.25; x.beginPath(); x.moveTo(-L, 0); x.lineTo(L * 0.8, 0); x.stroke(); x.restore();
    };
    for (let i = 0; i < n; i++) {
      const off = R(), sp = R() < 0.4 ? 2 : 1, ang = R() * Math.PI * 2, rad = 10 + R() * 9;
      const t = ((f / AURA_FRAMES) * sp + off) % 1;
      switch (st) {
        case 'flames': {
          // licks of fire that peel off the silhouette and thin out as they climb
          const X = cx + Math.cos(ang) * rad * 0.85 + Math.sin(t * 5 + i) * 1.6, Y = feet - 3 - t * 34, a = Math.sin(Math.min(1, t * 1.4 + 0.15) * Math.PI) * k;
          lick(X, Y, 2.6 * (1 - t * 0.6), 9 + 7 * (1 - t), Math.sin(ph * 2 + i) * 2.5, mix(col, light, 0.35), col, a * 0.75);
          break;
        }
        case 'sparks': case 'electric': {
          if (st === 'electric' && i % 2 === 0) {
            // an arc creeps over the body, re-striking every other frame
            const beat = (Math.floor(f / 2) + i) % 4;
            if (beat > 1) { break; }
            const Q = rng(i * 31 + Math.floor(f / 2) * 7 + 5), pts: number[] = [];
            let X = cx + Math.cos(ang) * rad * 1.05, Y = mid + Math.sin(ang) * rad * 1.35;
            const dir = ang + (Q() < 0.5 ? 1 : -1) * Math.PI / 2;
            for (let s = 0; s < 7; s++) { pts.push(X, Y); X += Math.cos(dir) * 2.2 + (Q() - 0.5) * 4; Y += Math.sin(dir) * 2.6 + (Q() - 0.5) * 4; }
            x.lineCap = 'round'; x.lineJoin = 'round';
            for (const [w, c2, al] of [[3, col, 0.14], [1.5, col, 0.35], [0.5, light, 0.95]] as [number, RGB, number][]) {
              x.beginPath(); for (let s = 0; s < pts.length; s += 2) { if (s) x.lineTo(pts[s], pts[s + 1]); else x.moveTo(pts[s], pts[s + 1]); }
              x.lineWidth = w; x.strokeStyle = rgba(c2, al * k * (beat ? 0.55 : 1)); x.stroke();
            }
          } else {
            const X = cx + Math.cos(ang) * rad * (0.6 + t * 0.6), Y = mid + Math.sin(ang) * rad * 1.2 - t * 14;
            px(X, Y, light, Math.sin(t * Math.PI) * k);
          }
          break;
        }
        case 'leaves': {
          const a2 = ang + ph, z = Math.sin(a2), X = cx + Math.cos(a2) * (rad + 3), Y = feet - 8 - off * 30 + z * 4;
          leaf(X, Y, 2.3 + z * 0.5, a2 + i, Math.cos(ph * 2 + i), mix(col, i % 3 ? [90, 200, 80] : [190, 230, 90], 0.55), (0.65 + z * 0.3) * k);
          break;
        }
        case 'frost': {
          const X = cx + Math.cos(ang) * (rad + 1) + Math.sin(ph + i) * 1.5, Y = mid + Math.sin(ang) * rad * 1.3 - 5 + t * 10;
          const tw = 0.5 + 0.5 * Math.sin(ph * 2 + i * 2.1), r = (0.9 + tw * 1.9) * (i % 3 ? 0.75 : 1.1), a = Math.sin(t * Math.PI) * k;
          px(X - 0.5, Y - 0.5, light, a * 0.7, 0.7);
          x.strokeStyle = rgba(light, a * (0.4 + tw * 0.6)); x.lineWidth = 0.35; x.lineCap = 'round'; x.beginPath();
          for (let q = 0; q < 3; q++) { const w = (q / 3) * Math.PI + i; x.moveTo(X - Math.cos(w) * r, Y - Math.sin(w) * r); x.lineTo(X + Math.cos(w) * r, Y + Math.sin(w) * r); }
          x.stroke();
          break;
        }
        case 'shadow': {
          const X = cx + Math.cos(ang) * rad * 0.95 + Math.sin(t * 6 + i) * 2.5, Y = feet - 1 - t * 30, a = Math.sin(Math.min(1, t * 1.3 + 0.1) * Math.PI) * k;
          lick(X, Y, 2.4 * (1 - t * 0.4), 13, Math.sin(ph + i) * 5, mix(col, [120, 50, 190], 0.45), mix(col, [80, 20, 140], 0.6), a * 0.6);
          break;
        }
        case 'halo': {
          const a2 = (i / n) * Math.PI * 2 + (ph / n) * 3, z = Math.sin(a2); // evenly spaced: three places on per loop closes it
          px(cx + Math.cos(a2) * 15, feet - 45 + z * 3.4, light, (0.5 + 0.45 * z) * k, 1.1);
          break;
        }
        default: { // motes
          const X = cx + Math.cos(ang) * rad + Math.sin(t * 5 + i) * 2, Y = feet - 2 - t * 42;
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
