// ============================================================================
// Embedded game server for the desktop app. esbuild compiles this file (and the
// whole server + name engine + skill forge + systems) into ONE self-contained
// ESM file, `dist/server/fate-server.mjs`, so the packaged app needs neither tsx
// nor the TypeScript sources. Electron runs it as a child process with
// ELECTRON_RUN_AS_NODE=1; it also runs under plain `node` (smoke tests, headless
// hosting).
//
// Env: FATE_PORT (0 = any free port)  FATE_HOST (127.0.0.1)  FATE_DATA_DIR
//      FATE_STATIC_DIR (optional client build to serve over HTTP)  FATE_DEV=1
//      FATE_STAFF_TOKENS  GEMINI_API_KEY / GROQ_API_KEY / … (see server/src/ai/providers.ts)
//
// Protocol with the parent (IPC, when forked):
//   child  → parent  { type: 'ready', port } | { type: 'error', message }
//   parent → child   { type: 'shutdown' }   (saves everything, then exits 0)
// Without IPC it prints `FATE_SERVER_READY <port>` on stdout instead.
// ============================================================================
import * as nameEngine from '@fate/name-engine';
import * as skillForge from '@fate/skill-forge';
import * as items from '../../server/src/content/items';
import * as shops from '../../server/src/content/shops';
import * as ai from '../../server/src/ai/index';
import * as social from '../../server/src/systems/social/index';
import * as events from '../../server/src/systems/events/index';
import * as quests from '../../server/src/systems/quests/index';
import { registerBundledModules } from '../../server/src/core/adapters/load';
import { startFateServer, defaultLog, type RunningServer } from '../../server/src/core/server';

registerBundledModules({
  '@fate/name-engine': nameEngine,
  '@fate/skill-forge': skillForge,
  'content/items.ts': items,
  'content/shops.ts': shops,
  'ai/index.ts': ai,
  'systems/social/index.ts': social,
  'systems/events/index.ts': events,
  'systems/quests/index.ts': quests,
});

type ParentMessage = { type: 'shutdown' };
type ChildMessage = { type: 'ready'; port: number } | { type: 'error'; message: string };

const tell = (msg: ChildMessage): void => {
  if (process.send) process.send(msg);
  else if (msg.type === 'ready') console.log(`FATE_SERVER_READY ${msg.port}`);
  else console.error(`FATE_SERVER_ERROR ${msg.message}`);
};

let server: RunningServer | null = null;
let closing = false;

async function shutdown(reason: string): Promise<void> {
  if (closing) return;
  closing = true;
  defaultLog('desktop', `${reason}: saving and shutting down`);
  const hardStop = setTimeout(() => process.exit(0), 8000);
  hardStop.unref();
  try { await server?.close(); } catch (err) { console.error('[desktop] close failed', err); }
  process.exit(0);
}

async function main(): Promise<void> {
  const staticDir = process.env.FATE_STATIC_DIR;
  server = await startFateServer({
    port: Number(process.env.FATE_PORT ?? 0),
    host: process.env.FATE_HOST || '127.0.0.1',
    dataDir: process.env.FATE_DATA_DIR,
    staticDir: staticDir ? staticDir : null,
    dev: process.env.FATE_DEV === '1',
    staffTokens: (process.env.FATE_STAFF_TOKENS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  });
  tell({ type: 'ready', port: server.port });
}

process.on('message', (msg: ParentMessage) => {
  if (msg?.type === 'shutdown') void shutdown('shutdown requested');
});
// The parent died without asking (crash, task manager): save and leave.
process.on('disconnect', () => void shutdown('parent disconnected'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

main().catch((err: unknown) => {
  tell({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
