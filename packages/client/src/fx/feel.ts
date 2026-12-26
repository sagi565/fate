// Game feel: hit-stop (time freeze), decaying camera shake, and the Stage: hand-drawn strokes
// (moving ribbons, tongues of flame, crystals) and debris that falls and bounces.
import type Phaser from 'phaser';
import type { FxCtx } from './kit';
import type { LayerName } from './particles';
import { PX } from './textures';
import { mix } from './color';

export class Feel {
  private stopUntil = 0;
  private shakePx = 0;
  private shakeEnd = 0;
  private shakeStart = 0;
  private axisX = 1;
  private axisY = 1;
  /** Scale applied to FX time; 1 normally, ~0 while frozen. */
  timeScale = 1;

  constructor(private scene: Phaser.Scene, private enabledShake: () => boolean) {}

  hitStop(ms: number): void {
    const now = performance.now();
    this.stopUntil = Math.max(this.stopUntil, now + Math.min(ms, 260));
    this.apply(0.04);
  }

  get frozen(): boolean { return performance.now() < this.stopUntil; }

  /** intensity in screen pixels (spec: 1-2 normal, 4 crit, 8 ultimate). `axis` leans it along the blow. */
  shake(intensity: number, ms: number, axis?: 'x' | 'y'): void {
    if (!this.enabledShake()) return;
    const now = performance.now();
    const remaining = this.currentShake(now);
    if (intensity < remaining) return;
    this.shakePx = intensity; this.shakeStart = now; this.shakeEnd = now + ms;
    this.axisX = axis === 'y' ? 0.35 : 1; this.axisY = axis === 'x' ? 0.35 : 1;
  }

  private currentShake(now: number): number {
    if (now >= this.shakeEnd) return 0;
    const t = (now - this.shakeStart) / Math.max(1, this.shakeEnd - this.shakeStart);
    return this.shakePx * (1 - t) * (1 - t);
  }

  private apply(scale: number): void {
    this.timeScale = scale;
    this.scene.tweens.timeScale = scale;
    this.scene.anims.globalTimeScale = scale;
    this.scene.time.timeScale = scale;
  }

  update(): void {
    const now = performance.now();
    if (this.timeScale !== 1 && now >= this.stopUntil) this.apply(1);
    // Built-in camera shake (applied after camera follow, so it never fights the owner's camera),
    // re-driven every frame with a quadratic decay so hits "thump" rather than buzz.
    const cam = this.scene.cameras.main;
    const amp = this.currentShake(now);
    const fx = cam.shakeEffect;
    if (amp > 0.08) {
      const ix = amp / (cam.width * (cam.zoom || 1)), iy = amp / (cam.height * (cam.zoom || 1));
      if (!fx.isRunning) cam.shake(Math.max(16, this.shakeEnd - now), ix, true);
      fx.intensity.set(ix * this.axisX, iy * this.axisY);
    } else if (fx.isRunning && now >= this.shakeEnd) {
      fx.reset();
    }
  }

  reset(): void {
    this.shakeEnd = 0;
    this.scene.cameras.main.shakeEffect.reset();
    if (this.timeScale !== 1) this.apply(1);
  }
}

// ============================================================================ the Stage
export interface Pt { x: number; y: number }
/** Draws one frame of a stroke: `t` 0..1 over its life, `age` in ms. */
export type Draw = (pen: Pen, t: number, age: number) => void;
type Num = (u: number) => number;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const easeOut = (t: number): number => { const k = 1 - clamp01(t); return 1 - k * k * k; };
export const easeIn = (t: number): number => { const k = clamp01(t); return k * k; };
/** 0 -> 1 with a small overshoot, for things that punch out of the ground. */
export const backOut = (t: number): number => { const k = clamp01(t) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };

const MAXN = 40;
const PX_ = new Float32Array(MAXN + 1), PY_ = new Float32Array(MAXN + 1);
const pt: Pt = { x: 0, y: 0 };

/** The part of Phaser's multi pipeline a Soup writes to. */
interface Batch {
  vertexViewF32: Float32Array; vertexViewU32: Uint32Array; vertexCount: number; vertexCapacity: number; currentUnit: number;
  currentBatch: { start: number; count: number } | null; currentShader: { vertexComponentCount: number };
  shouldFlush(n: number): boolean; flush(): void; setTexture2D(): number;
}

/**
 * Coloured triangles for one layer and blend mode. They are packed once, while drawing, and copied
 * straight into the sprite batch: a Graphics would queue ~15 commands per triangle and decode them again.
 */
class Soup {
  private xy = new Float32Array(6144);
  private col = new Uint32Array(3072);
  n = 0;
  readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, blend: number) {
    this.g = scene.make.graphics({}, false).setBlendMode(blend);
    type Render = { renderWebGL: (r: Phaser.Renderer.WebGL.WebGLRenderer, src: Phaser.GameObjects.Graphics, cam: Phaser.Cameras.Scene2D.Camera) => void };
    (this.g as unknown as Render).renderWebGL = (r, _src, cam) => this.render(r, cam);
  }

  /** Room for `k` more vertices; returns the index to write at. */
  take(k: number): number {
    const at = this.n;
    this.n += k;
    if (this.n > this.col.length) {
      const size = Math.max(this.n, this.col.length * 2), xy = new Float32Array(size * 2), col = new Uint32Array(size);
      xy.set(this.xy); col.set(this.col); this.xy = xy; this.col = col;
    }
    return at;
  }

  put(i: number, x: number, y: number, c: number): void { this.xy[i * 2] = x; this.xy[i * 2 + 1] = y; this.col[i] = c; }

  private render(r: Phaser.Renderer.WebGL.WebGLRenderer, cam: Phaser.Cameras.Scene2D.Camera): void {
    const n = this.n;
    if (!n) return;
    cam.addToRenderList(this.g);
    const b = r.pipelines.set(this.g.pipeline as Phaser.Renderer.WebGL.WebGLPipeline, this.g) as unknown as Batch;
    r.pipelines.preBatch(this.g);
    const { a, b: mb, c, d, e, f } = (cam as unknown as { matrix: Phaser.GameObjects.Components.TransformMatrix }).matrix, sx = cam.scrollX, sy = cam.scrollY, xy = this.xy, col = this.col;
    let i = 0;
    while (i < n) {
      if (b.shouldFlush(3)) b.flush();
      if (!b.currentBatch) b.setTexture2D();
      const F = b.vertexViewF32, U = b.vertexViewU32, unit = b.currentUnit, stride = b.currentShader.vertexComponentCount;
      const m = Math.min(n - i, Math.floor((b.vertexCapacity - b.vertexCount) / 3) * 3);
      for (let k = 0, o = b.vertexCount * stride; k < m; k++, i++, o += stride) {
        const x = xy[i * 2] - sx, y = xy[i * 2 + 1] - sy;
        F[o] = a * x + c * y + e; F[o + 1] = mb * x + d * y + f; F[o + 2] = 0; F[o + 3] = 0; F[o + 4] = unit; F[o + 5] = 2; U[o + 6] = col[i];
      }
      b.vertexCount += m;
      b.currentBatch!.count = b.vertexCount - b.currentBatch!.start;
    }
    r.pipelines.postBatch(this.g);
  }
}

const pack = (c: number, a: number): number => ((a <= 0 ? 0 : a >= 1 ? 255 : (a * 255) | 0) << 24) | c;

/** Soft-edged vector shapes, one shared triangle soup per layer and blend mode. */
export class Pen {
  private g: Soup;
  /** Share of the curve segments to keep: drops in a crowd, where nobody can count them. */
  detail = 1;
  constructor(private normal: Soup, private light: Soup) { this.g = light; }

  /** Following shapes add light. */
  add(): this { this.g = this.light; return this; }
  /** Following shapes are opaque paint (keeps colour on bright maps, and is the only way to draw darkness). */
  paint(): this { this.g = this.normal; return this; }

  tri(x0: number, y0: number, c0: number, a0: number, x1: number, y1: number, c1: number, a1: number, x2: number, y2: number, c2: number, a2: number): void {
    if (a0 < 0.004 && a1 < 0.004 && a2 < 0.004) return;
    const g = this.g, i = g.take(3);
    g.put(i, x0, y0, pack(c0, a0)); g.put(i + 1, x1, y1, pack(c1, a1)); g.put(i + 2, x2, y2, pack(c2, a2));
  }

  quad(x0: number, y0: number, a0: number, x1: number, y1: number, a1: number, x2: number, y2: number, a2: number, x3: number, y3: number, a3: number, c01: number, c23: number): void {
    this.quadOf(x0, y0, pack(c01, a0), x1, y1, pack(c01, a1), x2, y2, pack(c23, a2), x3, y3, pack(c23, a3));
  }

  /** Quad 0-1-3-2 with packed colours. */
  private quadOf(x0: number, y0: number, p0: number, x1: number, y1: number, p1: number, x2: number, y2: number, p2: number, x3: number, y3: number, p3: number): void {
    const g = this.g, i = g.take(6);
    g.put(i, x0, y0, p0); g.put(i + 1, x1, y1, p1); g.put(i + 2, x2, y2, p2);
    g.put(i + 3, x1, y1, p1); g.put(i + 4, x3, y3, p3); g.put(i + 5, x2, y2, p2);
  }

  /** Flat convex polygon: x0,y0,x1,y1,... */
  poly(p: readonly number[], c: number, a: number): void {
    for (let i = 2; i < p.length - 2; i += 2) this.tri(p[0], p[1], c, a, p[i], p[i + 1], c, a, p[i + 2], p[i + 3], c, a);
  }

  /**
   * Soft ribbon along a path (u = 0 tail .. 1 head). `w` is the half width, `a` the alpha along it;
   * colour runs from c0 at the tail to c1 at the head. `hard` 0..1 keeps the edges solid.
   */
  ribbon(n: number, path: (u: number, o: Pt) => void, w: Num, a: Num, c0: number, c1 = c0, hard = 0): void {
    const m = Math.min(MAXN, Math.max(4, Math.ceil(n * this.detail)));
    for (let i = 0; i <= m; i++) { path(i / m, pt); PX_[i] = pt.x; PY_[i] = pt.y; }
    this.strip(m, w, a, c0, c1, hard);
  }

  /** Same, through explicit points. */
  line(xs: ArrayLike<number>, ys: ArrayLike<number>, count: number, w: Num, a: Num, c0: number, c1 = c0, hard = 0): void {
    const m = Math.min(MAXN, count - 1);
    for (let i = 0; i <= m; i++) { PX_[i] = xs[i]; PY_[i] = ys[i]; }
    this.strip(m, w, a, c0, c1, hard);
  }

  private strip(m: number, w: Num, a: Num, c0: number, c1: number, hard: number): void {
    let lx = 0, ly = 0, rx = 0, ry = 0, pa = 0, pm = 0, pe = 0;
    for (let i = 0; i <= m; i++) {
      const j = i > 0 ? i - 1 : 0, k = i < m ? i + 1 : m, u = i / m;
      const tx = PX_[k] - PX_[j], ty = PY_[k] - PY_[j], hw = w(u) / (Math.sqrt(tx * tx + ty * ty) || 1);
      const nx = -ty * hw, ny = tx * hw, x = PX_[i], y = PY_[i], al = a(u), c = c0 === c1 ? c0 : mix(c0, c1, u);
      const cm = pack(c, al), ce = pack(c, al * hard);
      if (i > 0 && (pa > 0.004 || al > 0.004)) {
        const px = PX_[i - 1], py = PY_[i - 1];
        this.quadOf(px, py, pm, lx, ly, pe, x, y, cm, x + nx, y + ny, ce);
        this.quadOf(px, py, pm, rx, ry, pe, x, y, cm, x - nx, y - ny, ce);
      }
      lx = x + nx; ly = y + ny; rx = x - nx; ry = y - ny; pa = al; pm = cm; pe = ce;
    }
  }

  /** Pointed sliver of light: a lens from a to b, fattest at `belly`. */
  lens(x0: number, y0: number, x1: number, y1: number, w: number, c: number, a: number, belly = 0.5): void {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * w, ny = ((x1 - x0) / l) * w;
    const mx = x0 + (x1 - x0) * belly, my = y0 + (y1 - y0) * belly;
    this.tri(x0, y0, c, a * 0.7, mx, my, c, a, mx + nx, my + ny, c, 0); this.tri(x0, y0, c, a * 0.7, mx, my, c, a, mx - nx, my - ny, c, 0);
    this.tri(x1, y1, c, a * 0.7, mx, my, c, a, mx + nx, my + ny, c, 0); this.tri(x1, y1, c, a * 0.7, mx, my, c, a, mx - nx, my - ny, c, 0);
  }

  /** Soft filled ellipse, fading to nothing at its rim. */
  blob(x: number, y: number, rx: number, ry: number, c: number, a: number, n = 16): void {
    if (a < 0.004) return;
    let px = x + rx, py = y, mx = x + rx * 0.55, my = y;
    for (let i = 1; i <= n; i++) {
      const k = (i / n) * Math.PI * 2, cx = Math.cos(k), cy = Math.sin(k), qx = x + cx * rx, qy = y + cy * ry, nx = x + cx * rx * 0.55, ny = y + cy * ry * 0.55;
      this.tri(x, y, c, a, mx, my, c, a * 0.8, nx, ny, c, a * 0.8);
      this.quad(mx, my, a * 0.8, px, py, 0, nx, ny, a * 0.8, qx, qy, 0, c, c);
      px = qx; py = qy; mx = nx; my = ny;
    }
  }

  /** Soft ellipse outline (ground ripples, collapsing rings). */
  oval(x: number, y: number, rx: number, ry: number, w: number, c: number, a: number, n = 28): void {
    this.ribbon(n, (u, o) => { const k = u * Math.PI * 2; o.x = x + Math.cos(k) * rx; o.y = y + Math.sin(k) * ry; }, () => w, () => a, c);
  }

  /**
   * One frame of a blade's wake: tail `a0` .. head `a1` on a tilted ellipse, razor edge outside,
   * fading inward, thickening toward the head and closing in a point.
   */
  crescent(x: number, y: number, r: number, squash: number, rot: number, flip: number, a0: number, a1: number, thick: number, c0: number, c1: number, alpha: number, floor = Infinity): void {
    const n = Math.max(6, Math.min(24, Math.ceil(Math.abs(a1 - a0) * 7))), cr = Math.cos(rot), sr = Math.sin(rot);
    let ox = 0, oy = 0, mx = 0, my = 0, ix = 0, iy = 0, pa = 0, pc = c0;
    for (let i = 0; i <= n; i++) {
      const u = i / n, k = a0 + (a1 - a0) * u, th = thick * Math.pow(u, 0.9) * (u > 0.86 ? (1 - u) / 0.14 : 1);
      const ex = Math.cos(k), ey = Math.sin(k) * squash, vx = (ex * cr - ey * sr) * flip, vy = ex * sr + ey * cr;
      const al = alpha * Math.pow(u, 1.3), c = mix(c0, c1, u);
      // a cut that reaches the floor drags along it instead of passing through
      const x0 = x + vx * r, y0 = Math.min(floor, y + vy * r), x1 = x + vx * (r - th * 0.3), y1 = Math.min(floor - 0.4, y + vy * (r - th * 0.3)), x2 = x + vx * (r - th), y2 = Math.min(floor - 1.2, y + vy * (r - th));
      if (i > 0) {
        this.quad(ox, oy, pa, mx, my, pa * 0.62, x0, y0, al, x1, y1, al * 0.62, pc, c);
        this.quad(mx, my, pa * 0.62, ix, iy, 0, x1, y1, al * 0.62, x2, y2, 0, pc, c);
      }
      ox = x0; oy = y0; mx = x1; my = y1; ix = x2; iy = y2; pa = al; pc = c;
    }
  }
}

interface Stroke { draw: Draw; age: number; life: number; delay: number; pen: Pen }
export interface Chunk {
  frame: string; atlas?: string; x: number; y: number; vx: number; vy: number;
  /** Ground height it lands on; undefined falls through. */
  floor?: number;
  g?: number; bounce?: number; life: number; scale?: number; tint?: number; tintEnd?: number; light?: boolean; delay?: number;
  /** Called once on first touch of the ground. */
  land?: (x: number, y: number) => void;
}
interface LiveChunk { c: Chunk; img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; rot: number; vr: number; age: number; hits: number }

export class Stage {
  static readonly STROKES = 260;
  static readonly CHUNKS = 260;
  private strokes: Stroke[] = [];
  private chunks: LiveChunk[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private pens = new Map<LayerName, { pen: Pen; g: Soup[] }>();
  private mirrors: { img: Phaser.GameObjects.Image; src: Phaser.GameObjects.Sprite; age: number; life: number }[] = [];
  private dirty = false;
  private dead = false;
  /** FX time in ms (slows with hit-stop). */
  clock = 0;

  constructor(private ctx: FxCtx) {}

  /** 1 when quiet .. 0.35 when the screen is crowded: scale decorative counts by it. */
  get calm(): number { return Math.max(0.35, 1 - Math.max(this.strokes.length / Stage.STROKES, this.chunks.length / Stage.CHUNKS, this.ctx.p.count / 2200) * 0.8); }

  private penOf(layer: LayerName): Pen {
    let e = this.pens.get(layer);
    if (!e) {
      const mk = (blend: number) => {
        const s = new Soup(this.ctx.scene, blend);
        this.ctx.p.layers[layer].addAt(s.g, 0);
        return s;
      };
      const light = mk(1 /* ADD */), normal = mk(0 /* NORMAL */);
      e = { pen: new Pen(normal, light), g: [normal, light] };
      this.pens.set(layer, e);
    }
    return e.pen;
  }

  /** `must`: the stroke is the thing itself (a shot in flight), so a crowded screen may not drop it. */
  paint(life: number, draw: Draw, layer: LayerName = 'front', delay = 0, must = false): void {
    if (this.dead || (!must && this.strokes.length >= Stage.STROKES)) return;
    this.strokes.push({ draw, age: 0, life, delay, pen: this.penOf(layer) });
  }

  chunk(c: Chunk): void {
    if (this.dead || this.chunks.length >= Stage.CHUNKS) return;
    const img = this.pool.pop() ?? this.ctx.scene.make.image({ key: PX, frame: 'chip' }, false);
    img.setTexture(c.atlas ?? PX, c.frame).setBlendMode(c.light ? 1 : 0).setVisible(false).setActive(true).setTint(c.tint ?? 0xffffff);
    this.ctx.p.layers.front.add(img);
    this.chunks.push({ c, img, x: c.x, y: c.y, vx: c.vx, vy: c.vy, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 22, age: -(c.delay ?? 0), hits: 0 });
  }

  /** Live copy of a sprite above the screen dim, so an ultimate's caster stands out of the dark. */
  spotlight(src: Phaser.GameObjects.Sprite, life: number): void {
    if (this.dead || this.mirrors.length >= 3 || this.mirrors.some((m) => m.src === src)) return;
    const img = this.ctx.scene.make.image({ key: src.texture.key, frame: src.frame.name }, false);
    this.ctx.p.layers.screen.add(img);
    this.mirrors.push({ img, src, age: 0, life });
    this.pose(this.mirrors[this.mirrors.length - 1]);
  }

  private pose(m: { img: Phaser.GameObjects.Image; src: Phaser.GameObjects.Sprite; age: number; life: number }): void {
    const { img, src } = m, t = m.age / m.life;
    img.setTexture(src.texture.key, src.frame.name).setPosition(src.x, src.y).setOrigin(src.originX, src.originY).setFlipX(src.flipX)
      .setScale(src.scaleX, src.scaleY).setRotation(src.rotation).setAlpha((t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4) * src.alpha).setVisible(src.visible);
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.dirty) { for (const e of this.pens.values()) for (const g of e.g) g.n = 0; this.dirty = false; }
    const S = this.strokes, detail = S.length < 50 ? 1 : S.length < 130 ? 0.75 : 0.58;
    for (const e of this.pens.values()) e.pen.detail = detail;
    let w = 0;
    for (let i = 0; i < S.length; i++) { // in place, in order: paint order is stable
      const s = S[i];
      if (s.delay > 0) { s.delay -= dt; S[w++] = s; continue; }
      s.age += dt;
      if (s.age >= s.life) continue;
      s.pen.add();
      s.draw(s.pen, s.age / s.life, s.age);
      this.dirty = true;
      S[w++] = s;
    }
    S.length = w;

    const k = dt / 1000;
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const p = this.chunks[i], c = p.c;
      p.age += dt;
      if (p.age < 0) continue;
      if (p.age >= c.life) {
        this.release(p.img);
        this.chunks[i] = this.chunks[this.chunks.length - 1]; this.chunks.pop();
        continue;
      }
      p.vy += (c.g ?? 760) * k;
      p.x += p.vx * k; p.y += p.vy * k; p.rot += p.vr * k;
      if (c.floor !== undefined && p.y > c.floor && p.vy > 0) {
        p.y = c.floor;
        if (p.hits++ === 0) c.land?.(p.x, c.floor);
        const b = c.bounce ?? 0.42;
        if (p.vy * b < 26) { p.vy = 0; p.vx *= 0.7; p.vr = 0; } else { p.vy *= -b; p.vx *= 0.62; p.vr *= -0.6; }
      }
      const t = p.age / c.life, sc = c.scale ?? 1;
      p.img.setPosition(p.x, p.y).setRotation(p.rot).setScale(sc).setAlpha(t > 0.7 ? (1 - t) / 0.3 : 1).setVisible(true);
      if (c.tintEnd !== undefined) p.img.setTint(mix(c.tint ?? 0xffffff, c.tintEnd, t));
    }
    for (let i = this.mirrors.length - 1; i >= 0; i--) {
      const m = this.mirrors[i];
      m.age += dt;
      if (m.age >= m.life || !m.src.active) { m.img.destroy(); this.mirrors.splice(i, 1); } else this.pose(m);
    }
  }

  private release(img: Phaser.GameObjects.Image): void { img.setVisible(false).setActive(false); this.pool.push(img); }

  destroy(): void {
    this.dead = true;
    this.strokes = [];
    for (const c of this.chunks) c.img.destroy();
    for (const i of this.pool) i.destroy();
    for (const m of this.mirrors) m.img.destroy();
    for (const e of this.pens.values()) for (const s of e.g) s.g.destroy();
    this.chunks = []; this.pool = []; this.mirrors = []; this.pens.clear();
  }
}

const stages = new WeakMap<FxCtx, Stage>();
export function stage(ctx: FxCtx): Stage {
  let s = stages.get(ctx);
  if (!s) { s = new Stage(ctx); stages.set(ctx, s); }
  return s;
}
