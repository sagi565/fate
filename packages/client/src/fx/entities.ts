// Renders server-owned skill entities (projectiles, summons, zones) from snapshots, smoothly.
// Each view interpolates between the previous and latest snapshot with `alpha`, extrapolates with
// velocity when alpha stays at 1, and eases out residual error so 20 Hz snapshots look 60+ fps.
import Phaser from 'phaser';
import type { Element, ProjectileSnap, SummonSnap, VisualBase, ZoneSnap } from '@fate/shared';
import { FxCtx, makeStyle, particleLook, pick, rnd, type Style } from './kit';
import { darken, hexToInt, lighten, mix } from './color';
import { isGrown, motionStyle, playVisualLoop, visualFrame, visualTexture } from './visuals';
import { impact } from './moments';
import { impactFx, motionOffset, newMotion, newTrail, trailStep, bolt, type MotionState, type SkinnedStyle, type TrailState } from './signature';
import { resolveSkillStyle, type Motion, type SkillStyle } from './style';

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
}

const ENERGY: ReadonlySet<VisualBase> = new Set(['orb', 'fireball', 'bolt', 'star', 'flame', 'bubble']);
const skinMotionNeedsCaster = (m: Motion): boolean => m === 'orbit' || m === 'beam' || m === 'chain';
function hashId(id: string): number { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return h >>> 0; }
function ctx_emitBeam(ctx: FxCtx, mx: number, my: number, ang: number, len: number, w: number, tint: number, a: number, life: number, owner?: string): void {
  ctx.p.emit({ frame: 'beam', x: mx, y: my, rot: ang + Math.PI / 2, life, scale: [w / 16, (w * 0.2) / 16], scaleY: (len / 64) / (w / 16), alpha: [a, 0], tint, blend: 'add', layer: 'entities', owner });
}

// ============================================================================ summons
interface SummonView {
  snap: SummonSnap; style: Style; m: Smooth;
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
  age: number; seen: number; lastAnim: string; pulse: number; phase: number; baseScale: number; mirror: boolean;
}

// ============================================================================ zones
interface ZoneView {
  snap: ZoneSnap; style: Style;
  decal: Phaser.GameObjects.Image; edge: Phaser.GameObjects.Image; extra: Phaser.GameObjects.Image[];
  props: { img: Phaser.GameObjects.Image; phase: number; baseY: number }[];
  age: number; seen: number; emitAcc: number; fading: number;
}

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
    layer.add(glow); layer.add(sprite);
    if (aura[1]) layer.add(aura[1]);
    const v: ProjView = {
      snap: s, style, skin: { ...skin, motion }, m: smoothInit(s.x, s.y, s.vx, s.vy), sprite, glow, extras, aura, spin: s.rot, age: 0, lastX: s.x, lastY: s.y, seen: this.pFrame,
      tr: newTrail(s.x, s.y), mo: newMotion(s.x, s.y, skin.seed + hashId(s.id)), fxAcc: 0,
    };
    v.mo.blinkAt = -1e9;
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
    v.sprite.destroy(); v.glow.destroy();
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
      const ddx = x - v.tr.lastX, ddy = y - v.tr.lastY;
      const shown = Math.hypot(ddx, ddy) > 0.3 ? Math.atan2(ddy, ddx) : dir;
      const style = motionStyle(s.visual);
      const sgn = s.vx < 0 ? -1 : 1;
      let rot: number;
      if (skin.motion === 'spin' || skin.motion === 'boomerang') { v.spin += dt * (skin.motion === 'spin' ? 24 : 18) * sgn; rot = v.spin; }
      else if (style === 'spin') { v.spin += dt * (10 + speed / 40) * sgn; rot = v.spin; }
      else if (style === 'align') rot = shown;
      else if (style === 'flutter') rot = Math.sin(v.age / 90) * 0.5;
      else rot = s.rot;
      const born = Math.min(1, v.age / 90);
      const sc = size * skin.scale * (0.6 + 0.4 * born) * (skin.motion === 'spin' ? 1.15 : 1);
      v.sprite.setPosition(x, y).setRotation(rot).setScale(sc).setFlipY(style === 'align' && Math.cos(shown) < 0 && s.visual !== 'beam' && s.visual !== 'bolt');
      if (style === 'bob') v.sprite.y += Math.sin(v.age / 120) * 1.5;
      if (s.visual === 'beam' || s.visual === 'bolt') v.sprite.setScale(sc * 1.4, sc);
      const pulse = 0.85 + Math.sin(v.age / 60) * 0.15;
      v.glow.setPosition(x, y).setScale((0.45 + size * 0.25) * pulse * skin.scale).setAlpha(s.visual === 'ball' ? 0.22 : 0.55);
      if (v.aura.length) {
        const br = 0.9 + Math.sin(v.age / 45 + v.mo.phase) * 0.1;
        v.aura[0].setPosition(x, y).setScale(0.32 * size * skin.scale * br).setAlpha(0.38 * born);
        v.aura[1].setPosition(x, y).setScale(0.42 * size * skin.scale * (1.05 - br * 0.1)).setAlpha(0.85 * born);
      }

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

      trailStep(ctx, skin.trail, v.tr, x, y, dtMs, v.style, size, owner, v.sprite);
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
      sprite.setScale(o.scaleX, o.scaleY);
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
    const v: SummonView = { snap: s, style, m: smoothInit(s.x, s.y), sprite, shadow, glow, bar, age: 0, seen: this.sFrame, lastAnim: s.anim, pulse: 0, phase: rnd(0, 6), baseScale: sprite.scaleX, mirror };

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
        } else { const e = Phaser.Math.Easing.Back.Out(t, 3); sx = sy = e; }
      }
      // react to animation changes
      if (s.anim !== v.lastAnim) {
        if (s.anim === 'attack') { v.pulse = 1; ctx.styled(v.style, x + s.facing * 12, fy - 20, 4, { speed: 100, dir: s.facing > 0 ? 0 : Math.PI, spread: 0.8, owner: s.ownerId }); }
        if (s.anim === 'hit') { v.pulse = -1; }
        v.lastAnim = s.anim;
      }
      if (v.pulse > 0) { sx *= 1 + 0.18 * v.pulse; sy *= 1 - 0.12 * v.pulse; v.pulse = Math.max(0, v.pulse - dtMs / 160); }
      const hitFlash = v.pulse < 0;
      if (v.pulse < 0) v.pulse = Math.min(0, v.pulse + dtMs / 140);

      const idle = Math.sin(v.age / 420 + v.phase);
      const spr = v.sprite;
      const flying = s.visual === 'orb' || s.visual === 'cloud' || s.visual === 'star' || s.visual === 'wing' || s.visual === 'note' || s.visual === 'book' || s.visual === 'feather';
      const hover = flying ? 10 + idle * 3 : 0;
      if (v.mirror) {
        const o = ctx.resolve(s.ownerId)?.sprite;
        if (o && spr instanceof Phaser.GameObjects.Sprite) {
          spr.setTexture(o.texture.key, o.frame.name);
          v.baseScale = Math.abs(o.scaleX);
        }
        spr.setTint(mix(v.style.primary, 0xffffff, 0.72)).setAlpha(0.92);
      }
      spr.setPosition(x, fy - hover);
      spr.setScale(v.baseScale * sx * (s.facing < 0 && !v.mirror ? 1 : 1), v.baseScale * sy * (grown ? 1 + idle * 0.015 : 1));
      if (!v.mirror) spr.setFlipX(s.facing < 0);
      if (grown && s.visual !== 'wall' && s.visual !== 'rock') spr.setRotation(Math.sin(v.age / 700 + v.phase) * 0.035);
      if (!v.mirror) { if (hitFlash) spr.setTintFill(0xffffff); else spr.clearTint(); }
      v.shadow.setPosition(x, fy).setScale(Math.max(0.3, spr.displayWidth / 64) * 0.9, 0.16).setAlpha(0.32 * Math.min(1, v.age / 200) * (flying ? 0.6 : 1));
      v.glow.setPosition(x, fy - spr.displayHeight * 0.45 - hover).setScale(spr.displayWidth / 64 * 1.3, spr.displayHeight / 64 * 1.1).setAlpha(0.1 + 0.04 * idle);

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
    const fy = ctx.feetY(s.y);
    const decal = ctx.scene.make.image({ x: s.x, y: fy, key: 'fx-soft', frame: 'decal' }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(style.primary);
    const edge = ctx.scene.make.image({ x: s.x, y: fy, key: 'fx-soft', frame: 'shock' }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(style.glow);
    ctx.p.layers.ground.add(decal); ctx.p.layers.ground.add(edge);
    const v: ZoneView = { snap: s, style, decal, edge, extra: [], props: [], age: 0, seen: this.zFrame, emitAcc: 0, fading: 0 };
    const r = s.radius;
    const addProp = (vis: VisualBase, x: number, y: number, rot = 0, layer: 'ground' | 'entities' = 'entities', scale = 1) => {
      const vk = visualTexture(ctx.scene, vis, s.color, style.secondary);
      const img = ctx.scene.make.sprite({ x, y, key: vk, frame: visualFrame(ctx.scene, vk) }, false).setOrigin(0.5, 1).setRotation(rot).setScale(0);
      playVisualLoop(ctx.scene, img, vk);
      ctx.p.layers[layer].add(img);
      ctx.scene.tweens.add({ targets: img, scale, duration: 260, delay: rnd(0, 200), ease: 'Back.easeOut' });
      v.props.push({ img, phase: rnd(0, 6), baseY: y });
    };
    switch (s.visual) {
      case 'beam': case 'star': {
        // judgment pillar: a column of light from the sky
        const outer = ctx.scene.make.image({ x: s.x, y: fy + 6, key: 'fx-soft', frame: 'shaft' }, false).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setTint(style.glow);
        const inner = ctx.scene.make.image({ x: s.x, y: fy + 6, key: 'fx-soft', frame: 'beam' }, false).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffffff);
        ctx.p.layers.front.add(outer); ctx.p.layers.front.add(inner);
        v.extra.push(outer, inner);
        break;
      }
      case 'flame': case 'fireball': {
        const light = ctx.scene.make.image({ x: s.x, y: fy - 10, key: 'fx-soft', frame: 'halo' }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(style.primary);
        ctx.p.layers.behind.add(light);
        v.extra.push(light);
        break;
      }
      case 'peel': case 'banana':
        for (let i = 0; i < Math.max(3, Math.round(r / 14)); i++) addProp('peel', s.x + rnd(-r * 0.85, r * 0.85), fy + 1, rnd(-0.3, 0.3), 'entities', rnd(0.8, 1.05));
        break;
      case 'vine': case 'plant': case 'leaf':
        for (let i = 0; i < Math.max(3, Math.round(r / 12)); i++) addProp(s.visual === 'plant' ? 'plant' : 'vine', s.x + rnd(-r * 0.85, r * 0.85), fy + 2, 0, 'entities', rnd(0.55, 0.85));
        break;
      case 'spike': case 'shard': case 'rock':
        for (let i = 0; i < Math.max(4, Math.round(r / 10)); i++) addProp(s.visual, s.x + rnd(-r * 0.85, r * 0.85), fy + 2, rnd(-0.15, 0.15), 'entities', rnd(0.6, 1));
        break;
    }
    // opening burst
    ctx.groundRing(s.x, fy, style.glow, r * 1.15, 380);
    return v;
  }

  private updateZones(dtMs: number): void {
    const { ctx } = this;
    for (const [id, v] of this.zones) {
      v.age += dtMs;
      const s = v.snap, r = s.radius, fy = ctx.feetY(s.y), t = v.age / 1000;
      let life = Math.min(1, v.age / 260);
      if (s.endsAt > 0) { const left = s.endsAt - ctx.serverNow(); if (left < 420) life = Math.min(life, Math.max(0, left / 420)); }
      if (v.fading > 0) { v.fading = Math.min(2, v.fading + dtMs / 360); life *= Math.max(0, 2 - v.fading); }
      const pulse = 0.85 + Math.sin(t * 5.2) * 0.15;
      v.decal.setPosition(s.x, fy).setScale((r / 64) * (0.92 + 0.08 * life), (r / 64) * 0.62 * (0.92 + 0.08 * life)).setAlpha(0.55 * life * pulse);
      const ringT = (t * 0.9) % 1;
      v.edge.setPosition(s.x, fy).setScale((r / 64) * (0.3 + 0.75 * ringT), (r / 64) * 0.36 * (0.3 + 0.75 * ringT)).setAlpha(life * (1 - ringT) * 0.8);
      for (const p of v.props) {
        p.img.setAlpha(life);
        if (s.visual === 'vine' || s.visual === 'plant' || s.visual === 'leaf') p.img.setRotation(Math.sin(t * 2.4 + p.phase) * 0.12);
        if (s.visual === 'peel' || s.visual === 'banana') p.img.y = p.baseY - Math.max(0, Math.sin(t * 3 + p.phase)) * 1;
      }
      if (v.extra.length === 1) {
        const flick = 0.85 + Math.sin(t * 23) * 0.06 + Math.sin(t * 9.7) * 0.06 + Math.random() * 0.05;
        v.extra[0].setPosition(s.x, fy - 14).setScale((r / 64) * 1.5 * flick, (r / 64) * 0.9 * flick).setAlpha(0.55 * life);
      }
      if (v.extra.length === 2) {
        const [outer, inner] = v.extra;
        const flick = 0.9 + Math.sin(t * 31) * 0.05 + Math.sin(t * 13) * 0.05;
        outer.setPosition(s.x, fy + 6).setScale((r / 48) * 1.6 * flick, 3.2).setAlpha(0.85 * life);
        inner.setPosition(s.x, fy + 6).setScale((r / 16) * 0.55 * flick, 9).setAlpha(life);
      }

      // ambient emission
      v.emitAcc += dtMs * (0.5 + r / 80) * life * (s.visual === 'flame' || s.visual === 'fireball' ? 1.6 : 1);
      const every = 45;
      while (v.emitAcc >= every) {
        v.emitAcc -= every;
        const px = s.x + rnd(-r, r) * 0.9, py = fy - rnd(0, 6);
        switch (s.visual) {
          case 'flame': case 'fireball': {
            const key = visualTexture(ctx.scene, 'flame', v.style.primary, v.style.secondary);
            const fx0 = s.x + rnd(-r, r) * 0.85;
            ctx.p.emit({ frame: visualFrame(ctx.scene, key), atlas: key, x: fx0, y: fy + 2, originY: 1, life: rnd(420, 680), scale: [rnd(0.95, 1.4), 0.25], scaleY: rnd(1.1, 1.7), alpha: [1, 0.15], fadeIn: 0.12, tint: [0xffffff, lighten(v.style.primary, 0.15)], layer: 'entities', wobble: [1.5, 3], owner: s.ownerId });
            ctx.p.emit({ frame: 'glow', x: fx0 + rnd(-4, 4), y: fy - rnd(2, 8), vy: rnd(-70, -40), life: rnd(380, 600), scale: [rnd(0.24, 0.34), 0.06], scaleY: 2.3, alpha: [0.7, 0], fadeIn: 0.1, tint: [0xffd890, v.style.primary], blend: 'add', layer: 'front', wobble: [2, 2.5], owner: s.ownerId });
            if (Math.random() < 0.6) ctx.p.emit({ frame: 'ember', atlas: 'px', x: fx0, y: fy - rnd(4, 18), vy: rnd(-110, -50), vx: rnd(-14, 14), wobble: [3, 2], life: rnd(600, 1100), tint: [0xffe08a, v.style.primary], blend: 'add', flicker: 0.4, owner: s.ownerId });
            if (Math.random() < 0.12) ctx.p.emit({ frame: pick(['smoke0', 'smoke1', 'smoke2']), x: fx0, y: fy - rnd(20, 34), vy: rnd(-30, -16), life: rnd(900, 1400), scale: [0.2, 0.5], alpha: [0.35, 0], fadeIn: 0.3, tint: 0x3a2a2a, rot: rnd(0, 6), vrot: rnd(-0.6, 0.6), layer: 'entities', owner: s.ownerId });
            break;
          }
          case 'cloud':
            ctx.p.emit({ frame: pick(['smoke0', 'smoke1', 'smoke2']), x: px, y: fy - rnd(4, 20), vx: rnd(-12, 12), vy: rnd(-12, -4), life: rnd(900, 1500), scale: [0.3, 0.7], alpha: [0.45, 0], fadeIn: 0.25, rot: rnd(0, 6), vrot: rnd(-0.5, 0.5), tint: lighten(v.style.primary, 0.5), owner: s.ownerId });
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
            ctx.p.emit({ ...particleLook(v.style, 0.9), x: px, y: py, vx: rnd(-10, 10), vy: rnd(-50, -15), atlas: particleLook(v.style).atlas ?? 'px', frame: particleLook(v.style).frame ?? 'p2', life: rnd(600, 1000), owner: s.ownerId, layer: 'front' });
            if (Math.random() < 0.3) ctx.p.emit({ frame: 'core', x: px, y: py, vy: rnd(-30, -10), life: rnd(500, 900), scale: [0.25, 0.04], tint: v.style.glow, blend: 'add', owner: s.ownerId });
        }
      }
      if (v.fading >= 2) {
        v.decal.destroy(); v.edge.destroy(); for (const e of v.extra) e.destroy(); for (const p of v.props) p.img.destroy();
        this.zones.delete(id);
      }
    }
  }

  update(dtMs: number): void {
    this.updateProjectiles(dtMs);
    this.updateSummons(dtMs);
    this.updateZones(dtMs);
  }

  clear(): void {
    for (const v of this.proj.values()) { v.sprite.destroy(); v.glow.destroy(); for (const e of v.extras) e.destroy(); for (const e of v.aura) e.destroy(); }
    for (const v of this.summons.values()) { v.sprite.destroy(); v.shadow.destroy(); v.glow.destroy(); v.bar.destroy(); }
    for (const v of this.zones.values()) { v.decal.destroy(); v.edge.destroy(); for (const e of v.extra) e.destroy(); for (const p of v.props) p.img.destroy(); }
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
