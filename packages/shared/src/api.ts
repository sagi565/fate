// ============================================================================
// Cross-package function contracts. Implementations live in their packages;
// these interfaces let parallel teams code against each other.
// ============================================================================
import type {
  AdvancementReview, ArtPath, DeedLedger, DeedVector, JobInstance, NameGenome, Rank, SkillDef, SkillKind, SkillStyleHint,
} from './types';
import type { NameRelation } from './legend';
import type { LookDesign } from './look';

// ---- @fate/name-engine ------------------------------------------------------
export interface NameValidation {
  ok: boolean;
  canonical: string;
  display: string;
  /** 'empty' | 'chars' | 'length' | 'porn' */
  error?: string;
  message?: string;
}

/**
 * name-engine exports:
 *   validateName(raw: string): NameValidation
 *   analyzeName(display: string): NameGenome            // pure + deterministic
 *   omenFor(genome: NameGenome): string                  // one evocative line, no rank leak
 *   explainScores(genome: NameGenome): string[]          // debug/human readable breakdown
 *   lookupConcept(word: string): ConceptEntry | undefined
 */
export interface ConceptEntry {
  word: string;
  C: number; A: number; P: number;        // base classicness / aura / power
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  elements: string[];
  archetype: string;
  tags: string[];
  concept: string;
  icon?: boolean;
  /** AI judgements of a whole name: how many separate words it fuses (1 for one word or one real name) */
  words?: number;
  /** AI judgements: this exact spelling is a real word, name, person or character (not a misspelling) */
  real?: boolean;
}

// ---- @fate/skill-forge ------------------------------------------------------
export interface ForgeInput {
  genome: NameGenome;
  rank: Rank;                 // CURRENT rank (after review)
  rankPower: number;
  jobIndex: number;           // 0..5
  level: number;
  deeds: DeedVector;
  previousSkills: SkillDef[];
  previousJob?: JobInstance;
}

export interface ForgeOutput {
  job: JobInstance;
  newSkills: SkillDef[];      // skills gained at this advancement
  upgradedSkills: SkillDef[]; // existing skills that evolved / mutated
}

/**
 * skill-forge exports:
 *   forgeJob(input: ForgeInput): ForgeOutput                       // deterministic given input
 *   forgeJobWithLLM(input: ForgeInput, llm?: LlmClient): Promise<ForgeOutput>  // optional LLM ideation, falls back to forgeJob
 *   reviewAdvancement(input: ReviewInput): AdvancementReview
 *   deedVectorFromLedger(ledger: DeedLedger): DeedVector
 *   skillBudget(level: number, rank: Rank, rankPower: number, kind: SkillKind): number
 *   skillCost(skill: SkillDef): number
 *   basicAttackFor(genome: NameGenome): SkillDef                  // the default "Z" attack, name-flavoured
 */
export interface ReviewInput {
  rank: Rank;
  birthRank: Rank;
  ledgerSinceAdvance: DeedLedger['sinceAdvance'];
  level: number;
  sSeatAvailable: boolean;
  /** the job index being advanced INTO (1 = first advancement at Lv 10). Inferred from level when omitted. */
  jobIndex?: number;
}

export interface LlmClient {
  complete(system: string, user: string): Promise<string>;
}

export type { AdvancementReview, DeedLedger, DeedVector };

// ---- AI Director (server, live AI decisions during play) ---------------------
// Implemented in @fate/server/src/ai. Uses Claude via the Anthropic API when
// ANTHROPIC_API_KEY is set; otherwise every call falls back to the procedural
// generators so the game is fully playable offline. All AI outputs are JSON,
// validated + clamped by the game (AI never sets raw numbers outside budgets),
// moderated (pornography only), and cached so the world stays consistent.
export interface AiDirector {
  readonly online: boolean;
  /** Players the AI is not used for, by name (their pairs, quests and skills follow the game's own rules). */
  leavesOut?(name: string): boolean;
  /** Unknown word / name: AI judges classicness, aura, power, tags, elements, archetype, concept. */
  judgeName(display: string): Promise<Partial<ConceptEntry> | null>;
  /** Decide how a name looks: gender, skin, hair, clothes, props, colours. Asked for every new name. */
  designLook?(display: string, hint: { concept: string; tags: string[]; archetype: string }): Promise<LookDesign | null>;
  /** Invent 3-5 skill ideas for an advancement (free text -> compiled by skill-forge). */
  ideateSkills(input: ForgeInput): Promise<SkillIdea[] | null>;
  /** Write the whole path of moves of one name: titles, basic attack, two moves per job, traits. One call for all six jobs. */
  /** Whether the AI is there at all; `until`: when it is expected back. Doubles without it are always there. */
  state?(): { up: boolean; until?: number };
  /** Call every few seconds: lets the director find out for itself after a failure. */
  pulse?(): void;
  /** an answer is being written */
  busy?(): boolean;
  designArts?(ask: ArtAsk): Promise<ArtPath | null>;
  /** Decide whether / what world event happens given who is on a map right now. */
  directEvent(ctx: EventContext): Promise<EventDecision | null>;
  /** Write a quest tailored to a character (name quest / destiny quest / hidden quest). */
  writeQuest(ctx: QuestContext): Promise<QuestDraft | null>;
  /** NPC line that reacts to the player's name, rank and recent deeds. */
  npcLine(ctx: { npcName: string; npcRole: string; playerName: string; rank: Rank; concept: string; recent: string[] }): Promise<string | null>;
  /** What the names of each pair are to each other (answers in the same order; null = no answer for that pair). */
  relateNames?(pairs: [NameHint, NameHint][]): Promise<(NameRelation | null)[] | null>;
  /** The most fated opposites among many names, best first (one call for the whole list). */
  pickRivals?(names: NameHint[], recent: string[]): Promise<RivalPick[] | null>;
}

/** What the AI is told about a name when it compares names. */
export interface NameHint { name: string; concept: string; tags: string[]; elements: string[]; rank?: Rank }
export interface RivalPick { a: string; b: string; rivalry: number; title: string; story: string }

export interface ArtAsk {
  genome: NameGenome;
  /** Rank they were born with: high names open with greater moves. */
  rank?: Rank;
  /** The path as far as it is written; without one the name is new, and the answer is who they are and their first attacks. */
  held?: ArtPath;
  /** Jobs (0..5) whose moves are wanted. */
  jobs: number[];
  /** Nobody waits for it: only the best models may write it, however long that takes. Without them there is no answer. */
  patient?: boolean;
  /** How they have played so far; left out for the newborn. */
  deeds?: DeedVector;
}

export interface SkillIdea {
  name: string; fantasy: string; description: string;
  kind: 'active' | 'passive' | 'ultimate' | 'utility';
  /** free-form mechanic hints the compiler maps onto EffectComponents */
  mechanics: { creates?: string; motion?: string; behavior?: string; onHit?: string; target?: string; element?: string }[];
  /** optional visual style hint (validated by the forge; unknown values are dropped) */
  style?: SkillStyleHint;
}

export interface EventContext {
  mapId: string; mapName: string; biome: string;
  players: { id: string; name: string; rank: Rank; rankPower: number; tags: string[]; elements: string[]; archetype: string; partyId?: string }[];
  recentEvents: string[]; serverHour: number;
}

export interface EventDecision {
  fire: boolean; templateId?: string; title: string; description: string;
  tier: 'local' | 'regional' | 'global' | 'mythic'; durationSec: number;
  participants: string[]; weather?: string; skyTint?: string;
  spawn?: { mobConcept: string; count: number; boss: boolean }[];
  rewardHint?: string;
}

export interface QuestContext { playerName: string; concept: string; tags: string[]; rank: Rank; level: number; jobTitle: string; kind: 'name' | 'destiny' | 'hidden' | 'party'; mapNames: string[]; mobNames: string[] }
export interface QuestDraft { title: string; description: string; objectives: { kind: 'kill' | 'collect' | 'visit' | 'survive' | 'talk'; target: string; count: number; label: string }[]; rewardFlavor: string }
