// ============================================================================
// Fate — shared domain types. THIS FILE IS THE CONTRACT between packages.
// Do not make breaking changes without updating every consumer.
// Additive changes (new optional fields, new union members) are fine.
// ============================================================================

import type { BackItem, Cut, Eyewear, HeadVariant3, LookDesign, Pattern, Prop } from './look';
import type { Spell } from './spell';
export type Rank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export const RANKS: Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];

export type Element =
  | 'none' | 'fire' | 'water' | 'earth' | 'wind' | 'lightning' | 'ice'
  | 'light' | 'dark' | 'nature' | 'void' | 'metal' | 'spirit';

export type Archetype =
  | 'celestial' | 'mage' | 'reaper' | 'brawler' | 'knight' | 'pirate' | 'ninja'
  | 'trickster' | 'beast' | 'summoner' | 'monk' | 'striker' | 'sage' | 'chef'
  | 'ranger' | 'warlord' | 'ordinary' | 'glitch' | 'artisan' | 'bard';

export type ConceptTier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface Palette {
  primary: string;   // hex '#rrggbb'
  secondary: string;
  accent: string;
  skin: string;
  hair: string;
  glow: string;
}

/** Visual traits used by the procedural paper-doll renderer (client). */
export interface Appearance {
  bodyType: 'slim' | 'average' | 'broad' | 'small';
  hairStyle: number;     // 0..11
  eyeStyle: number;      // 0..5
  outfit: 'robe' | 'armor' | 'jacket' | 'gi' | 'cloak' | 'vest' | 'dress' | 'fur' | 'apron' | 'jersey';
  headwear: 'none' | 'hood' | 'hat' | 'strawhat' | 'crown' | 'horns' | 'ears' | 'headband' | 'helmet' | 'halo' | 'leaves';
  accessory: 'none' | 'scarf' | 'cape' | 'wings' | 'tail' | 'mask' | 'belt' | 'necklace';
  weapon: 'none' | 'staff' | 'sword' | 'fists' | 'shuriken' | 'bow' | 'scythe' | 'ball' | 'pan' | 'claws' | 'book' | 'hammer';
  auraStyle: 'none' | 'sparks' | 'flames' | 'leaves' | 'motes' | 'shadow' | 'frost' | 'electric' | 'halo';
  /** Design v2 detail layer (optional: older characters are restyled on load, the renderer derives defaults when missing). */
  style?: AppearanceStyle;
}

/**
 * Named hair silhouettes. `Appearance.hairStyle` indexes this list.
 * 0..11 keep their original meaning; 12+ are design-v2 silhouettes.
 */
export const HAIR_STYLES = [
  'short', 'spiky', 'long', 'ponytail', 'bob', 'messy', 'mohawk', 'twintails', 'buzz', 'curly', 'sideswept', 'bun',
  // design v2
  'flare',      // tall upswept spikes like a flame (powered-up fighter silhouette, original shape)
  'mane',       // big wild lion mane, past the shoulders
  'slick',      // slicked back, a few loose strands
  'undercut',   // shaved sides, long top falling to one side
  'braid',      // single long braid over the shoulder
  'afro',       // round volume
  'hime',       // straight long with blunt fringe and side locks
  'topknot',    // shaved/short sides with a samurai-style knot
  'shaggy',     // layered, covers ears, rock/wanderer
  'pigtails',   // low pigtails/bunches
  'waves',      // long flowing waves, mid-back
  'bald',       // no hair (shine highlight)
] as const;
export type HairStyleId = typeof HAIR_STYLES[number];

/** Design v2 detail traits. Picked by the name engine; drawn by the sprite renderer and the portrait painter. */
export interface AppearanceStyle {
  hairTint?: string;        // hex: tips / streak colour (none = single colour)
  hairFx?: 'none' | 'glow' | 'float' | 'flicker';   // 'float' = hair rises (energy), 'flicker' = fire/electric hair
  brows: 'soft' | 'sharp' | 'thick' | 'angled' | 'thin';
  eyeColor?: string;        // hex iris colour (default derived from palette.glow)
  mark: 'none' | 'scar' | 'whiskers' | 'freckles' | 'tattoo' | 'stripes' | 'gem' | 'blush' | 'eyepatch';
  facialHair: 'none' | 'stubble' | 'goatee' | 'full' | 'mustache';
  /** Variant of the headwear slot: which kind of hat / band etc. Renderer falls back per headwear. */
  headVariant?:
    | 'cloth-band' | 'plate-band' | 'sweatband' | 'bandana'                 // headwear 'headband'
    | 'wizard' | 'top' | 'cap' | 'beret' | 'tricorn' | 'witch' | 'wide' | 'beanie' | 'chef' | 'fedora'  // headwear 'hat'
    | 'circlet' | 'spiked' | 'laurel'                                       // headwear 'crown'
    | 'visor' | 'winged' | 'horned' | 'open'                               // headwear 'helmet'
    | 'curled' | 'antlers' | 'straight' | 'small'                         // headwear 'horns'
    | 'cat' | 'fox' | 'wolf' | 'rabbit' | 'bear' | 'mouse'                   // headwear 'ears'
    | HeadVariant3;                                                        // design v3, see look.ts
  sleeves: 'none' | 'short' | 'long' | 'torn';
  collar: 'none' | 'high' | 'v' | 'fur' | 'mantle' | 'round';
  trim?: string;            // hex: outfit trim / piping colour
  emblem: 'none' | 'circle' | 'star' | 'bolt' | 'leaf' | 'flame' | 'wave' | 'number' | 'sigil' | 'crest';
  wrists: 'none' | 'wraps' | 'bands' | 'bracers' | 'gloves';
  feet: 'shoes' | 'boots' | 'sandals' | 'barefoot' | 'cleats' | 'greaves';
  /** How the body carries itself: drives idle, walk, attack and cast poses. */
  stance: 'martial' | 'casual' | 'regal' | 'sneaky' | 'feral' | 'arcane' | 'athletic' | 'heavy' | 'swagger';
  /** Optional skin tone override for non-human names (beasts, spirits, golems): hex. */
  bodyTint?: string;
  // ---- design v3 (all optional, see look.ts)
  gender?: 'male' | 'female';
  /** concrete garment drawn instead of the plain base outfit */
  cut?: Cut;
  pattern?: Pattern;
  eyewear?: Eyewear;
  back?: BackItem;
  /** what the hand holds; `weapon` stays its combat class */
  prop?: Prop;
  hatTint?: string;         // hex
  propTint?: string;        // hex
  pantsTint?: string;       // hex
}

export interface NameScores {
  C: number; // classicness 0..100
  A: number; // aura 0..100
  P: number; // semantic power 0..100
  Q: number; // word quality 0..100
  J: number; // jitter -4..+4
  words: number;      // content word count (dictionary compounds count as 1)
  fusion: number;     // 0.88^(words-1)
  score: number;      // final score
}

/** Frozen at character creation. Everything else reads from this. */
export interface NameGenome {
  canonical: string;      // lowercase
  display: string;        // as typed (letters only)
  algoVersion: string;
  birthRank: Rank;
  rankPower: number;      // 0..100 within rank
  scores: NameScores;
  conceptTier: ConceptTier;
  elements: Element[];    // 1..2
  archetype: Archetype;
  tags: string[];         // semantic tags e.g. ['football','ball','speed']
  concept: string;        // short human description e.g. "football legend"
  temperament: 'serene' | 'wrathful' | 'playful' | 'cold' | 'noble' | 'wild' | 'mysterious';
  palette: Palette;
  appearance: Appearance;
  flags: string[];        // e.g. 'icon','mirror','echo','duality','celestial','glitch'
  seed: string;           // hex 16 chars
  /** Version of the look designer that dressed this genome (missing = before design v2). Stored characters are restyled on load when older. */
  lookVersion?: number;
  /** The Fate Director's own decision on how this name looks, kept so a restyle never loses it. */
  design?: LookDesign;
  /** The path of moves the Fate Director wrote for this name; without it the forge's own rules decide. */
  arts?: ArtPath;
}

/** One move of a path: a form the forge knows (what it does and how it is drawn) and the options that make it this name's own. */
export interface ArtPathMove {
  /** `form` '' : the move is a spell of its own. */
  name: string; form: string; flavor: string;
  spell?: Spell;
  /** What a spell does for the one who casts it; such a move takes a while to come back. */
  self?: ('heal' | BuffComp['stat'])[];
  /** What is seen, in words. */
  sees?: string;
  opts: { n?: number; x?: number; e?: Element; s?: string; c?: string; v?: VisualBase };
}
export interface ArtPath {
  element: Element;
  /** Main colour and glow, "3fbf6a/d8ffe0". */
  color: string;
  titles: string[];
  basic: ArtPathMove;
  /** 2: every move is a spell the AI invented whole. Its jobs are written one after another; one not written yet is empty. */
  v?: 2;
  /** What each job brings, one line each, decided at birth. */
  plan?: string[];
  idea?: string;
  /** Two moves for each of the six jobs. */
  jobs: ArtPathMove[][];
  traits: { name: string; stats: BuffComp['stat'][]; flavor: string }[];
  /** First job this path speaks for: a character older than their path keeps what they learned before it. */
  from: number;
  /** Last job whose moves were written knowing how the character had played. */
  shaped: number;
}

export interface Stats {
  pow: number; agi: number; mnd: number; vit: number; fte: number;
}

export interface DerivedStats {
  maxHp: number; maxMp: number; atk: number; matk: number; def: number;
  critChance: number; critMult: number; moveSpeed: number; jumpPower: number;
}

// ---------------------------------------------------------------------------
// Skills — open effect language produced by the Skill Forge.
// ---------------------------------------------------------------------------

/** Library of base sprites the client knows how to draw procedurally. */
export type VisualBase =
  | 'ball' | 'orb' | 'shuriken' | 'leaf' | 'seed' | 'fireball' | 'bolt' | 'beam'
  | 'wave' | 'peel' | 'pan' | 'blade' | 'arrow' | 'rock' | 'bubble' | 'star'
  | 'feather' | 'coin' | 'skull' | 'note' | 'tree' | 'plant' | 'clone' | 'beast'
  | 'wall' | 'spike' | 'ring' | 'cloud' | 'fist' | 'card' | 'anchor' | 'flame'
  | 'shard' | 'vine' | 'slash' | 'book' | 'crown' | 'banana' | 'food' | 'wing'
  | 'hammer' | 'bird' | 'web';

export type StatusId =
  | 'burn' | 'chill' | 'freeze' | 'shock' | 'poison' | 'bleed' | 'stun'
  | 'slow' | 'blind' | 'confuse' | 'root' | 'knockup' | 'silence' | 'weaken'
  | 'slip';

export interface StatusApply { status: StatusId; durationMs: number; chance: number; power?: number }

export interface ProjectileComp {
  type: 'projectile';
  visual: VisualBase;
  speed: number;          // px/s
  count: number;
  spreadDeg: number;
  pierce: number;         // enemies passed through
  bounce: number;         // ricochets between enemies / walls
  homing: number;         // 0..1
  gravity: number;        // px/s^2, 0 = straight
  curve: number;          // deg/s lateral curve (free-kick)
  lifetimeMs: number;
  size: number;           // scale 0.5..3
  damagePct: number;      // % of ATK/MATK per hit
  splitOnHit?: number;    // spawn N children on hit
  onHit?: StatusApply[];
}

export interface MeleeComp {
  type: 'melee';
  visual: VisualBase;
  range: number; width: number; hits: number; damagePct: number;
  knockback: number; lunge: number; onHit?: StatusApply[];
}

export interface ZoneComp {
  type: 'zone';
  visual: VisualBase;
  radius: number; durationMs: number; tickMs: number;
  damagePct: number;      // per tick vs enemies
  healPct: number;        // per tick allies (% maxHp)
  slowPct: number;
  placement: 'self' | 'target' | 'front';
  onHit?: StatusApply[];
}

export interface SummonComp {
  type: 'summon';
  visual: VisualBase;     // what is drawn (tree, plant, clone, beast, ball...)
  count: number;
  durationMs: number;
  behavior: 'shooter' | 'melee' | 'healer' | 'wall' | 'orbit' | 'bomber' | 'taunt';
  hpPct: number;          // % of caster max HP
  powerPct: number;       // damage/heal % per action
  actionMs: number;       // time between actions
  attackVisual?: VisualBase;
}

export interface DashComp {
  type: 'dash';
  visual: VisualBase; distance: number; iframesMs: number; damagePct: number; passThrough: boolean; onHit?: StatusApply[];
}

export interface BuffComp {
  type: 'buff';
  target: 'self' | 'party';
  stat: 'atk' | 'def' | 'speed' | 'crit' | 'regen' | 'lifesteal' | 'mpregen' | 'jump';
  pct: number; durationMs: number;
}

export interface HealComp { type: 'heal'; target: 'self' | 'party'; pct: number; visual: VisualBase }

export interface TransformComp {
  type: 'transform'; visual: VisualBase; durationMs: number; atkPct: number; defPct: number; sizeMult: number;
}

export interface TerrainComp {
  type: 'terrain'; visual: VisualBase; shape: 'wall' | 'platform' | 'spikes' | 'vines'; width: number; durationMs: number; damagePct: number;
}

/** A spell invented by the AI (spell.ts). The spell says what happens; these numbers say how much it is worth. */
export interface SpellComp {
  type: 'spell';
  spell: string;
  damagePct: number;      // per blow
  blows: number;          // most blows one foe can take from one cast
  crowd: number; reach: number;
  lastsMs: number;        // until the last blow
  knockback: number;      // negative pulls
  travel: number;         // pixels the caster is carried
  size: number;
  onHit?: StatusApply[];
}

export type EffectComponent =
  | SpellComp
  | ProjectileComp | MeleeComp | ZoneComp | SummonComp | DashComp
  | BuffComp | HealComp | TransformComp | TerrainComp;

export type SkillKind = 'active' | 'passive' | 'ultimate' | 'utility';
export type SkillRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type SkillTier = 'signature' | 'branch' | 'mutation' | 'fusion' | 'awakened';

export interface SkillVisual {
  primary: string;  // hex
  secondary: string;
  glow: string;
  particle: 'sparks' | 'embers' | 'leaves' | 'drops' | 'snow' | 'motes' | 'smoke' | 'stars' | 'petals' | 'bits' | 'confetti';
  sfx: 'whoosh' | 'kick' | 'zap' | 'boom' | 'slash' | 'chime' | 'thud' | 'splash' | 'grow' | 'pop' | 'roar' | 'sizzle';
  // ---- design v2 (optional; the client derives defaults from the skill id when missing) ----
  /** Flight / delivery path of the skill's visual. */
  motion?: 'straight' | 'arc' | 'wave' | 'spiral' | 'boomerang' | 'zigzag' | 'rain' | 'erupt' | 'orbit' | 'chain' | 'beam' | 'stream' | 'blink' | 'spin';
  trail?: 'none' | 'ribbon' | 'afterimage' | 'sparkle' | 'smoke' | 'fire' | 'ink' | 'pixels' | 'petals' | 'lightning' | 'frost';
  impact?: 'burst' | 'ring' | 'shatter' | 'splash' | 'crater' | 'cross' | 'pillar' | 'implode' | 'sparkle' | 'stamp';
  /** Caster-side wind-up flourish. */
  cast?: 'none' | 'circle' | 'glyph' | 'charge' | 'whirl' | 'flare' | 'stomp';
  /** Caster body animation (sprite anim `pose:<id>`, see SKILL_POSES). */
  pose?: SkillPose;
  /** 0..1 seeded variation so two skills on the same base still look different (scale/rotation/hue jitter). */
  vary?: number;
  /** A signature move with a drawing of its own (crossing three-blade dash, palm orb, giant fist...). */
  form?: SkillForm;
}

/** Signature moves the client knows how to draw. A skill without a form uses the generic renderers. */
export const SKILL_FORMS = [
  'crossdash', 'flyslash', 'tornado', 'flurry', 'phantom', 'iai', 'greatcut', 'bigfist', 'fistrain', 'uppercut', 'slam', 'kickarc', 'onepunch',
  'megabeam', 'orbthrust', 'megaball', 'disc', 'breath', 'dome', 'skybolt', 'spikes', 'grasp', 'aura', 'dragon', 'gunfire', 'timestop', 'whip', 'roar',
  'meteor', 'wave', 'vortex',
] as const;
export type SkillForm = typeof SKILL_FORMS[number];

export const SKILL_POSES = ['punch', 'kick', 'slash', 'thrust', 'throw', 'cast', 'slam', 'shoot', 'summon', 'spin', 'roar', 'channel'] as const;
export type SkillPose = typeof SKILL_POSES[number];

/** Every value of the optional design-v2 style fields (closed vocabularies; the client renders them). */
export const SKILL_MOTIONS = ['straight', 'arc', 'wave', 'spiral', 'boomerang', 'zigzag', 'rain', 'erupt', 'orbit', 'chain', 'beam', 'stream', 'blink', 'spin'] as const;
export const SKILL_TRAILS = ['none', 'ribbon', 'afterimage', 'sparkle', 'smoke', 'fire', 'ink', 'pixels', 'petals', 'lightning', 'frost'] as const;
export const SKILL_IMPACTS = ['burst', 'ring', 'shatter', 'splash', 'crater', 'cross', 'pillar', 'implode', 'sparkle', 'stamp'] as const;
export const SKILL_CASTS = ['none', 'circle', 'glyph', 'charge', 'whirl', 'flare', 'stomp'] as const;
export type SkillMotion = NonNullable<SkillVisual['motion']>;
export type SkillTrail = NonNullable<SkillVisual['trail']>;
export type SkillImpact = NonNullable<SkillVisual['impact']>;
export type SkillCast = NonNullable<SkillVisual['cast']>;

/** Optional style hint an idea (procedural or AI) may carry; the forge validates and completes it. */
export interface SkillStyleHint {
  motion?: SkillMotion; trail?: SkillTrail; impact?: SkillImpact; cast?: SkillCast; pose?: SkillPose;
}

export interface SkillDef {
  id: string;             // stable, e.g. `${canonical}:j2:s1`
  name: string;           // "Free Kick"
  description: string;    // one line, English
  fantasy: string;        // flavor line
  kind: SkillKind;
  tier: SkillTier;
  rarity: SkillRarity;
  element: Element;
  jobIndex: number;       // 0..5
  level: number;          // skill level 1..20
  cooldownMs: number;
  mpCost: number;
  castMs: number;
  components: EffectComponent[];
  visual: SkillVisual;
  budget: number;         // power budget it was balanced to
  cost: number;           // computed cost (<= budget)
  key?: string;           // default hotkey suggestion
  /** Generation of the forge that made it; older stored skills are brought up to date when their character loads. */
  gen?: number;
}

export interface JobInstance {
  index: number;          // 0..5 (0 = novice at level 1)
  title: string;          // "Street Striker"
  family: 'common' | 'guild' | 'knight' | 'noble' | 'sovereign';
  rankAtAdvancement: Rank;
  level: number;
  skillIds: string[];
  flavor: string;
  seed: string;
}

/** 12-axis deed vector, each 0..1. */
export interface DeedVector {
  brawl: number; precision: number; arcane: number; guard: number; bond: number;
  mentor: number; greed: number; wander: number; violence: number; survival: number;
  boss: number; defiance: number;
}

export interface DeedLedger {
  kills: number; bossKills: number; bossKillsAboveLevel: number; deaths: number;
  questsDone: number; hardQuestsDone: number; damageDealt: number; healingDone: number;
  partiesJoined: number; partyTimeSec: number; tradesDone: number; itemsCrafted: number;
  pvpWins: number; pvpLosses: number; mapsVisited: string[]; playTimeSec: number;
  nightPlaySec: number; meleeHits: number; rangedHits: number; magicHits: number;
  glyphEarned: number; helpedLowerRank: number;
  /** stats since the last job advancement (reset after each review) */
  sinceAdvance: Omit<DeedLedger, 'sinceAdvance' | 'mapsVisited'> & { mapsVisited: number; levelsGained: number; clanRankValue: number };
}

export interface ReviewCategoryScore {
  key: 'quests' | 'survival' | 'clan' | 'bosses' | 'pace' | 'economy' | 'pvp'; weight: number; score: number;
  /** no data yet (never partied / fought a boss / traded / dueled): excluded from the average — can shield, never lift */
  neutral?: boolean;
}

export interface AdvancementReview {
  performance: number;            // 0..100
  categories: ReviewCategoryScore[];
  rankBefore: Rank;
  rankAfter: Rank;
  change: 'up' | 'down' | 'none';
  reason: string;
  /** score with untried categories counted as 0 — promotion is judged on this (omitted by older reviewers) */
  earned?: number;
  /** true when this review could not demote (first advancement: Fate observes, it does not judge yet) */
  grace?: boolean;
}

// ---------------------------------------------------------------------------
// Items & economy
// ---------------------------------------------------------------------------

export type ItemSlot = 'weapon' | 'armor' | 'helmet' | 'gloves' | 'boots' | 'accessory';
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

/** Where a cosmetic is worn: on the head, around the body, as an aura, or as a dye for the accents. */
export type WardrobeSlot = 'head' | 'adorn' | 'aura' | 'dye';

/** Appearance traits a worn cosmetic overrides (never stats). Only values the renderer already draws. */
export interface CosmeticLook {
  slot: WardrobeSlot;
  headwear?: Appearance['headwear'];
  headVariant?: AppearanceStyle['headVariant'];
  accessory?: Appearance['accessory'];
  auraStyle?: Appearance['auraStyle'];
  collar?: AppearanceStyle['collar'];
  emblem?: AppearanceStyle['emblem'];
  palette?: Partial<Pick<Palette, 'accent' | 'glow'>>;
}

export interface ItemDef {
  id: string;
  name: string;
  kind: 'equip' | 'consumable' | 'material' | 'cosmetic';
  slot?: ItemSlot;
  rarity: ItemRarity;
  levelReq: number;
  rankReq?: Rank;
  price: number;           // NPC buy price in Glyph
  stats?: Partial<Stats & { atk: number; matk: number; def: number; hp: number; mp: number }>;
  effect?: { hp?: number; mp?: number; buff?: BuffComp };
  icon: string;            // procedural icon key
  /** kind 'cosmetic' only: what wearing it changes */
  look?: CosmeticLook;
  description: string;
  stack?: number;
  bound?: boolean;
  /** Whose gear this is (any match is enough); missing = shared by every character. See fit.ts. */
  fit?: { archetypes?: Archetype[]; elements?: Element[]; tags?: string[] };
}

export interface InventoryEntry { itemId: string; qty: number; uid: string; enhance?: number }

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------

export type Biome =
  | 'meadow' | 'forest' | 'city' | 'desert' | 'snow' | 'volcano' | 'ruins' | 'sky' | 'abyss' | 'palace'
  // content v5
  | 'autumn' | 'coast' | 'coral' | 'storm' | 'haunted' | 'crystal' | 'clockwork' | 'astral';

export interface Platform { x: number; y: number; w: number; oneWay: boolean }
export interface Rope { x: number; y1: number; y2: number }
export interface Portal { id: string; x: number; y: number; toMap: string; toPortal: string; label: string; rankReq?: Rank }
export interface NpcDef { id: string; name: string; x: number; y: number; role: 'shop' | 'job' | 'quest' | 'storage' | 'clan' | 'bounty' | 'market' | 'flavor'; shopItems?: string[]; lines: string[]; look: Partial<Appearance> & { palette?: Partial<Palette> } }
export interface SpawnDef { mobId: string; x: number; y: number; w: number; count: number; respawnMs: number }

export interface MapDef {
  id: string;
  name: string;
  biome: Biome;
  width: number;       // px
  height: number;      // px
  groundY: number;     // y of main ground
  platforms: Platform[];
  ropes: Rope[];
  portals: Portal[];
  npcs: NpcDef[];
  spawns: SpawnDef[];
  plots?: import('./stalls').PlotDef[];  // where players may put up a shop (towns)
  rankReq?: Rank;      // min rank to enter (Upper Spire = A, Sovereign Court = S)
  pvp: 'none' | 'contested' | 'arena';
  /** a stage: no gates, no world events, no parties. The server brings players in and takes them home. */
  stage?: boolean;
  town: boolean;
  music: string;       // procedural music key
  levelRange: [number, number];
}

export interface MobDef {
  id: string;
  name: string;
  level: number;
  hp: number; atk: number; def: number; xp: number; glyph: [number, number];
  speed: number;
  element: Element;
  boss: boolean;
  look: { shape: 'slime' | 'mushroom' | 'wolf' | 'golem' | 'bat' | 'spirit' | 'knight' | 'dragon' | 'plant' | 'imp'
    // content v5
    | 'fox' | 'crab' | 'bird' | 'jelly' | 'serpent' | 'treant' | 'skeleton' | 'spider' | 'beetle' | 'automaton' | 'watcher' | 'mimic'; palette: Partial<Palette>; size: number };
  attacks: EffectComponent[];
  drops: { itemId: string; chance: number }[];
}

// ---------------------------------------------------------------------------
// Live entity snapshots (server -> client)
// ---------------------------------------------------------------------------

export type Facing = -1 | 1;
export type AnimState = 'idle' | 'walk' | 'jump' | 'fall' | 'climb' | 'cast' | 'attack' | 'hit' | 'dead' | 'dash';

export interface PlayerSnap {
  id: string; name: string; x: number; y: number; vx: number; vy: number;
  facing: Facing; anim: AnimState; hp: number; maxHp: number; mp: number; maxMp: number;
  level: number; rank: Rank; rankPower: number; jobTitle: string; clan?: string;
  outlaw?: boolean; transformed?: VisualBase; statuses: StatusId[]; lastInputSeq: number;
  castSkillId?: string; staff?: boolean;
  /** title held in a Sovereign's court, e.g. "Squire of Zeus" */ courtTitle?: string;
}

export interface MobSnap { id: string; mobId: string; x: number; y: number; vx: number; facing: Facing; anim: AnimState; hp: number; maxHp: number; statuses: StatusId[] }
export interface ProjectileSnap { id: string; ownerId: string; visual: VisualBase; x: number; y: number; vx: number; vy: number; size: number; color: string; rot: number }
export interface SummonSnap { id: string; ownerId: string; visual: VisualBase; x: number; y: number; facing: Facing; hp: number; maxHp: number; color: string; anim: AnimState }
export interface ZoneSnap { id: string; ownerId: string; visual: VisualBase; x: number; y: number; radius: number; color: string; endsAt: number }
export interface DropSnap { id: string; itemId: string; x: number; y: number; ownerId?: string; glyph?: number }

export interface WorldEventSnap {
  id: string; templateId: string; title: string; description: string; tier: 'local' | 'regional' | 'global' | 'mythic';
  mapId: string; startsAt: number; endsAt: number; participants: string[];
  /** visual overrides for the map while active */
  skyTint?: string; weather?: 'none' | 'rain' | 'snow' | 'ash' | 'petals' | 'storm' | 'eclipse' | 'steam' | 'stars';
  arena?: { x: number; w: number };
}

export interface PartyMember { id: string; name: string; level: number; rank: Rank; hp: number; maxHp: number; mapId: string; online: boolean }
export interface PartyState { id: string; leaderId: string; members: PartyMember[] }
export interface ClanState { id: string; name: string; rank: Rank; level: number; leaderId: string; members: { id: string; name: string; role: 'founder' | 'elder' | 'vanguard' | 'member' | 'initiate'; rank: Rank; level: number; online: boolean }[]; glyph: number; palette: Palette; motto: string }

/** Full private state of the player's own character. */
export interface CharacterState {
  id: string;
  genome: NameGenome;
  level: number; xp: number; xpToNext: number;
  rank: Rank; fatePoints: number; fpToPromote: number;
  stats: Stats; freeStatPoints: number; derived: DerivedStats;
  hp: number; mp: number;
  glyph: number;
  job: JobInstance; jobHistory: JobInstance[];
  skills: SkillDef[];
  hotbar: (string | null)[];          // 10 slots of skill ids or item ids
  inventory: InventoryEntry[];
  equipment: Partial<Record<ItemSlot, InventoryEntry>>;
  /** Worn cosmetics (missing on characters saved before the wardrobe existed). `genome` stays the born look on the server; clients receive it already dressed. */
  wardrobe?: Partial<Record<WardrobeSlot, InventoryEntry>>;
  ledger: DeedLedger;
  mapId: string;
  partyId?: string; clanId?: string;
  titles: string[];
  lastReview?: AdvancementReview;
  /** Born before the AI could write their path: it still may, for as long as they are in their first job. */
  pathPending?: boolean;
  createdAt: number;
}
