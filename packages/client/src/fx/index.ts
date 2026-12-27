// ============================================================================
// FX engine (T9). Implements FxApi from ../contracts.
//
// Wiring (T6):
//   fx.attach(scene, id => ({ x, y, facing, sprite?, boss? }))   // y = feet by default
//   fx.useAudio(audio); fx.setLocalPlayer(myId);                 // optional extras
//   fx.setGroundProbe((x, y) => groundY | undefined);            // optional, for rain splashes
//   every frame:  fx.update(time, deltaMs)
//   on snapshot:  fx.syncProjectiles(list, alpha) / syncSummons / syncZones
// Depth bands: see FX_DEPTH (entities should sit between 10 and 50).
// ============================================================================
import Phaser from 'phaser';
import type { DamageEvent, ProjectileSnap, Rank, S2C, SummonSnap, WorldEventSnap, ZoneSnap } from '@fate/shared';
import type { ArtApi, AudioApi, FxApi } from '../contracts';
import type { Facing, SpellFoe } from '@fate/shared';
import { ensureFxTextures } from './textures';
import { Particles, FX_DEPTH } from './particles';
import { FxCtx, type EntityRef, type FxConfig } from './kit';
import { Feel, stage } from './feel';
import { DamageNumbers } from './numbers';
import { SkillFx } from './skills';
import { EntityFx } from './entities';
import { WeatherFx } from './weather';
import { AuraFx } from './aura';
import { damageEvent, death, levelUp } from './moments';
import { setArtProvider } from './visuals';
import { bolt, impactFx, type SkinnedStyle } from './signature';

export { FX_DEPTH };
export type { EntityRef, FxConfig };

const RANK_ORDER: readonly Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];

class FxEngine implements FxApi {
  private ctx: FxCtx | null = null;
  private feel: Feel | null = null;
  private numbers: DamageNumbers | null = null;
  private skills: SkillFx | null = null;
  private ents: EntityFx | null = null;
  private weather: WeatherFx | null = null;
  private auras: AuraFx | null = null;
  private pending: { audio: AudioApi | null; local: string | null; ground: FxCtx['groundAt']; config: Partial<FxConfig>; offset: number } = { audio: null, local: null, ground: null, config: {}, offset: 0 };
  /** Rank (0 = E .. 5 = S) of every sprite that was given a rank aura: skills scale with it. */
  private tiers = new WeakMap<Phaser.GameObjects.Sprite, number>();
  /** When each target last got a full hit star. */
  private lastStruck = new Map<string, number>();
  private lastHitStop = 0;
  private lastFlash = 0;
  private lastHurt = 0;
  private lastSig = new Map<string, number>();
  private chainTail = new Map<string, { x: number; y: number; at: number }>();

  attach(scene: Phaser.Scene, resolveEntity: (id: string) => { x: number; y: number; facing: Facing } | undefined): void {
    this.detach();
    ensureFxTextures(scene);
    const p = new Particles(scene);
    const ctx = new FxCtx(scene, p, resolveEntity as (id: string) => EntityRef | undefined);
    ctx.audio = this.pending.audio; ctx.localId = this.pending.local; ctx.groundAt = this.pending.ground; ctx.clockOffset = this.pending.offset;
    Object.assign(ctx.config, this.pending.config);
    const feel = new Feel(scene, () => ctx.config.shake);
    ctx.shake = (px, ms) => feel.shake(px, ms, 'y'); // slams and landings: a vertical thump
    this.ctx = ctx;
    this.feel = feel;
    this.numbers = new DamageNumbers(scene, p.layers.numbers, p.layers.screen);
    this.skills = new SkillFx(ctx, (s) => this.numbers?.spawn(s), (spr) => (spr ? this.tiers.get(spr) ?? 2 : 2));
    if (this.foes) this.skills.spells.foes = this.foes;
    this.ents = new EntityFx(ctx);
    this.weather = new WeatherFx(ctx);
    this.auras = new AuraFx(ctx);
    scene.events.once('shutdown', () => this.detach());
    scene.events.once('destroy', () => this.detach());
  }

  /** Tear everything down (called automatically on scene shutdown). */
  detach(): void {
    if (!this.ctx) return;
    this.restoreFlashes(true);
    this.feel?.reset();
    this.ents?.clear(); this.skills?.clear(); this.auras?.clear(); this.weather?.clear(); this.numbers?.clear();
    stage(this.ctx).destroy();
    this.ctx.p.destroy();
    this.ctx = null; this.feel = null; this.numbers = null; this.skills = null; this.ents = null; this.weather = null; this.auras = null;
  }

  // ------------------------------------------------------------------ optional wiring (beyond FxApi)
  useAudio(audio: AudioApi | null): void { this.pending.audio = audio; if (this.ctx) this.ctx.audio = audio; }
  useArt(art: ArtApi | null): void { setArtProvider(art); }
  setLocalPlayer(id: string | null): void { this.pending.local = id; if (this.ctx) this.ctx.localId = id; }
  setGroundProbe(fn: ((x: number, y: number) => number | undefined) | null): void { this.pending.ground = fn; if (this.ctx) this.ctx.groundAt = fn; }
  setServerClockOffset(ms: number): void { this.pending.offset = ms; if (this.ctx) this.ctx.clockOffset = ms; }
  /** Foes in sight (feet, size): some invented attacks end on the first one they touch. */
  setFoes(fn: () => readonly SpellFoe[]): void { this.foes = fn; if (this.skills) this.skills.spells.foes = fn; }
  private foes: (() => readonly SpellFoe[]) | null = null;
  configure(c: Partial<FxConfig>): void { Object.assign(this.pending.config, c); if (this.ctx) Object.assign(this.ctx.config, c); }
  /** Current FX time scale (≈0 during hit-stop). Core may scale its own interpolation with it. */
  get timeScale(): number { return this.feel?.timeScale ?? 1; }
  get particleCount(): number { return this.ctx?.p.count ?? 0; }

  // ------------------------------------------------------------------ FxApi
  playSkill(msg: Extract<S2C, { t: 'skillFx' }>): void { this.skills?.play(msg); }
  syncProjectiles(list: ProjectileSnap[], alpha: number): void { this.ents?.syncProjectiles(list, alpha); }
  syncSummons(list: SummonSnap[], alpha: number): void { this.ents?.syncSummons(list, alpha); }
  syncZones(list: ZoneSnap[]): void { this.ents?.syncZones(list); }

  damage(events: DamageEvent[]): void {
    const ctx = this.ctx, numbers = this.numbers;
    if (!ctx || !numbers) return;
    let stop = 0, shake = 0, flash = 0, hurt = false;
    const now0 = performance.now();
    if (this.lastSig.size > 400) this.lastSig.clear();
    if (this.chainTail.size > 200) this.chainTail.clear();
    const chains = new Map<string, { x: number; y: number }[]>();
    for (const e of events) {
      const ref = ctx.resolve(e.targetId);
      const boss = !!ref?.boss;
      const mine = !ctx.localId || e.sourceId === ctx.localId;
      const onMe = !!ctx.localId && e.targetId === ctx.localId;
      // numbers float from above the head
      const h = ref?.height ?? ctx.config.bodyHeight;
      const headY = ref ? ctx.bodyY(ref.y, h) - h * 0.5 - 6 : e.y - 26;
      const x = ref?.x ?? e.x;
      const striker = e.heal ? undefined : ctx.resolve(e.sourceId);
      const kind = e.heal ? 'heal' : e.amount <= 0 ? 'miss' : onMe ? 'hurt' : e.crit ? 'crit' : 'normal';
      const text = kind === 'miss' ? 'MISS' : (e.heal ? '+' : '') + Math.round(Math.abs(e.amount)).toString();
      numbers.spawn({ x, y: headY, targetId: e.targetId, text, kind, element: e.element, status: e.status, big: boss && e.crit, push: striker && Math.abs(x - striker.x) > 4 ? Math.sign(x - striker.x) : 0 });
      if (e.amount > 0) {
        // the blow has a direction: sparks, debris and the camera kick all follow it
        const gap = striker ? x - striker.x : 0;
        const dir = Math.abs(gap) > 4 ? (gap > 0 ? -0.12 : Math.PI + 0.12) : undefined;
        const struck = this.lastStruck.get(e.targetId) ?? -1e9, fresh = now0 - struck > 110, person = !!ref?.sprite && this.tiers.has(ref.sprite);
        if (this.lastStruck.size > 400) this.lastStruck.clear();
        // blows landing together share one star; on a player it sits at the edge the blow came from, clear of the face
        const edge = person && dir !== undefined ? (gap > 0 ? -13 : 13) : 0;
        if (fresh || e.heal || e.crit) { this.lastStruck.set(e.targetId, now0); damageEvent(ctx, person ? { ...e, x: x + edge, y: ctx.bodyY(ref!.y, h) + 6 } : e, boss, dir, person); }
        else ctx.sparks(e.x, e.y, 0xffffff, 3, 200, dir === undefined ? {} : { dir, spread: 1.4 });
        // the skill's own signature hit spark (small), and chain-lightning links between its targets
        const st = ctx.ownerStyles.get(e.sourceId) as SkinnedStyle | undefined;
        if (!e.heal && st?.skin && now0 - (st.castAt ?? 0) < 4000) {
          const hy = ref ? ctx.bodyY(ref.y, h) : e.y;
          const last = this.lastSig.get(e.targetId) ?? -1e9;
          if (now0 - last > 90) { this.lastSig.set(e.targetId, now0); impactFx(ctx, st.skin.impact, x + edge, hy + (edge ? 6 : 0), st, st.skin, { owner: e.sourceId, power: (e.crit ? 0.6 : 0.32) * (person ? 0.5 : 1), dir, spark: true }); }
          if (st.skin.motion === 'chain') { const l = chains.get(e.sourceId) ?? []; l.push({ x, y: hy }); chains.set(e.sourceId, l); }
        }
        if (!e.heal) this.hitFlash(ref, person); // heals glow green (impact), they must not blank the sprite white
        if (!e.heal && (mine || onMe)) {
          // heavier skills hold the blow a little longer
          const heft = mine && st ? Math.max(0.85, Math.min(1.35, st.power ?? 1)) * (st.ultimate ? 1.15 : 1) : 1;
          stop = Math.max(stop, (e.crit ? 90 : boss ? 58 : 42) * heft);
          shake = Math.max(shake, (onMe ? 3 : e.crit ? (boss ? 5 : 3.5) : boss ? 2 : 1.2) * Math.min(1.2, heft));
          if (e.crit) flash = Math.max(flash, boss ? 0.14 : 0.07);
        }
        hurt ||= onMe && !e.heal;
      }
    }
    for (const [src, pts] of chains) {
      const st = ctx.ownerStyles.get(src) as SkinnedStyle;
      const prev = this.chainTail.get(src);
      let from: { x: number; y: number } | undefined = prev && now0 - prev.at < 450 ? prev : undefined;
      if (!from) { const c = ctx.resolve(src); if (c) from = { x: c.x + (c.facing >= 0 ? 10 : -10), y: ctx.bodyY(c.y) - 3 }; }
      pts.sort((a, b) => (from ? Math.abs(a.x - from.x) - Math.abs(b.x - from.x) : 0));
      for (const p of pts) { if (from && Math.hypot(p.x - from.x, p.y - from.y) < 360) bolt(ctx, from.x, from.y, p.x, p.y, st.glow, 220, 1.6, { owner: src }); from = p; }
      const tail = pts[pts.length - 1];
      this.chainTail.set(src, { x: tail.x, y: tail.y, at: now0 });
    }
    // throttle hit-stop so rapid multi-hits don't feel like lag
    const now = performance.now();
    if (stop > 0 && now - this.lastHitStop > 110) { this.feel?.hitStop(stop); this.lastHitStop = now; }
    if (shake > 0) this.feel?.shake(shake, shake > 3 ? 260 : 160, 'x');
    if (flash > 0 && now - this.lastFlash > 450) { ctx.screenFlash(0xffffff, flash, 120); this.lastFlash = now; }
    if (hurt && now - this.lastHurt > 300) { ctx.screenVignette(0xc01028, 0.38, 420); this.lastHurt = now; }
  }

  /** Sprites currently flashed white, with the tint to restore (real-time, immune to hit-stop). */
  private flashing = new Map<Phaser.GameObjects.Sprite, { tl: number; tr: number; bl: number; br: number; tinted: boolean; until: number }>();

  private lastFlashed = new WeakMap<Phaser.GameObjects.Sprite, number>();

  /** Brief white flash on the hit sprite; restores whatever tint the owner had set. */
  private hitFlash(ref: EntityRef | undefined, person: boolean): void {
    const spr = ref?.sprite;
    if (!spr || !this.ctx || !spr.active) return;
    const now = performance.now();
    let st = this.flashing.get(spr);
    // rapid multi-hits would strobe the sprite solid white: at most one flash per ~150 ms per target
    if (!st && now - (this.lastFlashed.get(spr) ?? -1e9) < 150) return;
    if (!st) {
      // A fill-tint is itself a flash (ours or the owner's): never capture it as the "real" tint,
      // or the sprite would be restored to solid white and stay that way.
      const tinted = spr.isTinted && !spr.tintFill;
      st = { tl: spr.tintTopLeft, tr: spr.tintTopRight, bl: spr.tintBottomLeft, br: spr.tintBottomRight, tinted, until: 0 };
      this.flashing.set(spr, st);
    }
    st.until = now + (person ? 90 : 40);
    this.lastFlashed.set(spr, now);
    // a player flushes red so the face still reads; monsters blink white
    if (person) { spr.tintFill = false; spr.setTint(0xffb8ac); } else spr.setTintFill(0xffffff);
  }

  private restoreFlashes(force = false): void {
    if (!this.flashing.size) return;
    const now = performance.now();
    for (const [spr, st] of this.flashing) {
      if (!force && now < st.until) continue;
      this.flashing.delete(spr);
      if (!spr.active) continue;
      spr.tintFill = false;
      if (st.tinted) spr.setTint(st.tl, st.tr, st.bl, st.br); else spr.clearTint();
    }
  }

  death(x: number, y: number, color: string): void { if (this.ctx) death(this.ctx, x, y, color); }

  levelUp(x: number, y: number, label = true): void {
    if (this.ctx && this.numbers) { const n = this.numbers; levelUp(this.ctx, x, y, { spawn: (s) => n.spawn(s) }, label); }
  }

  rankAura(target: Phaser.GameObjects.Sprite, rank: Rank, rankPower: number, color: string): () => void {
    this.tiers.set(target, Math.max(0, RANK_ORDER.indexOf(rank)));
    return this.auras?.add(target, rank, rankPower, color) ?? (() => {});
  }

  worldEvent(evt: WorldEventSnap | null, phase: 'omen' | 'start' | 'end'): void { this.weather?.set(evt, phase); }
  hitStop(ms: number): void { this.feel?.hitStop(ms); }
  shake(intensity: number, ms: number): void { this.feel?.shake(intensity, ms); }

  update(_time: number, dt: number): void {
    if (!this.ctx || !this.feel) return;
    const d = Math.min(dt, 50);
    this.feel.update();
    this.restoreFlashes();
    const scaled = d * this.feel.timeScale;
    this.ctx.p.update(scaled);
    this.numbers?.update(d); // numbers keep moving through hit-stop: they read better that way
    this.skills?.update(scaled);
    this.skills?.spells.update(d); // keeps time with the server, which deals the blows
    stage(this.ctx).update(scaled);
    this.ents?.update(d);
    this.weather?.update(d);
    this.auras?.update(scaled);
  }
}

export type { FxEngine };
export const fx = new FxEngine();
export default fx;
