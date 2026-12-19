// ============================================================================
// Traffic control for live AI: a concurrency gate with deadline-aware queueing,
// a sliding per-minute budget with priority shares, an LRU cache with TTL, and
// a persistent cache on top of an injected key/value store.
// ============================================================================

export type AiPriority = 'high' | 'normal' | 'low';

/** Share of the per-minute budget each priority may consume. */
const BUDGET_SHARE: Record<AiPriority, number> = { high: 1, normal: 0.8, low: 0.5 };

export class AiGate {
  private active = 0;
  private readonly waiters: { resolve: (ok: boolean) => void; timer: ReturnType<typeof setTimeout> }[] = [];
  private readonly stamps: number[] = [];

  constructor(
    private readonly maxConcurrent: number,
    private readonly perMinute: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Budget left this minute for a priority (0 = refuse). */
  remaining(priority: AiPriority): number {
    const t = this.now();
    while (this.stamps.length && t - this.stamps[0] > 60_000) this.stamps.shift();
    return Math.floor(this.perMinute * BUDGET_SHARE[priority]) - this.stamps.length;
  }

  /**
   * Reserve a call slot. Resolves to a release function, or null when the
   * budget is spent or no slot frees up before `waitMs`.
   */
  async acquire(priority: AiPriority, waitMs: number): Promise<(() => void) | null> {
    if (this.remaining(priority) <= 0) return null;
    if (this.active >= this.maxConcurrent) {
      if (priority === 'low' || waitMs <= 0) return null;
      const ok = await new Promise<boolean>((resolve) => {
        const entry = { resolve, timer: setTimeout(() => { this.waiters.splice(this.waiters.indexOf(entry), 1); resolve(false); }, waitMs) };
        this.waiters.push(entry);
      });
      if (!ok) return null;
    } else {
      this.active++;
    }
    this.stamps.push(this.now());
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = this.waiters.shift();
      if (next) { clearTimeout(next.timer); next.resolve(true); } // slot handed over, active unchanged
      else this.active--;
    };
  }

  get inFlight(): number { return this.active; }
  get usedThisMinute(): number { this.remaining('high'); return this.stamps.length; }
}

export class LruCache<V> {
  private readonly map = new Map<string, { v: V; exp: number }>();
  constructor(private readonly max: number, private readonly now: () => number = Date.now) {}

  get(key: string): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (e.exp < this.now()) { this.map.delete(key); return undefined; }
    this.map.delete(key);
    this.map.set(key, e);
    return e.v;
  }

  set(key: string, v: V, ttlMs: number): void {
    this.map.delete(key);
    this.map.set(key, { v, exp: this.now() + ttlMs });
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value as string);
  }

  get size(): number { return this.map.size; }
}

/** Minimal persistent KV the director needs. Adapt the server's store with `kvFromStore`. */
export interface AiKv {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
}

export function memoryKv(): AiKv {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k), set: (k, v) => void m.set(k, v) };
}

/** Run `fn` with an AbortSignal that fires after `ms`. Rejects with 'timeout'. */
export async function withDeadline<T>(ms: number, fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ac = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { ac.abort(); reject(new Error('timeout')); }, ms);
  });
  try {
    return await Promise.race([fn(ac.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Per-provider request budget: requests per minute and per rolling day, so a
 * free tier is never pushed into 429s by our own traffic. 0 = unlimited.
 */
export class RateBudget {
  private readonly minute: number[] = [];
  private readonly day: number[] = [];

  constructor(
    readonly perMinute: number,
    readonly perDay: number,
    private readonly now: () => number = Date.now,
  ) {}

  private prune(t: number): void {
    while (this.minute.length && t - this.minute[0]! >= 60_000) this.minute.shift();
    while (this.day.length && t - this.day[0]! >= 86_400_000) this.day.shift();
  }

  /** Can a request go out right now? */
  available(): boolean {
    this.prune(this.now());
    return (this.perMinute <= 0 || this.minute.length < this.perMinute) && (this.perDay <= 0 || this.day.length < this.perDay);
  }

  /** Record a request if the budget allows it. */
  take(): boolean {
    if (!this.available()) return false;
    const t = this.now();
    if (this.perMinute > 0) this.minute.push(t);
    if (this.perDay > 0) this.day.push(t);
    return true;
  }

  get usedToday(): number { this.prune(this.now()); return this.day.length; }
}
