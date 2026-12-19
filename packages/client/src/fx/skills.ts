// playSkill(): turns a skillFx message into layered VFX, one renderer per EffectComponent type.
// Server-owned entities (projectiles, summons, zones) are drawn by entities.ts from snapshots;
// here we draw the *moment of casting* for them, and everything that has no snapshot of its own
// (melee smears, dashes, buffs, heals, transforms, terrain).
import Phaser from 'phaser';
import type {
  BuffComp, DashComp, EffectComponent, HealComp, MeleeComp, ProjectileComp, S2C, SummonComp, TerrainComp, TransformComp, ZoneComp,
} from '@fate/shared';
import { FxCtx, makeStyle, pick, rnd, type EntityRef, type Style } from './kit';
import { darken, hueShift, lighten, mix } from './color';
import { resolveSkillStyle, type SkillStyle } from './style';
import { castFlourish, impactFx, trailBurst, bolt, type SkinnedStyle } from './signature';
import { visualFrame, visualTexture } from './visuals';
import type { NumberSpec } from './numbers';

type SkillMsg = Extract<S2C, { t: 'skillFx' }>;

interface Cast {
  msg: SkillMsg; style: Style; skin: SkillStyle; owner: string;
  x: number; y: number;          // feet
  bx: number; by: number;        // body center
  facing: 1 | -1;
  dirX: number; dirY: number;    // aim direction (unit)
  ultimate: boolean;
  caster: () => EntityRef | undefined;
}

const STAT_COLOR: Record<BuffComp['stat'], number> = {
  atk: 0xff5a3a, def: 0x4a9aff, speed: 0x6affd0, crit: 0xffd84a, regen: 0x6aff7a, lifesteal: 0xe03a6a, mpregen: 0x5a8aff, jump: 0xc0ff6a,
};

interface TerrainPiece { img: Phaser.GameObjects.Image; baseX: number; sway: number; phase: number }
interface TerrainObj { pieces: TerrainPiece[]; endsAt: number; style: Style; x: number; y: number; width: number; shape: TerrainComp['shape']; dying: boolean }

export class SkillFx {
  private terrain: TerrainObj[] = [];
  private clock = 0;

  constructor(private ctx: FxCtx, private banner: (s: NumberSpec) => void) {}

  play(msg: SkillMsg): void {
    const ctx = this.ctx;
    const ref = ctx.resolve(msg.casterId);
    const x = ref?.x ?? msg.x, y = ref?.y ?? msg.y;
    const facing = (ref?.facing ?? msg.facing) >= 0 ? 1 : -1;
    const by = ctx.bodyY(y);
    let dx = msg.aimX - x, dy = msg.aimY - by;
    const len = Math.hypot(dx, dy);
    if (len < 6 || !Number.isFinite(len)) { dx = facing; dy = 0; } else { dx /= len; dy /= len; }
    const skin = resolveSkillStyle(msg.skill);
    const base = makeStyle(msg.skill.visual, msg.skill.element);
    // `vary` nudges the hue so two skills on the same base never look identical
    const style: SkinnedStyle = {
      ...base, primary: hueShift(base.primary, skin.hue), secondary: hueShift(base.secondary, skin.hue * 1.3), glow: hueShift(base.glow, skin.hue * 0.7),
      skin, castAt: performance.now(),
    };
    ctx.ownerStyles.set(msg.casterId, style);
    const cast: Cast = {
      msg, style, skin, owner: msg.casterId, x, y, bx: x, by, facing, dirX: dx, dirY: dy,
      ultimate: msg.skill.kind === 'ultimate', caster: () => ctx.resolve(msg.casterId),
    };
    if (cast.ultimate) this.cinematic(cast);
    this.castFlash(cast);
    msg.skill.components.forEach((c, i) => {
      const run = () => this.component(cast, c);
      if (i === 0) run(); else ctx.scene.time.delayedCall(i * 45, run);
    });
  }

  private component(k: Cast, c: EffectComponent): void {
    switch (c.type) {
      case 'projectile': return this.projectile(k, c);
      case 'melee': return this.melee(k, c);
      case 'zone': return this.zone(k, c);
      case 'summon': return this.summon(k, c);
      case 'dash': return this.dash(k, c);
      case 'buff': return this.buff(k, c);
      case 'heal': return this.heal(k, c);
      case 'transform': return this.transform(k, c);
      case 'terrain': return this.spawnTerrain(k, c);
    }
  }

  // ------------------------------------------------------------------ cast & ultimate
  private castFlash(k: Cast): void {
    const { ctx, } = this, s = k.style;
    const hx = k.bx + k.facing * 7, hy = k.by - 2;
    ctx.glow(hx, hy, s.glow, 26, 200, { owner: k.owner });
    ctx.styled(s, hx, hy, 4, { speed: 70, owner: k.owner, life: 420 });
    castFlourish(ctx, k.skin.cast, {
      x: k.x, y: k.y, bx: k.bx, by: k.by, facing: k.facing, dirX: k.dirX, dirY: k.dirY, owner: k.owner, element: k.msg.skill.element, ultimate: k.ultimate,
    }, s, k.skin);
  }

  private cinematic(k: Cast): void {
    const { ctx } = this, s = k.style;
    // world dims, caster blazes: the classic "ultimate" beat
    ctx.screenDim(0x0c0818, 0.55, 1300);
    ctx.p.emit({ frame: 'halo', x: k.bx, y: k.by, life: 1100, scale: [0.6, 2.6], scaleEase: 'out', alpha: [0.9, 0], tint: s.glow, blend: 'add', layer: 'screen', fadeIn: 0.05 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rnd(-0.1, 0.1);
      ctx.p.emit({ frame: 'shaft', x: k.bx, y: k.by, originY: 1, rot: a, vrot: 0.35, life: 900, scale: [0.35, 0.6], scaleY: 1.4, alpha: [0.6, 0], fadeIn: 0.15, tint: i % 2 ? s.glow : 0xffffff, blend: 'add', layer: 'screen' });
    }
    ctx.ring(k.bx, k.by, s.glow, 140, 700, { layer: 'screen' });
    ctx.ring(k.bx, k.by, 0xffffff, 90, 450, { layer: 'screen', delay: 90 });
    ctx.screenFlash(s.glow, 0.18, 300);
    const view = ctx.viewRect();
    this.banner({ x: view.centerX, y: view.y + view.height * 0.24, targetId: `ult:${k.owner}`, text: k.msg.skill.name, kind: 'banner', color: lighten(s.glow, 0.1) });
    ctx.shake(6, 520);
  }

  // ------------------------------------------------------------------ projectile (muzzle only)
  private projectile(k: Cast, c: ProjectileComp): void {
    const { ctx } = this, s = k.style;
    const mx = k.bx + k.dirX * 12, my = k.by + k.dirY * 12;
    const ang = Math.atan2(k.dirY, k.dirX);
    ctx.flashAt(mx, my, s.primary, 14 * Math.min(2, c.size), { owner: k.owner });
    ctx.sparks(mx, my, s.glow, 4 + c.count, 200, { dir: ang, spread: 0.7 + (c.spreadDeg * Math.PI) / 180, owner: k.owner });
    ctx.styled(s, mx, my, 4, { dir: ang, spread: 0.8, speed: 120, owner: k.owner });
    if (c.visual === 'ball' || c.curve !== 0) {
      // a kick: dust off the boot and a whipping arc at the feet
      ctx.smoke(k.x + k.facing * 8, k.y - 3, 0xd8c8b0, 3, 10, { alpha: [0.55, 0], owner: k.owner, layer: 'front' });
      ctx.p.emit({ frame: 'arc', x: k.x + k.facing * 6, y: k.y - 10, rot: k.facing > 0 ? 0.6 : Math.PI - 0.6, vrot: -8 * k.facing, life: 200, scale: [0.18, 0.26], alpha: [0.9, 0], tint: 0xffffff, blend: 'add', owner: k.owner });
    }
    this.projectileMotionCast(k, c, ang, mx, my);
    if (c.count >= 3) {
      for (let i = 0; i < c.count; i++) {
        const a = ang + (((i / Math.max(1, c.count - 1)) - 0.5) * c.spreadDeg * Math.PI) / 180;
        ctx.p.emit({ frame: 'streak', x: mx + Math.cos(a) * 10, y: my + Math.sin(a) * 10, rot: a, life: 140, scale: [0.3, 0.5], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner: k.owner });
      }
    }
  }

  /** Muzzle dressing that announces how the shot will travel. */
  private projectileMotionCast(k: Cast, c: ProjectileComp, ang: number, mx: number, my: number): void {
    const { ctx } = this, s = k.style, sk = k.skin, owner = k.owner, f = k.facing;
    switch (sk.motion) {
      case 'rain': {
        // a volley falls from the sky onto the aim point (the real shots follow the same way down)
        const tx = k.msg.aimX, ty = k.msg.aimY, n = Math.min(8, 3 + c.count * 2);
        for (let i = 0; i < n; i++) {
          const ex = tx + rnd(-34, 34), ey = ty + rnd(-6, 10), sx = ex - 50 * f, sy = ey - 190, life = 260, d = 80 + i * 55;
          ctx.p.emit({ frame: 'streak', x: sx, y: sy, vx: (ex - sx) / (life / 1000), vy: (ey - sy) / (life / 1000), rot: Math.atan2(ey - sy, ex - sx), life, delay: d, scale: [0.7, 0.9], scaleY: 1.6, alpha: [0.2, 1], fadeOut: 0.1, tint: [s.glow, 0xffffff], blend: 'add', owner });
          ctx.scene.time.delayedCall(d + life, () => { ctx.flashAt(ex, ey, s.glow, 12, { owner }); ctx.sparks(ex, ey, s.glow, 3, 140, { dir: -Math.PI / 2, spread: 2, owner }); });
        }
        ctx.p.emit({ frame: 'circle', atlas: 'fx-sigil', x: tx, y: ty - 150, rot: 0, vrot: 1.2, life: 700, scale: [0.1, 0.32], scaleEase: 'out', scaleY: 0.32, alpha: [0.8, 0], tint: s.glow, blend: 'add', owner });
        break;
      }
      case 'erupt':
        ctx.p.emit({ frame: 'crack', atlas: 'fx-sigil', x: k.x + f * 14, y: k.y, layer: 'ground', rot: rnd(0, 6), life: 600, scale: 0.28, scaleY: 0.3, alpha: [1, 0], tint: s.glow, blend: 'add', owner });
        for (let i = 0; i < 6; i++) ctx.p.emit({ frame: pick(['chip', 'p2']), atlas: 'px', x: k.x + f * rnd(6, 24), y: k.y - 2, vx: f * rnd(20, 90), vy: rnd(-200, -80), ay: 700, life: rnd(350, 550), tint: pick([0x8a7a5a, s.primary]), owner });
        break;
      case 'orbit':
        ctx.p.emit({ frame: 'shock', x: k.bx, y: k.by, life: 420, scale: [0.25, 0.42], scaleY: 0.4, alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
        break;
      case 'blink':
        ctx.p.emit({ frame: 'ring', x: mx, y: my, life: 220, scale: [0.1, 0.5], alpha: [1, 0], tint: s.glow, blend: 'add', owner });
        ctx.p.emit({ frame: 'flare', x: mx, y: my, life: 160, rot: 0.6, scale: [0.9, 0.2], alpha: [1, 0], tint: lighten(s.glow, 0.4), blend: 'add', owner });
        break;
      case 'beam':
        ctx.p.emit({ frame: 'rays', atlas: 'fx-sigil', x: mx, y: my, vrot: 2, life: 420, scale: [0.2, 0.36], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
        break;
      case 'chain':
        for (let i = 0; i < 3; i++) { const a = ang + rnd(-1.2, 1.2); bolt(ctx, mx, my, mx + Math.cos(a) * rnd(12, 22), my + Math.sin(a) * rnd(12, 22), s.glow, 120, 0.7, { owner, delay: i * 40 }); }
        break;
      case 'spiral': case 'wave':
        ctx.p.emit({ frame: 'swirl', atlas: 'fx-sigil', x: mx, y: my, vrot: 10 * sk.hand, life: 300, scale: [0.08, 0.22], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
        break;
      case 'spin': case 'boomerang':
        for (let i = 0; i < 2; i++) ctx.p.emit({ frame: 'arc', x: mx, y: my, rot: ang + i * Math.PI, vrot: 22 * f, life: 180, scale: [0.12, 0.22], alpha: [0.9, 0], tint: i ? 0xffffff : s.glow, blend: 'add', owner });
        break;
      case 'stream':
        for (let i = 0; i < 7; i++) { const a = ang + rnd(-0.35, 0.35); ctx.p.emit({ frame: 'streak', x: mx, y: my, vx: Math.cos(a) * rnd(160, 280), vy: Math.sin(a) * rnd(160, 280), drag: 5, rot: a, life: 220, scale: [0.4, 0.1], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner }); }
        break;
      case 'zigzag':
        bolt(ctx, mx, my, mx + Math.cos(ang) * 30, my + Math.sin(ang) * 30, s.glow, 110, 0.9, { owner });
        break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ melee
  private melee(k: Cast, c: MeleeComp): void {
    const { ctx } = this;
    const hits = Math.max(1, Math.min(8, c.hits));
    const gap = Math.min(95, 300 / hits);
    if (c.lunge > 0) this.speedLines(k, Math.min(6, 2 + c.lunge / 20));
    if (c.visual === 'beam') { this.beamRay(k, c); this.meleeImpact(k, k.x + k.facing * Math.min(520, c.range), k.by, 0.6, 120); return; }
    this.meleeMotion(k, c);
    const reach = Math.max(28, Math.min(160, c.range));
    for (let h = 0; h < hits; h++) {
      ctx.scene.time.delayedCall(h * gap, () => {
        const ref = k.caster();
        const x = ref?.x ?? k.x, by = ref ? ctx.bodyY(ref.y) : k.by;
        if (c.visual === 'fist') this.punch(k, x, by, c, h);
        else if (c.visual === 'wave' || k.skin.motion === 'wave') this.waveSlash(k, x, by, c, h);
        else if (k.skin.motion === 'spin') this.spinSlash(k, x, by, c, h);
        else this.slashArc(k, x, by, c, h);
        trailBurst(ctx, k.skin.trail, x + k.facing * reach * 0.7, by + rnd(-6, 6), k.style, 4, k.owner, k.facing > 0 ? 0 : Math.PI);
      });
    }
    this.meleeImpact(k, k.x + k.facing * reach * 0.8, k.by, hits > 1 ? 0.45 : 0.7, 70);
  }

  private meleeImpact(k: Cast, x: number, y: number, power: number, delay: number): void {
    this.ctx.scene.time.delayedCall(delay, () => impactFx(this.ctx, k.skin.impact, x, y, k.style, k.skin, { owner: k.owner, power, ground: k.y }));
  }

  /** How the strike is delivered (presentation only: the server already resolved the hits). */
  private meleeMotion(k: Cast, c: MeleeComp): void {
    const { ctx } = this, s = k.style, f = k.facing, owner = k.owner;
    const reach = Math.max(28, Math.min(160, c.range)), tx = k.x + f * reach * 0.8;
    switch (k.skin.motion) {
      case 'blink': {
        // vanish, reappear at the target in a flash
        const spr = k.caster()?.sprite;
        if (spr) ctx.p.emit({ frame: spr.frame.name, atlas: spr.texture.key, x: spr.x, y: spr.y, originY: spr.originY, flipX: spr.flipX, life: 300, scale: spr.scaleX, alpha: [0.7, 0], tint: s.glow, blend: 'add', layer: 'behind', owner });
        for (const [x, d] of [[k.x, 0], [tx, 60]] as const) {
          ctx.p.emit({ frame: 'ring', x, y: k.by, delay: d, life: 200, scale: [0.6, 0.1], scaleY: 1.8, alpha: [1, 0], tint: s.glow, blend: 'add', owner });
          ctx.p.emit({ frame: 'streak', x, y: k.by, rot: Math.PI / 2, delay: d, life: 180, scale: [0.9, 0.3], scaleY: 2, alpha: [0.9, 0], tint: 0xffffff, blend: 'add', owner });
        }
        break;
      }
      case 'erupt':
        for (let i = 0; i < 3; i++) {
          const x = k.x + f * reach * (0.35 + i * 0.3);
          ctx.scene.time.delayedCall(i * 70, () => impactFx(ctx, 'pillar', x, k.y - 8, s, k.skin, { owner, power: 0.35 + i * 0.1, ground: k.y }));
        }
        break;
      case 'rain':
        for (let i = 0; i < 4; i++) {
          const x = tx + rnd(-16, 16), life = 160;
          ctx.p.emit({ frame: 'streak', x, y: k.by - 120, vy: 120 / (life / 1000), rot: Math.PI / 2, life, delay: i * 50, scale: [0.6, 0.9], scaleY: 1.4, alpha: [0.4, 1], fadeOut: 0.1, tint: [s.glow, 0xffffff], blend: 'add', owner });
        }
        break;
      case 'chain': {
        let px = k.bx + f * 8, py = k.by;
        for (let i = 1; i <= 3; i++) { const qx = k.x + f * reach * (i / 3), qy = k.by + rnd(-10, 10); bolt(ctx, px, py, qx, qy, s.glow, 150, 1, { owner, delay: i * 30 }); px = qx; py = qy; }
        break;
      }
      case 'orbit':
        for (let i = 0; i < 3; i++) ctx.p.emit({ frame: 'core', x: k.bx + Math.cos(i * 2.1) * 20, y: k.by + Math.sin(i * 2.1) * 10, vx: f * 260, drag: 3, life: 260, delay: i * 40, scale: [0.4, 0.1], tint: s.glow, blend: 'add', owner });
        break;
      default: break;
    }
  }

  /** A full 360° cut around the caster (spin motion). */
  private spinSlash(k: Cast, x: number, by: number, c: MeleeComp, h: number): void {
    const { ctx } = this, s = k.style, f = k.facing;
    const reach = Math.max(28, Math.min(140, c.range)), sc = (reach * 0.8) / 62;
    for (let i = 0; i < 2; i++) {
      const base = (h * 1.3 + i * Math.PI) + k.skin.rot;
      ctx.p.emit({ frame: 'arc', x, y: by, rot: base, vrot: 22 * f, life: 220, scale: [sc * 0.8, sc], scaleY: 0.55, alpha: [0.95, 0], tint: [lighten(s.primary, 0.3), s.primary], blend: 'add', owner: k.owner });
      ctx.p.emit({ frame: 'arc', x, y: by, rot: base + 0.2, vrot: 22 * f, life: 140, scale: [sc * 0.85, sc * 0.95], scaleY: 0.5, alpha: [1, 0], tint: 0xffffff, blend: 'add', owner: k.owner });
    }
    ctx.p.emit({ frame: 'swirl', atlas: 'fx-sigil', x, y: by, vrot: -14 * f, life: 260, scale: [sc * 0.4, sc * 0.55], scaleY: 0.55, alpha: [0.6, 0], tint: s.glow, blend: 'add', owner: k.owner });
    ctx.sparks(x + rnd(-reach, reach) * 0.6, by + rnd(-8, 8), s.glow, 4, 200, { owner: k.owner });
  }

  private slashArc(k: Cast, x: number, by: number, c: MeleeComp, h: number): void {
    const { ctx } = this, s = k.style, f = k.facing;
    const reach = Math.max(28, Math.min(160, c.range));
    const sc = (reach * 0.82) / 62;
    const squash = Math.max(0.4, Math.min(0.95, c.width / (reach * 1.5))) * (h % 2 ? -1 : 1);
    const cx = x - f * reach * 0.08, cy = by + (h % 2 ? 4 : -4);
    const base = f > 0 ? 0 : Math.PI;
    const tilt = ((h % 3 === 2 ? 0.5 : 0.18) * (h % 2 ? -1 : 1) + k.skin.rot * 0.6) * f;
    const sweep = 9 * f * (h % 2 ? -1 : 1);
    // coloured smear, white-hot edge, faint after-smear: three layers read as one sharp slash
    ctx.p.emit({ frame: 'arc', x: cx, y: cy, rot: base + tilt - sweep * 0.02, vrot: sweep, life: 200, scale: [sc * 0.8, sc * 0.95], scaleEase: 'out', scaleY: squash, alpha: [0.95, 0], fadeOut: 0.7, tint: [lighten(s.primary, 0.2), s.primary], blend: 'add', owner: k.owner });
    ctx.p.emit({ frame: 'arc', x: cx, y: cy, rot: base + tilt, vrot: sweep * 1.05, life: 120, scale: [sc * 0.86, sc * 0.94], scaleY: squash * 0.92, alpha: [1, 0], fadeOut: 0.6, tint: 0xffffff, blend: 'add', owner: k.owner });
    ctx.p.emit({ frame: 'arcWide', x: cx, y: cy, rot: base + tilt - 0.3 * Math.sign(sweep), vrot: sweep * 0.5, life: 260, delay: 25, scale: [sc * 0.85, sc * 1.0], scaleY: squash, alpha: [0.22, 0], tint: s.secondary, blend: 'add', owner: k.owner });
    // sparks fly off the tip of the blade
    const tipA = base + tilt + Math.sign(sweep) * 0.9;
    ctx.sparks(cx + Math.cos(tipA) * reach * 0.9, cy + Math.sin(tipA) * reach * 0.9 * Math.abs(squash), s.glow, 5, 210, { dir: tipA + Math.sign(sweep) * 1.4, spread: 1, owner: k.owner });
    ctx.styled(s, x + f * reach * 0.6, by, 3, { speed: 90, owner: k.owner });
    // physical weapon objects are swung along the arc (pan, anchor, book, card, fist...)
    if (!['slash', 'blade', 'wave', 'beam'].includes(c.visual)) {
      const key = visualTexture(ctx.scene, c.visual, s.primary, s.secondary);
      const start = performance.now(), dur = 170, r = reach * 0.7;
      const a0 = base + tilt - Math.sign(sweep) * 1.2, a1 = base + tilt + Math.sign(sweep) * 1.2;
      ctx.p.emit({ frame: visualFrame(ctx.scene, key), atlas: key, x: 0, y: 0, life: dur + 40, vrot: sweep * 2, rot: a0, flipX: f < 0, fadeOut: 0.25, owner: k.owner,
        follow: () => {
          const t = Math.min(1, (performance.now() - start) / dur), a = a0 + (a1 - a0) * (1 - (1 - t) * (1 - t));
          return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * Math.abs(squash) };
        } });
    }
  }

  private punch(k: Cast, x: number, by: number, c: MeleeComp, h: number): void {
    const { ctx } = this, s = k.style, f = k.facing;
    const reach = Math.max(24, Math.min(120, c.range));
    const px = x + f * reach * rnd(0.6, 0.9), py = by + rnd(-8, 8) + (h % 2 ? 5 : -5);
    const key = visualTexture(ctx.scene, 'fist', s.primary, s.secondary);
    ctx.p.emit({ frame: visualFrame(ctx.scene, key), atlas: key, x: x + f * 10, y: py, vx: f * reach * 9, drag: 14, life: 140, flipX: f < 0, scale: [1.2, 1], alpha: [1, 0.4], fadeOut: 0.3, owner: k.owner });
    for (let i = 0; i < 3; i++) ctx.p.emit({ frame: 'streak', x: px - f * (14 + i * 6), y: py + (i - 1) * 6, rot: f > 0 ? 0 : Math.PI, life: 130, scale: [0.4, 0.15], alpha: [0.85, 0], tint: s.glow, blend: 'add', owner: k.owner });
    ctx.scene.time.delayedCall(50, () => {
      ctx.ring(px, py, s.glow, 24, 200, { owner: k.owner });
      ctx.flashAt(px, py, s.primary, 18, { owner: k.owner });
      ctx.sparks(px, py, s.primary, 6, 220, { dir: f > 0 ? 0 : Math.PI, spread: 2.2, owner: k.owner });
    });
  }

  private waveSlash(k: Cast, x: number, by: number, c: MeleeComp, h: number): void {
    const { ctx } = this, s = k.style, f = k.facing;
    const reach = Math.max(30, Math.min(160, c.range));
    const sc = reach / 110;
    ctx.p.emit({ frame: 'arcWide', x: x + f * 6, y: by + (h % 2 ? 3 : -3), vx: f * reach * 2.6, drag: 3, life: 380, rot: f > 0 ? 0 : Math.PI, scale: [sc * 0.6, sc * 1.1], scaleY: 1.15, alpha: [0.9, 0], tint: [lighten(s.primary, 0.3), s.primary], blend: 'add', owner: k.owner });
    for (let i = 0; i < 8; i++) ctx.p.emit({ frame: 'drop', atlas: 'px', x: x + f * rnd(10, reach), y: by + rnd(-14, 14), vx: f * rnd(60, 160), vy: rnd(-120, -20), ay: 380, life: rnd(350, 600), tint: [lighten(s.primary, 0.5), s.primary], align: true, owner: k.owner });
  }

  private beamRay(k: Cast, c: MeleeComp): void {
    const { ctx } = this, s = k.style;
    const len = Math.max(60, Math.min(520, c.range));
    const ang = Math.atan2(k.dirY, k.dirX);
    const ox = k.bx + k.dirX * 10, oy = k.by - 2 + k.dirY * 10;
    const mx = ox + Math.cos(ang) * len / 2, my = oy + Math.sin(ang) * len / 2;
    const width = Math.max(10, Math.min(48, c.width * 0.5));
    const life = 220 + Math.min(8, c.hits) * 70;
    const follow = () => {
      const r = k.caster();
      if (!r) return undefined;
      return { x: r.x - k.x, y: ctx.bodyY(r.y) - k.by };
    };
    // the 'beam' frame is a vertical profile; rotate it so its length runs along the aim
    const rot = ang + Math.PI / 2;
    // three layers: wide coloured bloom, saturated body, white-hot core (flickering)
    const beamLayer = (wPx: number, l: number, alpha: [number, number], tint: number | [number, number], flicker = 0) =>
      ctx.p.emit({ frame: 'beam', x: mx, y: my, rot, life: l, scale: wPx / 16, scaleY: (len / 64) / (wPx / 16), alpha, fadeIn: 0.06, fadeOut: 0.45, tint, blend: 'add', owner: k.owner, flicker, follow });
    beamLayer(width * 3.2, life * 1.05, [0.45, 0], s.glow);
    beamLayer(width * 1.5, life, [0.9, 0.1], [s.primary, s.secondary]);
    beamLayer(width * 0.55, life * 0.92, [1, 0.3], 0xffffff, 0.12);
    ctx.flashAt(ox, oy, s.glow, 30, { owner: k.owner });
    ctx.p.emit({ frame: 'flare', x: ox, y: oy, life: life, scale: [0.9, 0.5], alpha: [1, 0], tint: s.glow, blend: 'add', owner: k.owner, follow });
    // light motes stream along the beam
    for (let i = 0; i < 18; i++) {
      const t = Math.random();
      ctx.p.emit({ frame: pick(['p2', 'star4', 'ember']), atlas: 'px', x: ox + Math.cos(ang) * len * t, y: oy + Math.sin(ang) * len * t + rnd(-width / 3, width / 3),
        vx: Math.cos(ang) * rnd(80, 220), vy: Math.sin(ang) * 80 + rnd(-20, 20), drag: 2, life: rnd(250, 500), delay: rnd(0, life * 0.6), tint: [0xffffff, s.glow], blend: 'add', owner: k.owner });
    }
    // impact bloom at the end
    const ex = ox + Math.cos(ang) * len, ey = oy + Math.sin(ang) * len;
    ctx.p.emit({ frame: 'glow', x: ex, y: ey, life, scale: [width / 64 * 2, width / 64 * 3.2], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner: k.owner });
    ctx.sparks(ex, ey, s.glow, 8, 200, { owner: k.owner, delay: 40 });
    ctx.shake(2, 160);
  }

  private speedLines(k: Cast, n: number): void {
    const { ctx } = this, f = k.facing;
    for (let i = 0; i < n; i++) ctx.p.emit({ frame: 'streak', x: k.x - f * rnd(10, 30), y: k.by + rnd(-16, 14), vx: -f * rnd(60, 160), rot: f > 0 ? 0 : Math.PI, life: rnd(160, 240), scale: [rnd(0.3, 0.6), 0.1], alpha: [0.75, 0], tint: 0xffffff, blend: 'add', owner: k.owner });
  }

  // ------------------------------------------------------------------ zone / summon casts
  private zone(k: Cast, c: ZoneComp): void {
    const { ctx } = this, s = k.style;
    const zx = c.placement === 'target' ? k.msg.aimX : c.placement === 'front' ? k.x + k.facing * c.radius : k.x;
    const zy = c.placement === 'target' ? ctx.feetY(k.msg.aimY) : k.y;
    ctx.groundRing(zx, zy, s.glow, c.radius * 1.1, 420, { owner: k.owner });
    ctx.p.emit({ frame: 'decal', x: zx, y: zy, layer: 'ground', life: 380, scale: [c.radius / 64 * 0.3, c.radius / 64 * 1.05], scaleEase: 'out', alpha: [0.9, 0], tint: s.primary, blend: 'add', owner: k.owner });
    ctx.styled(s, zx, zy - 4, 8, { dir: -Math.PI / 2, spread: 1.6, speed: 110, owner: k.owner });
    this.zoneMotion(k, zx, zy, c.radius);
    ctx.scene.time.delayedCall(k.skin.motion === 'rain' ? 380 : 60, () => impactFx(ctx, k.skin.impact, zx, zy - 12, s, k.skin, { owner: k.owner, power: 0.9, ground: zy }));
    if (c.visual === 'beam' || c.visual === 'star') {
      // a lance of light announces a judgment from the sky
      ctx.p.emit({ frame: 'shaft', x: zx, y: zy + 4, originY: 1, life: 420, scale: [c.radius / 48 * 0.7, c.radius / 48 * 0.25], scaleY: 6 / (c.radius / 48 * 0.7), alpha: [1, 0], tint: 0xffffff, blend: 'add', owner: k.owner });
    }
  }

  private zoneMotion(k: Cast, zx: number, zy: number, radius: number): void {
    const { ctx } = this, s = k.style, owner = k.owner, r = Math.max(24, Math.min(200, radius));
    switch (k.skin.motion) {
      case 'rain': {
        // a shower crashes into the area
        const n = Math.round(6 + r / 12);
        for (let i = 0; i < n; i++) {
          const ex = zx + rnd(-r, r) * 0.9, sx = ex - 40, sy = zy - 200, life = 240, d = i * 40 + rnd(0, 30);
          ctx.p.emit({ frame: 'streak', x: sx, y: sy, vx: 40 / (life / 1000), vy: 200 / (life / 1000), rot: Math.atan2(200, 40), life, delay: d, scale: [0.7, 1], scaleY: 1.6, alpha: [0.3, 1], fadeOut: 0.08, tint: [s.glow, 0xffffff], blend: 'add', owner });
          ctx.scene.time.delayedCall(d + life, () => { ctx.flashAt(ex, zy - 3, s.glow, 14, { owner }); trailBurst(ctx, k.skin.trail, ex, zy - 4, s, 2, owner, -Math.PI / 2); });
        }
        break;
      }
      case 'erupt': case 'straight': {
        const n = Math.max(3, Math.round(r / 22));
        for (let i = 0; i < n; i++) {
          const ex = zx + (i / (n - 1) - 0.5) * r * 1.7;
          ctx.scene.time.delayedCall(i * 55, () => {
            ctx.p.emit({ frame: 'pillar', atlas: 'fx-sigil', x: ex, y: zy + 2, originY: 1, life: 360, scale: [0.4, 0.15], scaleY: 1.6, alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
            for (let j = 0; j < 3; j++) ctx.p.emit({ frame: pick(['chip', 'p2', 'dust']), atlas: 'px', x: ex + rnd(-5, 5), y: zy - 2, vx: rnd(-50, 50), vy: rnd(-200, -90), ay: 700, life: rnd(350, 550), tint: pick([0x8a7a5a, s.primary]), owner });
          });
        }
        break;
      }
      case 'orbit': case 'spiral':
        for (let i = 0; i < 8; i++) ctx.p.emit({ frame: 'core', x: 0, y: 0, life: 900, scale: [0.35, 0.1], tint: i % 2 ? s.glow : s.secondary, blend: 'add', owner, follow: (() => { const t0 = performance.now(), ph = (i / 8) * Math.PI * 2; return () => { const t = (performance.now() - t0) / 1000; return { x: zx + Math.cos(ph + t * 5) * r * 0.9, y: zy - 8 + Math.sin(ph + t * 5) * r * 0.25 }; }; })() });
        break;
      case 'chain':
        for (let i = 0; i < 4; i++) bolt(ctx, zx + rnd(-r, r), zy - rnd(0, 30), zx + rnd(-r, r), zy - rnd(0, 30), s.glow, 160, 0.9, { owner, delay: i * 60 });
        break;
      default: break;
    }
  }

  private summon(k: Cast, c: SummonComp): void {
    const { ctx } = this, s = k.style;
    const n = Math.max(1, Math.min(4, c.count));
    for (let i = 0; i < n; i++) {
      const sx = k.x + k.facing * (28 + i * 26) * (c.behavior === 'orbit' ? 0 : 1), sy = k.y;
      const d = i * 90;
      ctx.p.emit({ frame: 'rune', x: sx, y: sy, layer: 'ground', delay: d, life: 1100, scale: [0.2, 0.42], scaleEase: 'pop', scaleY: 0.3, alpha: [1, 0], fadeIn: 0.08, fadeOut: 0.5, tint: s.glow, blend: 'add', owner: k.owner });
      ctx.p.emit({ frame: 'shaft', x: sx, y: sy + 2, originY: 1, delay: d, life: 700, scale: [0.6, 0.2], scaleY: 0.7 / 0.6, alpha: [0.8, 0], fadeIn: 0.1, tint: s.glow, blend: 'add', owner: k.owner });
      ctx.styled(s, sx, sy - 6, 6, { dir: -Math.PI / 2, spread: 1.2, speed: 80, owner: k.owner, rise: 20 });
      ctx.p.emit({ frame: 'decal', x: sx, y: sy, layer: 'ground', delay: d, life: 900, scale: [0.25, 0.5], scaleEase: 'out', alpha: [0.7, 0], tint: s.glow, blend: 'add', owner: k.owner });
    }
  }

  // ------------------------------------------------------------------ dash
  private dash(k: Cast, c: DashComp): void {
    const { ctx } = this, s = k.style, f = k.facing;
    const dur = Math.max(120, Math.min(340, (c.distance / 1100) * 1000));
    const steps = Math.max(4, Math.round(dur / 26));
    ctx.smoke(k.x - f * 6, k.y - 4, 0xd8d0c8, 4, 12, { alpha: [0.6, 0], owner: k.owner });
    ctx.p.emit({ frame: 'arcWide', x: k.x, y: k.by, rot: f > 0 ? Math.PI : 0, life: 180, scale: [0.2, 0.42], scaleY: 1.2, alpha: [0.8, 0], tint: s.glow, blend: 'add', owner: k.owner });
    for (let i = 0; i <= steps; i++) {
      ctx.scene.time.delayedCall((i * dur) / steps, () => {
        const ref = k.caster();
        const t = i / steps;
        const x = ref?.x ?? k.x + f * c.distance * t, y = ref?.y ?? k.y;
        const by = ctx.bodyY(y);
        const spr = ref?.sprite;
        if (spr && spr.texture) {
          ctx.p.emit({ frame: spr.frame.name, atlas: spr.texture.key, x: spr.x, y: spr.y, originY: spr.originY, flipX: spr.flipX, life: 280, scale: spr.scaleX,
            alpha: [0.62, 0], fadeOut: 1, tint: [lighten(s.primary, 0.4), s.primary], blend: 'add', layer: 'behind', owner: k.owner });
        } else {
          ctx.p.emit({ frame: 'glow', x, y: by, life: 260, scale: 0.42, scaleY: 1.9, alpha: [0.7, 0], fadeOut: 1, tint: s.primary, blend: 'add', layer: 'behind', owner: k.owner });
          ctx.p.emit({ frame: 'core', x, y: by - 12, life: 220, scale: 0.4, alpha: [0.6, 0], tint: 0xffffff, blend: 'add', layer: 'behind', owner: k.owner });
        }
        ctx.p.emit({ frame: 'streak', x: x - f * 14, y: by + rnd(-14, 14), rot: f > 0 ? 0 : Math.PI, life: 200, scale: [0.8, 0.2], alpha: [0.8, 0], tint: s.glow, blend: 'add', owner: k.owner });
        ctx.styled(s, x, by + rnd(-10, 10), 2, { speed: 40, owner: k.owner, life: 380 });
        trailBurst(ctx, k.skin.trail, x - f * 8, by + rnd(-12, 10), s, 2, k.owner, f > 0 ? Math.PI : 0);
        if (k.skin.motion === 'blink' && (i === 0 || i === steps)) {
          ctx.p.emit({ frame: 'ring', x, y: by, life: 220, scale: [0.7, 0.1], scaleY: 1.8, alpha: [1, 0], tint: s.glow, blend: 'add', owner: k.owner });
          ctx.p.emit({ frame: 'streak', x, y: by, rot: Math.PI / 2, life: 200, scale: [1, 0.3], scaleY: 2, alpha: [0.9, 0], tint: 0xffffff, blend: 'add', owner: k.owner });
        }
        if (i === steps) ctx.smoke(x + f * 6, y - 4, 0xd8d0c8, 3, 10, { alpha: [0.5, 0], owner: k.owner });
      });
    }
  }

  // ------------------------------------------------------------------ buff / heal / transform
  private buff(k: Cast, c: BuffComp): void {
    const { ctx } = this, s = k.style;
    const col = mix(s.primary, STAT_COLOR[c.stat], 0.55);
    const follow = this.followFeet(k);
    ctx.groundRing(0, 0, col, 34, 520, { owner: k.owner, follow });
    ctx.groundRing(0, 0, lighten(col, 0.4), 22, 420, { owner: k.owner, follow, delay: 120 });
    ctx.p.emit({ frame: 'decal', x: 0, y: 0, layer: 'ground', life: 900, scale: [0.2, 0.42], scaleEase: 'out', alpha: [0.9, 0], tint: col, blend: 'add', owner: k.owner, follow });
    ctx.p.emit({ frame: 'glow', x: 0, y: -22, layer: 'behind', life: 800, scale: [0.6, 1.1], scaleY: 1.5, alpha: [0.7, 0], tint: col, blend: 'add', owner: k.owner, follow });
    // rising light ribbons around the body
    for (let i = 0; i < 12; i++) {
      const ox = rnd(-15, 15);
      ctx.p.emit({ frame: 'streak', x: ox, y: rnd(-4, 4), rot: -Math.PI / 2, vy: rnd(-110, -60), life: rnd(380, 620), delay: i * 38, scale: [rnd(0.3, 0.5), 0.2], scaleY: 0.8, alpha: [0.9, 0], fadeIn: 0.15, tint: [0xffffff, col], blend: 'add', owner: k.owner, follow, layer: Math.abs(ox) < 6 ? 'behind' : 'front' });
    }
    for (let i = 0; i < 10; i++) ctx.p.emit({ frame: pick(['p2', 'star4']), atlas: 'px', x: rnd(-16, 16), y: rnd(-40, 0), vy: rnd(-60, -25), life: rnd(500, 800), delay: rnd(0, 400), tint: [0xffffff, col], blend: 'add', owner: k.owner, follow, flicker: 0.3 });
    if (c.target === 'party') ctx.groundRing(k.x, k.y, col, 130, 700, { owner: k.owner });
  }

  private heal(k: Cast, c: HealComp): void {
    const { ctx } = this, s = k.style;
    const col = mix(s.primary, 0x6aff8a, 0.55);
    const follow = this.followFeet(k);
    ctx.p.emit({ frame: 'glow', x: 0, y: -22, layer: 'behind', life: 900, scale: [0.7, 1.2], scaleY: 1.4, alpha: [0.75, 0], fadeIn: 0.1, tint: col, blend: 'add', owner: k.owner, follow });
    ctx.groundRing(0, 0, col, 30, 600, { owner: k.owner, follow });
    for (let i = 0; i < 14; i++) {
      ctx.p.emit({ frame: i % 3 ? 'plus' : 'plusBig', atlas: 'px', x: rnd(-16, 16), y: rnd(-30, 4), vy: rnd(-55, -25), drag: 0.8, life: rnd(700, 1000), delay: i * 45,
        alpha: [1, 0.6], fadeIn: 0.15, tint: [0xe8ffe0, col], blend: 'add', owner: k.owner, follow });
    }
    for (let i = 0; i < 10; i++) ctx.p.emit({ frame: 'core', x: rnd(-14, 14), y: rnd(-34, 0), vy: rnd(-40, -15), wobble: [3, 1], life: rnd(600, 900), delay: rnd(0, 500), scale: [0.3, 0.04], tint: 0xffffff, blend: 'add', owner: k.owner, follow });
    ctx.styled(s, k.x, k.by, 4, { speed: 40, owner: k.owner, rise: 30 });
    if (c.target === 'party') {
      ctx.groundRing(k.x, k.y, col, 140, 800, { owner: k.owner });
      ctx.p.emit({ frame: 'decal', x: k.x, y: k.y, layer: 'ground', life: 800, scale: [0.4, 2.1], scaleEase: 'out', alpha: [0.6, 0], tint: col, blend: 'add', owner: k.owner });
    }
  }

  private transform(k: Cast, c: TransformComp): void {
    const { ctx } = this, s = k.style;
    const sz = Math.max(1, Math.min(2.5, c.sizeMult));
    ctx.flashAt(k.bx, k.by, s.glow, 60 * sz, { owner: k.owner });
    ctx.p.emit({ frame: 'flare', x: k.bx, y: k.by, life: 420, scale: [0.6, 2.4 * sz], alpha: [1, 0], tint: s.glow, blend: 'add', owner: k.owner });
    ctx.ring(k.bx, k.by, s.primary, 70 * sz, 520, { owner: k.owner });
    ctx.ring(k.bx, k.by, 0xffffff, 40 * sz, 300, { owner: k.owner });
    ctx.smoke(k.bx, k.by + 6, mix(s.primary, 0xe8e0f0, 0.5), 12, 26 * sz, { owner: k.owner });
    ctx.styled(s, k.bx, k.by, 22, { speed: 180, owner: k.owner, life: 700 });
    ctx.screenFlash(s.glow, 0.16, 260);
    // ghost of the new form flickers in
    const key = visualTexture(ctx.scene, c.visual, s.primary, s.secondary);
    ctx.p.emit({ frame: visualFrame(ctx.scene, key), atlas: key, x: k.bx, y: k.by, life: 380, scale: [sz * 1.2, sz * 1.6], scaleEase: 'out', alpha: [0.5, 0], tint: lighten(s.glow, 0.5), blend: 'add', owner: k.owner });
    ctx.shake(4, 300);
  }

  private followFeet(k: Cast): () => { x: number; y: number } | undefined {
    const ctx = this.ctx;
    let last = { x: k.x, y: k.y };
    return () => {
      const r = k.caster();
      if (r) last = { x: r.x, y: ctx.feetY(r.y) };
      return last;
    };
  }

  // ------------------------------------------------------------------ terrain
  private spawnTerrain(k: Cast, c: TerrainComp): void {
    const { ctx } = this, s = k.style, f = k.facing;
    const width = Math.max(16, Math.min(240, c.width));
    const cx = k.x + f * (30 + width / 2), gy = k.y;
    const key = visualTexture(ctx.scene, c.visual, s.primary, s.secondary);
    const frame = ctx.scene.textures.getFrame(key, visualFrame(ctx.scene, key));
    const tw = frame?.width ?? 16, th = frame?.height ?? 16;
    const pieces: TerrainPiece[] = [];
    const layer = ctx.p.layers.entities;
    const add = (x: number, y: number, sx: number, sy: number, delay: number, sway: number, originY = 1): void => {
      const img = ctx.scene.make.image({ x, y, key, frame: visualFrame(ctx.scene, key) }, false).setOrigin(0.5, originY).setScale(sx, 0.01);
      layer.add(img);
      ctx.scene.tweens.add({ targets: img, scaleY: sy, duration: 260, delay, ease: 'Back.easeOut' });
      ctx.scene.time.delayedCall(delay, () => {
        ctx.smoke(x, y - 2, 0xc8b8a0, 2, 10, { alpha: [0.6, 0], owner: k.owner });
        for (let i = 0; i < 4; i++) ctx.p.emit({ frame: pick(['chip', 'p2', 'dust']), atlas: 'px', x: x + rnd(-tw / 2, tw / 2), y: y - 2, vx: rnd(-80, 80), vy: rnd(-160, -60), ay: 600, life: rnd(350, 600), tint: pick([0x9a8a6a, 0x6a5a40, s.primary]), owner: k.owner });
      });
      pieces.push({ img, baseX: x, sway, phase: rnd(0, 6) });
    };
    switch (c.shape) {
      case 'wall': {
        const h = 52, sx = Math.max(0.8, Math.min(3, (width * 0.35) / tw));
        add(cx, gy + 2, sx, h / th, 0, 0);
        ctx.groundRing(cx, gy, s.primary, 34, 380, { owner: k.owner });
        ctx.shake(3, 220);
        break;
      }
      case 'platform': {
        const n = Math.max(2, Math.round(width / Math.max(12, tw * 0.9)));
        for (let i = 0; i < n; i++) add(cx - width / 2 + (i + 0.5) * (width / n), gy - 46, 1, 1, i * 30, 0, 0.5);
        ctx.p.emit({ frame: 'glow', x: cx, y: gy - 40, life: 600, scale: [0.6, width / 64 * 1.3], scaleY: 0.3, alpha: [0.7, 0], tint: s.glow, blend: 'add', owner: k.owner });
        break;
      }
      case 'spikes': {
        const n = Math.max(3, Math.round(width / 11));
        for (let i = 0; i < n; i++) add(cx - width / 2 + (i + 0.5) * (width / n), gy + 2, rnd(0.85, 1.15), rnd(0.9, 1.4), i * 35, 0);
        ctx.shake(2, 260);
        break;
      }
      case 'vines': {
        const n = Math.max(2, Math.round(width / 14));
        for (let i = 0; i < n; i++) add(cx - width / 2 + (i + 0.5) * (width / n), gy + 2, rnd(0.9, 1.1), rnd(1.1, 1.8), i * 45, rnd(0.06, 0.12));
        break;
      }
    }
    this.terrain.push({ pieces, endsAt: this.clock + c.durationMs, style: s, x: cx, y: gy, width, shape: c.shape, dying: false });
  }

  update(dtMs: number): void {
    this.clock += dtMs;
    const t = this.clock / 1000;
    for (let i = this.terrain.length - 1; i >= 0; i--) {
      const o = this.terrain[i];
      for (const p of o.pieces) if (p.sway) p.img.setRotation(Math.sin(t * 2.2 + p.phase) * p.sway);
      if (!o.dying && this.clock >= o.endsAt) {
        o.dying = true;
        const ctx = this.ctx;
        for (const p of o.pieces) {
          ctx.scene.tweens.add({ targets: p.img, scaleY: 0, alpha: 0, duration: 320, ease: 'Quad.easeIn', onComplete: () => p.img.destroy() });
          ctx.smoke(p.baseX, o.y - 6, 0xb8a890, 1, 10, { alpha: [0.5, 0] });
          for (let j = 0; j < 3; j++) ctx.p.emit({ frame: pick(['chip', 'p2']), atlas: 'px', x: p.baseX + rnd(-6, 6), y: o.y - rnd(4, 30), vx: rnd(-50, 50), vy: rnd(-80, -10), ay: 500, life: rnd(300, 500), tint: pick([darken(o.style.primary, 0.3), 0x7a6a50]) });
        }
        this.terrain.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const o of this.terrain) for (const p of o.pieces) p.img.destroy();
    this.terrain = [];
  }
}

