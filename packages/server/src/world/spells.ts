// ============================================================================
// Spells the AI invented, played for real: SpellRun (shared) moves the pieces and
// says who they touch; this file deals the blows. A foe never takes more blows
// from one cast than the skill was balanced for, whatever the spell does.
// ============================================================================
import { SpellRun, spellById, type SpellComp, type SpellFoe } from '@fate/shared';
import type { MapInstance } from './mapInstance';
import type { AttackSource, CastContext, Combatant } from './types';
import { dealDamage } from './combat';

/** Older casts of the same caster fade when there are more than this. */
const MAX_RUNS_PER_CASTER = 5;
const MAX_RUNS_PER_MAP = 120;
const AIM_X = 420, AIM_Y = 190;

export interface LiveSpell { run: SpellRun; startedAt: number; ownerId: string; step(): void }

/** Whoever stands in front, the nearest first; what the player points at counts a little. */
function pickTarget(inst: MapInstance, caster: Combatant, src: AttackSource, cc: CastContext): Combatant | undefined {
  let best: Combatant | undefined, score = Infinity;
  for (const e of inst.enemiesOf(src.team, src.ownerId)) {
    const dx = (e.x - caster.x) * cc.facing, dy = Math.abs(e.y - caster.y);
    if (!e.alive || dx < -24 || dx > AIM_X || dy > AIM_Y) continue;
    const aim = Number.isFinite(cc.aimX) && Number.isFinite(cc.aimY) ? Math.min(400, Math.hypot(e.x - cc.aimX, e.y - e.h / 2 - cc.aimY)) : 0;
    const s = dx + dy * 1.5 + aim * 0.6;
    if (s < score) { score = s; best = e; }
  }
  return best;
}

export function castSpell(inst: MapInstance, caster: Combatant, src: AttackSource, c: SpellComp, cc: CastContext, carry: (dx: number, ms: number) => void): void {
  const spell = spellById(c.spell);
  if (!spell) return;
  const mine = inst.spells.filter((s) => s.ownerId === caster.id);
  if (mine.length >= MAX_RUNS_PER_CASTER) inst.spells.splice(inst.spells.indexOf(mine[0]!), 1);
  if (inst.spells.length >= MAX_RUNS_PER_MAP) inst.spells.shift();
  const target = pickTarget(inst, caster, src, cc), seed = Math.floor(inst.rng.range(1, 2 ** 31)), started = inst.now();
  const aim = target ? { x: target.x, y: target.y - target.h / 2 } : { x: caster.x + cc.facing * 170, y: caster.y - 22 };
  cc.spell = { seed, aimX: Math.round(aim.x), aimY: Math.round(aim.y), ...(target ? { targetId: target.id } : {}) };
  const taken = new Map<string, number>(), blows = Math.max(1, c.blows);
  const run = new SpellRun(spell, seed, caster.x, caster.y, cc.facing, aim, {
    caster: () => caster,
    target: () => (target?.alive ? { x: target.x, y: target.y - target.h / 2 } : undefined),
    foes: () => inst.enemiesOf(src.team, src.ownerId).filter((e) => e.alive) as readonly SpellFoe[],
    onBlow: (foe) => {
      const n = taken.get(foe.id) ?? 0, e = inst.get(foe.id);
      if (n >= blows || !e || !e.alive) return;
      taken.set(foe.id, n + 1);
      const pull = c.knockback < 0;
      dealDamage(inst, src, e, { pct: c.damagePct, onHit: n < 3 ? c.onHit : undefined, knockback: n === 0 || n === blows - 1 ? Math.abs(c.knockback) : 0, dirX: pull ? Math.sign(caster.x - e.x) || 1 : cc.facing });
    },
  }, c.size, true);
  const go = run.go();
  if (Math.abs(go) >= 8) {
    carry(go * cc.facing, Math.round(spell.body.goTime * 1000));
    // a dash slips past whatever is in the way, for as long as it lasts
    caster.invulnUntil = Math.max(caster.invulnUntil, started + Math.min(260, spell.body.goTime * 1000));
  }
  const live: LiveSpell = { run, startedAt: started, ownerId: caster.id, step: () => run.step((inst.now() - started) / 1000) };
  live.step();
  if (!run.done) inst.spells.push(live);
}

export function updateSpells(inst: MapInstance): void {
  for (const s of [...inst.spells]) {
    const caster = inst.get(s.ownerId);
    if (caster?.alive) s.step();
    if (s.run.done || !caster?.alive) { const k = inst.spells.indexOf(s); if (k >= 0) inst.spells.splice(k, 1); }
  }
}
