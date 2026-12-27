// Free attacks: no cooldown at all. The body's own swing is the only thing that paces them,
// and every free attack (and the basic attack) shares it, so mashing many keys is no faster than one.
import type { EffectComponent, SkillDef } from './types';

/** A zone this short is a strike that lands once or twice, not a field that stays. */
export const STRIKE_ZONE_MS = 1300;
/** A spell whose last blow falls within this time is an attack; one that goes on longer waits before it comes back. */
export const SPELL_STRIKE_MS = 3200;

const isAttack = (c: EffectComponent): boolean =>
  (c.type === 'spell' && c.lastsMs <= SPELL_STRIKE_MS) || c.type === 'projectile' || c.type === 'melee' || c.type === 'dash' || (c.type === 'zone' && c.durationMs <= STRIKE_ZONE_MS && c.healPct <= 0);

/** Could this skill be used without waiting? Attacks yes; ultimates, summons, buffs, heals, walls and lasting fields no. */
export function canBeFree(kind: SkillDef['kind'], comps: readonly EffectComponent[]): boolean {
  return kind === 'active' && comps.length > 0 && comps.every(isAttack);
}

/** Is this skill a free attack? */
export function isFree(s: Pick<SkillDef, 'kind' | 'cooldownMs' | 'components'>): boolean {
  return s.cooldownMs === 0 && canBeFree(s.kind, s.components);
}

/** How long the body is busy with one free attack: the wind-up, the blow, and getting back on guard. */
export function swingMs(s: Pick<SkillDef, 'castMs' | 'components'>): number {
  let blow = 300;
  for (const c of s.components) {
    if (c.type === 'spell') blow = Math.max(blow, 240 + Math.min(900, c.lastsMs * 0.45));
    else if (c.type === 'melee') blow = Math.max(blow, 260 + Math.min(10, c.hits) * 45);
    else if (c.type === 'dash') blow = Math.max(blow, 260 + c.distance);
    else if (c.type === 'zone') blow = Math.max(blow, 260 + c.durationMs * 0.25);
  }
  return Math.round(Math.min(1500, Math.max(380, s.castMs + blow)));
}
