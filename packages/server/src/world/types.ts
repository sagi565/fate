// Shared world-simulation types (combatants, attack sources, transient entities).
import type {
  BuffComp, Element, EffectComponent, Facing, StatusApply, StatusId, VisualBase, DamageEvent, MapDef, MobDef, CharacterState,
  WorldEventSnap, Rank,
} from '@fate/shared';
import type { Rect } from '@fate/shared';

export type Team = 'players' | 'mobs';
export type HitKind = 'melee' | 'ranged' | 'magic';

export interface StatusInst { id: StatusId; until: number; power: number; stacks: number; sourceId: string; nextTick: number }
export interface DrEntry { count: number; windowEnds: number; immuneUntil: number }
export interface BuffInst { stat: BuffComp['stat']; pct: number; until: number; key: string }
export interface TransformInst { visual: VisualBase; until: number; atkPct: number; defPct: number; sizeMult: number }

/** Anything that can be hit. Feet-anchored: (x, y) is bottom-centre. */
export interface Combatant {
  readonly id: string;
  readonly kind: 'player' | 'mob' | 'summon';
  readonly team: Team;
  x: number; y: number;
  readonly w: number; readonly h: number;
  hp: number;
  readonly maxHp: number;
  alive: boolean;
  facing: Facing;
  readonly level: number;
  readonly elements: Element[];
  readonly boss: boolean;
  statuses: Map<StatusId, StatusInst>;
  dr: Map<StatusId, DrEntry>;
  buffs: BuffInst[];
  invulnUntil: number;
  /** effective defence (after statuses / buffs) */
  defense(): number;
  /** owning player for summons; self for players; undefined for mobs */
  readonly ownerId?: string;
}

/** Snapshot of an attacker's offensive numbers at the moment an effect was created. */
export interface AttackSource {
  ownerId: string;              // credit goes here (player or mob id)
  ownerKind: 'player' | 'mob';
  team: Team;
  atk: number;
  critChance: number;
  critMult: number;
  rankMult: number;             // M_rank (1 for mobs)
  element: Element;
  hitKind: HitKind;
  level: number;
  dmgMult: number;              // enrage etc.
  lifesteal: number;            // fraction
  skillId: string;
}

export interface HitOpts {
  pct: number;
  onHit?: StatusApply[];
  knockback?: number;
  dirX?: number;
  poise?: number;
  /** fixed damage (DOTs, shock chains) bypasses the formula */
  flat?: number;
  status?: StatusId;
  noCombo?: boolean;
  guaranteedCrit?: boolean;
}

export interface Projectile {
  id: string; src: AttackSource; visual: VisualBase; color: string;
  x: number; y: number; vx: number; vy: number;
  speed: number; pierceLeft: number; bounceLeft: number; homing: number; gravity: number; curveRad: number;
  until: number; size: number; damagePct: number; splitOnHit: number; onHit?: StatusApply[];
  hit: Set<string>; blockable: boolean;
}

export interface Zone {
  id: string; src: AttackSource; visual: VisualBase; color: string;
  x: number; y: number; radius: number; until: number; tickMs: number; nextTick: number;
  damagePct: number; healPct: number; slowPct: number; onHit?: StatusApply[];
  /** terrain walls block enemy movement & projectiles */
  wall?: { x0: number; x1: number; top: number };
  /** temporary platform index into the instance's dynamic platforms */
  platformKey?: string;
}

export interface Drop {
  id: string; itemId: string; qty: number; glyph?: number; x: number; y: number;
  ownerId?: string; bornAt: number; ownerUntil: number; expiresAt: number;
}

export interface PendingHit { at: number; run: () => void }

/** Callbacks from a map instance into the game core. */
export interface WorldHost {
  now(): number;
  canAttack(attackerId: string, targetId: string): boolean;
  mobDef(id: string): MobDef | undefined;
  onMobKilled(mapId: string, mob: { id: string; def: MobDef; x: number; y: number; contributors: Map<string, number>; tag?: string }, killerId: string | undefined): void;
  onPlayerKilled(mapId: string, playerId: string, killerId: string | undefined): void;
  onHitDealt(src: AttackSource, target: Combatant, amount: number): void;
  onHealDone(ownerId: string, amount: number): void;
  partyOf(playerId: string): string | undefined;
  broadcast(mapId: string, msg: import('@fate/shared').S2C): void;
  log(scope: string, ...args: unknown[]): void;
  bossLine(mapId: string, text: string): void;
  /** recompute a player's derived stats after buffs / transforms change */
  refreshDerived(playerId: string): void;
  /** a player→player hit landed (feeds outlaw / self-defense law) */
  onPvpHit(attackerId: string, targetId: string): void;
  /** HP a PvP hit may not take the target below (1 during duels, else 0) */
  pvpHpFloor(attackerId: string, targetId: string): number;
  /** clan name for nameplates */
  clanOf(playerId: string): string | undefined;
  /** court title for nameplates */
  courtTitleOf?(playerId: string): string | undefined;
  /** multiplier on damage a player takes (protection) */
  damageTakenMult?(targetId: string, from: 'mob' | 'player'): number;
}

export interface CastContext { skillId: string; skillName: string; facing: Facing; aimX: number; aimY: number; color: string; secondary: string; kind: string; element: Element;
  /** filled by a spell when it is cast: what every screen needs to play the same one */
  spell?: { seed: number; aimX: number; aimY: number; targetId?: string } }

export type { EffectComponent, DamageEvent, MapDef, CharacterState, WorldEventSnap, Rank, Rect };
