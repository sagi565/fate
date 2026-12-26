// Pooled, budgeted particle system. One Phaser Image per live particle, drawn from two atlases
// (soft light + crisp pixels) so WebGL batches nearly everything in a couple of draw calls.
import Phaser from 'phaser';
import { PAINT, PX, SOFT } from './textures';
import { mix } from './color';
import { snap as snapPx } from '../core/display';

/** Depth bands, interleaved with T6's entity depths (core/world/entities.ts DEPTH). */
export const FX_DEPTH = {
  ground: 165,   // zone decals, summoning circles, floor light (just under T6 shadows at 170)
  behind: 175,   // auras and glows behind characters (npc 180, mob 200, player 220, self 240)
  entities: 212, // our summons / projectiles / terrain: above mobs, below players
  front: 260,    // slashes, sparks, bursts in front of every character
  weather: 650,  // rain, snow, sky tint (under nameplates at 700)
  numbers: 820,  // damage numbers above nameplates
  screen: 1500,  // full-screen flashes & cinematics (under T6 banners at 1900+)
} as const;
export type LayerName = keyof typeof FX_DEPTH;

export type Blend = 'normal' | 'add' | 'screen' | 'multiply';
const BLEND: Record<Blend, number> = {
  normal: Phaser.BlendModes.NORMAL, add: Phaser.BlendModes.ADD, screen: Phaser.BlendModes.SCREEN, multiply: Phaser.BlendModes.MULTIPLY,
};

type Range = number | readonly [number, number];
export interface Emit {
  frame: string;
  atlas?: 'soft' | 'px' | string;       // texture key or one of our atlases (default: soft unless px frame)
  x: number; y: number;
  vx?: number; vy?: number;
  ax?: number; ay?: number;              // acceleration px/s^2 (ay = gravity)
  drag?: number;                         // exponential velocity damping per second
  life: number;                          // ms
  delay?: number;                        // ms before appearing
  scale?: Range; scaleY?: number;        // scaleY multiplier (squash)
  scaleEase?: 'linear' | 'out' | 'in' | 'pop' | 'swell'; // swell: s0 -> s1 at 40% of life -> s0
  alpha?: Range; fadeIn?: number; fadeOut?: number; // fractions of life
  flicker?: number;                      // 0..1 random alpha flicker
  tint?: number | readonly [number, number] | readonly [number, number, number]; // constant, from->to, or birth->middle->death
  tintTop?: number;                      // colour of the sprite's top edge (hot base, coloured tip): blends from `tint` below
  rot?: number; vrot?: number;           // radians, radians/s
  align?: boolean;                       // rotation follows velocity
  stretch?: number;                      // extra scaleX per px/s of speed (motion streaks)
  wobble?: readonly [number, number];    // [amplitude px, frequency Hz] horizontal sway
  blend?: Blend;
  layer?: LayerName;
  snap?: boolean;                        // align to the backbuffer pixel grid (tiny crisp particles)
  follow?: () => { x: number; y: number } | undefined; // move with an anchor (x/y become offsets)
  scrollFactor?: number;
  originY?: number;
  flipX?: boolean;
  owner?: string;                        // budget key (player id)
  frames?: readonly string[];            // flipbook (same atlas and size as `frame`), looped at `fps` or played once over life
  fps?: number;
  turb?: number;                         // turbulence: random swirling push, px/s^2 (smoke, embers, leaves)
  tumble?: number;                       // Hz: flips around its own axis like a falling leaf or a coin
  floor?: number;                        // ground y: the particle lands there instead of falling through
  bounce?: number;                       // 0..1 speed kept on landing (default 0.35)
}

/** Everything the update loop reads, copied out of the Emit: these records all share one shape, Emits do not. */
interface Live {
  img: Phaser.GameObjects.Image;
  ax: number; ay: number; drag: number; turb: number; floor: number; bounce: number;
  wob: readonly [number, number] | undefined; follow: Emit['follow']; snap: boolean;
  ease: Emit['scaleEase']; fi: number; fo: number; flicker: number; sq: number;
  align: boolean; stretch: number; tumble: number; frames: readonly string[] | undefined; fps: number;
  top: number; owner: string | undefined; layer: LayerName;
  age: number; life: number; delay: number;
  x: number; y: number; vx: number; vy: number; rot: number;
  s0: number; s1: number; a0: number; a1: number; c0: number; c1: number;
  phase: number; cm: number; vr: number; rest: boolean; shown: boolean; fr: number;
}

const rangeA = (r: Range | undefined, d: number): number => (r === undefined ? d : typeof r === 'number' ? r : r[0]);
const rangeB = (r: Range | undefined, d: number): number => (r === undefined ? d : typeof r === 'number' ? r : r[1]);

// ============================================================================ ribbons
export interface RibbonOpts {
  frame: string; atlas?: string;         // painted left (tail) to right (head)
  width: number;                         // full width at the head, world units
  ms: number;                            // how much of the past the ribbon covers
  head: number; tail: number;            // colours
  alpha?: number; blend?: Blend; layer?: LayerName;
  wave?: number; waveHz?: number;        // px the tail sways sideways, and how fast
  jag?: number;                          // px of random kinks (electric)
}

const HIST = 40, SEG = 14;

/** A continuous, tapering strip through the last `ms` of a moving point. Created by Particles.ribbon(). */
export class Ribbon {
  private hx = new Float32Array(HIST); private hy = new Float32Array(HIST); private ht = new Float32Array(HIST);
  private n = 0; private at = 0; private clock = 0;
  private kinks = new Float32Array(SEG); private kinkAt = 0;
  private phase = Math.random() * 6.28;
  private px = new Float32Array(SEG); private py = new Float32Array(SEG);
  alpha: number; width: number;
  dead = false; private ending = false;

  constructor(readonly rope: Phaser.GameObjects.Rope, readonly o: RibbonOpts) {
    this.alpha = o.alpha ?? 1; this.width = o.width;
    for (let i = 0; i < SEG; i++) {
      const c = mix(o.tail, o.head, i / (SEG - 1));
      rope.colors[i * 2] = rope.colors[i * 2 + 1] = c;
    }
  }

  /** Extend the ribbon to (x, y). Call once per frame while the thing is alive. */
  push(x: number, y: number): void {
    if (this.n) {
      const dx = x - this.hx[this.at], dy = y - this.hy[this.at];
      if (dx * dx + dy * dy < 0.25) return;
    }
    // several pushes inside one clock tick (hit-stop) just move the head
    if (!this.n || this.clock > this.ht[this.at]) { this.at = (this.at + 1) % HIST; this.n = Math.min(HIST, this.n + 1); }
    this.hx[this.at] = x; this.hy[this.at] = y; this.ht[this.at] = this.clock;
  }

  /** Forget the past (teleports). */
  cut(): void { this.n = 0; }
  /** Let the tail catch up with the head, then free itself. */
  end(): void { this.ending = true; }

  /** @internal */
  step(dtMs: number): void {
    this.clock += dtMs;
    const { rope, o, n, hx, hy, ht, px, py } = this;
    const newest = this.at, oldest = (this.at - n + 1 + HIST) % HIST;
    const tEnd = this.clock - o.ms;
    const tHead = n ? ht[newest] : 0, tTail = n ? Math.max(tEnd, ht[oldest]) : 0;
    if (n < 2 || tHead - tTail < 1) { rope.visible = false; if (this.ending) this.dead = true; return; }
    // resample the history evenly in time, tail first
    let k = oldest;
    for (let i = 0; i < SEG; i++) {
      const t = tTail + ((tHead - tTail) * i) / (SEG - 1);
      while (k !== newest && ht[(k + 1) % HIST] < t) k = (k + 1) % HIST;
      const j = k === newest ? k : (k + 1) % HIST, span = ht[j] - ht[k];
      const f = span > 0 ? Math.max(0, Math.min(1, (t - ht[k]) / span)) : 1;
      px[i] = hx[k] + (hx[j] - hx[k]) * f; py[i] = hy[k] + (hy[j] - hy[k]) * f;
    }
    if (o.jag && this.clock >= this.kinkAt) {
      this.kinkAt = this.clock + 45;
      for (let i = 1; i < SEG - 1; i++) this.kinks[i] = (Math.random() * 2 - 1) * o.jag;
    }
    // a young or dying ribbon is short: scale its width with its length so it never looks like a blob
    const len = Math.hypot(px[SEG - 1] - px[0], py[SEG - 1] - py[0]);
    const half = this.width * 0.5 * Math.min(1, len / (this.width * 1.2));
    const v = rope.vertices, al = rope.alphas, w = this.clock * 0.00628 * (o.waveHz ?? 2.5);
    let nx = 0, ny = 1;
    for (let i = 0; i < SEG; i++) {
      const a = Math.max(0, i - 1), b = Math.min(SEG - 1, i + 1);
      const dx = px[b] - px[a], dy = py[b] - py[a], l = Math.hypot(dx, dy);
      if (l > 0.01) { nx = dy / l; ny = -dx / l; }
      const t = i / (SEG - 1), back = 1 - t;
      const sway = (o.wave ? Math.sin(w + this.phase + back * 7) * o.wave * back : 0) + this.kinks[i];
      const cx = px[i] + nx * sway, cy = py[i] + ny * sway, h = half * (0.12 + 0.88 * Math.sqrt(t));
      v[i * 4] = cx + nx * h; v[i * 4 + 1] = cy + ny * h; v[i * 4 + 2] = cx - nx * h; v[i * 4 + 3] = cy - ny * h;
      al[i * 2] = al[i * 2 + 1] = this.alpha * Math.min(1, t * 1.6);
    }
    rope.dirty = false;
    rope.visible = true;
  }
}

export class Particles {
  static readonly PER_OWNER = 300;
  static readonly GLOBAL = 2200;
  static readonly RIBBONS = 90;

  private live: Live[] = [];
  /** Spare images stay in the layer they were last drawn in: moving one between display lists is a linear search. */
  private pool: Record<LayerName, Phaser.GameObjects.Image[]> = { ground: [], behind: [], entities: [], front: [], weather: [], numbers: [], screen: [] };
  private images = 0;
  private spare: Live[] = [];
  private ribbons: Ribbon[] = [];
  private time = 0;
  private owners = new Map<string, number>();
  readonly layers: Record<LayerName, Phaser.GameObjects.Layer>;

  constructor(private scene: Phaser.Scene) {
    const mk = (d: number) => scene.add.layer().setDepth(d);
    this.layers = {
      ground: mk(FX_DEPTH.ground), behind: mk(FX_DEPTH.behind), entities: mk(FX_DEPTH.entities), front: mk(FX_DEPTH.front),
      weather: mk(FX_DEPTH.weather), numbers: mk(FX_DEPTH.numbers), screen: mk(FX_DEPTH.screen),
    };
  }

  get count(): number { return this.live.length; }
  ownerCount(owner: string): number { return this.owners.get(owner) ?? 0; }

  /** Room left for an owner (use to scale down emission counts gracefully). */
  room(owner?: string): number {
    const g = Particles.GLOBAL - this.live.length;
    return owner ? Math.min(g, Particles.PER_OWNER - this.ownerCount(owner)) : g;
  }

  emit(e: Emit): boolean {
    if (this.live.length >= Particles.GLOBAL) return false;
    if (e.owner) {
      const n = this.owners.get(e.owner) ?? 0;
      if (n >= Particles.PER_OWNER) return false;
      this.owners.set(e.owner, n + 1);
    }
    const layer = e.layer ?? 'front';
    const img = this.take(layer);
    const tex = e.atlas === 'px' ? PX : e.atlas === 'soft' || e.atlas === undefined ? SOFT : e.atlas;
    img.setTexture(tex, e.frame);
    img.setBlendMode(BLEND[e.blend ?? 'normal']);
    img.setScrollFactor(e.scrollFactor ?? 1);
    img.setOrigin(0.5, e.originY ?? 0.5).setFlipX(!!e.flipX);
    const tint = e.tint;
    const c0 = tint === undefined ? 0xffffff : typeof tint === 'number' ? tint : tint[0];
    const c1 = tint === undefined ? c0 : typeof tint === 'number' ? tint : tint.length === 3 ? tint[2] : tint[1];
    const cm = tint !== undefined && typeof tint !== 'number' && tint.length === 3 ? tint[1] : -1;
    if (e.tintTop === undefined) img.setTint(c0); else img.setTint(e.tintTop, e.tintTop, c0, c0);
    const p: Live = this.spare.pop() ?? ({} as Live);
    p.img = img;
    p.ax = e.ax ?? 0; p.ay = e.ay ?? 0; p.drag = e.drag ?? 0; p.turb = e.turb ?? 0; p.floor = e.floor ?? Infinity; p.bounce = e.bounce ?? 0.35;
    p.wob = e.wobble; p.follow = e.follow; p.snap = !!e.snap;
    p.ease = e.scaleEase; p.fi = e.fadeIn ?? 0; p.fo = e.fadeOut ?? 0.35; p.flicker = e.flicker ?? 0; p.sq = e.scaleY ?? 1;
    p.align = !!e.align; p.stretch = e.stretch ?? 0; p.tumble = e.tumble ?? 0; p.frames = e.frames; p.fps = e.fps ?? 0;
    p.top = e.tintTop ?? -1; p.owner = e.owner; p.layer = layer;
    p.age = 0; p.life = Math.max(1, e.life); p.delay = e.delay ?? 0;
    p.x = e.x; p.y = e.y; p.vx = e.vx ?? 0; p.vy = e.vy ?? 0; p.rot = e.rot ?? 0; p.vr = e.vrot ?? 0;
    p.s0 = rangeA(e.scale, 1); p.s1 = rangeB(e.scale, p.s0); p.a0 = rangeA(e.alpha, 1); p.a1 = rangeB(e.alpha, p.a0);
    p.c0 = c0; p.c1 = c1; p.cm = cm; p.phase = Math.random() * Math.PI * 2; p.rest = false; p.shown = false; p.fr = -1;
    this.live.push(p);
    return true;
  }

  private take(layer: LayerName): Phaser.GameObjects.Image {
    let img = this.pool[layer].pop();
    if (!img) {
      // borrow from another layer only once the image budget is used up
      if (this.images >= Particles.GLOBAL) for (const k in this.pool) { img = this.pool[k as LayerName].pop(); if (img) break; }
      if (!img) { img = this.scene.make.image({ x: 0, y: 0, key: SOFT, frame: 'glow' }, false); this.images++; }
      this.layers[layer].add(img);
    }
    return img.setVisible(false).setActive(true);
  }

  /** A ribbon trail that follows a moving point, or null when unavailable (budget spent, no WebGL). */
  ribbon(o: RibbonOpts): Ribbon | null {
    if (this.ribbons.length >= Particles.RIBBONS || this.scene.game.renderer.type !== Phaser.WEBGL) return null;
    const pts = Array.from({ length: SEG }, (_, i) => new Phaser.Math.Vector2(i, 0));
    const rope = this.scene.make.rope({ x: 0, y: 0, key: o.atlas ?? PAINT, frame: o.frame, points: pts } as never, false);
    rope.setBlendMode(BLEND[o.blend ?? 'add']).setVisible(false);
    this.layers[o.layer ?? 'entities'].add(rope);
    const r = new Ribbon(rope, o);
    this.ribbons.push(r);
    return r;
  }

  /** Emit `n` particles produced by `make(i)`. Returns how many were accepted. */
  burst(n: number, make: (i: number) => Emit): number {
    let ok = 0;
    for (let i = 0; i < n; i++) if (this.emit(make(i))) ok++; else break;
    return ok;
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    this.time += dt;
    const T = this.time;
    for (let i = this.ribbons.length - 1; i >= 0; i--) {
      const r = this.ribbons[i];
      if (dtMs > 0) r.step(dtMs);
      if (r.dead) { r.rope.destroy(); this.ribbons.splice(i, 1); }
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      if (p.delay > 0) { p.delay -= dtMs; if (p.delay > 0) continue; }
      p.age += dtMs;
      if (p.age >= p.life) { this.kill(i); continue; }
      const t = p.age / p.life;
      if (!p.rest) {
        if (p.ax) p.vx += p.ax * dt;
        if (p.ay) p.vy += p.ay * dt;
        if (p.turb) {
          p.vx += Math.sin(p.y * 0.07 + T * 2.1 + p.phase) * p.turb * dt;
          p.vy += Math.sin(p.x * 0.06 - T * 1.7 + p.phase * 1.7) * p.turb * 0.6 * dt;
        }
        if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.vr) p.rot += p.vr * dt;
        if (p.y > p.floor && p.vy > 0) {
          p.y = p.floor;
          p.vy *= -p.bounce; p.vx *= 0.6; p.vr *= 0.5;
          if (p.vy > -24) { p.rest = true; p.vx = p.vy = 0; }
        }
      }

      let x = p.x, y = p.y;
      if (p.wob) x += Math.sin(p.phase + (p.age / 1000) * p.wob[1] * Math.PI * 2) * p.wob[0];
      if (p.follow) { const a = p.follow(); if (a) { x += a.x; y += a.y; } }
      if (p.snap) { x = snapPx(x); y = snapPx(y); } // device-pixel grid, not world units: no 1-unit jitter at high zoom

      let s: number;
      switch (p.ease) {
        case 'out': s = p.s0 + (p.s1 - p.s0) * (1 - (1 - t) * (1 - t)); break;
        case 'in': s = p.s0 + (p.s1 - p.s0) * t * t; break;
        case 'pop': { // overshoot from s0 to s1 then settle
          const k = t < 0.18 ? (t / 0.18) * 1.22 : 1.22 - 0.22 * Math.min(1, (t - 0.18) / 0.22);
          s = p.s0 + (p.s1 - p.s0) * k; break;
        }
        case 'swell': { const k = t < 0.4 ? t / 0.4 : (1 - t) / 0.6; s = p.s0 + (p.s1 - p.s0) * k * (2 - k); break; }
        default: s = p.s0 + (p.s1 - p.s0) * t;
      }
      let a = p.a0 + (p.a1 - p.a0) * t;
      const fi = p.fi, fo = p.fo;
      if (fi > 0 && t < fi) a *= t / fi;
      if (fo > 0 && t > 1 - fo) a *= (1 - t) / fo;
      if (p.flicker) a *= 1 - p.flicker * Math.random();

      const img = p.img;
      let rot = p.rot, sx = s, sy = s * p.sq;
      if (!p.rest) {
        if (p.align) rot = Math.atan2(p.vy, p.vx);
        if (p.stretch) sx = s + Math.sqrt(p.vx * p.vx + p.vy * p.vy) * p.stretch;
        if (p.tumble) sy *= Math.cos(p.phase + (p.age / 1000) * p.tumble * 6.283);
      } else if (p.align) rot = 0;
      if (p.frames) {
        const n = p.frames.length, f = p.fps ? ((p.age / 1000) * p.fps + p.phase) % n | 0 : Math.min(n - 1, (t * n) | 0);
        if (f !== p.fr) { p.fr = f; img.setFrame(p.frames[f], false, false); }
      }
      img.setPosition(x, y).setRotation(rot).setScale(sx, sy).setAlpha(a < 0 ? 0 : a > 1 ? 1 : a);
      if (!p.shown) { p.shown = true; img.setVisible(true); }
      if (p.cm >= 0) this.tint(img, t < 0.5 ? mix(p.c0, p.cm, t * 2) : mix(p.cm, p.c1, t * 2 - 1), p.top);
      else if (p.c0 !== p.c1) this.tint(img, mix(p.c0, p.c1, t), p.top);
    }
  }

  private tint(img: Phaser.GameObjects.Image, c: number, top: number): void {
    if (top < 0) img.setTint(c); else img.setTint(top, top, c, c);
  }

  private kill(i: number): void {
    const p = this.live[i];
    const last = this.live.pop()!;
    if (i < this.live.length) this.live[i] = last;
    if (p.owner) {
      const n = (this.owners.get(p.owner) ?? 1) - 1;
      if (n <= 0) this.owners.delete(p.owner); else this.owners.set(p.owner, n);
    }
    p.img.setVisible(false).setActive(false);
    this.pool[p.layer].push(p.img);
    p.follow = undefined;
    this.spare.push(p);
  }

  clear(): void {
    while (this.live.length) this.kill(this.live.length - 1);
    for (const r of this.ribbons) { r.dead = true; r.rope.destroy(); }
    this.ribbons = [];
  }

  destroy(): void {
    this.clear();
    for (const l of Object.values(this.pool)) { for (const img of l) img.destroy(); l.length = 0; }
    this.images = 0; this.spare = [];
    for (const l of Object.values(this.layers)) l.destroy();
  }
}
