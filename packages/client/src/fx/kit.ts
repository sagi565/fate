// Shared FX context + reusable effect building blocks ("verbs") used by every FX module.
import type Phaser from 'phaser';
import type { Facing, SkillVisual } from '@fate/shared';
import type { AudioApi } from '../contracts';
import { Particles, type Emit, type LayerName } from './particles';
import { FLAME_FRAMES, PAINT, SMOKE_FRAMES } from './textures';
import { darken, elementStyle, hexToInt, lighten, mix } from './color';

/** Optional extra fields T6 may include in resolveEntity() results. */
export interface EntityRef {
  x: number; y: number; facing: Facing;
  sprite?: Phaser.GameObjects.Sprite;   // enables afterimages, mirrored clones and hit flashes
  boss?: boolean;                       // big flashes + heavier shake on hits
  height?: number;                      // body height in px (default 44)
}

export interface FxConfig {
  /** Is entity y at the feet (default, MapleStory style) or the body center? */
  anchor: 'feet' | 'center';
  bodyHeight: number;
  /** Disable camera shake (accessibility setting). */
  shake: boolean;
  /** Screen flashes (accessibility setting). */
  flashes: boolean;
}

export interface Style {
  primary: number; secondary: number; glow: number;
  particle: SkillVisual['particle'];
  element: string;
}

export function makeStyle(v: Partial<SkillVisual> | undefined, element = 'none', fallbackColor?: string): Style {
  const el = elementStyle(element);
  const primary = hexToInt(v?.primary ?? fallbackColor, el.main);
  return {
    primary,
    secondary: hexToInt(v?.secondary, lighten(primary, 0.35)),
    glow: hexToInt(v?.glow, lighten(primary, 0.5)),
    particle: v?.particle ?? defaultParticle(element),
    element,
  };
}

export function defaultParticle(element: string): SkillVisual['particle'] {
  switch (element) {
    case 'fire': return 'embers';
    case 'water': return 'drops';
    case 'ice': return 'snow';
    case 'nature': return 'leaves';
    case 'light': case 'spirit': return 'motes';
    case 'lightning': return 'sparks';
    case 'dark': case 'void': return 'smoke';
    case 'earth': case 'metal': return 'bits';
    default: return 'sparks';
  }
}

export function screenRect(cam: Phaser.Cameras.Scene2D.Camera): { x: number; y: number; w: number; h: number; cx: number; cy: number } {
  const z = cam.zoom || 1, ox = cam.originX * cam.width, oy = cam.originY * cam.height;
  const x = -ox / z + ox, y = -oy / z + oy, w = cam.width / z, h = cam.height / z;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
export const pick = <T>(arr: readonly T[]): T => arr[(Math.random() * arr.length) | 0];

export class FxCtx {
  config: FxConfig = { anchor: 'feet', bodyHeight: 44, shake: true, flashes: true };
  audio: AudioApi | null = null;
  localId: string | null = null;
  ownerStyles = new Map<string, Style>();
  /** Optional ground probe: returns the ground y below (x, y) or undefined. */
  groundAt: ((x: number, y: number) => number | undefined) | null = null;
  clockOffset = 0; // serverTime - Date.now()
  /** Installed by the engine: decaying camera shake in screen px. */
  shake: (px: number, ms: number) => void = () => {};

  constructor(
    readonly scene: Phaser.Scene,
    readonly p: Particles,
    readonly resolve: (id: string) => EntityRef | undefined,
  ) {}

  /** Body center y from an entity y. */
  bodyY(y: number, h = this.config.bodyHeight): number { return this.config.anchor === 'feet' ? y - h * 0.5 : y; }
  feetY(y: number, h = this.config.bodyHeight): number { return this.config.anchor === 'feet' ? y : y + h * 0.5; }

  serverNow(): number { return Date.now() + this.clockOffset; }

  sfx(name: Parameters<AudioApi['sfx']>[0], x?: number, volume?: number): void {
    this.audio?.sfx(name, { x, volume });
  }

  // ------------------------------------------------------------------ verbs
  /** Soft additive flash of light. */
  glow(x: number, y: number, color: number, size: number, life: number, o: Partial<Emit> = {}): void {
    this.p.emit({ frame: 'glow', x, y, life, scale: [size / 64 * 0.6, size / 64], alpha: [0.95, 0], fadeOut: 0, tint: color, blend: 'add', ...o });
  }

  /** Bright core + halo, the punctuation of every impact. */
  flashAt(x: number, y: number, color: number, size: number, o: Partial<Emit> = {}): void {
    // a hot, slightly tinted core (pure white blows out to a flat disc on bright maps) + a coloured bloom
    this.p.emit({ frame: 'core', x, y, life: 100, scale: [size / 32 * 0.45, size / 32 * 0.95], scaleEase: 'out', alpha: [0.9, 0], fadeOut: 0, tint: lighten(color, 0.7), blend: 'add', ...o });
    this.p.emit({ frame: 'glow', x, y, life: 220, scale: [size / 64 * 1.1, size / 64 * 2], scaleEase: 'out', alpha: [0.6, 0], fadeOut: 0, tint: color, blend: 'add', ...o });
  }

  ring(x: number, y: number, color: number, radius: number, life: number, o: Partial<Emit> = {}): void {
    this.p.emit({ frame: 'shock', x, y, life, scale: [radius / 64 * 0.2, radius / 64], scaleEase: 'out', alpha: [0.9, 0], fadeOut: 0.6, tint: color, blend: 'add', ...o });
  }

  /** Flattened ring on the ground. */
  groundRing(x: number, y: number, color: number, radius: number, life: number, o: Partial<Emit> = {}): void {
    this.ring(x, y, color, radius, life, { scaleY: 0.32, layer: 'ground', ...o });
  }

  sparks(x: number, y: number, color: number, n: number, speed: number, o: Partial<Emit> & { dir?: number; spread?: number } = {}): void {
    const { dir, spread = Math.PI * 2, ...rest } = o;
    for (let i = 0; i < n; i++) {
      const a = (dir ?? 0) + (dir === undefined ? Math.random() * Math.PI * 2 : (Math.random() - 0.5) * spread);
      const v = speed * rnd(0.45, 1.1);
      this.p.emit({
        frame: 'spark', atlas: 'px', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 7, life: rnd(160, 300),
        align: true, stretch: 0.006, scale: [1, 0.6], alpha: [1, 0.2], tint: [0xffffff, color], blend: 'add', ...rest,
      });
    }
  }

  smoke(x: number, y: number, color: number, n: number, radius: number, o: Partial<Emit> = {}): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = rnd(0.2, 1) * radius;
      this.p.emit({
        frame: pick(SMOKE_FRAMES), x: x + Math.cos(a) * d * 0.3, y: y + Math.sin(a) * d * 0.3,
        vx: Math.cos(a) * d * 2.2, vy: Math.sin(a) * d * 1.6 - 14, drag: 3.5, life: rnd(450, 800),
        scale: [radius / 64 * 0.5, radius / 64 * rnd(1.1, 1.6)], scaleEase: 'out', alpha: [0.85, 0], fadeOut: 0.6,
        rot: Math.random() * 6, vrot: rnd(-1, 1), turb: 40, tint: [lighten(color, 0.25), darken(color, 0.25)], ...o,
      });
    }
  }

  /** One painted tongue of fire standing on (x, y): hot at the base, `color` at the tip. `h` is its height in px. */
  flame(x: number, y: number, color: number, h: number, life: number, o: Partial<Emit> = {}): void {
    const k = h / 46;
    this.p.emit({
      frame: 'flame0', frames: FLAME_FRAMES, fps: 13, atlas: PAINT, x, y, originY: 1, life, scale: [k * 0.45, k], scaleEase: 'swell', scaleY: rnd(0.9, 1.15),
      alpha: [0.95, 0.7], fadeIn: 0.12, fadeOut: 0.35, flipX: Math.random() < 0.5, tint: mix(color, 0xfff0b0, 0.72), tintTop: color, ...o,
    });
  }

  /** Particles in the skill's particle style. */
  styled(style: Style, x: number, y: number, n: number, o: { speed?: number; spread?: number; dir?: number; life?: number; layer?: LayerName; owner?: string; rise?: number; follow?: Emit['follow']; scale?: number } = {}): void {
    const speed = o.speed ?? 80, life = o.life ?? 600, sc = o.scale ?? 1;
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? Math.random() * Math.PI * 2 : o.dir + (Math.random() - 0.5) * (o.spread ?? 1.2);
      const v = speed * rnd(0.35, 1);
      const base: Emit = {
        frame: 'p2', atlas: 'px', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.rise ?? 0),
        life: life * rnd(0.7, 1.2), layer: o.layer ?? 'front', owner: o.owner, follow: o.follow,
      };
      this.p.emit({ ...base, ...particleLook(style, sc) });
    }
  }

  /** The visible screen expressed in scrollFactor-0 coordinates (handles camera origin & zoom). */
  screenRect(): { x: number; y: number; w: number; h: number; cx: number; cy: number } {
    return screenRect(this.scene.cameras.main);
  }

  /** Visible world rectangle (Camera.worldView assumes a centred origin; this handles any origin). */
  viewRect(): { x: number; y: number; width: number; height: number; centerX: number; centerY: number; bottom: number; right: number } {
    const cam = this.scene.cameras.main, r = this.screenRect();
    const x = r.x + cam.scrollX, y = r.y + cam.scrollY;
    return { x, y, width: r.w, height: r.h, centerX: x + r.w / 2, centerY: y + r.h / 2, bottom: y + r.h, right: x + r.w };
  }

  /** Full-screen flash (respects accessibility). */
  screenFlash(color: number, alpha: number, life: number, blend: 'add' | 'normal' | 'multiply' = 'add'): void {
    if (!this.config.flashes && blend !== 'multiply') alpha *= 0.25;
    const r = this.screenRect();
    this.p.emit({ frame: 'white', x: r.cx, y: r.cy, scrollFactor: 0, life, scale: (Math.max(r.w, r.h) / 8) * 1.1, alpha: [alpha, 0], fadeOut: 0.9, tint: color, blend, layer: 'screen' });
  }

  /** Coloured light pressing in from the screen edges (a premium "you got hurt" cue that never covers the action). */
  screenVignette(color: number, alpha: number, life: number): void {
    if (!this.config.flashes) alpha *= 0.5;
    const r = this.screenRect();
    this.p.emit({ frame: 'vignette', x: r.cx, y: r.cy, scrollFactor: 0, life, scale: (r.w / 128) * 1.08, scaleY: (r.h / 72) / (r.w / 128), alpha: [alpha, 0], fadeIn: 0.08, fadeOut: 0.75, tint: color, layer: 'screen' });
  }

  /** Screen-space dimming layer (used by ultimates). */
  screenDim(color: number, alpha: number, life: number): void {
    const r = this.screenRect();
    this.p.emit({ frame: 'white', x: r.cx, y: r.cy, scrollFactor: 0, life, scale: (Math.max(r.w, r.h) / 8) * 1.1, alpha: [alpha, 0], fadeIn: 0.12, fadeOut: 0.5, tint: color, layer: 'screen' });
  }

  /** World point -> scrollFactor-0 point (so screen-layer effects can sit on a world position). */
  toScreen(x: number, y: number): { x: number; y: number } {
    // world -> screen is ((p - scroll) - o) * zoom + o, sf0 -> screen is (p - o) * zoom + o
    const cam = this.scene.cameras.main;
    return { x: x - cam.scrollX, y: y - cam.scrollY };
  }
}

/** Visual parameters for each SkillVisual particle type. Movement is supplied by the caller. */
export function particleLook(style: Style, sc = 1): Partial<Emit> {
  const { primary, secondary, glow } = style;
  switch (style.particle) {
    case 'sparks': return { frame: 'spark', align: true, stretch: 0.004, drag: 5, tint: [0xffffff, primary], blend: 'add', scale: [sc, sc * 0.5], snap: false };
    case 'embers': return { frame: 'ember', ay: -60, drag: 1.5, turb: 150, tint: [lighten(secondary, 0.6), primary, darken(primary, 0.35)], blend: 'add', flicker: 0.35, scale: [sc * 1.15, sc * 0.5] };
    case 'leaves': return { frame: pick(['leaf0', 'leaf1']), ay: 40, drag: 2, turb: 70, tumble: rnd(0.5, 1.2), wobble: [4, 0.8], vrot: rnd(-4, 4), tint: pick([primary, secondary, mix(primary, 0x88d850, 0.5)]), scale: sc * 1.15 };
    case 'drops': return { frame: 'drop', ay: 380, drag: 0.5, tint: pick([primary, lighten(primary, 0.4)]), scale: sc, alpha: [0.95, 0.6] };
    case 'snow': return { frame: pick(['snow', 'snowBig']), ay: 18, drag: 2, turb: 40, wobble: [4, 0.7], vrot: rnd(-1.5, 1.5), tint: lighten(primary, 0.6), scale: sc };
    case 'motes': return { frame: 'core', atlas: 'soft', ay: -30, drag: 2, turb: 50, wobble: [3, 1], tint: glow, blend: 'add', scale: [0.28 * sc, 0.05], snap: false, flicker: 0.2 };
    case 'smoke': return { frame: pick(SMOKE_FRAMES), atlas: 'soft', ay: -25, drag: 2.5, turb: 45, tint: [mix(primary, 0xece6f4, 0.72), mix(darken(primary, 0.4), 0x8a8498, 0.6)], scale: [0.25 * sc, 0.6 * sc], alpha: [0.7, 0], rot: rnd(0, 6), vrot: rnd(-1, 1), snap: false };
    case 'stars': return { frame: pick(['star4', 'star7']), drag: 3, vrot: rnd(-3, 3), tint: [0xffffff, glow], blend: 'add', scale: [sc, 0.4 * sc], flicker: 0.3 };
    case 'petals': return { frame: pick(['petal', 'petal1']), ay: 30, drag: 2, turb: 60, tumble: rnd(0.4, 1), wobble: [5, 0.6], vrot: rnd(-3, 3), tint: pick([primary, secondary, lighten(primary, 0.4)]), scale: sc };
    case 'bits': return { frame: pick(['bit', 'p2', 'chip']), ay: 120, drag: 1, vrot: rnd(-8, 8), tint: pick([primary, secondary, 0xffffff]), flicker: 0.25, scale: sc };
    case 'confetti': return { frame: 'confetti', tumble: rnd(1.5, 3), ay: 110, drag: 2.5, wobble: [5, 1.2], vrot: rnd(-10, 10), tint: pick([0xff5a7a, 0xffd84a, 0x5ad8ff, 0x8aff6a, 0xc87aff, primary]), scale: sc };
  }
}
