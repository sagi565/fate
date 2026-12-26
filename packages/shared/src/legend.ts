// ============================================================================
// Legends: what names mean TO EACH OTHER and to the world.
//   herald  — the whole server hears when an S name is born
//   bonds   — related A/S names strike together
//   rivals  — opposed names meet in a weekly duel everyone can watch
//   court   — a Sovereign gathers lower ranks: protection and a title for them, an army for the S
// How two names relate is judged by the AI (AiDirector.relateNames / pickRivals), never by a
// list of pairs; without AI the server reads the meaning tags of both names.
// ============================================================================
import type { SkillIdea } from './api';
import type { NameGenome, Rank } from './types';

/** Enough of a genome to paint a character. */
export type NameLook = Pick<NameGenome, 'palette' | 'appearance' | 'elements' | 'flags'>;

/** What one name is to another. Symmetric: `a` and `b` are the two display names in canonical order. */
export interface NameRelation {
  a: string; b: string;
  /** 0-100: how much they belong together (Zeus + Thor, Sun + Moon, Romeo + Juliet) */
  bond: number;
  /** 0-100: how much they oppose each other (Fire + Ice, Angel + Demon). Both may be high (Sun + Moon). */
  rivalry: number;
  /** 1-3 words: what ties them ("thunder gods") */
  theme: string;
  /** 2-4 words: name of the pair as allies ("The Storm Court") */
  bondTitle: string;
  /** 2-4 words: name of the pair as enemies ("The Long Thaw") */
  rivalTitle: string;
  /** one sentence players read */
  story: string;
  /** the attack the two make together (compiled and balanced by the Skill Forge) */
  strike: SkillIdea;
}
export interface JudgedRelation extends NameRelation { source: 'ai' | 'offline' }

export const BOND_MIN = 60;
export const RIVALRY_MIN = 55;
/** Owner rule: only A and above can bond. */
export const BOND_MIN_RANK: Rank = 'A';

// ---- bonds -------------------------------------------------------------------
export interface BondView {
  partnerId: string; partnerName: string; partnerRank: Rank;
  title: string; theme: string; story: string;
  strikeName: string; strikeText: string;
  /** both close enough to strike right now */
  inRange: boolean;
  /** server time; 0 = ready */
  readyAt: number;
  /** a call is open until this server time (0 = none): the other one has to answer it */
  callUntil: number;
  /** character id of the one who called */
  callBy?: string;
}

// ---- rivals ------------------------------------------------------------------
export interface RivalSide { id: string; name: string; rank: Rank; rankPower: number; level: number; look: NameLook; online: boolean;
  /** said "Ready": the duel starts as soon as both have */
  ready?: boolean }
export type RivalPhase = 'announced' | 'gathering' | 'countdown' | 'fight' | 'done';
export interface RivalryState {
  /** e.g. '2026-W52' */
  week: string;
  title: string; story: string;
  a: RivalSide; b: RivalSide;
  phase: RivalPhase;
  /** server time the duel starts (or started); it may start sooner when both rivals are ready */
  at: number;
  spectators: number;
  /** you stand in the stands right now */
  watching: boolean;
  winnerId?: string;
  /** one line about how it ended */
  result?: string;
  past: { week: string; title: string; winner: string; loser: string }[];
}

// ---- court -------------------------------------------------------------------
export interface CourtMember { id: string; name: string; rank: Rank; level: number; title: string; online: boolean; mapId?: string; /** name of that map */ place?: string }
export interface CourtState {
  /** the Sovereign's character id */
  id: string;
  name: string;
  lord: { id: string; name: string; online: boolean; mapId?: string; place?: string; look?: NameLook; rankPower?: number };
  members: CourtMember[];
  capacity: number;
  you: 'lord' | 'member';
  /** you are under protection right now, and how much less monsters hurt you (0..1) */
  shielded: boolean; shieldPct: number;
  /** server time the lord may call the army again; 0 = ready */
  musterReadyAt: number;
  /** soldiers the army would have if called now */
  army: number;
  /** the lord is no longer S: the court keeps its seats but gives nothing until they are again */
  suspended?: boolean;
}
