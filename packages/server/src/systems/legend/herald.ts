// The whole world hears when somebody claims an S name. Births only: a rank
// earned later is announced by progression, and logging in announces nothing.
import type { C2S, CharacterState, Rank } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { LegendHub, LegendPart } from './part';

const META = 'legendMeta';
const KEY = 'sBirths';

export class Herald implements LegendPart {
  readonly handles: C2S['t'][] = [];
  constructor(private hub: LegendHub) {}

  onCharacterCreated(p: OnlinePlayer, birthRank: Rank): void {
    if (birthRank !== 'S') return;
    const { ctx } = this.hub;
    const ordinal = this.nextOrdinal();
    const g = p.char.genome;
    // broadcastAll reaches characters in the world, so title and home screens stay quiet.
    // The newborn gets it too: their client keeps it until the reveal ceremony is over.
    ctx.broadcastAll({
      t: 'herald', name: g.display, rank: birthRank, rankPower: g.rankPower, concept: g.concept,
      look: { palette: g.palette, appearance: g.appearance, elements: g.elements, flags: g.flags },
      ordinal, at: ctx.now(),
    });
    ctx.broadcastAll({
      t: 'chat', channel: 'world', from: 'Fate', system: true, time: ctx.now(),
      text: `A Sovereign is born: ${g.display}. S name number ${ordinal} in this world.`,
    });
  }

  /** The count only grows. A world older than this feature is counted once from its saved characters. */
  private nextOrdinal(): number {
    const { storage } = this.hub.ctx;
    const known = storage.get<{ count: number }>(META, KEY)?.count;
    const next = typeof known === 'number' && Number.isFinite(known) && known >= 0
      ? Math.floor(known) + 1
      // the newborn is already saved by now, so this includes them
      : Math.max(1, storage.all<Partial<CharacterState> | null>('characters').filter((c) => c?.genome?.birthRank === 'S').length);
    storage.set(META, KEY, { count: next });
    return next;
  }
}
