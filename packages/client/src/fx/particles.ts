// Pooled, budgeted particle system. One Phaser Image per live particle, drawn from two atlases
// (soft light + crisp pixels) so WebGL batches nearly everything in a couple of draw calls.
import Phaser from 'phaser';
import { PX, SOFT } from './textures';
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
  scaleEase?: 'linear' | 'out' | 'in' | 'pop';
  alpha?: Range; fadeIn?: number; fadeOut?: number; // fractions of life
  flicker?: number;                      // 0..1 random alpha flicker
  tint?: number | readonly [number, number];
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
}

interface Live {
  img: Phaser.GameObjects.Image;
  e: Emit;
  age: number; life: number; delay: number;
  x: number; y: number; vx: number; vy: number; rot: number;
  s0: number; s1: number; a0: number; a1: number; c0: number; c1: number;
  phase: number;
}

const rangeA = (r: Range | undefined, d: number): number => (r === undefined ? d : typeof r === 'number' ? r : r[0]);
const rangeB = (r: Range | undefined, d: number): number => (r === undefined ? d : typeof r === 'number' ? r : r[1]);

export class Particles {
  static readonly PER_OWNER = 300;
  static readonly GLOBAL = 2200;

  private live: Live[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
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
    const img = this.pool.pop() ?? this.scene.make.image({ x: 0, y: 0, key: SOFT, frame: 'glow' }, false);
    const tex = e.atlas === 'px' ? PX : e.atlas === 'soft' || e.atlas === undefined ? SOFT : e.atlas;
    img.setTexture(tex, e.frame);
    img.setBlendMode(BLEND[e.blend ?? 'normal']);
    img.setScrollFactor(e.scrollFactor ?? 1);
    img.setOrigin(0.5, e.originY ?? 0.5).setFlipX(!!e.flipX);
    img.setVisible(false).setActive(true);
    this.layers[e.layer ?? 'front'].add(img);
    const c0 = e.tint === undefined ? 0xffffff : typeof e.tint === 'number' ? e.tint : e.tint[0];
    const c1 = e.tint === undefined ? c0 : typeof e.tint === 'number' ? e.tint : e.tint[1];
    this.live.push({
      img, e, age: 0, life: Math.max(1, e.life), delay: e.delay ?? 0,
      x: e.x, y: e.y, vx: e.vx ?? 0, vy: e.vy ?? 0, rot: e.rot ?? 0,
      s0: rangeA(e.scale, 1), s1: rangeB(e.scale, rangeA(e.scale, 1)),
      a0: rangeA(e.alpha, 1), a1: rangeB(e.alpha, rangeA(e.alpha, 1)),
      c0, c1, phase: Math.random() * Math.PI * 2,
    });
    return true;
  }

  /** Emit `n` particles produced by `make(i)`. Returns how many were accepted. */
  burst(n: number, make: (i: number) => Emit): number {
    let ok = 0;
    for (let i = 0; i < n; i++) if (this.emit(make(i))) ok++; else break;
    return ok;
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      if (p.delay > 0) { p.delay -= dtMs; if (p.delay > 0) continue; }
      p.age += dtMs;
      if (p.age >= p.life) { this.kill(i); continue; }
      const e = p.e, t = p.age / p.life;
      p.vx += (e.ax ?? 0) * dt; p.vy += (e.ay ?? 0) * dt;
      if (e.drag) { const k = Math.exp(-e.drag * dt); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += (e.vrot ?? 0) * dt;

      let x = p.x, y = p.y;
      if (e.wobble) x += Math.sin(p.phase + (p.age / 1000) * e.wobble[1] * Math.PI * 2) * e.wobble[0];
      if (e.follow) { const a = e.follow(); if (a) { x += a.x; y += a.y; } }
      if (e.snap) { x = snapPx(x); y = snapPx(y); } // device-pixel grid, not world units: no 1-unit jitter at high zoom

      let s: number;
      switch (e.scaleEase) {
        case 'out': s = p.s0 + (p.s1 - p.s0) * (1 - (1 - t) * (1 - t)); break;
        case 'in': s = p.s0 + (p.s1 - p.s0) * t * t; break;
        case 'pop': { // overshoot from s0 to s1 then settle
          const k = t < 0.18 ? (t / 0.18) * 1.22 : 1.22 - 0.22 * Math.min(1, (t - 0.18) / 0.22);
          s = p.s0 + (p.s1 - p.s0) * k; break;
        }
        default: s = p.s0 + (p.s1 - p.s0) * t;
      }
      let a = p.a0 + (p.a1 - p.a0) * t;
      const fi = e.fadeIn ?? 0, fo = e.fadeOut ?? 0.35;
      if (fi > 0 && t < fi) a *= t / fi;
      if (fo > 0 && t > 1 - fo) a *= (1 - t) / fo;
      if (e.flicker) a *= 1 - e.flicker * Math.random();

      const img = p.img;
      let rot = p.rot, sx = s;
      if (e.align) rot = Math.atan2(p.vy, p.vx);
      if (e.stretch) sx = s + Math.hypot(p.vx, p.vy) * e.stretch;
      img.setPosition(x, y).setRotation(rot).setScale(sx, s * (e.scaleY ?? 1)).setAlpha(Math.max(0, Math.min(1, a))).setVisible(true);
      if (p.c0 !== p.c1) img.setTint(mix(p.c0, p.c1, t)); else img.setTint(p.c0);
    }
  }

  private kill(i: number): void {
    const p = this.live[i];
    const last = this.live.pop()!;
    if (i < this.live.length) this.live[i] = last;
    if (p.e.owner) {
      const n = (this.owners.get(p.e.owner) ?? 1) - 1;
      if (n <= 0) this.owners.delete(p.e.owner); else this.owners.set(p.e.owner, n);
    }
    p.img.setVisible(false).setActive(false);
    this.pool.push(p.img);
  }

  clear(): void {
    while (this.live.length) this.kill(this.live.length - 1);
  }

  destroy(): void {
    this.clear();
    for (const img of this.pool) img.destroy();
    this.pool = [];
    for (const l of Object.values(this.layers)) l.destroy();
  }
}
