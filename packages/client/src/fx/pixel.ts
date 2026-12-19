// A tiny software pixel canvas. Shapes are rasterised without anti-aliasing so the
// result reads as hand-placed pixels, then `finish()` adds automatic top-left light,
// bottom-right shade and a dark outline so every procedural sprite shares one style.
import { darken, lighten, mix } from './color';

export class PixelBuf {
  readonly data: Int32Array; // -1 = empty, otherwise 0xRRGGBB
  readonly alpha: Float32Array;

  constructor(readonly w: number, readonly h: number) {
    this.data = new Int32Array(w * h).fill(-1);
    this.alpha = new Float32Array(w * h).fill(1);
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return this.data[(y | 0) * this.w + (x | 0)];
  }

  px(x: number, y: number, c: number, a = 1): this {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.data[y * this.w + x] = c;
    this.alpha[y * this.w + x] = a;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: number, a = 1): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a);
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: number | ((nx: number, ny: number) => number), a = 1): this {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.px(x, y, typeof c === 'function' ? c(nx, ny) : c, a);
      }
    }
    return this;
  }

  disc(cx: number, cy: number, r: number, c: number | ((nx: number, ny: number) => number), a = 1): this {
    return this.ellipse(cx, cy, r, r, c, a);
  }

  /** Lit sphere: base color shaded by a light from the top-left. */
  sphere(cx: number, cy: number, r: number, base: number, ry = r): this {
    return this.ellipse(cx, cy, r, ry, (nx, ny) => {
      const l = -nx * 0.55 - ny * 0.75 + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * 0.5;
      if (l > 0.78) return lighten(base, 0.65);
      if (l > 0.45) return lighten(base, 0.25);
      if (l > -0.05) return base;
      return darken(base, 0.3);
    });
  }

  poly(points: [number, number][], c: number, a = 1): this {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of points) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
        if (pointInPoly(x + 0.5, y + 0.5, points)) this.px(x, y, c, a);
      }
    }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number, thick = 1, a = 1): this {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      if (thick <= 1) this.px(x, y, c, a);
      else this.rect(Math.floor(x - (thick - 1) / 2), Math.floor(y - (thick - 1) / 2), thick, thick, c, a);
    }
    return this;
  }

  /** Remove pixels (cut-outs). */
  erase(fn: (x: number, y: number) => boolean): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (fn(x, y)) this.data[y * this.w + x] = -1;
    return this;
  }

  /**
   * Auto-shading pass: pixels whose upper-left neighbour is empty catch light, pixels whose lower-right
   * neighbour is empty fall into shade. Then a dark outline (derived from the neighbouring color).
   */
  finish(opts: { light?: number; shade?: number; outline?: number | 'auto' | null; outlineDarken?: number } = {}): this {
    const { light = 0.28, shade = 0.28, outline = 'auto', outlineDarken = 0.62 } = opts;
    const src = this.data.slice();
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : src[y * this.w + x]);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = src[y * this.w + x];
        if (c < 0) continue;
        const litEdge = at(x - 1, y) < 0 || at(x, y - 1) < 0;
        const shadeEdge = at(x + 1, y) < 0 || at(x, y + 1) < 0;
        if (litEdge && !shadeEdge && light > 0) this.data[y * this.w + x] = lighten(c, light);
        else if (shadeEdge && !litEdge && shade > 0) this.data[y * this.w + x] = darken(c, shade);
      }
    }
    if (outline !== null) {
      const filled = this.data.slice();
      const at2 = (x: number, y: number) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : filled[y * this.w + x]);
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (filled[y * this.w + x] >= 0) continue;
          const n = [at2(x - 1, y), at2(x + 1, y), at2(x, y - 1), at2(x, y + 1)].filter((v) => v >= 0);
          if (n.length === 0) continue;
          const col = outline === 'auto' ? mix(darken(n[0], outlineDarken), 0x140c1c, 0.35) : outline;
          this.data[y * this.w + x] = col;
          this.alpha[y * this.w + x] = 1;
        }
      }
    }
    return this;
  }

  toCanvas(scale = 1): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w * scale; cv.height = this.h * scale;
    const ctx = cv.getContext('2d')!;
    this.drawTo(ctx, 0, 0, scale);
    return cv;
  }

  drawTo(ctx: CanvasRenderingContext2D, ox: number, oy: number, scale = 1): void {
    const img = ctx.createImageData(this.w * scale, this.h * scale);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.data[y * this.w + x];
        if (c < 0) continue;
        const a = Math.round(this.alpha[y * this.w + x] * 255);
        for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
          const i = ((y * scale + sy) * this.w * scale + (x * scale + sx)) * 4;
          img.data[i] = (c >> 16) & 255; img.data[i + 1] = (c >> 8) & 255; img.data[i + 2] = c & 255; img.data[i + 3] = a;
        }
      }
    }
    ctx.putImageData(img, ox, oy);
  }
}

export function pointInPoly(x: number, y: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
