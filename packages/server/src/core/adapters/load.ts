import { fileURLToPath } from 'node:url';
// Dynamic, failure-tolerant module loading for code owned by other teams.
// Specifiers are kept out of TypeScript's static resolution so the server
// typechecks and runs even while a sibling package is still being written.

export interface LoadResult<T> { mod: T | null; from?: string; error?: string }

/** True only when the module itself is missing (not one of its own imports). */
function isNotFound(err: unknown, spec: string): boolean {
  const e = err as { code?: string; message?: string } | null;
  if (!e || !(e.code === 'ERR_MODULE_NOT_FOUND' || e.code === 'MODULE_NOT_FOUND' || /Cannot find (module|package)/i.test(e.message ?? ''))) return false;
  const missing = /'([^']+)'/.exec(e.message ?? '')?.[1] ?? '';
  const target = spec.startsWith('file:') ? fileURLToPath(spec) : spec;
  return missing === target || missing.includes(`${target}/`) || missing === target.replace(/\.ts$/, '');
}

/**
 * Modules linked statically into a single-file build (the desktop app bundles the
 * server with esbuild, where file-URL dynamic imports cannot be resolved). Keys are
 * package names ('@fate/name-engine') or paths relative to packages/server/src
 * ('content/items.ts'), matched against the specifiers passed to tryImport.
 */
const BUNDLED = new Map<string, unknown>();
export function registerBundledModules(mods: Record<string, unknown>): void {
  for (const [key, mod] of Object.entries(mods)) BUNDLED.set(key.replace(/\\/g, '/'), mod);
}
function bundled(spec: string): unknown {
  if (BUNDLED.size === 0) return undefined;
  if (BUNDLED.has(spec)) return BUNDLED.get(spec);
  const path = spec.replace(/\\/g, '/');
  for (const [key, mod] of BUNDLED) if (path.endsWith(`/${key}`)) return mod;
  return undefined;
}

/** Try each specifier in order; returns the first module that loads. */
export async function tryImport<T>(specifiers: string[], log?: (...a: unknown[]) => void): Promise<LoadResult<T>> {
  let lastError: string | undefined;
  for (const spec of specifiers) {
    const linked = bundled(spec);
    if (linked) return { mod: linked as T, from: `bundled:${spec}` };
    try {
      const mod = (await import(/* @vite-ignore */ spec)) as T;
      return { mod, from: spec };
    } catch (err) {
      if (!isNotFound(err, spec)) {
        lastError = err instanceof Error ? `${err.message}` : String(err);
        log?.('adapters', `module ${spec} failed to load: ${lastError}`);
      }
    }
  }
  return { mod: null, error: lastError };
}

/** Resolve a path relative to packages/server/src. */
export function srcUrl(rel: string): string {
  return new URL(`../../${rel}`, import.meta.url).href;
}

/** Race a promise against a timeout; resolves null on timeout or rejection. */
export async function withTimeout<T>(p: Promise<T> | T, ms: number): Promise<T | null> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      Promise.resolve(p).catch(() => null),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function fnOf<F>(mod: unknown, name: string): F | undefined {
  const v = (mod as Record<string, unknown> | null)?.[name];
  return typeof v === 'function' ? (v as F) : undefined;
}
