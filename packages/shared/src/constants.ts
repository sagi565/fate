import type { Rank } from './types';

// Rendering / world scale ---------------------------------------------------
export const VIEW_W = 640;          // internal resolution (integer-scaled by client)
export const VIEW_H = 360;
export const TILE = 16;
export const PLAYER_W = 20;         // physics hitbox (sprite is 48x64 drawn around it)
export const PLAYER_H = 44;
export const SPRITE_W = 48;
export const SPRITE_H = 64;

// Simulation ----------------------------------------------------------------
export const SERVER_TICK_HZ = 30;
export const SNAPSHOT_HZ = 20;
export const GRAVITY = 1400;        // px/s^2
export const MAX_FALL = 900;
export const BASE_MOVE_SPEED = 140; // px/s
export const BASE_JUMP = 470;       // px/s initial
export const CLIMB_SPEED = 110;
export const DEFAULT_PORT = 2567;

// Progression ---------------------------------------------------------------
export const LEVEL_CAP = 200;
export const ADVANCEMENT_LEVELS = [1, 10, 30, 60, 100, 150];
export const STAT_POINTS_PER_LEVEL = 5;
export const AUTO_STAT_POINTS_PER_LEVEL = 2;
export function xpToNext(level: number): number {
  return Math.round(20 * Math.pow(level, 2.4) + 80 * level);
}

// Rank tables (spec: strict class hierarchy) --------------------------------
export const RANK_INDEX: Record<Rank, number> = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5 };
/** stat/HP/MP multiplier base; final = base + 0.20 * (rankPower/100) */
export const RANK_STAT_BASE: Record<Rank, number> = { E: 1.0, D: 1.15, C: 1.3, B: 1.5, A: 1.75, S: 2.1 };
/** damage multiplier base; final = base + 0.05 * (rankPower/100). Active in PvP too. */
export const RANK_DAMAGE_BASE: Record<Rank, number> = { E: 1.0, D: 1.05, C: 1.12, B: 1.2, A: 1.32, S: 1.45 };
/** skill power-budget coefficient R_r; final = base + 0.10 * (rankPower/100) */
export const RANK_BUDGET: Record<Rank, number> = { E: 0.9, D: 1.0, C: 1.1, B: 1.25, A: 1.4, S: 1.6 };
export const RANK_ACTIVE_SLOTS: Record<Rank, number> = { E: 13, D: 14, C: 15, B: 16, A: 17, S: 18 };
export const RANK_ULTIMATES: Record<Rank, number> = { E: 0, D: 0, C: 1, B: 1, A: 1, S: 2 };
export const RANK_MARKET_TAX: Record<Rank, number> = { S: 0.01, A: 0.02, B: 0.03, C: 0.04, D: 0.05, E: 0.06 };
export const RANK_SHOP_DISCOUNT: Record<Rank, number> = { S: 0.25, A: 0.15, B: 0.08, C: 0, D: 0, E: 0 };
export const RANK_UNDERDOG_XP: Record<Rank, number> = { E: 0.2, D: 0.1, C: 0, B: 0, A: 0, S: 0 };
export const RANK_COLORS: Record<Rank, string> = { E: '#8a8f98', D: '#6fae5b', C: '#4f9fd8', B: '#9a6be0', A: '#f0a030', S: '#ffd84a' };
export const RANK_CLASS_NAME: Record<Rank, string> = { S: 'Sovereign', A: 'Noble', B: 'Knight', C: 'Guildfolk', D: 'Commoner', E: 'Unwritten' };

/** Advancement review thresholds: up = score needed to promote; down = score below which you demote. */
export const REVIEW_THRESHOLDS: Record<Rank, { up: number | null; down: number | null }> = {
  E: { up: 70, down: null }, D: { up: 78, down: 8 }, C: { up: 85, down: 12 },
  B: { up: 91, down: 18 }, A: { up: 96, down: 25 }, S: { up: null, down: 32 },
};
export const REVIEW_WEIGHTS = { quests: 0.25, survival: 0.2, clan: 0.15, bosses: 0.15, pace: 0.1, economy: 0.1, pvp: 0.05 } as const;

/** Fate Points: gain multiplier G and loss multiplier K per rank. */
export const FP_GAIN_MULT: Record<Rank, number> = { E: 1.0, D: 1.0, C: 0.9, B: 0.8, A: 0.65, S: 0.5 };
export const FP_LOSS_MULT: Record<Rank, number> = { E: 0.3, D: 0.5, C: 0.7, B: 0.9, A: 1.1, S: 1.4 };
export const FP_PROMOTE: Record<Rank, number> = { E: 2500, D: 5000, C: 10000, B: 18000, A: 30000, S: Infinity };
/** Fate debt a rank tolerates: it is lost only when FP drops below minus this amount. */
export const FP_DEMOTE_DEBT: Record<Rank, number> = { E: 0, D: 300, C: 500, B: 800, A: 1200, S: 1500 };
/** Share of the lower rank's ladder a fallen character lands on. */
export const FP_DEMOTE_LANDING = 0.4;
/** Name floor: you can't drop more than 2 ranks below birth rank. */
export const NAME_FLOOR_STEPS = 2;
/** S seats are unlimited (owner decision); kept for reference only. */
export const S_SEAT_FRACTION = 1; export const S_SEAT_MIN = Number.MAX_SAFE_INTEGER; export const S_SEAT_MAX = Number.MAX_SAFE_INTEGER;

// Element matrix (attacker row -> defender column) ---------------------------
export const ELEMENT_CHART: Record<string, Record<string, number>> = {
  fire: { fire: 0.5, water: 0.5, ice: 1.5, nature: 1.5, metal: 1.25 },
  water: { fire: 1.5, water: 0.5, earth: 1.5, lightning: 0.5, nature: 0.5 },
  earth: { fire: 1.5, lightning: 1.5, wind: 0.5, nature: 0.5, earth: 0.5 },
  wind: { earth: 1.5, nature: 1.5, wind: 0.5, lightning: 0.5 },
  lightning: { water: 1.5, wind: 1.5, earth: 0.5, lightning: 0.5, metal: 1.5 },
  ice: { wind: 1.5, nature: 1.5, fire: 0.5, ice: 0.5 },
  light: { dark: 1.5, void: 1.5, light: 0.5 },
  dark: { light: 1.5, spirit: 1.5, dark: 0.5 },
  nature: { water: 1.5, earth: 1.5, fire: 0.5, nature: 0.5 },
  void: { light: 1.5, spirit: 1.25, void: 0.5 },
  metal: { ice: 1.5, earth: 1.25, fire: 0.5 },
  spirit: { dark: 1.25, void: 0.75 },
};
export function elementMult(att: string, def: string): number {
  return ELEMENT_CHART[att]?.[def] ?? 1;
}

export const PARTY_MAX = 6;
export const CLAN_CREATE_COST = 1_000_000;
export const CLAN_BASE_SIZE = 20;
export const CURRENCY = 'Glyph';
