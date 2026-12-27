// ============================================================================
// Client-internal contracts between client teams:
//   core (scenes, net, store, entities)   -> src/core, src/net, src/state, src/main.ts
//   art  (procedural pixel art)           -> src/art
//   fx   (skill VFX, particles, audio)    -> src/fx, src/audio
//   ui   (DOM overlay UI)                 -> src/ui, src/styles
// Each team implements ONLY its folder and codes against these interfaces.
// ============================================================================
import type { SpellSound } from '@fate/shared';
import type Phaser from 'phaser';
import type {
  Appearance, Palette, NameGenome, MobDef, NpcDef, MapDef, ItemDef, C2S, S2C,
  CharacterState, PartyState, ClanState, QuestState, ProjectileSnap, SummonSnap, ZoneSnap,
  DamageEvent, WorldEventSnap, Rank, AdvancementReview, JobInstance, SkillDef, VisualBase, Facing, AnimState,
  BondView, CourtState, RivalryState, MyStall, StallSign, StallView,
} from '@fate/shared';

// ---------------- ART (src/art/index.ts) -------------------------------------
export interface CharacterLook { appearance: Appearance; palette: Palette; elements: string[]; rank: Rank; rankPower: number; flags?: string[] }

export interface ArtApi {
  /** Generates (once, cached) a spritesheet + Phaser anims for this look. Returns the texture key.
   *  Anim keys: `${key}:idle|walk|jump|fall|climb|cast|attack|hit|dead|dash` (frame size 48x64). */
  ensureCharacter(scene: Phaser.Scene, look: CharacterLook): string;
  ensureMob(scene: Phaser.Scene, mob: MobDef): string;          // anims `${key}:idle|walk|attack|hit|dead`
  ensureNpc(scene: Phaser.Scene, npc: NpcDef): string;          // anims `${key}:idle`
  /** Builds background parallax layers, tiles for platforms/ground, ropes and portals. Returns a container depth-ordered behind entities. */
  buildMap(scene: Phaser.Scene, map: MapDef): { destroy(): void; update(camX: number, camY: number, time: number): void };
  /** Texture for a VisualBase (projectiles, summons, zones) tinted by color. Returns texture key (single frame or anim `${key}:loop`). */
  ensureVisual(scene: Phaser.Scene, visual: VisualBase, color: string, secondary?: string): string;
  /** Data URLs for DOM UI */
  itemIcon(item: ItemDef): string;              // 32x32 png data url
  portrait(look: CharacterLook, size?: number): string;  // head+shoulders png data url
  rankBadge(rank: Rank, size?: number): string;
  /** Optional: full-body idle animation strip for the DOM (frames side by side, 48x64 each). */
  idleStrip?(look: CharacterLook, res?: number): { url: string; frames: number; fps: number; frameW: number; frameH: number };
}

// ---------------- FX (src/fx/index.ts) ----------------------------------------
export interface FxApi {
  attach(scene: Phaser.Scene, resolveEntity: (id: string) => { x: number; y: number; facing: Facing } | undefined): void;
  playSkill(msg: Extract<S2C, { t: 'skillFx' }>): void;
  syncProjectiles(list: ProjectileSnap[], alpha: number): void;    // owns their sprites
  syncSummons(list: SummonSnap[], alpha: number): void;
  syncZones(list: ZoneSnap[]): void;
  damage(events: DamageEvent[]): void;                              // numbers, hit sparks, hit-stop, shake
  death(x: number, y: number, color: string): void;
  /** `label` (default true): draw the world-space "LEVEL UP" lettering — off when the DOM UI shows its own banner. */
  levelUp(x: number, y: number, label?: boolean): void;
  rankAura(target: Phaser.GameObjects.Sprite, rank: Rank, rankPower: number, color: string): () => void; // returns disposer
  worldEvent(evt: WorldEventSnap | null, phase: 'omen' | 'start' | 'end'): void;      // weather, sky tint, screen effects
  hitStop(ms: number): void;
  shake(intensity: number, ms: number): void;
  update(time: number, dt: number): void;
}

export type SfxName = SkillDefVisualSfx | 'jump' | 'land' | 'hit' | 'crit' | 'pickup' | 'levelup' | 'ui_click' | 'ui_open' | 'ui_close' | 'portal' | 'death' | 'coin' | 'rank_reveal' | 'error'
  | 'step' | 'climb' | 'heartbeat'      // 'step' and 'land' follow the ground of the current map
  | 'potion_hp' | 'potion_mp' | 'elixir' | 'scroll' | 'equip_weapon' | 'equip_armor' | 'unequip' | 'buy' | 'sell'
  | 'quest_accept' | 'quest_ready' | 'quest_done' | 'loot_rare' | 'loot_epic' | 'loot_legendary' | 'boss_down'
  | 'chat' | 'chat_party' | 'whisper' | 'party_join';

export interface AudioApi {
  unlock(): void;                       // call on first user gesture
  sfx(name: SfxName, opts?: { x?: number; volume?: number }): void;
  /** The sound of an invented attack, synthesized from its own description. */
  spell?(sounds: readonly SpellSound[], opts?: { x?: number; volume?: number }): void;
  music(key: string | null): void;      // procedural theme per map / event
  leitmotif(genome: Pick<NameGenome, 'seed' | 'temperament' | 'elements'>): void; // 3-4s personal motif
  setVolume(kind: 'master' | 'music' | 'sfx', v: number): void;
  // Optional, so mocks stay small; core/modules.ts always provides them (see core/world/soundscape.ts).
  /** World-x the player hears from (camera centre) and the visible width: places every `x` in stereo. */
  setListener?(x: number, viewWidth?: number): void;
  /** Creature voice by body shape; `size` is MobDef.look.size. 'roar' announces a boss. */
  creature?(shape: MobDef['look']['shape'], act: 'hurt' | 'attack' | 'death' | 'roar', opts?: { x?: number; size?: number; boss?: boolean; volume?: number }): void;
  /** Crossfades to a biome's ambience and sets the ground underfoot. null = silence. */
  ambience?(biome: MapDef['biome'] | null, opts?: { town?: boolean }): void;
}
export type SkillDefVisualSfx = SkillDef['visual']['sfx'];

// ---------------- STORE (src/state/store.ts, owned by core) -------------------
export interface ChatLine { channel: string; from: string; fromRank?: Rank; text: string; time: number; system?: boolean; staff?: boolean; to?: string }
export interface Toast { id: number; kind: 'info' | 'success' | 'warning' | 'loot' | 'event' | 'rank'; text: string }

export interface ClientState {
  connected: boolean;
  /** set while the world is closed because the AI is away; `until` (server ms) when its return is known */
  closed: { until?: number } | null;
  /** new names left today in the whole world; null where there is no limit */
  namesToday: { limit: number; left: number; until: number } | null;
  screen: 'title' | 'home' | 'create' | 'reveal' | 'game';
  /** The account's characters (home screen). null until the server sent it. */
  roster: Extract<S2C, { t: 'roster' }> | null;
  me: CharacterState | null;
  myId: string | null;
  map: MapDef | null;
  itemDefs: Record<string, ItemDef>;
  party: PartyState | null;
  clan: ClanState | null;
  quests: QuestState[];
  chat: ChatLine[];
  toasts: Toast[];
  dialog: Extract<S2C, { t: 'npcDialog' }> | null;
  trade: Extract<S2C, { t: 'trade' }> | null;
  invites: ({ kind: 'party'; id: string; from: string } | { kind: 'clan'; id: string; from: string; name: string } | { kind: 'trade'; id: string; from: string } | { kind: 'duel'; id: string; from: string } | { kind: 'court'; id: string; from: string })[];
  reveal: Extract<S2C, { t: 'characterCreated' }>['reveal'] | null;
  advancement: { job: JobInstance; newSkills: SkillDef[]; review: AdvancementReview } | null;
  worldEvent: WorldEventSnap | null;
  nameCheck: Extract<S2C, { t: 'nameCheck' }> | null;
  targetInfo: Extract<S2C, { t: 'playerInfo' }> | null;
  /** names on your map you can strike together with (A and above) */
  bonds: BondView[];
  /** the fated duel of the week */
  rivalry: RivalryState | null;
  /** the Sovereign's court you lead or serve */
  court: CourtState | null;
  /** players' shops standing on this map */
  stalls: { mapId: string; signs: StallSign[] } | null;
  myStall: MyStall | null;
  /** the free plot the player is asking about */
  plot: string | null;
  /** somebody else's counter */
  stallView: StallView | null;
  stallHint: Extract<S2C, { t: 'stallHint' }> | null;
  market: Extract<S2C, { t: 'market' }> | null;
  ping: number;
  windows: Record<'inventory' | 'skills' | 'stats' | 'quests' | 'party' | 'clan' | 'map' | 'settings' | 'chatFull' | 'court' | 'rivals' | 'card' | 'keys' | 'stall' | 'visit' | 'market', boolean>;
}

export interface Store {
  get(): ClientState;
  set(patch: Partial<ClientState>): void;
  subscribe(fn: (s: ClientState, prev: ClientState) => void): () => void;
  send(msg: C2S): void;                         // to server
  on<T extends S2C['t']>(t: T, fn: (msg: Extract<S2C, { t: T }>) => void): () => void;  // raw server messages
  toast(kind: Toast['kind'], text: string): void;
}

// ---------------- UI (src/ui/index.ts) ----------------------------------------
export interface UiApi {
  mount(root: HTMLElement, store: Store, art: ArtApi, audio: AudioApi): void;
  /** true while a text input has focus (core disables game keys) */
  isTyping(): boolean;
}

export type { Facing, AnimState };
