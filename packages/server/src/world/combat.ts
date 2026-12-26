// ============================================================================
// Damage, healing and status effects.
//
//   D = (ATK·S%/100) · ATK/(ATK + k·DEF) · M_elem · M_crit · M_rank · (1 + C_combo) · U(0.9, 1.1)
//
// k = 1.5 PvE / 2.2 PvP. M_rank (rank damage multiplier) is active in PvP too
// (strict class hierarchy override). PvP damage ×0.6, CC duration ×0.5.
// ============================================================================
import { elementMult, type StatusId } from '@fate/shared';
import type { MapInstance } from './mapInstance';
import type { AttackSource, Combatant, HitOpts } from './types';
import { Player } from './player';
import { Mob } from './mob';

export const CC: ReadonlySet<StatusId> = new Set(['freeze', 'stun', 'root', 'silence', 'knockup', 'slip']);
const DR_STEPS = [1, 0.5, 0.25];
const DR_WINDOW_MS = 15_000;
const DR_IMMUNE_MS = 10_000;
const KNOCKBACK_IFRAMES_MS = 800;

export function isPvp(src: AttackSource, target: Combatant): boolean {
  return src.ownerKind === 'player' && target.kind === 'player';
}

function elementFactor(att: string, target: Combatant): number {
  if (att === 'none') return 1;
  const els = target.elements.filter((e) => e !== 'none');
  if (els.length === 0) return 1;
  return els.reduce((a, e) => a + elementMult(att, e), 0) / els.length;
}

/** Core damage formula (exported for tests). */
export function computeDamage(atk: number, pct: number, def: number, pvp: boolean): number {
  const k = pvp ? 2.2 : 1.5;
  const a = Math.max(1, atk);
  return (a * pct) / 100 * (a / (a + k * Math.max(0, def)));
}

export function dealDamage(inst: MapInstance, src: AttackSource, target: Combatant, o: HitOpts): number {
  const now = inst.now();
  if (!target.alive) return 0;
  if (o.flat === undefined && now < target.invulnUntil) return 0;
  const pvp = isPvp(src, target);
  const attacker = inst.get(src.ownerId);

  // blind: 40% miss chance
  if (o.flat === undefined && attacker?.statuses.has('blind') && inst.rng.chance(0.4)) {
    inst.pushDamage({ targetId: target.id, sourceId: src.ownerId, amount: 0, crit: false, element: src.element, x: target.x, y: target.y - target.h });
    return 0;
  }

  let amount: number;
  let crit = false;
  if (o.flat !== undefined) {
    amount = o.flat;
  } else {
    amount = computeDamage(src.atk, o.pct, target.defense(), pvp);
    amount *= elementFactor(src.element, target);
    crit = o.guaranteedCrit || inst.rng.chance(src.critChance);
    if (crit) amount *= src.critMult;
    amount *= src.rankMult;
    if (attacker instanceof Player && !o.noCombo) amount *= 1 + comboBonus(attacker, now);
    amount *= inst.rng.range(0.9, 1.1);
    amount *= src.dmgMult;
    if (pvp) amount *= 0.6;
    if (target.statuses.has('chill') && src.element === 'lightning') amount *= 1.25;
  }
  if (target.kind === 'player') amount *= inst.host.damageTakenMult?.(target.id, src.ownerKind) ?? 1;
  amount = Math.max(1, Math.round(amount));
  if (pvp) {
    const floor = inst.host.pvpHpFloor(src.ownerId, target.id);
    if (floor > 0) amount = Math.max(0, Math.min(amount, target.hp - floor));
    inst.host.onPvpHit(src.ownerId, target.id);
  }

  target.hp = target.hp - amount;
  inst.pushDamage({
    targetId: target.id, sourceId: src.ownerId, amount, crit, element: src.element, x: target.x, y: target.y - target.h,
    ...(o.status ? { status: o.status } : {}),
  });
  inst.host.onHitDealt(src, target, amount);

  if (target instanceof Mob) {
    target.threat.set(src.ownerId, (target.threat.get(src.ownerId) ?? 0) + amount);
    if (src.ownerKind === 'player') target.contributors.set(src.ownerId, (target.contributors.get(src.ownerId) ?? 0) + amount);
    else if (attacker && attacker.kind === 'summon' && attacker.ownerId) target.contributors.set(attacker.ownerId, (target.contributors.get(attacker.ownerId) ?? 0) + amount);
    if (!target.combatSince) target.combatSince = now;
  }
  if (target instanceof Player) target.lastCombatAt = now;
  if (attacker instanceof Player) attacker.lastCombatAt = now;

  if (src.lifesteal > 0 && attacker && attacker.alive && o.flat === undefined) heal(inst, attacker, amount * src.lifesteal, src.ownerId, false);

  if (o.flat === undefined) {
    for (const s of o.onHit ?? []) {
      if (inst.rng.chance(s.chance)) applyStatus(inst, target, s.status, s.durationMs, s.power, src, amount);
    }
    if ((o.knockback ?? 0) > 0 || (o.poise ?? 0) > 0) knockback(inst, target, o, src);
  }

  if (target.hp <= 0) inst.kill(target, src.ownerId);
  return amount;
}

function comboBonus(p: Player, now: number): number {
  if (now - p.combo.lastAt > 2500) p.combo.count = 0;
  p.combo.count += 1;
  p.combo.lastAt = now;
  return Math.min(0.15, Math.floor(p.combo.count / 10) * 0.01);
}

function knockback(inst: MapInstance, target: Combatant, o: HitOpts, src: AttackSource): void {
  const now = inst.now();
  const attacker = inst.get(src.ownerId);
  const dir = o.dirX ?? (attacker ? Math.sign(target.x - attacker.x) || 1 : 1);
  const kb = o.knockback ?? 0;
  if (target instanceof Player) {
    if (kb <= 0 || target.casting) return; // casting grants super armor
    target.phys = { ...target.phys, vx: dir * Math.min(260, 90 + kb * 3), vy: -170, grounded: false, rope: -1, stunMs: 220, dashMs: 0 };
    target.invulnUntil = Math.max(target.invulnUntil, now + KNOCKBACK_IFRAMES_MS);
    target.animOverride = 'hit'; target.animUntil = now + 300;
  } else if (target instanceof Mob) {
    target.poise -= o.poise ?? (o.pct / 8 + kb / 2);
    if (target.poise <= 0) {
      target.poise = target.maxPoise;
      const dist = Math.max(24, Math.min(64, kb || 24)) * (target.isBoss ? 0.3 : 1);
      target.x = Math.max(target.home.minX, Math.min(target.home.maxX, target.x + dir * dist));
      target.hitstunUntil = now + (target.isBoss ? 150 : 320);
      target.windup = target.isBoss ? target.windup : null;
      target.anim = 'hit'; target.animUntil = now + 300;
    }
  }
}

export function heal(inst: MapInstance, target: Combatant, amount: number, sourceId: string, show = true): number {
  if (!target.alive) return 0;
  let a = amount;
  if (target.statuses.has('bleed')) a *= 0.5;
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + a);
  const done = Math.round(target.hp - before);
  if (done > 0) {
    if (show) inst.pushDamage({ targetId: target.id, sourceId, amount: done, crit: false, element: 'none', heal: true, x: target.x, y: target.y - target.h });
    inst.host.onHealDone(sourceId, done);
  }
  return done;
}

/** Apply a status with stacking rules and diminishing returns for crowd control. */
export function applyStatus(inst: MapInstance, target: Combatant, id: StatusId, durationMs: number, power: number | undefined, src: AttackSource, hitDamage = 0): void {
  if (!target.alive) return;
  const now = inst.now();
  let dur = durationMs;

  if (id === 'chill') {
    const cur = target.statuses.get('chill');
    const stacks = Math.min(3, (cur && cur.until > now ? cur.stacks : 0) + 1);
    if (stacks >= 3) {
      target.statuses.delete('chill');
      applyStatus(inst, target, 'freeze', 1500, undefined, src);
      return;
    }
    target.statuses.set('chill', { id, until: now + dur, power: 0, stacks, sourceId: src.ownerId, nextTick: 0 });
    return;
  }

  if (CC.has(id)) {
    let dr = target.dr.get(id);
    if (!dr || now > dr.windowEnds) dr = { count: 0, windowEnds: now + DR_WINDOW_MS, immuneUntil: 0 };
    if (now < dr.immuneUntil) return;
    dur *= DR_STEPS[Math.min(dr.count, DR_STEPS.length - 1)];
    dr.count += 1;
    dr.windowEnds = now + DR_WINDOW_MS;
    if (dr.count >= DR_STEPS.length) dr.immuneUntil = now + dur + DR_IMMUNE_MS;
    target.dr.set(id, dr);
    if (target.boss) dur *= 0.3;
    if (isPvp(src, target)) dur *= 0.5;
    if (target instanceof Player) target.casting = null;
    if (target instanceof Mob && (id === 'stun' || id === 'freeze' || id === 'knockup' || id === 'slip') && !target.isBoss) target.windup = null;
  }
  dur = Math.max(100, Math.round(dur));

  const prev = target.statuses.get(id);
  let stacks = 1;
  let p = 0;
  switch (id) {
    case 'burn': {
      stacks = Math.min(5, (prev && prev.until > now ? prev.stacks : 0) + 1);
      p = Math.max(1, Math.round(hitDamage * 0.1 * (power ? power / 100 : 1)));
      if (prev && prev.until > now) p = Math.max(p, prev.power);
      break;
    }
    case 'poison': {
      stacks = Math.min(3, (prev && prev.until > now ? prev.stacks : 0) + 1);
      const frac = target instanceof Player ? 0.01 : target.boss ? 0.004 : 0.02;
      p = Math.max(1, Math.round(target.maxHp * frac));
      break;
    }
    case 'bleed': {
      const frac = target instanceof Player ? 0.01 : target.boss ? 0.005 : 0.03;
      p = Math.max(1, Math.round(target.maxHp * frac));
      break;
    }
    case 'shock': {
      // chain 30% of the hit to the nearest other enemy
      const chain = inst.enemiesOf(src.team, src.ownerId)
        .filter((c) => c.id !== target.id && Math.abs(c.x - target.x) < 140 && Math.abs(c.y - target.y) < 100)
        .sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
      if (chain && hitDamage > 0) dealDamage(inst, src, chain, { pct: 0, flat: Math.max(1, Math.round(hitDamage * 0.3)), status: 'shock' });
      dur = Math.min(dur, 800);
      break;
    }
    case 'knockup': {
      if (target instanceof Player) target.phys = { ...target.phys, vy: -380, grounded: false, rope: -1 };
      dur = Math.min(dur, 900);
      break;
    }
    case 'slip': {
      if (target instanceof Player) target.phys = { ...target.phys, vx: (inst.rng.chance(0.5) ? -1 : 1) * 160, stunMs: Math.min(dur, 900) };
      else if (target instanceof Mob) target.x = Math.max(target.home.minX, Math.min(target.home.maxX, target.x + (inst.rng.chance(0.5) ? -30 : 30)));
      dur = Math.min(dur, 1200);
      break;
    }
    default:
      break;
  }
  const until = Math.max(now + dur, prev && prev.until > now && !CC.has(id) ? prev.until : 0);
  target.statuses.set(id, { id, until, power: p, stacks, sourceId: src.ownerId, nextTick: prev?.nextTick && prev.until > now ? prev.nextTick : now + 1000 });
}

/** Expire statuses and tick damage-over-time. Call once per sim tick. */
export function tickStatuses(inst: MapInstance, c: Combatant): void {
  if (c.statuses.size === 0) return;
  const now = inst.now();
  for (const [id, s] of c.statuses) {
    if (now >= s.until) { c.statuses.delete(id); continue; }
    if ((id === 'burn' || id === 'poison' || id === 'bleed') && now >= s.nextTick) {
      s.nextTick = now + 1000;
      const src = dotSource(inst, s.sourceId);
      dealDamage(inst, src, c, { pct: 0, flat: s.power * s.stacks, status: id });
      if (!c.alive) return;
    }
  }
}

function dotSource(inst: MapInstance, ownerId: string): AttackSource {
  const owner = inst.get(ownerId);
  return {
    ownerId, ownerKind: owner instanceof Player ? 'player' : 'mob', team: owner?.team ?? 'mobs', atk: 1, critChance: 0, critMult: 1,
    rankMult: 1, element: 'none', hitKind: 'magic', level: owner?.level ?? 1, dmgMult: 1, lifesteal: 0, skillId: 'dot',
  };
}

export function statusList(c: Combatant): StatusId[] {
  return [...c.statuses.keys()];
}
