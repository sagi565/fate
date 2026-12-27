// ============================================================================
// LLM providers for the Fate Director and the fallback chain over them.
//
// Free first: Gemini (Google AI Studio free tier) -> Groq (free tier) ->
// OpenRouter (`:free` models) -> Ollama (local, unlimited) -> Anthropic (paid).
// Only providers with a key (or, for Ollama, an explicit opt-in) join the chain.
//
//   FATE_AI_PROVIDER=gemini            use exactly this provider
//   FATE_AI_PROVIDERS=groq,gemini      use these, in this order
//   (neither)                          every configured provider, default order
//
//   GEMINI_API_KEY  GROQ_API_KEY  OPENROUTER_API_KEY  ANTHROPIC_API_KEY
//   FATE_OLLAMA_URL (default http://127.0.0.1:11434/v1; setting it enables Ollama)
//   FATE_OLLAMA_MODEL / FATE_OLLAMA_FAST_MODEL
//   FATE_AI_MODEL / FATE_AI_FAST_MODEL / FATE_AI_BASE_URL   override the FIRST provider
//   FATE_AI_<PROVIDER>_RPM / FATE_AI_<PROVIDER>_RPD          per-model request budgets
//
// On 429 / quota / 5xx / network trouble a provider+model cools down (honouring
// Retry-After) and the next one answers. When all fail the director falls back
// to its procedural generators.
// ============================================================================
import { RateBudget } from './limits';
import { BadJsonError, createOpenAiCompatTransport, ProviderError, type JsonMode } from './openai';
import {
  createAnthropicTransport, DEFAULT_FAST_MODEL, DEFAULT_SMART_MODEL, RetryableAiError, type JsonRequest, type LlmTransport,
  type ModelTier,
} from './transport';

export type ProviderName = 'gemini' | 'groq' | 'openrouter' | 'ollama' | 'anthropic';
export const PROVIDER_NAMES: readonly ProviderName[] = ['gemini', 'groq', 'openrouter', 'ollama', 'anthropic'];

interface Preset {
  /** Better models with free quotas of their own: they write the attacks. When none answers the fast one does. */
  craft?: string[];
  /** The best of all, too slow for somebody waiting to be born: they write the attacks of later jobs. */
  craftSlow?: string[];
  keyEnv?: string;
  baseUrl: string;
  smart: string;
  fast: string;
  jsonMode: JsonMode;
  reasoningEffort?: Partial<Record<ModelTier, string>>;
  /** default per-model budgets (0 = unlimited); keep us inside the free tier */
  rpm: number;
  rpd: number;
  headers?: Record<string, string>;
}

/**
 * Model ids and free-tier limits as checked in Dec 2026:
 *  - Gemini: aistudio.google.com/docs/pricing lists gemini-4-hydrogen and gemini-3.5-flash-lite as
 *    "Free of charge" (free-tier prompts may be used to improve Google products). Google no longer
 *    publishes fixed free limits (see AI Studio → Rate limits), so the budgets here are conservative.
 *  - Groq: console.groq.com/docs/rate-limits — openai/gpt-oss-120b and openai/gpt-oss-20b, 10 RPM,
 *    100 RPD per model on the free plan.
 *  - OpenRouter: `openrouter/free` routes to whichever `:free` model fits; free use is ~20 RPM and
 *    50 requests/day without purchased credits.
 *  - Ollama: gemma4 (26b / e4b) from ollama.com/library; anything pulled locally works.
 */
export const PROVIDER_PRESETS: Record<ProviderName, Preset> = {
  gemini: {
    keyEnv: 'GEMINI_API_KEY',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    smart: 'gemini-4-hydrogen',
    fast: 'gemini-3.5-flash-lite',
    craft: ['gemini-4-helium', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3.7-flash'],
    craftSlow: ['gemini-4-hydrogen'],
    jsonMode: 'schema',
    reasoningEffort: { smart: 'low' },
    rpm: 12,
    // Google's own answer decides when the day is over: the game closes when it does
    rpd: 0,
  },
  groq: {
    keyEnv: 'GROQ_API_KEY',
    baseUrl: 'https://api.groq.com/openai/v1',
    smart: 'openai/gpt-oss-120b',
    fast: 'openai/gpt-oss-20b',
    jsonMode: 'schema',
    reasoningEffort: { smart: 'low', fast: 'low' },
    rpm: 10,
    rpd: 100,
  },
  openrouter: {
    keyEnv: 'OPENROUTER_API_KEY',
    baseUrl: 'https://openrouter.ai/api/v1',
    smart: 'openrouter/free',
    fast: 'openrouter/free',
    jsonMode: 'object',
    rpm: 16,
    rpd: 45,
    headers: { 'X-Title': 'Fate' },
  },
  ollama: {
    baseUrl: 'http://127.0.0.1:11434/v1',
    smart: 'gemma4:26b',
    fast: 'gemma4:e4b',
    jsonMode: 'schema',
    rpm: 0,
    rpd: 0,
  },
  anthropic: {
    keyEnv: 'ANTHROPIC_API_KEY',
    baseUrl: '',
    smart: DEFAULT_SMART_MODEL,
    fast: DEFAULT_FAST_MODEL,
    jsonMode: 'schema',
    rpm: 0,
    rpd: 0,
  },
};

export interface ProviderConfig {
  name: ProviderName;
  craft?: string[];
  craftSlow?: string[];
  apiKey?: string;
  baseUrl: string;
  models: Record<ModelTier, string>;
  jsonMode: JsonMode;
  reasoningEffort?: Partial<Record<ModelTier, string>>;
  rpm: number;
  rpd: number;
  headers?: Record<string, string>;
}

type Env = Readonly<Record<string, string | undefined>>;

const clean = (v: string | undefined): string | undefined => (v ?? '').trim() || undefined;

function parseNames(list: string | undefined): ProviderName[] {
  const out: ProviderName[] = [];
  for (const raw of (list ?? '').split(/[,\s]+/)) {
    const n = raw.trim().toLowerCase() as ProviderName;
    if (PROVIDER_NAMES.includes(n) && !out.includes(n)) out.push(n);
  }
  return out;
}

function budget(env: Env, name: ProviderName, kind: 'RPM' | 'RPD', fallback: number): number {
  const v = clean(env[`FATE_AI_${name.toUpperCase()}_${kind}`]);
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

/** Work out which providers to use, in order, from the environment. Pure. */
export function resolveProviders(env: Env): ProviderConfig[] {
  if (clean(env.FATE_AI)?.toLowerCase() === 'off') return [];
  const explicit = parseNames(env.FATE_AI_PROVIDERS ?? env.FATE_AI_PROVIDER);
  const order = explicit.length ? explicit : [...PROVIDER_NAMES];

  const configs: ProviderConfig[] = [];
  for (const name of order) {
    const p = PROVIDER_PRESETS[name];
    const apiKey = p.keyEnv ? clean(env[p.keyEnv]) : undefined;
    if (p.keyEnv && !apiKey) continue;
    // Ollama has no key: it joins only when asked for by name or by setting its URL
    if (name === 'ollama' && !explicit.includes('ollama') && !clean(env.FATE_OLLAMA_URL)) continue;
    configs.push({
      name, apiKey,
      baseUrl: (name === 'ollama' ? clean(env.FATE_OLLAMA_URL) : undefined) ?? p.baseUrl,
      models: {
        smart: (name === 'ollama' ? clean(env.FATE_OLLAMA_MODEL) : undefined) ?? p.smart,
        fast: (name === 'ollama' ? clean(env.FATE_OLLAMA_FAST_MODEL) : undefined) ?? p.fast,
      },
      jsonMode: p.jsonMode,
      reasoningEffort: p.reasoningEffort,
      craft: clean(env.FATE_AI_CRAFT_MODELS)?.split(',').map((m) => m.trim()).filter(Boolean) ?? p.craft,
      craftSlow: clean(env.FATE_AI_CRAFT_MODELS) ? [] : p.craftSlow,
      rpm: budget(env, name, 'RPM', p.rpm),
      rpd: budget(env, name, 'RPD', p.rpd),
      headers: p.headers,
    });
  }
  const first = configs[0];
  if (first) {
    first.models = { smart: clean(env.FATE_AI_MODEL) ?? first.models.smart, fast: clean(env.FATE_AI_FAST_MODEL) ?? first.models.fast };
    first.baseUrl = clean(env.FATE_AI_BASE_URL) ?? first.baseUrl;
  }
  return configs;
}

export function createProviderTransport(cfg: ProviderConfig, fetchImpl?: typeof fetch): LlmTransport {
  if (cfg.name === 'anthropic') {
    return createAnthropicTransport({ apiKey: cfg.apiKey, smartModel: cfg.models.smart, fastModel: cfg.models.fast });
  }
  return createOpenAiCompatTransport({
    name: cfg.name, baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, models: cfg.models, jsonMode: cfg.jsonMode,
    reasoningEffort: cfg.reasoningEffort, thinks: cfg.name === 'gemini' || cfg.name === 'groq', headers: cfg.headers, fetch: fetchImpl,
  });
}

// ---- fallback chain ---------------------------------------------------------------------

export interface ChainEntry {
  name: string;
  transport: LlmTransport;
  /** per-model request budgets; omitted = unlimited */
  rpm?: number;
  rpd?: number;
}

export interface ChainTransport extends LlmTransport {
  readonly providers: string[];
  /** provider that produced the last successful answer */
  readonly lastProvider: string | null;
  /** The models that write attacks, one by one, best first; tried before the fast one. */
  craft?: { slow: boolean; model: ChainTransport }[];
  /** provider:model -> ms until it may be used again (only entries cooling down) */
  cooldowns(): Record<string, number>;
  /** ms until any provider may be asked at this tier; 0 when one may be asked now */
  restMs(tier: ModelTier): number;
}

const MIN = 60_000;

/** How long a provider+model rests after this error (0 = no rest, just try the next). */
export function cooldownFor(err: unknown): number {
  if (err instanceof BadJsonError) return 0;
  if (err instanceof ProviderError) {
    if (err.status === 429) return err.daily ? Math.max(err.retryAfterMs ?? 0, 60 * MIN) : (err.retryAfterMs ?? MIN);
    if (err.transient) return err.retryAfterMs ?? 15_000;
    if (err.status === 401 || err.status === 403 || err.status === 404) return 10 * MIN;
    return MIN;
  }
  if (err instanceof RetryableAiError) return 30_000;
  if (err instanceof Error && err.message === 'attempt-timeout') return 20_000;
  return MIN;
}

export function createChainTransport(
  entries: ChainEntry[],
  opts: { now?: () => number; log?: (...a: unknown[]) => void; transientMs?: number } = {},
): ChainTransport {
  const now = opts.now ?? Date.now;
  const log = opts.log ?? (() => {});
  const restUntil = new Map<string, number>();
  const budgets = new Map<string, RateBudget>();
  let lastProvider: string | null = null;

  const keyOf = (e: ChainEntry, tier: ModelTier) => `${e.name}:${e.transport.models[tier]}`;
  const budgetOf = (e: ChainEntry, key: string): RateBudget => {
    let b = budgets.get(key);
    if (!b) budgets.set(key, (b = new RateBudget(e.rpm ?? 0, e.rpd ?? 0, now)));
    return b;
  };

  const first = entries[0];
  return {
    online: entries.length > 0,
    providers: entries.map((e) => e.name),
    models: first
      ? { smart: `${first.name}:${first.transport.models.smart}`, fast: `${first.name}:${first.transport.models.fast}` }
      : { smart: 'offline', fast: 'offline' },
    get lastProvider() { return lastProvider; },
    cooldowns() {
      const t = now();
      const out: Record<string, number> = {};
      for (const [k, until] of restUntil) if (until > t) out[k] = until - t;
      return out;
    },

    restMs(tier) {
      const t = now();
      return entries.length ? Math.max(0, Math.min(...entries.map((e) => (restUntil.get(keyOf(e, tier)) ?? 0) - t))) : 0;
    },

    async callJson(req: JsonRequest, signal: AbortSignal, timeoutMs: number): Promise<unknown> {
      const start = now();
      const candidates = entries.filter((e) => {
        const key = keyOf(e, req.tier);
        return (restUntil.get(key) ?? 0) <= start && budgetOf(e, key).available();
      });
      if (!candidates.length) throw new Error('all AI providers are resting or out of budget');

      let lastErr: unknown;
      let anyTransient = false;
      for (let i = 0; i < candidates.length; i++) {
        const e = candidates[i]!;
        const key = keyOf(e, req.tier);
        const left = timeoutMs - (now() - start);
        if (left < 250 || signal.aborted) break;
        if (!budgetOf(e, key).take()) continue;
        // leave time for the next provider unless this is the last one
        const attemptMs = i < candidates.length - 1 ? Math.max(Math.floor(left * 0.7), Math.min(left, 1500)) : left;
        const ac = new AbortController();
        const onAbort = () => ac.abort();
        signal.addEventListener('abort', onAbort, { once: true });
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const attempt = e.transport.callJson(req, ac.signal, attemptMs);
          const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => { ac.abort(); reject(new Error('attempt-timeout')); }, attemptMs);
          });
          const out = await Promise.race([attempt, timeout]);
          lastProvider = e.name;
          return out;
        } catch (err) {
          if (signal.aborted) throw err;
          lastErr = err;
          const rest = opts.transientMs && err instanceof ProviderError && err.transient && !err.retryAfterMs && err.status !== 429 ? opts.transientMs : cooldownFor(err);
          if (rest > 0) restUntil.set(key, now() + rest);
          if (err instanceof RetryableAiError || (err instanceof Error && err.message === 'attempt-timeout')) anyTransient = true;
          log(`${e.name} failed${rest ? ` (resting ${Math.round(rest / 1000)}s)` : ''}:`, err instanceof Error ? err.message : err);
        } finally {
          clearTimeout(timer);
          signal.removeEventListener('abort', onAbort);
        }
      }
      const msg = lastErr instanceof Error ? lastErr.message : 'no provider answered';
      if (lastErr instanceof ProviderError) throw lastErr; // its status tells a slow-down from a failure
      if (anyTransient) throw new RetryableAiError(msg);
      throw lastErr instanceof Error ? lastErr : new Error(msg);
    },
  };
}

/** Build the director's transport from the environment, or null when no provider is configured. */
export function transportFromEnv(env: Env, opts: { fetch?: typeof fetch; now?: () => number; log?: (...a: unknown[]) => void } = {}): ChainTransport | null {
  const configs = resolveProviders(env);
  if (!configs.length) return null;
  const chain = createChainTransport(
    configs.map((c) => ({ name: c.name, transport: createProviderTransport(c, opts.fetch), rpm: c.rpm, rpd: c.rpd })),
    { now: opts.now, log: opts.log },
  );
  const lane = (c: ProviderConfig, m: string, slow: boolean): { slow: boolean; model: ChainTransport } => ({ slow, model: createChainTransport([{
    name: m, transport: createProviderTransport({ ...c, models: { smart: m, fast: m }, reasoningEffort: { smart: 'low', fast: 'low' } }, opts.fetch), rpm: 5,
  }], { now: opts.now, log: opts.log, transientMs: 5000 }) }); // too busy now is often not too busy in a moment
  const craft = configs.flatMap((c) => [...(c.craft ?? []).map((m) => lane(c, m, false)), ...(c.craftSlow ?? []).map((m) => lane(c, m, true))]);
  if (craft.length) chain.craft = craft;
  return chain;
}
