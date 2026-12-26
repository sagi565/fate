// ---------------------------------------------------------------------------
// Sky + tileable parallax layers per biome, painted with vector shapes at
// high resolution: smooth gradient skies with soft sun bloom and twinkling
// stars, fluffy shaded clouds, and layered silhouettes with atmospheric
// perspective (each layer hazes toward the horizon, its top edge catches the
// key light). Everything is anti-aliased; layers wrap seamlessly in x.
// ---------------------------------------------------------------------------
import { Theme } from './theme';
import { makeCanvas, ctx2d } from '../core/raster';
import { RGB, hexToRgb, mix, adjust, rgba } from '../core/color';
import { rng, Rng } from '../core/rng';
import { artRes, tagRes } from '../core/res';
import { WILD_LAYERS } from './themes-wild';
import { ARCANE_LAYERS, ARCANE_SKIES } from './themes-arcane';

export const LAYER_W = 768;

/** Background resolution: soft, distant art needs fewer texels than sprites. */
export function bgRes(): number { return Math.max(2, Math.min(3, artRes() - 1)); }

/** periodic 1D noise over [0, W) -> [0,1], seamless at the wrap */
export function pnoise(seed: number, W: number, kmax = 10, falloff = 1.0) {
  const R = rng(seed);
  const ph = Array.from({ length: kmax + 1 }, () => R() * Math.PI * 2);
  const amp = Array.from({ length: kmax + 1 }, (_, k) => (k === 0 ? 0 : (0.6 + R() * 0.8) / Math.pow(k, falloff)));
  const norm = amp.reduce((a, b) => a + b, 0);
  return (x: number) => {
    let v = 0;
    for (let k = 1; k <= kmax; k++) v += amp[k] * Math.sin((2 * Math.PI * k * x) / W + ph[k]);
    return 0.5 + 0.5 * (v / norm);
  };
}

/** A canvas of w×h world units at K texels per unit, with its context pre-scaled. */
function surface(w: number, h: number, K: number): { cv: HTMLCanvasElement; x: CanvasRenderingContext2D } {
  const cv = tagRes(makeCanvas(w * K, h * K), K);
  const x = ctx2d(cv);
  x.scale(K, K);
  return { cv, x };
}

// ------------------------------------------------------------------ sky
export function renderSky(t: Theme, seed: number, w = 640, h = 360): HTMLCanvasElement {
  const K = bgRes();
  const { cv, x } = surface(w, h, K);
  const [c0, c1, c2] = t.sky.map(hexToRgb);
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(c0));
  g.addColorStop(0.3, rgba(mix(c0, c1, 0.6)));
  g.addColorStop(0.55, rgba(c1));
  g.addColorStop(0.82, rgba(mix(c1, c2, 0.7)));
  g.addColorStop(1, rgba(c2));
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // horizon glow
  const hg = x.createLinearGradient(0, h * 0.55, 0, h);
  hg.addColorStop(0, rgba(c2, 0)); hg.addColorStop(1, rgba(mix(c2, [255, 255, 255], 0.3), 0.35));
  x.fillStyle = hg; x.fillRect(0, h * 0.55, w, h * 0.45);
  const R = rng(seed + 1);
  if (t.stars) {
    const n = Math.floor(w * h * 0.0016 * t.stars);
    for (let i = 0; i < n; i++) {
      const sx = R() * w, sy = R() * h * 0.7;
      const a = (1 - sy / (h * 0.7)) * (0.4 + R() * 0.6);
      const big = R() < 0.08;
      const rr = big ? 0.75 : 0.32 + R() * 0.3;
      const sg = x.createRadialGradient(sx, sy, 0, sx, sy, rr * 3);
      sg.addColorStop(0, rgba([255, 250, 235], a)); sg.addColorStop(0.35, rgba([255, 250, 235], a * 0.5)); sg.addColorStop(1, rgba([255, 250, 235], 0));
      x.fillStyle = sg; x.fillRect(sx - rr * 3, sy - rr * 3, rr * 6, rr * 6);
      if (big) {
        // four-point twinkle
        x.strokeStyle = rgba([255, 250, 235], a * 0.6); x.lineWidth = 0.35; x.lineCap = 'round';
        x.beginPath(); x.moveTo(sx - 3, sy); x.lineTo(sx + 3, sy); x.moveTo(sx, sy - 3); x.lineTo(sx, sy + 3); x.stroke();
      }
    }
  }
  if (t.sun) {
    const sx = t.sun.x * w, sy = t.sun.y * h, r = t.sun.r;
    const sc = hexToRgb(t.sun.color);
    const moon = t.sun.kind === 'moon';
    const bl = x.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 7);
    bl.addColorStop(0, rgba(sc, moon ? 0.3 : 0.6));
    bl.addColorStop(0.25, rgba(sc, moon ? 0.12 : 0.22));
    bl.addColorStop(1, rgba(sc, 0));
    x.fillStyle = bl; x.fillRect(0, 0, w, h);
    if (t.sun.kind === 'eclipse') {
      const cg = x.createRadialGradient(sx, sy, r * 0.8, sx, sy, r * 1.5);
      cg.addColorStop(0, rgba(mix(sc, [255, 255, 255], 0.6), 1)); cg.addColorStop(1, rgba(sc, 0));
      x.fillStyle = cg; x.beginPath(); x.arc(sx, sy, r * 1.5, 0, Math.PI * 2); x.fill();
      x.fillStyle = rgba(mix(hexToRgb(t.sky[0]), [0, 0, 0], 0.25)); x.beginPath(); x.arc(sx + 0.8, sy - 0.6, r * 0.92, 0, Math.PI * 2); x.fill();
    } else {
      const dg = x.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
      dg.addColorStop(0, rgba(mix(sc, [255, 255, 255], 0.75)));
      dg.addColorStop(0.7, rgba(mix(sc, [255, 255, 255], 0.2)));
      dg.addColorStop(1, rgba(sc));
      x.fillStyle = dg; x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.fill();
      if (moon) {
        const Rm = rng(seed + 7);
        for (let i = 0; i < 5; i++) {
          const ang = Rm() * Math.PI * 2, d = Rm() * r * 0.6, cr = r * (0.1 + Rm() * 0.16);
          x.fillStyle = rgba(mix(sc, [150, 150, 180], 0.4), 0.55);
          x.beginPath(); x.arc(sx + Math.cos(ang) * d, sy + Math.sin(ang) * d, cr, 0, Math.PI * 2); x.fill();
        }
      }
    }
  }
  if (t.skyArt) ARCANE_SKIES[t.skyArt](x, w, h, t, seed);
  dither(cv);
  return cv;
}

/** Breaks up 8-bit banding in long, soft gradients with ±1.5 levels of blue-ish noise. */
function dither(cv: HTMLCanvasElement) {
  const x = ctx2d(cv);
  const img = x.getImageData(0, 0, cv.width, cv.height);
  const d = img.data;
  let h = 0x9e3779b9;
  for (let i = 0; i < d.length; i += 4) {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    const n = ((h >>> 0) / 4294967296 - 0.5) * 3;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ light shafts
/**
 * Screen-space light pass, drawn additively between the parallax and the
 * terrain: soft volumetric shafts fanning from the sun (or falling from above /
 * glowing up from below), plus a broad bloom around the source. Everything is
 * blurred, so it reads as air, never as geometry.
 */
export function renderRays(t: Theme, seed: number, w = 640, h = 360): HTMLCanvasElement | null {
  const L = t.rays;
  if (!L) return null;
  const K = 1.5; // heavily blurred: low texel density is invisible
  const { cv, x } = surface(w, h, K);
  const base = hexToRgb(L.color), c = base;
  const R = rng(seed + 77);
  const S = L.strength;
  let sx: number, sy: number;
  if (L.from === 'sun' && t.sun) { sx = t.sun.x * w; sy = t.sun.y * h; }
  else if (L.from === 'bottom') { sx = w / 2; sy = h * 1.3; }
  else { sx = w * (0.35 + R() * 0.3); sy = -h * 0.35; }
  x.filter = `blur(${(6 * K).toFixed(1)}px)`;
  if (L.from === 'bottom') {
    // heat glow rising from the ground + a few broad, slow plumes
    const g = x.createLinearGradient(0, h, 0, h * 0.35);
    g.addColorStop(0, rgba(c, 0.3 * S)); g.addColorStop(1, rgba(c, 0));
    x.fillStyle = g; x.fillRect(-20, 0, w + 40, h + 20);
    for (let i = 0; i < 5; i++) {
      const px = R() * w, r = 50 + R() * 70;
      const rg = x.createRadialGradient(px, h + 10, 0, px, h + 10, r * 1.6);
      rg.addColorStop(0, rgba(mix(c, [255, 220, 120], 0.4), 0.28 * S)); rg.addColorStop(1, rgba(c, 0));
      x.fillStyle = rg; x.fillRect(px - r * 2, h - r * 2, r * 4, r * 2 + 20);
    }
  } else {
    // bloom around the source
    const br = L.from === 'sun' ? 150 : 220;
    const bg = x.createRadialGradient(sx, sy, 0, sx, sy, br);
    bg.addColorStop(0, rgba(c, 0.32 * S)); bg.addColorStop(0.4, rgba(c, 0.1 * S)); bg.addColorStop(1, rgba(c, 0));
    x.fillStyle = bg; x.fillRect(sx - br, sy - br, br * 2, br * 2);
    const n = L.count ?? 7;
    for (let i = 0; i < n; i++) {
      // aim at a point on (or below) the ground line, spread across the view
      const tx = -w * 0.25 + (i + 0.2 + R() * 0.6) / n * w * 1.5, ty = h * (0.95 + R() * 0.3);
      const ang = Math.atan2(ty - sy, tx - sx);
      const len = Math.hypot(tx - sx, ty - sy) * (0.8 + R() * 0.35);
      const half = 0.018 + R() * 0.045;
      const a = (0.1 + R() * 0.12) * S;
      const c = L.spectrum ? hexToRgb(L.spectrum[i % L.spectrum.length]) : base;
      x.save();
      x.translate(sx, sy); x.rotate(ang);
      const g = x.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.12, rgba(c, a)); g.addColorStop(0.55, rgba(c, a * 0.55)); g.addColorStop(1, rgba(c, 0));
      x.fillStyle = g;
      x.beginPath(); x.moveTo(0, -2); x.lineTo(len, -Math.tan(half) * len); x.lineTo(len, Math.tan(half) * len); x.lineTo(0, 2); x.closePath(); x.fill();
      x.restore();
    }
  }
  x.filter = 'none';
  return cv;
}

// ------------------------------------------------------------------ clouds
export function renderClouds(t: Theme, seed: number, W = LAYER_W, H = 360): HTMLCanvasElement | null {
  if (!t.clouds) return null;
  const K = bgRes();
  const R = rng(seed + 2);
  const { cv, x } = surface(W, H, K);
  const col = hexToRgb(t.clouds.color), shade = hexToRgb(t.clouds.shade);
  const n = Math.round(4 + t.clouds.density * 8);
  for (let i = 0; i < n; i++) {
    const cx = R() * W, cy = H * t.clouds.y * (0.4 + R() * 1.1);
    const s = 0.6 + R() * 1.0;
    const puffs = 4 + Math.floor(R() * 4);
    const blobs: [number, number, number, number][] = [];
    for (let k = 0; k < puffs; k++) {
      const px = cx + (k - puffs / 2) * 9 * s + R() * 4;
      const py = cy - Math.sin((k / Math.max(1, puffs - 1)) * Math.PI) * 7 * s + R() * 2;
      blobs.push([px, py, (9 + R() * 6) * s, (6 + R() * 4) * s]);
    }
    const bottom = cy + 4 * s;
    for (const off of [-W, 0, W]) {
      // shadowed underside, then lit body, then sunny tops
      const draw = (dy: number, scale: number, fill: string | CanvasGradient) => {
        x.fillStyle = fill;
        x.beginPath();
        for (const [px, py, rx, ry] of blobs) { x.moveTo(px + off + rx * scale, py + dy); x.ellipse(px + off, py + dy, rx * scale, ry * scale, 0, 0, Math.PI * 2); }
        x.fill();
      };
      x.save();
      x.beginPath(); x.rect(off - W, 0, W * 3, bottom); x.clip();
      draw(0, 1, rgba(shade));
      const bodyG = x.createLinearGradient(0, cy - 14 * s, 0, bottom);
      bodyG.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.35))); bodyG.addColorStop(0.55, rgba(col)); bodyG.addColorStop(1, rgba(mix(col, shade, 0.65)));
      draw(-1.6 * s, 0.9, bodyG);
      draw(-3.2 * s, 0.55, rgba(mix(col, [255, 255, 255], 0.55), 0.55));
      x.restore();
      // flat, softly shaded base
      const bg = x.createLinearGradient(0, bottom - 3 * s, 0, bottom);
      bg.addColorStop(0, rgba(shade, 0)); bg.addColorStop(1, rgba(shade, 0.85));
      x.fillStyle = bg;
      const minX = Math.min(...blobs.map((b) => b[0] - b[2] * 0.7)), maxX = Math.max(...blobs.map((b) => b[0] + b[2] * 0.7));
      x.beginPath(); x.roundRect(minX + off, bottom - 3 * s, maxX - minX, 3 * s, 1.5 * s); x.fill();
    }
  }
  return cv;
}

// ------------------------------------------------------------------ layers
export interface LCtx { x: CanvasRenderingContext2D; W: number; H: number; top: number; col: RGB; acc: RGB; haze: RGB; light: RGB; li: number; R: Rng; L: Theme['layers'][number] }

/** Fills the region under a (periodic) top curve with the layer's hazed body + lit rim. */
export function silhouette(c: LCtx, topY: (x: number) => number, fill?: RGB, rim = true, bottom = c.H + 160) {
  const { x, W } = c;
  const col = fill ?? c.col;
  const step = 1.5;
  let minY = Infinity;
  x.beginPath();
  x.moveTo(-2, bottom);
  for (let px = -2; px <= W + 2; px += step) { const y = topY(((px % W) + W) % W); minY = Math.min(minY, y); x.lineTo(px, y); }
  x.lineTo(W + 2, bottom); x.closePath();
  const g = x.createLinearGradient(0, minY, 0, minY + 140);
  const hz = (1 - c.li * 0.25) * 0.22;
  g.addColorStop(0, rgba(mix(col, c.haze, 0.05))); g.addColorStop(1, rgba(mix(col, c.haze, 0.05 + hz)));
  x.fillStyle = g; x.fill();
  if (rim) {
    x.save(); x.clip();
    x.beginPath();
    for (let px = -2; px <= W + 2; px += step) { const y = topY(((px % W) + W) % W); if (px === -2) x.moveTo(px, y); else x.lineTo(px, y); }
    x.strokeStyle = rgba(c.light, 0.42); x.lineWidth = 2; x.stroke();
    x.strokeStyle = rgba(c.light, 0.18); x.lineWidth = 5; x.stroke();
    x.restore();
  }
}

/** Calls fn at x, x−W and x+W so shapes wrap seamlessly. */
export function wrap(W: number, fn: (dx: number) => void): void { fn(-W); fn(0); fn(W); }

export function renderLayer(t: Theme, li: number, seed: number, W = LAYER_W, H = 360): HTMLCanvasElement {
  const L = t.layers[li];
  const col = hexToRgb(L.color);
  const acc = L.accent ? hexToRgb(L.accent) : adjust(col, 0.12);
  const haze = hexToRgb(t.haze);
  const light = hexToRgb(t.light);
  const R = rng(seed + 31 * (li + 1));
  const top = H - L.height * H;              // highest silhouette point
  if (L.kind === 'canopy') return renderCanopy(t, li, seed, W, H);
  // the nearer wild layers carry fine painted detail: give them sprite resolution
  const K = li > 0 && L.kind in WILD_LAYERS ? Math.min(4, artRes()) : bgRes();
  const { cv, x } = surface(W, H + 160, K);
  const c: LCtx = { x, W, H: H + 160, top, col, acc, haze, light, li, R, L };
  switch (L.kind) {
    case 'hills': {
      const n = pnoise(seed + li, W, 6, 1.2);
      const ty = (px: number) => top + (1 - n(px)) * L.height * H * 0.8;
      silhouette(c, ty);
      if (L.detail === 'trees') {
        for (let i = 0; i < 26; i++) {
          const px = R() * W, y = ty(px);
          const rr = 3 + R() * 5;
          wrap(W, (dx) => {
            const tg = x.createRadialGradient(px + dx - rr * 0.4, y - rr * 1.1, rr * 0.1, px + dx, y - rr * 0.6, rr * 1.05);
            tg.addColorStop(0, rgba(mix(acc, light, 0.3))); tg.addColorStop(0.6, rgba(mix(col, acc, 0.45))); tg.addColorStop(1, rgba(adjust(mix(col, acc, 0.3), -0.05)));
            x.fillStyle = tg; x.beginPath(); x.arc(px + dx, y - rr * 0.6, rr, 0, Math.PI * 2); x.fill();
          });
        }
      }
      break;
    }
    case 'pines': {
      const n = pnoise(seed + li, W, 5, 1.0);
      const base = (px: number) => top + L.height * H * 0.55 + (1 - n(px)) * 20;
      silhouette(c, base, col, false);
      const count = 46 + li * 10;
      for (let i = 0; i < count; i++) {
        const px = R() * W, h = L.height * H * (0.45 + R() * 0.55), b = top + L.height * H * 0.6 + (1 - n(px)) * 20;
        const w = h * (0.28 + R() * 0.08);
        wrap(W, (dx) => pine(x, px + dx, b, w, h, col, acc, light, L.detail === 'snowy', haze));
      }
      break;
    }
    case 'skyline': case 'houses': {
      if (L.kind === 'houses') houses(c, seed); else skyline(c, seed);
      break;
    }
    case 'dunes': case 'mesas': {
      const n = pnoise(seed + li, W, L.kind === 'dunes' ? 4 : 8, L.kind === 'dunes' ? 1.6 : 0.6);
      const v = (px: number) => { let k = n(px); if (L.kind === 'mesas') k = k > 0.55 ? 0.85 + (k - 0.55) * 0.1 : k * 0.9; return k; };
      const ty = (px: number) => top + (1 - v(px)) * L.height * H * 0.9;
      silhouette(c, ty);
      if (L.kind === 'dunes') {
        // sunlit windward faces
        x.save();
        x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 1.5) x.lineTo(px, ty(((px % W) + W) % W)); x.lineTo(W + 2, c.H); x.closePath(); x.clip();
        for (let px = 0; px < W; px += 1.5) {
          const sl = n(px + 1) - n(px - 1);
          if (sl > 0) { const y = ty(px); const g = x.createLinearGradient(0, y, 0, y + 40); g.addColorStop(0, rgba(mix(col, acc, 0.65), 0.9)); g.addColorStop(1, rgba(mix(col, acc, 0.65), 0)); x.fillStyle = g; x.fillRect(px - 0.1, y, 1.7, 40); }
        }
        x.restore();
      } else {
        // mesas: banded sandstone strata, sunlit west faces, shadowed east faces and erosion gullies
        x.save();
        x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 1.5) x.lineTo(px, ty(((px % W) + W) % W)); x.lineTo(W + 2, c.H); x.closePath(); x.clip();
        const warm = mix(col, [205, 110, 80], 0.28), pale = mix(col, light, 0.22);
        let yb = top + 2, band = 0;
        while (yb < c.H) {
          const th = 3 + R() * 7, ph = R() * 10, tone = band % 3 === 0 ? warm : band % 3 === 1 ? pale : col;
          x.fillStyle = rgba(tone, 0.8);
          x.beginPath(); x.moveTo(0, yb);
          for (let px = 0; px <= W; px += 6) x.lineTo(px, yb + Math.sin(px * (Math.PI * 8 / W) + ph) * 0.9);
          x.lineTo(W, yb + th); for (let px = W; px >= 0; px -= 6) x.lineTo(px, yb + th + Math.sin(px * (Math.PI * 8 / W) + ph + 1) * 0.9);
          x.closePath(); x.fill();
          yb += th; band++;
        }
        for (let px = 0; px < W; px += 1.5) {
          const sl = v(px + 2) - v(px - 2);
          const y = ty(px);
          if (sl < -0.004) { x.fillStyle = rgba(adjust(col, -0.12, 0.05, 10), Math.min(0.55, -sl * 20)); x.fillRect(px, y, 1.6, c.H - y); }
          else if (sl > 0.004) { x.fillStyle = rgba(light, Math.min(0.3, sl * 10)); x.fillRect(px, y, 1.6, 40); }
        }
        x.strokeStyle = rgba(adjust(col, -0.1, 0.04, 8), 0.35); x.lineWidth = 0.7; x.lineCap = 'round';
        for (let i = 0; i < 40; i++) {
          const px = R() * W, y = ty(px) + 2, len = 10 + R() * 40;
          x.beginPath(); x.moveTo(px, y); x.bezierCurveTo(px + 1, y + len * 0.3, px - 1, y + len * 0.7, px + 0.5, y + len); x.stroke();
        }
        x.restore();
      }
      if (L.detail === 'cacti') for (let i = 0; i < 10; i++) {
        const px = R() * W, y0 = ty(px);
        const h = 10 + R() * 12, cc = rgba(adjust(col, -0.14, 0, 40));
        wrap(W, (dx) => {
          x.strokeStyle = cc; x.lineCap = 'round'; x.lineJoin = 'round';
          x.lineWidth = 3; x.beginPath(); x.moveTo(px + dx + 1.5, y0 + 2); x.lineTo(px + dx + 1.5, y0 - h); x.stroke();
          x.lineWidth = 2; x.beginPath(); x.moveTo(px + dx + 1.5, y0 - h * 0.55); x.lineTo(px + dx - 2.5, y0 - h * 0.55); x.lineTo(px + dx - 2.5, y0 - h * 0.8); x.stroke();
          x.beginPath(); x.moveTo(px + dx + 1.5, y0 - h * 0.45); x.lineTo(px + dx + 5.5, y0 - h * 0.45); x.lineTo(px + dx + 5.5, y0 - h * 0.72); x.stroke();
        });
      }
      break;
    }
    case 'peaks': {
      const n = pnoise(seed + li, W, 12, 0.85);
      const ty = (px: number) => { const v = Math.min(1, Math.max(0, (n(px) - 0.22) / 0.58)); return top + (1 - Math.pow(v, 1.25)) * L.height * H * 0.95; };
      silhouette(c, ty, col, false);
      // faceted shading: shadowed faces + snow caps
      const snowLine = (px: number) => top + L.height * H * 0.35 + Math.sin(px * 0.3) * 3;
      x.save();
      x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 1.5) x.lineTo(px, ty(((px % W) + W) % W)); x.lineTo(W + 2, c.H); x.closePath(); x.clip();
      for (let px = 0; px < W; px += 1.5) {
        const sl = n(px + 1) - n(px - 1);
        const y0 = ty(px);
        if (sl <= 0) { x.fillStyle = rgba(adjust(col, -0.07, 0.02, 8), 0.9); x.fillRect(px, y0, 1.6, c.H); }
        const sy = snowLine(px);
        if (y0 < sy) {
          const g = x.createLinearGradient(0, y0, 0, Math.min(sy, y0 + 14));
          const sc = sl > 0 ? acc : mix(acc, col, 0.35);
          g.addColorStop(0, rgba(sc)); g.addColorStop(0.8, rgba(sc, 0.95)); g.addColorStop(1, rgba(sc, 0));
          x.fillStyle = g; x.fillRect(px, y0, 1.6, Math.min(sy, y0 + 14) - y0);
        }
      }
      const hz = x.createLinearGradient(0, top, 0, c.H);
      hz.addColorStop(0, rgba(haze, 0)); hz.addColorStop(1, rgba(haze, 0.28));
      x.fillStyle = hz; x.fillRect(0, 0, W, c.H);
      x.restore();
      break;
    }
    case 'volcano': {
      const n = pnoise(seed + li, W, 6, 1.2);
      const cones = [W * 0.3, W * 0.78];
      const ty = (px: number) => {
        let v = n(px) * 0.35;
        for (const cc of cones) {
          const d = Math.min(Math.abs(px - cc), W - Math.abs(px - cc)) / (W * 0.22);
          v = Math.max(v, Math.max(0, 1 - d) * (d < 0.12 ? 0.92 : 1));
        }
        return top + (1 - v) * L.height * H;
      };
      silhouette(c, ty);
      {
        // faceted slopes + lava light glowing up from below
        x.save();
        x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 1.5) x.lineTo(px, ty(((px % W) + W) % W)); x.lineTo(W + 2, c.H); x.closePath(); x.clip();
        for (let px = 0; px < W; px += 1.5) {
          const sl = ty(px + 1.5) - ty(px - 1.5), y = ty(px);
          if (sl < -0.3) { const g = x.createLinearGradient(0, y, 0, y + 60); g.addColorStop(0, rgba(mix(col, acc, 0.25), 0.7)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(px, y, 1.6, 60); }
          else if (sl > 0.3) { x.fillStyle = rgba(adjust(col, -0.06, 0, 8), 0.6); x.fillRect(px, y, 1.6, c.H - y); }
        }
        const lg = x.createLinearGradient(0, H * 0.6, 0, H);
        lg.addColorStop(0, rgba(acc, 0)); lg.addColorStop(1, rgba(acc, 0.35));
        x.fillStyle = lg; x.fillRect(0, H * 0.6, W, c.H);
        x.restore();
      }
      for (const cc of cones) {
        let lx = cc, ly = top + L.height * H * 0.1;
        const pts: [number, number][] = [[lx, ly]];
        for (let k = 0; k < 18; k++) { ly += 5; lx += (R() - 0.5) * 11 + (k % 4 < 2 ? 2 : -2); pts.push([lx, ly]); }
        x.save();
        x.shadowColor = rgba(acc, 0.9); x.shadowBlur = 6 * K;
        x.strokeStyle = rgba(acc); x.lineWidth = 1.6; x.lineCap = 'round'; x.lineJoin = 'round';
        x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
        x.restore();
        x.strokeStyle = rgba(mix(acc, [255, 230, 120], 0.5)); x.lineWidth = 0.6;
        x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
      }
      break;
    }
    case 'spires': {
      const n = pnoise(seed + li, W, 5, 1);
      silhouette(c, (px) => top + L.height * H * 0.7 + (1 - n(px)) * 18, col, false);
      for (let i = 0; i < 22; i++) {
        const px = R() * W, h = L.height * H * (0.35 + R() * 0.65), base = top + L.height * H * 0.72 + (1 - n(px)) * 18;
        const w = 4 + R() * 9;
        const lean = (R() - 0.5) * 0.25;
        wrap(W, (dx) => {
          const tipX = px + dx + h * lean, tipY = base - h;
          x.beginPath(); x.moveTo(px + dx - w, base + 2); x.quadraticCurveTo(px + dx - w * 0.3 + h * lean * 0.5, base - h * 0.5, tipX, tipY);
          x.quadraticCurveTo(px + dx + w * 0.3 + h * lean * 0.5, base - h * 0.5, px + dx + w, base + 2); x.closePath();
          const g = x.createLinearGradient(px + dx - w, 0, px + dx + w, 0);
          g.addColorStop(0, rgba(mix(col, acc, 0.35))); g.addColorStop(0.3, rgba(col)); g.addColorStop(1, rgba(adjust(col, -0.05)));
          x.fillStyle = g; x.fill();
          x.strokeStyle = rgba(mix(acc, col, 0.4), 0.7); x.lineWidth = 0.6;
          x.beginPath(); x.moveTo(tipX, tipY + h * 0.4); x.bezierCurveTo(tipX + 1, tipY + h * 0.55, tipX - 1, tipY + h * 0.7, tipX + 0.5, tipY + h); x.stroke();
          glowDot(x, tipX, tipY, 1.3, acc);
        });
      }
      break;
    }
    case 'columns': {
      const n = pnoise(seed + li, W, 4, 1);
      silhouette(c, (px) => top + L.height * H * 0.78 + (1 - n(px)) * 10, col, false);
      let px = R() * 20;
      while (px < W - 10) {
        const h = L.height * H * (0.4 + R() * 0.6), cw = 7 + R() * 5;
        const base = top + L.height * H * 0.8;
        const broken = R() < 0.5;
        const arch = R() < 0.35 && px + cw + 30 < W;
        const sparks = L.accent && R() < 0.5 ? Array.from({ length: 14 }, () => [R() * cw, R() * h] as [number, number]) : [];
        const X0 = px;
        wrap(W, (dx) => {
          const l = X0 + dx;
          x.beginPath(); x.moveTo(l, base);
          if (broken) { for (let i = 0; i <= cw; i += 1) x.lineTo(l + i, base - h + Math.abs(Math.sin(i * 1.7)) * 6); }
          else { x.lineTo(l, base - h); x.lineTo(l + cw, base - h); }
          x.lineTo(l + cw, base); x.closePath();
          const g = x.createLinearGradient(l, 0, l + cw, 0);
          g.addColorStop(0, rgba(mix(col, light, 0.25))); g.addColorStop(0.25, rgba(col)); g.addColorStop(1, rgba(adjust(col, -0.06)));
          x.fillStyle = g; x.fill();
          x.strokeStyle = rgba(adjust(col, -0.05), 0.8); x.lineWidth = 0.5;
          for (let i = 3; i < cw - 1; i += 3) { x.beginPath(); x.moveTo(l + i, base - h + (broken ? 6 : 1)); x.lineTo(l + i, base); x.stroke(); }
          if (!broken) { x.fillStyle = rgba(col); x.beginPath(); x.roundRect(l - 2, base - h - 3, cw + 4, 3, 0.8); x.fill(); }
          if (arch) {
            x.strokeStyle = rgba(col); x.lineWidth = 5;
            x.beginPath(); x.moveTo(l + cw, base - h + 8.5); x.quadraticCurveTo(l + cw + 13, base - h - 11, l + cw + 26, base - h + 8.5); x.stroke();
          }
          for (const [sx, sy] of sparks) glowDot(x, l + sx, base - sy, 0.6, hexToRgb(L.accent!));
        });
        if (arch) px += 26;
        px += cw + 14 + R() * 30;
      }
      break;
    }
    case 'islands': {
      // floating islands: grassy top, a jagged rock keel lit from the left, roots, and the odd waterfall
      const count = 5;
      for (let i = 0; i < count; i++) {
        const cx = (i + R() * 0.5) * (W / count), cy = H * (0.25 + R() * 0.45), w = 30 + R() * 50, h = 18 + R() * 26;
        const keel: [number, number][] = [];
        const nk = 9;
        for (let k = 0; k <= nk; k++) {
          const t2 = k / nk, ex = -w / 2 + t2 * w;
          const f = Math.sin(t2 * Math.PI);
          keel.push([ex + (R() - 0.5) * 3, h * Math.pow(f, 0.8) * (0.75 + R() * 0.3) + 2]);
        }
        const roots = Array.from({ length: 3 + Math.floor(R() * 4) }, () => [(R() - 0.5) * w * 0.6, 4 + R() * 10] as [number, number]);
        const tree = R() < 0.7 ? { tx: (R() - 0.5) * w * 0.5, tr: 4 + R() * 3 } : null;
        const fall = R() < 0.35 ? { fx: (R() - 0.5) * w * 0.4, len: 30 + R() * 50 } : null;
        const rock = mix(col, [120, 110, 140], 0.25);
        wrapSpan(W, cx - w / 2 - 4, w + 8, (dx) => {
          const X = cx + dx;
          if (fall) {
            const fg = x.createLinearGradient(0, cy, 0, cy + fall.len);
            fg.addColorStop(0, rgba(mix(haze, [255, 255, 255], 0.6), 0.75)); fg.addColorStop(1, rgba(haze, 0));
            x.fillStyle = fg; x.fillRect(X + fall.fx - 1.2, cy + 1, 2.4, fall.len);
          }
          x.beginPath(); x.moveTo(X - w / 2, cy);
          for (const [ex, ey] of keel) x.lineTo(X + ex, cy + ey);
          x.lineTo(X + w / 2, cy); x.closePath();
          const g = x.createLinearGradient(X - w / 2, 0, X + w / 2, 0);
          g.addColorStop(0, rgba(mix(rock, light, 0.25))); g.addColorStop(0.45, rgba(rock)); g.addColorStop(1, rgba(adjust(rock, -0.1, 0.04, 8)));
          x.fillStyle = g; x.fill();
          x.save(); x.clip();
          const vg = x.createLinearGradient(0, cy, 0, cy + h);
          vg.addColorStop(0, rgba(adjust(rock, -0.08), 0.35)); vg.addColorStop(0.3, rgba(rock, 0)); vg.addColorStop(1, rgba(mix(rock, haze, 0.3), 0.5));
          x.fillStyle = vg; x.fillRect(X - w / 2, cy, w, h + 4);
          x.strokeStyle = rgba(adjust(rock, -0.12), 0.4); x.lineWidth = 0.5;
          for (const [ex, ey] of keel) { x.beginPath(); x.moveTo(X + ex, cy + 2); x.lineTo(X + ex * 0.8, cy + ey * 0.9); x.stroke(); }
          x.restore();
          x.strokeStyle = rgba(mix(acc, col, 0.4), 0.85); x.lineWidth = 0.6; x.lineCap = 'round';
          for (const [rx, rl] of roots) { x.beginPath(); x.moveTo(X + rx, cy + 2); x.quadraticCurveTo(X + rx + 1.5, cy + rl * 0.6, X + rx - 0.5, cy + rl + 3); x.stroke(); }
          // grassy top with a lit rim and a soft overhang
          const tg = x.createLinearGradient(0, cy - 2, 0, cy + 3);
          tg.addColorStop(0, rgba(mix(acc, light, 0.35))); tg.addColorStop(1, rgba(adjust(acc, -0.08)));
          x.fillStyle = tg; x.beginPath(); x.ellipse(X, cy + 0.4, w / 2 + 1, 2.8, 0, 0, Math.PI * 2); x.fill();
          if (tree) {
            x.fillStyle = rgba(adjust(rock, -0.15)); x.fillRect(X + tree.tx - 0.8, cy - 5, 1.6, 5.5);
            const cg = x.createRadialGradient(X + tree.tx - tree.tr * 0.35, cy - 7 - tree.tr * 0.4, 0, X + tree.tx, cy - 7, tree.tr);
            cg.addColorStop(0, rgba(mix(acc, light, 0.4))); cg.addColorStop(1, rgba(adjust(acc, -0.1)));
            x.fillStyle = cg; x.beginPath(); x.arc(X + tree.tx, cy - 7, tree.tr, 0, Math.PI * 2); x.fill();
          }
        });
      }
      break;
    }
    case 'cloudsea': {
      const n = pnoise(seed + li, W, 14, 0.7);
      const ty = (px: number) => H - L.height * H * 0.5 - n(px) * 22;
      x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 1.5) x.lineTo(px, ty(((px % W) + W) % W)); x.lineTo(W + 2, c.H); x.closePath();
      const g = x.createLinearGradient(0, H - L.height * H * 0.5 - 22, 0, H);
      g.addColorStop(0, rgba(col)); g.addColorStop(1, rgba(mix(col, acc, 0.8)));
      x.fillStyle = g; x.fill();
      // puffy crests
      for (let px = 0; px < W; px += 9) {
        const y = ty(px);
        wrap(W, (dx) => {
          const pg = x.createRadialGradient(px + dx - 2, y + 1, 0, px + dx, y + 4, 9);
          pg.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.45), 0.85)); pg.addColorStop(1, rgba(col, 0));
          x.fillStyle = pg; x.beginPath(); x.arc(px + dx, y + 4, 9, 0, Math.PI * 2); x.fill();
        });
      }
      break;
    }
    case 'palace': {
      const base = H - 6;
      silhouette(c, () => base - 14, col, false);
      let px = 10;
      while (px < W - 30) {
        const tw = 12 + R() * 16, th = L.height * H * (0.4 + R() * 0.6);
        const y0 = base - th;
        const dome = R() < 0.5;
        const wins: [number, number][] = [];
        for (let wy = y0 + 8; wy < base - 8; wy += 12) for (let wx = px + 3; wx < px + tw * 0.8 - 3; wx += 5) if (R() < 0.3) wins.push([wx - px, wy]);
        const wl: Win[] = wins.map(([wx, wy]) => ({ x: wx, y: wy, w: 1.8, h: 3.6, c: windowColor(R, acc), lit: R() < 0.75, arch: true }));
        const X0 = px;
        wrap(W, (dx) => {
          const l = X0 + dx;
          const g = x.createLinearGradient(l, 0, l + tw, 0);
          g.addColorStop(0, rgba(mix(col, light, 0.25))); g.addColorStop(0.2, rgba(col)); g.addColorStop(1, rgba(adjust(col, -0.05)));
          x.fillStyle = g;
          x.fillRect(l, y0, tw, th + 2);
          x.beginPath();
          if (dome) { x.ellipse(l + tw / 2, y0 + 0.5, tw / 2, tw * 0.55, 0, Math.PI, 0); }
          else { x.moveTo(l, y0 + 0.5); x.lineTo(l + tw / 2, y0 - tw * 1.6); x.lineTo(l + tw, y0 + 0.5); }
          x.closePath(); x.fill();
          x.strokeStyle = rgba(acc, 0.9); x.lineWidth = 0.8;
          if (dome) { x.beginPath(); x.moveTo(l + tw / 2, y0 - tw * 0.55); x.lineTo(l + tw / 2, y0 - tw * 0.55 - 6); x.stroke(); glowDot(x, l + tw / 2, y0 - tw * 0.55 - 6.5, 1, acc); }
          else glowDot(x, l + tw / 2, y0 - tw * 1.6 - 0.5, 1, acc);
          // receding side face, storey ledges with gilded trim, glowing arched windows
          x.fillStyle = rgba(adjust(col, -0.07, 0.03, 6)); x.fillRect(l + tw * 0.8, y0, tw * 0.2, th + 2);
          for (let ly = y0 + 14; ly < base - 6; ly += 24) {
            x.fillStyle = rgba(mix(col, light, 0.3)); x.fillRect(l - 0.5, ly, tw + 1, 0.9);
            x.fillStyle = rgba(acc, 0.35); x.fillRect(l - 0.5, ly + 0.9, tw + 1, 0.4);
          }
          paintWindows(x, wl, l, col, 0.2);
        });
        px += tw + 8 + R() * 24;
      }
      break;
    }
    default: {
      const extra = (WILD_LAYERS as Record<string, (c: LCtx, seed: number) => void>)[L.kind] ?? (ARCANE_LAYERS as Record<string, (c: LCtx, seed: number) => void>)[L.kind];
      extra?.(c, seed);
    }
  }
  return atmosphere(cv, t, li, H);
}

// ------------------------------------------------------------------ city
type Win = { x: number; y: number; w: number; h: number; c: RGB; lit: boolean; arch?: boolean };

/** Draws `fn(dx)` at the wrap offsets where a span [l, l+w] is visible. */
export function wrapSpan(W: number, l: number, w: number, fn: (dx: number) => void) {
  for (const dx of [-W, 0, W]) if (l + dx + w > -4 && l + dx < W + 4) fn(dx);
}

function windowColor(R: Rng, acc: RGB): RGB {
  const v = R();
  if (v < 0.12) return mix(acc, [190, 215, 255], 0.55);          // cool lamp
  if (v < 0.3) return mix(acc, [255, 150, 90], 0.35);            // deep amber
  return mix(acc, [255, 250, 225], R() * 0.4);
}

/** Lit windows: soft bloom first, then a warm pane with a brighter top. Unlit: a faint recessed pane. */
function paintWindows(x: CanvasRenderingContext2D, wins: Win[], dx: number, body: RGB, glowA: number) {
  for (const w of wins) {
    if (!w.lit) continue;
    const cx = w.x + dx + w.w / 2, cy = w.y + w.h / 2, r = Math.max(w.w, w.h) * 1.9;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, rgba(w.c, glowA)); g.addColorStop(1, rgba(w.c, 0));
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  for (const w of wins) {
    const X = w.x + dx;
    x.beginPath();
    if (w.arch) x.roundRect(X, w.y, w.w, w.h, [w.w / 2, w.w / 2, 0.25, 0.25]);
    else x.roundRect(X, w.y, w.w, w.h, Math.min(w.w, w.h) * 0.22);
    if (w.lit) {
      const g = x.createLinearGradient(0, w.y, 0, w.y + w.h);
      g.addColorStop(0, rgba(mix(w.c, [255, 255, 240], 0.45))); g.addColorStop(1, rgba(mix(w.c, body, 0.18)));
      x.fillStyle = g; x.fill();
    } else { x.fillStyle = rgba(mix(body, [10, 8, 24], 0.32), 0.55); x.fill(); }
  }
}

/** Distant city: two rows of towers with 3/4 side faces, cornices, setbacks, domes and spires. */
function skyline(c: LCtx, seed: number) {
  const { x, W, R, col, acc, haze, light, li } = c;
  const H0 = c.H - 160, ground = H0 - 4;
  const far = li === 0;
  const hmax = c.L.height * H0;
  // ---- back row: low, hazy rooftops that fill the gaps (depth without detail)
  {
    const bcol = mix(col, haze, 0.32);
    let bx = -R() * 10;
    const shapes: [number, number, number, number][] = [];
    while (bx < W) { const bw = 10 + R() * 22, bh = hmax * (0.25 + R() * 0.4); shapes.push([bx, bw, bh, R()]); bx += bw * (0.7 + R() * 0.4); }
    for (const [l0, bw, bh, k] of shapes) wrapSpan(W, l0, bw, (dx) => {
      const l = l0 + dx;
      x.fillStyle = rgba(bcol);
      x.beginPath();
      if (k < 0.2) { x.moveTo(l, ground + 4); x.lineTo(l, ground - bh); x.lineTo(l + bw / 2, ground - bh - bw * 0.35); x.lineTo(l + bw, ground - bh); x.lineTo(l + bw, ground + 4); }
      else if (k < 0.32) { x.moveTo(l, ground + 4); x.lineTo(l, ground - bh); x.ellipse(l + bw / 2, ground - bh, bw / 2, bw * 0.3, 0, Math.PI, 0); x.lineTo(l + bw, ground + 4); }
      else x.rect(l, ground - bh, bw, bh + 4);
      x.fill();
    });
  }
  // ---- front row
  let bx = 0;
  while (bx < W) {
    const bw = 13 + R() * 26;
    const bh = hmax * (0.38 + R() * 0.62);
    const y0 = ground - bh;
    const sw = Math.min(5, bw * 0.2);                 // shaded side face (light comes from the left)
    const roof = R();
    const kind = roof < 0.16 ? 'spire' : roof < 0.3 ? 'dome' : roof < 0.5 ? 'setback' : roof < 0.62 ? 'gable' : 'flat';
    const antenna = kind === 'flat' && R() < 0.35;
    const tank = kind === 'flat' && !antenna && R() < 0.3;
    const setW = bw * (0.45 + R() * 0.2), setH = Math.min(bh * 0.2, 10 + R() * 12);
    const wins: Win[] = [];
    const ww = far ? 0.9 : 1.25, wh = far ? 1.5 : 2.1, sx = far ? 2.6 : 3.2, sy = far ? 3.4 : 4.4;
    const cols = Math.max(1, Math.floor((bw - sw - 3) / sx));
    const inset = (bw - sw - (cols - 1) * sx - ww) / 2;
    for (let wy = y0 + 4.5; wy < ground - 5; wy += sy) {
      const floorLit = R() < (far ? 0.3 : 0.38);
      for (let k = 0; k < cols; k++) {
        const lit = floorLit ? R() < 0.72 : R() < 0.07;
        if (!lit && far) continue;
        wins.push({ x: bx + inset + k * sx, y: wy, w: ww, h: wh, c: windowColor(R, acc), lit });
      }
    }
    const X0 = bx;
    const front = mix(col, light, 0.03), side = mix(adjust(col, -0.07, 0.03, 6), haze, 0.04);
    wrapSpan(W, X0, bw + 2, (dx) => {
      const l = X0 + dx, fr = l + bw - sw;
      // side face (receding) — slightly offset upward for a hint of perspective
      x.fillStyle = rgba(side);
      x.beginPath(); x.moveTo(fr, y0); x.lineTo(l + bw, y0 + 1.2); x.lineTo(l + bw, ground + 4); x.lineTo(fr, ground + 4); x.closePath(); x.fill();
      // front face with a soft lit left edge
      const g = x.createLinearGradient(l, 0, fr, 0);
      g.addColorStop(0, rgba(mix(front, light, 0.2))); g.addColorStop(0.18, rgba(front)); g.addColorStop(1, rgba(adjust(front, -0.025)));
      x.fillStyle = g; x.fillRect(l, y0, bw - sw, ground - y0 + 4);
      // roof forms
      x.fillStyle = rgba(front);
      if (kind === 'setback') {
        const sl = l + (bw - sw - setW) / 2;
        const g2 = x.createLinearGradient(sl, 0, sl + setW, 0);
        g2.addColorStop(0, rgba(mix(front, light, 0.16))); g2.addColorStop(0.25, rgba(front)); g2.addColorStop(1, rgba(adjust(front, -0.03)));
        x.fillStyle = g2; x.fillRect(sl, y0 - setH, setW, setH + 0.5);
        x.fillStyle = rgba(side); x.fillRect(sl + setW, y0 - setH + 0.8, Math.min(2.5, setW * 0.2), setH);
        x.fillStyle = rgba(mix(front, light, 0.28)); x.fillRect(sl - 0.6, y0 - setH - 1, setW + 1.2, 1);
      } else if (kind === 'spire') {
        const cx = l + (bw - sw) / 2, sh = bw * 1.3 + 6;
        const g3 = x.createLinearGradient(cx - bw * 0.3, 0, cx + bw * 0.3, 0);
        g3.addColorStop(0, rgba(mix(front, light, 0.22))); g3.addColorStop(0.5, rgba(front)); g3.addColorStop(1, rgba(side));
        x.fillStyle = g3;
        x.beginPath(); x.moveTo(cx - (bw - sw) * 0.32, y0 + 0.5); x.lineTo(cx, y0 - sh); x.lineTo(cx + (bw - sw) * 0.32, y0 + 0.5); x.closePath(); x.fill();
        glowDot(x, cx, y0 - sh, far ? 0.7 : 0.9, acc);
      } else if (kind === 'dome') {
        const cx = l + (bw - sw) / 2, rx = (bw - sw) * 0.42;
        const g4 = x.createRadialGradient(cx - rx * 0.4, y0 - rx * 0.5, 0, cx, y0, rx * 1.1);
        g4.addColorStop(0, rgba(mix(front, light, 0.3))); g4.addColorStop(0.6, rgba(front)); g4.addColorStop(1, rgba(side));
        x.fillStyle = g4; x.beginPath(); x.ellipse(cx, y0 + 0.5, rx, rx * 0.9, 0, Math.PI, 0); x.closePath(); x.fill();
        x.strokeStyle = rgba(front); x.lineWidth = 0.6; x.beginPath(); x.moveTo(cx, y0 - rx * 0.9); x.lineTo(cx, y0 - rx * 0.9 - 4); x.stroke();
        glowDot(x, cx, y0 - rx * 0.9 - 4.3, 0.6, acc);
      } else if (kind === 'gable') {
        x.beginPath(); x.moveTo(l - 0.5, y0 + 0.5); x.lineTo(l + (bw - sw) / 2, y0 - (bw - sw) * 0.42); x.lineTo(fr + 0.5, y0 + 0.5); x.closePath(); x.fill();
        x.fillStyle = rgba(side); x.beginPath(); x.moveTo(l + (bw - sw) / 2, y0 - (bw - sw) * 0.42); x.lineTo(l + bw, y0 + 1.2); x.lineTo(fr, y0 + 0.5); x.closePath(); x.fill();
      }
      if (kind !== 'gable' && kind !== 'spire') {
        // cornice: lit ledge + a soft shadow beneath
        x.fillStyle = rgba(mix(front, light, 0.3)); x.fillRect(l - 0.6, y0 - 0.4, bw - sw + 1.2, 1.1);
        const sg = x.createLinearGradient(0, y0 + 0.7, 0, y0 + 3);
        sg.addColorStop(0, rgba(adjust(front, -0.08), 0.6)); sg.addColorStop(1, rgba(front, 0));
        x.fillStyle = sg; x.fillRect(l, y0 + 0.7, bw - sw, 2.3);
      }
      if (antenna) {
        const ax = l + (bw - sw) * 0.65;
        x.strokeStyle = rgba(front); x.lineWidth = 0.6; x.beginPath(); x.moveTo(ax, y0); x.lineTo(ax, y0 - 9); x.stroke();
        glowDot(x, ax, y0 - 9.3, 0.7, [255, 110, 90]);
      }
      if (tank) {
        const tx = l + (bw - sw) * 0.3;
        x.fillStyle = rgba(front);
        x.fillRect(tx - 0.3, y0 - 3, 0.5, 3); x.fillRect(tx + 3.2, y0 - 3, 0.5, 3);
        x.beginPath(); x.roundRect(tx - 0.6, y0 - 7.5, 4.6, 4.6, [2, 2, 0.4, 0.4]); x.fill();
      }
      // faint vertical piers on the front face give it structure
      if (!far && bw > 20) {
        x.fillStyle = rgba(adjust(front, -0.04), 0.5);
        for (let k = 1; k < cols; k += 2) x.fillRect(l + inset + k * sx - (sx - ww) / 2 - 0.25, y0 + 3, 0.5, ground - y0);
      }
      paintWindows(x, wins, dx, front, far ? 0.12 : 0.16);
    });
    bx += bw + (R() < 0.25 ? 2 + R() * 8 : -1);
  }
}

/** Near townhouses: tiled roofs with eaves, timber framing, arched glowing windows, chimneys with smoke,
 *  shop doors and festoon lights strung between the gables. */
function houses(c: LCtx, seed: number) {
  const { x, W, R, col, acc, haze, light } = c;
  const H0 = c.H - 160, ground = H0 - 4;
  const hmax = c.L.height * H0;
  const roofCols: RGB[] = [mix(col, [150, 70, 80], 0.32), mix(col, [70, 90, 150], 0.3), mix(col, [120, 80, 140], 0.3), mix(col, [90, 110, 100], 0.25)];
  const wall = mix(col, light, 0.06), wallDark = adjust(col, -0.05, 0.02, 6);
  const peaks: [number, number][] = [];
  let bx = -R() * 8;
  const list: { l: number; bw: number; y0: number; pitch: number; roof: RGB; chim: number; tower: boolean; wins: Win[]; door: number; smoke: [number, number, number][] }[] = [];
  while (bx < W) {
    const tower = R() < 0.14;
    const bw = tower ? 16 + R() * 8 : 28 + R() * 24;
    const bh = tower ? hmax * (0.75 + R() * 0.25) : hmax * (0.34 + R() * 0.42);
    const y0 = ground - bh;
    const pitch = tower ? bw * 1.1 : bw * (0.32 + R() * 0.16);
    const wins: Win[] = [];
    const floors = Math.max(1, Math.floor((bh - 8) / 11));
    const per = tower ? 1 : Math.max(1, Math.floor((bw - 6) / 9));
    for (let f = 0; f < floors; f++) {
      const wy = y0 + 4 + f * 11;
      if (wy > ground - 13) break;
      const floorLit = R() < 0.32;
      for (let k = 0; k < per; k++) {
        const wx = bx + (bw - (per - 1) * 9 - 3.2) / 2 + k * 9;
        wins.push({ x: wx, y: wy, w: 3.2, h: 4.8, c: windowColor(R, acc), lit: floorLit ? R() < 0.8 : R() < 0.15, arch: true });
      }
    }
    const smoke: [number, number, number][] = [];
    const chim = !tower && R() < 0.65 ? 0.62 + R() * 0.2 : 0;
    if (chim) for (let k = 0; k < 6; k++) smoke.push([k * 1.6 + R() * 2, -k * 4.5 - R() * 2, 2 + k * 0.9]);
    list.push({ l: bx, bw, y0, pitch, roof: R.pick(roofCols), chim, tower, wins, door: R() < 0.5 ? 0.2 + R() * 0.6 : -1, smoke });
    peaks.push([bx + bw / 2, y0 - pitch]);
    bx += bw + (R() < 0.3 ? 3 + R() * 10 : 0.5);
  }
  for (const h of list) {
    const { bw, y0, pitch, roof, tower } = h;
    wrapSpan(W, h.l - 4, bw + 8, (dx) => {
      const l = h.l + dx, r = l + bw, cx = l + bw / 2;
      // wall
      const g = x.createLinearGradient(l, 0, r, 0);
      g.addColorStop(0, rgba(mix(wall, light, 0.18))); g.addColorStop(0.2, rgba(wall)); g.addColorStop(1, rgba(wallDark));
      x.fillStyle = g; x.fillRect(l, y0, bw, ground - y0 + 4);
      // timber framing / stone quoins
      x.strokeStyle = rgba(adjust(col, -0.08), 0.7); x.lineWidth = 0.7;
      x.beginPath();
      x.moveTo(l + 0.4, y0); x.lineTo(l + 0.4, ground); x.moveTo(r - 0.4, y0); x.lineTo(r - 0.4, ground);
      if (!tower) for (let fy = y0 + 10.5; fy < ground - 6; fy += 11) { x.moveTo(l, fy); x.lineTo(r, fy); }
      x.stroke();
      // chimney + smoke (behind the roof)
      if (h.chim) {
        const chx = l + bw * h.chim, chy = y0 - pitch * (1 - Math.abs(h.chim - 0.5) * 2) - 2;
        x.fillStyle = rgba(wallDark); x.fillRect(chx - 2, chy - 6, 4, 10);
        x.fillStyle = rgba(mix(wall, light, 0.2)); x.fillRect(chx - 2.6, chy - 7, 5.2, 1.4);
        for (const [sx, sy, sr] of h.smoke) {
          const sg = x.createRadialGradient(chx + sx, chy - 9 + sy, 0, chx + sx, chy - 9 + sy, sr);
          sg.addColorStop(0, rgba(mix(haze, [255, 255, 255], 0.3), 0.16)); sg.addColorStop(1, rgba(haze, 0));
          x.fillStyle = sg; x.beginPath(); x.arc(chx + sx, chy - 9 + sy, sr, 0, Math.PI * 2); x.fill();
        }
      }
      // roof: overhanging eaves, lit left slope, tile courses
      const ov = tower ? 2.5 : 3.5;
      x.beginPath(); x.moveTo(l - ov, y0 + 1.5); x.lineTo(cx, y0 - pitch); x.lineTo(r + ov, y0 + 1.5); x.closePath();
      const rg = x.createLinearGradient(l - ov, 0, r + ov, 0);
      rg.addColorStop(0, rgba(mix(roof, light, 0.22))); rg.addColorStop(0.49, rgba(mix(roof, light, 0.08))); rg.addColorStop(0.51, rgba(adjust(roof, -0.05))); rg.addColorStop(1, rgba(adjust(roof, -0.08)));
      x.fillStyle = rg; x.fill();
      x.save(); x.clip();
      x.strokeStyle = rgba(adjust(roof, -0.1), 0.5); x.lineWidth = 0.45;
      for (let ty = y0 + 1.5 - 2.4; ty > y0 - pitch; ty -= 2.4) { x.beginPath(); x.moveTo(l - ov, ty); x.lineTo(r + ov, ty); x.stroke(); }
      x.restore();
      // eave shadow on the wall + lit ridge
      const es = x.createLinearGradient(0, y0 + 1.5, 0, y0 + 5);
      es.addColorStop(0, rgba(adjust(col, -0.1), 0.65)); es.addColorStop(1, rgba(col, 0));
      x.fillStyle = es; x.fillRect(l, y0 + 1.5, bw, 3.5);
      x.strokeStyle = rgba(mix(roof, light, 0.45), 0.8); x.lineWidth = 0.6;
      x.beginPath(); x.moveTo(l - ov + 0.5, y0 + 1.2); x.lineTo(cx, y0 - pitch + 0.3); x.stroke();
      if (tower) glowDot(x, cx, y0 - pitch - 0.6, 0.8, acc);
      // shop door with warm light spilling out
      if (h.door >= 0) {
        const dxp = l + 4 + (bw - 12) * h.door;
        const dg = x.createRadialGradient(dxp + 2.5, ground - 2, 0, dxp + 2.5, ground - 2, 9);
        dg.addColorStop(0, rgba(acc, 0.22)); dg.addColorStop(1, rgba(acc, 0));
        x.fillStyle = dg; x.fillRect(dxp - 7, ground - 12, 19, 14);
        x.fillStyle = rgba(mix(acc, [120, 60, 40], 0.35)); x.beginPath(); x.roundRect(dxp, ground - 8, 5, 8.5, [2.5, 2.5, 0, 0]); x.fill();
        x.fillStyle = rgba(mix(acc, [255, 255, 230], 0.4)); x.fillRect(dxp + 2.3, ground - 7, 0.5, 7);
      }
      paintWindows(x, h.wins, dx, wall, 0.22);
      // window sills / crossbars on lit panes
      for (const w of h.wins) {
        const X = w.x + dx;
        x.fillStyle = rgba(adjust(col, -0.06), 0.85);
        x.fillRect(X + w.w / 2 - 0.2, w.y + 0.8, 0.4, w.h - 0.8); x.fillRect(X, w.y + w.h * 0.55, w.w, 0.4);
        x.fillStyle = rgba(mix(wall, light, 0.25)); x.fillRect(X - 0.5, w.y + w.h, w.w + 1, 0.7);
      }
    });
  }
  // festoon lights strung between neighbouring gables
  const RL = rng(seed + 991);
  for (let i = 0; i < peaks.length; i++) {
    if (RL() < 0.45) continue;
    const [ax, ay] = peaks[i], [bx2, by2] = peaks[(i + 1) % peaks.length];
    const bxx = i + 1 >= peaks.length ? bx2 + W : bx2;
    const sag = 7 + RL() * 6;
    const y1 = ay + 10 + RL() * 6, y2 = by2 + 10 + RL() * 6;
    wrapSpan(W, ax, bxx - ax, (dx) => {
      x.strokeStyle = rgba(adjust(col, -0.1), 0.6); x.lineWidth = 0.35;
      x.beginPath(); x.moveTo(ax + dx, y1); x.quadraticCurveTo((ax + bxx) / 2 + dx, Math.max(y1, y2) + sag, bxx + dx, y2); x.stroke();
      const n = Math.floor((bxx - ax) / 4.5);
      for (let k = 1; k < n; k++) {
        const t = k / n, mt = 1 - t;
        const px = mt * mt * ax + 2 * mt * t * (ax + bxx) / 2 + t * t * bxx;
        const py = mt * mt * y1 + 2 * mt * t * (Math.max(y1, y2) + sag) + t * t * y2;
        glowDot(x, px + dx, py + 0.6, 0.45, k % 3 === 0 ? mix(acc, [255, 160, 140], 0.5) : acc);
      }
    });
  }
}

export function glowDot(x: CanvasRenderingContext2D, px: number, py: number, r: number, c: RGB) {
  const g = x.createRadialGradient(px, py, 0, px, py, r * 3.5);
  g.addColorStop(0, rgba(mix(c, [255, 255, 255], 0.5), 1)); g.addColorStop(0.3, rgba(c, 0.6)); g.addColorStop(1, rgba(c, 0));
  x.fillStyle = g; x.fillRect(px - r * 3.5, py - r * 3.5, r * 7, r * 7);
}

/** Layered pine: stacked bough tiers, lit on the left, optional snow on each tier. */
function pine(x: CanvasRenderingContext2D, px: number, base: number, w: number, h: number, col: RGB, acc: RGB, light: RGB, snowy: boolean, haze: RGB) {
  const tiers = 4;
  x.fillStyle = rgba(adjust(col, -0.08)); x.fillRect(px - 0.7, base - h * 0.15, 1.4, h * 0.2);
  for (let k = 0; k < tiers; k++) {
    const t0 = k / tiers, t1 = (k + 1.35) / tiers;
    const yTop = base - h + t0 * h * 0.85, yBot = base - h + Math.min(1, t1) * h * 0.85 + 2;
    const half = (Math.min(1, t1) * w * 0.5) * (0.82 + k * 0.05);
    x.beginPath();
    x.moveTo(px, yTop - (k === 0 ? 2 : 0));
    x.quadraticCurveTo(px - half * 0.45, yTop + (yBot - yTop) * 0.6, px - half, yBot);
    x.quadraticCurveTo(px, yBot - 1.6, px + half, yBot);
    x.quadraticCurveTo(px + half * 0.45, yTop + (yBot - yTop) * 0.6, px, yTop - (k === 0 ? 2 : 0));
    const g = x.createLinearGradient(px - half, 0, px + half, 0);
    g.addColorStop(0, rgba(mix(col, light, 0.3))); g.addColorStop(0.35, rgba(col)); g.addColorStop(1, rgba(mix(adjust(col, -0.06), haze, 0.05)));
    x.fillStyle = g; x.fill();
    if (snowy) {
      x.fillStyle = rgba(acc, 0.95);
      x.beginPath(); x.moveTo(px, yTop - (k === 0 ? 2 : 0)); x.quadraticCurveTo(px - half * 0.3, yTop + (yBot - yTop) * 0.25, px - half * 0.55, yTop + (yBot - yTop) * 0.42);
      x.quadraticCurveTo(px, yTop + (yBot - yTop) * 0.3, px + half * 0.4, yTop + (yBot - yTop) * 0.38); x.closePath(); x.fill();
    }
  }
}

/** Mid layer: painted tree line. Trunks with branch forks, crowns built from
 *  overlapping, softly shaded leaf masses (lit up-left, occluded below), a soft
 *  ink edge and dappled highlights. Pure vector, so edges stay smooth at any zoom. */
function renderCanopy(t: Theme, li: number, seed: number, W: number, H: number): HTMLCanvasElement {
  const L = t.layers[li];
  const col = hexToRgb(L.color);
  const acc = L.accent ? hexToRgb(L.accent) : adjust(col, 0.12);
  const haze = hexToRgb(t.haze);
  const light = hexToRgb(t.light);
  const R = rng(seed + 31 * (li + 1));
  const top = H - L.height * H;
  const K = Math.min(4, artRes());
  const { cv, x } = surface(W, H + 160, K);
  const n = pnoise(seed + li, W, 4, 1.0);
  const baseY = (px: number) => top + L.height * H * 0.55 + (1 - n(((px % W) + W) % W)) * 16;
  const ink = mix(adjust(col, -0.12, 0.05, 10), [12, 10, 24], 0.35);
  const trunkC = mix(col, [52, 34, 30], 0.55);
  const tendrils = L.detail === 'tendrils';
  // ---- back row of soft, hazy crowns (depth behind the trees)
  {
    const bc = mix(col, haze, 0.22);
    x.fillStyle = rgba(bc);
    x.beginPath();
    for (let i = 0; i < 40; i++) {
      const px = R() * W, r = 10 + R() * 14, by = baseY(px) - L.height * H * (0.25 + R() * 0.25);
      for (const dx of [-W, 0, W]) { x.moveTo(px + dx + r, by); x.arc(px + dx, by, r, 0, Math.PI * 2); }
    }
    x.fill();
  }
  // ---- ground band
  x.beginPath(); x.moveTo(-4, H + 160);
  for (let px = -4; px <= W + 4; px += 2) x.lineTo(px, baseY(px));
  x.lineTo(W + 4, H + 160); x.closePath();
  const gg = x.createLinearGradient(0, top + L.height * H * 0.5, 0, H);
  gg.addColorStop(0, rgba(mix(col, acc, 0.35))); gg.addColorStop(0.25, rgba(adjust(col, -0.03))); gg.addColorStop(1, rgba(mix(col, haze, 0.15)));
  x.fillStyle = gg; x.fill();
  const trees = 16;
  type Tree = { x: number; by: number; h: number; j1: number; j2: number; blobs: [number, number, number, number, boolean][]; dabs: [number, number, number][] };
  const list: Tree[] = [];
  for (let i = 0; i < trees; i++) {
    const tx = (i + R() * 0.6) * (W / trees), by = baseY(tx);
    const h = L.height * H * (0.5 + R() * 0.5);
    const blobs: [number, number, number, number, boolean][] = [];
    const nb = 7 + Math.floor(R() * 3);
    for (let k = 0; k < nb; k++) {
      const a = (k / nb) * Math.PI * 2 + R() * 0.4;
      const rr = h * (0.17 + R() * 0.07);
      blobs.push([Math.cos(a) * h * 0.2, -h * 0.62 + Math.sin(a) * h * 0.13, rr, rr * (0.8 + R() * 0.1), R() < 0.5]);
    }
    blobs.push([(R() - 0.5) * h * 0.1, -h * 0.74, h * 0.24, h * 0.19, true]);
    // back-to-front: lower blobs first so the top masses overlap them
    blobs.sort((p, q) => q[1] - p[1]);
    const dabs: [number, number, number][] = [];
    for (let k = 0; k < 14; k++) dabs.push([(R() - 0.6) * h * 0.4, -h * (0.62 + R() * 0.24), 0.8 + R() * 1.6]);
    list.push({ x: tx, by, h, j1: (R() - 0.5) * 12, j2: (R() - 0.5) * 12, blobs, dabs });
  }
  for (const tr of list) wrapSpan(W, tr.x - tr.h * 0.5, tr.h, (dx) => {
    const X = tr.x + dx, by = tr.by, h = tr.h;
    if (tendrils) {
      // abyssal stalks: curving, with a glowing bulb
      const ex = X + tr.j1, ey = by - h;
      x.strokeStyle = rgba(ink); x.lineWidth = 4.2; x.lineCap = 'round';
      x.beginPath(); x.moveTo(X, by + 4); x.bezierCurveTo(X + tr.j2, by - h * 0.4, ex - tr.j1, by - h * 0.7, ex, ey); x.stroke();
      const sg = x.createLinearGradient(X - 2, 0, X + 2, 0);
      sg.addColorStop(0, rgba(mix(col, acc, 0.3))); sg.addColorStop(1, rgba(col));
      x.strokeStyle = sg; x.lineWidth = 2.8; x.stroke();
      glowDot(x, ex, ey, 2.6, acc);
      x.fillStyle = rgba(mix(acc, [255, 255, 255], 0.5)); x.beginPath(); x.arc(ex, ey, 1.6, 0, Math.PI * 2); x.fill();
      return;
    }
    // trunk + forks
    const tw = 3.4;
    x.beginPath();
    x.moveTo(X - tw - 1.5, by + 4); x.quadraticCurveTo(X - tw * 0.6, by - h * 0.3, X - tw * 0.55, by - h * 0.55);
    x.lineTo(X + tw * 0.55, by - h * 0.55); x.quadraticCurveTo(X + tw * 0.6, by - h * 0.3, X + tw + 1.5, by + 4); x.closePath();
    const tg = x.createLinearGradient(X - tw, 0, X + tw, 0);
    tg.addColorStop(0, rgba(mix(trunkC, light, 0.28))); tg.addColorStop(0.45, rgba(trunkC)); tg.addColorStop(1, rgba(adjust(trunkC, -0.08)));
    x.fillStyle = tg; x.fill();
    x.strokeStyle = rgba(trunkC); x.lineCap = 'round'; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(X, by - h * 0.38); x.quadraticCurveTo(X - 4, by - h * 0.48, X - h * 0.16, by - h * 0.6);
    x.moveTo(X, by - h * 0.44); x.quadraticCurveTo(X + 4, by - h * 0.52, X + h * 0.17, by - h * 0.64); x.stroke();
    // crown: soft ink edge, then shaded masses
    const cx0 = X, cy0 = by;
    x.fillStyle = rgba(ink, 0.55);
    x.beginPath();
    for (const [bx, byy, rx, ry] of tr.blobs) { x.moveTo(cx0 + bx + rx + 0.8, cy0 + byy); x.ellipse(cx0 + bx, cy0 + byy, rx + 0.8, ry + 0.8, 0, 0, Math.PI * 2); }
    x.fill();
    for (const [bx, byy, rx, ry, alt] of tr.blobs) {
      const ccx = cx0 + bx, ccy = cy0 + byy;
      const base = alt ? mix(col, acc, 0.55) : col;
      const g = x.createRadialGradient(ccx - rx * 0.35, ccy - ry * 0.45, rx * 0.05, ccx, ccy, rx * 1.05);
      g.addColorStop(0, rgba(mix(base, light, 0.32)));
      g.addColorStop(0.45, rgba(mix(base, light, 0.08)));
      g.addColorStop(0.85, rgba(adjust(base, -0.06, 0.03, 8)));
      g.addColorStop(1, rgba(adjust(base, -0.1, 0.04, 12)));
      x.fillStyle = g;
      x.beginPath(); x.ellipse(ccx, ccy, rx, ry, 0, 0, Math.PI * 2); x.fill();
      // occlusion where the mass tucks under its neighbour above
      const og = x.createLinearGradient(0, ccy - ry, 0, ccy - ry * 0.4);
      og.addColorStop(0, rgba(ink, 0.22)); og.addColorStop(1, rgba(ink, 0));
      x.save(); x.beginPath(); x.ellipse(ccx, ccy, rx, ry, 0, 0, Math.PI * 2); x.clip();
      x.fillStyle = og; x.fillRect(ccx - rx, ccy - ry, rx * 2, ry * 0.6);
      x.restore();
    }
    // leaf-clump scallops: short lit arcs on the upper-left of each mass, clipped to the crown
    x.save();
    x.beginPath();
    for (const [bx, byy, rx, ry] of tr.blobs) { x.moveTo(cx0 + bx + rx, cy0 + byy); x.ellipse(cx0 + bx, cy0 + byy, rx, ry, 0, 0, Math.PI * 2); }
    x.clip();
    x.lineCap = 'round';
    for (const [ddx, ddy, rr] of tr.dabs) {
      const px = cx0 + ddx, py = cy0 + ddy;
      x.strokeStyle = rgba(mix(acc, light, 0.5), 0.38); x.lineWidth = 0.7;
      x.beginPath(); x.arc(px, py, rr * 1.4, Math.PI * 1.1, Math.PI * 1.75); x.stroke();
      x.strokeStyle = rgba(ink, 0.18); x.lineWidth = 0.6;
      x.beginPath(); x.arc(px + 0.4, py + 0.5, rr * 1.4, Math.PI * 0.15, Math.PI * 0.8); x.stroke();
    }
    x.restore();
  });
  return atmosphere(fogged(cv, haze, 0.08), t, li, H);
}

/**
 * Aerial perspective for a parallax layer: distant layers sink into the haze
 * colour, and every layer dissolves into a soft ground mist at its base so the
 * layer in front reads clearly against it.
 */
function atmosphere(cv: HTMLCanvasElement, t: Theme, li: number, H0: number): HTMLCanvasElement {
  const K = cv.width / LAYER_W;
  const x = ctx2d(cv);
  const haze = hexToRgb(t.haze);
  const sky = hexToRgb(t.sky[2]);
  const veil = [0.3, 0.14, 0.02][li] ?? 0.02;
  const mist = [0.5, 0.36, 0.14][li] ?? 0.14;
  x.save();
  x.setTransform(K, 0, 0, K, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const h = cv.height / K;
  const yTop = H0 - t.layers[li].height * H0, span = h - yTop;
  const at = (y: number) => Math.max(0, Math.min(1, (y - yTop) / span));
  const g = x.createLinearGradient(0, yTop, 0, h);
  g.addColorStop(0, rgba(mix(sky, haze, 0.5), veil * 0.8));
  g.addColorStop(at(H0 - 90), rgba(haze, veil));
  g.addColorStop(at(H0 - 10), rgba(haze, Math.min(0.85, veil + mist)));
  g.addColorStop(1, rgba(haze, Math.min(0.9, veil + mist + 0.1)));
  x.fillStyle = g; x.fillRect(0, 0, LAYER_W, h);
  x.restore();
  return cv;
}

function fogged(cv: HTMLCanvasElement, haze: RGB, amt: number): HTMLCanvasElement {
  const x = ctx2d(cv);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, rgba(haze, amt * 0.4));
  g.addColorStop(1, rgba(haze, amt));
  x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
  x.globalCompositeOperation = 'source-over';
  return cv;
}

export function layerBaseColor(t: Theme, li: number): string { return t.layers[li]?.color ?? t.haze; }
export type { Rng };
