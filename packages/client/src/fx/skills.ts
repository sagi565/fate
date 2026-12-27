// playSkill(): turns a skillFx message into layered VFX, one renderer per EffectComponent type.
// Server-owned entities (projectiles, summons, zones) are drawn by entities.ts from snapshots;
// here we draw the *moment of casting* for them, and everything that has no snapshot of its own
// (melee smears, dashes, buffs, heals, transforms, terrain).
import Phaser from 'phaser';
import type {
  BuffComp, DashComp, EffectComponent, HealComp, MeleeComp, ProjectileComp, S2C, SkillForm, SpellComp, SummonComp, TerrainComp, TransformComp, ZoneComp,
} from '@fate/shared';
import { FxCtx, makeStyle, pick, rnd, type EntityRef, type Style } from './kit';
import { darken, hueShift, lighten, mix } from './color';
import { resolveSkillStyle, type SkillStyle } from './style';
import { bolt, castFlourish, castingCircle, impactFx, shed, skyfall, swing, trailBurst, ultimateScene, type SkinnedStyle } from './signature';
import { curl, dust, eruption, flame, gather, groundMark, liveBolt, matter, pop } from './moments';
import { backOut, easeIn, easeOut, stage, type Pt } from './feel';
import { playForm } from './forms';
import { SpellFx } from './spells';
import { visualFrame, visualTexture } from './visuals';
import type { NumberSpec } from './numbers';

type SkillMsg = Extract<S2C, { t: 'skillFx' }>;

interface Cast {
  msg: SkillMsg; style: SkinnedStyle; skin: SkillStyle; owner: string; el: string;
  /** Force of the skill (kind, strength, rank) and the caster's rank tier 0..5. */
  pw: number; tier: number; mine: boolean;
  /** Live position of the casting hand (or foot, for kicks). */
  hand: () => Pt;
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

/** Where the active hand is for each body pose, relative to the body centre (x along facing). */
const HAND: Partial<Record<SkillStyle['pose'], readonly [number, number]>> = {
  kick: [12, 13], slam: [9, -13], channel: [8, -8], summon: [6, -16], roar: [2, -4], punch: [13, -2], thrust: [14, 0], throw: [11, -7], shoot: [13, -3],
};
const TIER_POWER = [0.8, 0.88, 0.96, 1.05, 1.16, 1.3];

/** How hard a skill hits, 0..~0.35, from its own numbers. */
function strength(cs: readonly EffectComponent[]): number {
  let sum = 0;
  for (const c of cs) {
    if (c.type === 'projectile') sum += c.damagePct * Math.min(4, c.count);
    else if (c.type === 'melee') sum += c.damagePct * Math.min(6, c.hits);
    else if (c.type === 'zone') sum += c.damagePct * 3;
    else if (c.type === 'dash' || c.type === 'terrain') sum += c.damagePct;
    else sum += 90;
  }
  return Math.min(0.35, sum / 1400);
}

interface TerrainPiece { img: Phaser.GameObjects.Image; baseX: number; sway: number; phase: number }
interface TerrainObj { pieces: TerrainPiece[]; endsAt: number; style: Style; x: number; y: number; width: number; shape: TerrainComp['shape']; dying: boolean }

export class SkillFx {
  private terrain: TerrainObj[] = [];
  private clock = 0;
  readonly spells: SpellFx;

  constructor(private ctx: FxCtx, private banner: (s: NumberSpec) => void, private tierOf: (sprite: Phaser.GameObjects.Sprite | undefined) => number = () => 2) { this.spells = new SpellFx(ctx); }

  play(msg: SkillMsg): void {
    const ctx = this.ctx;
    const ref = ctx.resolve(msg.casterId);
    const x = ref?.x ?? msg.x, y = ref?.y ?? msg.y;
    const facing = (ref?.facing ?? msg.facing) >= 0 ? 1 : -1;
    const by = ctx.bodyY(y);
    let dx = msg.aimX - x, dy = msg.aimY - by;
    const len = Math.hypot(dx, dy);
    if (len < 6 || !Number.isFinite(len)) { dx = facing; dy = 0; } else { dx /= len; dy /= len; }
    const skin = resolveSkillStyle(msg.skill), form = msg.skill.visual?.form;
    const shot = msg.skill.components.find((c): c is ProjectileComp => c.type === 'projectile');
    const base = makeStyle(msg.skill.visual, msg.skill.element);
    // `vary` nudges the hue so two skills on the same base never look identical
    const ultimate = msg.skill.kind === 'ultimate', tier = ref?.boss ? 4 : this.tierOf(ref?.sprite);
    const pw = TIER_POWER[tier] * (ultimate ? 1.25 : msg.skill.kind === 'utility' ? 0.95 : 1) * (0.9 + strength(msg.skill.components));
    const style: SkinnedStyle = {
      ...base, ...(form ? { form, shot: shot?.visual } : { primary: hueShift(base.primary, skin.hue), secondary: hueShift(base.secondary, skin.hue * 1.3), glow: hueShift(base.glow, skin.hue * 0.7) }),
      skin, castAt: performance.now(), power: pw, tier, ultimate,
    };
    const spell = msg.skill.components.find((c): c is SpellComp => c.type === 'spell');
    if (spell && this.spells.play(msg, spell)) {
      // an invented attack brings everything it shows with it: none of our own flourishes on top
      ctx.ownerStyles.set(msg.casterId, { ...base, power: pw, ultimate } as Style);
      if (ultimate) this.ultimateTitle(msg, base, x, by, !ctx.localId || msg.casterId === ctx.localId);
      return;
    }
    ctx.ownerStyles.set(msg.casterId, style);
    const off = HAND[skin.pose] ?? [9, -3], spot: Pt = { x: x + facing * off[0], y: by + off[1] };
    const cast: Cast = {
      msg, style, skin, owner: msg.casterId, el: base.element, pw, tier, mine: !ctx.localId || msg.casterId === ctx.localId,
      x, y, bx: x, by, facing, dirX: dx, dirY: dy, ultimate, caster: () => ctx.resolve(msg.casterId),
      hand: () => { const r = ctx.resolve(msg.casterId); if (r) { spot.x = r.x + facing * off[0]; spot.y = ctx.bodyY(r.y) + off[1]; } return spot; },
    };
    if (ultimate) this.cinematic(cast);
    this.castFlash(cast);
    msg.skill.components.forEach((c, i) => {
      const run = () => { if (!form || !this.form(cast, form, c, i)) this.component(cast, c); };
      if (i === 0) run(); else ctx.scene.time.delayedCall(i * 45, run);
    });
  }

  private ultimateTitle(msg: SkillMsg, s: Style, x: number, by: number, mine: boolean): void {
    const { ctx } = this, spr = ctx.resolve(msg.casterId)?.sprite;
    if (mine && spr) stage(ctx).spotlight(spr, 950);
    const view = ctx.viewRect();
    this.banner({ ...(mine ? { x: view.centerX, y: view.y + view.height * 0.24 } : { x, y: by - 46 }), targetId: `ult:${msg.casterId}`, text: msg.skill.name, kind: mine ? 'banner' : 'label', color: lighten(s.glow, 0.1) });
  }

  /** Signature moves have a drawing of their own; false falls back to the general one. */
  private form(k: Cast, form: SkillForm, c: EffectComponent, i: number): boolean {
    if (form === 'megabeam') {
      if (c.type !== 'projectile') return false;
      this.beamRay(k, { type: 'melee', visual: 'beam', range: Math.min(640, (c.speed * c.lifetimeMs) / 1000), width: 46 * c.size, hits: 4, damagePct: c.damagePct, knockback: 0, lunge: 0 });
      dust(this.ctx, k.x - k.facing * 8, k.y, 7, 60, { dir: -k.facing, owner: k.owner });
      if (k.mine) this.ctx.screenFlash(k.style.glow, 0.18, 200);
      return true;
    }
    return playForm(this.ctx, form, { ...k, aimX: k.msg.aimX, aimY: k.msg.aimY }, c, i);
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
    const { ctx } = this, s = k.style, h = k.hand();
    ctx.glow(h.x, h.y, s.primary, 24 * k.pw, 200, { layer: 'behind', owner: k.owner });
    ctx.styled(s, h.x, h.y, 2 + k.tier, { speed: 70, owner: k.owner, life: 420 });
    castFlourish(ctx, k.skin.cast, {
      x: k.x, y: k.y, bx: k.bx, by: k.by, facing: k.facing, dirX: k.dirX, dirY: k.dirY, owner: k.owner, element: k.el, ultimate: k.ultimate, power: k.pw, hand: k.hand,
    }, s, k.skin);
  }

  private cinematic(k: Cast): void {
    const { ctx } = this, s = k.style;
    const named = !k.msg.skill.id.startsWith('bond:'); // a joint strike has its own banner with both names
    if (k.mine) {
      const spr = k.caster()?.sprite;
      ultimateScene(ctx, { x: k.x, y: k.y, bx: k.bx, by: k.by, facing: k.facing, dirX: k.dirX, dirY: k.dirY, owner: k.owner, element: k.el, ultimate: true, power: k.pw, hand: k.hand }, s, k.skin, { x: k.msg.aimX, y: k.msg.aimY });
      if (spr) stage(ctx).spotlight(spr, 950);
      const view = ctx.viewRect();
      if (named) this.banner({ x: view.centerX, y: view.y + view.height * 0.24, targetId: `ult:${k.owner}`, text: k.msg.skill.name, kind: 'banner', color: lighten(s.glow, 0.1) });
      return;
    }
    // someone else's ultimate stays in the world: their screen is theirs, the fight stays readable
    gather(ctx, k.el, k.hand, 70, 180, s, 1.6);
    if (!k.style.form) for (const d of [-1, 1]) for (let i = 0; i < 2; i++) eruption(ctx, k.el, k.x + d * (30 + i * 30), k.y, 58 - i * 12, s, { power: 0.8, delay: 110 + i * 80, owner: k.owner });
    ctx.groundRing(k.x, k.y, s.glow, 110, 560, { owner: k.owner, delay: 110 });
    if (named) this.banner({ x: k.x, y: k.by - 46, targetId: `ult:${k.owner}`, text: k.msg.skill.name, kind: 'label', color: lighten(s.glow, 0.1) });
  }

  // ------------------------------------------------------------------ projectile (muzzle only)
  private projectile(k: Cast, c: ProjectileComp): void {
    const { ctx } = this, s = k.style, st = stage(ctx), f = k.facing, pw = k.pw;
    const mx = k.bx + k.dirX * 17, my = k.by + k.dirY * 17;
    const ang = Math.atan2(k.dirY, k.dirX), size = Math.min(2, c.size), ca = k.dirX, sa = k.dirY;
    // release: a cone of pushed air and light, and the recoil that rolls back over the arm
    st.paint(190, (p, t) => {
      const g = easeOut(t * 1.8), w = 1 - t, L = 34 * size * pw * g;
      p.add();
      for (let i = -2; i <= 2; i++) { const a = ang + i * 0.24, l = L * (1 - Math.abs(i) * 0.22); p.lens(mx + Math.cos(a) * l * t * 0.8, my + Math.sin(a) * l * t * 0.8, mx + Math.cos(a) * l, my + Math.sin(a) * l, (3.2 - Math.abs(i)) * size * w, i ? s.primary : lighten(s.glow, 0.35), 0.9 * w, 0.35); }
      const r = 12 * size * pw * (0.4 + g), ox = mx + ca * 7 * g, oy = my + sa * 7 * g;
      p.ribbon(20, (u, q) => { const b = u * Math.PI * 2, e = Math.cos(b) * r * 0.3, h = Math.sin(b) * r; q.x = ox + ca * e - sa * h; q.y = oy + sa * e + ca * h; }, () => 2.2 * w + 0.2, () => 0.75 * w, s.glow);
    });
    pop(ctx, mx, my, s.primary, 7 * size * pw, k.owner);
    ctx.sparks(mx, my, s.glow, 3 + c.count, 200, { dir: ang, spread: 0.7 + (c.spreadDeg * Math.PI) / 180, owner: k.owner });
    for (let i = 0; i < 2 + (k.tier >> 1); i++) shed(ctx, k.el, mx, my, ang + rnd(-0.6, 0.6), s, 0.8, k.y, k.owner);
    if (c.visual === 'ball' || c.curve !== 0 || k.skin.pose === 'kick') {
      // a kick: the boot whips up through the ball and tears turf loose behind it
      swing(ctx, s, 'none', { at: () => { const r = k.caster(); return { x: (r?.x ?? k.x) + f * 1, y: (r ? ctx.feetY(r.y) : k.y) - 16 }; }, r: 21, from: 2.2, to: -0.35, ms: 90, facing: f, squash: 0.9, thick: 9, hang: 130 }, k.owner);
      dust(ctx, k.x + f * 8, k.y, 3, 18 * pw, { dir: -f, owner: k.owner });
      for (let i = 0; i < 5; i++) st.chunk({ frame: pick(['chip', 'leaf0']), x: k.x + f * rnd(4, 14), y: k.y - 2, vx: f * rnd(20, 110), vy: rnd(-170, -70), floor: k.y, life: rnd(500, 800), scale: rnd(0.8, 1.4), tint: pick([0x6ab04a, 0x4a8a3a, 0x7a5a3a]) });
    }
    this.projectileMotionCast(k, c, ang, mx, my);
  }

  /** Muzzle dressing that announces how the shot will travel. */
  private projectileMotionCast(k: Cast, c: ProjectileComp, ang: number, mx: number, my: number): void {
    const { ctx } = this, s = k.style, sk = k.skin, owner = k.owner, f = k.facing;
    switch (sk.motion) {
      case 'rain': {
        // a volley falls from the sky onto the aim point (the real shots follow the same way down)
        const tx = k.msg.aimX, ty = k.msg.aimY, gy = ctx.groundAt?.(tx, ty) ?? ty + 20, n = Math.min(8, 3 + c.count);
        for (let i = 0; i < n; i++) skyfall(ctx, k.el, tx + rnd(-38, 38), gy, s, { delay: 40 + i * 60, f, owner });
        for (let i = 0; i < 4; i++) shed(ctx, k.el, k.hand().x, k.hand().y - i * 7, -Math.PI / 2 + rnd(-0.2, 0.2), s, 0.9, k.y, owner);
        break;
      }
      case 'erupt':
        groundMark(ctx, k.el === 'none' ? 'earth' : k.el, k.x + f * 16, k.y, 18 * k.pw, s, owner, 700);
        eruption(ctx, k.el, k.x + f * 20, k.y, 30 * k.pw, s, { power: 0.4, owner });
        dust(ctx, k.x + f * 16, k.y, 3, 20, { dir: f, owner });
        break;
      case 'orbit':
        for (let i = 0; i < 3; i++) curl(ctx, k.hand, 22, 8, 6 * sk.hand, (i / 3) * Math.PI * 2, 2, 320, s.primary, s.glow, { squash: 0.6, len: 0.4 });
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
        for (let i = 0; i < 3; i++) curl(ctx, k.hand, 4, 20 * k.pw, 4.4 * sk.hand, (i / 3) * Math.PI * 2, 2.2, 280, s.primary, lighten(s.glow, 0.3), { len: 0.5 });
        break;
      case 'spin': case 'boomerang':
        swing(ctx, s, k.el, { at: k.hand, r: 17 * k.pw, from: -2.6, to: 2.4, ms: 130, facing: f, squash: 0.55, thick: 8, hang: 110 }, owner);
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
    if (c.lunge > 0) { this.speedLines(k, Math.min(6, 2 + c.lunge / 20)); dust(ctx, k.x - k.facing * 6, k.y, 3, 16, { dir: -k.facing, owner: k.owner }); }
    if (c.visual === 'beam') { this.beamRay(k, c); return; }
    this.meleeMotion(k, c);
    const reach = Math.max(28, Math.min(160, c.range)), lead = c.lunge > 0 ? 50 : 0;
    // the server strikes every 90 ms: each swing lands on its own hit
    for (let h = 0; h < hits; h++) {
      const go = (): void => {
        const ref = k.caster(), x = ref?.x ?? k.x, by = ref ? ctx.bodyY(ref.y) : k.by, last = h === hits - 1;
        if (c.visual === 'fist' && k.skin.pose !== 'slam') this.punch(k, x, by, c, h, last);
        else if (c.visual === 'wave' || k.skin.motion === 'wave') this.waveSlash(k, x, by, c, h);
        else if (k.skin.motion === 'spin') this.spinSlash(k, c, h);
        else this.slashArc(k, c, h, last);
        trailBurst(ctx, k.skin.trail, x + k.facing * reach * 0.7, by + rnd(-6, 6), k.style, 2, k.owner, k.facing > 0 ? 0 : Math.PI);
      };
      if (lead + h * 90 > 0) ctx.scene.time.delayedCall(lead + h * 90, go); else go();
    }
    const slam = k.skin.pose === 'slam';
    ctx.scene.time.delayedCall(lead + (hits - 1) * 90 + 60, () => {
      const x = (k.caster()?.x ?? k.x) + k.facing * reach * (c.visual === 'fist' ? 0.85 : 0.8);
      impactFx(ctx, k.skin.impact, x, slam ? k.y - 10 : k.by, k.style, k.skin, { owner: k.owner, power: (hits > 1 ? 0.55 : 0.72) * (slam ? 1.15 : 1), ground: k.y, dir: slam ? Math.PI / 2 - k.facing * 0.5 : k.facing > 0 ? 0 : Math.PI });
    });
  }

  /** How the strike is delivered (presentation only: the server already resolved the hits). */
  private meleeMotion(k: Cast, c: MeleeComp): void {
    const { ctx } = this, s = k.style, f = k.facing, owner = k.owner, st = stage(ctx);
    const reach = Math.max(28, Math.min(160, c.range)), tx = k.x + f * reach * 0.8;
    switch (k.skin.motion) {
      case 'blink': {
        // the body folds into a sliver of light, and unfolds at the target
        const spr = k.caster()?.sprite;
        if (spr) ctx.p.emit({ frame: spr.frame.name, atlas: spr.texture.key, x: spr.x, y: spr.y, originY: spr.originY, flipX: spr.flipX, life: 300, scale: spr.scaleX, alpha: [0.6, 0], tint: s.glow, blend: 'add', layer: 'behind', owner });
        for (const [x, d] of [[k.x, 0], [tx, 60]] as const) st.paint(220, (p, t) => { const w = 1 - t, h = 34 * (0.5 + easeOut(t * 2) * 0.6); p.paint().lens(x, k.by - h, x, k.by + h, 9 * w, darken(s.primary, 0.2), 0.8 * w); p.add().lens(x, k.by - h, x, k.by + h, 7 * w, s.glow, w); p.lens(x, k.by - h, x, k.by + h, 2.4 * w, 0xffffff, w); }, 'front', d);
        st.paint(170, (p, t) => { const a = easeOut(t * 2), b = easeIn(t); p.add().lens(k.x + (tx - k.x) * b, k.by, k.x + (tx - k.x) * a, k.by, 3 * (1 - t), s.glow, 0.9 * (1 - t), 0.8); });
        break;
      }
      case 'erupt':
        for (let i = 0; i < 3; i++) eruption(ctx, k.el, k.x + f * reach * (0.35 + i * 0.3), k.y, (24 + i * 13) * k.pw, s, { owner, power: 0.35 + i * 0.12, delay: i * 55 });
        break;
      case 'rain':
        for (let i = 0; i < 4; i++) skyfall(ctx, k.el, tx + rnd(-20, 20), k.y, s, { delay: i * 50, f, owner, scale: 0.85 });
        break;
      case 'chain': {
        let px = k.bx + f * 8, py = k.by;
        for (let i = 1; i <= 3; i++) { const qx = k.x + f * reach * (i / 3), qy = k.by + rnd(-12, 12); bolt(ctx, px, py, qx, qy, s.glow, 170, 1.1 * k.pw, { owner, delay: i * 28 }); px = qx; py = qy; }
        break;
      }
      case 'orbit': {
        const at = (): Pt => { const r = k.caster(); return { x: (r?.x ?? k.x) + f * 10, y: r ? ctx.bodyY(r.y) : k.by }; };
        for (let i = 0; i < 3; i++) curl(ctx, at, reach * 0.45, reach * 0.75, 6.5 * f, (i / 3) * Math.PI * 2, 2.6, 380, s.primary, s.glow, { squash: 0.4, len: 0.35, delay: i * 30 });
        break;
      }
      default: break;
    }
  }

  private shoulder(k: Cast, dy = -3): () => Pt {
    const o: Pt = { x: k.x, y: k.by + dy };
    return () => { const r = k.caster(); if (r) { o.x = r.x + k.facing * 2; o.y = this.ctx.bodyY(r.y) + dy; } return o; };
  }

  /** A full cut around the caster: the wake passes behind the body, then in front of it. */
  private spinSlash(k: Cast, c: MeleeComp, h: number): void {
    const reach = Math.max(28, Math.min(140, c.range)) * (0.9 + k.pw * 0.1), at = this.shoulder(k, h % 2 ? 4 : -4), rot = k.skin.rot * 0.35 + (h % 2 ? 0.14 : -0.14);
    const o = { at, r: reach, ms: 85, facing: k.facing, squash: 0.36, rot, thick: reach * 0.36, hang: 130, floor: k.y };
    swing(this.ctx, k.style, k.el, { ...o, from: -Math.PI * 1.02, to: -0.02, layer: 'behind' }, k.owner);
    swing(this.ctx, k.style, k.el, { ...o, from: 0, to: Math.PI, delay: 45 }, k.owner);
    if (h === 0) dust(this.ctx, k.x, k.y, 5, reach * 0.6, { owner: k.owner });
  }

  private slashArc(k: Cast, c: MeleeComp, h: number, last: boolean): void {
    const { ctx } = this, s = k.style, f = k.facing, pose = k.skin.pose;
    const reach = Math.max(28, Math.min(160, c.range)) * (last ? 1.08 : 0.96) * (0.88 + k.pw * 0.12), tall = Math.max(0.55, Math.min(1, c.width / (reach * 0.9)));
    if (pose === 'thrust' && h % 2 === 0) { this.lance(k, reach, last); return; }
    // down-cut, rising back-cut, flat sweep: a combo a body could really throw
    const cuts = pose === 'slam' ? [[-2.7, 1.15, tall, 0], [-2.4, 1.0, tall * 0.9, -0.1]] : [[-2.15, 0.85, tall, 0.08], [1.25, -1.5, tall * 0.85, 0.1], [2.5, -0.75, 0.34, -0.22]];
    const [from, to, squash, rot] = cuts[h % cuts.length], ms = pose === 'slam' ? 105 : 85;
    const at = this.shoulder(k), tilt = (rot + k.skin.rot * 0.3) * f;
    swing(ctx, s, k.el, { at, r: reach, from, to, ms, facing: f, squash, rot: tilt, thick: reach * (pose === 'slam' ? 0.5 : 0.4) * (0.85 + k.pw * 0.15), hang: last ? 190 : 130, floor: k.y }, k.owner);
    // physical weapon objects are swung along the arc (pan, anchor, book, card...)
    if (!['slash', 'blade', 'wave', 'beam', 'fist'].includes(c.visual)) {
      const key = visualTexture(ctx.scene, c.visual, s.primary, s.secondary), st = stage(ctx), t0 = st.clock, r = reach * 0.78, cr = Math.cos(tilt), sr = Math.sin(tilt);
      ctx.p.emit({ frame: visualFrame(ctx.scene, key), atlas: key, x: 0, y: 0, life: ms + 90, rot: from * f, vrot: ((to - from) * f) / (ms / 1000) * 0.55, scale: [1.15 * k.pw, 1.25 * k.pw], flipX: f < 0, fadeOut: 0.3, owner: k.owner,
        follow: () => {
          const u = Math.min(1, (st.clock - t0) / ms), a = from + (to - from) * (1 - Math.pow(1 - u, 2.4)), q = at(), ex = Math.cos(a) * r, ey = Math.sin(a) * r * squash;
          return { x: q.x + (ex * cr - ey * sr) * f, y: Math.min(k.y - 5, q.y + ex * sr + ey * cr) };
        } });
    }
  }

  /** A thrust: one long point of light driven through the target, with the air parting around it. */
  private lance(k: Cast, reach: number, last: boolean): void {
    const { ctx } = this, s = k.style, f = k.facing, at = this.shoulder(k, 1), w = 6.5 * k.pw * (last ? 1.2 : 1), dark = k.el === 'dark' || k.el === 'void', L = reach * 1.15;
    stage(ctx).paint(260, (p, t) => {
      const q = at(), h = easeOut(t * 3.2) * L, tl = easeIn(Math.max(0, t - 0.15) * 1.18) * L, g = 1 - t * t;
      p.paint().lens(q.x + f * tl, q.y, q.x + f * h, q.y, w * g, dark ? darken(s.primary, 0.6) : s.primary, 0.85 * g, 0.72);
      p.add().lens(q.x + f * tl, q.y, q.x + f * h, q.y, w * 0.7 * g, s.glow, 0.9 * g, 0.78);
      p.lens(q.x + f * tl, q.y, q.x + f * h, q.y, w * 0.25 * g, 0xffffff, g, 0.85);
      for (let i = 0; i < 3; i++) { const x = q.x + f * h * (0.45 + i * 0.22), r = (11 - i * 2.4) * k.pw * (0.4 + easeOut(t * 1.8)), a = (1 - t) * 0.7; p.oval(x - f * t * 12, q.y, r * 0.28, r, 1.5 * (1 - t) + 0.2, s.glow, a, 18); }
    });
    for (let i = 0; i < 3; i++) shed(ctx, k.el, k.x + f * reach * rnd(0.6, 1), k.by + rnd(-3, 5), (f > 0 ? 0 : Math.PI) + rnd(-0.5, 0.5), s, 0.9, k.y, k.owner);
  }

  private punch(k: Cast, x: number, by: number, c: MeleeComp, h: number, last: boolean): void {
    const { ctx } = this, s = k.style, f = k.facing, st = stage(ctx), pw = k.pw * (last ? 1.25 : 0.92);
    const reach = Math.max(24, Math.min(120, c.range)), kick = k.skin.pose === 'kick';
    const px = x + f * reach * (last ? 0.92 : rnd(0.68, 0.84)), py = by + (last ? -1 : (h % 2 ? 6 : -7) + rnd(-2, 2)), x0 = x + f * 9, y0 = by + (kick ? 8 : 1), t0 = st.clock, dir = f > 0 ? 0 : Math.PI;
    const key = visualTexture(ctx.scene, 'fist', s.primary, s.secondary), run = (): number => easeOut((st.clock - t0) / 60);
    if (kick) swing(ctx, s, k.el, { at: this.shoulder(k, 8), r: reach * 0.85, from: 1.5, to: -0.7, ms: 75, facing: f, squash: 0.8, thick: reach * 0.36, floor: k.y }, k.owner);
    else ctx.p.emit({ frame: visualFrame(ctx.scene, key), atlas: key, x: 0, y: 0, life: 130, flipX: f < 0, scale: [0.95 * pw, 1.3 * pw], scaleEase: 'out', fadeOut: 0.35, owner: k.owner, follow: () => ({ x: x0 + (px - x0) * run(), y: y0 + (py - y0) * run() }) });
    // the arm's path: a wedge of dragged air closing behind the knuckles
    st.paint(170, (p, t) => {
      const u = easeOut(t * 2.8), tl = easeIn(t) * 0.95, w = 1 - t, ax = x0 + (px - x0) * tl, ay = y0 + (py - y0) * tl, ex = x0 + (px - x0) * u, ey = y0 + (py - y0) * u;
      p.paint().lens(ax, ay, ex, ey, 8 * pw * w, s.primary, 0.55 * w, 0.85); p.add().lens(ax, ay, ex, ey, 5 * pw * w, s.glow, 0.8 * w, 0.88);
    });
    ctx.scene.time.delayedCall(45, () => {
      // contact: the air rings out across the blow, and everything loose flies on past the target
      st.paint(last ? 260 : 180, (p, t) => {
        const g = easeOut(t * 1.6), w = 1 - t; p.add();
        for (let i = 0; i < (last ? 3 : 2); i++) { const r = (13 + i * 6) * pw * g; p.oval(px + f * (i * 9 + 14 * g * i), py, r * 0.3, r, 2.4 * w + 0.2, i ? s.primary : s.glow, 0.9 * w, 20); }
        for (let i = 0; i < 7; i++) { const a = dir + (i - 3) * 0.42, l = (i % 2 ? 17 : 27) * pw * g; p.lens(px + Math.cos(a) * l * t, py + Math.sin(a) * l * t, px + Math.cos(a) * l, py + Math.sin(a) * l, 2.6 * w * pw, i % 2 ? s.primary : lighten(s.glow, 0.4), w, 0.3); }
      });
      pop(ctx, px, py, s.primary, 9 * pw, k.owner);
      ctx.sparks(px, py, s.primary, last ? 7 : 4, 250, { dir, spread: 1.3, owner: k.owner });
      shed(ctx, k.el, px, py, dir + rnd(-0.6, 0.6), s, pw, k.y, k.owner);
      if (last) dust(ctx, px, k.y, 3, 22 * pw, { dir: f, owner: k.owner });
    });
  }

  /** The cut leaves the blade: a standing wave rolls forward, crest first. */
  private waveSlash(k: Cast, x: number, by: number, c: MeleeComp, h: number): void {
    const { ctx } = this, s = k.style, f = k.facing;
    const reach = Math.max(30, Math.min(160, c.range)), H = Math.max(20, Math.min(34, reach * 0.36)) * k.pw, cy = by + (h % 2 ? 4 : -3);
    swing(ctx, s, k.el, { at: this.shoulder(k), r: reach * 0.5, from: h % 2 ? 1.2 : -2, to: h % 2 ? -1.6 : 0.9, ms: 75, facing: f, thick: reach * 0.22, floor: k.y }, k.owner);
    let shedAt = 0;
    stage(ctx).paint(360, (p, t) => {
      const u = easeOut(t * 1.15), cx = x + f * (8 + reach * 0.95 * u), g = 0.55 + 0.45 * easeOut(t * 3), w = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1, belly = reach * 0.2;
      const path = (lag: number, tall: number) => (v: number, q: Pt): void => { const a = v * 2 - 1; q.x = cx - f * (belly * a * a * 1.3 + lag); q.y = cy + a * H * g * tall; };
      const body = (n: number) => (v: number): number => n * Math.sin(Math.PI * v) + 0.2;
      p.paint().ribbon(14, path(4, 1), body(7), () => 0.7 * w, s.primary, s.primary, 0.25);
      p.add().ribbon(14, path(9, 0.8), body(9), () => 0.45 * w, s.secondary);
      p.ribbon(14, path(0, 1), body(3), () => w, s.glow, s.glow, 0.2);
      p.ribbon(14, path(-0.6, 0.96), body(1.1), () => w, 0xffffff, 0xffffff, 0.6);
      if (t > shedAt * 0.14 && shedAt < 5) { shedAt++; shed(ctx, k.el === 'none' ? 'wind' : k.el, cx - f * 8, cy + rnd(-H, H) * 0.7, f > 0 ? Math.PI : 0, s, 0.8, k.y, k.owner); }
    }, 'front', 20);
  }

  private beamRay(k: Cast, c: MeleeComp): void {
    const { ctx } = this, s = k.style, st = stage(ctx), el = k.el, tier = k.tier;
    const len = Math.max(60, Math.min(640, c.range)), hits = Math.min(8, Math.max(1, c.hits));
    const ang = Math.atan2(k.dirY, k.dirX), ca = Math.cos(ang), sa = Math.sin(ang);
    const width = Math.max(6, Math.min(30, c.width * 0.26)) * (0.8 + k.pw * 0.2), life = 260 + hits * 80, dark = el === 'dark' || el === 'void';
    const o: Pt = { x: 0, y: 0 }, from = (): Pt => { const r = k.caster(); o.x = (r?.x ?? k.x) + ca * 13; o.y = (r ? ctx.bodyY(r.y) : k.by) - 2 + sa * 13; return o; };
    const rough = el === 'fire' || el === 'water' || dark ? 1 : el === 'lightning' ? 1.4 : 0.5, body = dark ? darken(s.primary, 0.72) : s.primary, core = dark ? 0x08040e : 0xffffff;
    const ph = rnd(0, 6), rings = el === 'light' || el === 'none' || el === 'wind' || el === 'spirit' ? 4 : 2;
    let shedAt = 0;
    st.paint(life, (p, t, age) => {
      const q = from(), reach = len * easeOut(age / 110), out = t > 0.78 ? (t - 0.78) / 0.22 : 0, open = Math.min(1, age / 55) * (1 - out * out), pulse = 1 + 0.13 * Math.sin(age * 0.045) + 0.06 * Math.sin(age * 0.11), W = width * open * pulse;
      const x0 = q.x, y0 = q.y, line = (off: number) => (u: number, z: Pt): void => { z.x = x0 + ca * reach * u - sa * off; z.y = y0 + sa * reach * u + ca * off; };
      // the edges boil with travelling ripples; the root is pinched at the hand and the head blunt
      const ripple = (n: number, k2: number) => (u: number): number => n * W * Math.min(1, 0.32 + u * 7) * (1 + rough * k2 * (0.3 * Math.sin(u * len * 0.08 - age * 0.05 + ph) + 0.18 * Math.sin(u * len * 0.19 - age * 0.083)));
      p.add().ribbon(26, line(0), ripple(2.6, 0.5), () => 0.26 * open, s.primary, s.primary);
      p.paint().ribbon(32, line(0), ripple(1.05, 1), () => 0.88 * open, body, body, 0.45);
      p.add().ribbon(32, line(0), ripple(0.95, 1), () => 0.35 * open, s.primary, s.primary, 0.2);
      if (dark) p.paint();
      p.ribbon(32, line(0), ripple(0.36, 1.2), () => 0.9 * open, core, core, 0.15);
      p.add();
      // strands of current wind around it, down the line of fire
      for (let i = 0; i < 2 + (tier > 3 ? 1 : 0); i++) p.ribbon(38, (u, z) => { const b = Math.sin(u * len * 0.05 - age * 0.026 + i * 2.1 + ph) * W * 1.35 * Math.min(1, u * 5); z.x = x0 + ca * reach * u - sa * b; z.y = y0 + sa * reach * u + ca * b; }, () => 1.3 * open + 0.2, (u) => 0.75 * open * Math.min(1, u * 8), i ? s.secondary : s.glow);
      for (let i = 0; i < rings; i++) { const u = ((age / 420 + i / rings) % 1), r = W * (1.3 + u * 0.5); if (u * len < reach) p.ribbon(18, (v, z) => { const b = v * Math.PI * 2, e = Math.cos(b) * r * 0.28, n = Math.sin(b) * r; z.x = x0 + ca * (reach * u + e) - sa * n; z.y = y0 + sa * (reach * u + e) + ca * n; }, () => 1.3, () => 0.6 * open * (1 - u), s.glow); }
      // the hand burns at the root
      const R = W * (1.5 + 0.2 * Math.sin(age * 0.09)); for (let i = 0; i < 8; i++) { const b = ph + age * 0.004 + (i / 8) * Math.PI * 2, l = R * (i % 2 ? 1.1 : 1.8); p.lens(x0, y0, x0 + Math.cos(b) * l, y0 + Math.sin(b) * l, 2.4 * open, s.glow, 0.7 * open, 0.25); }
      while (age > 60 + shedAt * 34 && out === 0) { shedAt++; const u = rnd(0.1, 1); shed(ctx, el, x0 + ca * reach * u, y0 + sa * reach * u + rnd(-W, W) * 0.6, ang + rnd(-0.5, 0.5) - 0.3, s, 0.8, k.y, k.owner); }
    });
    if (el === 'lightning') for (let i = 0; i < 2 + (tier >> 1); i++) { const q = from(); liveBolt(ctx, q.x, q.y, q.x + ca * len, q.y + sa * len + rnd(-6, 6), s.glow, life * 0.85, 1.1, { jag: 1.5, forks: 3, delay: 40 + i * 30 }); }
    // each hit bites where the beam ends
    const ex = k.bx + ca * (len + 13), ey = k.by - 2 + sa * (len + 13), gy = ctx.groundAt?.(ex, ey);
    for (let h = 0; h < hits; h++) ctx.scene.time.delayedCall(70 + h * 90, () => { matter(ctx, el, ex, ey, s, { power: 0.32, dir: ang, ground: gy, owner: k.owner }); ctx.glow(ex, ey, s.primary, width * 3.4, 190, { layer: 'behind', owner: k.owner }); });
    ctx.scene.time.delayedCall(90, () => impactFx(ctx, k.skin.impact, ex, ey, s, k.skin, { owner: k.owner, power: 0.6, dir: ang, ground: gy ?? k.y }));
    if (k.mine) ctx.shake(2, life * 0.7);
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
    stage(ctx).paint(420, (p, t) => { const r = c.radius * 1.08 * easeOut(t * 1.3), w = 1 - t; p.add().oval(zx, zy, r, r * 0.24, 3.4 * w + 0.3, s.glow, 0.9 * w, 34); p.oval(zx, zy, r * 0.82, r * 0.2, 1.6 * w, s.primary, 0.7 * w, 30); }, 'ground');
    groundMark(ctx, k.el, zx, zy, Math.min(90, c.radius * 0.8), s, k.owner, 1500);
    ctx.p.emit({ frame: 'decal', x: zx, y: zy, layer: 'ground', life: 380, scale: [c.radius / 64 * 0.3, c.radius / 64 * 1.05], scaleEase: 'out', alpha: [0.9, 0], tint: s.primary, blend: 'add', owner: k.owner });
    ctx.styled(s, zx, zy - 4, 8, { dir: -Math.PI / 2, spread: 1.6, speed: 110, owner: k.owner });
    this.zoneMotion(k, zx, zy, c.radius);
    ctx.scene.time.delayedCall(k.skin.motion === 'rain' ? 300 : 40, () => impactFx(ctx, k.skin.impact, zx, zy - 12, s, k.skin, { owner: k.owner, power: 0.9 * k.pw, ground: zy }));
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
        const n = Math.round((5 + r / 16) * k.pw);
        for (let i = 0; i < n; i++) skyfall(ctx, k.el, zx + rnd(-r, r) * 0.9, zy, s, { delay: i * 42 + rnd(0, 30), f: k.facing, owner, scale: 1.1 });
        break;
      }
      case 'erupt': case 'straight': {
        // the ground gives way from the middle outward
        const n = Math.max(3, Math.min(7, Math.round(r / 20)));
        for (let i = 0; i < n; i++) {
          const u = (i / (n - 1)) * 2 - 1, h = (56 - Math.abs(u) * 22) * k.pw * rnd(0.9, 1.1);
          eruption(ctx, k.el, zx + u * r * 0.82, zy, h, s, { delay: Math.abs(u) * 150, power: 0.55, owner });
        }
        dust(ctx, zx, zy, 6, r * 0.55, { owner });
        break;
      }
      case 'orbit': case 'spiral':
        for (let i = 0; i < 7; i++) curl(ctx, () => ({ x: zx, y: zy - 4 }), r * 1.05, r * 0.25, 5.5 * k.skin.hand, (i / 7) * Math.PI * 2, 2.6, 720, s.primary, s.glow, { squash: 0.26, rise: 26, len: 0.35, delay: i * 45 });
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
      const sx = k.x + k.facing * (28 + i * 26) * (c.behavior === 'orbit' ? 0 : 1), sy = k.y, d = i * 90;
      // a line of intent runs from the hand to the spot, and the circle opens where it lands
      const h = k.hand(), hx = h.x, hy = h.y;
      stage(ctx).paint(260, (p, t) => { const a = easeOut(t * 1.8), b = easeIn(t); p.add().ribbon(12, (u, q) => { const v = b + (a - b) * u; q.x = hx + (sx - hx) * v; q.y = hy + (sy - hy) * v - Math.sin(Math.PI * v) * 26; }, (u) => 2.4 * u, (u) => 0.9 * u, s.primary, s.glow); }, 'front', d);
      castingCircle(ctx, sx, sy, 27 * k.pw, s, i % 2 ? -1 : 1, 900 + d);
      eruption(ctx, k.el, sx, sy, 40 * k.pw, s, { power: 0.45, delay: d + 90, owner: k.owner });
      dust(ctx, sx, sy, 3, 18, { owner: k.owner });
      ctx.styled(s, sx, sy - 6, 6, { dir: -Math.PI / 2, spread: 1.2, speed: 80, owner: k.owner, rise: 20 });
    }
  }

  // ------------------------------------------------------------------ dash
  private dash(k: Cast, c: DashComp): void {
    const { ctx } = this, s = k.style, f = k.facing, st = stage(ctx), dark = k.el === 'dark' || k.el === 'void', blink = k.skin.motion === 'blink';
    const dur = Math.max(120, Math.min(340, (c.distance / 1100) * 1000)), H = 15 * (0.8 + k.pw * 0.2);
    // push-off: the ground takes the kick
    dust(ctx, k.x - f * 4, k.y, 5, 26 * k.pw, { dir: -f, owner: k.owner });
    for (let i = 0; i < 4; i++) st.chunk({ frame: 'chip', x: k.x, y: k.y - 2, vx: -f * rnd(40, 150), vy: rnd(-150, -50), floor: k.y, life: rnd(450, 700), scale: rnd(0.8, 1.5), tint: pick([0x8a7a5a, 0x6a5a40]) });
    st.paint(220, (p, t) => { const r = 24 * k.pw * easeOut(t * 1.6), w = 1 - t; p.add().oval(k.x - f * 4, k.by, r * 0.3, r, 2.6 * w + 0.2, s.glow, 0.8 * w, 22); });
    // the wake: streams of the element strung between where the body was and where it is
    const xs = new Float32Array(40), ys = new Float32Array(40), qy = new Float32Array(40);
    let n = 0, sheds = 0, ghosts = 0;
    const life = dur + 260;
    st.paint(life, (p, t, age) => {
      const r = k.caster(), u = Math.min(1, age / dur), x = r?.x ?? k.x + f * c.distance * easeOut(u), y = r ? ctx.bodyY(r.y) : k.by;
      if (age <= dur + 40) {
        if (n === 0 || Math.abs(x - xs[n - 1]) > 4 || Math.abs(y - ys[n - 1]) > 4) {
          if (n === 40) { xs.copyWithin(0, 1); ys.copyWithin(0, 1); n--; }
          xs[n] = x; ys[n] = y; n++;
        }
      }
      if (n > 1) {
        const fade = age < dur ? 1 : 1 - (age - dur) / 260;
        for (let i = 0; i < 4; i++) {
          const off = (i - 1.5) * H * 0.62;
          for (let j = 0; j < n; j++) qy[j] = ys[j] + off + Math.sin(xs[j] * 0.06 + i * 2 + age * 0.012) * 3.2 * (1 - fade * 0.6);
          if (i === 1 || i === 2) p.paint().line(xs, qy, n, (v) => 7 * v * fade, (v) => 0.55 * v * fade, dark ? darken(s.primary, 0.65) : s.primary, s.primary, 0.2);
          p.add().line(xs, qy, n, (v) => (i % 3 ? 4 : 2.2) * v * fade, (v) => 0.75 * v * fade, s.primary, s.glow);
        }
      }
      if (u >= 1) return;
      if (sheds < Math.floor(u * (6 + k.tier))) { sheds++; shed(ctx, k.el, x - f * 6, y + rnd(-10, 14), (f > 0 ? Math.PI : 0) + rnd(-0.6, 0.6), s, 1, k.y, k.owner); trailBurst(ctx, k.skin.trail, x - f * 8, y + rnd(-10, 10), s, 1, k.owner, f > 0 ? Math.PI : 0); }
      const spr = r?.sprite;
      if (spr?.texture && ghosts <= u * 5) { ghosts++; ctx.p.emit({ frame: spr.frame.name, atlas: spr.texture.key, x: spr.x, y: spr.y, originY: spr.originY, flipX: spr.flipX, life: 240, scale: spr.scaleX, alpha: [0.5, 0], fadeOut: 1, tint: [lighten(s.primary, 0.3), s.primary], layer: 'behind', owner: k.owner }); }
    }, 'behind');
    if (k.el === 'fire' || k.el === 'ice' || k.el === 'nature' || k.el === 'lightning') for (let i = 1; i <= 3; i++) ctx.scene.time.delayedCall((dur * i) / 3, () => {
      const x = k.caster()?.x ?? k.x + (f * c.distance * i) / 3;
      groundMark(ctx, k.el, x - f * 8, k.y, 13, s, k.owner, 800); if (k.el === 'fire') flame(ctx, x - f * 8, k.y + 1, 16, 4.5, 420, s);
    });
    const rift = (x: number, y: number): void => st.paint(230, (p, t) => { const w = 1 - t, h = 32 * (0.6 + 0.4 * easeOut(t * 2)); p.paint().lens(x, y - h, x, y + h, 9 * w, darken(s.primary, 0.3), 0.85 * w); p.add().lens(x, y - h, x, y + h, 7 * w, s.glow, w); p.lens(x, y - h, x, y + h, 2.2 * w, 0xffffff, w); });
    if (blink) rift(k.x, k.by);
    ctx.scene.time.delayedCall(dur, () => {
      // braking: dust piles up ahead, the wind catches up
      const r = k.caster(), x = r?.x ?? k.x + f * c.distance, y = r ? ctx.feetY(r.y) : k.y;
      dust(ctx, x + f * 6, y, 4, 22, { dir: f, owner: k.owner });
      if (blink) rift(x, ctx.bodyY(y));
      if (c.damagePct > 0) matter(ctx, k.el, x + f * 10, y - 18, s, { power: 0.35 * k.pw, dir: f > 0 ? 0 : Math.PI, ground: y, owner: k.owner });
    });
  }

  // ------------------------------------------------------------------ buff / heal / transform
  private buff(k: Cast, c: BuffComp): void {
    const { ctx } = this, s = k.style, st = stage(ctx), pw = k.pw;
    const col = mix(s.primary, STAT_COLOR[c.stat], 0.55), hot = lighten(col, 0.45), feet = this.followFeet(k), at = (): Pt => feet() ?? { x: k.x, y: k.y };
    ctx.p.emit({ frame: 'decal', x: 0, y: 0, layer: 'ground', life: 800, scale: [0.2, 0.46 * pw], scaleEase: 'out', alpha: [0.8, 0], tint: col, blend: 'add', owner: k.owner, follow: at });
    ctx.p.emit({ frame: 'glow', x: 0, y: -22, layer: 'behind', life: 700, scale: [0.6, 1.1 * pw], scaleY: 1.5, alpha: [0.55, 0], tint: col, blend: 'add', owner: k.owner, follow: at });
    // two bands climb the body, passing behind it and in front of it
    for (let i = 0; i < 2; i++) for (const side of ['behind', 'front'] as const) st.paint(620, (p, t) => {
      const q = at(), h = easeOut(t * 1.25) * 1.25, w = 1 - t * t, f = side === 'front';
      p.add().ribbon(38, (u, z) => { const v = h - 0.62 + 0.62 * u, a = v * 9 + i * Math.PI; z.x = q.x + Math.cos(a) * 19 * pw; z.y = q.y - 2 - v * 48 + Math.sin(a) * 5; },
        (u) => 2.6 * pw * u * w + 0.1, (u) => { const v = h - 0.62 + 0.62 * u; return v > 0 && Math.sin(v * 9 + i * Math.PI) > 0 === f ? 0.9 * u * w : 0; }, col, hot, 0.1);
    }, side, i * 70);
    this.statSign(k, c.stat, at, col, hot);
    for (let i = 0; i < 6 + k.tier; i++) ctx.p.emit({ frame: pick(['p2', 'star4']), atlas: 'px', x: rnd(-17, 17), y: rnd(-36, 0), vy: rnd(-70, -28), life: rnd(500, 850), delay: rnd(0, 350), tint: [0xffffff, col], blend: 'add', owner: k.owner, follow: at, flicker: 0.3 });
    if (c.target === 'party') this.partyWave(k, col, 130);
  }

  /** What the buff is for, told by how the light moves around the body. */
  private statSign(k: Cast, stat: BuffComp['stat'], at: () => Pt, col: number, hot: number): void {
    const st = stage(this.ctx), pw = k.pw, f = k.facing;
    switch (stat) {
      case 'def': // plates close into a shield
        st.paint(720, (p, t) => {
          const q = at(), g = easeOut(t * 3), w = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1, y = q.y - 24, R = (52 - 22 * g) * pw;
          for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2, b = a + Math.PI / 3, x0 = q.x + Math.cos(a) * R, y0 = y + Math.sin(a) * R, x1 = q.x + Math.cos(b) * R, y1 = y + Math.sin(b) * R; p.add().tri(q.x, y, col, 0, x0, y0, col, 0.3 * w * g, x1, y1, col, 0.3 * w * g); p.lens(x0, y0, x1, y1, 1.7, hot, 0.95 * w * g); }
        });
        break;
      case 'speed': case 'jump': // air rushes past: along the legs, or straight up
        for (let i = 0; i < 6; i++) { const up = stat === 'jump', o = (i - 2.5) * 6; st.paint(300, (p, t) => { const q = at(), a = easeOut(t * 1.6) * 56, b = easeIn(t) * 56; if (up) p.add().lens(q.x + o, q.y - b, q.x + o, q.y - a, 2.2 * (1 - t), hot, 0.85 * (1 - t), 0.75); else p.add().lens(q.x + f * (30 - b), q.y - 14 + o, q.x + f * (30 - a), q.y - 14 + o, 2.2 * (1 - t), hot, 0.85 * (1 - t), 0.3); }, 'front', i * 55); }
        break;
      case 'crit': // one hard glint
        st.paint(420, (p, t) => { const q = at(), y = q.y - 50, g = Math.sin(Math.PI * Math.min(1, t * 1.15)), R = 24 * g * pw; p.add(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + t * 0.5, l = i % 2 ? R * 0.55 : R; p.lens(q.x, y, q.x + Math.cos(a) * l, y + Math.sin(a) * l, 2.6 * g, i % 2 ? col : 0xffffff, g, 0.15); } }, 'front', 120);
        break;
      case 'atk': // fury: spikes of light tear upward around the shoulders
        for (let i = 0; i < 7; i++) { const u = (i / 6) * 2 - 1; st.paint(380, (p, t) => { const q = at(), h = (44 - Math.abs(u) * 16) * pw * easeOut(t * 2.4), lift = easeIn(t) * 26, w = 1 - t, x = q.x + u * 21; p.paint().lens(x, q.y - 4 - lift, x + u * 9, q.y - 4 - lift - h, 4.2 * w, col, 0.7 * w, 0.25); p.add().lens(x, q.y - 4 - lift, x + u * 9, q.y - 4 - lift - h, 2.8 * w, hot, w, 0.25); }, Math.abs(u) < 0.5 ? 'behind' : 'front', Math.abs(u) * 70); }
        break;
      default: // regen, lifesteal, mana: strength seeps in from outside
        for (let i = 0; i < 6; i++) curl(this.ctx, () => { const q = at(); return { x: q.x, y: q.y - 22 }; }, 38 * pw, 3, 2.4, (i / 6) * Math.PI * 2, 2.4, 480, col, hot, { delay: 60 + i * 45, squash: 0.8 });
    }
  }

  /** A blessing rolls out over the floor to everyone nearby. */
  private partyWave(k: Cast, col: number, reach: number): void {
    const hot = lighten(col, 0.4);
    stage(this.ctx).paint(760, (p, t) => { const w = 1 - t; p.add(); for (let i = 0; i < 2; i++) { const r = reach * easeOut(t * 1.1 - i * 0.12); if (r > 0) p.oval(k.x, k.y, r, r * 0.22, (4 - i * 1.6) * w + 0.3, i ? hot : col, 0.85 * w, 38); } }, 'ground');
    for (let i = 0; i < 14; i++) { const u = (i / 13) * 2 - 1, x = k.x + u * reach * 0.9; stage(this.ctx).paint(420, (p, t) => { const h = 22 * Math.sin(Math.PI * Math.min(1, t * 1.1)); p.add().lens(x, k.y + 1, x + u * 4, k.y - h, 2.2 * (1 - t), hot, 0.85 * (1 - t), 0.2); }, 'front', Math.abs(u) * 300); }
  }

  private heal(k: Cast, c: HealComp): void {
    const { ctx } = this, s = k.style, st = stage(ctx), pw = k.pw;
    const col = mix(s.primary, 0x6aff8a, 0.55), hot = lighten(col, 0.55), feet = this.followFeet(k), at = (): Pt => feet() ?? { x: k.x, y: k.y };
    ctx.p.emit({ frame: 'glow', x: 0, y: -22, layer: 'behind', life: 900, scale: [0.6, 1.15 * pw], scaleY: 1.4, alpha: [0.6, 0], fadeIn: 0.12, tint: col, blend: 'add', owner: k.owner, follow: at });
    // a flower of light opens under the feet; what it holds drifts up through the body
    st.paint(820, (p, t) => {
      const q = at(), g = easeOut(t * 2.2), w = t > 0.5 ? 1 - (t - 0.5) / 0.5 : 1; p.add();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + t * 0.5, R = (i % 2 ? 24 : 36) * pw * g, c0 = Math.cos(a), d = Math.sin(a) * 0.28; p.lens(q.x + c0 * R * 0.2, q.y + d * R * 0.2, q.x + c0 * R, q.y + d * R, (i % 2 ? 3 : 4.2) * w, i % 2 ? hot : col, 0.8 * w, 0.6); }
    }, 'ground');
    for (let i = 0; i < 5; i++) curl(ctx, () => at(), 25 * pw, 7, 5 * (i % 2 ? 1 : -1), (i / 5) * Math.PI * 2, 2.6, 820, col, hot, { squash: 0.28, rise: 52, len: 0.4, delay: i * 80, layer: i % 2 ? 'behind' : 'front', alpha: 0.85 });
    for (let i = 0; i < 8 + k.tier; i++) {
      ctx.p.emit({ frame: i % 3 ? 'plus' : 'plusBig', atlas: 'px', x: rnd(-18, 18), y: rnd(-26, 4), vy: rnd(-55, -25), drag: 0.8, wobble: [3, 0.7], life: rnd(700, 1000), delay: 80 + i * 45,
        alpha: [1, 0.6], fadeIn: 0.15, tint: [0xe8ffe0, col], blend: 'add', owner: k.owner, follow: at });
    }
    ctx.styled(s, k.x, k.by, 4, { speed: 40, owner: k.owner, rise: 30 });
    if (c.target === 'party') this.partyWave(k, col, 140);
  }

  private transform(k: Cast, c: TransformComp): void {
    const { ctx } = this, s = k.style, st = stage(ctx);
    const sz = Math.max(1, Math.min(2.5, c.sizeMult)), R = 40 * sz;
    // everything is pulled into the body, the shell cracks, and the new shape throws it all back
    gather(ctx, k.el, () => ({ x: k.bx, y: k.by }), 62 * sz, 150, s, 1.7);
    ctx.scene.time.delayedCall(120, () => {
      pop(ctx, k.bx, k.by, s.primary, 26 * sz, k.owner);
      st.paint(420, (p, t) => { const g = easeOut(t * 1.5), w = 1 - t; for (let i = 0; i < 14; i++) { const a = k.skin.rot + (i / 14) * Math.PI * 2, l = R * (i % 2 ? 1 : 1.55) * g, x = k.bx + Math.cos(a) * l * t * 0.8, y = k.by + Math.sin(a) * l * t * 0.8; if (i % 2 === 0) p.paint().lens(x, y, k.bx + Math.cos(a) * l, k.by + Math.sin(a) * l, 6 * w, s.primary, 0.75 * w, 0.4); p.add().lens(x, y, k.bx + Math.cos(a) * l, k.by + Math.sin(a) * l, 3.6 * w, s.glow, w, 0.4); } });
      st.paint(460, (p, t) => { const r = R * 1.7 * easeOut(t * 1.2), w = 1 - t; p.add().oval(k.x, k.y, r, r * 0.24, 4.4 * w, s.glow, 0.9 * w, 34); }, 'ground');
      matter(ctx, k.el, k.bx, k.by + 8, s, { power: 1.05, ground: k.y, owner: k.owner });
      dust(ctx, k.x, k.y, 8, 40 * sz, { owner: k.owner });
      ctx.styled(s, k.bx, k.by, 14, { speed: 180, owner: k.owner, life: 700 });
      if (k.mine) { ctx.screenFlash(s.glow, 0.1, 240); ctx.shake(4, 320); }
    });
    // ghost of the new form flickers in
    const key = visualTexture(ctx.scene, c.visual, s.primary, s.secondary);
    ctx.p.emit({ frame: visualFrame(ctx.scene, key), atlas: key, x: k.bx, y: k.by, delay: 90, life: 420, scale: [sz * 1.1, sz * 1.8], scaleEase: 'out', alpha: [0.5, 0], tint: lighten(s.glow, 0.4), blend: 'add', owner: k.owner });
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
    const cx = k.x + f * (30 + width / 2), gy = k.y, st = stage(ctx);
    // the floor splits along its length just as it gives way
    if (c.shape !== 'platform') st.paint(520, (p, t) => { const g = easeOut(t * 4), w = 1 - t, h = width * 0.62 * g; p.paint().lens(cx - h, gy, cx + h, gy, 3.4 * w + 0.5, 0x1c130c, 0.85 * w); p.add().lens(cx - h, gy, cx + h, gy, 5 * w, s.glow, 0.9 * w); }, 'ground');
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
        dust(ctx, x, gy, 2, 15, { owner: k.owner });
for (let i = 0; i < 4; i++) st.chunk({ frame: pick(['chip', 'chip', 'dust']), x: x + rnd(-tw / 2, tw / 2), y: y - 2, vx: rnd(-90, 90), vy: rnd(-210, -80), floor: gy + rnd(0, 3), life: rnd(600, 950), scale: rnd(0.9, 1.9), tint: pick([0x9a8a6a, 0x6a5a40, s.primary]) });
      });
      pieces.push({ img, baseX: x, sway, phase: rnd(0, 6) });
    };
    switch (c.shape) {
      case 'wall': {
        const h = 52, sx = Math.max(0.8, Math.min(3, (width * 0.35) / tw));
        add(cx, gy + 2, sx, h / th, 0, 0);
        dust(ctx, cx, gy, 6, 34, { owner: k.owner });
        matter(ctx, k.el, cx, gy - 10, s, { power: 0.5 * k.pw, ground: gy, owner: k.owner });
        if (k.mine) ctx.shake(3, 220);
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
        if (k.mine) ctx.shake(2, 260);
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
          dust(ctx, p.baseX, o.y, 1, 14);
          for (let j = 0; j < 4; j++) stage(ctx).chunk({ frame: 'chip', x: p.baseX + rnd(-7, 7), y: o.y - rnd(6, 38), vx: rnd(-50, 50), vy: rnd(-70, 0), floor: o.y + rnd(0, 3), life: rnd(550, 900), scale: rnd(1, 2), tint: pick([darken(o.style.primary, 0.3), o.style.primary, 0x7a6a50]) });
        }
        this.terrain.splice(i, 1);
      }
    }
  }

  clear(): void {
    this.spells.clear();
    for (const o of this.terrain) for (const p of o.pieces) p.img.destroy();
    this.terrain = [];
  }
}

