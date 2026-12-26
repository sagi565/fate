// Renders server-owned skill entities (projectiles, summons, zones) from snapshots, smoothly.
// Each view interpolates between the previous and latest snapshot with `alpha`, extrapolates with
// velocity when alpha stays at 1, and eases out residual error so 20 Hz snapshots look 60+ fps.
import Phaser from 'phaser';
import type { Element, ProjectileSnap, SummonSnap, VisualBase, ZoneSnap } from '@fate/shared';
import { FxCtx, makeStyle, particleLook, pick, rnd, type Style } from './kit';
import { darken, hexToInt, lighten, mix } from './color';
import { isGrown, motionStyle, playVisualLoop, restScale, visualFrame, visualTexture } from './visuals';
import { impact } from './moments';
import { impactFx, motionOffset, newMotion, newTrail, trailStep, bolt, type MotionState, type SkinnedStyle, type TrailState } from './signature';
import { resolveSkillStyle, type Motion, type SkillStyle } from './style';
import { fliesAs, flyForm, type Flight } from './forms';
import { stage } from './feel';
import type { Ribbon, RibbonOpts } from './particles';
import { ARC_FRAMES, CRYSTAL_FRAMES, FLAME_FRAMES, FLOOR, GUST_FRAMES, PAINT, RUBBLE_FRAMES, SMOKE_FRAMES, VAPOR_FRAMES } from './textures';

interface Smooth { px: number; py: number; cx: number; cy: number; vx: number; vy: number; at: number; dx: number; dy: number }

function smoothInit(x: number, y: number, vx = 0, vy = 0): Smooth {
  return { px: x, py: y, cx: x, cy: y, vx, vy, at: performance.now(), dx: x, dy: y };
}
function smoothPush(s: Smooth, x: number, y: number, vx = 0, vy = 0): void {
  if (x === s.cx && y === s.cy) return;
  s.px = s.cx; s.py = s.cy; s.cx = x; s.cy = y; s.vx = vx; s.vy = vy; s.at = performance.now();
}
function smoothStep(s: Smooth, alpha: number, dtMs: number, extrapolate: boolean): void {
  let tx: number, ty: number;
  if (alpha < 0.999) {
    tx = s.px + (s.cx - s.px) * alpha; ty = s.py + (s.cy - s.py) * alpha;
  } else {
    const age = extrapolate ? Math.min(0.12, (performance.now() - s.at) / 1000) : 0;
    tx = s.cx + s.vx * age; ty = s.cy + s.vy * age;
  }
  if (Math.hypot(tx - s.dx, ty - s.dy) > 160) { s.dx = tx; s.dy = ty; return; }
  const k = 1 - Math.exp(-dtMs / 28);
  s.dx += (tx - s.dx) * k; s.dy += (ty - s.dy) * k;
}

// ============================================================================ projectiles
interface ProjView {
  snap: ProjectileSnap; style: SkinnedStyle; skin: SkillStyle; m: Smooth;
  sprite: Phaser.GameObjects.Sprite; glow: Phaser.GameObjects.Image;
  /** motion-specific persistent pieces (beam strands, spiral satellites) */
  extras: Phaser.GameObjects.Image[];
  /** energy shots get a hot core + breathing halo (orbs, fireballs, bolts, stars) */
  aura: Phaser.GameObjects.Image[];
  spin: number; age: number; lastX: number; lastY: number; seen: number;
  tr: TrailState; mo: MotionState; fxAcc: number;
  el: string; ribbon: Ribbon | null;
  /** light thrown on the ground below (energy) or a shadow (solid objects) */
  floor: Phaser.GameObjects.Image; floorY: number; probe: number;
  /** Drawn by its signature form instead of a sprite. */
  flight?: Flight; done?: boolean;
}

const ENERGY: ReadonlySet<VisualBase> = new Set(['orb', 'fireball', 'bolt', 'star', 'flame', 'bubble']);
const skinMotionNeedsCaster = (m: Motion): boolean => m === 'orbit' || m === 'beam' || m === 'chain';
const elementOf = (st: Style): string => (st.element === 'none' ? elementFromColor(st.primary) : st.element);

/** What a flying thing drags through the air, by element. `tier` is the caster's rank, 0 (E) .. 5 (S). */
function wake(el: string, st: Style, size: number, tier: number): RibbonOpts {
  const k = size * (0.8 + tier * 0.08), ms = 170 + tier * 26, hot = lighten(st.glow, 0.45);
  switch (el) {
    case 'fire': return { frame: 'rib_fire', width: 15 * k, ms: ms * 0.95, head: mix(st.glow, 0xfff0b0, 0.6), tail: darken(st.primary, 0.15), wave: 3.5, waveHz: 3.2, alpha: 0.95 };
    case 'water': return { frame: 'rib_water', width: 12 * k, ms: ms * 1.15, head: hot, tail: st.primary, wave: 3, waveHz: 2, alpha: 0.9, blend: 'normal' };
    case 'ice': return { frame: 'rib_frost', width: 13 * k, ms: ms * 1.2, head: 0xffffff, tail: st.primary, alpha: 0.9 };
    case 'lightning': return { frame: 'rib_spark', width: 12 * k, ms: ms * 0.8, head: hot, tail: st.primary, jag: 3.6 * size };
    case 'wind': return { frame: 'rib_wind', width: 17 * k, ms: ms * 1.25, head: hot, tail: st.primary, wave: 2.5, waveHz: 1.6, alpha: 0.85 };
    case 'dark': case 'void': return { frame: 'rib_dark', width: 15 * k, ms: ms * 1.25, head: lighten(st.primary, 0.25), tail: darken(st.primary, 0.75), wave: 4, waveHz: 1.7, alpha: 0.85, blend: 'normal' };
    case 'earth': return { frame: 'rib_dark', width: 11 * k, ms: ms * 0.9, head: mix(st.primary, 0xe8dcc4, 0.55), tail: mix(st.primary, 0x8a7a64, 0.6), wave: 1.5, alpha: 0.6, blend: 'normal' };
    default: return { frame: 'rib_soft', width: 11 * k, ms, head: hot, tail: st.primary, wave: el === 'spirit' || el === 'nature' ? 3 : 0, waveHz: 1.8, alpha: 0.9 };
  }
}
function hashId(id: string): number { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return h >>> 0; }
function ctx_emitBeam(ctx: FxCtx, mx: number, my: number, ang: number, len: number, w: number, tint: number, a: number, life: number, owner?: string): void {
  ctx.p.emit({ frame: 'beam', x: mx, y: my, rot: ang + Math.PI / 2, life, scale: [w / 16, (w * 0.2) / 16], scaleY: (len / 64) / (w / 16), alpha: [a, 0], tint, blend: 'add', layer: 'entities', owner });
}

// ============================================================================ summons
interface SummonView {
  snap: SummonSnap; style: Style; m: Smooth;
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
  age: number; seen: number; lastAnim: string; pulse: number; phase: number; baseScale: number; baseY: number; mirror: boolean;
  /** -1..1 eased facing (turns through its edge), smoothed ground speed, stride/hop phase, ms since the attack began */
  turn: number; vx: number; lastX: number; stride: number; attack: number; lean: number;
}
const FLYERS: ReadonlySet<VisualBase> = new Set(['orb', 'cloud', 'star', 'wing', 'note', 'book', 'feather', 'bubble', 'flame', 'fireball', 'ring', 'bolt']);

// ============================================================================ zones
interface ZoneView {
  snap: ZoneSnap; style: Style;
  kind: ZoneKind;
  decal: Phaser.GameObjects.Image; edge: Phaser.GameObjects.Image;
  imgs: Phaser.GameObjects.Image[];
  /** animates the pieces that live as long as the zone: (seconds, presence 0..1) */
  parts: ((t: number, life: number) => void)[];
  age: number; seen: number; emitAcc: number; fading: number;
}

type ZoneKind = 'fire' | 'frost' | 'water' | 'grow' | 'earth' | 'void' | 'wind' | 'light' | 'storm';
function zoneKind(v: VisualBase, el: string): ZoneKind {
  switch (v) {
    case 'flame': case 'fireball': return 'fire';
    case 'vine': case 'plant': case 'leaf': case 'tree': case 'seed': return 'grow';
    case 'spike': case 'rock': case 'wall': return 'earth';
    case 'bubble': case 'wave': return 'water';
    case 'beam': case 'star': return 'light';
    case 'skull': return 'void';
    case 'bolt': return 'storm';
    case 'shard': return el === 'earth' || el === 'metal' ? 'earth' : 'frost';
  }
  switch (el) {
    case 'fire': return 'fire'; case 'water': return 'water'; case 'ice': return 'frost'; case 'nature': return 'grow';
    case 'earth': case 'metal': return 'earth'; case 'lightning': return 'storm'; case 'dark': case 'void': return 'void'; case 'wind': return 'wind';
    default: return 'light';
  }
}
const FLOOR_LOOK: Record<ZoneKind, { frame: string; add: boolean; alpha: number }> = {
  fire: { frame: 'fire', add: true, alpha: 0.85 }, frost: { frame: 'frost', add: false, alpha: 0.85 }, water: { frame: 'water', add: false, alpha: 0.8 },
  grow: { frame: 'grow', add: false, alpha: 0.9 }, earth: { frame: 'earth', add: false, alpha: 0.9 }, void: { frame: 'void', add: false, alpha: 0.9 },
  wind: { frame: 'wind', add: true, alpha: 0.7 }, light: { frame: 'light', add: true, alpha: 0.6 }, storm: { frame: 'light', add: true, alpha: 0.45 },
};
/** 0..1 with a springy overshoot, for things that burst out of the ground. */
const sprout = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2));

export class EntityFx {
  private proj = new Map<string, ProjView>();
  private summons = new Map<string, SummonView>();
  private zones = new Map<string, ZoneView>();
  private projAlpha = 1;
  private sumAlpha = 1;
  private pFrame = 0;
  private sFrame = 0;
  private zFrame = 0;

  constructor(private ctx: FxCtx) {}

  private styleFor(ownerId: string, color: string): SkinnedStyle {
    const own = this.ctx.ownerStyles.get(ownerId) as SkinnedStyle | undefined;
    const c = hexToInt(color, own?.primary ?? 0xffffff);
    if (own) return { ...own, primary: c };
    return makeStyle({ primary: color }, 'none');
  }

  // ------------------------------------------------------------------ projectiles
  syncProjectiles(list: ProjectileSnap[], alpha: number): void {
    this.projAlpha = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
    this.pFrame++;
    const { ctx } = this;
    for (const s of list) {
      let v = this.proj.get(s.id);
      if (!v) {
        v = this.createProjectile(s);
        this.proj.set(s.id, v);
      } else {
        smoothPush(v.m, s.x, s.y, s.vx, s.vy);
        v.snap = s; v.seen = this.pFrame;
      }
    }
    for (const [id, v] of this.proj) if (v.seen !== this.pFrame) { this.endProjectile(v); this.proj.delete(id); }
    void ctx;
  }

  /** Caster hand position, if the caster is known. */
  private hand(ownerId: string): { x: number; y: number; facing: number } | undefined {
    const r = this.ctx.resolve(ownerId);
    if (!r) return undefined;
    const f = r.facing >= 0 ? 1 : -1;
    return { x: r.x + f * 10, y: this.ctx.bodyY(r.y, r.height) - 3, facing: f };
  }

  private createProjectile(s: ProjectileSnap): ProjView {
    const { ctx } = this;
    const style = this.styleFor(s.ownerId, s.color);
    const skin = style.skin ?? resolveSkillStyle({ id: `${s.ownerId}:${s.visual}`, element: style.element as Element, visual: { primary: s.color } as never, components: [] });
    const key = visualTexture(ctx.scene, s.visual, s.color, style.secondary);
    const sprite = ctx.scene.make.sprite({ x: s.x, y: s.y, key, frame: visualFrame(ctx.scene, key) }, false);
    playVisualLoop(ctx.scene, sprite, key);
    const glow = ctx.scene.make.image({ x: s.x, y: s.y, key: 'fx-soft', frame: 'glow' }, false)
      .setBlendMode(Phaser.BlendModes.ADD).setTint(style.glow).setAlpha(0.55);
    const layer = ctx.p.layers.entities;
    // tethered motions only make sense for shots fired by the caster itself (not by its summons)
    const h = this.hand(s.ownerId);
    const near = !!h && Math.hypot(h.x - s.x, h.y - s.y) < 80;
    const motion: Motion = !near && (skinMotionNeedsCaster(skin.motion)) ? 'straight' : skin.motion;
    const extras: Phaser.GameObjects.Image[] = [];
    const img = (frame: string, tint: number, alpha: number, atlas = 'fx-soft') => {
      const i = ctx.scene.make.image({ x: s.x, y: s.y, key: atlas, frame }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setAlpha(alpha);
      extras.push(i); return i;
    };
    if (motion === 'beam') { layer.add(img('beam', style.glow, 0.5)); layer.add(img('beam', style.primary, 0.85)); layer.add(img('beam', 0xffffff, 1)); }
    if (motion === 'spiral') { for (let i = 0; i < 2; i++) layer.add(img('core', i ? style.secondary : style.glow, 0.9)); }
    const aura: Phaser.GameObjects.Image[] = [];
    if (ENERGY.has(s.visual)) {
      const halo = ctx.scene.make.image({ x: s.x, y: s.y, key: 'fx-soft', frame: 'halo' }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(style.primary).setAlpha(0.4);
      const core = ctx.scene.make.image({ x: s.x, y: s.y, key: 'fx-soft', frame: 'core' }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(lighten(style.glow, 0.6)).setAlpha(0.9);
      layer.add(halo); aura.push(halo, core);
    }
    const el = elementOf(style), lit = ENERGY.has(s.visual) || el === 'fire' || el === 'lightning' || el === 'light';
    const floor = ctx.scene.make.image({ x: s.x, y: s.y, key: 'fx-soft', frame: 'glow' }, false).setVisible(false);
    if (lit) floor.setBlendMode(Phaser.BlendModes.ADD).setTint(style.primary); else floor.setTint(0x000000);
    ctx.p.layers.ground.add(floor);
    const opts = wake(el, style, Math.max(0.6, Math.min(2.4, s.size || 1)) * skin.scale, style.tier ?? 2);
    if (skin.trail === 'none') { opts.width *= 0.6; opts.ms *= 0.5; opts.alpha = 0.5; }
    layer.add(glow); layer.add(sprite);
    if (aura[1]) layer.add(aura[1]);
    const v: ProjView = {
      snap: s, style, skin: { ...skin, motion }, m: smoothInit(s.x, s.y, s.vx, s.vy), sprite, glow, extras, aura, spin: s.rot, age: 0, lastX: s.x, lastY: s.y, seen: this.pFrame,
      tr: newTrail(s.x, s.y), mo: newMotion(s.x, s.y, skin.seed + hashId(s.id)), fxAcc: 0,
      el, ribbon: motion === 'beam' ? null : ctx.p.ribbon(opts), floor, floorY: NaN, probe: 0,
    };
    v.mo.blinkAt = -1e9;
    const form = fliesAs(style, s.visual, near);
    if (form) {
      v.ribbon?.end(); v.ribbon = null; v.skin = { ...v.skin, motion: 'straight', trail: form === 'flyslash' || form === 'disc' ? v.skin.trail : 'none' };
      for (const o of [sprite, glow, floor, ...extras, ...aura]) o.setAlpha(0).setScale(0);
      const fl: Flight = v.flight = { x: s.x, y: s.y, dir: Math.atan2(s.vy, s.vx), age: 0, size: Math.max(0.5, Math.min(3.4, s.size || 1)), floor: NaN, seed: hashId(s.id) % 7 };
      if (form !== 'megabeam') stage(ctx).paint(6000, (p) => { if (!v.done) flyForm(form, p, style, el, fl); }, 'entities', 0, true);
      return v;
    }
    ctx.p.emit({ frame: 'core', x: s.x, y: s.y, life: 120, scale: [0.6, 0.2], tint: 0xffffff, blend: 'add' });
    return v;
  }

  private endProjectile(v: ProjView): void {
    const { ctx } = this;
    const s = v.snap, owner = s.ownerId;
    // land where the server last had it (advanced to "now"), not where the smoothed sprite lags behind
    const lead = Math.min(0.06, (performance.now() - v.m.at) / 1000);
    const offX = v.tr.lastX - v.m.dx, offY = v.tr.lastY - v.m.dy, fade = v.skin.motion === 'orbit' || v.skin.motion === 'rain' ? 1 : 0;
    const x = s.x + s.vx * lead + offX * fade, y = s.y + s.vy * lead + offY * fade;
    const size = Math.max(0.5, Math.min(3, s.size || 1));
    impactFx(ctx, v.skin.impact, x, y, v.style, v.skin, { owner, power: Math.min(1.1, 0.55 + size * 0.2) });
    impact(ctx, x, y, v.style.element === 'none' ? elementFromColor(v.style.primary) : v.style.element, 0.05);
    if (s.visual === 'ball' || s.visual === 'rock') ctx.ring(x, y, 0xffffff, 26, 200);
    const h = this.hand(owner);
    switch (v.skin.motion) {
      case 'boomerang': if (h) {
        // the weapon visibly arcs back to the thrower's hand
        const from = performance.now(), dur = 340, x0 = x, y0 = y, bend = 40 * v.skin.hand;
        ctx.p.emit({ frame: v.sprite.frame.name, atlas: v.sprite.texture.key, x: 0, y: 0, vrot: 26, life: dur, scale: v.sprite.scaleX, alpha: [1, 0.7], fadeOut: 0.15, owner,
          follow: () => {
            const t = Math.min(1, (performance.now() - from) / dur), hh = this.hand(owner) ?? h, e = t * t * (3 - 2 * t);
            return { x: x0 + (hh.x - x0) * e, y: y0 + (hh.y - y0) * e - Math.sin(Math.PI * t) * bend };
          } });
      } break;
      case 'beam': if (h) this.beamFlash(h.x, h.y, x, y, v.style, size, 200, owner); break;
      case 'chain': bolt(ctx, x, y, x + rnd(-24, 24), y + rnd(-24, 10), v.style.glow, 140, 0.9, { owner }); break;
      case 'erupt': {
        const gy = ctx.groundAt?.(x, y);
        if (gy !== undefined && gy - y < 160) impactFx(ctx, 'pillar', x, gy - 10, v.style, v.skin, { owner, power: 0.5, ground: gy });
        break;
      }
    }
    this.dropProjectile(v);
  }

  private dropProjectile(v: ProjView): void {
    v.done = true;
    v.sprite.destroy(); v.glow.destroy(); v.floor.destroy();
    v.ribbon?.end();
    for (const e of v.extras) e.destroy();
    for (const e of v.aura) e.destroy();
  }

  /** A one-shot beam from (x0,y0) to (x1,y1) that fades out. */
  private beamFlash(x0: number, y0: number, x1: number, y1: number, s: Style, size: number, life: number, owner?: string): void {
    const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
    if (len < 4) return;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    for (const [w, tint, a] of [[16 * size, s.glow, 0.5], [6 * size, s.primary, 0.9], [2.2 * size, 0xffffff, 1]] as const) {
      ctx_emitBeam(this.ctx, mx, my, ang, len, w, tint, a, life, owner);
    }
  }

  private updateProjectiles(dtMs: number): void {
    const { ctx } = this, dt = dtMs / 1000;
    for (const v of this.proj.values()) {
      v.age += dtMs;
      smoothStep(v.m, this.projAlpha, dtMs, true);
      const tx = v.m.dx, ty = v.m.dy, s = v.snap, skin = v.skin, owner = s.ownerId;
      const speed = Math.hypot(s.vx, s.vy);
      const dir = speed > 1 ? Math.atan2(s.vy, s.vx) : Math.atan2(ty - v.lastY, tx - v.lastX);
      const size = Math.max(0.5, Math.min(3, s.size || 1));
      const h = this.hand(owner);
      const toC = h ? { x: h.x - tx, y: h.y - ty } : undefined;
      const off = motionOffset(skin.motion, v.mo, skin, v.age, dir, size, toC);
      let x = tx + off.x, y = ty + off.y;
      if (skin.motion === 'blink') {
        // the shot teleports along its path in short hops, flashing at both ends of each jump
        const per = 110 * skin.tempo;
        if (v.age - v.mo.blinkAt >= per) {
          if (v.mo.blinkAt > -1e8) {
            ctx.p.emit({ frame: v.sprite.frame.name, atlas: v.sprite.texture.key, x: v.mo.bx, y: v.mo.by, rot: v.sprite.rotation, life: 200, scale: [v.sprite.scaleX, v.sprite.scaleX * 1.4], alpha: [0.7, 0], tint: v.style.glow, blend: 'add', layer: 'entities', owner });
            ctx.p.emit({ frame: 'ring', x: v.mo.bx, y: v.mo.by, life: 180, scale: [0.15 * size, 0.45 * size], alpha: [0.8, 0], tint: v.style.glow, blend: 'add', owner });
          }
          ctx.p.emit({ frame: 'flare', x: tx, y: ty, life: 140, scale: [0.6 * size, 0.2], alpha: [1, 0], tint: lighten(v.style.glow, 0.3), blend: 'add', owner });
          v.mo.blinkAt = v.age; v.mo.bx = tx; v.mo.by = ty;
        }
        x = v.mo.bx; y = v.mo.by;
      }
      if (v.flight) {
        const fl = v.flight;
        v.probe -= dtMs;
        if (v.probe <= 0) { v.probe = 60; v.floorY = ctx.groundAt?.(tx, ty - 4) ?? NaN; }
        fl.x = tx; fl.y = ty; fl.dir = dir; fl.age = v.age; fl.floor = v.floorY;
        if (skin.trail !== 'none') trailStep(ctx, skin.trail === 'ribbon' ? 'none' : skin.trail, v.tr, tx, ty, dtMs, v.style, size, owner, undefined);
        v.lastX = tx; v.lastY = ty;
        continue;
      }
      const ddx = x - v.tr.lastX, ddy = y - v.tr.lastY;
      const shown = Math.hypot(ddx, ddy) > 0.3 ? Math.atan2(ddy, ddx) : dir;
      const style = motionStyle(s.visual);
      const sgn = s.vx < 0 ? -1 : 1;
      let rot: number;
      const energy = v.aura.length > 0, left = Math.cos(shown) < 0;
      if (skin.motion === 'spin' || skin.motion === 'boomerang') { v.spin += dt * (skin.motion === 'spin' ? 24 : 18) * sgn; rot = v.spin; }
      else if (style === 'spin') { v.spin += dt * (10 + speed / 40) * sgn; rot = v.spin; }
      else if (style === 'align') rot = shown;
      else if (style === 'flutter') rot = Math.sin(v.age / 90) * 0.5;
      else if (s.visual === 'flame') rot = shown - Math.PI / 2; // the tip streams behind
      else if (energy) rot = shown;
      else rot = Math.sin(v.age / 130 + v.mo.phase) * 0.16 + (left ? -0.12 : 0.12);
      const born = Math.min(1, v.age / 90);
      const sc = size * skin.scale * (0.6 + 0.4 * born) * (skin.motion === 'spin' ? 1.15 : 1);
      // believable matter: flight stretches soft things along their path, and each element has its own restlessness
      const soft = style === 'align' || energy, pace = soft ? Math.min(0.42, speed / 1300) * born : 0;
      let fx = 1 + pace, fy = 1 - pace * 0.4, jx = 0, jy = 0;
      if (soft) switch (v.el) {
        case 'fire': { const n = Math.sin(v.age / 27 + v.mo.phase) * 0.5 + Math.sin(v.age / 15) * 0.5; fx *= 1 + n * 0.1; fy *= 1 - n * 0.13; break; }
        case 'water': { const n = Math.sin(v.age / 62 + v.mo.phase) * 0.15; fx *= 1 + n; fy *= 1 - n; break; }
        case 'lightning': { const n = Math.random(); fx *= 0.92 + n * 0.22; jx = rnd(-1, 1) * size; jy = rnd(-1.3, 1.3) * size; break; }
        case 'dark': case 'void': { const n = Math.sin(v.age / 95) * 0.1; fx *= 1 + n; fy *= 1 + n; break; }
      }
      if (s.visual === 'flame') { const t = fx; fx = fy; fy = t; }
      v.sprite.setPosition(x + jx, y + jy).setRotation(rot).setScale(sc * fx, sc * fy).setFlipY(style === 'align' && left && s.visual !== 'beam' && s.visual !== 'bolt')
        .setFlipX(style === 'bob' && !energy && left);
      if (style === 'bob') v.sprite.y += Math.sin(v.age / 120) * 1.5;
      if (s.visual === 'beam' || s.visual === 'bolt') v.sprite.setScale(sc * 1.4 * fx, sc * fy);
      const pulse = 0.85 + Math.sin(v.age / 60) * 0.15;
      v.glow.setPosition(x, y).setScale((0.45 + size * 0.25) * pulse * skin.scale).setAlpha(s.visual === 'ball' ? 0.22 : 0.55);
      if (v.aura.length) {
        const br = 0.9 + Math.sin(v.age / 45 + v.mo.phase) * 0.1;
        const h0 = 0.32 * size * skin.scale * br;
        v.aura[0].setPosition(x, y).setRotation(shown).setScale(h0 * (1 + pace * 1.4), h0).setAlpha(0.38 * born);
        v.aura[1].setPosition(x, y).setScale(0.36 * size * skin.scale * (1.05 - br * 0.1)).setAlpha((v.el === 'lightning' || v.el === 'light' ? 0.7 : 0.42) * born);
      }
      // light (or shadow) on the ground below, sharper and stronger the lower it flies
      v.probe -= dtMs;
      if (v.probe <= 0) { v.probe = 60; v.floorY = ctx.groundAt?.(x, y - 4) ?? NaN; }
      const drop = v.floorY - y;
      if (drop < 130 && drop > -8) {
        const near = 1 - Math.max(0, drop) / 130, lit = v.floor.blendMode === Phaser.BlendModes.ADD;
        const w = lit ? (0.7 + (1 - near) * 0.7) * size : v.sprite.displayWidth / 64 * (0.9 + (1 - near) * 0.5);
        v.floor.setVisible(true).setPosition(x, v.floorY).setScale(w, w * (lit ? 0.26 : 0.2)).setAlpha((lit ? 0.85 * pulse : 0.4) * near * near * born);
      } else v.floor.setVisible(false);

      // ---- motion dressing
      v.fxAcc += dtMs;
      const tick = (ms: number): boolean => { if (v.fxAcc >= ms) { v.fxAcc %= ms; return true; } return false; };
      switch (skin.motion) {
        case 'beam': {
          if (!h) { for (const e of v.extras) e.setVisible(false); break; }
          const len = Math.hypot(x - h.x, y - h.y), ang = Math.atan2(y - h.y, x - h.x), mx = (x + h.x) / 2, my = (y + h.y) / 2;
          const fl = 0.85 + Math.random() * 0.15, grow = Math.min(1, v.age / 60);
          const widths = [28 * size, 11 * size, 3.6 * size];
          v.extras.forEach((e, i) => e.setVisible(true).setPosition(mx, my).setRotation(ang + Math.PI / 2).setScale((widths[i] * fl * grow) / 16, (len + 4) / 64).setAlpha([0.45, 0.85, 1][i] * fl));
          if (tick(40)) {
            const t = Math.random();
            ctx.p.emit({ frame: pick(['p2', 'star4']), atlas: 'px', x: h.x + (x - h.x) * t, y: h.y + (y - h.y) * t + rnd(-3, 3), vx: Math.cos(ang) * 120, vy: Math.sin(ang) * 120, life: 200, tint: [0xffffff, v.style.glow], blend: 'add', layer: 'entities', owner });
            ctx.p.emit({ frame: 'flare', x: h.x, y: h.y, life: 90, scale: 0.6 * size, alpha: [0.9, 0], rot: rnd(0, 1), tint: v.style.glow, blend: 'add', owner });
            ctx.p.emit({ frame: 'flare', x, y, life: 90, scale: 0.75 * size, alpha: [0.9, 0], rot: rnd(0, 1), tint: lighten(v.style.glow, 0.3), blend: 'add', owner });
          }
          break;
        }
        case 'spiral': {
          const a = v.mo.phase + (v.age / 1000) * Math.PI * 2 * 3.6 * skin.tempo * skin.hand, r = 12 * size;
          const px = -Math.sin(dir), py = Math.cos(dir), ux = Math.cos(dir), uy = Math.sin(dir);
          v.extras.forEach((e, i) => {
            const b = a + Math.PI * (i + 1) * 0.67;
            e.setPosition(tx + px * Math.cos(b) * r + ux * Math.sin(b) * r * 0.7, ty + py * Math.cos(b) * r + uy * Math.sin(b) * r * 0.7).setScale(0.32 * size).setAlpha(0.9);
          });
          if (tick(30)) for (const e of v.extras) ctx.p.emit({ frame: 'core', x: e.x, y: e.y, life: 220, scale: [0.22 * size, 0.04], alpha: [0.8, 0], tint: v.style.glow, blend: 'add', layer: 'entities', owner });
          break;
        }
        case 'spin': case 'boomerang':
          // a buzz-saw of light around the spinning shot
          if (tick(skin.motion === 'spin' ? 32 : 45)) for (let i = 0; i < (skin.motion === 'spin' ? 2 : 1); i++) {
            ctx.p.emit({ frame: 'arc', x, y, rot: v.spin + i * Math.PI, vrot: 34 * sgn, life: 150, scale: (skin.motion === 'spin' ? 0.22 : 0.16) * size * skin.scale, alpha: [0.85, 0], tint: i ? 0xffffff : v.style.glow, blend: 'add', layer: 'entities', owner });
          }
          break;
        case 'stream':
          if (tick(18)) {
            const ux = Math.cos(dir), uy = Math.sin(dir), d = rnd(4, 16);
            ctx.p.emit({ frame: v.sprite.frame.name, atlas: v.sprite.texture.key, x: x - ux * d + rnd(-3, 3), y: y - uy * d + rnd(-3, 3), rot, vx: -ux * 60, vy: -uy * 60, life: 220, scale: [sc * rnd(0.55, 0.8), sc * 0.2], alpha: [0.7, 0], tint: lighten(v.style.glow, 0.2), blend: 'add', layer: 'entities', owner });
          }
          break;
        case 'chain':
          // a crackling tether to the caster, then arcs jumping off the shot looking for a target
          if (h && v.age < 420 && tick(34)) bolt(ctx, h.x, h.y, x, y, v.style.glow, 80, 1.2, { owner, layer: 'entities' });
          else if (tick(60)) { const a = rnd(0, Math.PI * 2); bolt(ctx, x, y, x + Math.cos(a) * 22 * size, y + Math.sin(a) * 22 * size, v.style.glow, 100, 0.9, { owner, layer: 'entities' }); }
          break;
        case 'erupt': {
          const gy = ctx.groundAt?.(x, y);
          if (gy !== undefined && gy - y < 160 && tick(50)) {
            // the shot drags a fissure along the ground beneath it
            for (let i = 0; i < 2; i++) ctx.p.emit({ frame: pick(['chip', 'p2', 'dust']), atlas: 'px', x: x + rnd(-6, 6), y: gy - 2, vx: rnd(-30, 30), vy: rnd(-160, -60), ay: 700, vrot: rnd(-10, 10), life: rnd(300, 500), tint: pick([0x8a7a5a, 0x6a5a40, v.style.primary]), owner });
            ctx.p.emit({ frame: 'crack', atlas: 'fx-sigil', x, y: gy, layer: 'ground', rot: rnd(0, 6), life: 500, scale: 0.12, scaleY: 0.3, alpha: [0.8, 0], tint: v.style.glow, blend: 'add', owner });
            ctx.p.emit({ frame: pick(['smoke0', 'smoke1']), x, y: gy - 3, vy: -14, life: 500, scale: [0.1, 0.25], alpha: [0.5, 0], rot: rnd(0, 6), tint: 0xd8ccb8, owner });
          }
          break;
        }
        case 'rain':
          if (v.age < 260 && tick(30)) ctx.p.emit({ frame: 'streak', x, y: y - 8, rot: Math.PI / 2 + 0.2, life: 140, scale: [0.5 * size, 0.1], alpha: [0.8, 0], tint: v.style.glow, blend: 'add', layer: 'entities', owner });
          break;
        default: break;
      }

      if (v.ribbon) { if (Math.hypot(ddx, ddy) > 60) v.ribbon.cut(); v.ribbon.push(x, y); }
      // our ribbon already is the 'ribbon' trail; the other kinds shed their own material around it
      trailStep(ctx, v.ribbon && skin.trail === 'ribbon' ? 'none' : skin.trail, v.tr, x, y, dtMs, v.style, size, owner, v.sprite);
      if (Math.random() < dtMs / 90) {
        const look = particleLook(v.style, 0.9), back = dir + Math.PI;
        ctx.p.emit({ ...look, x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: Math.cos(back) * rnd(20, 60) + rnd(-15, 15), vy: Math.sin(back) * rnd(20, 60) + rnd(-15, 15),
          atlas: look.atlas ?? 'px', frame: look.frame ?? 'p2', life: rnd(260, 480), owner, layer: 'entities' });
      }
      if (s.visual === 'ball' && Math.random() < dtMs / 70) {
        // white air-streak behind a struck ball (shows the curve of a free kick)
        ctx.p.emit({ frame: 'streak', x: x - Math.cos(dir) * 8, y: y - Math.sin(dir) * 8, rot: dir, life: 160, scale: [0.35 * size, 0.15], alpha: [0.6, 0], tint: 0xffffff, blend: 'add', layer: 'entities', owner });
      }
      v.lastX = tx; v.lastY = ty;
    }
  }

  // ------------------------------------------------------------------ summons
  syncSummons(list: SummonSnap[], alpha: number): void {
    this.sumAlpha = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
    this.sFrame++;
    const { ctx } = this;
    for (const s of list) {
      let v = this.summons.get(s.id);
      if (!v) { v = this.createSummon(s); this.summons.set(s.id, v); }
      else { smoothPush(v.m, s.x, s.y); v.snap = s; }
      v.seen = this.sFrame;
    }
    for (const [id, v] of this.summons) if (v.seen !== this.sFrame) { this.endSummon(v); this.summons.delete(id); }
  }

  private createSummon(s: SummonSnap): SummonView {
    const { ctx } = this;
    const style = this.styleFor(s.ownerId, s.color);
    const layer = ctx.p.layers.entities;
    const fy = ctx.feetY(s.y);
    const owner = ctx.resolve(s.ownerId);
    let sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    let mirror = false;
    if (s.visual === 'clone' && owner?.sprite) {
      // shadow clone: a living copy of the caster that mirrors its animation frame
      const o = owner.sprite;
      sprite = ctx.scene.make.sprite({ x: s.x, y: fy, key: o.texture.key, frame: o.frame.name }, false).setOrigin(o.originX, o.originY);
      sprite.setScale(restScale(o));
      mirror = true;
    } else {
      const key = visualTexture(ctx.scene, s.visual, s.color, style.secondary);
      const spr = ctx.scene.make.sprite({ x: s.x, y: fy, key, frame: visualFrame(ctx.scene, key) }, false).setOrigin(0.5, 1);
      playVisualLoop(ctx.scene, spr, key);
      sprite = spr;
    }
    const shadow = ctx.scene.make.image({ x: s.x, y: fy, key: 'fx-soft', frame: 'glow' }, false).setTint(0x000000).setAlpha(0.35);
    const glow = ctx.scene.make.image({ x: s.x, y: fy, key: 'fx-soft', frame: 'glow' }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(style.glow).setAlpha(0);
    const bar = ctx.scene.make.graphics({}, false);
    ctx.p.layers.ground.add(shadow); layer.add(glow); layer.add(sprite); ctx.p.layers.front.add(bar);
    const v: SummonView = { snap: s, style, m: smoothInit(s.x, s.y), sprite, shadow, glow, bar, age: 0, seen: this.sFrame, lastAnim: s.anim, pulse: 0, phase: rnd(0, 6), baseScale: sprite.scaleX, baseY: sprite.scaleY, mirror,
      turn: s.facing < 0 ? -1 : 1, vx: 0, lastX: s.x, stride: rnd(0, 6), attack: 1e4, lean: 0 };

    // entrance
    if (s.visual === 'clone' || s.visual === 'beast') {
      ctx.smoke(s.x, fy - 18, 0xf0ecf8, 9, 22);
      ctx.p.emit({ frame: 'core', x: s.x, y: fy - 18, life: 140, scale: [0.6, 1.6], alpha: [1, 0], tint: 0xffffff, blend: 'add' });
      ctx.ring(s.x, fy - 18, style.glow, 30, 260);
      for (let i = 0; i < 6; i++) ctx.p.emit({ frame: 'star4', atlas: 'px', x: s.x + rnd(-14, 14), y: fy - rnd(6, 36), vy: rnd(-40, -10), life: rnd(300, 500), tint: 0xffffff, blend: 'add', vrot: rnd(-5, 5) });
    } else if (isGrown(s.visual)) {
      ctx.smoke(s.x, fy - 3, 0x9a8060, 5, 14, { alpha: [0.6, 0] });
      for (let i = 0; i < 10; i++) ctx.p.emit({ frame: pick(['chip', 'dust', 'p2']), atlas: 'px', x: s.x + rnd(-10, 10), y: fy - 2, vx: rnd(-90, 90), vy: rnd(-180, -60), ay: 600, life: rnd(400, 700), tint: pick([0x7a5a3a, 0x5a4028, 0x9a7a4a]) });
      ctx.groundRing(s.x, fy, style.primary, 30, 400);
      ctx.p.emit({ frame: 'decal', x: s.x, y: fy, layer: 'ground', life: 700, scale: [0.2, 0.45], alpha: [0.6, 0], tint: 0x3a2a18 });
    } else {
      ctx.flashAt(s.x, fy - 12, style.glow, 30);
      ctx.styled(style, s.x, fy - 12, 10, { speed: 90 });
    }
    return v;
  }

  private endSummon(v: SummonView): void {
    const { ctx } = this;
    const x = v.m.dx, fy = ctx.feetY(v.m.dy), s = v.snap;
    if (s.visual === 'clone' || s.visual === 'beast') {
      ctx.smoke(x, fy - 18, 0xf0ecf8, 10, 22);
      ctx.p.emit({ frame: 'core', x, y: fy - 18, life: 120, scale: [0.4, 1.4], alpha: [0.9, 0], tint: 0xffffff, blend: 'add' });
      v.sprite.destroy();
    } else if (isGrown(s.visual)) {
      // wither back into the ground
      const spr = v.sprite;
      ctx.scene.tweens.add({ targets: spr, scaleY: 0, scaleX: v.baseScale * 1.25, alpha: 0.4, duration: 380, ease: 'Back.easeIn', onComplete: () => spr.destroy() });
      for (let i = 0; i < 12; i++) ctx.p.emit({ ...particleLook({ ...v.style, particle: 'leaves' }), frame: pick(['leaf0', 'leaf1']), atlas: 'px', x: x + rnd(-14, 14), y: fy - rnd(10, 40), vx: rnd(-50, 50), vy: rnd(-60, 0), life: rnd(700, 1100) });
      ctx.smoke(x, fy - 3, 0x9a8060, 3, 12, { alpha: [0.5, 0] });
    } else {
      ctx.flashAt(x, fy - 10, v.style.glow, 24);
      ctx.styled(v.style, x, fy - 10, 10, { speed: 80 });
      v.sprite.destroy();
    }
    v.shadow.destroy(); v.glow.destroy(); v.bar.destroy();
  }

  private updateSummons(dtMs: number): void {
    const { ctx } = this;
    for (const v of this.summons.values()) {
      v.age += dtMs;
      smoothStep(v.m, this.sumAlpha, dtMs, false);
      const s = v.snap, x = v.m.dx, fy = ctx.feetY(v.m.dy);
      const grown = isGrown(s.visual);
      // entrance curve
      let sx = 1, sy = 1;
      const enter = grown ? 760 : 240;
      if (v.age < enter) {
        const t = v.age / enter;
        if (grown) {
          // sprout: push up tall & thin, overshoot, then settle wide (squash & stretch)
          if (t < 0.6) { const k = 1 - Math.pow(1 - t / 0.6, 3); sy = k * 1.16; sx = 0.5 + 0.4 * k; }
          else { const k = (t - 0.6) / 0.4; sy = 1.16 - 0.16 * k - Math.sin(k * Math.PI) * 0.06; sx = 0.9 + 0.1 * k + Math.sin(k * Math.PI) * 0.12; }
          if (Math.random() < dtMs / 60) ctx.p.emit({ frame: pick(['chip', 'dust', 'p2']), atlas: 'px', x: x + rnd(-10, 10), y: fy - 1, vx: rnd(-70, 70), vy: rnd(-120, -40), ay: 500, life: rnd(300, 500), tint: pick([0x7a5a3a, 0x5a4028]) });
        } else { const e = Phaser.Math.Easing.Back.Out(t, 1.7); sy = e; sx = 0.6 + 0.4 * e + Math.sin(t * Math.PI) * 0.12; }
      }
      // react to animation changes
      if (s.anim !== v.lastAnim) {
        if (s.anim === 'attack') { v.pulse = 1; v.attack = 0; ctx.styled(v.style, x + s.facing * 12, fy - 20, 4, { speed: 100, dir: s.facing > 0 ? 0 : Math.PI, spread: 0.8, owner: s.ownerId }); }
        if (s.anim === 'hit') { v.pulse = -1; }
        v.lastAnim = s.anim;
      }
      if (v.pulse > 0) { v.pulse = Math.max(0, v.pulse - dtMs / 160); }
      const hitFlash = v.pulse < 0;
      if (v.pulse < 0) v.pulse = Math.min(0, v.pulse + dtMs / 140);

      const idle = Math.sin(v.age / 420 + v.phase);
      const spr = v.sprite, dt = Math.max(1, dtMs) / 1000;
      const flying = FLYERS.has(s.visual), rooted = s.visual === 'wall' || s.visual === 'rock' || s.visual === 'spike';
      v.vx += ((x - v.lastX) / dt - v.vx) * Math.min(1, dt * 12); v.lastX = x;
      const pace = Math.min(1, Math.abs(v.vx) / 110), dir = s.facing < 0 ? -1 : 1;
      // turning takes a moment and passes through the thin edge-on view
      v.turn += Math.sign(dir - v.turn) * Math.min(Math.abs(dir - v.turn), dt * 11);
      const side = v.turn < 0 ? -1 : 1;
      let lift = 0, ox = 0, lean = 0;
      if (flying) {
        lift = 10 + idle * 3 + Math.sin(v.age / 210 + v.phase) * 0.8;
        lean = v.vx / 420 + Math.sin(v.age / 610 + v.phase) * 0.05;
      } else if (rooted) {
        lean = 0;
      } else if (pace > 0.12 && !v.mirror) {
        // every stride leaves the ground and lands with weight; plants waddle, beasts bound, the rest hop
        const before = Math.floor(v.stride / Math.PI);
        v.stride += dt * (s.visual === 'beast' ? 11 : grown ? 9 : 10) * (0.6 + 0.4 * pace);
        const up = Math.abs(Math.sin(v.stride)), h = s.visual === 'beast' ? 3.4 : grown ? 2.6 : 5.5;
        lift = up * h * pace;
        const land = Math.pow(1 - up, 3) * 0.13 * pace; sy *= 1 - land + up * 0.04 * pace; sx *= 1 + land;
        lean = (v.vx / 1100) + (grown ? Math.sin(v.stride) * 0.09 : s.visual === 'beast' ? Math.cos(v.stride) * 0.045 * dir : 0);
        if (Math.floor(v.stride / Math.PI) !== before && v.age > enter) ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: x - dir * 5, y: fy - 2, vx: -dir * rnd(8, 24), vy: rnd(-14, -5), drag: 3, life: rnd(300, 460), scale: [0.07, 0.2], scaleEase: 'out', alpha: [0.5, 0], rot: rnd(0, 6), tint: 0xd8ccb8, layer: 'entities', owner: s.ownerId });
      } else if (grown) {
        // rooted sway: the wind comes in slow gusts
        lean = Math.sin(v.age / 700 + v.phase) * 0.035 * (1 + 0.6 * Math.sin(v.age / 2300 + v.phase)); sy *= 1 + idle * 0.018; sx *= 1 - idle * 0.012;
      } else if (!v.mirror) {
        // breathing, with a small impatient hop now and then
        sy *= 1 + idle * 0.025; sx *= 1 - idle * 0.018;
        const hop = (v.age + v.phase * 400) % 2100;
        if (hop < 420) { const q = hop / 420; if (q < 0.22) { const k = Math.sin((q / 0.22) * Math.PI) * 0.1; sy *= 1 - k; sx *= 1 + k; } else if (q < 0.8) lift = Math.sin(((q - 0.22) / 0.58) * Math.PI) * 5; else { const k = Math.sin(((q - 0.8) / 0.2) * Math.PI) * 0.12; sy *= 1 - k; sx *= 1 + k; } }
      }
      // attack: gather back, snap forward, settle
      v.attack += dtMs;
      if (v.attack < 340 && !rooted) {
        const q = v.attack / 340, reach = grown || flying ? 4 : 9;
        const push = q < 0.24 ? -0.45 * Math.sin((q / 0.24) * Math.PI * 0.5) : q < 0.42 ? -0.45 + 1.45 * ((q - 0.24) / 0.18) : Math.pow(1 - (q - 0.42) / 0.58, 2);
        ox += dir * reach * push; lean += dir * push * (grown ? 0.2 : 0.14);
        sx *= 1 + push * 0.1; sy *= 1 - push * 0.07;
      }
      if (spr instanceof Phaser.GameObjects.Sprite && spr.anims.currentAnim) {
        // four legs only gallop while it travels; a boulder only rolls
        if (s.visual === 'beast' || s.visual === 'rock') { if (pace > 0.12) spr.anims.timeScale = 0.6 + pace * 0.6; else { spr.anims.timeScale = 0; spr.anims.setProgress(0); } }
      }
      if (hitFlash) { ox += Math.sin(v.age / 9) * 2.2 * -v.pulse; lean -= dir * 0.12 * -v.pulse; }
      v.lean += (lean - v.lean) * Math.min(1, dt * 20);
      const hover = lift;
      if (v.mirror) {
        const o = ctx.resolve(s.ownerId)?.sprite;
        if (o && spr instanceof Phaser.GameObjects.Sprite) {
          spr.setTexture(o.texture.key, o.frame.name);
          v.baseScale = v.baseY = restScale(o); // the clone does its own squashing
        }
        spr.setTint(mix(v.style.primary, 0xffffff, 0.72)).setAlpha(0.88 + Math.sin(v.age / 160 + v.phase) * 0.06);
      }
      spr.setPosition(x + ox, fy - hover).setRotation(v.lean).setFlipX(side < 0);
      spr.setScale(v.baseScale * sx * Math.max(0.22, Math.abs(v.turn)), v.baseY * sy);
      if (!v.mirror) { if (hitFlash) spr.setTintFill(0xffffff); else spr.clearTint(); }
      const high = 1 - Math.min(0.5, hover / 28);
      v.shadow.setPosition(x + ox, fy).setScale(Math.max(0.3, spr.width * v.baseScale / 64) * 0.9 * high, 0.16 * high).setAlpha(0.34 * Math.min(1, v.age / 200) * high);
      v.glow.setPosition(x, fy - spr.displayHeight * 0.45 - hover).setScale(spr.displayWidth / 64 * 1.3, spr.displayHeight / 64 * 1.1).setAlpha((flying ? 0.24 : 0.1) + 0.05 * idle);

      // ambient particles: leaves drift off trees, sparkles orbit spirits
      if (Math.random() < dtMs / (grown ? 380 : 520)) {
        ctx.p.emit({ ...particleLook(v.style, 0.9), x: x + rnd(-spr.displayWidth / 2, spr.displayWidth / 2), y: fy - hover - rnd(spr.displayHeight * 0.4, spr.displayHeight),
          vx: rnd(-14, 14), vy: rnd(-10, 10), atlas: particleLook(v.style).atlas ?? 'px', frame: particleLook(v.style).frame ?? 'p2', life: rnd(700, 1200), owner: s.ownerId, layer: 'entities' });
      }
      // hp bar (only once damaged)
      v.bar.clear();
      if (s.maxHp > 0 && s.hp < s.maxHp) {
        const w = 22, h = 3, bx = Math.round(x - w / 2), byy = Math.round(fy - hover - spr.displayHeight - 6);
        const f = Math.max(0, s.hp / s.maxHp);
        v.bar.fillStyle(0x140c1c, 0.85).fillRect(bx - 1, byy - 1, w + 2, h + 2);
        v.bar.fillStyle(darken(v.style.primary, 0.2), 1).fillRect(bx, byy, w, h);
        v.bar.fillStyle(f > 0.35 ? 0x7af07a : 0xff6a4a, 1).fillRect(bx, byy, Math.round(w * f), h);
        v.bar.fillStyle(0xffffff, 0.35).fillRect(bx, byy, Math.round(w * f), 1);
      }
    }
  }

  // ------------------------------------------------------------------ zones
  syncZones(list: ZoneSnap[]): void {
    this.zFrame++;
    for (const s of list) {
      let v = this.zones.get(s.id);
      if (!v) { v = this.createZone(s); this.zones.set(s.id, v); }
      v.snap = s; v.seen = this.zFrame; v.fading = 0;
    }
    for (const v of this.zones.values()) if (v.seen !== this.zFrame && v.fading === 0) v.fading = 1;
  }

  private createZone(s: ZoneSnap): ZoneView {
    const { ctx } = this;
    const style = this.styleFor(s.ownerId, s.color);
    const fy = ctx.feetY(s.y), r = s.radius, el = elementOf(style), kind = zoneKind(s.visual, el), look = FLOOR_LOOK[kind];
    const decal = ctx.scene.make.image({ x: s.x, y: fy, key: FLOOR, frame: look.frame }, false).setBlendMode(look.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
      .setTint(kind === 'frost' ? lighten(style.primary, 0.45) : kind === 'grow' ? mix(style.primary, 0x4a8a38, 0.45) : kind === 'earth' ? mix(style.primary, 0xa08a6c, 0.5) : kind === 'void' ? style.primary : lighten(style.primary, 0.12)).setAlpha(0);
    const edge = ctx.scene.make.image({ x: s.x, y: fy, key: 'fx-soft', frame: 'shock' }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(style.glow).setAlpha(0);
    ctx.p.layers.ground.add(decal); ctx.p.layers.ground.add(edge);
    const v: ZoneView = { snap: s, style, kind, decal, edge, imgs: [], parts: [], age: 0, seen: this.zFrame, emitAcc: 0, fading: 0 };
    const add = (atlas: string, frame: string, layer: 'ground' | 'behind' | 'entities' | 'front', tint: number, blend = Phaser.BlendModes.NORMAL as number, oy = 1): Phaser.GameObjects.Image => {
      const img = ctx.scene.make.image({ x: s.x, y: fy, key: atlas, frame }, false).setOrigin(0.5, oy).setBlendMode(blend).setTint(tint).setScale(0);
      ctx.p.layers[layer].add(img); v.imgs.push(img);
      return img;
    };
    /** Evenly spread, jittered positions -1..1; the first two pin the edges so the zone's reach is always readable. */
    const spread = (n: number, i: number): number => (i === 0 ? -0.95 : i === 1 ? 0.95 : -0.85 + (1.7 * (i - 2 + Math.random())) / Math.max(1, n - 2));
    /** Things that push out of the ground one after another from the middle outwards. */
    const grow = (n: number, make: (u: number, i: number) => { img: Phaser.GameObjects.Image; sx: number; sy: number; sway?: number; tilt?: number; shake?: number }): void => {
      for (let i = 0; i < n; i++) {
        const u = spread(n, i), g = make(u, i), x = s.x + u * r, y = fy + 1 + rnd(0, 2.5), delay = Math.abs(u) * 0.34 + rnd(0, 0.08), ph = rnd(0, 6), tilt = g.tilt ?? 0, sway = g.sway ?? 0;
        v.parts.push((t, life) => {
          const k = sprout((t - delay) / 0.26);
          const q = g.shake ? Math.max(0, Math.sin(t * 5.5 + ph)) * g.shake : 0;
          g.img.setPosition(x, y - q).setRotation(tilt + (sway ? (Math.sin(t * 2.2 - u * 2.6) + Math.sin(t * 5.1 + ph) * 0.3) * sway : 0)).setScale(g.sx * (0.5 + 0.5 * k) * Math.min(1, k * 2), g.sy * k * (0.25 + 0.75 * life)).setAlpha(Math.min(1, life * 1.6));
        });
      }
    };
    const object = (vis: VisualBase): Phaser.GameObjects.Image => {
      const key = visualTexture(ctx.scene, vis, s.color, style.secondary), img = ctx.scene.make.sprite({ x: s.x, y: fy, key, frame: visualFrame(ctx.scene, key) }, false).setOrigin(0.5, 1).setScale(0);
      if (vis !== 'rock') playVisualLoop(ctx.scene, img, key); // boulders lie still
      ctx.p.layers.entities.add(img); v.imgs.push(img);
      return img;
    };
    /** Tongues that burn (or vapour that rises) for as long as the zone lives, rolling in waves across it. */
    const burn = (n: number, frames: readonly string[], fps: number, h: number, w: number, back: boolean, tint: number, top: number, blend: number, alpha: number): void => {
      for (let i = 0; i < n; i++) {
        const u = spread(n, i), img = add(PAINT, frames[0], back ? 'behind' : 'entities', tint, blend), x = s.x + u * r, ph = rnd(0, 6), tall = rnd(0.55, 1.3) * (1 - u * u * 0.35), flip = Math.random() < 0.5 ? -1 : 1;
        img.setTint(top, top, tint, tint);
        let cur = 0;
        v.parts.push((t, life) => {
          const f = Math.floor(t * fps + ph) % frames.length;
          if (f !== cur) { cur = f; img.setFrame(frames[f], false, false); }
          const roll = 0.62 + 0.38 * Math.sin(u * 4.5 - t * 4.4) + 0.12 * Math.sin(t * 11 + ph);
          const k = Math.min(1, Math.max(0, (t - Math.abs(u) * 0.22) / 0.2)) * life * tall * (0.45 + 0.55 * roll);
          img.setPosition(x + Math.sin(t * 2.3 + ph) * 2, fy + (back ? 0 : 3)).setRotation(Math.sin(t * 2.7 - u * 3) * 0.1).setScale(flip * w * (0.55 + 0.45 * tall) * (0.8 + 0.2 * life), h * k).setAlpha(alpha * Math.min(1, life * 2));
        });
      }
    };
    switch (kind) {
      case 'fire': {
        const n = Math.max(5, Math.min(13, Math.round(r / 7)));
        const hot = mix(style.glow, 0xffe08a, 0.6);
        const light = add('fx-soft', 'halo', 'behind', style.primary, Phaser.BlendModes.ADD, 0.5);
        v.parts.push((t, life) => { const q = 0.85 + Math.sin(t * 23) * 0.06 + Math.sin(t * 9.7) * 0.08; light.setPosition(s.x, fy - 12).setScale((r / 64) * 1.5 * q, (r / 64) * 0.95 * q).setAlpha(0.5 * life); });
        burn(n, FLAME_FRAMES, 11, 0.95, 0.72, true, mix(style.primary, 0xff5a10, 0.25), darken(style.primary, 0.35), Phaser.BlendModes.NORMAL, 0.85);
        burn(n + 2, FLAME_FRAMES, 14, 0.66, 0.6, false, hot, style.primary, Phaser.BlendModes.NORMAL, 0.95);
        break;
      }
      case 'frost':
        grow(Math.max(6, Math.min(18, Math.round(r / 5))), (u, i) => {
          const big = i > 1 && i % 3 === 0, k = (big ? rnd(0.95, 1.25) : rnd(0.45, 0.8)) * (1 - Math.abs(u) * 0.25);
          const img = add(PAINT, pick(CRYSTAL_FRAMES), 'entities', 0);
          const a = lighten(style.primary, 0.75), b = mix(style.primary, 0x3a7ac0, 0.25);
          img.setTint(a, a, b, b);
          return { img, sx: k * (Math.random() < 0.5 ? -1 : 1), sy: k, tilt: u * 0.35 + rnd(-0.12, 0.12) };
        });
        break;
      case 'grow':
        grow(Math.max(8, Math.min(20, Math.round(r / 4.5))), () => {
          const k = rnd(0.6, 1.05), img = add(PAINT, pick(['grass0', 'grass0', 'grass1']), 'entities', mix(style.primary, 0x68b848, rnd(0.2, 0.7)));
          return { img, sx: k, sy: k, sway: 0.13 };
        });
        if (s.visual === 'vine' || s.visual === 'plant' || s.visual === 'leaf') grow(Math.max(3, Math.min(8, Math.round(r / 13))), () => { const k = rnd(0.55, 0.85); return { img: object(s.visual === 'plant' ? 'plant' : 'vine'), sx: k, sy: k, sway: 0.13 }; });
        if (s.visual !== 'peel') grow(Math.max(2, Math.min(6, Math.round(r / 18))), () => {
          const k = rnd(0.6, 0.95), img = add(PAINT, 'flower', 'entities', pick([style.secondary, 0xffffff, 0xffd8e8]), Phaser.BlendModes.NORMAL, rnd(1.7, 2.3));
          return { img, sx: k, sy: k, sway: 0.13 };
        });
        break;
      case 'earth':
        if (s.visual === 'spike' || s.visual === 'rock' || s.visual === 'shard' || s.visual === 'wall') grow(Math.max(4, Math.min(10, Math.round(r / 11))), () => { const k = rnd(0.6, 1); return { img: object(s.visual === 'wall' ? 'rock' : s.visual), sx: k, sy: k, tilt: rnd(-0.15, 0.15) }; });
        // loose stones jump with every tremor
        grow(Math.max(5, Math.min(12, Math.round(r / 8))), () => { const k = rnd(0.5, 1.1); return { img: add(PAINT, pick(RUBBLE_FRAMES), 'entities', mix(style.primary, 0xb09a7c, rnd(0.2, 0.6))), sx: k, sy: k, tilt: rnd(-0.4, 0.4), shake: rnd(2, 5) }; });
        break;
      case 'water':
        for (let i = 0; i < 2; i++) {
          const img = add(PAINT, 'breaker', i ? 'entities' : 'behind', 0), way = i ? 1 : -1, a = lighten(style.primary, 0.8), b = style.primary, T = 1.7;
          img.setTint(a, a, b, b);
          v.parts.push((t, life) => {
            const q = ((t + i * T * 0.5) / T) % 1, swell = Math.sin(q * Math.PI), k = Math.max(0.4, r / 58);
            img.setPosition(s.x + way * (q * 2 - 1) * r * 0.5, fy + 2).setScale(way * k * (0.85 + swell * 0.25), k * swell * 0.95 * life).setAlpha(Math.min(1, swell * 1.8) * life * (i ? 0.9 : 0.6));
          });
        }
        break;
      case 'wind':
        for (let i = 0; i < 9; i++) {
          const img = add(PAINT, GUST_FRAMES[i % 2], 'entities', i % 3 ? style.primary : lighten(style.glow, 0.4), Phaser.BlendModes.ADD, 0.5), lv = i / 8, ph = i * 2.4, sp = 5.2 - lv * 1.6, R = r * (0.42 + lv * 0.5), w = 0.55 + lv * 0.6;
          v.parts.push((t, life) => {
            // each gust circles the zone: near side bright and sweeping one way, far side dim and coming back
            const a = t * sp + ph, near = Math.sin(a), c = Math.cos(a);
            img.setPosition(s.x + c * R, fy - 3 - lv * Math.min(46, r * 0.8) + near * r * 0.1).setScale(-near * w * (r / 60), (0.7 + 0.3 * lv) * (near > 0 ? 1 : -1)).setRotation(c * near * 0.3).setAlpha(life * (0.35 + 0.35 * near) * Math.min(1, Math.abs(near) * 2.5));
          });
        }
        break;
      case 'void': {
        const n = Math.max(5, Math.min(12, Math.round(r / 7))), ink = darken(mix(style.primary, 0x1a0c2c, 0.45), 0.35);
        burn(n, VAPOR_FRAMES, 1.4, 1.05, 0.8, true, ink, darken(style.primary, 0.2), Phaser.BlendModes.NORMAL, 0.8);
        burn(Math.round(n * 0.7), VAPOR_FRAMES, 1.8, 0.7, 0.55, false, style.primary, lighten(style.primary, 0.3), Phaser.BlendModes.ADD, 0.45);
        break;
      }
      case 'light': {
        if (s.visual === 'beam' || s.visual === 'star') {
          // judgment pillar: a column of light, soft at the rim, with brighter curtains drifting inside it
          const outer = add('fx-soft', 'shaft', 'front', style.glow, Phaser.BlendModes.ADD), inner = add('fx-soft', 'shaft', 'front', lighten(style.glow, 0.5), Phaser.BlendModes.ADD);
          v.parts.push((t, life) => {
            const q = 0.92 + Math.sin(t * 31) * 0.03 + Math.sin(t * 13) * 0.05, open = Math.min(1, t / 0.16);
            outer.setPosition(s.x, fy + 6).setScale((r / 48) * 2.1 * q * open, 3.2).setAlpha(0.6 * life);
            inner.setPosition(s.x, fy + 14).setScale((r / 48) * 0.95 * q * open * (0.3 + 0.7 * life), 3).setAlpha(0.95 * life);
          });
          for (let i = 0; i < 5; i++) {
            const c = add('fx-soft', 'shaft', 'front', i % 2 ? style.primary : lighten(style.glow, 0.3), Phaser.BlendModes.ADD), ph = i * 1.26;
            v.parts.push((t, life) => { const a = t * 1.5 + ph; c.setPosition(s.x + Math.cos(a) * r * 0.72, fy + 4 + Math.sin(a) * r * 0.16).setScale(0.22 + 0.12 * Math.sin(t * 5 + ph), 2.6).setAlpha(life * (0.4 + 0.25 * Math.sin(a))); });
          }
        } else for (let i = 0; i < 6; i++) {
          // low curtains of light standing on the rim, slowly turning
          const c = add('fx-soft', 'shaft', 'entities', i % 2 ? style.primary : style.glow, Phaser.BlendModes.ADD).setFlipY(true), ph = (i / 6) * Math.PI * 2;
          v.parts.push((t, life) => { const a = t * 0.9 + ph; c.setPosition(s.x + Math.cos(a) * r * 0.9, fy + 4 + Math.sin(a) * r * 0.24).setScale(0.42, 0.2 + 0.05 * Math.sin(t * 3 + ph)).setAlpha(life * (0.32 + 0.18 * Math.sin(a))); });
        }
        break;
      }
      case 'storm': break;
    }
    if (s.visual === 'peel' || s.visual === 'banana') grow(Math.max(3, Math.min(10, Math.round(r / 14))), () => { const k = rnd(0.8, 1.05); return { img: object('peel'), sx: k, sy: k, tilt: rnd(-0.3, 0.3), shake: 1 }; });
    // opening burst
    ctx.groundRing(s.x, fy, style.glow, r * 1.15, 380);
    return v;
  }

  private updateZones(dtMs: number): void {
    const { ctx } = this;
    for (const [id, v] of this.zones) {
      v.age += dtMs;
      const s = v.snap, r = s.radius, fy = ctx.feetY(s.y), t = v.age / 1000, el = v.kind;
      let life = Math.min(1, v.age / 200);
      if (s.endsAt > 0) { const left = s.endsAt - ctx.serverNow(); if (left < 420) life = Math.min(life, Math.max(0, left / 420)); }
      if (v.fading > 0) { v.fading = Math.min(2, v.fading + dtMs / 360); life *= Math.max(0, 2 - v.fading); }
      // the surface creeps out from the middle, then stays; the thin rim marks the true reach
      const open = 1 - Math.pow(1 - Math.min(1, v.age / 420), 3), beat = 0.5 + 0.5 * Math.sin(t * 4.4), kf = (r / 92) * (0.35 + 0.65 * open);
      v.decal.setPosition(s.x, fy).setScale(kf, kf).setAlpha(FLOOR_LOOK[el].alpha * life * (el === 'fire' || el === 'light' || el === 'storm' ? 0.8 + 0.2 * beat : 1));
      v.edge.setPosition(s.x, fy).setScale((r / 59) * open, (r / 59) * 0.315 * open).setAlpha(life * (0.28 + 0.22 * beat));
      for (const p of v.parts) p(t, life);

      // ambient emission
      v.emitAcc += dtMs * (0.5 + r / 80) * life * (el === 'storm' ? 1.5 : 0.8);
      const every = 45, own = s.ownerId, P = v.style;
      while (v.emitAcc >= every) {
        v.emitAcc -= every;
        const px = s.x + rnd(-r, r) * 0.9, py = fy - rnd(0, 6);
        switch (el) {
          case 'fire':
            ctx.p.emit({ frame: 'ember', atlas: 'px', x: px, y: fy - rnd(4, 22), vy: rnd(-120, -50), vx: rnd(-14, 14), turb: 260, drag: 0.6, life: rnd(600, 1200), scale: [rnd(0.9, 1.6), 0.4], tint: [0xfff0b0, P.primary, darken(P.primary, 0.4)], blend: 'add', flicker: 0.4, owner: own });
            if (Math.random() < 0.3) ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: px, y: fy - rnd(24, 40), vy: rnd(-34, -18), turb: 40, life: rnd(900, 1500), scale: [0.14, 0.5], alpha: [0.4, 0], fadeIn: 0.3, tint: [0x5a3a34, 0x2a2226], rot: rnd(0, 6), vrot: rnd(-0.6, 0.6), layer: 'entities', owner: own });
            break;
          case 'frost':
            if (Math.random() < 0.35) ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: px, y: fy - rnd(0, 5), vx: rnd(-14, 14), vy: rnd(-5, 0), life: rnd(900, 1500), scale: [0.2, 0.55], scaleY: 0.5, alpha: [0.32, 0], fadeIn: 0.35, rot: rnd(-0.3, 0.3), tint: lighten(P.primary, 0.75), layer: 'front', owner: own });
            else ctx.p.emit({ frame: pick(['star4', 'star7', 'snowBig']), atlas: 'px', x: px, y: fy - rnd(3, 24), vy: rnd(-8, 6), life: rnd(350, 700), scale: [0.3, 1.1], scaleEase: 'swell', vrot: rnd(-1, 1), tint: [0xffffff, lighten(P.primary, 0.4)], blend: 'add', owner: own });
            break;
          case 'water': {
            const x0 = s.x + rnd(-r, r) * 0.7;
            for (let i = 0; i < 2; i++) ctx.p.emit({ frame: 'drop', atlas: 'px', x: x0, y: fy - rnd(6, 16), vx: rnd(-50, 50), vy: rnd(-130, -60), ay: 520, floor: fy + rnd(0, 4), bounce: 0.3, life: rnd(450, 800), scale: rnd(0.7, 1.2), alpha: [0.95, 0.5], tint: pick([lighten(P.primary, 0.7), P.primary]), owner: own });
            if (Math.random() < 0.3) ctx.groundRing(x0, fy + rnd(-3, 5), lighten(P.primary, 0.4), rnd(8, 18), rnd(400, 700), { alpha: [0.6, 0], owner: own });
            break;
          }
          case 'void':
            { const a = rnd(0, 6.28); ctx.p.emit({ frame: 'core', x: s.x + Math.cos(a) * r, y: fy + Math.sin(a) * r * 0.28, vx: -Math.cos(a) * r * 1.1 - Math.sin(a) * r * 0.5, vy: -Math.sin(a) * r * 0.3 - rnd(4, 14), life: rnd(500, 800), scale: [0.22, 0.05], tint: [lighten(P.primary, 0.4), P.primary], blend: 'add', layer: 'entities', owner: own }); }
            break;
          case 'wind':
            if (Math.random() < 0.6) { const f = Math.random() < 0.5 ? 1 : -1; ctx.p.emit({ frame: pick(['leaf0', 'dust', 'p2']), atlas: 'px', x: s.x - f * r * 0.9, y: fy - rnd(2, 26), vx: f * r * rnd(1.6, 2.6), vy: rnd(-26, 4), turb: 240, tumble: rnd(1, 2), life: rnd(500, 800), fadeIn: 0.15, tint: pick([P.primary, P.secondary, 0xe8f4e0]), layer: 'entities', owner: own }); }
            break;
          case 'earth':
            if (Math.random() < 0.55) ctx.p.emit({ frame: pick(['chip', 'bit', 'dust']), atlas: 'px', x: px, y: fy - 2, vx: rnd(-26, 26), vy: rnd(-130, -50), ay: 520, floor: fy + rnd(0, 3), vrot: rnd(-10, 10), life: rnd(500, 900), scale: rnd(0.8, 1.5), tint: mix(P.primary, 0x6a5a48, rnd(0, 0.7)), owner: own });
            else if (Math.random() < 0.5) ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: px, y: fy - 2, vy: rnd(-16, -6), life: rnd(600, 1000), scale: [0.08, 0.34], alpha: [0.4, 0], rot: rnd(0, 6), tint: mix(P.primary, 0xd8ccb8, 0.65), layer: 'entities', owner: own });
            break;
          case 'storm': {
            // current crawls over the floor and now and then climbs into the air
            const w = rnd(0.35, 0.8) * Math.min(1, r / 40), up = Math.random() < 0.3;
            ctx.p.emit({ frame: pick(ARC_FRAMES), atlas: PAINT, x: s.x + rnd(-r, r) * 0.65, y: up ? fy - 16 * w : fy + rnd(-r, r) * 0.16, rot: up ? Math.PI / 2 + rnd(-0.4, 0.4) : rnd(-0.12, 0.12), life: rnd(80, 170), scale: w, scaleY: up ? 1 : 0.7, flipX: Math.random() < 0.5, alpha: [1, 0.5], flicker: 0.5, tint: [0xffffff, P.primary], blend: 'add', layer: up ? 'entities' : 'ground', owner: own });
            if (Math.random() < 0.3) ctx.p.emit({ frame: 'spark', atlas: 'px', x: px, y: fy - 2, vx: rnd(-90, 90), vy: rnd(-170, -70), ay: 500, floor: fy + 1, bounce: 0.5, align: true, stretch: 0.004, life: rnd(350, 600), tint: [0xffffff, P.primary], blend: 'add', owner: own });
            break;
          }
          case 'light': case 'grow': break;
        }
        switch (s.visual) {
          case 'flame': case 'fireball': break;
          case 'cloud':
            ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: px, y: fy - rnd(4, 20), vx: rnd(-12, 12), vy: rnd(-12, -4), life: rnd(900, 1500), scale: [0.3, 0.7], alpha: [0.45, 0], fadeIn: 0.25, rot: rnd(0, 6), vrot: rnd(-0.5, 0.5), tint: lighten(v.style.primary, 0.5), owner: s.ownerId });
            break;
          case 'bubble':
            { const bk = visualTexture(ctx.scene, 'bubble', v.style.primary); ctx.p.emit({ frame: visualFrame(ctx.scene, bk), atlas: bk, x: px, y: py, vy: rnd(-40, -18), wobble: [4, 1], life: rnd(700, 1200), scale: [0.4, rnd(0.7, 1)], fadeIn: 0.2, owner: s.ownerId }); }
            break;
          case 'beam': case 'star':
            ctx.p.emit({ frame: pick(['star4', 'p2', 'ember']), atlas: 'px', x: s.x + rnd(-r, r) * 0.6, y: fy - rnd(0, 140), vy: rnd(-120, -40), life: rnd(300, 700), tint: [0xffffff, v.style.glow], blend: 'add', flicker: 0.3, owner: s.ownerId });
            break;
          case 'note':
            ctx.p.emit({ frame: 'note', atlas: 'px', x: px, y: fy - rnd(4, 20), vy: rnd(-40, -20), wobble: [5, 0.8], life: rnd(800, 1200), tint: pick([v.style.primary, v.style.secondary, 0xffffff]), fadeIn: 0.2, owner: s.ownerId });
            break;
          default:
            if (el !== 'light' && el !== 'grow') break; // the other surfaces shed their own matter above
            if (Math.random() < 0.4) break;
            ctx.p.emit({ ...particleLook(v.style, 0.9), x: px, y: py, vx: rnd(-10, 10), vy: rnd(-50, -15), atlas: particleLook(v.style).atlas ?? 'px', frame: particleLook(v.style).frame ?? 'p2', life: rnd(600, 1000), owner: s.ownerId, layer: 'front' });
            if (Math.random() < 0.3) ctx.p.emit({ frame: 'core', x: px, y: py, vy: rnd(-30, -10), turb: 50, life: rnd(500, 900), scale: [0.25, 0.04], tint: v.style.glow, blend: 'add', owner: s.ownerId });
        }
      }
      if (v.fading >= 2) {
        this.dropZone(v);
        this.zones.delete(id);
      }
    }
  }

  private dropZone(v: ZoneView): void {
    v.decal.destroy(); v.edge.destroy();
    for (const i of v.imgs) i.destroy();
    v.parts.length = 0;
  }

  update(dtMs: number): void {
    this.updateProjectiles(dtMs);
    this.updateSummons(dtMs);
    this.updateZones(dtMs);
  }

  clear(): void {
    for (const v of this.proj.values()) this.dropProjectile(v);
    for (const v of this.summons.values()) { v.sprite.destroy(); v.shadow.destroy(); v.glow.destroy(); v.bar.destroy(); }
    for (const v of this.zones.values()) this.dropZone(v);
    this.proj.clear(); this.summons.clear(); this.zones.clear();
  }
}

function elementFromColor(c: number): string {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  if (r > 200 && g < 150) return 'fire';
  if (b > 200 && r < 150) return 'water';
  if (g > 180 && r < 150) return 'nature';
  return 'none';
}
