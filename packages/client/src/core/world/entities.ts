// ============================================================================
// World entities: render-side objects for players, mobs, NPCs and drops.
// Sprites are top-level game objects (not in containers) so FX attached to
// them (rank auras) see true world coordinates. Origin is (0.5, 1): x/y are
// the feet, matching the physics convention (x = hitbox center, y = feet).
// ============================================================================
import Phaser from 'phaser';
import type { AnimState, DropSnap, Facing, ItemDef, MobDef, MobSnap, NpcDef, PlayerSnap, Rank, VisualBase } from '@fate/shared';
import type { ArtApi, CharacterLook, FxApi } from '../../contracts';
import type { NameGenome } from '@fate/shared';
import { snap, textResolution } from '../display';
import { FONT_LABEL, HpBar, Nameplate, hex } from './nameplate';
import { lootTexture } from './loot';
import { SampleTrack } from './interp';
import { BodyMotion, clamp, type MotionInput } from './motion';
import { GroundShadow } from './shadow';

export const FEET_MARGIN = 3;
export const DEPTH = { npc: 180, drop: 190, mob: 200, player: 220, self: 240, shadow: 170 } as const;

const ONE_SHOT: ReadonlySet<string> = new Set(['attack', 'cast', 'hit', 'dead', 'jump', 'fall']);
/** Anims during which a change of facing plays as a turn. */
const FREE_TURN: ReadonlySet<string> = new Set(['idle', 'walk', 'jump', 'fall']);
/** Skill caster pose anims added by the character sheet (`<sheet>:pose:<id>`), e.g. 'pose:kick'. */
export type SkillPoseAnim = `pose:${string}`;
export type BodyAnim = AnimState | SkillPoseAnim;

/** What the scene knows about an actor's movement this frame. Reused between calls; never kept. */
export interface FrameInfo extends MotionInput {
  now: number;
  /** Real milliseconds, for UI-like easing. */
  dt: number;
  /** Milliseconds on the FX clock (about 0 during hit-stop), for body motion. */
  motionDt: number;
  /** Surface under the feet: the shadow lies there. */
  groundY: number;
}

/** World px travelled between two footfalls. */
const STRIDE = 27;
/** Farther than this in one frame is a teleport, not movement. */
const JUMP_CUT = 160;

/** Shared sprite/anim/shadow handling. */
abstract class Actor {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: GroundShadow;
  readonly motion = new BodyMotion();
  readonly plate: Nameplate;
  readonly track = new SampleTrack();
  protected textureKey = '';
  protected anim: AnimState | SkillPoseAnim | '' = '';
  facing: Facing = 1;
  /** Rendered feet position (after interpolation / prediction). */
  x = 0;
  y = 0;
  /** Removal in progress (death fade). */
  leaving = false;
  private flashUntil = 0;
  /** Spawn fade-in start (scene time); 0 = fully visible. */
  bornAt = 0;
  /** Despawn fade-out start for players leaving the map. */
  goneAt = 0;
  protected fadeAlpha = 1;
  /** Rendered velocity (px/s), for remote actors whose real one we only know at snapshot rate. */
  readonly seen = { vx: 0, vy: 0 };
  private seenX = NaN;
  private seenY = NaN;
  private stride = 0;
  /** A foot came down this frame. */
  stepped = false;

  constructor(protected scene: Phaser.Scene, protected art: ArtApi, depth: number) {
    this.shadow = new GroundShadow(scene, DEPTH.shadow);
    this.sprite = scene.add.sprite(0, 0, '__DEFAULT').setOrigin(0.5, 1).setDepth(depth);
    this.plate = new Nameplate(scene, art);
  }

  protected setTexture(key: string, shadowW: number): void {
    if (key === this.textureKey) return;
    this.textureKey = key;
    this.anim = '';
    this.sprite.setTexture(key, 0);
    // Art convention (T7): feet stand FEET_MARGIN px above the frame bottom (room for squash/shadow).
    const h = this.sprite.frame.height || 64;
    this.sprite.setOrigin(0.5, (h - FEET_MARGIN) / h);
    this.shadow.setWidth(shadowW);
  }

  /** Does this actor's current sheet have the anim (feature detection for optional sheet anims)? */
  hasAnim(state: BodyAnim): boolean {
    return !!this.textureKey && this.scene.anims.exists(`${this.textureKey}:${state}`);
  }

  /** Duration of a one-shot sheet anim in ms (0 when missing). */
  animDuration(state: BodyAnim): number {
    const a = this.scene.anims.get(`${this.textureKey}:${state}`);
    return a ? (a.frames.length / Math.max(1, a.frameRate)) * 1000 : 0;
  }

  playAnim(state: BodyAnim): void {
    if (!this.textureKey) return;
    if (state === this.anim && this.sprite.anims.isPlaying) return;
    if (state === this.anim && (ONE_SHOT.has(state) || state.startsWith('pose:'))) return;
    const key = `${this.textureKey}:${state}`;
    const fallback = `${this.textureKey}:idle`;
    const anims = this.scene.anims;
    const chosen = anims.exists(key) ? key : anims.exists(fallback) ? fallback : null;
    this.anim = state;
    if (chosen) this.sprite.play(chosen, true);
  }

  flash(now: number): void {
    this.flashUntil = now + 70;
    this.sprite.setTintFill(0xffffff);
  }

  /** Track the rendered velocity. Call once per frame after x/y are set, with real time. */
  observe(dtMs: number): void {
    const dx = this.x - this.seenX, dy = this.y - this.seenY;
    this.seenX = this.x; this.seenY = this.y;
    if (dtMs <= 0) return;
    if (!(Math.abs(dx) < JUMP_CUT && Math.abs(dy) < JUMP_CUT)) { // also the first frame (NaN)
      this.seen.vx = this.seen.vy = 0;
      this.motion.reset();
      return;
    }
    const k = 1 - Math.exp(-dtMs / 35);
    this.seen.vx += ((dx * 1000) / dtMs - this.seen.vx) * k;
    this.seen.vy += ((dy * 1000) / dtMs - this.seen.vy) * k;
  }

  /** Common per-frame placement: position, body motion, fades and the shadow. */
  protected place(f: FrameInfo, snapTurn: boolean, liftY = 0): void {
    const { now } = f;
    const m = this.motion;
    m.update(f.motionDt, this.facing, snapTurn, f);
    this.stepped = false;
    if (f.grounded && !f.held && Math.abs(f.vx) > 60) {
      this.stride += (Math.abs(f.vx) * f.dt) / 1000;
      if (this.stride >= STRIDE) { this.stride %= STRIDE; this.stepped = true; }
    } else this.stride = STRIDE * 0.6; // the first step comes quickly
    const x = snap(this.x + m.offsetX);
    const y = snap(this.y);
    this.sprite.setPosition(x, snap(this.y - liftY)).setFlipX(m.flip).setScale(m.scaleX, m.scaleY).setRotation(m.rotation);
    if (this.flashUntil && now >= this.flashUntil) { this.flashUntil = 0; this.sprite.clearTint(); }
    const fadeIn = this.bornAt ? Math.min(1, (now - this.bornAt) / 260) : 1;
    const fadeOut = this.goneAt ? Math.max(0, 1 - (now - this.goneAt) / 300) : 1;
    const a = fadeIn * fadeOut;
    if (a < 1 || this.bornAt || this.goneAt) {
      this.sprite.setAlpha(a);
      if (fadeIn >= 1 && !this.goneAt) this.bornAt = 0;
    }
    const standing = f.grounded && !f.held;
    this.shadow.place(x, standing ? y : f.groundY, (standing ? 0 : f.groundY - y) + liftY, 1 + (1 - m.scaleY) * 0.9, a);
    this.fadeAlpha = a;
  }

  /** True once a leaving entity has fully faded. */
  faded(now: number): boolean { return this.goneAt > 0 && now - this.goneAt >= 300; }

  setResolution(z: number): void { this.plate.setResolution(z); }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.plate.destroy();
  }
}

// ---------------------------------------------------------------------------

export interface PlayerLookSource { genome: Pick<NameGenome, 'appearance' | 'palette' | 'elements' | 'flags'> }

export class PlayerEntity extends Actor {
  snap: PlayerSnap;
  readonly hp: HpBar;
  private lookSig = '';
  private auraDispose: (() => void) | null = null;
  private auraSig = '';
  glow = '#ffffff';
  primary = '#ffffff';
  glowTint = 0xffffff;
  /** Afterimage bookkeeping (WorldScene.groundFx): last position and distance since the last ghost. */
  trailX = 0;
  trailY = 0;
  trailGap = 0;
  transformed: VisualBase | null = null;
  /** Local-only anim override (prediction of attack/cast/hit) until this time. */
  overrideAnim: BodyAnim | null = null;
  overrideUntil = 0;

  /** Rank aura sheet from the art module (B/A/S), drawn behind the body. */
  private auraSprite: Phaser.GameObjects.Sprite | null = null;

  constructor(
    scene: Phaser.Scene, art: ArtApi, private fx: FxApi, snapshot: PlayerSnap, readonly isSelf: boolean,
    private auraKeyFor?: (characterKey: string) => string | null,
  ) {
    super(scene, art, isSelf ? DEPTH.self : DEPTH.player);
    this.snap = snapshot;
    this.x = snapshot.x; this.y = snapshot.y; this.facing = snapshot.facing;
    this.hp = new HpBar(scene, 26, false, isSelf ? 0x52d273 : 0xe8484a);
    this.sprite.setInteractive(new Phaser.Geom.Rectangle(12, 18, 24, 46), Phaser.Geom.Rectangle.Contains);
    if (this.sprite.input) this.sprite.input.cursor = 'pointer';
  }

  /** (Re)build the character texture when look or rank changes. */
  applyLook(genome: PlayerLookSource['genome'], rank: Rank, rankPower: number): void {
    const sig = `${rank}|${rankPower}|${genome.palette.primary}|${genome.palette.hair}|${JSON.stringify(genome.appearance)}`;
    this.glow = genome.palette.glow;
    this.glowTint = Phaser.Display.Color.HexStringToColor(this.glow).color;
    this.primary = genome.palette.primary;
    if (sig === this.lookSig && !this.transformed) return;
    this.lookSig = sig;
    const look: CharacterLook = { appearance: genome.appearance, palette: genome.palette, elements: genome.elements, rank, rankPower, flags: genome.flags };
    if (!this.transformed) this.setTexture(this.art.ensureCharacter(this.scene, look), 18);
    this.refreshAura(rank, rankPower);
    this.refreshAuraSprite();
  }

  private refreshAuraSprite(): void {
    const ak = this.textureKey && this.auraKeyFor ? this.auraKeyFor(this.textureKey) : null;
    const anim = `${this.textureKey}:aura`;
    if (!ak || !this.scene.anims.exists(anim)) { this.auraSprite?.destroy(); this.auraSprite = null; return; }
    if (!this.auraSprite) {
      this.auraSprite = this.scene.add.sprite(0, 0, ak, 0).setDepth(this.sprite.depth - 1).setBlendMode(Phaser.BlendModes.ADD);
    }
    const h = this.auraSprite.setTexture(ak, 0).frame.height || 64;
    this.auraSprite.setOrigin(0.5, (h - FEET_MARGIN) / h);
    this.auraSprite.play(anim, true);
  }

  private refreshAura(rank: Rank, rankPower: number): void {
    const sig = `${rank}|${rankPower}|${this.glow}|${this.textureKey}`;
    if (sig === this.auraSig) return;
    this.auraSig = sig;
    this.auraDispose?.();
    this.auraDispose = null;
    try { this.auraDispose = this.fx.rankAura(this.sprite, rank, rankPower, this.glow); } catch { /* fx optional */ }
  }

  setTransform(visual: VisualBase | null): void {
    this.transformed = visual;
    if (visual) {
      this.setTexture(this.art.ensureVisual(this.scene, visual, this.primary, this.glow), 22);
      const loop = `${this.textureKey}:loop`;
      if (this.scene.anims.exists(loop)) this.sprite.play(loop, true);
    } else {
      this.lookSig = '';
      this.textureKey = '';
    }
  }

  updatePlate(): void {
    const s = this.snap;
    this.plate.set({ kind: this.isSelf ? 'self' : 'player', name: s.name, rank: s.rank, title: s.jobTitle, clan: s.clan, court: s.courtTitle, staff: s.staff, outlaw: s.outlaw });
  }

  playAnim(state: BodyAnim): void {
    // Put the body behind a new swing or skill; the sheet does the arms.
    if (state !== this.anim && (state === 'attack' || state.startsWith('pose:'))) this.motion.lunge(this.facing, 1, 0);
    super.playAnim(state);
  }

  render(f: FrameInfo, anim: BodyAnim): void {
    const { now } = f;
    if (this.transformed) {
      if (!this.sprite.anims.isPlaying) { const loop = `${this.textureKey}:loop`; if (this.scene.anims.exists(loop)) this.sprite.play(loop, true); }
    } else {
      this.playAnim(anim);
    }
    const dead = anim === 'dead';
    // Actions must face their target at once; only free movement takes the time to turn.
    this.place(f, dead || (!FREE_TURN.has(anim) && !this.transformed));
    this.plate.visible = this.fadeAlpha > 0.35;
    if (this.auraSprite) {
      const b = this.sprite;
      this.auraSprite.setPosition(b.x, b.y).setFlipX(b.flipX).setScale(b.scaleX, b.scaleY).setRotation(b.rotation)
        .setVisible(!dead && !this.transformed).setAlpha(this.fadeAlpha);
    }
    this.hp.set(this.snap.hp, this.snap.maxHp, now);
    this.hp.update(this.x, this.y - 60, now, f.dt, dead);
  }

  destroy(): void {
    this.auraDispose?.();
    this.auraSprite?.destroy();
    this.hp.destroy();
    super.destroy();
  }
}

// ---------------------------------------------------------------------------

const FLYING: ReadonlySet<string> = new Set(['bat', 'spirit', 'dragon']);
const DEATH_MS = 650;

export class MobEntity extends Actor {
  snap: MobSnap;
  readonly hp: HpBar;
  readonly def: MobDef | undefined;
  private height = 32;
  private dying = false;
  /** Death progress in ms on the FX clock, so the kill's hit-stop holds the last blow. */
  private deadT = 0;
  private lastPush: Facing = 1;
  readonly flying: boolean;
  get bodyHeight(): number { return Math.max(12, Math.round(this.height * 0.7)); }

  constructor(scene: Phaser.Scene, art: ArtApi, snapshot: MobSnap, def: MobDef | undefined) {
    super(scene, art, DEPTH.mob);
    this.snap = snapshot;
    this.def = def;
    this.flying = !!def && FLYING.has(def.look.shape);
    this.x = snapshot.x; this.y = snapshot.y; this.facing = snapshot.facing;
    this.hp = new HpBar(scene, def?.boss ? 48 : 28, !!def?.boss, 0xe8484a);
    if (def) {
      const key = art.ensureMob(scene, def);
      const frame = scene.textures.getFrame(key);
      // mob frames include an animation margin; the art module publishes the resting body size
      const body = (scene.textures.get(key)?.customData as { body?: [number, number] } | undefined)?.body;
      this.height = body?.[1] ?? frame?.height ?? 32;
      this.motion.setMass(def.boss ? 3 : clamp(this.height / 44, 0.85, 2));
      this.setTexture(key, Math.max(14, Math.round((body?.[0] ?? frame?.width ?? 32) * 0.55)));
      this.plate.set({ kind: 'mob', name: def.name, level: def.level, color: def.boss ? '#ffb070' : '#e8e0d0' });
      this.sprite.setInteractive();
    }
    this.plate.visible = false;
  }

  get color(): string { return this.def?.look.palette.primary ?? '#c0c0c0'; }

  /** Struck from the other side of `dir`. */
  hit(dir: Facing, power: number): void {
    this.lastPush = dir;
    this.motion.hit(dir, power * 1.35, 4);
  }

  kill(): void {
    if (this.dying) return;
    this.dying = true;
    this.leaving = true;
    this.motion.bounce(-3.5);
    this.playAnim('dead');
  }

  playAnim(state: BodyAnim): void {
    if (state !== this.anim) {
      if (state === 'attack') this.motion.lunge(this.facing, 1.2, 6);
      else if (state === 'cast') this.motion.bounce(-2.4); // crouch: the wind-up reads before the blow
    }
    super.playAnim(state);
  }

  /** Returns false once the death fade has finished (caller destroys). */
  render(f: FrameInfo, showName: boolean): boolean {
    const { now } = f;
    const dead = this.dying;
    f.limp = dead;
    if (!dead) {
      this.playAnim(this.snap.anim);
      this.place(f, false);
    } else {
      this.deadT += f.motionDt;
      const k = Math.min(1, this.deadT / DEATH_MS);
      const light = !this.def?.boss;
      // Knocked off its feet: up and away from the blow, then gone with a small pop.
      const away = light ? this.lastPush * 26 * (1 - (1 - k) * (1 - k)) : 0;
      const hop = light ? Math.sin(Math.min(1, k / 0.6) * Math.PI) * 13 : 0;
      const baseX = this.x;
      this.x += away;
      this.place(f, true, hop);
      this.x = baseX;
      const pop = k < 0.55 ? 1 : k < 0.7 ? 1 + ((k - 0.55) / 0.15) * 0.14 : 1.14 * (1 - ((k - 0.7) / 0.3) * 0.75);
      const b = this.sprite;
      b.setScale(b.scaleX * pop, b.scaleY * pop).setAlpha(k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45);
      if (light) b.setRotation(b.rotation + this.lastPush * 0.35 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5));
      this.shadow.image.setAlpha(this.shadow.image.alpha * (1 - k));
      if (k >= 1) return false;
    }
    this.hp.set(dead ? 0 : this.snap.hp, this.snap.maxHp, now);
    this.hp.update(this.x, this.y - this.height - 6, now, f.dt, dead);
    this.plate.visible = !dead && (showName || !!this.def?.boss) && this.fadeAlpha > 0.35;
    return true;
  }

  destroy(): void { this.hp.destroy(); super.destroy(); }
}

// ---------------------------------------------------------------------------

const ROLE_MARK: Partial<Record<NpcDef['role'], { glyph: string; color: string }>> = {
  quest: { glyph: '!', color: '#ffd84a' },
  job: { glyph: '✦', color: '#9fd6ff' },
  shop: { glyph: '◆', color: '#7cf08a' },
  market: { glyph: '⚖', color: '#ffd84a' },
  bounty: { glyph: '☠', color: '#ff8a6a' },
  clan: { glyph: '⚑', color: '#c8a0ff' },
};

export class NpcEntity extends Actor {
  private mark: Phaser.GameObjects.Text | null = null;
  private t = Math.random() * 1000;

  constructor(scene: Phaser.Scene, art: ArtApi, readonly def: NpcDef, onClick: (npc: NpcDef) => void) {
    super(scene, art, DEPTH.npc);
    this.x = def.x; this.y = def.y;
    this.facing = -1;
    this.setTexture(art.ensureNpc(scene, def), 18);
    this.playAnim('idle');
    this.plate.set({ kind: 'npc', name: def.name, color: '#f4e4a8' });
    this.sprite.setInteractive(new Phaser.Geom.Rectangle(10, 14, 28, 50), Phaser.Geom.Rectangle.Contains);
    if (this.sprite.input) this.sprite.input.cursor = 'pointer';
    this.sprite.on('pointerover', () => { this.sprite.setTint(0xfff2c8); });
    this.sprite.on('pointerout', () => { this.sprite.clearTint(); });
    this.sprite.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.leftButtonDown()) onClick(def); });
    const m = ROLE_MARK[def.role];
    if (m) {
      this.mark = scene.add.text(0, 0, m.glyph, { fontFamily: FONT_LABEL, fontStyle: '700', fontSize: '12px', color: m.color, stroke: '#140e1c', strokeThickness: 3 })
        .setOrigin(0.5, 1).setDepth(DEPTH.npc + 1).setResolution(textResolution());
    }
  }

  /** NPCs turn to face the local player when nearby. */
  render(f: FrameInfo, playerX: number | null): void {
    this.t += f.dt;
    if (playerX !== null && Math.abs(playerX - this.x) < 140) this.facing = playerX < this.x ? -1 : 1;
    this.place(f, false);
    this.mark?.setPosition(snap(this.x), Math.round(this.y - 44 + Math.sin(this.t / 260) * 2)); // hovers just over the head, not over the platform above
  }

  setResolution(z: number): void { super.setResolution(z); this.mark?.setResolution(textResolution(z)); }
  destroy(): void { this.mark?.destroy(); super.destroy(); }
}

// ---------------------------------------------------------------------------

const RARITY_GLOW: Record<string, number> = { common: 0xffffff, uncommon: 0x6fd06f, rare: 0x4fa0f0, epic: 0xb070f0, legendary: 0xffb040 };

export class DropEntity {
  readonly sprite: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Ellipse;
  private born: number;
  private t = Math.random() * 1000;
  leaving = false;
  private leaveAt = 0;
  private leaveTo: { x: number; y: number } | null = null;

  constructor(scene: Phaser.Scene, readonly snap: DropSnap, def: ItemDef | undefined, now: number) {
    this.born = now;
    const glowC = snap.glyph ? 0xffd84a : RARITY_GLOW[def?.rarity ?? 'common'] ?? 0xffffff;
    this.glow = scene.add.ellipse(snap.x, snap.y - 1, 14, 4, glowC, 0.35).setDepth(DEPTH.drop - 1);
    const key = snap.glyph ? coinTexture(scene) : lootTexture(scene, def);
    this.sprite = scene.add.image(snap.x, snap.y, key).setOrigin(0.5, 1).setDepth(DEPTH.drop);
  }

  /** Fly to the picker and fade. */
  pickedBy(x: number, y: number, now: number): void {
    this.leaving = true; this.leaveAt = now; this.leaveTo = { x, y: y - 24 };
  }

  render(now: number, dtMs: number): boolean {
    this.t += dtMs;
    const age = now - this.born;
    let x = this.snap.x;
    let y = this.snap.y;
    if (age < 420) {
      // Pop out of the corpse in a little arc.
      const k = age / 420;
      y -= Math.sin(k * Math.PI) * 22;
      this.sprite.setAngle((1 - k) * 360);
    } else {
      this.sprite.setAngle(0);
      y -= 3 + Math.sin(this.t / 300) * 2;
    }
    if (this.leaving && this.leaveTo) {
      const k = Math.min(1, (now - this.leaveAt) / 220);
      x += (this.leaveTo.x - x) * k;
      y += (this.leaveTo.y - y) * k;
      this.sprite.setAlpha(1 - k);
      this.glow.setAlpha(0.35 * (1 - k));
      if (k >= 1) return false;
    } else {
      this.glow.setAlpha(0.25 + 0.15 * Math.sin(this.t / 300));
    }
    this.sprite.setPosition(snap(x), snap(y));
    this.glow.setPosition(snap(this.snap.x), Math.round(this.snap.y) - 1);
    return true;
  }

  destroy(): void { this.sprite.destroy(); this.glow.destroy(); }
}

function coinTexture(scene: Phaser.Scene): string {
  const key = 'core-coin';
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, 8, 8);
  const ctx = t?.getContext();
  if (t && ctx) {
    ctx.fillStyle = '#7a5410'; ctx.fillRect(1, 0, 6, 8); ctx.fillRect(0, 1, 8, 6);
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(1, 1, 6, 6);
    ctx.fillStyle = '#fff6b0'; ctx.fillRect(2, 1, 2, 2);
    ctx.fillStyle = '#c89020'; ctx.fillRect(4, 3, 1, 3);
    t.refresh();
  }
  return key;
}

export { hex };
