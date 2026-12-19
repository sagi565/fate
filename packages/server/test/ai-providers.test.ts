import { describe, expect, it } from 'vitest';
import { createAiDirector, type JsonRequest } from '../src/ai';
import { createOpenAiCompatTransport, parseJsonLoose, ProviderError, retryAfterMs } from '../src/ai/openai';
import { createChainTransport, resolveProviders, transportFromEnv } from '../src/ai/providers';
import { RateBudget } from '../src/ai/limits';

const req: JsonRequest = { tier: 'fast', brief: 'BRIEF', user: '{"name":"Tree"}', schema: { type: 'object' }, maxTokens: 100 };
const signal = () => new AbortController().signal;

type Call = { url: string; body: Record<string, unknown>; headers: Record<string, string> };
type Reply = { status?: number; json?: unknown; text?: string; headers?: Record<string, string> };

/** A fetch that records requests and answers from a script (by host, or in order). */
function fakeFetch(script: (call: Call, n: number) => Reply) {
  const calls: Call[] = [];
  const fn = (async (url: string | URL, init?: RequestInit) => {
    const call: Call = { url: String(url), body: JSON.parse(String(init?.body)), headers: init?.headers as Record<string, string> };
    calls.push(call);
    const r = script(call, calls.length);
    const body = r.text ?? JSON.stringify(r.json ?? {});
    return new Response(body, { status: r.status ?? 200, headers: r.headers });
  }) as typeof fetch;
  return Object.assign(fn, { calls });
}

const chat = (content: string, extra: Record<string, unknown> = {}) => ({ json: { choices: [{ finish_reason: 'stop', message: { content, ...extra } }] } });

describe('parseJsonLoose', () => {
  it('reads plain, fenced, wrapped and <think>-prefixed JSON', () => {
    expect(parseJsonLoose('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonLoose('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(parseJsonLoose('Sure! Here it is: {"a":{"b":"}"}} hope it helps')).toEqual({ a: { b: '}' } });
    expect(parseJsonLoose('<think>maybe {"no":1}</think>\n{"a":3}')).toEqual({ a: 3 });
    expect(parseJsonLoose('no json here')).toBeUndefined();
    expect(parseJsonLoose('')).toBeUndefined();
  });
});

describe('retryAfterMs', () => {
  it('reads Retry-After seconds and Gemini retryDelay', () => {
    expect(retryAfterMs('7')).toBe(7000);
    expect(retryAfterMs(null, '{"retryDelay": "12s"}')).toBe(12000);
    expect(retryAfterMs(null, 'Please try again in 2.5s.')).toBe(2500);
    expect(retryAfterMs(null, '')).toBeUndefined();
  });
});

describe('OpenAI-compatible transport', () => {
  const make = (f: typeof fetch, jsonMode: 'schema' | 'object' = 'schema') => createOpenAiCompatTransport({
    name: 'groq', baseUrl: 'https://api.groq.com/openai/v1/', apiKey: 'k', models: { smart: 'big', fast: 'small' }, jsonMode,
    reasoningEffort: { fast: 'low' }, fetch: f,
  });

  it('sends bible + brief as system, json_schema, tier model, and parses the reply', async () => {
    const f = fakeFetch(() => chat('{"ok":true}'));
    expect(await make(f).callJson(req, signal(), 1000)).toEqual({ ok: true });
    const c = f.calls[0]!;
    expect(c.url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(c.headers.authorization).toBe('Bearer k');
    expect(c.body.model).toBe('small');
    expect(c.body.reasoning_effort).toBe('low');
    expect(c.body.max_tokens).toBe(100);
    const msgs = c.body.messages as { role: string; content: string }[];
    expect(msgs[0]!.role).toBe('system');
    expect(msgs[0]!.content).toContain('BRIEF');
    expect(msgs[1]).toEqual({ role: 'user', content: req.user });
    expect(c.body.response_format).toMatchObject({ type: 'json_schema', json_schema: { schema: { type: 'object' } } });
  });

  it('json_object mode embeds the schema in the prompt and survives code fences', async () => {
    const f = fakeFetch(() => chat('```json\n{"ok":1}\n```'));
    expect(await make(f, 'object').callJson(req, signal(), 1000)).toEqual({ ok: 1 });
    expect(f.calls[0]!.body.response_format).toEqual({ type: 'json_object' });
    expect((f.calls[0]!.body.messages as { content: string }[])[0]!.content).toContain('{"type":"object"}');
  });

  it('downgrades to json_object once when the host rejects json_schema', async () => {
    const f = fakeFetch((_, n) => (n === 1 ? { status: 400, text: '{"error":"response_format json_schema not supported"}' } : chat('{"ok":2}')));
    const t = make(f);
    expect(await t.callJson(req, signal(), 1000)).toEqual({ ok: 2 });
    expect(await t.callJson(req, signal(), 1000)).toEqual({ ok: 2 });
    expect(f.calls.map((c) => (c.body.response_format as { type: string }).type)).toEqual(['json_schema', 'json_object', 'json_object']);
  });

  it('maps refusals to null and 429s to ProviderError with Retry-After', async () => {
    expect(await make(fakeFetch(() => chat('', { refusal: 'no' }))).callJson(req, signal(), 1000)).toBeNull();
    const err = await make(fakeFetch(() => ({ status: 429, text: 'slow down', headers: { 'retry-after': '3' } }))).callJson(req, signal(), 1000).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err).toMatchObject({ status: 429, retryAfterMs: 3000, transient: true });
  });
});

describe('provider resolution', () => {
  it('auto-detects keys in the default free-first order', () => {
    const r = resolveProviders({ ANTHROPIC_API_KEY: 'a', GROQ_API_KEY: 'g', GEMINI_API_KEY: 'm' });
    expect(r.map((c) => c.name)).toEqual(['gemini', 'groq', 'anthropic']);
    expect(r[0]!.models.smart).toMatch(/^gemini-/);
    expect(resolveProviders({})).toEqual([]);
    expect(resolveProviders({ GEMINI_API_KEY: 'm', FATE_AI: 'off' })).toEqual([]);
  });
  it('honours FATE_AI_PROVIDER(S), model and base-url overrides, and Ollama opt-in', () => {
    const env = { GROQ_API_KEY: 'g', GEMINI_API_KEY: 'm' };
    expect(resolveProviders({ ...env, FATE_AI_PROVIDER: 'groq' }).map((c) => c.name)).toEqual(['groq']);
    expect(resolveProviders({ ...env, FATE_AI_PROVIDERS: 'groq, ollama ,gemini' }).map((c) => c.name)).toEqual(['groq', 'ollama', 'gemini']);
    expect(resolveProviders({ FATE_OLLAMA_URL: 'http://box:11434/v1' })[0]).toMatchObject({ name: 'ollama', baseUrl: 'http://box:11434/v1' });
    const o = resolveProviders({ ...env, FATE_AI_MODEL: 'm1', FATE_AI_FAST_MODEL: 'm2', FATE_AI_BASE_URL: 'http://x', FATE_AI_GEMINI_RPD: '5' });
    expect(o[0]).toMatchObject({ name: 'gemini', models: { smart: 'm1', fast: 'm2' }, baseUrl: 'http://x', rpd: 5 });
    expect(o[1]!.models.smart).toBe('openai/gpt-oss-120b');
  });
});

describe('fallback chain', () => {
  it('fails over on 429, rests that provider (Retry-After) and comes back later', async () => {
    let t = 0;
    const f = fakeFetch((c) => (c.url.includes('googleapis')
      ? { status: 429, text: '{"error":{"status":"RESOURCE_EXHAUSTED"}}', headers: { 'retry-after': '30' } }
      : chat(`{"by":"${c.url.includes('groq') ? 'groq' : 'other'}"}`)));
    const chain = transportFromEnv({ GEMINI_API_KEY: 'm', GROQ_API_KEY: 'g' }, { fetch: f, now: () => t })!;
    expect(chain.providers).toEqual(['gemini', 'groq']);
    expect(await chain.callJson(req, signal(), 5000)).toEqual({ by: 'groq' });
    expect(chain.lastProvider).toBe('groq');
    expect(Object.keys(chain.cooldowns())).toEqual(['gemini:gemini-3.5-flash-lite']);

    // while resting, gemini is not even asked
    const before = f.calls.length;
    await chain.callJson(req, signal(), 5000);
    expect(f.calls.slice(before).map((c) => new URL(c.url).hostname)).toEqual(['api.groq.com']);

    // after Retry-After it is tried again
    t += 31_000;
    const mark = f.calls.length;
    await chain.callJson(req, signal(), 5000);
    expect(new URL(f.calls[mark]!.url).hostname).toBe('generativelanguage.googleapis.com');
  });

  it('daily quota rests for an hour; 5xx and bad JSON move on; all-failed throws for the procedural fallback', async () => {
    let t = 0;
    const replies: Record<string, Reply> = {
      a: { status: 429, text: 'quota exceeded: requests per day' },
      b: { status: 503, text: 'overloaded' },
      c: chat('not json at all'),
    };
    const entry = (name: string) => createOpenAiCompatTransport({
      name, baseUrl: `https://${name}.test/v1`, models: { smart: 's', fast: 'f' }, fetch: fakeFetch(() => replies[name]!),
    });
    const chain = createChainTransport(['a', 'b', 'c'].map((n) => ({ name: n, transport: entry(n) })), { now: () => t });
    await expect(chain.callJson(req, signal(), 5000)).rejects.toThrow();
    const cd = chain.cooldowns();
    expect(cd['a:f']).toBe(3_600_000);
    expect(cd['b:f']).toBe(15_000);
    expect(cd['c:f']).toBeUndefined(); // bad JSON is not the provider's fault for long
    t += 16_000;
    replies.b = chat('{"ok":true}');
    expect(await chain.callJson(req, signal(), 5000)).toEqual({ ok: true });
    expect(chain.lastProvider).toBe('b');
  });

  it('keeps each provider inside its per-minute budget', async () => {
    let t = 0;
    const mk = (name: string) => createOpenAiCompatTransport({ name, baseUrl: `https://${name}.test`, models: { smart: 's', fast: 'f' }, fetch: fakeFetch(() => chat(`{"by":"${name}"}`)) });
    const chain = createChainTransport([{ name: 'free', transport: mk('free'), rpm: 2 }, { name: 'backup', transport: mk('backup') }], { now: () => t });
    const by = [];
    for (let i = 0; i < 4; i++) by.push(((await chain.callJson(req, signal(), 5000)) as { by: string }).by);
    expect(by).toEqual(['free', 'free', 'backup', 'backup']);
    t += 61_000;
    expect(await chain.callJson(req, signal(), 5000)).toEqual({ by: 'free' });
  });

  it('powers the director end to end (with caching) and reports the provider', async () => {
    const f = fakeFetch(() => chat(JSON.stringify({ line: 'Well met, Tree.' })));
    const ai = createAiDirector({ env: { GROQ_API_KEY: 'g' }, fetch: f, log: () => {} });
    expect(ai.online).toBe(true);
    const ctx = { npcName: 'Brann', npcRole: 'smith', playerName: 'Tree', rank: 'C' as const, concept: 'tree', recent: [] };
    const line = await ai.npcLine(ctx);
    expect(typeof line).toBe('string');
    await ai.npcLine(ctx);
    expect(f.calls).toHaveLength(1);
    expect(ai.stats()).toMatchObject({ providers: ['groq'], lastProvider: 'groq', cacheHits: 1 });
    expect(createAiDirector({ env: {} }).online).toBe(false);
  });
});

describe('RateBudget', () => {
  it('enforces per-minute and per-day windows', () => {
    let t = 0;
    const b = new RateBudget(2, 3, () => t);
    expect([b.take(), b.take(), b.take()]).toEqual([true, true, false]);
    t += 60_000;
    expect([b.take(), b.take()]).toEqual([true, false]);
    t += 86_400_000;
    expect(b.take()).toBe(true);
  });
});
