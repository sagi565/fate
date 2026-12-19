// Crisp pixel buffer for large procedural surfaces (sky, parallax, terrain).
import { RGB, hexToRgb } from './color';
import { makeCanvas } from './raster';

const PIX_CACHE = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>();

export class PixBuf {
  readonly w: number; readonly h: number;
  readonly d: Uint8ClampedArray;
  constructor(w: number, h: number) {
    this.w = Math.ceil(w); this.h = Math.ceil(h);
    this.d = new Uint8ClampedArray(this.w * this.h * 4);
  }
  set(x: number, y: number, c: RGB, a = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    if (a >= 1) { this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255; return; }
    if (a <= 0) return;
    const da = this.d[i + 3] / 255;
    const oa = a + da * (1 - a);
    for (let k = 0; k < 3; k++) this.d[i + k] = (c[k] * a + this.d[i + k] * da * (1 - a)) / (oa || 1);
    this.d[i + 3] = oa * 255;
  }
  /** wrap-around x (for tileable layers) */
  setW(x: number, y: number, c: RGB, a = 1) { this.set(((x | 0) % this.w + this.w) % this.w, y, c, a); }
  get(x: number, y: number): [number, number, number, number] {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  alpha(x: number, y: number): number { return this.get(x, y)[3]; }
  rect(x: number, y: number, w: number, h: number, c: RGB | string, a = 1) {
    const col = typeof c === 'string' ? hexToRgb(c) : c;
    for (let j = Math.floor(y); j < Math.floor(y + h); j++) for (let i = Math.floor(x); i < Math.floor(x + w); i++) this.set(i, j, col, a);
  }
  disc(cx: number, cy: number, r: number, c: RGB, a = 1, wrap = false) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) wrap ? this.setW(x, y, c, a) : this.set(x, y, c, a);
    }
  }
  toCanvas(): HTMLCanvasElement {
    const c = makeCanvas(this.w, this.h);
    const x = c.getContext('2d')!;
    const img = x.createImageData(this.w, this.h);
    img.data.set(this.d);
    x.putImageData(img, 0, 0);
    return c;
  }
  /** Blit a canvas into the buffer (alpha over), with optional wrap on x. */
  blit(src: HTMLCanvasElement, dx: number, dy: number, wrap = false) {
    let sx = PIX_CACHE.get(src);
    if (!sx) { sx = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, src.width, src.height).data; PIX_CACHE.set(src, sx); }
    dx = Math.round(dx); dy = Math.round(dy);
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      const a = sx[i + 3];
      if (!a) continue;
      const c: RGB = [sx[i], sx[i + 1], sx[i + 2]];
      if (wrap) this.setW(dx + x, dy + y, c, a / 255); else this.set(dx + x, dy + y, c, a / 255);
    }
  }
}
