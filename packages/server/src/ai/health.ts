// ============================================================================
// Is the AI there? The world is only open while it is (core/game.ts), so one slow
// or broken answer must not count as gone. Listens to the calls the game makes
// anyway on the fast model, which writes every new character:
//   an answer of any kind       it is there
//   the daily quota is out      gone, until the provider says it returns
//   three failures in a row     gone; asked again with a tiny call until it answers
// Kept with the world, so a restart does not open the gates for a moment.
// ============================================================================
import type { AiKv } from './limits';

export interface AiState { up: boolean; /** when it is expected back, if the provider told us */ until?: number }

const KEY = 'health:v1';
const FAILURES = 3;
/** Calls that fail together are one failure. */
const TOGETHER_MS = 10_000;
const ASK_AGAIN_MS = 20_000;
const ASK_AGAIN_MAX_MS = 5 * 60_000;
/** A rest longer than this is a quota, not a hiccup. */
export const QUOTA_REST_MS = 11 * 60_000;

export class AiHealth {
  private down = false;
  private until: number | undefined;
  private fails = 0;
  private lastFail = -Infinity;
  private next = 0;
  private asking = false;

  constructor(private readonly now: () => number, private kv: AiKv, private readonly ask: () => Promise<unknown>, private readonly log: (...a: unknown[]) => void) {}

  attach(kv: AiKv): void {
    this.kv = kv;
    try {
      const s = JSON.parse(kv.get(KEY) ?? 'null') as { until?: number; next: number } | null;
      if (s) { this.down = true; this.until = s.until; this.next = s.next; this.fails = FAILURES; }
    } catch { /* unreadable: assume it is there */ }
  }

  state(): AiState { return this.down ? { up: false, ...(this.until ? { until: this.until } : {}) } : { up: true }; }

  answered(): void {
    this.fails = 0;
    this.lastFail = -Infinity;
    if (!this.down) return;
    this.down = false; this.until = undefined;
    this.kv.set(KEY, 'null');
    this.log('the AI answers again');
  }

  /** `restMs`: how long every provider rests from now on. */
  failed(restMs = 0): void {
    const t = this.now();
    if (restMs > QUOTA_REST_MS) { this.until = t + restMs; this.next = this.until; this.fails = FAILURES; this.close('its daily quota is out'); return; }
    if (t - this.lastFail < TOGETHER_MS) return;
    this.lastFail = t;
    this.fails++;
    this.next = t + Math.max(restMs, Math.min(ASK_AGAIN_MAX_MS, ASK_AGAIN_MS * 2 ** Math.max(0, this.fails - FAILURES)));
    if (this.fails >= FAILURES) { this.until = undefined; this.close(`${this.fails} failures in a row`); }
  }

  /** Call often: asks the AI itself when it is in doubt and it is time. */
  pulse(): void {
    if ((!this.fails && !this.down) || this.asking || this.now() < this.next) return;
    this.asking = true;
    void this.ask().catch(() => {}).finally(() => { this.asking = false; });
  }

  private close(why: string): void {
    if (!this.down) this.log(`the AI is gone: ${why}`);
    this.down = true;
    this.kv.set(KEY, JSON.stringify({ ...(this.until ? { until: this.until } : {}), next: this.next }));
  }
}
