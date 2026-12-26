// The spine of the legend system: every feature is a LegendPart and reaches the
// others through the hub (as systems/social does). index.ts dispatches to parts;
// a part lists the messages it `handles` and implements only the hooks it needs.
import type { GameSystem, SystemContext } from '../../core/system';
import type { Bonds } from './bonds';
import type { Court } from './court';
import type { Herald } from './herald';
import type { Relations } from './relations';
import type { Rivals } from './rivals';

export type LegendPart = Partial<Omit<GameSystem, 'name' | 'distributeXp' | 'onNpcInteract'>>;

export interface LegendHub {
  ctx: SystemContext;
  relations: Relations;
  herald: Herald;
  bonds: Bonds;
  rivals: Rivals;
  court: Court;
}
