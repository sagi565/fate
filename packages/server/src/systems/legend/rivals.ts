import type { C2S } from '@fate/shared';
import type { LegendHub, LegendPart } from './part';

export class Rivals implements LegendPart {
  readonly handles: C2S['t'][] = [];
  constructor(private hub: LegendHub) { void this.hub; }
}
