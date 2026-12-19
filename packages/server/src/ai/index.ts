// ============================================================================
// The Fate Director — live AI decisions during play (ARCHITECTURE override #7).
//
//   createAiDirector(): AiDirector
//
// Claude via the Anthropic API when ANTHROPIC_API_KEY is set; otherwise
// `online` is false and every method resolves to null immediately so callers
// use their procedural generators. All output is strict JSON, validated and
// clamped by hand-written sanitizers, moderated (pornography only), cached
// (LRU + persistent KV for things the world must stay consistent about),
// rate limited, concurrency limited and bounded by hard per-method timeouts.
//
// Env: ANTHROPIC_API_KEY (enables AI), FATE_AI_MODEL (capable model, default
// claude-opus-5-5), FATE_AI_FAST_MODEL (fast model, default claude-haiku-5-5),
// FATE_AI_BUDGET_PER_MIN (default 40), FATE_AI_CONCURRENCY (default 4),
// FATE_AI=off to force offline.
// ============================================================================
import type {
  AiDirector, ConceptEntry, DeedVector, EventContext, EventDecision, ForgeInput, QuestContext, QuestDraft, Rank, SkillIdea,
} from '@fate/shared';
import { RANK_CLASS_NAME, RANK_ULTIMATES, hash64 } from '@fate/shared';
import type { KeyValueStore } from '../core/system';
import { AiGate, LruCache, memoryKv, withDeadline, type AiKv, type AiPriority } from './limits';
import {
  CONCEPT_SCHEMA, DIRECT_EVENT_BRIEF, EVENT_DECISION_SCHEMA, IDEATE_SKILLS_BRIEF, JUDGE_NAME_BRIEF, NPC_LINE_BRIEF,
  NPC_LINE_SCHEMA, QUEST_DRAFT_SCHEMA, SKILL_IDEAS_SCHEMA, WRITE_QUEST_BRIEF,
} from './prompts';
import {
  sanitizeConcept, sanitizeEventDecision, sanitizeNpcLine, sanitizeQuestDraft, sanitizeSkillIdeas,
} from './sanitize';
import { createAnthropicTransport, RetryableAiError, type LlmTransport, type ModelTier } from './transport';

export type { AiKv } from './limits';
export { memoryKv } from './limits';
export type { LlmTransport, JsonRequest, ModelTier } from './transport';
export { isPornographic } from './moderation';

export type AiMethod = 'judgeName' | 'ideateSkills' | 'directEvent' | 'writeQuest' | 'npcLine';

interface MethodSpec {
  tier: ModelTier;
  timeoutMs: number;
  retries: 0 | 1;
  priority: AiPriority;
  maxTokens: number;
  /** LRU lifetime; persistent methods also write through to the KV */
  ttlMs: number;
  persist: boolean;
}

const SPECS: Record<AiMethod, MethodSpec> = {
  judgeName: { tier: 'fast', timeoutMs: 4000, retries: 0, priority: 'high', maxTokens: 600, ttlMs: 24 * 3600_000, persist: true },
  ideateSkills: { tier: 'smart', timeoutMs: 6000, retries: 0, priority: 'high', maxTokens: 2500, ttlMs: 24 * 3600_000, persist: true },
  directEvent: { tier: 'fast', timeoutMs: 5000, retries: 1, priority: 'normal', maxTokens: 900, ttlMs: 90_000, persist: false },
  writeQuest: { tier: 'smart', timeoutMs: 6000, retries: 1, priority: 'normal', maxTokens: 1200, ttlMs: 6 * 3600_000, persist: true },
  npcLine: { tier: 'fast', timeoutMs: 2500, retries: 0, priority: 'low', maxTokens: 200, ttlMs: 10 * 60_000, persist: false },
};

const BRIEF: Record<AiMethod, string> = {
  judgeName: JUDGE_NAME_BRIEF, ideateSkills: IDEATE_SKILLS_BRIEF, directEvent: DIRECT_EVENT_BRIEF,
  writeQuest: WRITE_QUEST_BRIEF, npcLine: NPC_LINE_BRIEF,
};
const SCHEMA: Record<AiMethod, Record<string, unknown>> = {
  judgeName: CONCEPT_SCHEMA, ideateSkills: SKILL_IDEAS_SCHEMA, directEvent: EVENT_DECISION_SCHEMA,
  writeQuest: QUEST_DRAFT_SCHEMA, npcLine: NPC_LINE_SCHEMA,
};

export interface AiStats {
  online: boolean;
  models: Record<ModelTier, string>;
  calls: number; cacheHits: number; failures: number; timeouts: number; refused: number; budgetDenied: number;
  inFlight: number; usedThisMinute: number;
}

export interface FateAiDirector extends AiDirector {
  /** Plug in the server's persistent store once it exists (see kvFromStore). */
  attachStorage(kv: AiKv): void;
  stats(): AiStats;
}

export interface AiDirectorOptions {
  /** undefined: read ANTHROPIC_API_KEY. null: force offline. */
  apiKey?: string | null;
  /** Inject a transport (tests, other hosts). Overrides apiKey. */
  transport?: LlmTransport;
  kv?: AiKv;
  now?: () => number;
  perMinute?: number;
  maxConcurrent?: number;
  timeouts?: Partial<Record<AiMethod, number>>;
  log?: (...args: unknown[]) => void;
}

/** Adapt the server's KeyValueStore to the director's tiny KV. */
export function kvFromStore(store: KeyValueStore, collection = 'fate_ai_cache'): AiKv {
  return {
    get: (k) => store.get<{ v: string }>(collection, k)?.v,
    set: (k, v) => store.set(collection, k, { v }),
  };
}

function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function createAiDirector(opts: AiDirectorOptions = {}): FateAiDirector {
  const now = opts.now ?? Date.now;
  const log = opts.log ?? ((...a: unknown[]) => console.warn('[ai]', ...a));
  const forcedOff = process.env.FATE_AI === 'off';
  const apiKey = opts.apiKey === undefined ? process.env.ANTHROPIC_API_KEY : opts.apiKey;
  const transport: LlmTransport | null =
    opts.transport ??
    (!forcedOff && apiKey
      ? createAnthropicTransport({ apiKey, smartModel: process.env.FATE_AI_MODEL, fastModel: process.env.FATE_AI_FAST_MODEL })
      : null);
  const online = !!transport?.online;

  const gate = new AiGate(
    opts.maxConcurrent ?? envInt('FATE_AI_CONCURRENCY', 4),
    opts.perMinute ?? envInt('FATE_AI_BUDGET_PER_MIN', 40),
    now,
  );
  const lru = new LruCache<unknown>(2000, now);
  const coolDown = new Map<string, number>();
  const inflight = new Map<string, Promise<unknown>>();
  let kv: AiKv = opts.kv ?? memoryKv();
  const stats = { calls: 0, cacheHits: 0, failures: 0, timeouts: 0, refused: 0, budgetDenied: 0 };

  async function run<T>(method: AiMethod, key: string, user: unknown, sanitize: (raw: unknown) => T | null): Promise<T | null> {
    if (!transport || !online) return null;
    const spec = SPECS[method];
    const cacheKey = `${method}:${key}`;

    const cached = lru.get(cacheKey);
    if (cached !== undefined) { stats.cacheHits++; return cached as T; }
    if (spec.persist) {
      const stored = kv.get(cacheKey);
      if (stored) {
        try {
          const v = sanitize(JSON.parse(stored));
          if (v !== null) { lru.set(cacheKey, v, spec.ttlMs); stats.cacheHits++; return v; }
        } catch { /* corrupt entry: regenerate */ }
      }
    }
    if ((coolDown.get(cacheKey) ?? 0) > now()) return null;
    const pending = inflight.get(cacheKey);
    if (pending) return (await pending) as T | null;

    const job = (async (): Promise<T | null> => {
      const timeoutMs = opts.timeouts?.[method] ?? spec.timeoutMs;
      const deadline = now() + timeoutMs;
      const release = await gate.acquire(spec.priority, Math.floor(timeoutMs * 0.4));
      if (!release) { stats.budgetDenied++; return null; }
      try {
        const req = { tier: spec.tier, brief: BRIEF[method], user: JSON.stringify(user), schema: SCHEMA[method], maxTokens: spec.maxTokens };
        for (let attempt = 0; ; attempt++) {
          const left = deadline - now();
          if (left < 250) throw new Error('timeout');
          stats.calls++;
          try {
            const raw = await withDeadline(left, (signal) => transport.callJson(req, signal, left));
            if (raw === null) { stats.refused++; coolDown.set(cacheKey, now() + 10 * 60_000); return null; }
            const value = sanitize(raw);
            if (value === null) { stats.failures++; coolDown.set(cacheKey, now() + 30_000); return null; }
            lru.set(cacheKey, value, spec.ttlMs);
            if (spec.persist) kv.set(cacheKey, JSON.stringify(value));
            return value;
          } catch (err) {
            const retry = err instanceof RetryableAiError && attempt < spec.retries && deadline - now() > 1500;
            if (!retry) throw err;
          }
        }
      } catch (err) {
        const timedOut = err instanceof Error && err.message === 'timeout';
        if (timedOut) stats.timeouts++; else stats.failures++;
        coolDown.set(cacheKey, now() + (timedOut ? 20_000 : 60_000));
        if (!timedOut) log(method, 'failed:', err instanceof Error ? err.message : err);
        return null;
      } finally {
        release();
      }
    })();
    inflight.set(cacheKey, job);
    try { return await job; } finally { inflight.delete(cacheKey); }
  }

  return {
    online,

    attachStorage(store) { kv = store; },

    stats: () => ({
      online, models: transport?.models ?? { smart: 'offline', fast: 'offline' }, ...stats,
      inFlight: gate.inFlight, usedThisMinute: gate.usedThisMinute,
    }),

    judgeName(display: string): Promise<Partial<ConceptEntry> | null> {
      const word = display.trim();
      if (!word) return Promise.resolve(null);
      return run('judgeName', word.toLowerCase(), { name: word }, (raw) => sanitizeConcept(raw, word));
    },

    ideateSkills(input: ForgeInput): Promise<SkillIdea[] | null> {
      const g = input.genome;
      const prevUlts = input.previousSkills.filter((s) => s.kind === 'ultimate').length;
      const maxUltimates = input.jobIndex >= 2 ? Math.max(0, RANK_ULTIMATES[input.rank] - prevUlts) : 0;
      const payload = {
        name: g.display, concept: g.concept, tags: g.tags, elements: g.elements, archetype: g.archetype,
        temperament: g.temperament, flags: g.flags,
        rank: `${input.rank} (${RANK_CLASS_NAME[input.rank]})`, rankPower: Math.round(input.rankPower),
        job: { advancement: input.jobIndex, level: input.level, previousTitle: input.previousJob?.title },
        deeds: topDeeds(input.deeds),
        previousSkills: input.previousSkills.slice(-10).map((s) => ({ name: s.name, kind: s.kind, does: s.description })),
        ultimateAllowed: maxUltimates > 0,
        count: input.jobIndex === 0 ? 3 : input.jobIndex >= 4 ? 5 : 4,
      };
      return run('ideateSkills', `${g.canonical}:${input.jobIndex}:${input.rank}`, payload, (raw) => sanitizeSkillIdeas(raw, { maxUltimates }));
    },

    directEvent(ctx: EventContext): Promise<EventDecision | null> {
      const maxTier = maxTierFor(ctx);
      const payload = {
        map: { id: ctx.mapId, name: ctx.mapName, biome: ctx.biome },
        serverHour: ctx.serverHour,
        maxTier,
        players: ctx.players.slice(0, 24).map((p) => ({
          id: p.id, name: p.name, rank: p.rank, rankPower: Math.round(p.rankPower), tags: p.tags.slice(0, 6),
          elements: p.elements, archetype: p.archetype, party: p.partyId,
        })),
        recentEvents: ctx.recentEvents.slice(-8),
      };
      const sig = hash64(JSON.stringify([ctx.mapId, ctx.players.map((p) => p.id).sort(), ctx.recentEvents.filter((e) => e.startsWith('resonance:'))]));
      return run('directEvent', sig, payload, (raw) => sanitizeEventDecision(raw, ctx, { maxTier }));
    },

    writeQuest(ctx: QuestContext): Promise<QuestDraft | null> {
      const band = ctx.kind === 'destiny' ? 'once' : String(Math.floor(ctx.level / 10));
      const payload = {
        kind: ctx.kind, playerName: ctx.playerName, concept: ctx.concept, tags: ctx.tags,
        rank: `${ctx.rank} (${RANK_CLASS_NAME[ctx.rank]})`, level: ctx.level, job: ctx.jobTitle,
        mapNames: ctx.mapNames.slice(0, 10), mobNames: ctx.mobNames.slice(0, 14),
      };
      return run('writeQuest', `${ctx.playerName.toLowerCase()}:${ctx.kind}:${band}:${ctx.jobTitle}`, payload, (raw) => {
        const d = sanitizeQuestDraft(raw, [ctx.playerName]);
        return d ? bindQuestTargets(d, ctx) : null;
      });
    },

    npcLine(ctx: { npcName: string; npcRole: string; playerName: string; rank: Rank; concept: string; recent: string[] }): Promise<string | null> {
      const payload = { npc: { name: ctx.npcName, role: ctx.npcRole }, player: { name: ctx.playerName, rank: `${ctx.rank} (${RANK_CLASS_NAME[ctx.rank]})`, concept: ctx.concept }, recentDeeds: ctx.recent.slice(-4) };
      const key = [ctx.npcName, ctx.playerName, ctx.rank, ctx.recent.slice(-1)[0] ?? ''].join('|').toLowerCase();
      return run('npcLine', key, payload, (raw) => sanitizeNpcLine(raw, [ctx.playerName, ctx.npcName]));
    },
  };
}

/** The highest event tier the names on a map can justify. */
export function maxTierFor(ctx: EventContext): EventDecision['tier'] {
  const s = ctx.players.filter((p) => p.rank === 'S').length;
  const a = ctx.players.filter((p) => p.rank === 'A').length;
  let tier: EventDecision['tier'] = s >= 3 ? 'mythic' : s >= 2 ? 'global' : s >= 1 || a >= 2 ? 'regional' : 'local';
  const hint = ctx.recentEvents.find((e) => e.startsWith('maxTier:'))?.slice(8) as EventDecision['tier'] | undefined;
  const order: EventDecision['tier'][] = ['local', 'regional', 'global', 'mythic'];
  if (hint && order.includes(hint) && order.indexOf(hint) < order.indexOf(tier)) tier = hint;
  return tier;
}

function topDeeds(d: DeedVector): string[] {
  return (Object.entries(d) as [keyof DeedVector, number][])
    .filter(([, v]) => v > 0.15)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);
}

/** Snap free-text targets onto names the game actually has; drop what cannot be bound. */
function bindQuestTargets(d: QuestDraft, ctx: QuestContext): QuestDraft | null {
  const pick = (target: string, pool: string[]): string | undefined => {
    const t = target.toLowerCase();
    return pool.find((p) => p.toLowerCase() === t) ?? pool.find((p) => t.includes(p.toLowerCase()) || p.toLowerCase().includes(t));
  };
  const objectives = d.objectives.flatMap((o) => {
    if (o.kind === 'talk') return [o];
    const pool = o.kind === 'kill' || o.kind === 'collect' ? ctx.mobNames : ctx.mapNames;
    if (!pool.length) return [o];
    const bound = pick(o.target, pool);
    return bound ? [{ ...o, target: bound }] : [];
  });
  return objectives.length ? { ...d, objectives } : null;
}
