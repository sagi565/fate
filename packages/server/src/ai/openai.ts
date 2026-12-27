// ============================================================================
// OpenAI-compatible chat-completions transport (Gemini's OpenAI endpoint, Groq,
// OpenRouter, Ollama, …). Plain fetch, no SDK. One call -> parsed JSON.
//
// JSON output: `response_format: json_schema` where the host supports it, else
// `json_object` with the schema spelled out in the prompt. A host that rejects
// json_schema with a 400 is downgraded to json_object for the rest of the run.
// Replies are parsed leniently (code fences, prose around the object).
// ============================================================================
import { FATE_BIBLE } from './prompts';
import { RetryableAiError, type JsonRequest, type LlmTransport, type ModelTier } from './transport';

export type JsonMode = 'schema' | 'object';

export interface OpenAiCompatOptions {
  /** provider name for logs and errors */
  name: string;
  /** e.g. https://api.groq.com/openai/v1 (with or without trailing slash) */
  baseUrl: string;
  apiKey?: string;
  models: Record<ModelTier, string>;
  jsonMode?: JsonMode;
  /** `reasoning_effort` per tier for reasoning models (omitted when undefined) */
  reasoningEffort?: Partial<Record<ModelTier, string>>;
  /** its models accept `reasoning_effort` */
  thinks?: boolean;
  headers?: Record<string, string>;
  /** inject for tests */
  fetch?: typeof fetch;
}

/** A provider-side failure with enough detail for the fallback chain to decide what to do. */
export class ProviderError extends RetryableAiError {
  constructor(
    message: string,
    readonly provider: string,
    /** HTTP status, or 0 for network errors */
    readonly status: number,
    /** server-requested wait (Retry-After / retryDelay), if any */
    readonly retryAfterMs?: number,
    /** true when the quota hit is a daily one */
    readonly daily = false,
  ) {
    super(message);
  }

  /** Rate limits, overload and network trouble: worth trying again later or elsewhere. */
  get transient(): boolean { return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500; }
}

/** The model answered, but not with usable JSON. */
export class BadJsonError extends Error {}

export function createOpenAiCompatTransport(opts: OpenAiCompatOptions): LlmTransport & { readonly provider: string } {
  const doFetch = opts.fetch ?? globalThis.fetch;
  const url = `${opts.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  let jsonMode: JsonMode = opts.jsonMode ?? 'schema';

  function body(req: JsonRequest, mode: JsonMode): Record<string, unknown> {
    const system = mode === 'schema'
      ? `${FATE_BIBLE}\n\n${req.brief}\n\nReply with a single JSON object only.`
      : `${FATE_BIBLE}\n\n${req.brief}\n\nReply with a single JSON object only (no prose, no code fences) matching this JSON Schema:\n${JSON.stringify(req.schema)}`;
    const effort = req.effort && opts.thinks ? req.effort : opts.reasoningEffort?.[req.tier];
    return {
      model: opts.models[req.tier],
      messages: [{ role: 'system', content: system }, { role: 'user', content: req.user }],
      max_tokens: req.maxTokens,
      ...(effort ? { reasoning_effort: effort } : {}),
      response_format: mode === 'schema'
        ? { type: 'json_schema', json_schema: { name: 'fate_reply', schema: req.schema } }
        : { type: 'json_object' },
    };
  }

  async function post(req: JsonRequest, mode: JsonMode, signal: AbortSignal): Promise<Response> {
    try {
      return await doFetch(url, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          ...(opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {}),
          ...opts.headers,
        },
        body: JSON.stringify(body(req, mode)),
      });
    } catch (err) {
      if (signal.aborted) throw err;
      throw new ProviderError(`${opts.name}: network error: ${err instanceof Error ? err.message : String(err)}`, opts.name, 0);
    }
  }

  return {
    online: true,
    provider: opts.name,
    models: opts.models,
    async callJson(req, signal) {
      let mode = jsonMode;
      let res = await post(req, mode, signal);
      if (res.status === 400 && mode === 'schema') {
        const text = await res.text().catch(() => '');
        if (/response_format|json_schema|schema/i.test(text)) {
          // host or model has no structured outputs: fall back to json_object + schema in the prompt
          jsonMode = mode = 'object';
          res = await post(req, mode, signal);
        } else {
          throw new ProviderError(`${opts.name}: HTTP 400: ${text.slice(0, 300)}`, opts.name, 400);
        }
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new ProviderError(
          `${opts.name}: HTTP ${res.status}: ${text.slice(0, 300)}`, opts.name, res.status,
          retryAfterMs(res.headers.get('retry-after'), text), res.status === 429 && /per.?day|daily|RPD|requests per day/i.test(text),
        );
      }
      const data = (await res.json().catch(() => null)) as ChatResponse | null;
      const choice = data?.choices?.[0];
      const msg = choice?.message;
      if (msg?.refusal) return null;
      if (choice?.finish_reason === 'content_filter') return null;
      const content = typeof msg?.content === 'string' ? msg.content
        : Array.isArray(msg?.content) ? msg.content.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : '';
      const parsed = parseJsonLoose(content);
      if (parsed === undefined) {
        throw new BadJsonError(`${opts.name}: ${choice?.finish_reason === 'length' ? 'max_tokens' : 'reply was not JSON'}`);
      }
      return parsed;
    },
  };
}

interface ChatResponse {
  choices?: { finish_reason?: string; message?: { content?: string | { text?: string }[] | null; refusal?: string | null } }[];
}

/** Retry-After header (seconds or HTTP date), or Gemini's `"retryDelay": "17s"` in the body. */
export function retryAfterMs(header: string | null, body = ''): number | undefined {
  if (header) {
    const s = Number(header);
    if (Number.isFinite(s) && s >= 0) return Math.round(s * 1000);
    const at = Date.parse(header);
    if (Number.isFinite(at)) return Math.max(0, at - Date.now());
  }
  const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body) ?? /try again in (\d+(?:\.\d+)?)s/i.exec(body);
  return m ? Math.round(Number(m[1]) * 1000) : undefined;
}

/**
 * Parse a model reply that should be JSON: tolerates code fences, a <think>
 * block and prose around the object. Returns undefined when nothing parses.
 */
export function parseJsonLoose(text: string): unknown {
  let t = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!t) return undefined;
  try { return JSON.parse(t) as unknown; } catch { /* keep looking */ }
  const fence = /```(?:json|JSON)?\s*([\s\S]*?)```/.exec(t);
  if (fence) {
    try { return JSON.parse(fence[1]!.trim()) as unknown; } catch { t = fence[1]!.trim(); }
  }
  const obj = firstBalanced(t);
  if (obj !== null) {
    try { return JSON.parse(obj) as unknown; } catch { /* fall through */ }
  }
  return undefined;
}

/** The first balanced {...} (or [...]) span, string-aware. */
function firstBalanced(t: string): string | null {
  const start = t.search(/[{[]/);
  if (start < 0) return null;
  const stack: string[] = [];
  let inStr = false;
  let esc = false;
  for (let i = start; i < t.length; i++) {
    const c = t[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') {
      if (stack.pop() !== c) return null;
      if (!stack.length) return t.slice(start, i + 1);
    }
  }
  return null;
}
