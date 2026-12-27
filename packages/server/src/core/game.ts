// ============================================================================
// Game — the authoritative core. Owns sessions, online players, map instances,
// the 30Hz simulation loop / 20Hz snapshots, the SystemContext handed to
// pluggable systems, and routing of client messages.
// ============================================================================
import { learnPath } from '@fate/skill-forge';
import { placeOnHotbar } from './hotbar';
import { ArtWriter } from './arts';
import { NameDay, quotaDay } from './nameDay';
import { leavingOut } from '../ai/without';
import { isEurope } from '../net/europe';
import { performance } from 'node:perf_hooks';
import { randomBytes } from 'node:crypto';
import {
  RANK_INDEX, RANKS, SERVER_TICK_HZ, SNAPSHOT_HZ, encode,
  type AiDirector, type C2S, type CharacterState, type CharacterSummary, type ItemDef, type MapDef, type MobDef, type Rank, type S2C, type Stats,
} from '@fate/shared';
import type { GameSystem, KeyValueStore, OnlinePlayer, SystemContext } from './system';
import type { Adapters } from './adapters';
import { Accounts, type Account } from './accounts';
import { Frame } from './frame';
import { KeyedLimit } from './limits';
import { Progression, canAdvance } from './progression';
import { Inventory } from './inventory';
import { BOSS_SHARE, LootTable } from './loot';
import { createCharacterState, bumpDeed, fpThreshold, STAT_KEYS, emptyLedger } from './character';
import { withTimeout } from './adapters/load';
import { MAPS, MAP_INDEX, TOWN_MAP_ID, startMapFor } from '../content/maps';
import { MOB_MAP } from '../content/mobs';
import { legendFor } from '../systems/legend';
import { MapInstance } from '../world/mapInstance';
import { Player, type PvpFlag } from '../world/player';
import type { AttackSource, Combatant, WorldHost } from '../world/types';

export const SERVER_VERSION = '0.1.0';
export type Log = (scope: string, ...args: unknown[]) => void;

export interface Session {
  readonly id: string;
  readonly ip: string;
  account?: Account;
  player?: Player;
  creating: boolean;
  /** the client reads packed snapshots and compressed frames */
  packed?: boolean;
  send(msg: S2C): void;
  sendFrame(frame: Frame): void;
  /** before a shared frame: send this connection the spells it has not met yet */
  meet?(msg: S2C): void;
  /** the connection cannot keep up: leave this snapshot out */
  congested?(): boolean;
  close(code?: number, reason?: string): void;
}

export interface GameOptions {
  store: KeyValueStore & { flush?(): void };
  adapters: Adapters;
  log: Log;
  /** dev cheats (/level, /tp, …) and relaxed creation limits */
  dev?: boolean;
  staffTokens?: string[];
  /** new characters per account per UTC day; 0/undefined = unlimited */
  creationsPerDay?: number;
  now?: () => number;
  /** identifies the web client this server ships (see `welcome`) */
  build?: string;
  /** Ofir (2026-12-27): there is no game without the AI. Only tests switch this off (FATE_NEEDS_AI=off). */
  needsAi?: boolean;
  /** new names in the whole world per day of the AI quota; 0/undefined = unlimited */
  namesPerDay?: number;
}

/** Messages the core always handles itself (never routed to systems). */
const CORE_ONLY: ReadonlySet<C2S['t']> = new Set<C2S['t']>([
  'hello', 'checkName', 'createCharacter', 'login', 'input', 'cast', 'basicAttack', 'usePortal', 'respawn', 'ping',
  'makeLoginCode', 'useLoginCode', 'advanceJob', 'allocateStat', 'setHotbar', 'npcInteract',
]);
const NAME_AI_TIMEOUT_MS = 9500;
const NPC_LINE_TIMEOUT_MS = 1500;
/** How often each player collects the next drop they are standing near. */
const AUTO_PICKUP_MS = 100;
const BAG_FULL_NOTICE_MS = 10_000;
/** Per IP address; generous enough for a whole classroom behind one router. */
const NEW_NAMES_PER_HOUR_PER_IP = 60;
const LOGIN_CODE_TRIES_PER_10_MIN_PER_IP = 10;

/** Optional extra wiring a social system may expose (T4). */
interface SocialHooks {
  pvpPermission?(attackerId: string, targetId: string): string | null;
  onPlayerAttack?(attackerId: string, targetId: string): void;
  clanNameOf?(playerId: string): string | undefined;
  xpMultiplier?(playerId: string): number;
}

export interface TickStats { ticks: number; avgMs: number; maxMs: number; lastMs: number; players: number }

export class Game {
  readonly maps = new Map<string, MapInstance>();
  readonly online = new Map<string, Player>();
  readonly sessions = new Map<string, Session>();
  readonly accounts: Accounts;
  readonly ai: AiDirector;
  readonly progression: Progression;
  readonly arts: ArtWriter;
  readonly items: Inventory;
  readonly ctx: SystemContext;
  readonly adapters: Adapters;
  readonly store: KeyValueStore & { flush?(): void };
  readonly dev: boolean;
  private readonly build: string | undefined;
  private readonly newNames = new KeyedLimit(NEW_NAMES_PER_HOUR_PER_IP, 3600_000);
  private readonly codeTries = new KeyedLimit(LOGIN_CODE_TRIES_PER_10_MIN_PER_IP, 600_000);
  systems: GameSystem[] = [];
  private social: SocialHooks | null = null;
  /** systems that answer the core's per-hit / per-snapshot questions */
  private guards: GameSystem[] = [];
  private shields: GameSystem[] = [];
  private titlers: GameSystem[] = [];
  private bells: GameSystem[] = [];

  /**
   * Lower-case names the AI is not used for: Google allows the free Gemini key only outside the
   * EU/EEA, the UK and Switzerland. FATE_AI_EUROPE=on (a paid key) lets everybody in.
   */
  private readonly noAi = new Set<string>();
  private readonly aiEverywhere = process.env.FATE_AI_EUROPE === 'on';
  private readonly byName = new Map<string, Player>();
  private readonly sessionOf = new Map<string, Session>();
  private readonly routes = new Map<C2S['t'], GameSystem>();
  private readonly itemIndex: Map<string, ItemDef>;
  private readonly loot: LootTable;
  private readonly host: WorldHost;
  private readonly logFn: Log;
  private readonly clock: () => number;
  private timers: NodeJS.Timeout[] = [];
  private lastTick = 0;
  private secondAcc = 0;
  private readonly needsAi: boolean;
  private readonly nameDay: NameDay;
  private toldDay = '';
  /** Closed while the AI is gone: nobody plays and nobody is born. */
  private open = true;
  readonly tickStats: TickStats = { ticks: 0, avgMs: 0, maxMs: 0, lastMs: 0, players: 0 };

  constructor(opts: GameOptions) {
    this.store = opts.store;
    this.adapters = opts.adapters;
    this.logFn = opts.log;
    this.dev = opts.dev ?? false;
    this.build = opts.build;
    this.nameDay = new NameDay(this.store, opts.namesPerDay ?? 0, () => this.now());
    this.needsAi = opts.needsAi ?? process.env.FATE_NEEDS_AI !== 'off';
    this.clock = opts.now ?? Date.now;
    this.accounts = new Accounts(this.store, opts.staffTokens ?? [], opts.creationsPerDay ?? 0);
    for (const a of this.accounts.all()) if (a.noAi) this.leaveOutOfAi(a, true);
    this.ai = leavingOut(this.adapters.createAi(this.store), this.noAi);
    this.open = this.aiThere();
    this.itemIndex = new Map(this.adapters.items.map((i) => [i.id, i]));
    this.progression = new Progression(this);
    this.arts = new ArtWriter(this);
    this.items = new Inventory(this);
    this.loot = new LootTable(this.itemIndex);
    this.host = this.createHost();
    for (const m of MAPS) this.maps.set(m.id, new MapInstance(m, this.host));
    this.ctx = this.createContext();
    this.restyleStoredCharacters();
  }

  /**
   * Genomes are frozen at creation, but their *look* follows the current look designer:
   * characters dressed by an older version are re-dressed once on load (colours and appearance;
   * rank, scores, elements and archetype are untouched) and saved back.
   */
  private restyleStoredCharacters(): void {
    const restyle = this.adapters.names.restyleGenome;
    if (!restyle) return;
    let n = 0;
    for (const c of this.store.all<CharacterState>('characters')) {
      if (!c?.genome || !c.id) continue;
      const g = restyle(c.genome);
      if (g === c.genome) continue;
      c.genome = g;
      this.store.set('characters', c.id, c);
      n++;
    }
    if (n) this.log('core', `restyled ${n} stored character look${n === 1 ? '' : 's'}`);
  }

  async init(): Promise<void> {
    this.systems = await this.adapters.loadSystems(this.ctx);
    this.social = (this.systems.find((s) => typeof (s as SocialHooks).pvpPermission === 'function') as SocialHooks | undefined) ?? null;
    this.guards = this.systems.filter((s) => s.vetoHarm);
    this.shields = this.systems.filter((s) => s.damageTakenMult);
    this.titlers = this.systems.filter((s) => s.courtTitleOf);
    this.bells = this.systems.filter((s) => s.vetoCast);
    for (const sys of this.systems) {
      for (const t of sys.handles ?? []) {
        if (CORE_ONLY.has(t)) continue;
        if (this.routes.has(t)) { this.log('core', `message '${t}' claimed by both ${this.routes.get(t)!.name} and ${sys.name}; keeping the first`); continue; }
        this.routes.set(t, sys);
      }
    }
    this.log('core', `adapters: ${JSON.stringify(this.adapters.status())}`);
  }

  now(): number { return this.clock(); }
  log(scope: string, ...args: unknown[]): void { this.logFn(scope, ...args); }
  itemDef(id: string): ItemDef | undefined { return this.itemIndex.get(id); }
  mobDef(id: string): MobDef | undefined { return MOB_MAP.get(id); }
  mapOf(p: OnlinePlayer): MapInstance | undefined { return this.maps.get(p.mapId); }

  /** Call a hook on every system, isolating failures. */
  hook(name: string, fn: (s: GameSystem) => void): void {
    for (const s of this.systems) {
      try { fn(s); } catch (err) { this.log('system', `${s.name}.${name} threw`, err); }
    }
  }

  // ==========================================================================
  // loop
  // ==========================================================================
  start(): void {
    this.lastTick = performance.now();
    this.timers.push(setInterval(() => this.tick(), 1000 / SERVER_TICK_HZ));
    this.timers.push(setInterval(() => this.broadcastSnapshots(), 1000 / SNAPSHOT_HZ));
    this.timers.push(setInterval(() => this.saveAll(), 10_000));
    this.timers.push(setInterval(() => { this.arts.rounds(new Set([...this.sessions.values()].flatMap((s) => (s.account ? [s.account] : [])))); }, 60_000));
  }

  stop(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    this.saveAll();
    this.store.flush?.();
  }

  tick(): void {
    const t0 = performance.now();
    const dt = Math.max(1, Math.min(100, t0 - this.lastTick));
    this.lastTick = t0;
    for (const inst of this.maps.values()) {
      try { inst.step(dt); } catch (err) { this.log('world', `map ${inst.map.id} step failed`, err); }
    }
    for (const s of this.systems) {
      if (!s.onTick) continue;
      try { s.onTick(dt); } catch (err) { this.log('system', `${s.name}.onTick threw`, err); }
    }
    const now = this.now();
    for (const p of this.online.values()) {
      if (p.alive && now >= p.nextAutoPickupAt) {
        p.nextAutoPickupAt = now + AUTO_PICKUP_MS;
        const inst = this.mapOf(p);
        if (inst?.players.has(p.id)) this.collectDrop(p, inst, true);
      }
      if (p.vitalsDirty && now - p.lastVitalsSent >= 200) {
        p.vitalsDirty = false; p.lastVitalsSent = now;
        p.send({ t: 'selfPatch', patch: { hp: p.char.hp, mp: p.char.mp } });
      }
    }
    this.secondAcc += dt;
    if (this.secondAcc >= 1000) { this.secondAcc -= 1000; this.everySecond(); }
    const ms = performance.now() - t0;
    const st = this.tickStats;
    st.ticks++; st.lastMs = ms; st.maxMs = Math.max(st.maxMs, ms); st.avgMs = st.avgMs * 0.98 + ms * 0.02; st.players = this.online.size;
  }

  /** Pick up the nearest drop in reach that fits in the bag; anything that does not fit stays on the ground. */
  private collectDrop(p: Player, inst: MapInstance, auto: boolean): void {
    let full = false;
    for (const d of inst.dropsInReach(p, auto)) {
      if (d.itemId === 'glyph') {
        inst.drops.delete(d.id);
        this.progression.grantGlyph(p, d.glyph ?? 0);
        p.send({ t: 'notify', kind: 'loot', text: `+${d.glyph ?? 0} Glyph` });
        return;
      }
      if (!this.items.give(p.char, d.itemId, d.qty)) { full = true; continue; }
      inst.drops.delete(d.id);
      this.items.patchInventory(p);
      p.send({ t: 'notify', kind: 'loot', text: `Picked up ${this.itemDef(d.itemId)?.name ?? d.itemId}${d.qty > 1 ? ` ×${d.qty}` : ''}` });
      return;
    }
    const now = this.now();
    if (!full || (auto && now < p.nextBagFullNoticeAt)) return;
    p.nextBagFullNoticeAt = now + BAG_FULL_NOTICE_MS;
    p.send({ t: 'error', code: 'full', message: 'Your bag is full.' });
  }

  /** Going to sleep now would lose something: an AI answer on its way, a clan war. */
  busy(): boolean { return (this.ai.busy?.() ?? false) || this.systems.some((s) => s.keepsAwake?.()); }

  private aiThere(): boolean {
    return !this.needsAi || (this.ai.online && (this.ai.state?.().up ?? true));
  }

  private gateMsg(): Extract<S2C, { t: 'gate' }> {
    const until = this.open ? undefined : this.ai.state?.().until;
    return { t: 'gate', open: this.open, ...(until ? { until } : {}) };
  }

  /** Close or open the world with the AI. Everybody is saved where they stand and comes back by themselves. */
  watchAi(): void {
    if (!this.needsAi) return;
    this.ai.pulse?.();
    const there = this.aiThere();
    if (there === this.open) return;
    this.open = there;
    this.log('core', there ? 'the AI is back: the world opens' : 'the AI is gone: the world closes');
    for (const s of this.sessions.values()) {
      const p = s.player;
      if (!there && p && this.sessionOf.get(p.id) === s) {
        this.leaveWorld(p);
        if (s.account) this.accounts.notePlayed(s.account, p.id, this.now());
        s.player = undefined;
      }
      s.send(this.gateMsg());
    }
    if (!there) this.store.flush?.();
  }

  private namesMsg(): Extract<S2C, { t: 'namesToday' }> { return { t: 'namesToday', ...this.nameDay.today() }; }

  /** Whoever is choosing a name sees how many are left; players in the world have no use for it. */
  private tellNames(): void {
    if (!this.nameDay.limit) return;
    const msg = this.namesMsg();
    for (const s of this.sessions.values()) if (!s.player) s.send(msg);
  }

  private everySecond(): void {
    this.watchAi();
    const now = this.now();
    if (this.nameDay.limit && now % 60_000 < 1000) {
      const day = quotaDay(now);
      if (this.toldDay && day !== this.toldDay) this.tellNames();
      this.toldDay = day;
    }
    const hour = new Date(now).getHours();
    for (const p of this.online.values()) {
      const c = p.char;
      bumpDeed(c.ledger, 'playTimeSec');
      if (hour < 5) bumpDeed(c.ledger, 'nightPlaySec');
      if (c.partyId) bumpDeed(c.ledger, 'partyTimeSec');
      if (!p.alive) {
        if (p.animUntil === Number.MAX_SAFE_INTEGER && now - (p.lastCombatAt || now) > 60_000) this.respawn(p);
        continue;
      }
      // regeneration: every 3s; faster out of combat
      if (c.ledger.playTimeSec % 3 === 0) {
        const calm = now - p.lastCombatAt > 6000 ? 3 : 1;
        const regen = p.buffs.filter((b) => b.stat === 'regen').reduce((a, b) => a + b.pct, 0) / 100;
        const mpRegen = p.buffs.filter((b) => b.stat === 'mpregen').reduce((a, b) => a + b.pct, 0) / 100;
        if (c.hp < c.derived.maxHp) p.hp = c.hp + c.derived.maxHp * (0.01 * calm + regen * 0.2);
        if (c.mp < c.derived.maxMp) p.addMp(Math.max(1, Math.round(c.derived.maxMp * (0.015 * calm + mpRegen * 0.2))));
      }
    }
  }

  private broadcastSnapshots(): void {
    for (const inst of this.maps.values()) {
      if (inst.players.size === 0) continue;
      const snap = inst.snapshot();
      let plain: Frame | null = null;
      let packed: Frame | null = null;
      for (const p of inst.players.values()) {
        const s = this.sessionOf.get(p.id);
        if (!s) continue;
        if (s.congested?.()) { inst.fullSnapshotDue = true; continue; } // it may miss a card: resend them all
        if (s.packed) {
          if (!packed) {
            packed = new Frame(JSON.stringify(inst.packer.pack(snap, inst.fullSnapshotDue)));
            inst.fullSnapshotDue = false;
          }
          s.sendFrame(packed);
        } else s.sendFrame(plain ??= new Frame(encode(snap)));
      }
    }
  }

  saveChar(c: CharacterState): void { this.store.set('characters', c.id, c); }
  saveAll(): void { for (const p of this.online.values()) this.saveChar(p.char); }

  // ==========================================================================
  // messaging
  // ==========================================================================
  send(playerId: string, msg: S2C): void { this.online.get(playerId)?.send(msg); }

  broadcastMap(mapId: string, msg: S2C): void {
    const inst = this.maps.get(mapId);
    if (!inst || inst.players.size === 0) return;
    const frame = new Frame(encode(msg));
    for (const p of inst.players.values()) { const s = this.sessionOf.get(p.id); if (msg.t === 'skillFx') s?.meet?.(msg); s?.sendFrame(frame); }
  }

  broadcastAll(msg: S2C): void {
    const frame = new Frame(encode(msg));
    for (const p of this.online.values()) this.sessionOf.get(p.id)?.sendFrame(frame);
  }

  notify(p: Player, kind: Extract<S2C, { t: 'notify' }>['kind'], text: string): void { p.send({ t: 'notify', kind, text }); }
  private err(s: Session, code: string, message: string): void { s.send({ t: 'error', code, message }); }

  // ==========================================================================
  // rules
  // ==========================================================================
  /** Ofir (2026-12-19): S seats are unlimited; rank is decided purely by the algorithm. */
  sSeatAvailable(): boolean {
    return true;
  }

  canAttack(attackerId: string, targetId: string): boolean {
    if (attackerId === targetId) return false;
    const a = this.online.get(attackerId), b = this.online.get(targetId);
    if (!a || !b || a.mapId !== b.mapId || !a.alive || !b.alive) return false;
    const map = MAP_INDEX.get(a.mapId);
    if (!map) return false;
    const dueling = this.dueling(a, b);
    if (!dueling && this.now() < b.respawnShieldUntil) return false;
    if (!dueling && this.guards.some((s) => { try { return s.vetoHarm!(attackerId, targetId); } catch { return false; } })) return false;
    const contestedOk = () => a.char.level >= 30 && b.char.level >= 30 && Math.abs(a.char.level - b.char.level) <= 15;
    if (this.social?.pvpPermission) {
      const reason = this.social.pvpPermission(attackerId, targetId);
      if (!reason) return false;
      return reason === 'contested' ? contestedOk() : true;
    }
    if (dueling) return true;
    if (map.town) return false;
    if (a.char.partyId && a.char.partyId === b.char.partyId) return false;
    if (map.pvp === 'arena') return true;
    if (map.pvp === 'contested') return contestedOk();
    if (b.pvpFlags.has('outlaw')) return true;
    if (flagRefs(a.pvpFlags.get('vendetta')).includes(targetId) || flagRefs(b.pvpFlags.get('vendetta')).includes(attackerId)) return true;
    if (b.pvpFlags.has('bounty')) return true;
    return false;
  }

  /** Why this player may not use skills right now, if any system says so. */
  private castVeto(id: string): string | undefined {
    for (const s of this.bells) { try { const why = s.vetoCast!(id); if (why) return why; } catch { /* free to act */ } }
    return undefined;
  }

  private dueling(a: Player, b: Player): boolean {
    return flagRefs(a.pvpFlags.get('duel')).includes(b.id) && flagRefs(b.pvpFlags.get('duel')).includes(a.id);
  }

  // ==========================================================================
  // world host (callbacks from map instances)
  // ==========================================================================
  private createHost(): WorldHost {
    return {
      now: () => this.now(),
      canAttack: (a, b) => this.canAttack(a, b),
      mobDef: (id) => this.mobDef(id),
      partyOf: (id) => { const p = this.online.get(id); return p && !MAP_INDEX.get(p.mapId)?.stage ? p.char.partyId : undefined; }, // on a stage nobody is healed from the stands
      broadcast: (mapId, msg) => this.broadcastMap(mapId, msg),
      log: (scope, ...args) => this.log(scope, ...args),
      refreshDerived: (id) => { const p = this.online.get(id); if (p) this.progression.refresh(p.char, p); },
      bossLine: (mapId, text) => {
        this.broadcastMap(mapId, { t: 'notify', kind: 'event', text });
        this.broadcastMap(mapId, { t: 'chat', channel: 'map', from: 'Fate', text, time: this.now(), system: true });
      },
      onHitDealt: (src: AttackSource, _target: Combatant, amount: number) => {
        if (src.ownerKind !== 'player') return;
        const p = this.online.get(src.ownerId);
        if (!p) return;
        const l = p.char.ledger;
        bumpDeed(l, 'damageDealt', amount);
        bumpDeed(l, src.hitKind === 'melee' ? 'meleeHits' : src.hitKind === 'ranged' ? 'rangedHits' : 'magicHits');
      },
      onHealDone: (ownerId, amount) => {
        const p = this.online.get(ownerId);
        if (p) bumpDeed(p.char.ledger, 'healingDone', amount);
      },
      onPvpHit: (a, b) => {
        try { this.social?.onPlayerAttack?.(a, b); } catch (err) { this.log('system', 'social.onPlayerAttack threw', err); }
        const pa = this.online.get(a), pb = this.online.get(b);
        if (pa && pb && !this.dueling(pa, pb)) this.hook('onPlayerHit', (sys) => sys.onPlayerHit?.(a, b));
      },
      pvpHpFloor: (a, b) => { const pa = this.online.get(a), pb = this.online.get(b); return pa && pb && this.dueling(pa, pb) ? 1 : 0; },
      clanOf: (id) => { try { return this.social?.clanNameOf?.(id); } catch { return undefined; } },
      courtTitleOf: (id) => {
        for (const s of this.titlers) { try { const t = s.courtTitleOf!(id); if (t) return t; } catch { /* no title */ } }
        return undefined;
      },
      damageTakenMult: (id, from) => {
        let m = 1;
        for (const s of this.shields) { try { m *= s.damageTakenMult!(id, from); } catch { /* unprotected */ } }
        return Number.isFinite(m) ? Math.max(0, m) : 1;
      },
      onMobKilled: (mapId, mob, killerId) => this.onMobKilled(mapId, mob, killerId),
      onPlayerKilled: (mapId, playerId, killerId) => this.onPlayerKilled(mapId, playerId, killerId),
    };
  }

  private onMobKilled(mapId: string, mob: Parameters<WorldHost['onMobKilled']>[1], killerIdRaw: string | undefined): void {
    const inst = this.maps.get(mapId);
    if (!inst) return;
    const contributors = [...mob.contributors.entries()].filter(([id]) => this.online.has(id) && this.online.get(id)!.mapId === mapId);
    const total = contributors.reduce((a, [, d]) => a + d, 0);
    if (total <= 0) return;
    contributors.sort((a, b) => b[1] - a[1]);
    const killerId = killerIdRaw && this.online.has(killerIdRaw) ? killerIdRaw : contributors[0][0];
    const killer = this.online.get(killerId);
    const def = mob.def;

    for (const [pid, dmg] of contributors) {
      const p = this.online.get(pid)!;
      const share = dmg / total;
      const diff = p.char.level - def.level;
      const lvlFactor = diff > 10 ? Math.max(0.1, 1 - 0.08 * (diff - 10)) : diff < -10 ? 1.1 : 1;
      const xp = Math.max(1, Math.round(def.xp * share * lvlFactor));
      let routed = false;
      for (const s of this.systems) {
        if (!s.distributeXp) continue;
        try {
          const out = s.distributeXp(pid, xp, mapId, def.level);
          if (Array.isArray(out)) {
            routed = true;
            for (const r of out) { const rp = this.online.get(r.playerId); if (rp) this.progression.grantXp(rp, r.xp, `kill:${def.id}`); }
            break;
          }
        } catch (err) { this.log('system', `${s.name}.distributeXp threw`, err); }
      }
      if (!routed) this.progression.grantXp(p, Math.round(xp * (this.social?.xpMultiplier?.(pid) ?? 1)), `kill:${def.id}`);
      if (def.boss) {
        bumpDeed(p.char.ledger, 'bossKills');
        if (def.level > p.char.level) bumpDeed(p.char.ledger, 'bossKillsAboveLevel');
        this.progression.grantFatePoints(p.char, Math.max(10, Math.round(150 * share)), `boss:${def.id}`, p);
      }
      if (contributors.some(([oid]) => oid !== pid && RANK_INDEX[this.online.get(oid)!.char.rank] < RANK_INDEX[p.char.rank])) bumpDeed(p.char.ledger, 'helpedLowerRank');
    }
    if (killer) bumpDeed(killer.char.ledger, 'kills');

    // loot
    const fte = killer?.char.stats.fte ?? 0;
    const rng = inst.rng;
    const [gmin, gmax] = def.glyph;
    const glyph = Math.round(rng.range(gmin, gmax) * (1 + fte * 0.002));
    let k = 0;
    const spot = () => mob.x + (k++ - 1) * 16 * (k % 2 === 0 ? 1 : -1);
    if (glyph > 0 && rng.chance(def.boss ? 1 : 0.7)) inst.addDrop('glyph', 1, spot(), mob.y, killerId, glyph);
    if (killer) for (const id of this.loot.roll(killer.char, def, 1 + fte * 0.003, rng)) inst.addDrop(id, 1, spot(), mob.y, killerId);
    // a boss thanks everyone who did their part, each with gear of their own
    if (def.boss) for (const [pid, dmg] of contributors) {
      if (dmg < total * BOSS_SHARE) continue;
      for (const id of this.loot.bossGift(this.online.get(pid)!.char, def.level, rng)) inst.addDrop(id, 1, spot(), mob.y, pid);
    }
    this.hook('onKill', (s) => s.onKill?.(killerId, { kind: 'mob', id: mob.id, mobId: def.id, boss: def.boss, level: def.level, mapId }));
    if (def.boss) this.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `${def.name} has fallen to ${killer?.name ?? 'the unknown'} in ${inst.map.name}.`, time: this.now(), system: true });
  }

  private onPlayerKilled(mapId: string, playerId: string, killerId: string | undefined): void {
    const p = this.online.get(playerId);
    if (!p) return;
    const c = p.char;
    p.lastCombatAt = this.now();
    bumpDeed(c.ledger, 'deaths');
    const map = MAP_INDEX.get(mapId);
    const killer = killerId ? this.online.get(killerId) : undefined;
    if (killer) {
      bumpDeed(killer.char.ledger, 'pvpWins');
      bumpDeed(c.ledger, 'pvpLosses');
      this.hook('onKill', (s) => s.onKill?.(killer.id, { kind: 'player', id: p.id, level: c.level, mapId }));
      this.broadcastMap(mapId, { t: 'chat', channel: 'map', from: 'Fate', text: `${killer.name} defeated ${p.name}.`, time: this.now(), system: true });
    } else if (RANK_INDEX[c.rank] >= RANK_INDEX.B) {
      this.progression.grantFatePoints(c, -10 * (map?.rankReq ? 3 : 1), 'death', p);
    }
    if (map?.pvp === 'contested') {
      c.xp = Math.max(0, c.xp - Math.round(c.xpToNext * 0.03));
      p.send({ t: 'selfPatch', patch: { xp: c.xp } });
    }
    this.hook('onDeath', (s) => s.onDeath?.(playerId, killerId));
    p.send({ t: 'notify', kind: 'warning', text: 'You have fallen. Your name endures — respawn in Hearthmere.' });
  }

  // ==========================================================================
  // system context
  // ==========================================================================
  private createContext(): SystemContext {
    const charFor = (id: string): CharacterState | undefined => this.online.get(id)?.char ?? this.store.get<CharacterState>('characters', id);
    return {
      players: () => this.online.values(),
      playerById: (id) => this.online.get(id),
      playerByName: (name) => this.byName.get(String(name).toLowerCase()),
      playersOnMap: (mapId) => [...(this.maps.get(mapId)?.players.values() ?? [])],
      map: (id) => MAP_INDEX.get(id),
      maps: () => MAPS,
      mobDef: (id) => this.mobDef(id),
      itemDef: (id) => this.itemDef(id),
      itemDefs: () => [...this.itemIndex.values()],
      send: (id, msg) => this.send(id, msg),
      broadcastMap: (mapId, msg) => this.broadcastMap(mapId, msg),
      broadcastAll: (msg) => this.broadcastAll(msg),
      grantXp: (id, amount, reason) => { const p = this.online.get(id); if (p) this.progression.grantXp(p, amount, reason); },
      grantGlyph: (id, amount) => { const p = this.online.get(id); if (p) this.progression.grantGlyph(p, amount); else { const c = charFor(id); if (c) { c.glyph = Math.max(0, c.glyph + amount); this.saveChar(c); } } },
      grantFatePoints: (id, amount, reason) => { const c = charFor(id); if (c) { this.progression.grantFatePoints(c, amount, reason, this.online.get(id)); this.saveChar(c); } },
      giveItem: (id, itemId, qty) => {
        const c = charFor(id);
        if (!c) return false;
        const ok = this.items.give(c, itemId, qty);
        const p = this.online.get(id);
        if (ok && p) this.items.patchInventory(p);
        if (ok && !p) this.saveChar(c);
        return ok;
      },
      takeItem: (id, uid, qty) => {
        const c = charFor(id);
        if (!c) return false;
        const ok = this.items.take(c, uid, qty);
        const p = this.online.get(id);
        if (ok && p) this.items.patchInventory(p);
        if (ok && !p) this.saveChar(c);
        return ok;
      },
      setRank: (id, rank, reason) => { const c = charFor(id); if (c && RANKS.includes(rank)) this.progression.setRank(c, rank, reason); },
      pushSelf: (id) => { const p = this.online.get(id); if (p) p.send({ t: 'self', character: this.items.dressed(p.char) }); },
      setPvpFlag: (id, flag, on, meta) => {
        const p = this.online.get(id);
        if (!p) return;
        if (on) p.pvpFlags.set(flag as PvpFlag, meta ?? {}); else p.pvpFlags.delete(flag as PvpFlag);
      },
      canAttack: (a, b) => this.canAttack(a, b),
      spawnMobs: (mapId, mobId, count, x, w, opts) => this.maps.get(mapId)?.spawnMobs(mobId, count, x, w, opts) ?? [],
      despawnTagged: (mapId, tag) => this.maps.get(mapId)?.despawnTagged(tag),
      setMapEvent: (mapId, event) => { const inst = this.maps.get(mapId); if (inst) inst.event = event; },
      castSkillAs: (id, skill, aimX, aimY, facing) => {
        const p = this.online.get(id), inst = p && this.mapOf(p);
        if (inst && this.castVeto(id)) return 'busy';
        return inst ? inst.castSkill(p, skill, aimX, aimY, facing, false) : 'offline';
      },
      moveTo: (id, mapId, x, y) => {
        const p = this.online.get(id), map = MAP_INDEX.get(mapId);
        if (!p || !map) return false;
        const spot = this.defaultSpawn(map);
        this.placeOnMap(p, mapId, x ?? spot.x, y ?? spot.y, p.mapId);
        return true;
      },
      now: () => this.now(),
      log: (scope, ...args) => this.log(scope, ...args),
      ai: this.ai,
      storage: this.store,
      sSeatAvailable: () => this.sSeatAvailable(),
      snapOf: (id) => { const p = this.online.get(id); return p ? this.maps.get(p.mapId)?.playerSnap(p) : undefined; },
    };
  }

  // ==========================================================================
  // sessions
  // ==========================================================================
  connect(s: Session): void { this.sessions.set(s.id, s); }

  disconnect(s: Session): void {
    this.sessions.delete(s.id);
    const p = s.player;
    if (!p || this.sessionOf.get(p.id) !== s) return;
    this.leaveWorld(p);
    if (s.account) this.accounts.touch(s.account, this.now());
  }

  private leaveWorld(p: Player): void {
    this.hook('onPlayerLeave', (sys) => sys.onPlayerLeave?.(p));
    this.maps.get(p.mapId)?.removePlayer(p.id);
    this.online.delete(p.id);
    this.byName.delete(p.name.toLowerCase());
    this.sessionOf.delete(p.id);
    if (!p.alive) { p.char.hp = Math.max(1, Math.round(p.char.derived.maxHp * 0.5)); p.char.mapId = TOWN_MAP_ID; }
    this.saveChar(p.char);
  }

  async handle(s: Session, msg: C2S): Promise<void> {
    if (!msg || typeof msg !== 'object' || typeof (msg as { t?: unknown }).t !== 'string') return;
    try {
      switch (msg.t) {
        case 'hello': return this.onHello(s, msg);
        case 'ping': s.send({ t: 'pong', ts: Number(msg.ts) || 0, serverTime: this.now() }); return;
        case 'checkName': return this.onCheckName(s, msg.name);
        case 'createCharacter': return await this.onCreate(s, msg.name);
        case 'login': return this.onLogin(s, msg.token, msg.charId);
        case 'listCharacters': return this.sendRoster(s);
        case 'goHome': return this.onGoHome(s);
        case 'makeLoginCode': return this.onMakeLoginCode(s);
        case 'useLoginCode': return this.onUseLoginCode(s, msg.code);
        default: break;
      }
      const p = s.player;
      if (!p && !this.open) return;
      if (!p) { this.err(s, 'not_in_world', 'Create or log in to a character first.'); return; }
      if (msg.t === 'chat' && typeof msg.text === 'string' && msg.text.startsWith('/') && (this.dev || p.staff) && this.devCommand(p, msg.text)) return;
      const sys = this.routes.get(msg.t);
      if (sys?.onMessage) { await sys.onMessage(p, msg); return; }
      await this.coreMessage(p, msg);
    } catch (err) {
      this.log('net', `handler for '${msg.t}' failed`, err);
      this.err(s, 'server', 'Something went wrong.');
    }
  }

  private onHello(s: Session, msg: Extract<C2S, { t: 'hello' }>): void {
    const acc = this.accounts.byTokenValue(msg.token);
    if (acc) this.attach(s, acc);
    s.packed = msg.packed === true;
    s.send({ t: 'welcome', serverTime: this.now(), version: SERVER_VERSION, ...(this.build ? { build: this.build } : {}) });
    if (!this.open) s.send(this.gateMsg());
    if (this.nameDay.limit) s.send(this.namesMsg());
  }

  private onMakeLoginCode(s: Session): void {
    if (!s.account) { this.err(s, 'login_code', 'Create a character first.'); return; }
    s.send({ t: 'loginCode', code: this.accounts.makeLoginCode(s.account) });
  }

  private onUseLoginCode(s: Session, code: unknown): void {
    if (s.player) { this.err(s, 'login_code', 'Leave the world first.'); return; }
    if (!this.codeTries.take(s.ip, this.now())) { this.err(s, 'login_code', 'Too many tries. Wait ten minutes.'); return; }
    const account = this.accounts.byLoginCodeValue(code);
    if (!account) { this.err(s, 'login_code', 'That code opens no door. Check it and try again.'); return; }
    this.attach(s, account);
    s.send({ t: 'account', token: account.token });
    this.sendRoster(s);
  }

  private onCheckName(s: Session, raw: unknown): void {
    const name = String(raw ?? '').slice(0, 64);
    const v = this.adapters.names.validateName(name);
    if (!v.ok) { s.send({ t: 'nameCheck', name, available: false, reason: v.message ?? v.error }); return; }
    const av = this.accounts.nameAvailability(v.canonical, this.now());
    if (!av.available) {
      s.send({ t: 'nameCheck', name: v.display, available: false, reason: av.reason === 'taken' ? 'That name is already written in the Book of Fate.' : 'That name is resting. It returns to the world soon.' });
      return;
    }
    let omen: string | undefined;
    try { omen = this.adapters.names.omenFor(this.adapters.names.analyzeName(v.display)); } catch { omen = undefined; }
    s.send({ t: 'nameCheck', name: v.display, available: true, ...(omen ? { omen } : {}) });
  }

  /** This connection plays this account. Where it comes from decides if the AI may be used for its characters. */
  private attach(s: Session, account: Account): void {
    s.account = account;
    const out = !this.aiEverywhere && isEurope(s.ip);
    if (out !== !!account.noAi) {
      if (out) account.noAi = true; else delete account.noAi;
      this.accounts.save(account);
    }
    this.leaveOutOfAi(account, out);
  }

  private leaveOutOfAi(account: Account, out: boolean): void {
    for (const id of account.characterIds) {
      const name = this.store.get<CharacterState>('characters', id)?.genome?.display.toLowerCase();
      if (name) { if (out) this.noAi.add(name); else this.noAi.delete(name); }
    }
  }

  private async onCreate(s: Session, raw: unknown): Promise<void> {
    if (s.creating) return;
    if (!this.open) { s.send(this.gateMsg()); return; }
    s.creating = true;
    let place = false, born = false;
    try {
      const now = this.now();
      const names = this.adapters.names;
      const v = names.validateName(String(raw ?? '').slice(0, 64));
      if (!v.ok) { this.err(s, `name_${v.error ?? 'invalid'}`, v.message ?? 'That name cannot be written.'); return; }
      const account = s.account ?? this.accounts.create(now);
      this.attach(s, account);
      const left = this.accounts.creationsLeft(account, now);
      if (!this.dev && !account.staff && left !== null && left <= 0) {
        const n = this.accounts.creationsPerDay;
        this.err(s, 'create_limit', `Fate allows ${n} new name${n === 1 ? '' : 's'} per day. Return tomorrow.`);
        return;
      }
      if (!this.accounts.nameAvailability(v.canonical, now).available) { this.err(s, 'name_taken', 'That name is already written in the Book of Fate.'); return; }

      if (!this.dev && !account.staff) {
        const got = this.nameDay.take();
        if (got === 'full') { s.send(this.namesMsg()); this.err(s, 'names_out', 'All new names of today are written. Come back tomorrow.'); return; }
        if (got === 'busy') { this.err(s, 'ai_busy', 'The last names of today are being written right now. Try again in a minute.'); return; }
        place = true;
      }

      if (!this.dev && !this.newNames.take(s.ip, now)) { this.err(s, 'create_limit', 'Too many new names from your network. Try again in an hour.'); return; }

      if (account.noAi) this.noAi.add(v.display.toLowerCase()); // before the AI could hear of it
      const genome = this.ai.online
        ? await names.analyzeNameWithAi(v.display, this.ai, NAME_AI_TIMEOUT_MS)
        : names.analyzeName(v.display);
      const path = this.ai.online && this.ai.designArts ? await this.ai.designArts({ genome, rank: genome.birthRank, jobs: [] }).catch(() => null) : null;
      if (path) genome.arts = path;
      else if (this.needsAi) {
        if (this.ai.leavesOut?.(v.display)) this.err(s, 'ai_region', 'New names are written by an AI that may not be used from your region yet.');
        else this.err(s, 'ai_busy', 'Fate could not write the attacks of this name just now. The name is still free: try again in a minute.');
        return;
      }
      // they left while it was written: a name must not be taken by somebody who will never hear of it
      if (!this.sessions.has(s.id)) return;
      if (!this.accounts.claimName(v.canonical, 'pending', this.now())) { this.err(s, 'name_taken', 'Someone wrote that name a heartbeat before you.'); return; }

      const charId = `c_${randomBytes(8).toString('hex')}`;
      let rank: Rank = genome.birthRank;
      const titles: string[] = [];
      if (rank === 'S' && !this.sSeatAvailable()) { rank = 'A'; titles.push('Unseated Sovereign'); }
      const forge = this.adapters.forge;
      const out = forge.forgeJob({
        genome, rank, rankPower: genome.rankPower, jobIndex: 0, level: 1, deeds: forge.deedVectorFromLedger(emptyLedger()), previousSkills: [],
      }, null);
      const starting: { itemId: string; qty: number; uid: string }[] = [];
      const char = createCharacterState({
        id: charId, genome, rank, job: out.job, skills: [...out.newSkills, ...out.upgradedSkills], mapId: startMapFor(rank),
        startingItems: starting, titles, now: this.now(),
      });
      if (!path) char.pathPending = true;
      for (const [id, qty] of [['potion_hp_s', 20], ['potion_mp_s', 10], ['scroll_return', 1]] as const) this.items.give(char, id, qty);
      const weaponId = `wpn_${genome.appearance.weapon}_t1`;
      if (genome.appearance.weapon !== 'none' && this.itemDef(weaponId)) {
        char.equipment.weapon = { itemId: weaponId, qty: 1, uid: `i_${randomBytes(6).toString('hex')}` };
      }
      this.progression.refresh(char);
      char.hp = char.derived.maxHp; char.mp = char.derived.maxMp;
      if (account.staff) char.titles.push('Staff');

      this.store.set('names', v.canonical, { canonical: v.canonical, charId, status: 'active', since: this.now() });
      this.saveChar(char);
      this.accounts.noteCreation(account, charId, this.now());
      born = true;
      this.log('core', `created ${genome.display} (${genome.birthRank}${rank !== genome.birthRank ? `→${rank}` : ''}, power ${genome.rankPower}, ${genome.archetype})`);

      s.send({
        t: 'characterCreated', token: account.token, character: this.items.dressed(char),
        reveal: { rank: genome.birthRank, rankPower: genome.rankPower, concept: genome.concept, omen: names.omenFor(genome) },
      });
      // creating while already playing switches to the new character (the old one is saved)
      if (s.player) this.leaveWorld(s.player);
      this.enterWorld(s, char, account);
      if (s.player) { const born = s.player; this.hook('onCharacterCreated', (sys) => sys.onCharacterCreated?.(born, genome.birthRank)); }
    } finally {
      if (place) this.nameDay.done(born);
      if (place && born) this.tellNames();
      s.creating = false;
    }
  }

  private onLogin(s: Session, token: unknown, wanted?: unknown): void {
    const account = this.accounts.byTokenValue(typeof token === 'string' ? token : undefined);
    if (!account) { this.err(s, 'bad_token', 'That token is not known here.'); return; }
    this.attach(s, account);
    if (!this.open) { s.send(this.gateMsg()); return; }
    // A roster pick must be one of this account's own characters.
    const picked = typeof wanted === 'string' && account.characterIds.includes(wanted) ? wanted : undefined;
    if (typeof wanted === 'string' && !picked) { this.err(s, 'not_your_character', 'That name is not yours to wear.'); return; }
    const charId = picked ?? account.lastCharId ?? account.characterIds[account.characterIds.length - 1];
    const char = charId ? this.store.get<CharacterState>('characters', charId) : undefined;
    if (!char) { this.err(s, 'no_character', 'This account has no character yet.'); return; }
    this.restyleSkills(char);
    if (s.player && s.player.id === char.id) { s.send({ t: 'loggedIn', character: this.items.dressed(char) }); return; }
    if (s.player) { this.leaveWorld(s.player); s.player = undefined; }
    this.accounts.notePlayed(account, char.id, this.now());
    s.send({ t: 'loggedIn', character: this.items.dressed(char) });
    this.enterWorld(s, char, account);
  }

  /**
   * Characters forged before skill styles existed get their visuals completed on load
   * (motion/trail/impact/cast/pose/vary). Style only: numbers and budgets are untouched.
   */
  private restyleSkills(char: CharacterState): void {
    if (!Array.isArray(char.skills)) return;
    let changed = this.renewSkills(char);
    char.skills = char.skills.map((sk) => {
      const next = this.adapters.forge.restyleSkill(sk, char.genome);
      if (next !== sk) changed = true;
      return next;
    });
    if (changed) this.store.set('characters', char.id, char);
  }

  /**
   * Skills stored by an older forge: known characters receive the moves made for them, everyone else's
   * attacks stop waiting. Rank, level and jobs are untouched, and the bar keeps every slot that still fits.
   */
  renewSkills(char: CharacterState): boolean {
    learnPath(char.genome.arts);
    const next = this.adapters.forge.renewSkills?.(char.genome, char.skills, {
      rank: char.job?.rankAtAdvancement ?? char.rank, rankPower: char.genome.rankPower, level: char.job?.level ?? char.level, jobIndex: char.job?.index ?? 0,
    });
    if (!next) return false;
    const had = new Set(char.skills.map((s) => s.id));
    const byId = new Map(next.map((s) => [s.id, s]));
    char.skills = next;
    char.hotbar = char.hotbar.map((id) => (id && had.has(id) && (byId.get(id)?.kind ?? 'passive') === 'passive' ? null : id));
    for (const job of [...(char.jobHistory ?? []), char.job]) if (job) job.skillIds = next.filter((s) => s.jobIndex === job.index).map((s) => s.id);
    placeOnHotbar(char.hotbar, next.filter((s) => !had.has(s.id)), next);
    return true;
  }

  /** Leave the world (the character is saved) and show the home screen. */
  private onGoHome(s: Session): void {
    const p = s.player;
    if (p && this.sessionOf.get(p.id) === s) {
      this.leaveWorld(p);
      if (s.account) this.accounts.notePlayed(s.account, p.id, this.now());
    }
    s.player = undefined;
    this.sendRoster(s);
  }

  /** Every character on the session's account, for the home screen. */
  private sendRoster(s: Session): void {
    const account = s.account;
    const now = this.now();
    const characters: CharacterSummary[] = [];
    if (account) {
      for (const id of account.characterIds) {
        const c = this.store.get<CharacterState>('characters', id);
        if (!c) continue;
        const g = this.items.dressed(c).genome;
        characters.push({
          id: c.id, name: g.display, rank: c.rank, rankPower: g.rankPower, birthRank: g.birthRank,
          level: c.level, jobTitle: c.job.title, mapId: c.mapId, mapName: MAP_INDEX.get(c.mapId)?.name ?? 'Hearthmere',
          archetype: g.archetype, concept: g.concept, elements: [...g.elements], appearance: g.appearance, palette: g.palette,
          flags: [...g.flags], titles: [...c.titles], fatePoints: c.fatePoints, glyph: c.glyph, createdAt: c.createdAt,
          lastPlayed: account.lastPlayed?.[c.id] ?? c.createdAt, online: this.online.has(c.id),
        });
      }
    }
    const unlimited = this.dev || !!account?.staff;
    s.send({
      t: 'roster', characters, lastCharId: account?.lastCharId ?? null,
      creationsLeft: unlimited ? null : account ? this.accounts.creationsLeft(account, now) : (this.accounts.creationsPerDay > 0 ? this.accounts.creationsPerDay : null),
      creationsPerDay: unlimited ? 0 : this.accounts.creationsPerDay,
    });
  }

  private enterWorld(s: Session, char: CharacterState, account: Account): void {
    const existing = this.online.get(char.id);
    if (existing) {
      const old = this.sessionOf.get(char.id);
      this.leaveWorld(existing);
      if (old && old !== s) { old.player = undefined; old.send({ t: 'error', code: 'session_replaced', message: 'This character logged in elsewhere.' }); old.close(4000, 'replaced'); }
    }
    const p = new Player(char, (m) => s.send(m), account.id, !!account.staff, this.adapters.forge.basicAttackFor(char.genome), this.now());
    s.player = p;
    this.online.set(p.id, p);
    this.byName.set(p.name.toLowerCase(), p);
    this.sessionOf.set(p.id, s);
    char.fpToPromote = fpThreshold(char.rank); // saved characters follow the current ladder
    this.progression.refresh(char);
    if (char.hp <= 0) char.hp = Math.max(1, Math.round(char.derived.maxHp * 0.5));
    let mapId = this.maps.has(char.mapId) ? char.mapId : TOWN_MAP_ID;
    const req = MAP_INDEX.get(mapId)?.rankReq;
    if (req && RANK_INDEX[char.rank] < RANK_INDEX[req]) mapId = TOWN_MAP_ID;
    const spawn = this.defaultSpawn(MAP_INDEX.get(mapId)!);
    this.placeOnMap(p, mapId, spawn.x, spawn.y, null);
    p.respawnShieldUntil = this.now() + 3000;
    this.hook('onPlayerJoin', (sys) => sys.onPlayerJoin?.(p));
    this.arts.nudge(char);
  }

  // ==========================================================================
  // maps
  // ==========================================================================
  defaultSpawn(map: MapDef): { x: number; y: number } {
    if (map.town) return { x: Math.round(map.width * 0.44), y: map.groundY };
    const p = map.portals[0];
    return p ? { x: p.x + 36, y: p.y } : { x: 100, y: map.groundY };
  }

  /** Move a player into a map instance and send mapEnter. `from` null = login. */
  placeOnMap(p: Player, mapId: string, x: number, y: number, from: string | null): void {
    const inst = this.maps.get(mapId);
    if (!inst) return;
    if (from) this.maps.get(from)?.removePlayer(p.id);
    inst.addPlayer(p, x, y);
    const l = p.char.ledger;
    if (!l.mapsVisited.includes(mapId)) { l.mapsVisited.push(mapId); l.sinceAdvance.mapsVisited += 1; }
    const mobDefs = inst.mobDefIds().map((id) => this.mobDef(id)).filter((m): m is MobDef => !!m);
    p.send({ t: 'mapEnter', map: inst.map, mobDefs, itemDefs: this.newItemDefs(p), youId: p.id, spawnX: x, spawnY: y });
    this.items.introduceLooks(p, [...inst.players.values()]);
    for (const other of inst.players.values()) if (other.transform) p.send({ t: 'transform', entityId: other.id, visual: other.transform.visual });
    if (from && from !== mapId) this.hook('onMapChange', (s) => s.onMapChange?.(p, from, mapId));
  }

  /** The catalogue is large and never changes while the server runs: each login gets it once. */
  private newItemDefs(p: Player): ItemDef[] {
    if (p.knowsItems) return [];
    p.knowsItems = true;
    return [...this.itemIndex.values()];
  }

  changeMap(p: Player, mapId: string, portalId?: string): boolean {
    const map = MAP_INDEX.get(mapId);
    if (!map) return false;
    const portal = portalId ? map.portals.find((q) => q.id === portalId) : undefined;
    const spot = portal ? { x: portal.x, y: portal.y } : this.defaultSpawn(map);
    this.placeOnMap(p, mapId, spot.x, spot.y, p.mapId);
    return true;
  }

  teleportTown(p: Player): void { this.changeMap(p, TOWN_MAP_ID); }

  respawn(p: Player): void {
    if (p.alive) return;
    const c = p.char;
    c.hp = Math.max(1, Math.round(c.derived.maxHp * 0.5));
    c.mp = Math.max(c.mp, Math.round(c.derived.maxMp * 0.5));
    p.animOverride = null; p.animUntil = 0;
    p.statuses.clear();
    const now = this.now();
    p.respawnShieldUntil = now + 3000;
    p.invulnUntil = now + 3000;
    this.changeMap(p, TOWN_MAP_ID);
    p.send({ t: 'selfPatch', patch: { hp: c.hp, mp: c.mp } });
  }

  private usePortal(p: Player, portalId: string): void {
    const inst = this.mapOf(p);
    const portal = inst?.map.portals.find((q) => q.id === portalId);
    if (!inst || !portal) { p.send({ t: 'error', code: 'portal', message: 'There is no gate here.' }); return; }
    if (!p.alive) return;
    if (Math.abs(portal.x - p.x) > 52 || Math.abs(portal.y - p.y) > 70) { p.send({ t: 'error', code: 'portal_far', message: 'Step closer to the gate.' }); return; }
    const target = MAP_INDEX.get(portal.toMap);
    if (!target) return;
    const req = portal.rankReq ?? target.rankReq;
    if (req && RANK_INDEX[p.char.rank] < RANK_INDEX[req]) {
      p.send({ t: 'error', code: 'rank_gate', message: `The gate does not open for you. ${target.name} admits rank ${req} and above.` });
      return;
    }
    this.changeMap(p, target.id, portal.toPortal);
  }

  // ==========================================================================
  // core message handlers
  // ==========================================================================
  private async coreMessage(p: Player, msg: C2S): Promise<void> {
    const inst = this.mapOf(p);
    switch (msg.t) {
      case 'input': {
        const i = msg.input;
        if (!i || typeof i.seq !== 'number') return;
        if (p.inputs.length < 90) p.inputs.push({ seq: i.seq, left: !!i.left, right: !!i.right, up: !!i.up, down: !!i.down, jump: !!i.jump, dtMs: Number(i.dtMs) || 0 });
        return;
      }
      case 'cast': {
        const skill = p.char.skills.find((s) => s.id === msg.skillId);
        if (!skill || !inst) { p.send({ t: 'error', code: 'skill', message: 'You do not know that skill.' }); return; }
        const veto = this.castVeto(p.id);
        if (veto) { p.send({ t: 'error', code: 'cast_veto', message: veto }); return; }
        const err = inst.castSkill(p, skill, Number(msg.aimX), Number(msg.aimY), msg.facing === -1 ? -1 : 1, false);
        if (err && err !== 'cooldown' && err !== 'busy') p.send({ t: 'error', code: `cast_${err}`, message: CAST_ERRORS[err] ?? 'You cannot do that now.' });
        return;
      }
      case 'basicAttack': {
        if (!inst || this.castVeto(p.id)) return;
        const facing = msg.facing === -1 ? -1 : 1;
        inst.castSkill(p, p.basic, p.x + facing * 200, p.y - 22, facing, true);
        return;
      }
      case 'usePortal': return this.usePortal(p, String(msg.portalId));
      case 'respawn': return this.respawn(p);
      case 'pickup': {
        if (!inst || !p.alive) return;
        this.collectDrop(p, inst, false);
        return;
      }
      case 'allocateStat': {
        const stat = msg.stat as keyof Stats;
        const amount = Math.floor(Number(msg.amount));
        if (!STAT_KEYS.includes(stat) || !(amount > 0) || amount > p.char.freeStatPoints) return;
        p.char.stats[stat] += amount;
        p.char.freeStatPoints -= amount;
        this.progression.refresh(p.char, p);
        p.send({ t: 'selfPatch', patch: { stats: p.char.stats, freeStatPoints: p.char.freeStatPoints, derived: p.char.derived } });
        return;
      }
      case 'setHotbar': {
        const slot = Math.floor(Number(msg.slot));
        if (!(slot >= 0 && slot < 10)) return;
        const ref = msg.ref;
        if (ref !== null && !p.char.skills.some((s) => s.id === ref) && !this.itemDef(String(ref)) && !p.char.inventory.some((e) => e.uid === ref)) return;
        p.char.hotbar[slot] = ref === null ? null : String(ref);
        p.send({ t: 'selfPatch', patch: { hotbar: p.char.hotbar } });
        return;
      }
      case 'useItem': return this.items.use(p, String(msg.uid));
      case 'equip': return this.items.equip(p, String(msg.uid));
      case 'unequip': return this.items.unequip(p, String(msg.slot));
      case 'shopBuy': return this.items.buy(p, String(msg.npcId), String(msg.itemId), Number(msg.qty));
      case 'shopSell': return this.items.sell(p, String(msg.uid), Number(msg.qty));
      case 'npcInteract': return await this.npcInteract(p, String(msg.npcId));
      case 'advanceJob': return await this.progression.advanceJob(p);
      case 'chat': return this.chat(p, msg);
      default:
        p.send({ t: 'error', code: 'unavailable', message: `'${msg.t}' is not available on this server yet.` });
    }
  }

  private async npcInteract(p: Player, npcId: string): Promise<void> {
    const inst = this.mapOf(p);
    const npc = inst?.map.npcs.find((n) => n.id === npcId);
    if (!inst || !npc) return;
    if (Math.abs(npc.x - p.x) > 220 || Math.abs(npc.y - p.y) > 160) { p.send({ t: 'error', code: 'npc_far', message: 'Walk closer to talk.' }); return; }
    const c = p.char;
    if ((npc.role === 'shop' && this.routes.has('shopBuy')) || (npc.role === 'market' && this.routes.has('market'))) {
      // the economy system opens its own shop window from onNpcInteract
      this.hook('onNpcInteract', (s) => s.onNpcInteract?.(p, npc.id));
      return;
    }
    let lines = [...npc.lines];
    if (this.ai.online) {
      const recent = [`level ${c.level}`, `${c.ledger.kills} kills`, `${c.ledger.deaths} deaths`, c.job.title];
      const line = await withTimeout(this.ai.npcLine({ npcName: npc.name, npcRole: npc.role, playerName: c.genome.display, rank: c.rank, concept: c.genome.concept, recent }), NPC_LINE_TIMEOUT_MS);
      if (line) lines = [line, ...lines];
    }
    const dialog: Extract<S2C, { t: 'npcDialog' }> = { t: 'npcDialog', npcId: npc.id, name: npc.name, lines };
    if (npc.role === 'shop') {
      const shop = this.items.shopFor(p, npc.id);
      if (shop) dialog.shop = shop.shop.items.map((i) => ({ itemId: i.id, price: this.adapters.shops.buyPrice(i, c.rank) }));
    }
    if (npc.role === 'job') {
      dialog.canAdvance = canAdvance(c);
      if (!dialog.canAdvance) {
        const next = [1, 10, 30, 60, 100, 150][c.job.index + 1];
        dialog.lines = [...dialog.lines, next ? `Return at level ${next}. Your next chapter waits.` : 'Your story is complete. Live it well.'];
      }
    }
    for (const s of this.systems) {
      if (!s.onNpcInteract) continue;
      try {
        const extra = s.onNpcInteract(p, npc.id);
        if (extra?.lines?.length) dialog.lines = [...dialog.lines, ...extra.lines];
        if (extra?.quests?.length) dialog.quests = [...(dialog.quests ?? []), ...extra.quests];
      } catch (err) { this.log('system', `${s.name}.onNpcInteract threw`, err); }
    }
    p.send(dialog);
  }

  private chat(p: Player, msg: Extract<C2S, { t: 'chat' }>): void {
    const text = String(msg.text ?? '').trim().slice(0, 200);
    if (!text) return;
    const line: S2C = { t: 'chat', channel: msg.channel, from: p.name, fromRank: p.char.rank, text, time: this.now() };
    switch (msg.channel) {
      case 'world': this.broadcastAll(line); return;
      case 'whisper': {
        const to = msg.to ? this.byName.get(msg.to.toLowerCase()) : undefined;
        if (!to) { p.send({ t: 'error', code: 'whisper', message: 'No one by that name is listening.' }); return; }
        to.send(line); p.send(line); return;
      }
      case 'party':
      case 'clan': {
        const key = msg.channel === 'party' ? p.char.partyId : p.char.clanId;
        if (!key) { p.send({ t: 'error', code: 'chat', message: `You are not in a ${msg.channel}.` }); return; }
        for (const o of this.online.values()) if ((msg.channel === 'party' ? o.char.partyId : o.char.clanId) === key) o.send(line);
        return;
      }
      default: this.broadcastMap(p.mapId, line);
    }
  }

  // ==========================================================================
  // dev / staff commands
  // ==========================================================================
  /** Returns false for commands it does not know (they fall through to chat systems). */
  private devCommand(p: Player, text: string): boolean {
    const [cmd, ...args] = text.slice(1).trim().split(/\s+/);
    if (!DEV_COMMANDS.has(cmd)) return false;
    const c = p.char;
    const reply = (t: string) => p.send({ t: 'chat', channel: 'system', from: 'Fate', text: t, time: this.now(), system: true });
    switch (cmd) {
      case 'level': {
        const target = Math.max(1, Math.min(200, Number(args[0]) || c.level + 1));
        while (c.level < target) this.progression.grantXp(p, c.xpToNext - c.xp, 'dev');
        reply(`Level ${c.level}.`); return true;
      }
      case 'xp': this.progression.grantXp(p, Number(args[0]) || 100, 'dev'); return true;
      case 'glyph': this.progression.grantGlyph(p, Number(args[0]) || 1000); return true;
      case 'fp': this.progression.grantFatePoints(c, Number(args[0]) || 100, 'dev', p); return true;
      case 'rank': if (RANKS.includes(args[0] as Rank)) this.progression.setRank(c, args[0] as Rank, 'dev'); return true;
      case 'tp': if (!this.changeMap(p, args[0] ?? TOWN_MAP_ID, args[1])) reply('Unknown map.'); return true;
      case 'heal': p.hp = c.derived.maxHp; p.addMp(c.derived.maxMp); return true;
      case 'spawn': { const ids = this.mapOf(p)?.spawnMobs(args[0] ?? 'puddle_slime', Number(args[1]) || 1, p.x - 100, 200) ?? []; reply(`Spawned ${ids.length}.`); return true; }
      case 'advance': void this.progression.advanceJob(p, true); return true;
      case 'item': { const ok = this.items.give(c, args[0] ?? '', Number(args[1]) || 1); if (ok) this.items.patchInventory(p); reply(ok ? 'Given.' : 'Unknown item.'); return true; }
      case 'where': reply(`${p.mapId} @ ${Math.round(p.x)},${Math.round(p.y)}`); return true;
      case 'stats': reply(`tick avg ${this.tickStats.avgMs.toFixed(2)}ms max ${this.tickStats.maxMs.toFixed(2)}ms, ${this.online.size} online, adapters ${JSON.stringify(this.adapters.status())}`); return true;
      case 'rivals': if (this.dev) reply(legendFor(this.ctx)?.hub.rivals.force(args[0], args[1]) ?? 'No legends here.'); return true;
      case 'help': default: reply('Commands: /level n, /xp n, /glyph n, /fp n, /rank X, /tp map [portal], /heal, /spawn mob n, /advance, /item id n, /where, /stats, /rivals [nameA nameB]'); return true;
    }
  }
}

const DEV_COMMANDS = new Set(['level', 'xp', 'glyph', 'fp', 'rank', 'tp', 'heal', 'spawn', 'advance', 'item', 'where', 'stats', 'rivals', 'help']);

/** ids referenced by a pvp flag's meta: opponentId / targetId / with / target / targets[] */
function flagRefs(m: Record<string, unknown> | undefined): unknown[] {
  if (!m) return [];
  const list = Array.isArray(m.targets) ? m.targets : [];
  return [m.opponentId, m.targetId, m.with, m.target, ...list].filter((v) => v !== undefined);
}

const CAST_ERRORS: Record<string, string> = {
  dead: 'You cannot act while fallen.', passive: 'That skill is always active.', stunned: 'You cannot act right now.',
  silenced: 'You are silenced.', mp: 'Not enough MP.',
};
