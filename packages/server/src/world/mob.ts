// Mobs and summons — non-player combatants.
import type { AnimState, Element, Facing, MobDef, StatusId, SummonComp, VisualBase } from '@fate/shared';
import type { AttackSource, BuffInst, Combatant, DrEntry, StatusInst, Team } from './types';

const SHAPE_BOX: Record<MobDef['look']['shape'], [number, number]> = {
  slime: [30, 24], mushroom: [28, 32], wolf: [40, 28], golem: [40, 46], bat: [28, 20], spirit: [26, 32],
  knight: [28, 46], dragon: [60, 44], plant: [30, 40], imp: [24, 30],
  fox: [38, 28], crab: [42, 28], bird: [34, 28], jelly: [28, 34], serpent: [44, 38], treant: [40, 52],
  skeleton: [28, 44], spider: [44, 28], beetle: [38, 28], automaton: [36, 46], watcher: [34, 36], mimic: [36, 32],
};
const FLYERS = new Set<MobDef['look']['shape']>(['bat', 'spirit', 'dragon', 'bird', 'jelly', 'watcher']);
const AGGRESSIVE = new Set<MobDef['look']['shape']>(['wolf', 'imp', 'knight', 'dragon', 'fox', 'serpent', 'skeleton', 'spider', 'mimic']);

export interface Home { minX: number; maxX: number; y: number }

export class Mob implements Combatant {
  readonly kind = 'mob' as const;
  readonly team: Team = 'mobs';
  readonly w: number; readonly h: number;
  readonly maxHp: number;
  readonly atk: number;
  readonly defValue: number;
  readonly flying: boolean;
  readonly aggressive: boolean;
  hp: number;
  alive = true;
  facing: Facing = -1;
  vx = 0;
  vy = 0;
  statuses = new Map<StatusId, StatusInst>();
  dr = new Map<StatusId, DrEntry>();
  buffs: BuffInst[] = [];
  invulnUntil = 0;

  // AI
  threat = new Map<string, number>();
  contributors = new Map<string, number>();
  targetId: string | null = null;
  attackReadyAt = 0;
  windup: { idx: number; at: number; aimX: number; aimY: number } | null = null;
  nextDecisionAt = 0;
  patrolDir: -1 | 0 | 1 = 0;
  hitstunUntil = 0;
  poise: number;
  readonly maxPoise: number;
  anim: AnimState = 'idle';
  animUntil = 0;
  phase = 1;
  combatSince = 0;
  enraged = false;
  deadAt = 0;
  hoverPhase: number;

  constructor(
    readonly id: string,
    readonly def: MobDef,
    public x: number,
    public y: number,
    readonly home: Home,
    readonly spawnIndex: number,
    readonly scale: number,
    readonly tag: string | undefined,
    readonly bornAt: number,
    readonly isBoss: boolean,
  ) {
    const [bw, bh] = SHAPE_BOX[def.look.shape] ?? [30, 30];
    const size = def.look.size * (scale > 1 ? Math.min(1.6, 0.8 + scale * 0.2) : 1);
    this.w = Math.round(bw * size);
    this.h = Math.round(bh * size);
    this.maxHp = Math.round(def.hp * scale);
    this.hp = this.maxHp;
    this.atk = Math.round(def.atk * (scale > 1 ? Math.sqrt(scale) : scale));
    this.defValue = def.def;
    this.flying = FLYERS.has(def.look.shape);
    this.aggressive = isBoss || AGGRESSIVE.has(def.look.shape);
    this.maxPoise = isBoss ? 300 : def.level >= 60 ? 40 : 20;
    this.poise = this.maxPoise;
    this.hoverPhase = (x * 0.013) % (Math.PI * 2);
  }

  get level(): number { return this.def.level; }
  get elements(): Element[] { return [this.def.element]; }
  get boss(): boolean { return this.isBoss; }

  defense(): number {
    let d = this.defValue;
    if (this.statuses.has('weaken')) d *= 0.8;
    return d;
  }

  source(skillId: string, hitKind: AttackSource['hitKind']): AttackSource {
    return {
      ownerId: this.id, ownerKind: 'mob', team: 'mobs', atk: this.atk, critChance: this.isBoss ? 0.06 : 0.03, critMult: 1.5,
      rankMult: 1, element: this.def.element, hitKind, level: this.def.level,
      dmgMult: (this.enraged ? 2 : 1) * (this.statuses.has('weaken') ? 0.8 : 1) * (1 + this.buffs.filter((b) => b.stat === 'atk').reduce((a, b) => a + b.pct, 0) / 100), lifesteal: 0, skillId,
    };
  }
}

export class Summon implements Combatant {
  readonly kind = 'summon' as const;
  readonly boss = false;
  readonly w = 24;
  readonly h = 30;
  hp: number;
  alive = true;
  statuses = new Map<StatusId, StatusInst>();
  dr = new Map<StatusId, DrEntry>();
  buffs: BuffInst[] = [];
  invulnUntil = 0;
  nextActionAt: number;
  anim: AnimState = 'idle';
  angle: number;
  vx = 0;

  constructor(
    readonly id: string,
    readonly ownerId: string,
    readonly team: Team,
    readonly comp: SummonComp,
    readonly src: AttackSource,
    public x: number,
    public y: number,
    public facing: Facing,
    readonly maxHp: number,
    readonly until: number,
    readonly color: string,
    readonly level: number,
    readonly elements: Element[],
    readonly defValue: number,
    now: number,
    index: number,
  ) {
    this.hp = maxHp;
    this.nextActionAt = now + 300 + index * 120;
    this.angle = (index / Math.max(1, comp.count)) * Math.PI * 2;
  }

  get visual(): VisualBase { return this.comp.visual; }
  defense(): number { return this.defValue; }
}
