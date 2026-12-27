// ============================================================================
// Power Budget, cost model and balancer.
//
// "No rules, only budget": any idea is allowed, but its NUMBERS are tuned so
// its cost lands inside 85–100% of the rank/level budget. Balancing never
// changes WHAT a skill does (visuals, shape, behaviour), only how hard it hits.
//
// Cost units: 1 point ≈ 2% of ATK in damage per cast at the reference
// cooldown (~4 s). Everything else (CC, mobility, sustain) is converted into
// the same currency with the weights below.
// ============================================================================
import { RANK_BUDGET, RANK_INDEX, canBeFree, isFree, swingMs, type EffectComponent, type Rank, type SkillDef, type SkillKind, type StatusApply, type StatusId } from '@fate/shared';

export const KIND_BUDGET: Record<SkillKind, number> = { active: 1.0, passive: 0.45, ultimate: 2.2, utility: 0.7 };

/** Balance window: cost must land in [MIN_FILL, 1.0] × budget. */
export const MIN_FILL = 0.85;
const TARGET_FILL = 0.93;

/** Hard limits — no budget can buy past these. */
export const LIMITS = {
  ccMaxMs: 2500, iframesMaxMs: 1500, minCooldownMs: 400, minAoeCooldownMs: 1000,
  projCount: 12, pierce: 10, bounce: 6, split: 5, speed: [120, 1600] as const, lifetime: [200, 4000] as const, size: [0.5, 3] as const,
  summonCount: 8, summonDurationMs: 30000, summonActionMs: 400, summonHpPct: 150,
  zoneRadius: 260, zoneDurationMs: 12000, zoneTickMs: 250,
  buffPct: 59, passivePct: 39, healPct: 59, slowPct: 70, transformPct: 118, dashDistance: 360,
  cooldown: { active: [400, 16000], utility: [3000, 40000], ultimate: [20000, 150000], passive: [0, 0] } as Record<SkillKind, readonly [number, number]>,
};

export function rankCoefficient(rank: Rank, rankPower: number): number {
  return RANK_BUDGET[rank] + 0.10 * clamp(rankPower, 0, 100) / 100;
}

/** B(L, r, t) = 100 · (1 + 0.045 L) · R_r · T_t */
export function skillBudget(level: number, rank: Rank, rankPower: number, kind: SkillKind): number {
  const L = clamp(Math.round(level), 1, 200);
  return round2(100 * (1 + 0.045 * L) * rankCoefficient(rank, rankPower) * KIND_BUDGET[kind]);
}

/**
 * Free attacks have no cooldown, so one of them carries the damage a whole rotation used to.
 * The share grows with level the way a rotation used to grow with the number of skills in it.
 */
export function freeShare(level: number, rank: Rank = 'E'): number {
  const L = clamp(level, 1, 200);
  // the higher ranks used to have more skills in the rotation; that lead now sits in each attack
  const lead = 1 + 0.34 * (Math.max(0, RANK_INDEX[rank] - 2) / 3) * Math.min(1, L / 120);
  return round2((0.72 + 0.08 * Math.sqrt(L)) * lead);
}

/** The budget a skill is balanced to: free attacks get their own share, everything else the plain budget. */
export function budgetFor(level: number, rank: Rank, rankPower: number, kind: SkillKind, comps: readonly EffectComponent[]): number {
  return round2(skillBudget(level, rank, rankPower, kind) * (canBeFree(kind, comps) ? freeShare(level, rank) : 1));
}

// ---------------------------------------------------------------------------
// Cost model
// ---------------------------------------------------------------------------
const DMG = 0.5; // cost points per 1% ATK damage

const CC_WEIGHT: Record<StatusId, number> = {
  stun: 30, freeze: 30, knockup: 25, slip: 25, root: 16, silence: 14, confuse: 18,
  blind: 10, shock: 14, slow: 6, chill: 6, weaken: 8, burn: 2, poison: 2, bleed: 2,
};
const DOT: ReadonlySet<StatusId> = new Set(['burn', 'poison', 'bleed']);
const BUFF_WEIGHT = { atk: 0.5, def: 0.4, speed: 0.3, crit: 0.6, regen: 0.5, lifesteal: 0.7, mpregen: 0.3, jump: 0.15 } as const;
const PERMANENT_SEC = 16; // a permanent passive is valued like a 16 s buff (it also stacks with everything)

/**
 * Percent-of-max effects (buffs, heals, transform bonuses, summon HP) have diminishing returns:
 * hyper(p) = p / (1 − p/cap). Small values cost ~p; approaching the cap costs → ∞.
 * So budgets grow forever while percentages stay sane (an S at Lv150 nears the cap, an E at Lv10 sits low).
 */
export const PCT_CAP = { buff: 60, passive: 40, heal: 60, zoneHeal: 20, transform: 120, summonHp: 150 } as const;
function hyper(p: number, cap: number): number {
  const x = Math.min(Math.max(0, p), cap * 0.985);
  return x / (1 - x / cap);
}

/** Cost split into the part balancing may scale (power) and the fixed part (CC, mobility, shape). */
interface CostParts { power: number; fixed: number }

function statusCost(list: StatusApply[] | undefined, apps: number): CostParts {
  const out = { power: 0, fixed: 0 };
  for (const s of list ?? []) {
    const sec = s.durationMs / 1000;
    out.fixed += s.chance * CC_WEIGHT[s.status] * sec * apps;
    if (DOT.has(s.status)) out.power += s.chance * DMG * (s.power ?? 6) * sec * apps;
  }
  return out;
}

function add(a: CostParts, b: CostParts): CostParts { return { power: a.power + b.power, fixed: a.fixed + b.fixed }; }

export function projectileHits(c: Extract<EffectComponent, { type: 'projectile' }>): number {
  const spreadLoss = c.count > 1 && c.spreadDeg > 15 ? 0.85 : 1;
  return c.count * spreadLoss * (1 + 0.5 * c.pierce + 0.6 * c.bounce) * (1 + 0.3 * (c.splitOnHit ?? 0)) * (1 + 0.25 * c.homing);
}

export function componentCost(c: EffectComponent, kind: SkillKind = 'active'): CostParts {
  switch (c.type) {
    case 'spell': {
      // every foe takes at most `blows`; one that strikes a whole crowd pays for it
      const aoe = 1 + Math.min(0.8, Math.max(0, c.crowd - 1) * 0.07);
      return add({ power: DMG * c.damagePct * c.blows * aoe, fixed: Math.abs(c.knockback) * 0.03 + Math.abs(c.travel) * 0.05 }, statusCost(c.onHit, Math.min(c.blows, 3)));
    }
    case 'projectile': {
      const hits = projectileHits(c);
      return add({ power: DMG * c.damagePct * hits, fixed: 0 }, statusCost(c.onHit, Math.min(hits, 3)));
    }
    case 'melee': {
      const aoe = 1 + Math.max(0, c.width - 50) / 200;
      return add({ power: DMG * c.damagePct * c.hits * aoe, fixed: c.knockback * 0.03 + c.lunge * 0.05 }, statusCost(c.onHit, Math.min(c.hits, 2)));
    }
    case 'zone': {
      const ticks = Math.max(1, c.durationMs / c.tickMs);
      const aoe = 1 + c.radius / 200;
      const sec = c.durationMs / 1000;
      return add({ power: DMG * c.damagePct * ticks * aoe + hyper(c.healPct, PCT_CAP.zoneHeal) * ticks * 5, fixed: c.slowPct * sec * 0.08 * aoe }, statusCost(c.onHit, Math.min(ticks, 3)));
    }
    case 'summon': {
      const actions = c.durationMs / c.actionMs;
      const beh = c.behavior === 'healer' ? 3 / DMG : c.behavior === 'wall' || c.behavior === 'taunt' ? 0.5 : 1;
      return { power: c.count * (DMG * c.powerPct * actions * 0.6 * beh + hyper(c.hpPct, PCT_CAP.summonHp) * 0.5), fixed: c.count * 4 };
    }
    case 'dash':
      return add({ power: DMG * c.damagePct, fixed: c.distance * 0.08 + c.iframesMs * 0.03 }, statusCost(c.onHit, 1));
    case 'buff': {
      const passive = kind === 'passive' || c.durationMs <= 0;
      const sec = passive ? PERMANENT_SEC : c.durationMs / 1000;
      return { power: hyper(c.pct, passive ? PCT_CAP.passive : PCT_CAP.buff) * sec * BUFF_WEIGHT[c.stat] * (c.target === 'party' ? 1.6 : 1), fixed: 0 };
    }
    case 'heal':
      return { power: hyper(c.pct, PCT_CAP.heal) * 8 * (c.target === 'party' ? 1.6 : 1), fixed: 0 };
    case 'transform': {
      const sec = c.durationMs / 1000;
      return { power: (hyper(c.atkPct, PCT_CAP.transform) * 0.5 + hyper(c.defPct, PCT_CAP.transform) * 0.35) * sec, fixed: Math.max(0, c.sizeMult - 1) * 20 };
    }
    case 'terrain': {
      const sec = c.durationMs / 1000;
      const body = c.shape === 'wall' ? c.width * 0.15 : c.width * 0.05;
      return { power: DMG * c.damagePct * 2 * sec, fixed: body + sec * 0.5 };
    }
  }
}

/** How often a skill can be used, relative to a ~4 s reference cooldown. */
export function throughput(kind: SkillKind, cooldownMs: number, castMs: number): number {
  if (kind === 'passive') return 1;
  return Math.sqrt(5 / (cooldownMs / 1000 + castMs / 1000 + 1));
}

function costParts(skill: Pick<SkillDef, 'kind' | 'cooldownMs' | 'castMs' | 'components'>): CostParts {
  const sum = skill.components.map((c) => componentCost(c, skill.kind)).reduce(add, { power: 0, fixed: 0 });
  // no cooldown: the budget is what it deals per second of swinging, so a slow heavy blow hits harder than a jab.
  // Control and reach are not multiplied (repeated control already wears off by itself)
  if (isFree(skill)) return { power: sum.power / (swingMs(skill) / 1000), fixed: sum.fixed };
  const t = throughput(skill.kind, skill.cooldownMs, skill.castMs);
  return { power: sum.power * t, fixed: sum.fixed * t };
}

export function skillCost(skill: Pick<SkillDef, 'kind' | 'cooldownMs' | 'castMs' | 'components'>): number {
  const p = costParts(skill);
  return round2(p.power + p.fixed);
}

// ---------------------------------------------------------------------------
// Balancer
// ---------------------------------------------------------------------------

/** Clamp every component to the hard limits (shape only, never invents mechanics). */
export function clampComponents(kind: SkillKind, comps: EffectComponent[]): EffectComponent[] {
  const st = (l?: StatusApply[]) => l?.map((s) => ({
    ...s,
    durationMs: Math.round(clamp(s.durationMs, 100, DOT.has(s.status) || s.status === 'weaken' || s.status === 'slow' || s.status === 'chill' ? 8000 : LIMITS.ccMaxMs)),
    chance: round2(clamp(s.chance, 0.05, 1)),
    ...(s.power !== undefined ? { power: round2(clamp(s.power, 1, 500)) } : {}),
  }));
  const isUlt = kind === 'ultimate';
  return comps.map((c): EffectComponent => {
    switch (c.type) {
      case 'spell': return { ...c, damagePct: Math.max(0.5, round1(c.damagePct)), knockback: Math.round(clamp(c.knockback, -300, 500)), onHit: st(c.onHit) };
      case 'projectile': return {
        ...c, count: Math.round(clamp(c.count, 1, LIMITS.projCount)), pierce: Math.round(clamp(c.pierce, 0, LIMITS.pierce)),
        bounce: Math.round(clamp(c.bounce, 0, LIMITS.bounce)), homing: round2(clamp(c.homing, 0, 1)),
        speed: Math.round(clamp(c.speed, ...LIMITS.speed)), lifetimeMs: Math.round(clamp(c.lifetimeMs, ...LIMITS.lifetime)),
        size: round2(clamp(c.size, ...LIMITS.size)), spreadDeg: Math.round(clamp(c.spreadDeg, 0, 180)),
        gravity: Math.round(clamp(c.gravity, 0, 2000)), curve: Math.round(clamp(c.curve, -400, 400)),
        damagePct: Math.max(1, Math.round(c.damagePct)),
        ...(c.splitOnHit ? { splitOnHit: Math.round(clamp(c.splitOnHit, 0, LIMITS.split)) } : {}), onHit: st(c.onHit),
      };
      case 'melee': return { ...c, range: Math.round(clamp(c.range, 20, 260)), width: Math.round(clamp(c.width, 20, 260)), hits: Math.round(clamp(c.hits, 1, 12)), damagePct: Math.max(1, Math.round(c.damagePct)), knockback: Math.round(clamp(c.knockback, 0, 500)), lunge: Math.round(clamp(c.lunge, 0, 200)), onHit: st(c.onHit) };
      case 'zone': return { ...c, radius: Math.round(clamp(c.radius, 24, LIMITS.zoneRadius)), durationMs: Math.round(clamp(c.durationMs, 300, LIMITS.zoneDurationMs)), tickMs: Math.round(clamp(c.tickMs, LIMITS.zoneTickMs, 2000)), damagePct: Math.max(0, Math.round(c.damagePct)), healPct: round2(clamp(c.healPct, 0, 19.6)), slowPct: Math.round(clamp(c.slowPct, 0, LIMITS.slowPct)), onHit: st(c.onHit) };
      case 'summon': return { ...c, count: Math.round(clamp(c.count, 1, isUlt ? LIMITS.summonCount : 6)), durationMs: Math.round(clamp(c.durationMs, 2000, LIMITS.summonDurationMs)), hpPct: Math.round(clamp(c.hpPct, 5, LIMITS.summonHpPct - 3)), powerPct: Math.max(1, Math.round(c.powerPct)), actionMs: Math.round(clamp(c.actionMs, LIMITS.summonActionMs, 4000)) };
      case 'dash': return { ...c, distance: Math.round(clamp(c.distance, 40, LIMITS.dashDistance)), iframesMs: Math.round(clamp(c.iframesMs, 0, LIMITS.iframesMaxMs)), damagePct: Math.max(0, Math.round(c.damagePct)), onHit: st(c.onHit) };
      case 'buff': return { ...c, pct: round1(clamp(c.pct, 1, kind === 'passive' ? LIMITS.passivePct : LIMITS.buffPct)), durationMs: kind === 'passive' ? 0 : Math.round(clamp(c.durationMs, 2000, 30000)) };
      case 'heal': return { ...c, pct: round1(clamp(c.pct, 1, LIMITS.healPct)) };
      case 'transform': return { ...c, durationMs: Math.round(clamp(c.durationMs, 3000, 30000)), atkPct: Math.round(clamp(c.atkPct, 0, LIMITS.transformPct)), defPct: Math.round(clamp(c.defPct, 0, LIMITS.transformPct)), sizeMult: round2(clamp(c.sizeMult, 0.6, 2.5)) };
      case 'terrain': return { ...c, width: Math.round(clamp(c.width, 16, 320)), durationMs: Math.round(clamp(c.durationMs, 1000, 20000)), damagePct: Math.max(0, Math.round(c.damagePct)) };
    }
  });
}

/** Multiply every POWER field of a component (damage, heal, buff %, summon power). */
function scalePower(c: EffectComponent, k: number): EffectComponent {
  const st = (l?: StatusApply[]) => l?.map((s) => (s.power !== undefined && DOT.has(s.status) ? { ...s, power: s.power * k } : s));
  switch (c.type) {
    case 'spell': return { ...c, damagePct: c.damagePct * k, onHit: st(c.onHit) };
    case 'projectile': return { ...c, damagePct: c.damagePct * k, onHit: st(c.onHit) };
    case 'melee': return { ...c, damagePct: c.damagePct * k, onHit: st(c.onHit) };
    case 'zone': return { ...c, damagePct: c.damagePct * k, healPct: c.healPct * k, onHit: st(c.onHit) };
    case 'summon': return { ...c, powerPct: c.powerPct * k, hpPct: c.hpPct * k };
    case 'dash': return { ...c, damagePct: c.damagePct * k, onHit: st(c.onHit) };
    case 'buff': return { ...c, pct: c.pct * k };
    case 'heal': return { ...c, pct: c.pct * k };
    case 'transform': return { ...c, atkPct: c.atkPct * k, defPct: c.defPct * k };
    case 'terrain': return { ...c, damagePct: c.damagePct * k };
  }
}

/** Scale the FIXED part (CC durations/chances, dash reach, iframes, slow) down when it alone overflows. */
function scaleFixed(c: EffectComponent, k: number): EffectComponent {
  const st = (l?: StatusApply[]) => l?.map((s) => ({ ...s, durationMs: s.durationMs * Math.sqrt(k), chance: s.chance * Math.sqrt(k) }));
  switch (c.type) {
    case 'spell': return { ...c, knockback: c.knockback * k, onHit: st(c.onHit) };
    case 'projectile': return { ...c, onHit: st(c.onHit) };
    case 'melee': return { ...c, knockback: c.knockback * k, lunge: c.lunge * k, onHit: st(c.onHit) };
    case 'zone': return { ...c, slowPct: c.slowPct * k, onHit: st(c.onHit) };
    case 'dash': return { ...c, distance: c.distance * Math.max(0.5, k), iframesMs: c.iframesMs * k, onHit: st(c.onHit) };
    case 'terrain': return { ...c, width: c.width * Math.max(0.6, k), durationMs: c.durationMs * Math.max(0.6, k) };
    case 'transform': return { ...c, sizeMult: 1 + (c.sizeMult - 1) * k };
    default: return c;
  }
}

export function hasAoe(comps: EffectComponent[]): boolean {
  return comps.some((c) => c.type === 'zone' || (c.type === 'spell' && c.crowd > 2) || (c.type === 'melee' && c.width > 90) || (c.type === 'projectile' && (c.count > 2 || c.pierce > 1 || (c.splitOnHit ?? 0) > 0)));
}

/**
 * Tune the numbers of `skill` so cost ∈ [85%, 100%] of `budget`.
 * Never changes component types, visuals, statuses chosen, names or element.
 */
export function balanceSkill(skill: SkillDef, budget: number): SkillDef {
  const kind = skill.kind;
  const [cdMin0, cdMax] = LIMITS.cooldown[kind];
  let comps = clampComponents(kind, skill.components.map(seedPower));
  // uptime rule: a timed buff / transform can be up at most ~2/3 of the time
  const free = isFree(skill);
  const longest = Math.max(0, ...comps.map((c) => (c.type === 'buff' || c.type === 'transform' ? c.durationMs : 0)));
  const cdMin = kind === 'passive' ? 0 : Math.min(cdMax, Math.max(cdMin0, hasAoe(comps) ? LIMITS.minAoeCooldownMs : LIMITS.minCooldownMs, longest * 1.5));
  let cooldownMs = kind === 'passive' || free ? 0 : clamp(skill.cooldownMs, cdMin, cdMax);
  const castMs = kind === 'passive' ? 0 : clamp(skill.castMs, 0, 2000);
  const target = budget * TARGET_FILL;
  const cost = (cs: EffectComponent[], cd = cooldownMs) => costParts({ kind, cooldownMs: cd, castMs, components: cs });

  // 1) the fixed part (CC, mobility, shape) may use at most 55% of the budget
  for (let i = 0; i < 6; i++) {
    const p = cost(comps);
    if (p.fixed <= budget * 0.55) break;
    comps = clampComponents(kind, comps.map((c) => scaleFixed(c, (budget * 0.5) / p.fixed)));
  }

  // 2) solve for the power multiplier k (cost is monotonic in k) by bisection in log space
  const base = comps;
  const at = (k: number) => clampComponents(kind, base.map((c) => scalePower(c, k)));
  const total = (cs: EffectComponent[], cd = cooldownMs) => { const p = cost(cs, cd); return p.power + p.fixed; };
  const solve = (goal: number, cd: number) => {
    let lo = -8, hi = 8;
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2;
      if (total(at(Math.exp(mid)), cd) > goal) hi = mid; else lo = mid;
    }
    return Math.exp(lo);
  };
  comps = at(solve(target, cooldownMs));

  // 3) if power saturated (caps / floors), trade cooldown, then durations
  for (let i = 0; i < 12; i++) {
    const tot = total(comps);
    if (tot <= budget && tot >= budget * MIN_FILL) break;
    if (kind !== 'passive' && !free) {
      const b = cooldownMs / 1000 + castMs / 1000 + 1;
      const want = b * Math.pow(tot / target, 2);
      const next = clamp(Math.round((want - castMs / 1000 - 1) * 1000), cdMin, cdMax);
      if (Math.abs(next - cooldownMs) > 20) { cooldownMs = next; comps = at(solve(target, cooldownMs)); continue; }
    }
    const f = clamp(target / Math.max(1, tot), 0.3, 3);
    comps = clampComponents(kind, comps.map((c) => stretch(c, f)));
  }
  // 4) rounding can nudge the cost out of the window by a hair: settle it
  for (let i = 0; i < 8; i++) {
    const tot = total(comps);
    if (tot <= budget && tot >= budget * MIN_FILL) break;
    comps = clampComponents(kind, comps.map((c) => scalePower(c, tot > budget ? 0.97 : 1.03)));
  }

  const out: SkillDef = { ...skill, components: comps, cooldownMs: Math.round(cooldownMs), castMs: Math.round(castMs), budget: round2(budget) };
  out.cost = skillCost(out);
  return out;
}

/** A component with no power field at all can't absorb budget: give it a token amount to grow from. */
function seedPower(c: EffectComponent): EffectComponent {
  switch (c.type) {
    case 'dash': return c.damagePct > 0 ? c : { ...c, damagePct: 10 };
    case 'zone': return c.damagePct > 0 || c.healPct > 0 ? c : { ...c, damagePct: 5 };
    case 'terrain': return c.damagePct > 0 ? c : { ...c, damagePct: 4 };
    case 'projectile': case 'melee': return c.damagePct > 0 ? c : { ...c, damagePct: 10 };
    case 'summon': return c.powerPct > 0 ? c : { ...c, powerPct: 10 };
    default: return c;
  }
}

function stretch(c: EffectComponent, f: number): EffectComponent {
  switch (c.type) {
    case 'zone': return { ...c, durationMs: c.durationMs * f };
    case 'summon': return { ...c, durationMs: c.durationMs * f };
    case 'transform': return { ...c, durationMs: c.durationMs * f };
    case 'terrain': return { ...c, durationMs: c.durationMs * f };
    case 'melee': return { ...c, hits: f < 1 ? Math.max(1, Math.floor(c.hits * f)) : c.hits };
    case 'projectile': return f < 1 ? { ...c, count: Math.max(1, Math.floor(c.count * f)), bounce: Math.floor(c.bounce * f), pierce: Math.floor(c.pierce * f) } : c;
    default: return c;
  }
}

/** MP cost scales with what the skill is worth. */
export function mpCostFor(kind: SkillKind, cost: number): number {
  if (kind === 'passive') return 0;
  const mult = kind === 'ultimate' ? 0.09 : kind === 'utility' ? 0.07 : 0.06;
  return Math.max(3, Math.round(4 + cost * mult));
}

export function clamp(v: number, lo: number, hi: number): number { return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; }
export function round2(v: number): number { return Math.round(v * 100) / 100; }
export function round1(v: number): number { return Math.round(v * 10) / 10; }
