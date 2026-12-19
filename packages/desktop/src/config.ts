// ============================================================================
// Desktop launch configuration: settings file + command line + environment.
// Pure functions (no Electron imports) so they are unit-testable under vitest.
//
// Precedence for every option: command-line flag > environment > settings.json.
//
//   --server=<url>   FATE_SERVER_URL   "serverUrl"        join a remote server instead
//                                                         of the embedded one
//   --local                                               force the embedded server
//   --data-dir=<p>   FATE_DATA_DIR     "dataDir"          embedded server save folder
//                    ANTHROPIC_API_KEY "anthropicApiKey"  live AI director
//   --dev            FATE_DEV=1        "devCommands"      dev chat commands (/level …)
//   --fullscreen                       "fullscreen"       start fullscreen
//   --devtools       FATE_DEVTOOLS=1                      allow F12 developer tools
// ============================================================================

export interface DesktopSettings {
  /** Remote game server (ws://, wss://, http:// or https://, path /ws implied). Empty = embedded. */
  serverUrl?: string;
  /** Enables the live AI director in the embedded server. */
  anthropicApiKey?: string;
  /** Override the embedded server's save folder. */
  dataDir?: string;
  /** Start in fullscreen. */
  fullscreen?: boolean;
  /** Enable dev chat commands on the embedded server. */
  devCommands?: boolean;
  /** Last window bounds (written by the app). */
  window?: { width: number; height: number; x?: number; y?: number; maximized?: boolean };
}

export interface LaunchConfig {
  /** Websocket URL of a remote server, or null to run the embedded server. */
  remoteUrl: string | null;
  dataDir: string;
  anthropicApiKey: string | null;
  devCommands: boolean;
  fullscreen: boolean;
  devtools: boolean;
}

export const SETTINGS_TEMPLATE: DesktopSettings = {
  serverUrl: '',
  anthropicApiKey: '',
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
    if (typeof o.dataDir === 'string') out.dataDir = o.dataDir;
    if (typeof o.fullscreen === 'boolean') out.fullscreen = o.fullscreen;
    if (typeof o.devCommands === 'boolean') out.devCommands = o.devCommands;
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
): LaunchConfig {
  const serverFlag = flag(argv, 'server');
  const forceLocal = flag(argv, 'local') !== undefined;
  const serverInput = forceLocal ? null
    : typeof serverFlag === 'string' ? serverFlag
    : env.FATE_SERVER_URL ?? settings.serverUrl ?? null;
  const dataFlag = flag(argv, 'data-dir');
  return {
    remoteUrl: normalizeServerUrl(serverInput),
    dataDir: (typeof dataFlag === 'string' ? dataFlag : undefined) || env.FATE_DATA_DIR || settings.dataDir || defaultDataDir,
    anthropicApiKey: (env.ANTHROPIC_API_KEY || settings.anthropicApiKey || '').trim() || null,
    devCommands: flag(argv, 'dev') !== undefined || truthy(env.FATE_DEV) || settings.devCommands === true,
    fullscreen: flag(argv, 'fullscreen') !== undefined || settings.fullscreen === true,
    devtools: flag(argv, 'devtools') !== undefined || truthy(env.FATE_DEVTOOLS),
  };
}

/** A stable, filesystem-safe session partition per server, so each server keeps its own login token. */
export function partitionFor(remoteUrl: string | null): string {
  if (!remoteUrl) return 'persist:fate-local';
  const u = new URL(remoteUrl);
  return `persist:fate-${`${u.hostname}-${u.port || (u.protocol === 'wss:' ? '443' : '80')}`.replace(/[^a-z0-9.-]/gi, '_').toLowerCase()}`;
}
