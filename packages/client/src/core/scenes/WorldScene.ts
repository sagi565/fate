// ============================================================================
// WorldScene — the live map.
//   • builds the map via art.buildMap, spawns NPC / mob / player / drop entities
//   • local player: fixed-step prediction (shared physics) + reconciliation
//   • remote players & mobs: 100 ms snapshot interpolation
//   • camera director, input → C2S, fx/audio forwarding, map transitions
// When there is no map yet (title / create / reveal, or server down) it shows
// the animated title backdrop behind the DOM UI.
// ============================================================================
import { spellById } from '@fate/shared';
import Phaser from 'phaser';
import type { AnimState, CharacterState, Facing, MapDef, MobDef, NpcDef, PlayerSnap, Portal, S2C, SkillDef } from '@fate/shared';
import { RANK_INDEX, VIEW_H, VIEW_W, isFree, physAnim, surfaceBelow, swingMs } from '@fate/shared';
import { paramsFor } from '../physics';
import type { ClientState } from '../../contracts';
import { useContext, type GameContext } from '../context';
import { display, onDisplayChange, textResolution } from '../display';
import { lastMapEnter, type MapEnter } from '../session';
import { Backdrop } from '../world/backdrop';
import { CameraDirector, pinToScreen } from '../world/camera';
import { Dust } from '../world/dust';
import { BondFx } from '../world/bondFx';
import { DropEntity, MobEntity, NpcEntity, PlayerEntity, type BodyAnim, type FrameInfo } from '../world/entities';
import { poseAnimFor } from '../../fx/style';
import { Keyboard, type Action } from '../world/input';
import { keymap, refOf, slotOf, type Bind } from '../keymap';
import { SnapshotClock } from '../world/interp';
import { Predictor } from '../world/prediction';
import { Soundscape } from '../world/soundscape';
import { FONT_LABEL, FONT_UI } from '../world/nameplate';
import { StallEntity } from '../world/stall';
import { FONT_TITLE } from '../fonts';

type Snapshot = Extract<S2C, { t: 'snapshot' }>;

const ATTACK_REPEAT_MS = 430;
const ATTACK_ANIM_MS = 300;
const HIT_ANIM_MS = 220;
const PORTAL_REACH_X = 20;
const PORTAL_REACH_Y = 40;
const PICKUP_REACH = 44;
/** Standing this close to a plot, Up deals with the shop on it. */
const PLOT_REACH = 42;
/** Walking this far from a shop closes its counter (the server stops selling a little later). */
const PLOT_LEAVE = 120;
const AIM_MOUSE_MS = 2500;
const MOB_NAME_MS = 3500;
const TRANSITION_OUT_MS = 220;
const TRANSITION_IN_MS = 420;
/** Faster than any run: only dashes leave afterimages. */
const DASH_SPEED = 320;
const GHOST_SPACING = 15;
/** Dust takes the colour of what is walked on. */
const DUST_COLOR: Partial<Record<MapDef['biome'], number>> = {
  meadow: 0xe6dcb4, forest: 0xd2c8a0, city: 0xded8d0, desert: 0xf0d8a0, snow: 0xffffff,
  volcano: 0xa89088, ruins: 0xd4ccb8, sky: 0xffffff, abyss: 0xa89cc0, palace: 0xe8dcc8,
};

export class WorldScene extends Phaser.Scene {
  private ctx!: GameContext;
  private map: MapDef | null = null;
  private mapView: { destroy(): void; update(camX: number, camY: number, time: number): void } | null = null;
  private mobDefs = new Map<string, MobDef>();
  private players = new Map<string, PlayerEntity>();
  private mobs = new Map<string, MobEntity>();
  private npcs = new Map<string, NpcEntity>();
  private stalls = new Map<string, StallEntity>();
  private drops = new Map<string, DropEntity>();
  private mobLastHit = new Map<string, number>();
  private self: PlayerEntity | null = null;
  private predictor: Predictor | null = null;
  private clock = new SnapshotClock();
  private keyboard!: Keyboard;
  private director!: CameraDirector;
  private dust!: Dust;
  private bondFx!: BondFx;
  private backdrop!: Backdrop;
  private soundscape!: Soundscape;
  private latest: Snapshot | null = null;
  private latestAt = 0;
  private snapInterval = 50;
  private unsubs: (() => void)[] = [];
  private genomeCache = new Map<string, ReturnType<GameContext['mods']['analyzeName']>>();

  // local action state
  private facing: Facing = 1;
  private nextAttackAt = 0;
  /** When the body is back on guard after a free attack, and the attack pressed while it was not. */
  private swingAt = 0;
  private queued: Bind | null = null;
  private override: { anim: BodyAnim; until: number } | null = null;
  private dead = false;
  /** Last mouse position in canvas (screen) px. */
  private pointer = { x: 0, y: 0, at: -1e9 };
  private lastPickupAt = 0;

  // transitions
  private transition: 'none' | 'out' | 'black' = 'none';
  private queuedEnter: MapEnter | null = null;
  private transitionTimer: Phaser.Time.TimerEvent | null = null;
  private banner: Phaser.GameObjects.Container | null = null;
  private respawnHint: Phaser.GameObjects.Text | null = null;
  /** Screen-fixed containers re-pinned every frame (see camera.pinToScreen). */
  private pinned: Phaser.GameObjects.Container[] = [];
  private deathFx: Phaser.FX.ColorMatrix | null = null;
  private deathShown = false;
  private bannerPending = false;
  private plateOffsets = new Map<string, number>();
  /** FX clock rate of the last frame (about 0 during hit-stop). */
  private motionScale = 1;
  /** One reused record: filled per actor, read at once by its render(). */
  private frame: FrameInfo = { now: 0, dt: 0, motionDt: 0, groundY: 0, vx: 0, vy: 0, grounded: true, held: false, limp: false };

  constructor() { super('world'); }

  // ---------------------------------------------------------------------------
  create(): void {
    this.ctx = useContext(this);
    const { store, mods } = this.ctx;
    const cam = this.cameras.main;
    cam.setRoundPixels(false); // we snap to the zoomed grid ourselves (core/display.snap)
    cam.setZoom(display().zoom);
    cam.setBackgroundColor('#07060c');

    this.keyboard = new Keyboard(() => safe(() => mods.ui.isTyping(), false));
    // The real UI (T8) handles the window keys itself; core only does it for the placeholder UI.
    this.keyboard.handleWindows = !mods.real.ui;
    this.director = new CameraDirector(cam);
    this.dust = new Dust(this);
    this.bondFx = new BondFx(this, (id) => this.resolveEntity(id));
    this.backdrop = new Backdrop(this);
    mods.fx.attach(this, (id) => this.resolveEntity(id));

    this.unsubs.push(
      store.on('mapEnter', (m) => this.onMapEnter(m)),
      store.on('snapshot', (m) => this.onSnapshot(m)),
      store.on('damage', (m) => this.onDamage(m)),
      store.on('skillFx', (m) => this.onSkillFx(m)),
      store.on('death', (m) => this.onDeath(m)),
      store.on('levelUp', () => this.onLevelUp()),
      store.on('bondStrike', (m) => this.bondFx.play(m)),
      store.on('worldEvent', (m) => this.onWorldEvent(m)),
      store.on('transform', (m) => this.players.get(m.entityId)?.setTransform(m.visual)),
      store.subscribe((s, prev) => this.onState(s, prev)),
      onDisplayChange((d) => this.onDisplay(d.zoom)),
    );

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      this.pointer = { x: p.x, y: p.y, at: this.time.now };
    });
    this.input.on(Phaser.Input.Events.GAMEOBJECT_DOWN, (_p: Phaser.Input.Pointer, obj: Phaser.GameObjects.GameObject) => this.onObjectClick(obj));

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());

    this.soundscape = new Soundscape(store, mods.audio); // after the scene's own listeners
    // The map may have arrived while we were booting.
    const pending = lastMapEnter();
    this.backdrop.show(true);
    if (pending) this.buildMap(pending, true);
    this.syncMusic(store.get());
  }

  private teardown(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.keyboard.destroy();
    this.soundscape.destroy();
    this.clearWorld();
    this.dust.destroy();
    this.bondFx.destroy();
    this.backdrop.destroy();
  }

  // ---------------------------------------------------------------------------
  // Store / server events
  // ---------------------------------------------------------------------------
  private onState(s: ClientState, prev: ClientState): void {
    if (s.screen !== prev.screen || s.map !== prev.map) this.syncMusic(s);
    if (s.screen !== prev.screen && prev.screen === 'game' && (s.screen === 'home' || s.screen === 'title')) {
      // Back to the home screen: drop the world; the next character builds a fresh one.
      this.clearWorld();
      this.predictor = null;
      this.queuedEnter = null;
      this.transition = 'none';
    }
    if (s.screen !== prev.screen) {
      const inGame = s.screen === 'game';
      this.backdrop.show(!inGame || !this.map);
      if (inGame && this.map && this.bannerPending) { this.bannerPending = false; this.showBanner(this.map); }
    }
    if (s.stalls !== prev.stalls || s.itemDefs !== prev.itemDefs) this.syncStalls(s);
    if (s.me && s.me !== prev.me) this.applyMe(s.me);
    if (!s.connected && prev.connected && this.map) {
      // Lost the server: keep the world on screen, freeze input until it comes back.
      if (this.predictor) this.predictor.frozen = true;
    }
  }

  private syncMusic(s: ClientState): void {
    const key = s.screen === 'game' && s.map ? s.map.music : s.screen === 'reveal' ? null : 'title';
    safe(() => this.ctx.mods.audio.music(key), undefined);
  }

  private applyMe(me: CharacterState): void {
    if (!this.predictor) return;
    this.predictor.params = paramsFor(me, this.self?.snap.statuses);
    if (this.self) {
      this.self.applyLook(me.genome, me.rank, me.genome.rankPower);
      this.self.snap = { ...this.self.snap, hp: me.hp, maxHp: me.derived.maxHp, mp: me.mp, maxMp: me.derived.maxMp, level: me.level, rank: me.rank, jobTitle: me.job.title };
      this.self.updatePlate();
    }
  }

  private onMapEnter(m: MapEnter): void {
    if (this.transition === 'out') { this.queuedEnter = m; return; }
    if (this.transition === 'black' || !this.map) { this.buildMap(m, !this.map); return; }
    // Server-initiated move (respawn in town, event teleport): fade out first.
    this.queuedEnter = m;
    this.fadeOut();
  }

  private fadeOut(): void {
    if (this.transition === 'out') return;
    this.transition = 'out';
    if (this.predictor) this.predictor.frozen = true;
    this.cameras.main.fadeOut(TRANSITION_OUT_MS, 7, 6, 12);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.transition = 'black';
      const q = this.queuedEnter;
      this.queuedEnter = null;
      if (q) this.buildMap(q, false);
    });
    // The server may refuse the portal: come back after a while.
    this.transitionTimer?.remove();
    this.transitionTimer = this.time.delayedCall(2600, () => {
      if (this.transition !== 'none' && !this.queuedEnter) {
        this.transition = 'none';
        if (this.predictor) this.predictor.frozen = false;
        this.cameras.main.fadeIn(TRANSITION_IN_MS, 7, 6, 12);
      }
    });
  }

  private buildMap(m: MapEnter, first: boolean): void {
    const { mods, store } = this.ctx;
    this.transitionTimer?.remove();
    this.clearWorld();
    this.map = m.map;
    this.mobDefs = new Map(m.mobDefs.map((d) => [d.id, d]));
    const inGame = store.get().screen === 'game';
    this.backdrop.show(!inGame);

    try { this.mapView = mods.art.buildMap(this, m.map); } catch (err) { console.error('[world] buildMap failed', err); }

    for (const npc of m.map.npcs) {
      this.npcs.set(npc.id, new NpcEntity(this, mods.art, npc, (def) => this.talkTo(def)));
    }
    for (const plot of m.map.plots ?? []) this.stalls.set(plot.id, new StallEntity(this, mods.art, plot, () => this.openPlot(plot.id)));
    this.syncStalls(store.get());

    const mapDef = m.map;
    this.dust.color = DUST_COLOR[mapDef.biome] ?? 0xe8e0d0;
    mods.fxExtras.setLocalPlayer?.(m.youId);
    mods.fxExtras.setFoes?.(() => { const out = []; for (const mob of this.mobs.values()) if (mob.snap.hp > 0) out.push({ id: mob.snap.id, x: mob.x, y: mob.y, w: mob.bodyHeight * 0.9, h: mob.bodyHeight }); return out; });
    mods.fxExtras.setGroundProbe?.((x, y) => surfaceBelow(mapDef, x, y));

    this.predictor = new Predictor(m.spawnX, m.spawnY);
    const me = store.get().me;
    const selfSnap: PlayerSnap = me ? snapFromMe(me, m.youId, m.spawnX, m.spawnY) : {
      id: m.youId, name: '', x: m.spawnX, y: m.spawnY, vx: 0, vy: 0, facing: 1, anim: 'idle', hp: 1, maxHp: 1, mp: 0, maxMp: 0,
      level: 1, rank: 'E', rankPower: 0, jobTitle: '', statuses: [], lastInputSeq: 0,
    };
    this.self = new PlayerEntity(this, mods.art, mods.fx, selfSnap, true, mods.artExtras.characterAuraKey);
    this.players.set(m.youId, this.self);
    if (me) { this.applyMe(me); this.self.applyLook(me.genome, me.rank, me.genome.rankPower); }
    this.self.updatePlate();
    this.facing = 1;
    this.dead = false;
    this.setDeathLook(false);

    this.director.setBounds(m.map.width, m.map.height);
    this.director.cut(m.spawnX, m.spawnY, 1);
    this.transition = 'none';
    this.cameras.main.fadeIn(first ? 700 : TRANSITION_IN_MS, 7, 6, 12);
    if (inGame) this.showBanner(m.map); else this.bannerPending = true;
    const evt = store.get().worldEvent;
    if (evt && (evt.mapId === m.map.id || evt.tier !== 'local')) safe(() => mods.fx.worldEvent(evt, 'start'), undefined);
    else safe(() => mods.fx.worldEvent(null, 'end'), undefined);
    this.syncMusic(store.get());
    if (!first) safe(() => mods.audio.sfx('portal'), undefined);
  }

  private clearWorld(): void {
    for (const e of this.players.values()) e.destroy();
    for (const e of this.mobs.values()) e.destroy();
    for (const e of this.npcs.values()) e.destroy();
    for (const e of this.stalls.values()) e.destroy();
    this.stalls.clear();
    for (const e of this.drops.values()) e.destroy();
    this.players.clear(); this.mobs.clear(); this.npcs.clear(); this.drops.clear();
    this.mobLastHit.clear();
    this.dust.clear();
    this.bondFx.clear();
    this.self = null;
    this.mapView?.destroy();
    this.mapView = null;
    this.map = null;
    this.latest = null;
    this.banner?.destroy(); this.banner = null;
    try { this.ctx.mods.fx.syncProjectiles([], 0); this.ctx.mods.fx.syncSummons([], 0); this.ctx.mods.fx.syncZones([]); } catch { /* optional */ }
  }

  private onSnapshot(s: Snapshot): void {
    if (!this.map) return;
    const now = performance.now();
    if (this.latest) this.snapInterval = this.snapInterval * 0.9 + Math.min(200, now - this.latestAt) * 0.1;
    this.latest = s;
    this.latestAt = now;
    this.clock.onSnapshot(s.time, now);
    const { mods, store } = this.ctx;
    const myId = store.get().myId;

    // Players ------------------------------------------------------------------
    const seen = new Set<string>();
    for (const p of s.players) {
      seen.add(p.id);
      if (p.id === myId && this.self) {
        this.onSelfSnap(p);
        continue;
      }
      let e = this.players.get(p.id);
      if (!e) {
        e = new PlayerEntity(this, mods.art, mods.fx, p, false, mods.artExtras.characterAuraKey);
        e.bornAt = this.time.now;
        this.players.set(p.id, e);
      }
      e.goneAt = 0;
      e.snap = p;
      if (!e.transformed) e.applyLook(this.genomeFor(p.name), p.rank, p.rankPower);
      if (p.transformed && e.transformed !== p.transformed) e.setTransform(p.transformed);
      e.updatePlate();
      e.track.push({ t: s.time, x: p.x, y: p.y, vx: p.vx, vy: p.vy });
    }
    for (const e of this.players.values()) {
      if (!seen.has(e.snap.id) && e !== this.self && !e.goneAt) e.goneAt = this.time.now;
    }

    // Mobs -----------------------------------------------------------------------
    const seenMobs = new Set<string>();
    for (const m of s.mobs) {
      seenMobs.add(m.id);
      let e = this.mobs.get(m.id);
      const dead = m.hp <= 0 || m.anim === 'dead';
      // The server lists a corpse for a while: let its death play out once instead of rebuilding it.
      if (dead && (!e || e.leaving)) continue;
      if (!e || e.leaving) {
        if (e) { e.destroy(); }
        e = new MobEntity(this, mods.art, m, this.mobDefs.get(m.mobId));
        e.bornAt = this.time.now;
        this.mobs.set(m.id, e);
      }
      e.snap = m;
      e.track.push({ t: s.time, x: m.x, y: m.y, vx: m.vx, vy: 0 });
      if (dead) e.kill();
    }
    for (const [id, e] of this.mobs) if (!seenMobs.has(id)) e.kill();

    // Drops ----------------------------------------------------------------------
    const seenDrops = new Set<string>();
    const defs = store.get().itemDefs;
    for (const d of s.drops) {
      seenDrops.add(d.id);
      if (!this.drops.has(d.id)) this.drops.set(d.id, new DropEntity(this, d, defs[d.itemId], this.time.now));
    }
    for (const [id, d] of this.drops) {
      if (seenDrops.has(id) || d.leaving) continue;
      const picker = this.nearestPlayer(d.snap.x, d.snap.y, 60);
      if (picker) {
        d.pickedBy(picker.x, picker.y, this.time.now);
        if (picker === this.self) safe(() => mods.audio.sfx(d.snap.glyph ? 'coin' : 'pickup', { x: d.snap.x }), undefined);
      } else d.pickedBy(d.snap.x, d.snap.y + 6, this.time.now);
    }

    safe(() => mods.fx.syncZones(s.zones), undefined);
  }

  private onSelfSnap(p: PlayerSnap): void {
    const self = this.self!;
    const pred = this.predictor!;
    self.snap = { ...p, name: p.name || self.snap.name };
    self.updatePlate();
    const deadNow = p.hp <= 0 || p.anim === 'dead';
    if (deadNow !== this.dead) {
      this.dead = deadNow;
      this.setDeathLook(deadNow);
      if (!deadNow) {
        // Risen: jump to wherever the server put us.
        pred.teleport(p.x, p.y);
        this.director.cut(p.x, p.y, this.facing);
      }
    }
    if (this.dead) { pred.teleport(p.x, p.y); pred.frozen = true; return; }
    if (p.statuses.length || pred.params.canMove === false || pred.params.invertX) pred.params = paramsFor(this.ctx.store.get().me, p.statuses);
    if (this.transition === 'none' && this.ctx.store.get().connected) pred.frozen = false;
    if (this.map) pred.reconcile(p, this.map);
  }

  private onDamage(m: Extract<S2C, { t: 'damage' }>): void {
    const { mods, store } = this.ctx;
    const now = this.time.now;
    const myId = store.get().myId;
    let heavy = 0;
    for (const e of m.events) {
      if (e.heal) continue;
      const mob = this.mobs.get(e.targetId);
      if (mob) this.mobLastHit.set(e.targetId, now);
      this.recoil(e, mob);
      // The FX engine flashes sprites itself; the placeholder does not.
      if (!mods.real.fx) { mob?.flash(now); this.players.get(e.targetId)?.flash(now); }
      if (e.targetId === myId) {
        heavy = Math.max(heavy, e.crit ? 2 : 1);
        if (!this.override || this.override.anim === 'hit') this.override = { anim: 'hit', until: now + HIT_ANIM_MS };
      }
      if (e.sourceId === myId || e.targetId === myId) {
        safe(() => mods.audio.sfx(e.crit ? 'crit' : 'hit', { x: e.x }), undefined);
      }
    }
    safe(() => mods.fx.damage(m.events), undefined);
    if (heavy && !mods.real.fx) safe(() => mods.fx.shake(heavy * 1.2, 140), undefined);
  }

  /** Presentation only: bend the struck body away from whoever hit it. */
  private recoil(e: Extract<S2C, { t: 'damage' }>['events'][number], mob: MobEntity | undefined): void {
    if (e.amount <= 0) return;
    const target = mob ?? this.players.get(e.targetId);
    if (!target || target.leaving) return;
    const src = this.players.get(e.sourceId) ?? this.mobs.get(e.sourceId);
    const dx = target.x - (src ? src.x : e.x);
    const dir: Facing = Math.abs(dx) > 1 ? (dx > 0 ? 1 : -1) : target.facing > 0 ? -1 : 1;
    // Poison ticks nudge, real blows shove, crits throw.
    const share = e.amount / Math.max(1, target.snap.maxHp);
    const power = Math.min(1.2, 0.35 + share * 3) * (e.crit ? 1.45 : 1);
    if (mob) mob.hit(dir, power);
    else target.motion.hit(dir, power * 0.8, 1);
  }

  private onSkillFx(m: Extract<S2C, { t: 'skillFx' }>): void {
    const { mods, store } = this.ctx;
    safe(() => mods.fx.playSkill(m), undefined);
    const comp = m.skill.components.find((c) => c.type === 'spell'), sounds = comp && spellById(comp.spell)?.sound;
    if (sounds?.length && mods.audio.spell) safe(() => mods.audio.spell!(sounds, { x: m.x }), undefined);
    else safe(() => mods.audio.sfx(m.skill.visual.sfx, { x: m.x }), undefined);
    const caster = this.players.get(m.casterId);
    if (caster && caster !== this.self) {
      const pose = skillPose(caster, m.skill);
      caster.overrideAnim = pose.anim;
      caster.overrideUntil = this.time.now + pose.ms;
    }
    if (m.casterId === store.get().myId && m.skill.kind === 'ultimate') this.director.zoomPunch(0.05);
  }

  private onDeath(m: Extract<S2C, { t: 'death' }>): void {
    const { mods, store } = this.ctx;
    const mob = this.mobs.get(m.entityId);
    if (mob) {
      safe(() => mods.fx.death(mob.x, mob.y, mob.color), undefined);
      mob.kill();
      if (m.killerId === store.get().myId && mob.def?.boss) this.director.zoomPunch(0.08);
      return;
    }
    const pl = this.players.get(m.entityId);
    if (pl) {
      safe(() => mods.fx.death(pl.x, pl.y, pl.primary), undefined);
      if (pl === this.self) {
        this.dead = true;
        this.setDeathLook(true);
        if (!mods.real.ui) safe(() => mods.audio.sfx('death'), undefined); // the real UI's death overlay plays it
      }
    }
  }

  private lastLevelFxAt = -Infinity;
  private onLevelUp(): void {
    const { mods, store } = this.ctx;
    if (!this.self) return;
    // several levels in one burst (quest turn-in, dev /level) play ONE pillar, not a strobe
    if (this.time.now - this.lastLevelFxAt < 1500) return;
    this.lastLevelFxAt = this.time.now;
    // the DOM UI shows its own centre-stage banner and plays the sting; don't double either
    safe(() => mods.fx.levelUp(this.self!.x, this.self!.y, !mods.real.ui), undefined);
    if (!mods.real.ui) safe(() => mods.audio.sfx('levelup'), undefined);
    const me = store.get().me;
    if (me) safe(() => mods.audio.leitmotif(me.genome), undefined);
    this.director.zoomPunch(0.06);
  }

  private onWorldEvent(m: Extract<S2C, { t: 'worldEvent' }>): void {
    const { mods } = this.ctx;
    if (this.map && m.event.mapId && m.event.mapId !== this.map.id && m.event.tier === 'local') return;
    safe(() => mods.fx.worldEvent(m.phase === 'end' ? null : m.event, m.phase), undefined);
    if (m.phase === 'start') {
      this.director.zoomPunch(0.04);
      safe(() => mods.audio.music(`event:${m.event.templateId}`), undefined);
    } else if (m.phase === 'end') {
      this.syncMusic(this.ctx.store.get());
    }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  private handleActions(actions: Action[], now: number): void {
    const { store } = this.ctx;
    const s = store.get();
    for (const a of actions) {
      if (a.kind === 'window') {
        if (s.screen === 'game') {
          const w = store.get().windows;
          safe(() => this.ctx.mods.audio.sfx(w[a.window] ? 'ui_close' : 'ui_open'), undefined);
          store.set({ windows: { ...w, [a.window]: !w[a.window] } });
        }
        continue;
      }
      if (!this.canAct(s)) continue;
      switch (a.kind) {
        case 'attack': this.basicAttack(now); break;
        case 'pickup': this.pickup(now); break;
        case 'up': if (!this.tryPortal()) this.tryPlot(); break;
        case 'bond': this.bondStrike(s); break;
        case 'use': this.useBind(a.bind, now); break;
      }
    }
  }

  private canAct(s: ClientState): boolean {
    return s.screen === 'game' && !!this.self && !!this.map && !this.dead && this.transition === 'none' && s.connected;
  }

  private basicAttack(now: number): void {
    if (now < this.swingAt) return;
    this.nextAttackAt = now + ATTACK_REPEAT_MS;
    this.ctx.store.send({ t: 'basicAttack', facing: this.facing });
    this.override = { anim: 'attack', until: now + ATTACK_ANIM_MS };
    safe(() => this.ctx.mods.audio.sfx('whoosh', { x: this.self?.x }), undefined);
  }

  /** Call a joint attack, or answer the partner's call (the server decides which). */
  private bondStrike(s: ClientState): void {
    if (!s.bonds.some((b) => b.inRange)) return;
    const aim = this.aim();
    this.facing = aim.facing;
    this.ctx.store.send({ t: 'bondStrike', aimX: Math.round(aim.x), aimY: Math.round(aim.y), facing: aim.facing });
  }

  private pickup(now: number): void {
    if (now - this.lastPickupAt < 120) return;
    this.lastPickupAt = now;
    this.ctx.store.send({ t: 'pickup' });
  }

  private nearPortal(): Portal | null {
    if (!this.map || !this.predictor) return null;
    const b = this.predictor.body;
    let best: Portal | null = null;
    let bestD = Infinity;
    for (const p of this.map.portals) {
      const dx = Math.abs(p.x - b.x);
      const dy = Math.abs(p.y - b.y);
      if (dx <= PORTAL_REACH_X && dy <= PORTAL_REACH_Y && dx < bestD) { best = p; bestD = dx; }
    }
    return best;
  }

  /** True when a portal took the key press. */
  private tryPortal(): boolean {
    const portal = this.nearPortal();
    if (!portal || !this.predictor?.body.grounded) return false;
    const me = this.ctx.store.get().me;
    if (portal.rankReq && me && RANK_INDEX[me.rank] < RANK_INDEX[portal.rankReq]) {
      this.ctx.store.toast('warning', `Only rank ${portal.rankReq} and above may pass to ${portal.label}.`);
      safe(() => this.ctx.mods.audio.sfx('error'), undefined);
      return true;
    }
    this.ctx.store.send({ t: 'usePortal', portalId: portal.id });
    this.fadeOut();
    return true;
  }

  // ---- players' shops --------------------------------------------------------
  private syncStalls(s: ClientState): void {
    const signs = s.stalls && s.stalls.mapId === this.map?.id ? s.stalls.signs : [];
    const by = new Map(signs.map((q) => [q.plotId, q]));
    for (const [id, e] of this.stalls) e.set(by.get(id) ?? null, (item) => s.itemDefs[item]);
  }

  private nearPlot(reach = PLOT_REACH): StallEntity | null {
    const b = this.predictor?.body;
    if (!b) return null;
    let best: StallEntity | null = null, bestD = reach;
    for (const e of this.stalls.values()) {
      const d = Math.abs(e.x - b.x);
      if (d <= bestD && Math.abs(e.y - b.y) < 30) { best = e; bestD = d; }
    }
    return best;
  }

  private tryPlot(): void {
    const e = this.nearPlot();
    if (e && this.predictor?.body.grounded) this.openPlot(e.plot.id);
  }

  /** A free plot offers itself, my shop opens my books, any other shop shows its counter. */
  private openPlot(plotId: string): void {
    const { store, mods } = this.ctx;
    const s = store.get(), e = this.stalls.get(plotId), b = this.predictor?.body;
    if (!e || !b || !this.canAct(s)) return;
    if (Math.abs(e.x - b.x) > PLOT_LEAVE || Math.abs(e.y - b.y) > 60) { store.toast('info', 'Walk closer.'); return; }
    safe(() => mods.audio.sfx('ui_open'), undefined);
    if (e.sign && e.sign.ownerId !== s.myId) { store.send({ t: 'stallVisit', ownerId: e.sign.ownerId }); return; }
    store.set({ plot: e.sign ? null : plotId, windows: { ...s.windows, stall: true } });
  }

  private renderStalls(now: number): void {
    if (!this.stalls.size) return;
    const s = this.ctx.store.get();
    const near = this.dead ? null : this.nearPlot();
    const key = keymap.label('up');
    let painted = false;
    for (const e of this.stalls.values()) {
      const what = !e.sign ? 'Open a shop' : e.sign.ownerId === s.myId ? 'My shop' : 'Look';
      e.render(now, e === near ? (key ? `${key}  ${what}` : what) : null, this.self?.x ?? null);
      if (!painted && e.wantsKeeper && this.transition === 'none') { painted = true; safe(() => e.addKeeper(), undefined); }
    }
    if (s.windows.visit && s.stallView) {
      const at = [...this.stalls.values()].find((e) => e.sign?.ownerId === s.stallView!.ownerId);
      const b = this.predictor?.body;
      if (!at || !b || Math.abs(at.x - b.x) > PLOT_LEAVE || Math.abs(at.y - b.y) > 60) this.ctx.store.set({ stallView: null, windows: { ...s.windows, visit: false } });
    }
  }

  /** The skill or item behind a bind: whatever its hotbar slot holds, or what sits straight on the key. */
  private useRef(s: ClientState, bind: Bind): string | null {
    const slot = slotOf(bind);
    return slot >= 0 ? s.me?.hotbar[slot] ?? null : refOf(bind);
  }

  private useBind(bind: Bind, now: number): void {
    const { store } = this.ctx;
    const me = store.get().me;
    if (!me) return;
    const ref = this.useRef(store.get(), bind);
    if (!ref) return;
    const skill = me.skills.find((k) => k.id === ref);
    if (skill) {
      if (skill.kind === 'passive') return;
      if (isFree(skill)) {
        // pressed a moment early: it comes out as soon as the last swing ends
        if (now < this.swingAt) { this.queued = bind; return; }
        this.swingAt = now + swingMs(skill);
        this.nextAttackAt = Math.max(this.nextAttackAt, this.swingAt);
      }
      if (me.mp < skill.mpCost) {
        store.toast('warning', 'Not enough MP.');
        safe(() => this.ctx.mods.audio.sfx('error'), undefined);
        return;
      }
      const aim = this.aim();
      this.facing = aim.facing;
      store.send({ t: 'cast', skillId: skill.id, aimX: Math.round(aim.x), aimY: Math.round(aim.y), facing: aim.facing });
      const pose = this.self ? skillPose(this.self, skill) : { anim: 'cast' as const, ms: 320 };
      this.override = { anim: pose.anim, until: now + Math.max(pose.ms, Math.min(900, skill.castMs || 0)) };
      return;
    }
    const entry = me.inventory.find((i) => i.uid === ref) ?? me.inventory.find((i) => i.itemId === ref);
    if (entry) store.send({ t: 'useItem', uid: entry.uid });
    else store.toast('info', 'You have none left.');
  }

  /** Aim at the mouse when it was used recently, otherwise straight ahead. */
  private aim(): { x: number; y: number; facing: Facing } {
    const b = this.predictor!.body;
    const chest = b.y - 24;
    if (this.time.now - this.pointer.at < AIM_MOUSE_MS) {
      // Screen → world at cast time: the camera may have moved since the mouse did.
      const w = this.cameras.main.getWorldPoint(this.pointer.x, this.pointer.y);
      const dx = w.x - b.x;
      const facing: Facing = Math.abs(dx) < 4 ? this.facing : dx < 0 ? -1 : 1;
      return { x: w.x, y: w.y, facing };
    }
    return { x: b.x + this.facing * 160, y: chest, facing: this.facing };
  }

  private onObjectClick(obj: Phaser.GameObjects.GameObject): void {
    const s = this.ctx.store.get();
    if (s.screen !== 'game') return;
    for (const [id, p] of this.players) {
      if (p.sprite === obj && p !== this.self) { this.inspect(id, p); return; }
    }
    for (const [, m] of this.mobs) {
      if (m.sprite === obj) { this.mobLastHit.set(m.snap.id, this.time.now); return; }
    }
  }

  private talkTo(npc: NpcDef): void {
    const s = this.ctx.store.get();
    if (!this.canAct(s)) return;
    safe(() => this.ctx.mods.audio.sfx('ui_open'), undefined);
    if (npc.role === 'market') { this.ctx.store.set({ windows: { ...s.windows, market: true } }); return; }
    this.ctx.store.send({ t: 'npcInteract', npcId: npc.id });
  }

  /** Target info from what we know locally (the protocol has no inspect request yet). */
  private inspect(id: string, p: PlayerEntity): void {
    const s = p.snap;
    const g = this.genomeFor(s.name);
    this.ctx.store.set({
      targetInfo: {
        t: 'playerInfo', id, name: s.name, rank: s.rank, rankPower: s.rankPower, jobTitle: s.jobTitle, level: s.level, clan: s.clan,
        genome: { palette: g.palette, appearance: g.appearance, elements: g.elements, archetype: g.archetype, flags: g.flags, display: s.name },
      },
    });
    safe(() => this.ctx.mods.audio.sfx('ui_click'), undefined);
  }

  // ---------------------------------------------------------------------------
  // Frame
  // ---------------------------------------------------------------------------
  update(time: number, _delta: number): void {
    const { mods, store } = this.ctx;
    // Real elapsed time (prediction must advance exactly like the server's clock).
    const dt = Math.min(this.game.loop.rawDelta || _delta, 250);
    const s = store.get();
    this.backdrop.update(dt);
    this.clock.update(dt);

    this.keyboard.enabled = s.screen === 'game';
    const actions = this.keyboard.drain();
    if (this.dead && this.keyboard.jump && this.respawnHint?.visible && this.respawnHint.alpha > 0.5) this.requestRespawn();
    this.handleActions(actions, time);

    if (this.map && this.self && this.predictor) {
      this.stepLocal(time, dt, s);
      this.renderRemotes(time, dt);
      // ArtApi.buildMap.update expects the camera scroll (Phaser's centred-origin convention).
      safe(() => this.mapView?.update(this.cameras.main.scrollX, this.cameras.main.scrollY, time), undefined);
      const alpha = Math.min(1.5, (performance.now() - this.latestAt) / Math.max(16, this.snapInterval));
      if (this.latest) {
        safe(() => mods.fx.syncProjectiles(this.latest!.projectiles, alpha), undefined);
        safe(() => mods.fx.syncSummons(this.latest!.summons, alpha), undefined);
      }
    }
    this.dust.update(dt);
    this.bondFx.update(dt);
    const cam = this.cameras.main;
    safe(() => this.soundscape.update(dt, this.dead ? null : this.predictor?.body ?? null, cam.worldView.centerX, cam.worldView.width), undefined);
    this.backdrop.pin(cam);
    if (this.banner) pinToScreen(cam, this.banner);
    for (const c of this.pinned) pinToScreen(cam, c);
    safe(() => mods.fx.update(time, dt), undefined);
    // Hit-stop: freeze sprite animation frames with the FX clock (movement stays server-true).
    const ts = mods.fxExtras.timeScale ? safe(() => mods.fxExtras.timeScale!(), 1) : 1;
    this.motionScale = Phaser.Math.Clamp(ts, 0, 1);
    this.anims.globalTimeScale = this.motionScale;
    this.updateRespawnHint(time);
  }

  private stepLocal(now: number, dt: number, s: ClientState): void {
    const pred = this.predictor!;
    const self = this.self!;
    const map = this.map!;
    const kb = this.keyboard;
    const typing = safe(() => this.ctx.mods.ui.isTyping(), false);
    const controlsLive = s.screen === 'game' && !typing && !this.dead && this.transition === 'none';
    const controls = controlsLive
      ? { left: kb.left, right: kb.right, up: kb.up, down: kb.down, jump: kb.jump }
      : { left: false, right: false, up: false, down: false, jump: false };

    // Free attacks chain: the one pressed early comes out next, and a held key repeats it.
    if (controlsLive && now >= this.swingAt && this.canAct(s)) {
      const bind = this.queued ?? kb.heldUse;
      this.queued = null;
      const ref = bind && this.useRef(s, bind);
      const held = ref ? s.me?.skills.find((k) => k.id === ref) : undefined;
      if (bind && held && isFree(held)) this.useBind(bind, now);
    }
    // Holding the attack key keeps swinging.
    if (controlsLive && kb.isDown('attack') && now >= this.nextAttackAt && this.canAct(s)) this.basicAttack(now);

    if (controls.left !== controls.right && pred.body.rope < 0) this.facing = controls.left ? -1 : 1;

    pred.update(dt, controls, map, (input) => { if (!pred.frozen) this.ctx.store.send({ t: 'input', input }); });

    for (const ev of pred.events) {
      if (ev === 'jump') { safe(() => this.ctx.mods.audio.sfx('jump'), undefined); }
      if (ev === 'land') { safe(() => this.ctx.mods.audio.sfx('land'), undefined); }
    }
    pred.events.length = 0;

    const pos = pred.renderPos();
    self.x = pos.x;
    self.y = pos.y;
    self.facing = this.facing;
    const b = pred.body;
    let anim: BodyAnim;
    if (this.dead) anim = 'dead';
    else if (this.override && now < this.override.until) anim = this.override.anim;
    else anim = physAnim(b);
    if (this.override && now >= this.override.until) this.override = null;
    const f = this.frameFor(now, dt, self);
    f.vx = b.vx; f.vy = b.vy; f.grounded = b.grounded; f.held = b.rope >= 0; f.limp = this.dead;
    self.render(f, anim);
    this.groundFx(self, f);
    if (self.motion.landed) this.director.land(self.motion.landed);
    // Pause the climb cycle while hanging still.
    if (anim === 'climb') { if (Math.abs(b.vy) < 1) self.sprite.anims.pause(); else self.sprite.anims.resume(); }

    const show = this.stageFocus(s);
    if (show) this.director.update(dt, show.x, show.y, 0, 0, 0, true);
    else this.director.update(dt, pos.x, pos.y, this.facing, b.vx, b.vy, b.grounded || b.rope >= 0);
  }

  /** From the stands of the fated duel the camera watches the two rivals, not you. */
  private stageFocus(s: ClientState): { x: number; y: number } | null {
    if (!s.rivalry?.watching || !this.map?.stage) return null;
    const a = this.players.get(s.rivalry.a.id), b = this.players.get(s.rivalry.b.id);
    return a && b ? { x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) } : null;
  }

  /** Resets the shared frame record for an actor whose x/y are already set. */
  private frameFor(now: number, dt: number, e: PlayerEntity | MobEntity | NpcEntity): FrameInfo {
    const f = this.frame;
    e.observe(dt);
    f.now = now; f.dt = dt; f.motionDt = dt * this.motionScale;
    f.vx = e.seen.vx; f.vy = e.seen.vy;
    f.grounded = true; f.held = false; f.limp = false;
    f.groundY = surfaceBelow(this.map!, e.x, e.y - 3);
    return f;
  }

  /** Dust and dash afterimages of a player; off-screen ones raise none. */
  private groundFx(e: PlayerEntity, f: FrameInfo): void {
    const m = e.motion;
    const view = this.cameras.main.worldView;
    const prevX = e.trailX, prevY = e.trailY;
    e.trailX = e.x; e.trailY = e.y;
    if (e.x < view.x - 40 || e.x > view.right + 40 || e.y < view.y - 20 || e.y > view.bottom + 80) { e.trailGap = 0; return; }
    if (m.landed) this.dust.land(e.x, e.y, m.landed);
    if (m.tookOff) this.dust.jump(e.x, e.y, f.vx);
    if (m.skidded) this.dust.skid(e.x, e.y, f.vx ? -Math.sign(f.vx) : e.facing);
    else if (e.stepped) this.dust.step(e.x, e.y, f.vx);

    const dx = e.x - prevX, dy = e.y - prevY;
    const dist = Math.abs(dx);
    // Spaced by distance, not by frame, so the trail looks the same at any frame rate.
    if (f.dt > 0 && dist < 160 && dist > (DASH_SPEED * f.dt) / 1000) {
      let at = GHOST_SPACING - e.trailGap;
      for (; at <= dist; at += GHOST_SPACING) this.dust.ghost(e.sprite, prevX + (dx * at) / dist, prevY + (dy * at) / dist, e.glowTint);
      e.trailGap = dist - (at - GHOST_SPACING);
    } else e.trailGap = 0;
  }

  private renderRemotes(now: number, dt: number): void {
    const t = this.clock.renderTime(performance.now());
    for (const [id, e] of this.players) {
      if (e === this.self) continue;
      if (e.faded(now)) { e.destroy(); this.players.delete(id); continue; }
      if (e.track.latest) {
        const p = e.track.at(t);
        e.x = p.x; e.y = p.y;
      }
      e.facing = e.snap.facing;
      const anim = e.overrideAnim && now < e.overrideUntil && e.snap.anim !== 'dead' ? e.overrideAnim : e.snap.anim;
      const f = this.frameFor(now, dt, e);
      f.held = e.snap.anim === 'climb';
      // An attack anim hides jump/fall, so trust the real height; rising through a platform is not standing.
      f.grounded = !f.held && f.groundY - e.y < 2 && f.vy > -60;
      f.limp = anim === 'dead';
      e.render(f, anim);
      this.groundFx(e, f);
    }
    for (const [id, m] of this.mobs) {
      if (!m.leaving && m.track.latest) {
        const p = m.track.at(t);
        m.x = p.x; m.y = p.y;
        m.facing = m.snap.facing;
      }
      const showName = now - (this.mobLastHit.get(id) ?? -1e9) < MOB_NAME_MS;
      const f = this.frameFor(now, dt, m);
      f.grounded = !m.flying;
      if (!m.render(f, showName)) { m.destroy(); this.mobs.delete(id); this.mobLastHit.delete(id); }
    }
    const px = this.self ? this.self.x : null;
    for (const n of this.npcs.values()) n.render(this.frameFor(now, dt, n), px);
    this.renderStalls(now);
    for (const [id, d] of this.drops) if (!d.render(now, dt)) { d.destroy(); this.drops.delete(id); }
    this.layoutPlates(dt);
  }

  /**
   * Nameplates hang under the feet; when characters stand together they would
   * overlap, so plates are stacked downward (NPCs fixed first, then self, players, mobs).
   * Offsets ease so plates glide instead of popping.
   */
  private layoutPlates(dt: number): void {
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const order: { e: { x: number; y: number; plate: { footprint: { w: number; h: number }; update(x: number, y: number, dt: number): void } }; key: string }[] = [];
    // NPCs stand still and are landmarks: their plates are placed first and never pushed,
    // so a crowd of players can't shove "Archivist Oren" down into the floor.
    for (const [id, n] of this.npcs) order.push({ e: n, key: `n:${id}` });
    if (this.self) order.push({ e: this.self, key: 'self' });
    for (const [id, p] of this.players) if (p !== this.self) order.push({ e: p, key: `p:${id}` });
    for (const [id, m] of this.mobs) order.push({ e: m, key: `m:${id}` });
    const k = 1 - Math.exp(-dt / 70);
    for (const { e, key } of order) {
      const fp = e.plate.footprint;
      let off = 0;
      if (fp.w > 0) {
        const x0 = e.x - fp.w / 2;
        const x1 = e.x + fp.w / 2;
        for (let tries = 0; tries < 4; tries++) {
          const y0 = e.y + off;
          const hit = placed.find((r) => x0 < r.x1 && x1 > r.x0 && y0 < r.y1 && y0 + fp.h > r.y0);
          if (!hit) break;
          off = hit.y1 - e.y;
        }
        placed.push({ x0, x1, y0: e.y + off, y1: e.y + off + fp.h });
      }
      const prev = this.plateOffsets.get(key) ?? off;
      const eased = Math.abs(off - prev) < 0.25 ? off : prev + (off - prev) * k;
      this.plateOffsets.set(key, eased);
      e.plate.update(e.x, e.y + Math.round(eased), dt);
    }
    if (this.plateOffsets.size > order.length * 2 + 16) {
      const live = new Set(order.map((o) => o.key));
      for (const key of this.plateOffsets.keys()) if (!live.has(key)) this.plateOffsets.delete(key);
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  /** For FX: feet position + facing, plus the sprite/boss/height extras the FX engine understands. */
  private resolveEntity(id: string): { x: number; y: number; facing: Facing; sprite?: Phaser.GameObjects.Sprite; boss?: boolean; height?: number } | undefined {
    const p = this.players.get(id);
    if (p) return { x: p.x, y: p.y, facing: p.facing, sprite: p.sprite, height: 44 };
    const m = this.mobs.get(id);
    if (m) return { x: m.x, y: m.y, facing: m.facing, sprite: m.sprite, boss: !!m.def?.boss, height: m.bodyHeight };
    const n = this.npcs.get(id);
    if (n) return { x: n.x, y: n.y, facing: n.facing, sprite: n.sprite, height: 44 };
    return undefined;
  }

  private nearestPlayer(x: number, y: number, maxDist: number): PlayerEntity | null {
    let best: PlayerEntity | null = null;
    let bestD = maxDist;
    for (const p of this.players.values()) {
      const d = Math.hypot(p.x - x, (p.y - y) * 0.5);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  private genomeFor(name: string): ReturnType<GameContext['mods']['analyzeName']> {
    let g = this.genomeCache.get(name);
    if (!g) {
      g = this.ctx.mods.analyzeName(name);
      this.genomeCache.set(name, g);
    }
    return g;
  }

  private requestRespawn(): void {
    if (!this.dead) return;
    this.ctx.store.send({ t: 'respawn' });
    this.respawnHint?.setVisible(false);
  }

  private setDeathLook(dead: boolean): void {
    if (this.deathShown === dead) return;
    this.deathShown = dead;
    const cam = this.cameras.main;
    if (dead && !this.deathFx && cam.postFX) {
      this.deathFx = cam.postFX.addColorMatrix();
      this.deathFx.grayscale(0.85);
    } else if (!dead && this.deathFx) {
      cam.postFX.remove(this.deathFx as unknown as Phaser.FX.Controller);
      this.deathFx = null;
    }
    if (!this.respawnHint) {
      this.respawnHint = this.add.text(VIEW_W / 2, VIEW_H - 92, '', {
        fontFamily: FONT_UI, fontStyle: '800', fontSize: '16px', color: '#efe6c8', align: 'center', stroke: '#0c0a14', strokeThickness: 4,
      }).setOrigin(0.5).setResolution(textResolution());
      this.pinned.push(this.add.container(0, 0, [this.respawnHint]).setScrollFactor(0).setDepth(2000));
    }
    this.respawnHint.setText('Fate is not done with you.\n[' + (keymap.label('jump') || 'JUMP').toUpperCase() + '] Rise again');
    // The real UI (T8) has its own death overlay with a respawn button.
    this.respawnHint.setVisible(dead && !this.ctx.mods.real.ui).setAlpha(0);
    this.respawnHint.setData('since', this.time.now);
  }

  private updateRespawnHint(now: number): void {
    const h = this.respawnHint;
    if (!h || !h.visible) return;
    const since = (h.getData('since') as number) ?? now;
    const k = Math.min(1, Math.max(0, (now - since - 900) / 600));
    h.setAlpha(k * (0.85 + 0.15 * Math.sin(now / 400)));
  }

  private showBanner(map: MapDef): void {
    this.banner?.destroy();
    const z = textResolution();
    const title = this.add.text(0, -3, map.name, {
      fontFamily: FONT_TITLE, fontStyle: '700', fontSize: '20px', color: '#f4ead0', stroke: '#0c0a14', strokeThickness: 3,
      shadow: { offsetX: 0, offsetY: 1.5, color: 'rgba(12,10,20,0.8)', blur: 3, fill: true, stroke: true },
    }).setOrigin(0.5).setResolution(z);
    const lv = map.levelRange ? `LV ${map.levelRange[0]}–${map.levelRange[1]}` : '';
    const subtitle = [map.town ? 'TOWN' : map.biome.toUpperCase(), lv, map.pvp !== 'none' ? (map.pvp === 'arena' ? 'ARENA' : 'CONTESTED · PVP') : '']
      .filter(Boolean).join('  ·  ');
    const sub = this.add.text(0, 17.5, subtitle, {
      fontFamily: FONT_LABEL, fontStyle: '600', fontSize: '8px', color: map.pvp !== 'none' ? '#ff9a7a' : '#cfc6e0', stroke: '#0c0a14', strokeThickness: 3,
    }).setOrigin(0.5).setResolution(z);
    const line = this.add.graphics();
    const w = Math.max(title.width, sub.width) + 40;
    // hairline that fades out toward both ends, with a small diamond at its centre
    for (let i = 0; i < 24; i++) {
      const a = Math.sin(((i + 0.5) / 24) * Math.PI);
      line.fillStyle(0xe8d48a, 0.75 * a).fillRect(-w / 2 + (w / 24) * i, 9.5, w / 24 + 0.05, 0.6);
    }
    line.fillStyle(0xf4e4a8, 1).fillPoints([{ x: 0, y: 7.6 }, { x: 2, y: 9.8 }, { x: 0, y: 12 }, { x: -2, y: 9.8 }], true);
    const inner = this.add.container(VIEW_W / 2, 64, [line, title, sub]).setAlpha(0);
    this.banner = this.add.container(0, 0, [inner]).setScrollFactor(0).setDepth(1900);
    pinToScreen(this.cameras.main, this.banner);
    const banner = this.banner;
    this.tweens.chain({
      targets: inner,
      tweens: [
        { alpha: 1, y: 58, duration: 600, ease: 'Cubic.easeOut', delay: 250 },
        { alpha: 0, y: 54, duration: 700, ease: 'Cubic.easeIn', delay: 2200 },
      ],
      onComplete: () => { if (this.banner === banner) { banner.destroy(); this.banner = null; } },
    });
  }

  private onDisplay(zoom: number): void {
    this.cameras.main.setZoom(zoom);
    for (const p of this.players.values()) p.setResolution(zoom);
    for (const m of this.mobs.values()) m.setResolution(zoom);
    for (const n of this.npcs.values()) n.setResolution(zoom);
    for (const e of this.stalls.values()) e.setResolution(zoom);
    this.respawnHint?.setResolution(textResolution(zoom));
  }
}

function snapFromMe(me: CharacterState, id: string, x: number, y: number): PlayerSnap {
  return {
    id, name: me.genome.display, x, y, vx: 0, vy: 0, facing: 1, anim: 'idle',
    hp: me.hp, maxHp: me.derived.maxHp, mp: me.mp, maxMp: me.derived.maxMp, level: me.level,
    rank: me.rank, rankPower: me.genome.rankPower, jobTitle: me.job.title, statuses: [], lastInputSeq: 0,
  };
}

const reported = new Set<string>();
/** Other teams' modules must never break the frame loop. Each distinct failure is logged once. */
function safe<T>(fn: () => T, fallback: T): T {
  try { return fn(); } catch (err) {
    const key = err instanceof Error ? `${err.message}\n${err.stack?.split('\n')[1] ?? ''}` : String(err);
    if (!reported.has(key)) { reported.add(key); console.warn('[world] module call failed', err); }
    return fallback;
  }
}

/**
 * Caster body animation for a skill: the sheet's `pose:<id>` anim (see resolveSkillStyle) when the
 * character sheet has it, otherwise the classic attack (melee/dash) or cast anim.
 */
function skillPose(e: PlayerEntity, skill: Pick<SkillDef, 'id' | 'visual' | 'components' | 'element' | 'kind'>): { anim: BodyAnim; ms: number } {
  const melee = skill.components.some((c) => c.type === 'melee' || c.type === 'dash');
  try {
    const pose = poseAnimFor(skill) as BodyAnim;
    if (e.hasAnim(pose)) return { anim: pose, ms: Math.max(320, Math.min(900, e.animDuration(pose))) };
  } catch { /* fall back */ }
  return { anim: melee && e.hasAnim('attack') ? 'attack' : 'cast', ms: 320 };
}
