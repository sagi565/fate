/** "At most `max` per `windowMs`" for each key (an IP address). Old windows are swept as it goes. */
export class KeyedLimit {
  private readonly hits = new Map<string, { n: number; until: number }>();
  constructor(private readonly max: number, private readonly windowMs: number) {}

  /** Count one use. False = over the limit. */
  take(key: string, now: number): boolean {
    const h = this.hits.get(key);
    if (h && now < h.until) return ++h.n <= this.max;
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (now >= v.until) this.hits.delete(k);
    this.hits.set(key, { n: 1, until: now + this.windowMs });
    return this.max > 0;
  }
}
