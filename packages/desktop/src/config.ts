// ============================================================================
// Desktop launch configuration: settings file + command line + environment.
// Pure functions (no Electron imports) so they are unit-testable under vitest.
//
// Precedence for every option: command-line flag > environment > settings.json.
//
//   --server=<url>   FATE_SERVER_URL   "serverUrl"        another server; "local" = the embedded
//                                                         one. Default: the online world (online.ts)
//   --local                                               force the embedded server
//   --data-dir=<p>   FATE_DATA_DIR     "dataDir"          embedded server save folder
//   live AI director (embedded server), env name = settings.json key:
//                    GEMINI_API_KEY      free (Google AI Studio)
//                    GROQ_API_KEY        free (Groq)
//                    OPENROUTER_API_KEY  free `:free` models (OpenRouter)
//                    FATE_OLLAMA_URL     local Ollama (free, unlimited)
//                    FATE_AI_PROVIDER / FATE_AI_PROVIDERS   pick / order providers
//                    ANTHROPIC_API_KEY   paid (Claude); legacy key "anthropicApiKey" works too
//   --dev            FATE_DEV=1        "devCommands"      dev chat commands (/level …)
//   --fullscreen                       "fullscreen"       start fullscreen
//   --no-lan         FATE_LAN=0        "lan": false       embedded server only on this PC
//                                                         (default: open to the home network)
//   --devtools       FATE_DEVTOOLS=1                      allow F12 developer tools
// ============================================================================

import { ONLINE_SERVER } from './online';

export interface DesktopSettings {
  /** Game server (ws://, wss://, http:// or https://, path /ws implied). Empty = the online world (embedded if there is none), "local" = embedded. */
  serverUrl?: string;
  /** Enables Claude in the embedded server's AI director (same as ANTHROPIC_API_KEY). */
  anthropicApiKey?: string;
  /** AI provider settings, written exactly like the environment variables (see AI_ENV_KEYS). */
  ai?: Partial<Record<AiEnvKey, string>>;
  /** Override the embedded server's save folder. */
  dataDir?: string;
  /** Start in fullscreen. */
  fullscreen?: boolean;
  /** Open the embedded server to the home network (default true). */
  lan?: boolean;
  /** Enable dev chat commands on the embedded server. */
  devCommands?: boolean;
  /** Last window bounds (written by the app). */
  window?: { width: number; height: number; x?: number; y?: number; maximized?: boolean };
}

/** Environment variables the embedded server's AI director reads; settings.json accepts them as top-level keys. */
export const AI_ENV_KEYS = [
  'GEMINI_API_KEY', 'GROQ_API_KEY', 'OPENROUTER_API_KEY', 'ANTHROPIC_API_KEY',
  'FATE_AI_PROVIDER', 'FATE_AI_PROVIDERS', 'FATE_OLLAMA_URL', 'FATE_OLLAMA_MODEL', 'FATE_OLLAMA_FAST_MODEL',
  'FATE_AI_MODEL', 'FATE_AI_FAST_MODEL', 'FATE_AI_BASE_URL', 'FATE_AI',
] as const;
export type AiEnvKey = (typeof AI_ENV_KEYS)[number];

export interface LaunchConfig {
  /** Websocket URL of a remote server, or null to run the embedded server. */
  remoteUrl: string | null;
  /** remoteUrl is the official online world: also take the newest game client from it. */
  online: boolean;
  dataDir: string;
  anthropicApiKey: string | null;
  /** AI env for the embedded server: every AI_ENV_KEYS entry that is set (env wins over settings.json). */
  aiEnv: Partial<Record<AiEnvKey, string>>;
  devCommands: boolean;
  fullscreen: boolean;
  devtools: boolean;
  /** Embedded server listens on the LAN (0.0.0.0, fixed port) and announces itself. */
  lan: boolean;
}

/** Written on first launch. AI keys are top-level, named like the environment variables. */
export const SETTINGS_TEMPLATE: Record<string, unknown> = {
  serverUrl: '',
  GEMINI_API_KEY: '',
  GROQ_API_KEY: '',
  fullscreen: false,
};

/** Parse settings.json text leniently: a broken file never stops the game from starting. */
export function parseSettings(text: string | null | undefined): DesktopSettings {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const o = raw as Record<string, unknown>;
    const out: DesktopSettings = {};
    if (typeof o.serverUrl === 'string') out.serverUrl = o.serverUrl;
    if (typeof o.anthropicApiKey === 'string') out.anthropicApiKey = o.anthropicApiKey;
    const ai: Partial<Record<AiEnvKey, string>> = {};
    for (const k of AI_ENV_KEYS) if (typeof o[k] === 'string' && (o[k] as string).trim()) ai[k] = (o[k] as string).trim();
    if (Object.keys(ai).length) out.ai = ai;
    if (typeof o.dataDir === 'string') out.dataDir = o.dataDir;
    if (typeof o.fullscreen === 'boolean') out.fullscreen = o.fullscreen;
    if (typeof o.devCommands === 'boolean') out.devCommands = o.devCommands;
    if (typeof o.lan === 'boolean') out.lan = o.lan;
    const w = o.window as Record<string, unknown> | undefined;
    if (w && typeof w === 'object' && typeof w.width === 'number' && typeof w.height === 'number') {
      out.window = {
        width: w.width, height: w.height,
        ...(typeof w.x === 'number' && typeof w.y === 'number' ? { x: w.x, y: w.y } : {}),
        ...(typeof w.maximized === 'boolean' ? { maximized: w.maximized } : {}),
      };
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Normalise a user-typed server address into a websocket URL.
 *   play.example.com          → wss://play.example.com/ws
 *   http://10.0.0.5:2567      → ws://10.0.0.5:2567/ws
 *   wss://fate.gg/ws          → wss://fate.gg/ws
 * Returns null for empty or unusable input.
 */
export function normalizeServerUrl(input: string | null | undefined): string | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw)
    ? raw
    : `${/^(localhost|127\.|\[?::1\]?|10\.|192\.168\.)/.test(raw) ? 'ws' : 'wss'}://${raw}`;
  let url: URL;
  try { url = new URL(withScheme); } catch { return null; }
  const scheme = url.protocol.replace(':', '').toLowerCase();
  if (scheme === 'http') url.protocol = 'ws:';
  else if (scheme === 'https') url.protocol = 'wss:';
  else if (scheme !== 'ws' && scheme !== 'wss') return null;
  if (!url.hostname) return null;
  if (url.pathname === '' || url.pathname === '/') url.pathname = '/ws';
  return url.toString();
}

function flag(argv: readonly string[], name: string): string | true | undefined {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === `--${name}`) {
      const next = argv[i + 1];
      return next !== undefined && !next.startsWith('--') ? next : true;
    }
    if (a.startsWith(`--${name}=`)) return a.slice(name.length + 3);
  }
  return undefined;
}

const truthy = (v: string | undefined): boolean => v === '1' || v === 'true' || v === 'yes';

export function resolveLaunchConfig(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  settings: DesktopSettings,
  defaultDataDir: string,
  onlineServer: string = ONLINE_SERVER,
): LaunchConfig {
  const serverFlag = flag(argv, 'server');
  const forceLocal = flag(argv, 'local') !== undefined;
  const chosen = (forceLocal ? 'local'
    : typeof serverFlag === 'string' ? serverFlag
    : env.FATE_SERVER_URL || settings.serverUrl || '').trim();
  const onlineUrl = normalizeServerUrl(onlineServer);
  const remoteUrl = chosen.toLowerCase() === 'local' ? null : normalizeServerUrl(chosen) ?? onlineUrl;
  const dataFlag = flag(argv, 'data-dir');
  const aiEnv: Partial<Record<AiEnvKey, string>> = {};
  for (const k of AI_ENV_KEYS) {
    const v = (env[k] || settings.ai?.[k] || (k === 'ANTHROPIC_API_KEY' ? settings.anthropicApiKey : '') || '').trim();
    if (v) aiEnv[k] = v;
  }
  return {
    remoteUrl,
    online: remoteUrl !== null && remoteUrl === onlineUrl,
    dataDir: (typeof dataFlag === 'string' ? dataFlag : undefined) || env.FATE_DATA_DIR || settings.dataDir || defaultDataDir,
    anthropicApiKey: aiEnv.ANTHROPIC_API_KEY ?? null,
    aiEnv,
    devCommands: flag(argv, 'dev') !== undefined || truthy(env.FATE_DEV) || settings.devCommands === true,
    fullscreen: flag(argv, 'fullscreen') !== undefined || settings.fullscreen === true,
    devtools: flag(argv, 'devtools') !== undefined || truthy(env.FATE_DEVTOOLS),
    lan: !(flag(argv, 'no-lan') !== undefined || env.FATE_LAN === '0' || env.FATE_LAN === 'false' || settings.lan === false),
  };
}

/** A stable, filesystem-safe session partition per server, so each server keeps its own login token. */
export function partitionFor(remoteUrl: string | null): string {
  if (!remoteUrl) return 'persist:fate-local';
  const u = new URL(remoteUrl);
  return `persist:fate-${`${u.hostname}-${u.port || (u.protocol === 'wss:' ? '443' : '80')}`.replace(/[^a-z0-9.-]/gi, '_').toLowerCase()}`;
}
