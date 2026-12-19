// ---------------------------------------------------------------------------
// Raster: a tiny "3D-to-pixel" painter.
//
// Every primitive writes a MATERIAL id plus a lighting value computed from an
// implied surface normal (spheres, cylinders, cloth tubes). On resolve the
// lighting is quantized into the material's 5-step hue-shifted ramp, then a
// selective outline, internal contour lines and a back rim light are added.
// The result reads like hand-shaded pixel art while staying fully procedural.
// ---------------------------------------------------------------------------
import { RGB, mix, ramp as mkRamp, clamp01 } from './color';
import { bayer } from './rng';

export interface Mat {
  ramp: RGB[];          // [outline, shadow, base, light, highlight]
  spec?: boolean;       // may reach the highlight step
  emissive?: boolean;   // unlit; feeds the soft glow pass
  rim?: boolean;        // receives back rim light (default true)
  outline?: boolean;    // gets the outer outline (default true)
  alpha?: number;       // 0..1
  dither?: boolean;     // ordered-dither the band edges
  flatten?: number;     // 0..1 compress lighting toward base (soft fabric)
}

export interface Transform { ox: number; oy: number; sx: number; sy: number; shear: number }

export interface ShapeOpts {
  g?: number;            // contour group; internal lines appear between groups
  line?: number;         // ramp index used for internal contour (-1 = none). default 0
  bias?: number;         // added to lighting
  level?: number;        // force ramp index
  clip?: number;         // only paint where the existing material === clip
  clipAny?: boolean;     // only paint over existing pixels
  under?: boolean;       // only paint empty pixels (draws "behind")
  raw?: boolean;         // ignore transform (pixel coordinates)
  keep?: (lx: number, ly: number) => boolean; // extra mask in LOCAL coordinates
}

const LX = -0.55, LY = -0.62, LZ = 0.56;

export class Raster {
  readonly w: number;
  readonly h: number;
  readonly mat: Uint8Array;
  readonly shade: Float32Array;
  readonly force: Int8Array;
  readonly group: Uint16Array;
  mats: (Mat | null)[] = [null];
  T: Transform = { ox: 0, oy: 0, sx: 1, sy: 1, shear: 0 };
  private nextGroup = 1;

  constructor(w: number, h: number) {
    this.w = w; this.h = h;
    const n = w * h;
    this.mat = new Uint8Array(n);
    this.shade = new Float32Array(n);
    this.force = new Int8Array(n).fill(-1);
    this.group = new Uint16Array(n);
  }

  addMat(m: Mat): number { this.mats.push(m); return this.mats.length - 1; }
  /** Convenience: material from a base color. */
  m(base: RGB | string, o: Omit<Mat, 'ramp'> & { contrast?: number } = {}): number {
    return this.addMat({ ...o, ramp: mkRamp(base, o.contrast ?? 1) });
  }
  newGroup(): number { return this.nextGroup++; }

  setT(t: Partial<Transform>) { this.T = { ...this.T, ...t }; }
  resetT() { this.T = { ox: 0, oy: 0, sx: 1, sy: 1, shear: 0 }; }

  // local -> pixel
  tx(x: number, y: number): [number, number] {
    const T = this.T;
    return [T.ox + T.sx * (x - T.shear * y), T.oy + T.sy * y];
  }

  // ------------------------------------------------------------------ core
  private commit(
    x0: number, y0: number, x1: number, y1: number,
    m: number, o: ShapeOpts,
    test: (px: number, py: number) => number | null, // returns lighting value or null (outside)
  ) {
    const W = this.w, H = this.h;
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
    if (x1 < x0 || y1 < y0) return;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const mask = new Float32Array(bw * bh).fill(NaN);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        if (o.clip !== undefined && this.mat[i] !== o.clip) continue;
        if (o.clipAny && this.mat[i] === 0) continue;
        if (o.under && this.mat[i] !== 0) continue;
        if (o.keep) {
          const ly = (y + 0.5 - this.T.oy) / this.T.sy;
          const lx = (x + 0.5 - this.T.ox) / this.T.sx + this.T.shear * ly;
          if (!o.keep(lx, ly)) continue;
        }
        const v = test(x + 0.5, y + 0.5);
        if (v === null) continue;
        mask[(y - y0) * bw + (x - x0)] = v;
      }
    }
    const g = o.g ?? 0;
    const lineLv = o.line ?? 0;
    const inMask = (x: number, y: number) =>
      x >= x0 && x <= x1 && y >= y0 && y <= y1 && !Number.isNaN(mask[(y - y0) * bw + (x - x0)]);
    const lines: number[] = [];
    if (lineLv >= 0 && !o.under && o.clip === undefined) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!inMask(x, y)) continue;
        const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
        for (const [nx, ny] of nb) {
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          if (inMask(nx, ny)) continue;
          const j = ny * W + nx;
          if (this.mat[j] !== 0 && (g === 0 || this.group[j] !== g)) { lines.push(y * W + x); break; }
        }
      }
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = mask[(y - y0) * bw + (x - x0)];
      if (Number.isNaN(v)) continue;
      const i = y * W + x;
      this.mat[i] = m;
      this.shade[i] = v + (o.bias ?? 0);
      this.force[i] = o.level ?? -1;
      this.group[i] = g;
    }
    for (const i of lines) this.force[i] = lineLv;
  }

  // ------------------------------------------------------------ primitives
  ellipse(cx: number, cy: number, rx: number, ry: number, m: number, o: ShapeOpts = {}) {
    let X = cx, Y = cy, RX = rx, RY = ry;
    if (!o.raw) { [X, Y] = this.tx(cx, cy); RX = Math.abs(rx * this.T.sx); RY = Math.abs(ry * this.T.sy); }
    if (RX <= 0 || RY <= 0) return;
    this.commit(X - RX - 1, Y - RY - 1, X + RX + 1, Y + RY + 1, m, o, (px, py) => {
      const nx = (px - X) / RX, ny = (py - Y) / RY;
      const d = nx * nx + ny * ny;
      if (d > 1) return null;
      const nz = Math.sqrt(1 - d);
      return 0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ);
    });
  }

  /** Tapered capsule (limbs, tails, strands). */
  capsule(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, m: number, o: ShapeOpts = {}) {
    let A = [x1, y1], B = [x2, y2], R1 = r1, R2 = r2;
    if (!o.raw) {
      A = this.tx(x1, y1); B = this.tx(x2, y2);
      const s = (Math.abs(this.T.sx) + Math.abs(this.T.sy)) / 2; R1 *= s; R2 *= s;
    }
    const [ax, ay] = A, [bx, by] = B;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6;
    const R = Math.max(R1, R2);
    this.commit(Math.min(ax, bx) - R - 1, Math.min(ay, by) - R - 1, Math.max(ax, bx) + R + 1, Math.max(ay, by) + R + 1, m, o, (px, py) => {
      let t = ((px - ax) * dx + (py - ay) * dy) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + dx * t, cy = ay + dy * t;
      const r = R1 + (R2 - R1) * t;
      const ex = px - cx, ey = py - cy;
      const d2 = (ex * ex + ey * ey) / (r * r);
      if (d2 > 1 || r <= 0) return null;
      const d = Math.sqrt(d2);
      const nx = d > 0 ? (ex / Math.sqrt(ex * ex + ey * ey)) * d : 0;
      const ny = d > 0 ? (ey / Math.sqrt(ex * ex + ey * ey)) * d : 0;
      const nz = Math.sqrt(Math.max(0, 1 - d2));
      return 0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ);
    });
  }

  /** Filled polygon shaded like a vertical cloth tube. pts = [x0,y0,x1,y1,...] */
  poly(pts: number[], m: number, o: ShapeOpts & { cx?: number; hw?: number; flat?: boolean } = {}) {
    const P: number[] = [];
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = o.raw ? [pts[i], pts[i + 1]] : this.tx(pts[i], pts[i + 1]);
      P.push(x, y);
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < P.length; i += 2) {
      minX = Math.min(minX, P[i]); maxX = Math.max(maxX, P[i]);
      minY = Math.min(minY, P[i + 1]); maxY = Math.max(maxY, P[i + 1]);
    }
    const cx = o.cx !== undefined ? (o.raw ? o.cx : this.tx(o.cx, 0)[0] + this.T.shear * this.T.sx * 0) : (minX + maxX) / 2;
    const hw = (o.hw ?? (maxX - minX) / 2 + 1) * (o.raw ? 1 : Math.abs(this.T.sx));
    const cy = (minY + maxY) / 2, hh = (maxY - minY) / 2 + 1;
    const n = P.length / 2;
    this.commit(minX - 1, minY - 1, maxX + 1, maxY + 1, m, o, (px, py) => {
      let inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = P[i * 2], yi = P[i * 2 + 1], xj = P[j * 2], yj = P[j * 2 + 1];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (!inside) return null;
      if (o.flat) return 0.62;
      const nx = Math.max(-1, Math.min(1, (px - cx) / hw));
      const ny = ((py - cy) / hh) * 0.35;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      return 0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ);
    });
  }

  rect(x: number, y: number, w: number, h: number, m: number, o: ShapeOpts & { flat?: boolean } = {}) {
    this.poly([x, y, x + w, y, x + w, y + h, x, y + h], m, o);
  }

  /** Single pixel at local coords with an explicit ramp index. */
  px(x: number, y: number, m: number, level: number, o: { raw?: boolean; g?: number; under?: boolean } = {}) {
    const [X, Y] = o.raw ? [x, y] : this.tx(x, y);
    const xi = Math.floor(X), yi = Math.floor(Y);
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return;
    const i = yi * this.w + xi;
    if (o.under && this.mat[i] !== 0) return;
    this.mat[i] = m; this.force[i] = level; this.shade[i] = 0.6;
    if (o.g !== undefined) this.group[i] = o.g;
  }

  /** Bresenham line in local coords. */
  line(x1: number, y1: number, x2: number, y2: number, m: number, level: number, o: { raw?: boolean; g?: number; under?: boolean } = {}) {
    let [ax, ay] = o.raw ? [x1, y1] : this.tx(x1, y1);
    let [bx, by] = o.raw ? [x2, y2] : this.tx(x2, y2);
    ax = Math.floor(ax); ay = Math.floor(ay); bx = Math.floor(bx); by = Math.floor(by);
    const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (let k = 0; k < 400; k++) {
      this.px(ax, ay, m, level, { ...o, raw: true });
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; ax += sx; }
      if (e2 <= dx) { err += dx; ay += sy; }
    }
  }

  /** Clears pixels inside an ellipse (cutouts, mouths, gaps). */
  eraseEllipse(cx: number, cy: number, rx: number, ry: number) {
    const [X, Y] = this.tx(cx, cy);
    const RX = rx * Math.abs(this.T.sx), RY = ry * Math.abs(this.T.sy);
    for (let y = Math.floor(Y - RY); y <= Math.ceil(Y + RY); y++) for (let x = Math.floor(X - RX); x <= Math.ceil(X + RX); x++) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
      const nx = (x + 0.5 - X) / RX, ny = (y + 0.5 - Y) / RY;
      if (nx * nx + ny * ny <= 1) this.mat[y * this.w + x] = 0;
    }
  }

  /** Darken (delta<0) or lighten existing pixels inside an ellipse (cast shadows, AO). */
  shadeEllipse(cx: number, cy: number, rx: number, ry: number, delta: number, groups?: number[]) {
    const [X, Y] = this.tx(cx, cy);
    const RX = rx * Math.abs(this.T.sx), RY = ry * Math.abs(this.T.sy);
    for (let y = Math.floor(Y - RY); y <= Math.ceil(Y + RY); y++) for (let x = Math.floor(X - RX); x <= Math.ceil(X + RX); x++) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
      const i = y * this.w + x;
      if (!this.mat[i]) continue;
      if (groups && !groups.includes(this.group[i])) continue;
      const nx = (x + 0.5 - X) / RX, ny = (y + 0.5 - Y) / RY;
      if (nx * nx + ny * ny > 1) continue;
      if (this.force[i] > 0) this.force[i] = Math.max(1, Math.min(4, this.force[i] + Math.sign(delta)));
      else if (this.force[i] < 0) this.shade[i] += delta;
    }
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.mat[y * this.w + x];
  }

  // --------------------------------------------------------------- resolve
  /**
   * Quantize to colors, add outline / rim / glow. Returns a canvas.
   */
  resolve(opts: { outline?: boolean; rim?: RGB | null; rimStrength?: number; glow?: RGB | null; glowAlpha?: number; scale?: number } = {}): HTMLCanvasElement {
    const { w, h } = this;
    const cv = makeCanvas(w, h);
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const outline = opts.outline !== false;
    const rim = opts.rim ?? null;
    const rimS = opts.rimStrength ?? 0.5;
    let hasEmissive = false;

    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const mi = this.mat[i];
      if (mi === 0) continue;
      const M = this.mats[mi]!;
      let lv: number;
      const f = this.force[i];
      if (f >= 0) lv = f;
      else if (M.emissive) { const sh = this.shade[i]; lv = sh > 0.86 ? 4 : sh > 0.5 ? 3 : 2; hasEmissive = true; }
      else {
        let s = this.shade[i];
        if (M.flatten) s = 0.66 + (s - 0.66) * (1 - M.flatten);
        if (M.dither) s += (bayer(x, y) - 0.5) * 0.08;
        lv = s < 0.45 ? 1 : s < 0.82 ? 2 : s < 0.95 || !M.spec ? 3 : 4;
      }
      let c = M.ramp[Math.max(0, Math.min(M.ramp.length - 1, lv))];
      if (rim && M.rim !== false && lv === 1 && f !== 0) {
        const r = x + 1 >= w || this.mat[i + 1] === 0;
        const up = y - 1 < 0 || this.mat[i - w] === 0;
        if (r) c = mix(c, rim, up ? rimS * 1.1 : rimS);
      }
      const o = i * 4;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
      d[o + 3] = Math.round(255 * clamp01(M.alpha ?? 1));
    }

    if (outline) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (this.mat[i] !== 0) continue;
        let best: Mat | null = null, bestL = 9, litSide = true;
        const check = (nx: number, ny: number, lit: boolean) => {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
          const mi = this.mat[ny * w + nx];
          if (!mi) return;
          const M = this.mats[mi]!;
          if (M.outline === false) return;
          const c = M.ramp[0];
          const L = c[0] + c[1] + c[2];
          if (L < bestL * 1000 || best === null) { best = M; bestL = L / 1000; }
          if (!lit) litSide = false;
        };
        check(x, y + 1, true); check(x + 1, y, true); check(x, y - 1, false); check(x - 1, y, false);
        if (!best) continue;
        const B = best as Mat;
        const c = litSide ? mix(B.ramp[0], B.ramp[1], 0.35) : B.ramp[0];
        const o = i * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = Math.round(255 * clamp01(B.alpha ?? 1));
      }
    }
    ctx.putImageData(img, 0, 0);

    if (hasEmissive && opts.glow !== null) {
      // soft bloom from emissive pixels: "pixel, but not too much"
      const g = makeCanvas(w, h);
      const gx = g.getContext('2d')!;
      const gi = gx.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const mi = this.mat[i];
        if (!mi || !this.mats[mi]!.emissive) continue;
        const c = this.mats[mi]!.ramp[3];
        gi.data[i * 4] = c[0]; gi.data[i * 4 + 1] = c[1]; gi.data[i * 4 + 2] = c[2]; gi.data[i * 4 + 3] = 255;
      }
      gx.putImageData(gi, 0, 0);
      const out = makeCanvas(w, h);
      const ox = out.getContext('2d')!;
      ox.filter = 'blur(2px)';
      ox.globalAlpha = opts.glowAlpha ?? 0.8;
      ox.drawImage(g, 0, 0);
      ox.filter = 'none';
      ox.globalAlpha = 1;
      ox.globalCompositeOperation = 'destination-over';
      ox.globalCompositeOperation = 'source-over';
      // composite: glow behind and slightly over
      const fin = makeCanvas(w, h);
      const fx = fin.getContext('2d')!;
      fx.drawImage(out, 0, 0);
      fx.drawImage(cv, 0, 0);
      fx.globalCompositeOperation = 'lighter';
      fx.globalAlpha = 0.35;
      fx.drawImage(out, 0, 0);
      return fin;
    }
    return cv;
  }
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d', { willReadFrequently: false })!;
  x.imageSmoothingEnabled = false;
  return x;
}
