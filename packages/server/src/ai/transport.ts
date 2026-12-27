// ============================================================================
// LLM transport: one structured-output Messages call -> parsed JSON.
// The director only talks to this interface, so tests inject a fake.
// ============================================================================
import Anthropic from '@anthropic-ai/sdk';
import { FATE_BIBLE } from './prompts';

export type ModelTier = 'smart' | 'fast';

export interface JsonRequest {
  tier: ModelTier;
  /** method brief (second system block; the frozen bible is always first) */
  brief: string;
  /** volatile payload */
  user: string;
  schema: Record<string, unknown>;
  maxTokens: number;
  /** how long a reasoning model may think, when this task needs more or less than usual */
  effort?: 'low' | 'medium' | 'high';
}

export interface LlmTransport {
  readonly online: boolean;
  readonly models: Record<ModelTier, string>;
  /** Resolves to parsed JSON, or null when the model declined. Throws on transport errors. */
  callJson(req: JsonRequest, signal: AbortSignal, timeoutMs: number): Promise<unknown>;
}

/** Thrown for failures worth one retry (overload, rate limit, network). */
export class RetryableAiError extends Error {}

export const DEFAULT_SMART_MODEL = 'claude-opus-5-5';
export const DEFAULT_FAST_MODEL = 'claude-haiku-5-5';

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const SUPPORTS_SERVER_FALLBACK = /^claude-(opus-5|fable-5|mythos-5|sonnet-5-5)/;

export function createAnthropicTransport(opts: { apiKey?: string; smartModel?: string; fastModel?: string }): LlmTransport {
  const client = new Anthropic({ apiKey: opts.apiKey, maxRetries: 0 });
  const models: Record<ModelTier, string> = {
    smart: opts.smartModel || DEFAULT_SMART_MODEL,
    fast: opts.fastModel || DEFAULT_FAST_MODEL,
  };

  return {
    online: true,
    models,
    async callJson(req, signal, timeoutMs) {
      const model = models[req.tier];
      const fallback = SUPPORTS_SERVER_FALLBACK.test(model);
      try {
        const res = await client.beta.messages.create(
          {
            model,
            max_tokens: req.maxTokens,
            ...(fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
            system: [
              { type: 'text', text: FATE_BIBLE, cache_control: { type: 'ephemeral' } },
              { type: 'text', text: req.brief },
            ],
            messages: [{ role: 'user', content: req.user }],
            // live game: latency matters more than depth. The fast tier skips thinking entirely.
            ...(req.tier === 'fast' ? { thinking: { type: 'disabled' as const } } : {}),
            output_config: { effort: 'low', format: { type: 'json_schema', schema: req.schema } },
          },
          { signal, timeout: timeoutMs, maxRetries: 0 },
        );
        if (res.stop_reason === 'refusal') return null;
        if (res.stop_reason === 'max_tokens') throw new Error('max_tokens');
        let text = '';
        for (const block of res.content) if (block.type === 'text') text += block.text;
        return JSON.parse(text) as unknown;
      } catch (err) {
        if (
          err instanceof Anthropic.RateLimitError ||
          err instanceof Anthropic.InternalServerError ||
          err instanceof Anthropic.APIConnectionError
        ) {
          if (!(err instanceof Anthropic.APIConnectionTimeoutError) && !signal.aborted) throw new RetryableAiError(String(err));
        }
        throw err;
      }
    },
  };
}
