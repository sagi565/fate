// ============================================================================
// Relations: the one place that knows what two names are to each other.
//
//   peek(a, b)     best answer known right now, immediately
//   judge(a, b)    asks the AI the first time two names meet, then never again
//   rivalsAmong()  one AI call that picks the truest opposites among many names
//
// The AI quota is small and shared with everything else, so: only pairs that
// really met are asked about (callers decide), pairs wait a moment and travel
// together, every AI answer is kept forever, and there is a daily ceiling.
// Without an answer the meaning tags decide (offline.ts); such an answer is
// never stored, so the AI gets its say as soon as it is available.
// ============================================================================
import type { JudgedRelation, NameHint, NameRelation, Rank, RivalPick } from '@fate/shared';
import type { SystemContext } from '../../core/system';
import { relateOffline, type NameMeaning } from './offline';

const COLLECTION = 'nameRelations';
const META = 'legendMeta';
const BATCH_WAIT_MS = 1500;
const BATCH_MAX = 5;
const RETRY_MS = 30 * 60_000;
const DAY = 86_400_000;
const callsPerDay = (): number => { const n = Number(process.env.FATE_RELATION_AI_PER_DAY); return Number.isFinite(n) && n >= 0 && process.env.FATE_RELATION_AI_PER_DAY ? Math.floor(n) : 40; };

interface Waiting { key: string; a: NameMeaning; b: NameMeaning; done: (r: NameRelation | null) => void }

export const relationKey = (a: NameMeaning, b: NameMeaning): string => [a.canonical, b.canonical].sort().join('|');
const hint = (m: NameMeaning & { rank?: Rank }): NameHint => ({ name: m.display, concept: m.concept, tags: m.tags.slice(0, 8), elements: m.elements, ...(m.rank ? { rank: m.rank } : {}) });

export class Relations {
  private queue: Waiting[] = [];
  private timer: NodeJS.Timeout | null = null;
  private inflight = new Map<string, Promise<NameRelation | null>>();
  private retryAt = new Map<string, number>();
  private known = new Map<string, JudgedRelation>();

  constructor(private ctx: SystemContext, private opts: { batchWaitMs?: number } = {}) {}

  /** Best answer known right now: the AI's if it ever judged this pair, else read from the tags. */
  peek(a: NameMeaning, b: NameMeaning): JudgedRelation {
    const [x, y] = order(a, b);
    const key = relationKey(x, y);
    const hit = this.known.get(key);
    if (hit) return hit;
    const stored = this.ctx.storage.get<NameRelation>(COLLECTION, key);
    const rel: JudgedRelation = stored ? { ...stored, source: 'ai' } : { ...relateOffline(x, y), source: 'offline' };
    if (this.known.size > 5000) this.known.clear();
    this.known.set(key, rel);
    return rel;
  }

  /** The AI's answer (asked once per pair, ever); the offline answer when it cannot be had. */
  async judge(a: NameMeaning, b: NameMeaning): Promise<JudgedRelation> {
    const now = this.peek(a, b);
    if (now.source === 'ai' || a.canonical === b.canonical || !this.ctx.ai?.online || !this.ctx.ai.relateNames || this.leftOut(a) || this.leftOut(b)) return now;
    const [x, y] = order(a, b);
    const key = relationKey(x, y);
    let job = this.inflight.get(key);
    if (!job) {
      if ((this.retryAt.get(key) ?? 0) > this.ctx.now()) return now;
      job = new Promise<NameRelation | null>((done) => { this.queue.push({ key, a: x, b: y, done }); });
      this.inflight.set(key, job);
      this.timer ??= setTimeout(() => { this.timer = null; void this.flush(); }, this.opts.batchWaitMs ?? BATCH_WAIT_MS);
      this.timer.unref?.();
    }
    await job;
    return this.peek(a, b);
  }

  private async flush(): Promise<void> {
    while (this.queue.length) {
      const batch = this.queue.splice(0, BATCH_MAX);
      let out: (NameRelation | null)[] | null = null;
      if (this.spend()) {
        try { out = await this.ctx.ai.relateNames!(batch.map((w) => [hint(w.a), hint(w.b)])); }
        catch (err) { this.ctx.log('legend', 'relateNames failed', err); }
      }
      batch.forEach((w, i) => {
        const rel = out?.[i] ?? null;
        if (rel) { this.ctx.storage.set(COLLECTION, w.key, rel); this.known.set(w.key, { ...rel, source: 'ai' }); }
        else this.retryAt.set(w.key, this.ctx.now() + RETRY_MS);
        this.inflight.delete(w.key);
        w.done(rel);
      });
    }
  }

  /** Opposed pairs among these names, best first. One AI call at most; tags decide without it (or with askAi = false). */
  async rivalsAmong(names: readonly (NameMeaning & { rank: Rank })[], recent: string[] = [], askAi = true): Promise<(RivalPick & { source: 'ai' | 'offline' })[]> {
    const uniq = [...new Map(names.map((n) => [n.canonical, n])).values()];
    if (uniq.length < 2) return [];
    if (askAi && this.ctx.ai?.online && this.ctx.ai.pickRivals && this.spend()) {
      try {
        const picks = await this.ctx.ai.pickRivals(uniq.slice(0, 60).map(hint), recent);
        if (picks?.length) {
          const judged = picks.map((p) => ({ ...p, source: 'ai' as const }));
          // Whoever the AI is not used for still gets rivals, by the tags.
          const rest = this.byTags(uniq, (a, b) => this.leftOut(a) || this.leftOut(b));
          return [...judged, ...rest].sort((x, y) => y.rivalry - x.rivalry);
        }
      } catch (err) { this.ctx.log('legend', 'pickRivals failed', err); }
    }
    return this.byTags(uniq);
  }

  private leftOut(n: NameMeaning): boolean { return this.ctx.ai?.leavesOut?.(hint(n).name) ?? false; }

  private byTags(names: readonly NameMeaning[], wanted: (a: NameMeaning, b: NameMeaning) => boolean = () => true): (RivalPick & { source: 'ai' | 'offline' })[] {
    const pool = names.slice(0, 200);
    const out: (RivalPick & { source: 'ai' | 'offline' })[] = [];
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        if (!wanted(pool[i]!, pool[j]!)) continue;
        const r = this.peek(pool[i]!, pool[j]!);
        if (r.rivalry > 0) out.push({ a: r.a, b: r.b, rivalry: r.rivalry, title: r.rivalTitle, story: r.story, source: r.source });
      }
    }
    return out.sort((x, y) => y.rivalry - x.rivalry).slice(0, 40);
  }

  /** Take one call from today's allowance (survives restarts). */
  private spend(): boolean {
    const day = Math.floor(this.ctx.now() / DAY);
    const b = this.ctx.storage.get<{ day: number; used: number }>(META, 'aiCalls');
    const used = b?.day === day ? b.used : 0;
    if (used >= callsPerDay()) return false;
    this.ctx.storage.set(META, 'aiCalls', { day, used: used + 1 });
    return true;
  }
}

function order(a: NameMeaning, b: NameMeaning): [NameMeaning, NameMeaning] { return a.canonical <= b.canonical ? [a, b] : [b, a]; }
