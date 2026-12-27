// ============================================================================
// Server-internal contract between the core (net/world/sim) and pluggable
// systems (social/economy, events/quests, AI). Owned by the core team; systems
// only depend on this interface, never on core internals.
// ============================================================================
import type {
  C2S, S2C, CharacterState, ItemDef, MapDef, MobDef, Rank, WorldEventSnap, PlayerSnap, AiDirector, SkillDef,
} from '@fate/shared';

export interface OnlinePlayer {
  id: string;                 // character id
  name: string;
  char: CharacterState;       // mutable authoritative state
  mapId: string;
  x: number; y: number;
  /** server time of the last blow given or taken */
  lastCombatAt?: number;
  /** why others may attack this player right now ('duel', 'outlaw', ...); read only */
  readonly pvpFlags?: ReadonlyMap<string, unknown>;
  send(msg: S2C): void;
}

export interface SystemContext {
  // lookup
  players(): Iterable<OnlinePlayer>;
  playerById(id: string): OnlinePlayer | undefined;
  playerByName(name: string): OnlinePlayer | undefined;   // case-insensitive
  playersOnMap(mapId: string): OnlinePlayer[];
  map(mapId: string): MapDef | undefined;
  maps(): MapDef[];
  mobDef(id: string): MobDef | undefined;
  itemDef(id: string): ItemDef | undefined;
  itemDefs(): ItemDef[];
  // messaging
  send(playerId: string, msg: S2C): void;
  broadcastMap(mapId: string, msg: S2C): void;
  broadcastAll(msg: S2C): void;
  // state mutation helpers (core keeps derived stats / persistence consistent)
  grantXp(playerId: string, amount: number, reason: string): void;
  grantGlyph(playerId: string, amount: number, reason: string): void;
  grantFatePoints(playerId: string, amount: number, reason: string): void;  // negative = loss; applies rank G/K multipliers
  giveItem(playerId: string, itemId: string, qty: number): boolean;
  takeItem(playerId: string, uid: string, qty: number): boolean;
  setRank(playerId: string, rank: Rank, reason: string): void;
  pushSelf(playerId: string): void;                     // resend full CharacterState
  setPvpFlag(playerId: string, flag: 'outlaw' | 'vendetta' | 'bounty' | 'duel', on: boolean, meta?: Record<string, unknown>): void;
  canAttack(attackerId: string, targetId: string): boolean;
  // world manipulation for events
  spawnMobs(mapId: string, mobId: string, count: number, x: number, w: number, opts?: { boss?: boolean; tag?: string; scale?: number; nameOverride?: string }): string[];
  despawnTagged(mapId: string, tag: string): void;
  setMapEvent(mapId: string, event: WorldEventSnap | null): void;
  /** Cast a skill the player does not own (joint attacks, armies). Same rules as their own skills: cooldown by skill id, MP, stuns. Error code or null. */
  castSkillAs(playerId: string, skill: SkillDef, aimX: number, aimY: number, facing: -1 | 1): string | null;
  /** Put an online player on a map (default spot when x/y are omitted). Ignores rank gates: the caller decides. */
  moveTo(playerId: string, mapId: string, x?: number, y?: number): boolean;
  // infra
  now(): number;
  log(scope: string, ...args: unknown[]): void;
  ai: AiDirector;
  storage: KeyValueStore;
  sSeatAvailable(): boolean;
  snapOf(playerId: string): PlayerSnap | undefined;
}

export interface KeyValueStore {
  get<T>(collection: string, key: string): T | undefined;
  set<T>(collection: string, key: string, value: T): void;
  delete(collection: string, key: string): void;
  all<T>(collection: string): T[];
}

/** A pluggable system. Core calls these hooks. */
export interface GameSystem {
  name: string;
  /** C2S message types this system handles. Core routes them here. */
  handles: C2S['t'][];
  onMessage?(player: OnlinePlayer, msg: C2S): void | Promise<void>;
  onTick?(dtMs: number): void;
  /** something is going on that would be lost if the server went to sleep now */
  keepsAwake?(): boolean;
  onPlayerJoin?(player: OnlinePlayer): void;
  /** A new name just entered the world (after onPlayerJoin). */
  onCharacterCreated?(player: OnlinePlayer, birthRank: Rank): void;
  onPlayerLeave?(player: OnlinePlayer): void;
  onMapChange?(player: OnlinePlayer, fromMap: string, toMap: string): void;
  onKill?(killerId: string, victim: { kind: 'mob' | 'player'; id: string; mobId?: string; boss?: boolean; level: number; mapId: string }): void;
  onDeath?(playerId: string, killerId?: string): void;
  onLevelUp?(playerId: string, level: number): void;
  /** Optional XP routing (party share). Return recipients; core applies them. */
  distributeXp?(killerId: string, baseXp: number, mapId: string, mobLevel: number): { playerId: string; xp: number }[] | void;
  onNpcInteract?(player: OnlinePlayer, npcId: string): { quests?: import('@fate/shared').QuestState[]; lines?: string[] } | void;
}

/** Optional answers a system may give the core about a player. Called often: keep them O(1). */
export interface GameSystem {
  /** true = this player may not hurt that one (never asked about duels) */
  vetoHarm?(attackerId: string, targetId: string): boolean;
  /** multiplier on damage a player takes (1 = unchanged) */
  damageTakenMult?(targetId: string, from: 'mob' | 'player'): number;
  /** a player hurt another one outside a duel */
  onPlayerHit?(attackerId: string, targetId: string): void;
  /** why this player may not use any skill right now (shown to them); undefined = they may */
  vetoCast?(playerId: string): string | undefined;
  /** title shown on the nameplate */
  courtTitleOf?(playerId: string): string | undefined;
}

/** Factories each system module must export from its index.ts */
export type SystemFactory = (ctx: SystemContext) => GameSystem;
