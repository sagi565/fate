// ---------------------------------------------------------------------------
// Sky + tileable parallax layers per biome. Far layers are flat silhouettes
// with aerial perspective (hazed toward the horizon) and a 1px rim catching
// the key light; the mid layer is fully shaded with the Raster painter.
// ---------------------------------------------------------------------------
import { Theme } from './theme';
import { PixBuf } from '../core/pixbuf';
import { Raster, makeCanvas, ctx2d } from '../core/raster';
import { RGB, hexToRgb, mix, adjust, ramp, rgba } from '../core/color';
import { rng, bayer, Rng } from '../core/rng';

export const LAYER_W = 768;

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

// ------------------------------------------------------------------ sky
export function renderSky(t: Theme, seed: number, w = 640, h = 360): HTMLCanvasElement {
  const b = new PixBuf(w, h);
  const [c0, c1, c2] = t.sky.map(hexToRgb);
  const bands = 18;
  for (let y = 0; y < h; y++) {
    const f = y / (h - 1);
    for (let x = 0; x < w; x++) {
      // banded gradient with ordered dither between bands (pixel-art sky)
      const q = f * bands + (bayer(x, y) - 0.5) * 0.9;
      const fb = Math.max(0, Math.min(1, Math.round(q) / bands));
      const c = fb < 0.55 ? mix(c0, c1, fb / 0.55) : mix(c1, c2, (fb - 0.55) / 0.45);
      b.set(x, y, c);
    }
  }
  const R = rng(seed + 1);
  if (t.stars) {
    const n = Math.floor(w * h * 0.0016 * t.stars);
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h * 0.7;
      const a = (1 - y / (h * 0.7)) * (0.4 + R() * 0.6);
      const big = R() < 0.08;
      b.set(x, y, [255, 250, 235], a);
      if (big) { b.set(x + 1, y, [255, 250, 235], a * 0.5); b.set(x - 1, y, [255, 250, 235], a * 0.5); b.set(x, y + 1, [255, 250, 235], a * 0.5); b.set(x, y - 1, [255, 250, 235], a * 0.5); }
    }
  }
  const cv = b.toCanvas();
  const x = ctx2d(cv);
  if (t.sun) {
    const sx = t.sun.x * w, sy = t.sun.y * h, r = t.sun.r;
    const sc = hexToRgb(t.sun.color);
    // soft bloom: "pixel, but not too much"
    const g = x.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 6);
    g.addColorStop(0, rgba(sc, t.sun.kind === 'moon' ? 0.25 : 0.55));
    g.addColorStop(0.4, rgba(sc, 0.12));
    g.addColorStop(1, rgba(sc, 0));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const d = new PixBuf(Math.ceil(r * 2 + 4), Math.ceil(r * 2 + 4));
    const cx = r + 2, cy = r + 2;
    if (t.sun.kind === 'eclipse') {
      d.disc(cx, cy, r, mix(sc, [255, 255, 255], 0.4));
      d.disc(cx, cy, r - 2, mix(sc, [255, 255, 255], 0.1));
      d.disc(cx + 1, cy - 1, r - 3, hexToRgb(t.sky[0]));
    } else {
      d.disc(cx, cy, r, sc);
      d.disc(cx - r * 0.2, cy - r * 0.2, r * 0.75, mix(sc, [255, 255, 255], 0.6));
      if (t.sun.kind === 'moon') {
        const Rm = rng(seed + 7);
        for (let i = 0; i < 4; i++) d.disc(cx + (Rm() - 0.5) * r, cy + (Rm() - 0.5) * r, 1 + Rm() * r * 0.2, mix(sc, [150, 150, 180], 0.35));
      }
    }
    x.drawImage(d.toCanvas(), Math.round(sx - cx), Math.round(sy - cy));
  }
  return cv;
}

// ------------------------------------------------------------------ clouds
export function renderClouds(t: Theme, seed: number, W = LAYER_W, H = 360): HTMLCanvasElement | null {
  if (!t.clouds) return null;
  const R = rng(seed + 2);
  const r = new Raster(W, H);
  const light = r.addMat({ ramp: ramp(t.clouds.color, 0.55), outline: false, rim: false, flatten: 0.2 });
  const shade = hexToRgb(t.clouds.shade);
  r.mats[light]!.ramp[1] = mix(shade, hexToRgb(t.clouds.color), 0.3);
  r.mats[light]!.ramp[0] = shade;
  const n = Math.round(4 + t.clouds.density * 8);
  for (let i = 0; i < n; i++) {
    const cx = R() * W, cy = H * t.clouds.y * (0.4 + R() * 1.1);
    const s = 0.6 + R() * 1.0;
    const puffs = 4 + Math.floor(R() * 4);
    for (const off of [-W, 0, W]) {
      for (let k = 0; k < puffs; k++) {
        const px = cx + off + (k - puffs / 2) * 9 * s + R() * 4;
        const py = cy - Math.sin((k / (puffs - 1)) * Math.PI) * 7 * s + R() * 2;
        r.ellipse(px, py, (9 + R() * 6) * s, (6 + R() * 4) * s, light, { line: -1 });
      }
      r.rect(cx + off - puffs * 4.5 * s, cy, puffs * 9 * s, 4 * s, light, { line: -1, keep: () => true });
    }
  }
  // flat bottoms
  return r.resolve({ outline: false, rim: null });
}

// ------------------------------------------------------------------ layers
export function renderLayer(t: Theme, li: number, seed: number, W = LAYER_W, H = 360): HTMLCanvasElement {
  const L = t.layers[li];
  const col = hexToRgb(L.color);
  const acc = L.accent ? hexToRgb(L.accent) : adjust(col, 0.12);
  const haze = hexToRgb(t.haze);
  const light = hexToRgb(t.light);
  const R = rng(seed + 31 * (li + 1));
  const top = H - L.height * H;              // highest silhouette point
  const b = new PixBuf(W, H + 160);
  const fill = (x: number, y0: number, c: RGB = col, rim = true) => {
    // column fill with valley haze + lit rim
    for (let y = Math.max(0, Math.floor(y0)); y < b.h; y++) {
      const depth = Math.min(1, (y - y0) / 120);
      let cc = mix(c, haze, 0.05 + depth * 0.22 * (1 - li * 0.25));
      if (rim && y === Math.floor(y0)) cc = mix(cc, light, 0.45);
      b.setW(x, y, cc);
    }
  };
  switch (L.kind) {
    case 'hills': {
      const n = pnoise(seed + li, W, 6, 1.2);
      for (let x = 0; x < W; x++) fill(x, top + (1 - n(x)) * L.height * H * 0.8);
      if (L.detail === 'trees') {
        for (let i = 0; i < 26; i++) {
          const x = R() * W, y = top + (1 - n(x)) * L.height * H * 0.8;
          const rr = 3 + R() * 5;
          b.disc(x, y - rr * 0.6, rr, mix(col, acc, 0.4), 1, true);
          b.disc(x - rr * 0.3, y - rr * 0.9, rr * 0.5, mix(acc, light, 0.25), 1, true);
        }
      }
      break;
    }
    case 'pines': {
      const n = pnoise(seed + li, W, 5, 1.0);
      for (let x = 0; x < W; x++) fill(x, top + L.height * H * 0.55 + (1 - n(x)) * 20, col, false);
      const count = 46 + li * 10;
      for (let i = 0; i < count; i++) {
        const x = R() * W, h = L.height * H * (0.45 + R() * 0.55), base = top + L.height * H * 0.6 + (1 - n(x)) * 20;
        const w = h * (0.28 + R() * 0.08);
        for (let y = 0; y < h; y++) {
          const yy = base - h + y;
          const tier = (y / h) * 4 % 1; // layered boughs
          const half = (y / h) * w * 0.5 * (0.75 + tier * 0.35);
          for (let dx = -half; dx <= half; dx++) {
            const lit = dx < -half + 1.2 && y > 2;
            let c = lit ? mix(col, light, 0.3) : col;
            if (L.detail === 'snowy' && tier < 0.25) c = mix(acc, col, dx > 0 ? 0.35 : 0);
            b.setW(x + dx, yy, c);
          }
        }
      }
      break;
    }
    case 'canopy': {
      // fully shaded mid layer: rounded tree crowns + trunks
      const r = new Raster(W, H + 160);
      const mc = r.addMat({ ramp: ramp(col, 0.9), rim: true, dither: true });
      const ma = r.addMat({ ramp: ramp(acc, 0.9), rim: true });
      const mt = r.addMat({ ramp: ramp(mix(col, [40, 24, 20], 0.5), 0.8) });
      const n = pnoise(seed + li, W, 4, 1.0);
      const baseY = (x: number) => top + L.height * H * 0.55 + (1 - n(x)) * 16;
      for (let x = 0; x < W; x++) for (let y = Math.floor(baseY(x)); y < H + 160; y++) r.px(x, y, mc, y < baseY(x) + 2 ? 2 : 1, { raw: true });
      const trees = 16;
      for (let i = 0; i < trees; i++) {
        const x = (i + R() * 0.6) * (W / trees), by = baseY(x);
        const h = L.height * H * (0.5 + R() * 0.5);
        for (const off of [-W, 0, W]) {
          const X = x + off;
          if (L.detail === 'tendrils') {
            r.capsule(X, by, X + (R() - 0.5) * 12, by - h, 3, 1, mt, { raw: true });
            r.ellipse(X + (R() - 0.5) * 12, by - h, 3, 3, ma, { raw: true });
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
      const cv = r.resolve({ rim: light, rimStrength: 0.35 });
      return fogged(cv, haze, 0.18);
    }
    case 'skyline': case 'houses': {
      const n = pnoise(seed + li, W, 3, 1.0);
      let x = 0;
      const ground = H - 4;
      for (let x2 = 0; x2 < W; x2++) fill(x2, ground - 6 - n(x2) * 6, col, false);
      while (x < W) {
        const bw = L.kind === 'houses' ? 26 + R() * 26 : 14 + R() * 30;
        const bh = L.height * H * (0.35 + R() * 0.65);
        const y0 = ground - bh;
        const roof = R();
        for (let i = 0; i < bw; i++) {
          let yy = y0;
          if (L.kind === 'houses' || roof < 0.3) yy = y0 + Math.abs(i - bw / 2) * (L.kind === 'houses' ? 0.7 : 0.9) - (L.kind === 'houses' ? 0 : 6);
          else if (roof < 0.45) yy = y0 - Math.sqrt(Math.max(0, (bw / 3) ** 2 - (i - bw / 2) ** 2)) * 0.9;
          fill(x + i, yy, col, i < 2);
        }
        if (roof > 0.85) { for (let k = 0; k < 10; k++) b.setW(x + bw / 2, y0 - k, col); b.setW(x + bw / 2, y0 - 10, acc); }
        if (L.kind === 'houses' && R() < 0.6) b.rect(x + bw * 0.7, y0 - 6, 4, 12, col);
        // windows
        for (let wy = y0 + 6; wy < ground - 6; wy += 6 + (L.kind === 'houses' ? 2 : 0)) {
          for (let wx = x + 3; wx < x + bw - 4; wx += 5) {
            if (R() < (L.kind === 'houses' ? 0.35 : 0.3)) {
              const lit = mix(acc, [255, 255, 255], R() * 0.3);
              b.setW(wx, wy, lit); b.setW(wx + 1, wy, lit); b.setW(wx, wy + 1, mix(lit, col, 0.3)); b.setW(wx + 1, wy + 1, mix(lit, col, 0.3));
            }
          }
        }
        x += bw + (R() < 0.3 ? R() * 10 : 0);
      }
      break;
    }
    case 'dunes': case 'mesas': {
      const n = pnoise(seed + li, W, L.kind === 'dunes' ? 4 : 8, L.kind === 'dunes' ? 1.6 : 0.6);
      for (let x = 0; x < W; x++) {
        let v = n(x);
        if (L.kind === 'mesas') v = v > 0.55 ? 0.85 + (v - 0.55) * 0.1 : v * 0.9;
        const y0 = top + (1 - v) * L.height * H * 0.9;
        const slope = n(x + 1) - n(x - 1);
        const c = L.kind === 'dunes' ? (slope > 0 ? mix(col, acc, 0.65) : col) : col;
        fill(x, y0, c);
        if (L.kind === 'mesas') for (let y = Math.floor(y0) + 4; y < b.h; y += 7) b.setW(x, y, adjust(col, -0.06));
      }
      if (L.detail === 'cacti') for (let i = 0; i < 10; i++) {
        const x = R() * W, y0 = top + (1 - n(x)) * L.height * H * 0.9;
        const h = 10 + R() * 12, cc = adjust(col, -0.14, 0, 40);
        b.rect(x, y0 - h, 3, h + 2, cc); b.rect(x - 4, y0 - h * 0.6, 4, 2, cc); b.rect(x - 4, y0 - h * 0.8, 2, h * 0.2, cc);
        b.rect(x + 3, y0 - h * 0.5, 3, 2, cc); b.rect(x + 5, y0 - h * 0.75, 2, h * 0.25, cc);
      }
      break;
    }
    case 'peaks': {
      const n = pnoise(seed + li, W, 12, 0.85);
      for (let x = 0; x < W; x++) {
        const v = Math.pow(n(x), 1.4);
        const y0 = top + (1 - v) * L.height * H;
        const sl = n(x + 1) - n(x - 1);
        for (let y = Math.floor(y0); y < b.h; y++) {
          const snowLine = top + L.height * H * 0.35 + Math.sin(x * 0.3) * 3;
          let c = sl > 0 ? col : adjust(col, -0.07, 0.02, 8);
          if (y < snowLine && y < y0 + 14) c = sl > 0 ? acc : mix(acc, col, 0.35);
          c = mix(c, haze, Math.min(1, (y - y0) / 160) * 0.25);
          b.setW(x, y, c);
        }
      }
      break;
    }
    case 'volcano': {
      const n = pnoise(seed + li, W, 6, 1.2);
      const cones = [W * 0.3, W * 0.78];
      for (let x = 0; x < W; x++) {
        let v = n(x) * 0.35;
        for (const c of cones) {
          const d = Math.min(Math.abs(x - c), W - Math.abs(x - c)) / (W * 0.22);
          v = Math.max(v, Math.max(0, 1 - d) * (d < 0.12 ? 0.92 : 1));
        }
        fill(x, top + (1 - v) * L.height * H, col);
      }
      // lava rivers
      for (const c of cones) {
        let x = c, y = top + L.height * H * 0.1;
        for (let k = 0; k < 90; k++) {
          b.setW(x, y, acc); b.setW(x + 1, y, mix(acc, [255, 230, 120], 0.4));
          y += 1; x += (R() - 0.5) * 2.2 + (k % 20 < 10 ? 0.4 : -0.4);
        }
      }
      break;
    }
    case 'spires': {
      const n = pnoise(seed + li, W, 5, 1);
      for (let x = 0; x < W; x++) fill(x, top + L.height * H * 0.7 + (1 - n(x)) * 18, col, false);
      for (let i = 0; i < 22; i++) {
        const x = R() * W, h = L.height * H * (0.35 + R() * 0.65), base = top + L.height * H * 0.72 + (1 - n(x)) * 18;
        const w = 4 + R() * 9;
        const lean = (R() - 0.5) * 0.25;
        for (let y = 0; y < h; y++) {
          const half = (y / h) * w;
          const yy = base - h + y;
          for (let dx = -half; dx <= half; dx++) {
            const c = dx < -half + 1.5 ? mix(col, acc, 0.35) : col;
            b.setW(x + dx + (h - y) * lean, yy, c);
          }
        }
        // glowing tip + vein
        b.setW(x + h * lean, base - h, acc);
        for (let y = 0; y < h * 0.6; y += 1) if (R() < 0.5) b.setW(x + (h - (h * 0.4 + y)) * lean + Math.sin(y * 0.4), base - h * 0.6 + y, mix(acc, col, 0.4));
      }
      break;
    }
    case 'columns': {
      const n = pnoise(seed + li, W, 4, 1);
      for (let x = 0; x < W; x++) fill(x, top + L.height * H * 0.78 + (1 - n(x)) * 10, col, false);
      let x = R() * 20;
      while (x < W - 10) {
        const h = L.height * H * (0.4 + R() * 0.6), cw = 7 + R() * 5;
        const base = top + L.height * H * 0.8;
        const broken = R() < 0.5;
        for (let i = 0; i < cw; i++) {
          const yTop = base - h + (broken ? Math.abs(Math.sin(i * 1.7)) * 6 : 0);
          for (let y = Math.floor(yTop); y < base; y++) {
            const flute = i % 3 === 0 ? -0.05 : 0;
            b.setW(x + i, y, i < 2 ? mix(col, light, 0.25) : adjust(col, flute));
          }
        }
        if (!broken) { b.rect(x - 2, base - h - 3, cw + 4, 3, col); }
        if (R() < 0.35 && x + cw + 30 < W) {
          // arch to next column
          const span = 26, ax = x + cw;
          for (let i = 0; i < span; i++) {
            const yy = base - h + 6 - Math.sin((i / span) * Math.PI) * 10;
            for (let k = 0; k < 5; k++) b.setW(ax + i, yy + k, col);
          }
          x += span;
        }
        if (L.accent && R() < 0.5) for (let k = 0; k < 14; k++) b.setW(x + R() * cw, base - R() * h, hexToRgb(L.accent));
        x += cw + 14 + R() * 30;
      }
      break;
    }
    case 'islands': {
      for (let i = 0; i < 5; i++) {
        const cx = (i + R() * 0.5) * (W / 5), cy = H * (0.25 + R() * 0.45), w = 30 + R() * 50, h = 14 + R() * 20;
        for (let dx = -w / 2; dx <= w / 2; dx++) {
          const f = 1 - Math.pow((dx / (w / 2)), 2);
          const bottom = cy + h * Math.sqrt(Math.max(0, f)) * (0.8 + Math.sin(dx * 0.7) * 0.15);
          for (let y = Math.floor(cy - 2); y < bottom; y++) {
            let c = col;
            if (y < cy + 2) c = acc;
            else if (dx < -w / 2 + 3) c = mix(col, light, 0.3);
            b.setW(cx + dx, y, mix(c, haze, 0.1));
          }
          if (R() < 0.08) for (let k = 0; k < 4 + R() * 6; k++) b.setW(cx + dx, bottom + k, adjust(col, -0.1));
        }
        // a tree or ruin on top
        if (R() < 0.7) { const tx = cx + (R() - 0.5) * w * 0.5; b.disc(tx, cy - 7, 5 + R() * 3, mix(acc, col, 0.3), 1, true); b.rect(tx, cy - 4, 2, 5, adjust(col, -0.2)); }
      }
      break;
    }
    case 'cloudsea': {
      const n = pnoise(seed + li, W, 14, 0.7);
      for (let x = 0; x < W; x++) {
        const y0 = H - L.height * H * 0.5 - n(x) * 22;
        for (let y = Math.floor(y0); y < b.h; y++) {
          const t2 = (y - y0) / 30;
          b.setW(x, y, mix(col, acc, Math.min(1, t2 * 0.6 + (bayer(x, y) - 0.5) * 0.2)));
        }
      }
      break;
    }
    case 'palace': {
      const base = H - 6;
      for (let x = 0; x < W; x++) fill(x, base - 14, col, false);
      let x = 10;
      while (x < W - 30) {
        const tw = 12 + R() * 16, th = L.height * H * (0.4 + R() * 0.6);
        const y0 = base - th;
        b.rect(x, y0, tw, th, col);
        b.rect(x, y0, 2, th, mix(col, light, 0.25));
        // dome or spire
        if (R() < 0.5) {
          for (let i = 0; i < tw; i++) { const hh = Math.sqrt(Math.max(0, (tw / 2) ** 2 - (i - tw / 2) ** 2)) * 1.1; for (let k = 0; k < hh; k++) b.setW(x + i, y0 - k, k > hh - 2 ? acc : col); }
          b.rect(x + tw / 2, y0 - tw / 2 - 8, 1, 6, acc);
        } else {
          for (let k = 0; k < tw * 1.6; k++) { const half = (k / (tw * 1.6)) * tw / 2; b.rect(x + tw / 2 - half, y0 - tw * 1.6 + k, half * 2, 1, col); }
          b.setW(x + tw / 2, y0 - tw * 1.6 - 1, acc);
        }
        for (let wy = y0 + 8; wy < base - 8; wy += 12) for (let wx = x + 4; wx < x + tw - 3; wx += 6) if (R() < 0.3) { b.rect(wx, wy, 2, 4, mix(acc, col, 0.35)); b.rect(wx, wy, 2, 1, mix(col, [0, 0, 0], 0.2)); }
        x += tw + 8 + R() * 24;
      }
      break;
    }
  }
  return b.toCanvas();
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
