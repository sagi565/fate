// The online player: authoritative character + body + combat state.
import {
  PLAYER_H, PLAYER_W, RANK_DAMAGE_BASE, createPhysState,
  type AnimState, type CharacterState, type Element, type Facing, type InputState, type PhysState, type S2C,
  type SkillDef, type StatusId,
} from '@fate/shared';
import type { OnlinePlayer } from '../core/system';
import type { AttackSource, BuffInst, Combatant, DrEntry, HitKind, StatusInst, TransformInst } from './types';
import { isMagicUser } from '../core/character';

export type PvpFlag = 'outlaw' | 'vendetta' | 'bounty' | 'duel';

export interface Casting { skill: SkillDef; aimX: number; aimY: number; facing: Facing; at: number; basic: boolean }

export class Player implements OnlinePlayer, Combatant {
  readonly kind = 'player' as const;
  readonly team = 'players' as const;
  readonly boss = false;
  phys: PhysState;
  mapId: string;

  // networking / input
  inputs: InputState[] = [];
  lastInputSeq = 0;
  lastInputAt = 0;
  simBudgetMs = 200;

  // combat
  statuses = new Map<StatusId, StatusInst>();
  dr = new Map<StatusId, DrEntry>();
  buffs: BuffInst[] = [];
  invulnUntil = 0;
  transform: TransformInst | null = null;
  cooldowns = new Map<string, number>();
  /** Free attacks and the basic attack share one body: when it is back on guard. */
  swingAt = 0;
  casting: Casting | null = null;
  combo = { count: 0, lastAt: 0 };
  lastCombatAt = 0;
  animOverride: AnimState | null = null;
  animUntil = 0;
  respawnShieldUntil = 0;
  /** the item catalogue was already sent to this login */
  knowsItems = false;
  pvpFlags = new Map<PvpFlag, Record<string, unknown>>();
  advancing = false;

  // bookkeeping
  vitalsDirty = false;
  lastVitalsSent = 0;
  nextAutoPickupAt = 0;
  nextBagFullNoticeAt = 0;
  joinedAt: number;

  constructor(
    public char: CharacterState,
    private readonly sendFn: (msg: S2C) => void,
    readonly accountId: string,
    readonly staff: boolean,
    public basic: SkillDef,
    now: number,
  ) {
    this.mapId = char.mapId;
    this.phys = createPhysState(0, 0);
    this.joinedAt = now;
  }

  get id(): string { return this.char.id; }
  get name(): string { return this.char.genome.display; }
  get x(): number { return this.phys.x; }
  set x(v: number) { this.phys.x = v; }
  get y(): number { return this.phys.y; }
  set y(v: number) { this.phys.y = v; }
  get facing(): Facing { return this.phys.facing; }
  set facing(f: Facing) { this.phys.facing = f; }
  get hp(): number { return this.char.hp; }
  set hp(v: number) { this.char.hp = Math.max(0, Math.min(this.char.derived.maxHp, Math.round(v))); this.vitalsDirty = true; }
  get maxHp(): number { return this.char.derived.maxHp; }
  get alive(): boolean { return this.char.hp > 0; }
  set alive(v: boolean) { if (!v) this.char.hp = 0; }
  get level(): number { return this.char.level; }
  get elements(): Element[] { return this.char.genome.elements; }
  get ownerId(): string { return this.char.id; }
  get w(): number { return PLAYER_W * (this.transform?.sizeMult ?? 1); }
  get h(): number { return PLAYER_H * (this.transform?.sizeMult ?? 1); }

  defense(): number {
    let d = this.char.derived.def;
    if (this.statuses.has('weaken')) d *= 0.8;
    return d;
  }

  spendMp(n: number): void { this.char.mp = Math.max(0, this.char.mp - n); this.vitalsDirty = true; }
  addMp(n: number): void { this.char.mp = Math.min(this.char.derived.maxMp, this.char.mp + n); this.vitalsDirty = true; }

  has(s: StatusId): boolean { return this.statuses.has(s); }
  isLocked(): boolean { return this.has('stun') || this.has('freeze') || this.has('knockup') || this.has('slip'); }

  /** Offensive snapshot for a skill. */
  source(skill: SkillDef, hitKind: HitKind): AttackSource {
    const d = this.char.derived;
    const magic = isMagicUser(this.char.genome);
    const lifesteal = this.buffs.filter((b) => b.stat === 'lifesteal').reduce((a, b) => a + b.pct, 0) / 100;
    return {
      ownerId: this.id, ownerKind: 'player', team: 'players',
      atk: magic ? d.matk : d.atk, critChance: d.critChance, critMult: d.critMult,
      rankMult: RANK_DAMAGE_BASE[this.char.rank] + 0.05 * (this.char.genome.rankPower / 100),
      element: skill.element ?? this.char.genome.elements[0] ?? 'none', hitKind, level: this.char.level,
      dmgMult: this.has('weaken') ? 0.8 : 1, lifesteal: Math.min(0.5, lifesteal), skillId: skill.id,
    };
  }

  send(msg: S2C): void { this.sendFn(msg); }
}
