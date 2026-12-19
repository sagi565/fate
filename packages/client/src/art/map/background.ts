// ---------------------------------------------------------------------------
// Sky + tileable parallax layers per biome, painted with vector shapes at
// high resolution: smooth gradient skies with soft sun bloom and twinkling
// stars, fluffy shaded clouds, and layered silhouettes with atmospheric
// perspective (each layer hazes toward the horizon, its top edge catches the
// key light). Everything is anti-aliased; layers wrap seamlessly in x.
// ---------------------------------------------------------------------------
import { Theme } from './theme';
import { Raster, makeCanvas, ctx2d } from '../core/raster';
import { RGB, hexToRgb, mix, adjust, ramp, rgba } from '../core/color';
import { rng, Rng } from '../core/rng';
import { artRes, tagRes } from '../core/res';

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
interface LCtx { x: CanvasRenderingContext2D; W: number; H: number; top: number; col: RGB; acc: RGB; haze: RGB; light: RGB; li: number; R: Rng; L: Theme['layers'][number] }

/** Fills the region under a (periodic) top curve with the layer's hazed body + lit rim. */
function silhouette(c: LCtx, topY: (x: number) => number, fill?: RGB, rim = true, bottom = c.H + 160) {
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
const wrap = (W: number, fn: (dx: number) => void) => { fn(-W); fn(0); fn(W); };

export function renderLayer(t: Theme, li: number, seed: number, W = LAYER_W, H = 360): HTMLCanvasElement {
  const L = t.layers[li];
  const col = hexToRgb(L.color);
  const acc = L.accent ? hexToRgb(L.accent) : adjust(col, 0.12);
  const haze = hexToRgb(t.haze);
  const light = hexToRgb(t.light);
  const R = rng(seed + 31 * (li + 1));
  const top = H - L.height * H;              // highest silhouette point
  if (L.kind === 'canopy') return renderCanopy(t, li, seed, W, H);
  const K = bgRes();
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
            x.fillStyle = rgba(mix(col, acc, 0.4)); x.beginPath(); x.arc(px + dx, y - rr * 0.6, rr, 0, Math.PI * 2); x.fill();
            x.fillStyle = rgba(mix(acc, light, 0.25)); x.beginPath(); x.arc(px + dx - rr * 0.3, y - rr * 0.9, rr * 0.5, 0, Math.PI * 2); x.fill();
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
      const n = pnoise(seed + li, W, 3, 1.0);
      const ground = H - 4;
      silhouette(c, (px) => ground - 6 - n(px) * 6, col, false);
      let bx = 0;
      while (bx < W) {
        const bw = L.kind === 'houses' ? 26 + R() * 26 : 14 + R() * 30;
        const bh = L.height * H * (0.35 + R() * 0.65);
        const y0 = ground - bh;
        const roof = R();
        const antenna = roof > 0.85;
        const chimney = L.kind === 'houses' && R() < 0.6;
        const wins: [number, number, RGB][] = [];
        for (let wy = y0 + 6; wy < ground - 6; wy += 6 + (L.kind === 'houses' ? 2 : 0)) {
          for (let wx = bx + 3; wx < bx + bw - 4; wx += 5) {
            if (R() < (L.kind === 'houses' ? 0.35 : 0.3)) wins.push([wx, wy, mix(acc, [255, 255, 255], R() * 0.3)]);
          }
        }
        const X0 = bx;
        wrap(W, (dx) => {
          x.beginPath();
          const l = X0 + dx, r = X0 + dx + bw;
          if (L.kind === 'houses' || roof < 0.3) {
            const peak = L.kind === 'houses' ? 0 : -6;
            const slope = L.kind === 'houses' ? 0.7 : 0.9;
            x.moveTo(l, ground + 4); x.lineTo(l, y0 + (bw / 2) * slope + peak); x.lineTo(l + bw / 2, y0 + peak); x.lineTo(r, y0 + (bw / 2) * slope + peak); x.lineTo(r, ground + 4);
          } else if (roof < 0.45) {
            x.moveTo(l, ground + 4); x.lineTo(l, y0); x.ellipse(l + bw / 2, y0, bw / 2, (bw / 3) * 0.9, 0, Math.PI, 0); x.lineTo(r, ground + 4);
          } else {
            x.moveTo(l, ground + 4); x.lineTo(l, y0); x.lineTo(r, y0); x.lineTo(r, ground + 4);
          }
          x.closePath();
          const g = x.createLinearGradient(0, y0, 0, ground);
          g.addColorStop(0, rgba(col)); g.addColorStop(1, rgba(mix(col, haze, 0.18 * (1 - li * 0.25))));
          x.fillStyle = g; x.fill();
          // lit left edge
          x.fillStyle = rgba(mix(col, light, 0.22));
          x.fillRect(l, y0 + (L.kind === 'houses' ? (bw / 2) * 0.7 : 0), 1.6, ground - y0);
          if (antenna) { x.strokeStyle = rgba(col); x.lineWidth = 1; x.beginPath(); x.moveTo(l + bw / 2, y0); x.lineTo(l + bw / 2, y0 - 10); x.stroke(); glowDot(x, l + bw / 2, y0 - 10.5, 1.2, acc); }
          if (chimney) { x.fillStyle = rgba(col); x.fillRect(l + bw * 0.7, y0 - 6 + (bw * 0.15), 4, 12); }
          for (const [wx, wy, lit] of wins) {
            const X = wx - X0 + l;
            x.fillStyle = rgba(lit, 0.25); x.beginPath(); x.roundRect(X - 1, wy - 1, 4, 4, 1.5); x.fill();
            x.fillStyle = rgba(lit); x.beginPath(); x.roundRect(X, wy, 2, 2.2, 0.5); x.fill();
          }
        });
        bx += bw + (R() < 0.3 ? R() * 10 : 0);
      }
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
        x.save();
        x.beginPath(); x.moveTo(-2, c.H); for (let px = -2; px <= W + 2; px += 1.5) x.lineTo(px, ty(((px % W) + W) % W)); x.lineTo(W + 2, c.H); x.closePath(); x.clip();
        x.strokeStyle = rgba(adjust(col, -0.06), 0.8); x.lineWidth = 1;
        for (let y = top + 4; y < c.H; y += 7) { x.beginPath(); x.moveTo(0, y); for (let px = 0; px <= W; px += 8) x.lineTo(px, y + Math.sin(px * 0.05 + y) * 0.6); x.stroke(); }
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
      const ty = (px: number) => top + (1 - Math.pow(n(px), 1.4)) * L.height * H;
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
      for (let i = 0; i < 5; i++) {
        const cx = (i + R() * 0.5) * (W / 5), cy = H * (0.25 + R() * 0.45), w = 30 + R() * 50, h = 14 + R() * 20;
        const roots = Array.from({ length: 4 + Math.floor(R() * 4) }, () => [(R() - 0.5) * w * 0.7, 4 + R() * 8] as [number, number]);
        const tree = R() < 0.7 ? { tx: (R() - 0.5) * w * 0.5, tr: 5 + R() * 3 } : null;
        wrap(W, (dx) => {
          const X = cx + dx;
          x.beginPath(); x.moveTo(X - w / 2, cy);
          for (let k = 0; k <= 24; k++) {
            const t2 = k / 24, ex = -w / 2 + t2 * w;
            const f = 1 - Math.pow(ex / (w / 2), 2);
            x.lineTo(X + ex, cy + h * Math.sqrt(Math.max(0, f)) * (0.8 + Math.sin(ex * 0.7) * 0.15));
          }
          x.closePath();
          const g = x.createLinearGradient(0, cy, 0, cy + h);
          g.addColorStop(0, rgba(mix(col, haze, 0.1))); g.addColorStop(1, rgba(mix(adjust(col, -0.06), haze, 0.18)));
          x.fillStyle = g; x.fill();
          x.strokeStyle = rgba(adjust(col, -0.1), 0.8); x.lineWidth = 0.7; x.lineCap = 'round';
          for (const [rx, rl] of roots) { const by = cy + h * Math.sqrt(Math.max(0, 1 - Math.pow(rx / (w / 2), 2))) * 0.8; x.beginPath(); x.moveTo(X + rx, by); x.quadraticCurveTo(X + rx + 1, by + rl * 0.5, X + rx - 0.5, by + rl); x.stroke(); }
          x.fillStyle = rgba(mix(acc, haze, 0.1)); x.beginPath(); x.ellipse(X, cy + 0.5, w / 2 + 0.5, 2.4, 0, 0, Math.PI * 2); x.fill();
          if (tree) {
            x.fillStyle = rgba(adjust(col, -0.2)); x.fillRect(X + tree.tx - 0.8, cy - 5, 1.8, 5.5);
            x.fillStyle = rgba(mix(acc, col, 0.3)); x.beginPath(); x.arc(X + tree.tx, cy - 7, tree.tr, 0, Math.PI * 2); x.fill();
            x.fillStyle = rgba(mix(acc, light, 0.3), 0.8); x.beginPath(); x.arc(X + tree.tx - tree.tr * 0.3, cy - 7 - tree.tr * 0.35, tree.tr * 0.45, 0, Math.PI * 2); x.fill();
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
        for (let wy = y0 + 8; wy < base - 8; wy += 12) for (let wx = px + 4; wx < px + tw - 3; wx += 6) if (R() < 0.3) wins.push([wx - px, wy]);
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
          for (const [wx, wy] of wins) { x.fillStyle = rgba(mix(acc, col, 0.35)); x.beginPath(); x.roundRect(l + wx, wy, 2, 4, [1, 1, 0, 0]); x.fill(); }
        });
        px += tw + 8 + R() * 24;
      }
      break;
    }
  }
  return cv;
}

function glowDot(x: CanvasRenderingContext2D, px: number, py: number, r: number, c: RGB) {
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

/** Fully shaded mid layer: rounded, cel-lit tree crowns and trunks (Raster). */
function renderCanopy(t: Theme, li: number, seed: number, W: number, H: number): HTMLCanvasElement {
  const L = t.layers[li];
  const col = hexToRgb(L.color);
  const acc = L.accent ? hexToRgb(L.accent) : adjust(col, 0.12);
  const haze = hexToRgb(t.haze);
  const light = hexToRgb(t.light);
  const R = rng(seed + 31 * (li + 1));
  const top = H - L.height * H;
  const r = new Raster(W, H + 160, bgRes());
  const mc = r.addMat({ ramp: ramp(col, 0.9), rim: true });
  const ma = r.addMat({ ramp: ramp(acc, 0.9), rim: true });
  const mt = r.addMat({ ramp: ramp(mix(col, [40, 24, 20], 0.5), 0.8) });
  const n = pnoise(seed + li, W, 4, 1.0);
  const baseY = (x: number) => top + L.height * H * 0.55 + (1 - n(((x % W) + W) % W)) * 16;
  const pts: number[] = [];
  for (let x = -4; x <= W + 4; x += 2) pts.push(x, baseY(x));
  pts.push(W + 4, H + 160, -4, H + 160);
  r.poly(pts, mc, { raw: true, line: -1, level: 1 });
  const trees = 16;
  for (let i = 0; i < trees; i++) {
    const x = (i + R() * 0.6) * (W / trees), by = baseY(x);
    const h = L.height * H * (0.5 + R() * 0.5);
    const j1 = (R() - 0.5) * 12, j2 = (R() - 0.5) * 12;
    for (const off of [-W, 0, W]) {
      const X = x + off;
      if (L.detail === 'tendrils') {
        r.capsule(X, by, X + j1, by - h, 3, 1, mt, { raw: true });
        r.ellipse(X + j2, by - h, 3, 3, ma, { raw: true });
        continue;
      }
      r.capsule(X, by + 4, X + 1, by - h * 0.5, 3.5, 2.5, mt, { raw: true });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        r.ellipse(X + Math.cos(a) * h * 0.2, by - h * 0.62 + Math.sin(a) * h * 0.14, h * 0.22, h * 0.18, k % 2 ? mc : ma, { raw: true, line: -1 });
      }
      r.ellipse(X, by - h * 0.72, h * 0.26, h * 0.2, ma, { raw: true, line: -1 });
    }
  }
  const cv = r.resolve({ rim: light, rimStrength: 0.35, outlineWidth: 0.8 });
  return fogged(cv, haze, 0.18);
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
