// Fate server entry point.  `npm run dev:server`
//   PORT (2567)  FATE_DATA_DIR (./data)  FATE_DEV=1 (dev commands)  GEMINI_API_KEY / GROQ_API_KEY / ANTHROPIC_API_KEY … (live AI, see ai/providers.ts)
//   FATE_STAFF_TOKENS=tok1,tok2 (verified staff accounts)
//   FATE_CREATIONS_PER_DAY=N (new characters per account per day; unset/0 = unlimited)
import { DEFAULT_PORT } from '@fate/shared';
import { startFateServer, defaultLog } from './core/server';

export { startFateServer } from './core/server';
export type { RunningServer, ServerOptions } from './core/server';

async function main(): Promise<void> {
  const server = await startFateServer({
    port: Number(process.env.PORT) || DEFAULT_PORT,
    dev: process.env.FATE_DEV === '1' || process.env.NODE_ENV === 'development',
    staffTokens: (process.env.FATE_STAFF_TOKENS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  });
  let closing = false;
  const shutdown = async (sig: string) => {
    if (closing) return;
    closing = true;
    defaultLog('net', `${sig}: saving and shutting down`);
    await server.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

const isMain = (() => {
  const entry = process.argv[1] ?? '';
  return /packages[\\/]server[\\/]src[\\/]index\.ts$/.test(entry) || entry.endsWith('/server/src/index.ts');
})();
if (isMain) {
  main().catch((err) => {
    console.error('[fate] failed to start', err);
    process.exit(1);
  });
}
