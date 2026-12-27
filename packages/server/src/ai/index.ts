// ============================================================================
// The Fate Director — live AI decisions during play (ARCHITECTURE override #7).
//
//   createAiDirector(): AiDirector
//
// A fallback chain of LLM providers (see providers.ts): free ones first —
// Gemini (GEMINI_API_KEY), Groq (GROQ_API_KEY), OpenRouter (OPENROUTER_API_KEY),
// local Ollama (FATE_OLLAMA_URL) — then Claude (ANTHROPIC_API_KEY). With no
// provider configured `online` is false and every method resolves to null
// immediately so callers use their procedural generators. All output is strict
// JSON, validated and clamped by hand-written sanitizers, moderated
// (pornography only), cached (LRU + persistent KV for things the world must
// stay consistent about), rate limited, concurrency limited and bounded by hard
// per-method timeouts.
//
// Env: provider keys above, FATE_AI_PROVIDER / FATE_AI_PROVIDERS (choose/order),
// FATE_AI_MODEL / FATE_AI_FAST_MODEL / FATE_AI_BASE_URL (override the first
// provider), FATE_AI_BUDGET_PER_MIN (default 40), FATE_AI_CONCURRENCY
// (default 4), FATE_AI=off to force offline.
// ============================================================================
import type {
  AiDirector, ArtAsk, ArtPath, ConceptEntry, DeedVector, EventContext, EventDecision, ForgeInput, LookDesign, QuestContext, QuestDraft, Rank, SkillIdea,
} from '@fate/shared';
import { sanitizeDesign } from '@fate/name-engine';
import { artKitFor, flawsOf, isSpellPath, jobWritten, planJob, readBirth, readJobs, withJobs } from '@fate/skill-forge';
import { BIRTH_ARTS_BRIEF, BIRTH_ARTS_SCHEMA, JOB_ARTS_BRIEF, JOB_ARTS_SCHEMA } from './artsBrief';
import { RANK_CLASS_NAME, RANK_ULTIMATES, hash64 } from '@fate/shared';
import type { KeyValueStore } from '../core/system';
import { AiHealth, QUOTA_REST_MS } from './health';
import { BadJsonError, ProviderError } from './openai';
import { AiGate, LruCache, RateBudget, memoryKv, withDeadline, type AiKv, type AiPriority } from './limits';
import {
  CONCEPT_SCHEMA, DESIGN_LOOK_BRIEF, LOOK_DESIGN_SCHEMA, DIRECT_EVENT_BRIEF, EVENT_DECISION_SCHEMA, IDEATE_SKILLS_BRIEF, JUDGE_NAME_BRIEF, NPC_LINE_BRIEF,
  NPC_LINE_SCHEMA, QUEST_DRAFT_SCHEMA, SKILL_IDEAS_SCHEMA, WRITE_QUEST_BRIEF,
} from './prompts';
import {
  anyPorn, sanitizeConcept, sanitizeEventDecision, sanitizeNpcLine, sanitizeQuestDraft, sanitizeSkillIdeas,
} from './sanitize';
import {
  PICK_RIVALS_BRIEF, RELATE_NAMES_BRIEF, RELATIONS_SCHEMA, RIVALS_SCHEMA, sanitizeRelations, sanitizeRivals,
} from './relations';
import { transportFromEnv, type ChainTransport } from './providers';
import { createAnthropicTransport, RetryableAiError, type JsonRequest, type LlmTransport, type ModelTier } from './transport';

export type { AiKv } from './limits';
export { memoryKv } from './limits';
export type { LlmTransport, JsonRequest, ModelTier } from './transport';
export { resolveProviders, transportFromEnv, createChainTransport, PROVIDER_PRESETS, type ProviderName } from './providers';
export { isPornographic } from './moderation';

/** For what nobody is waiting for. */
const PATIENT = { timeoutMs: 260_000, craftMs: 240_000, craftEvery: 110_000, netMs: undefined, patient: true, priority: 'low' } as const;

export type AiMethod = 'birthArts' | 'jobArts' | 'judgeName' | 'ideateSkills' | 'directEvent' | 'writeQuest' | 'npcLine' | 'designLook' | 'relateNames' | 'pickRivals';

interface MethodSpec {
  tier: ModelTier;
  timeoutMs: number;
  retries: 0 | 1 | 2;
  priority: AiPriority;
  maxTokens: number;
  /** Longest single attempt; an answer that is cut off or cannot be played is asked for again as long as there are retries. */
  attemptMs?: number;
  /** LRU lifetime; persistent methods also write through to the KV */
  ttlMs: number;
  persist: boolean;
  /** Ask the better models first, for at most this long; whatever happens there, the fast one still has its time. */
  craftMs?: number;
  /** When a better model has not answered for this long, ask the next one beside it; the first good answer wins. */
  craftEvery?: number;
  /** Somebody waits: by now the fast model writes one too, taken if no better model answers in time. */
  netMs?: number;
  /** Nobody is waiting: the slowest and best models may write it. */
  patient?: boolean;
}

/** npcLine and directEvent together; without an answer the game's own lines and events serve. */
const SMALL_TALK_PER_DAY = 60;

const SPECS: Record<AiMethod, MethodSpec> = {
  judgeName: { tier: 'fast', timeoutMs: 9000, attemptMs: 4500, retries: 1, priority: 'high', maxTokens: 600, ttlMs: 24 * 3600_000, persist: true },
  ideateSkills: { tier: 'smart', timeoutMs: 6000, retries: 0, priority: 'high', maxTokens: 2500, ttlMs: 24 * 3600_000, persist: true },
  directEvent: { tier: 'fast', timeoutMs: 5000, retries: 1, priority: 'normal', maxTokens: 900, ttlMs: 90_000, persist: false },
  writeQuest: { tier: 'smart', timeoutMs: 6000, retries: 1, priority: 'normal', maxTokens: 1200, ttlMs: 6 * 3600_000, persist: true },
  npcLine: { tier: 'fast', timeoutMs: 2500, retries: 0, priority: 'low', maxTokens: 200, ttlMs: 10 * 60_000, persist: false },
  // background work nobody waits for; the legend system stores the answers itself
  relateNames: { tier: 'smart', timeoutMs: 20_000, retries: 1, priority: 'low', maxTokens: 3200, ttlMs: 3600_000, persist: false },
  pickRivals: { tier: 'smart', timeoutMs: 20_000, retries: 1, priority: 'low', maxTokens: 900, ttlMs: 3600_000, persist: false },
  // a birth waits for its first attacks; the attacks of later jobs are written ahead of time, in the background
  birthArts: { tier: 'fast', timeoutMs: 100_000, attemptMs: 22_000, craftMs: 52_000, craftEvery: 14_000, netMs: 24_000, retries: 2, priority: 'high', maxTokens: 14_000, ttlMs: 24 * 3600_000, persist: true },
  jobArts: { tier: 'fast', timeoutMs: 100_000, attemptMs: 30_000, craftMs: 45_000, craftEvery: 25_000, retries: 2, priority: 'high', maxTokens: 20_000, ttlMs: 24 * 3600_000, persist: false },
  designLook: { tier: 'fast', timeoutMs: 3900, retries: 0, priority: 'high', maxTokens: 900, ttlMs: 24 * 3600_000, persist: true },
};

const BRIEF: Record<AiMethod, string> = {
  judgeName: JUDGE_NAME_BRIEF, ideateSkills: IDEATE_SKILLS_BRIEF, directEvent: DIRECT_EVENT_BRIEF,
  writeQuest: WRITE_QUEST_BRIEF, npcLine: NPC_LINE_BRIEF, designLook: DESIGN_LOOK_BRIEF, birthArts: BIRTH_ARTS_BRIEF, jobArts: JOB_ARTS_BRIEF, relateNames: RELATE_NAMES_BRIEF, pickRivals: PICK_RIVALS_BRIEF,
};
const SCHEMA: Record<AiMethod, Record<string, unknown>> = {
  judgeName: CONCEPT_SCHEMA, ideateSkills: SKILL_IDEAS_SCHEMA, directEvent: EVENT_DECISION_SCHEMA,
  writeQuest: QUEST_DRAFT_SCHEMA, npcLine: NPC_LINE_SCHEMA, designLook: LOOK_DESIGN_SCHEMA, birthArts: BIRTH_ARTS_SCHEMA, jobArts: JOB_ARTS_SCHEMA, relateNames: RELATIONS_SCHEMA, pickRivals: RIVALS_SCHEMA,
};

export interface AiStats {
  online: boolean;
  models: Record<ModelTier, string>;
  /** fallback chain, in order (empty when offline or with an injected transport) */
  providers: string[];
  /** provider that produced the last live answer */
  lastProvider: string | null;
  calls: number; cacheHits: number; failures: number; timeouts: number; refused: number; budgetDenied: number;
  inFlight: number; usedThisMinute: number;
}

export interface FateAiDirector extends AiDirector {
  /** Plug in the server's persistent store once it exists (see kvFromStore). */
  attachStorage(kv: AiKv): void;
  stats(): AiStats;
}

export interface AiDirectorOptions {
  /** undefined: read the provider keys from the environment. null: force offline. A string: Anthropic with that key. */
  apiKey?: string | null;
  /** environment to read providers from (default process.env) */
  env?: Readonly<Record<string, string | undefined>>;
  /** fetch for OpenAI-compatible providers (tests) */
  fetch?: typeof fetch;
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
  const env = opts.env ?? process.env;
  const forcedOff = env.FATE_AI === 'off';
  const transport: LlmTransport | null =
    opts.transport ??
    (forcedOff || opts.apiKey === null ? null
      : typeof opts.apiKey === 'string'
        ? (opts.apiKey ? createAnthropicTransport({ apiKey: opts.apiKey, smartModel: env.FATE_AI_MODEL, fastModel: env.FATE_AI_FAST_MODEL }) : null)
        : transportFromEnv(env, { fetch: opts.fetch, now: opts.now, log }));
  const chain = transport && 'providers' in transport ? (transport as ChainTransport) : null;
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

  /** A failed call on the model every new character needs. Being asked to slow down for a minute is no failure. */
  function doubt(err: unknown): void {
    const rest = chain?.restMs('fast') ?? 0;
    const slowDown = err instanceof ProviderError && err.status === 429;
    const notAsked = !!chain && err instanceof Error && err.message.startsWith('all AI providers');
    if (rest > QUOTA_REST_MS || (!slowDown && !notAsked)) health.failed(rest);
  }
  /** Small talk shares the daily quota the whole game stands on, so it only gets a slice of it. */
  const smallTalk = new RateBudget(0, SMALL_TALK_PER_DAY, now);
  const health = new AiHealth(now, kv, async () => {
    try {
      await withDeadline(10_000, (signal) => transport!.callJson({ tier: 'fast', brief: 'Answer with ok set to true.', user: '{}', schema: { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'boolean' } } }, maxTokens: 60 }, signal, 10_000));
      health.answered();
    } catch (err) { if (err instanceof BadJsonError) health.answered(); else doubt(err); }
  }, log);

  /** Ask the better models, the next one when one fails or takes long. The first answer `read` takes wins and the rest are cut. */
  function craftIt<T>(models: ChainTransport[], ms: number, every: number, req: JsonRequest, read: (raw: unknown, model: string) => T | null): Promise<T | null> {
    const cut = new AbortController(), until = now() + ms, tried = new Map<ChainTransport, number>(), open = new Set<ChainTransport>();
    return new Promise((done) => {
      let over = false, answers = 0, timer: ReturnType<typeof setTimeout> | undefined;
      const end = (v: T | null): void => { if (over) return; over = true; clearTimeout(timer); clearTimeout(last); cut.abort(); done(v); };
      const last = setTimeout(() => end(null), ms);
      const more = (): void => {
        if (over) return;
        clearTimeout(timer);
        const left = models.filter((m) => !open.has(m) && (tried.get(m) ?? 0) < 3 && now() + m.restMs(req.tier) < until - 12_000).sort((a, b) => (tried.get(a) ?? 0) - (tried.get(b) ?? 0));
        const model = left.find((m) => m.restMs(req.tier) <= 0);
        if (!model) {
          if (left.length) timer = setTimeout(more, Math.min(...left.map((m) => m.restMs(req.tier))) + 50); // all busy: again in a moment
          else if (!open.size) end(null);
          return;
        }
        open.add(model); tried.set(model, (tried.get(model) ?? 0) + 1); stats.calls++;
        timer = setTimeout(more, every);
        model.callJson({ ...req }, cut.signal, until - now()).then((raw) => { if (raw === null || over) return null; answers++; return read(raw, model.models[req.tier]); }, () => null)
          .then((v) => { open.delete(model); if (v !== null || answers >= 3) end(v); else more(); });
      };
      more();
    });
  }

  async function run<T>(method: AiMethod, key: string, user: unknown, sanitize: (raw: unknown, notes: string[], flaws: string[], stored?: boolean) => T | null, patient = false): Promise<T | null> {
    if (!transport || !online) return null;
    const bestOnly = patient && !!chain?.craft, spec: MethodSpec = bestOnly ? { ...SPECS[method], ...PATIENT } : SPECS[method];
    const cacheKey = `${method}:${key}`;

    const cached = lru.get(cacheKey);
    if (cached !== undefined) { stats.cacheHits++; return cached as T; }
    if (spec.persist) {
      const stored = kv.get(cacheKey);
      if (stored) {
        try {
          const v = sanitize(JSON.parse(stored), [], [], true);
          if (v !== null) { lru.set(cacheKey, v, spec.ttlMs); stats.cacheHits++; return v; }
        } catch { /* corrupt entry: regenerate */ }
      }
    }
    if ((coolDown.get(cacheKey) ?? 0) > now()) return null;
    const pending = inflight.get(cacheKey);
    if (pending) return (await pending) as T | null;

    if ((method === 'npcLine' || method === 'directEvent') && chain && !smallTalk.take()) { stats.budgetDenied++; return null; }

    const job = (async (): Promise<T | null> => {
      const timeoutMs = opts.timeouts?.[method] ?? spec.timeoutMs;
      const deadline = now() + timeoutMs;
      const release = await gate.acquire(spec.priority, Math.floor(timeoutMs * 0.4));
      if (!release) { stats.budgetDenied++; return null; }
      let kept: (() => T | null) | undefined; // a playable answer in hand is better than none
      try {
        const req = { tier: spec.tier, brief: BRIEF[method], user: JSON.stringify(user), schema: SCHEMA[method], maxTokens: spec.maxTokens };
        // an answer with flaws can be played, but whoever is asked next sees it and may do better
        let notes: string[] = [], best: { value: T; flaws: number } | undefined;
        const judge = (raw: unknown, from: string, last: boolean): T | null => {
          const flaws: string[] = []; notes = [];
          const value = sanitize(raw, notes, flaws);
          if (value !== null && (!best || flaws.length < best.flaws)) best = { value, flaws: flaws.length };
          if (value !== null && (last || flaws.length < 2)) return best!.value;
          log(method, `${key}: ${from}: ${value === null ? 'cannot be played' : 'could be better'}: ${[...notes, ...flaws].slice(0, 4).join('; ')}`);
          const problems = [...notes, ...flaws].slice(0, 10);
          req.user = JSON.stringify({ ...(user as object), ...(problems.length ? { problemsOfYourLastAnswer: problems } : {}), ...(value !== null ? { yourLastAnswer: raw, now: 'Answer again in full: keep what is good, repair every problem.' } : {}) });
          return null;
        };
        kept = () => (best ? store(best.value) : null);
        const store = (value: T): T => { lru.set(cacheKey, value, spec.ttlMs); if (spec.persist) kv.set(cacheKey, JSON.stringify(value)); return value; };
        if (spec.craftMs && chain?.craft) {
          const net = spec.netMs ? setTimeout(() => {
            stats.calls++;
            const ms = spec.attemptMs ?? 20_000;
            withDeadline(ms, (signal) => transport.callJson({ ...req, effort: 'medium' }, signal, ms)).then((raw) => { health.answered(); if (raw !== null) judge(raw, 'fast model', false); }, () => { /* only a spare */ });
          }, spec.netMs) : undefined;
          const value = await craftIt(chain.craft.filter((c) => spec.patient || !c.slow).map((c) => c.model), spec.craftMs, spec.craftEvery ?? spec.craftMs, req, (raw, model) => judge(raw, model, false)) ?? best?.value ?? null;
          clearTimeout(net);
          if (value !== null) return store(value);
          if (bestOnly) return null; // the quota that keeps the world open is not spent on what can wait
        }
        if (spec.craftMs) Object.assign(req, { effort: 'medium' }); // the small model draws and aims better when it thinks first
        for (let attempt = 0; ; attempt++) {
          // an overloaded provider is left alone for some seconds: somebody is waiting for this answer, so wait too
          const rest = spec.attemptMs && chain ? chain.restMs(spec.tier) : 0;
          if (rest > 0 && rest < Math.min(20_000, deadline - now() - 8000)) await new Promise((r) => setTimeout(r, rest + 20));
          const left = deadline - now();
          if (left < 250) throw new Error('timeout');
          stats.calls++;
          try {
            const ms = Math.min(left, spec.attemptMs ?? left);
            const raw = await withDeadline(ms, (signal) => transport.callJson(req, signal, ms));
            if (spec.tier === 'fast') health.answered();
            if (raw === null) { stats.refused++; coolDown.set(cacheKey, now() + 10 * 60_000); return null; }
            const more = !!spec.attemptMs && attempt < spec.retries && deadline - now() > 4000;
            const value = judge(raw, 'fast model', !more || (attempt > 0 && !!best));
            if (value === null && more) continue;
            if (value === null) { stats.failures++; coolDown.set(cacheKey, now() + 30_000); return null; }
            return store(value);
          } catch (err) {
            const cut = err instanceof BadJsonError, late = err instanceof Error && err.message === 'timeout';
            if (spec.tier === 'fast') { if (cut) health.answered(); else doubt(err); }
            const retry = (err instanceof RetryableAiError || (!!spec.attemptMs && (cut || late))) && attempt < spec.retries && deadline - now() > 1500;
            if (!retry) throw err;
          }
        }
      } catch (err) {
        if (kept?.()) return kept()!;
        const timedOut = err instanceof Error && err.message === 'timeout';
        if (timedOut) stats.timeouts++; else stats.failures++;
        coolDown.set(cacheKey, now() + (spec.attemptMs ? 5000 : timedOut ? 20_000 : 60_000));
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

    attachStorage(store) { kv = store; health.attach(store); },
    state: () => (online ? health.state() : { up: false }),
    pulse() { if (online) health.pulse(); },
    busy: () => inflight.size > 0,

    stats: () => ({
      online, models: transport?.models ?? { smart: 'offline', fast: 'offline' },
      providers: chain?.providers ?? [], lastProvider: chain?.lastProvider ?? null, ...stats,
      inFlight: gate.inFlight, usedThisMinute: gate.usedThisMinute,
    }),

    judgeName(display: string): Promise<Partial<ConceptEntry> | null> {
      const word = display.trim();
      if (!word) return Promise.resolve(null);
      return run('judgeName', `whole:${word.toLowerCase()}`, { name: word }, (raw) => sanitizeConcept(raw, word));
    },

    designLook(display: string, hint: { concept: string; tags: string[]; archetype: string }): Promise<LookDesign | null> {
      const word = display.trim();
      if (!word) return Promise.resolve(null);
      return run('designLook', word.toLowerCase(), { name: word, concept: hint.concept, tags: hint.tags.slice(0, 8), archetype: hint.archetype }, (raw) => sanitizeDesign(raw) ?? null);
    },

    ideateSkills(input: ForgeInput): Promise<SkillIdea[] | null> {
      const g = input.genome;
      const kit = artKitFor(g);
      if (kit && input.jobIndex >= (kit.from ?? 0)) return Promise.resolve(null); // their moves are already written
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
        count: planJob(input.jobIndex, input.rank, prevUlts).length,
      };
      return run('ideateSkills', `${g.canonical}:${input.jobIndex}:${input.rank}`, payload, (raw) => sanitizeSkillIdeas(raw, { maxUltimates }));
    },

    designArts(ask: ArtAsk): Promise<ArtPath | null> {
      const g = ask.genome, held = ask.held, rank = ask.rank ?? g.birthRank;
      const who = {
        name: g.display, rank,
        ...(g.tags.includes('unwritten') ? { meaning: 'not in our dictionary: decide yourself what this word means or sounds like' } : { meaning: g.concept, tags: g.tags.slice(0, 8) }),
        temperament: g.temperament,
      };
      if (!held) return run('birthArts', `v4:${g.canonical}`, who, (raw, notes, flaws, stored) => {
        if (anyPorn(raw)) return null;
        if (stored && isSpellPath(raw as ArtPath)) return raw as ArtPath; // read before
        const r = readBirth(raw, g.display);
        notes.push(...r.problems);
        if (r.path) flaws.push(...flawsOf(r.path.basic, -1), ...flawsOf(r.path.jobs[0]![0]!, 0));
        return r.path;
      }, ask.patient);
      const jobs = ask.jobs.filter((j) => j > 0 && !jobWritten(held, j));
      if (!jobs.length) return Promise.resolve(held);
      const payload = {
        ...who, idea: held.idea, element: held.element, color: held.color.split('/').map((c) => `#${c}`),
        plan: held.titles.map((title, j) => ({ job: j + 1, title, brings: held.plan?.[j] ?? '' })),
        has: [held.basic, ...held.jobs.flat()].map((m) => `${m.name}: ${m.sees ?? m.flavor}`),
        ...(ask.deeds ? { deeds: topDeeds(ask.deeds) } : {}),
        jobs: jobs.map((j) => j + 1),
      };
      return run('jobArts', `v4:${g.canonical}:${jobs.join('+')}`, payload, (raw, notes, flaws) => {
        if (anyPorn(raw)) return null;
        const r = readJobs(raw, g.display, jobs, held, ask.patient);
        if (r.problems.some((p) => p.startsWith('job '))) flaws.push(...r.problems.filter((p) => p.startsWith('job ')), 'moves are missing');
        notes.push(...r.problems);
        for (const [j, ms] of Object.entries(r.moves)) for (const m of ms) flaws.push(...flawsOf(m, Number(j)));
        return Object.keys(r.moves).length ? withJobs(held, r.moves) : null;
      }, ask.patient);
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

    relateNames(pairs) {
      if (!pairs.length) return Promise.resolve([]);
      const key = hash64(JSON.stringify(pairs.map(([a, b]) => [a.name, b.name])));
      return run('relateNames', key, { pairs: pairs.map(([a, b], i) => ({ i, a, b })) }, (raw) => sanitizeRelations(raw, pairs));
    },

    pickRivals(names, recent) {
      if (names.length < 2) return Promise.resolve([]);
      return run('pickRivals', hash64(JSON.stringify([names.map((n) => n.name), recent])), { names, recentPairs: recent.slice(-12) }, (raw) => sanitizeRivals(raw, names));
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
