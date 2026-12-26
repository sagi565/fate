// ============================================================================
// Legend system: what names mean to each other and to the world.
//   relations.ts  how two names relate (AI first, meaning tags without it)
//   herald.ts     the server-wide announcement of a new S name
//   bonds.ts      joint attacks of related A/S names
//   rivals.ts     the weekly fated duel of opposed names
//   court.ts      an S and the lower ranks who serve under their protection
// ============================================================================
import type { C2S } from '@fate/shared';
import type { GameSystem, SystemContext } from '../../core/system';
import { Bonds } from './bonds';
import { Court } from './court';
import { Herald } from './herald';
import type { LegendHub, LegendPart } from './part';
import { Relations } from './relations';
import { Rivals } from './rivals';

export interface LegendSystem extends GameSystem { readonly hub: LegendHub }

const live = new WeakMap<SystemContext, LegendSystem>();
/** Lets sibling systems reach the legend system of a context. */
export function legendFor(ctx: SystemContext): LegendSystem | undefined { return live.get(ctx); }

export function createLegendSystem(ctx: SystemContext): LegendSystem {
  const hub = { ctx } as LegendHub;
  hub.relations = new Relations(ctx);
  hub.herald = new Herald(hub);
  hub.bonds = new Bonds(hub);
  hub.rivals = new Rivals(hub);
  hub.court = new Court(hub);
  const parts: [string, LegendPart][] = [['herald', hub.herald], ['bonds', hub.bonds], ['rivals', hub.rivals], ['court', hub.court]];

  const routes = new Map<C2S['t'], LegendPart>();
  for (const [, p] of parts) for (const t of p.handles ?? []) routes.set(t, p);
  /** One part failing must not take the others down. */
  const each = (hook: string, fn: (p: LegendPart) => void): void => {
    for (const [name, p] of parts) { try { fn(p); } catch (err) { ctx.log('legend', `${name}.${hook} threw`, err); } }
  };

  const system: LegendSystem = {
    name: 'legend',
    hub,
    handles: [...routes.keys()],
    onMessage: (p, msg) => routes.get(msg.t)?.onMessage?.(p, msg),
    onTick(dt) { each('onTick', (x) => x.onTick?.(dt)); },
    onPlayerJoin(p) { each('onPlayerJoin', (x) => x.onPlayerJoin?.(p)); },
    onCharacterCreated(p, rank) { each('onCharacterCreated', (x) => x.onCharacterCreated?.(p, rank)); },
    onPlayerLeave(p) { each('onPlayerLeave', (x) => x.onPlayerLeave?.(p)); },
    onMapChange(p, from, to) { each('onMapChange', (x) => x.onMapChange?.(p, from, to)); },
    onKill(id, victim) { each('onKill', (x) => x.onKill?.(id, victim)); },
    onDeath(id, killer) { each('onDeath', (x) => x.onDeath?.(id, killer)); },
    onLevelUp(id, level) { each('onLevelUp', (x) => x.onLevelUp?.(id, level)); },
    onPlayerHit(a, b) { each('onPlayerHit', (x) => x.onPlayerHit?.(a, b)); },
    vetoHarm: (a, b) => parts.some(([, p]) => p.vetoHarm?.(a, b) ?? false),
    damageTakenMult: (id, from) => parts.reduce((m, [, p]) => m * (p.damageTakenMult?.(id, from) ?? 1), 1),
    vetoCast: (id) => { for (const [, p] of parts) { const why = p.vetoCast?.(id); if (why) return why; } return undefined; },
    courtTitleOf: (id) => { for (const [, p] of parts) { const t = p.courtTitleOf?.(id); if (t) return t; } return undefined; },
  };
  live.set(ctx, system);
  return system;
}
