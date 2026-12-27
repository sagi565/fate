// ============================================================================
// How many new names the whole world may write in a day (env FATE_NAMES_PER_DAY,
// 0 = no limit). Every new name costs AI calls, and when the free daily quota is
// out the game closes for everybody, so births stop earlier than that.
// The day is the quota's own: it starts at midnight Pacific time.
// The count is kept with the world, so a restart or a sleep does not reset it.
// ============================================================================
import type { KeyValueStore } from './system';

const COL = 'world_day', KEY = 'names';
const HOUR = 3600_000;
const pacific = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
export const quotaDay = (t: number): string => pacific.format(t);

/** When the next Pacific day starts (days there last 23 to 25 hours). */
export function nextQuotaDay(t: number): number {
  const today = quotaDay(t);
  let lo = t, hi = t + 26 * HOUR;
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (quotaDay(mid) === today) lo = mid; else hi = mid; }
  return hi;
}

export interface NamesToday { limit: number; left: number; /** server ms: when new names may be written again */ until: number }

export class NameDay {
  /** Being written right now: they hold a place, but count only once they are born. */
  private writing = 0;
  constructor(private readonly store: KeyValueStore, readonly limit: number, private readonly now: () => number) {}

  private born(): number {
    const d = this.store.get<{ day: string; count: number }>(COL, KEY);
    return d && d.day === quotaDay(this.now()) ? d.count : 0;
  }

  today(): NamesToday { return { limit: this.limit, left: Math.max(0, this.limit - this.born()), until: nextQuotaDay(this.now()) }; }

  /** Hold a place for a name about to be written. 'busy': the last ones of today are being written. */
  take(): 'ok' | 'full' | 'busy' {
    if (this.limit > 0) {
      const born = this.born();
      if (born >= this.limit) return 'full';
      if (born + this.writing >= this.limit) return 'busy';
    }
    this.writing++;
    return 'ok';
  }

  /** The place is free again; `born` when a character came out of it. */
  done(born: boolean): void {
    this.writing--;
    if (born) this.store.set(COL, KEY, { day: quotaDay(this.now()), count: this.born() + 1 });
  }
}
