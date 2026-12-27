// ============================================================================
// Embedded game server for the desktop app. esbuild compiles this file (and the
// whole server + name engine + skill forge + systems) into ONE self-contained
// ESM file, `dist/server/fate-server.mjs`, so the packaged app needs neither tsx
// nor the TypeScript sources. Electron runs it as a child process with
// ELECTRON_RUN_AS_NODE=1; it also runs under plain `node` (smoke tests, headless
// hosting).
//
// Env: FATE_PORT (0 = any free port)  FATE_PORT_FALLBACK=1 (busy port → any free one)
//      FATE_HOST (127.0.0.1; the desktop app passes 0.0.0.0 for LAN play)  FATE_DATA_DIR
//      FATE_STATIC_DIR (optional client build to serve over HTTP)  FATE_DEV=1
//      FATE_STORE=sqlite  FATE_CLIENT_IP_HEADER  FATE_MAX_CONN_PER_IP (online world, see docs/online.md)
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
import * as legend from '../../server/src/systems/legend/index';
import { createServer as createNetServer } from 'node:net';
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
  'systems/legend/index.ts': legend,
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

async function shutdown(reason: string, code = 0): Promise<void> {
  if (closing) return;
  closing = true;
  defaultLog('desktop', `${reason}: saving and shutting down`);
  const hardStop = setTimeout(() => process.exit(code), 8000);
  hardStop.unref();
  try { await server?.close(); } catch (err) { console.error('[desktop] close failed', err); }
  process.exit(code);
}

async function main(): Promise<void> {
  let port = Number(process.env.FATE_PORT ?? 0);
  // FATE_PORT_FALLBACK=1: if the fixed LAN port is taken (another app), take any free one.
  if (port !== 0 && process.env.FATE_PORT_FALLBACK === '1' && !(await portFree(port, process.env.FATE_HOST || '127.0.0.1'))) {
    defaultLog('desktop', `port ${port} is busy, using a free port`);
    port = 0;
  }
  server = await start(port);
  tell({ type: 'ready', port: server.port });
}

function portFree(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createNetServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, host, () => probe.close(() => resolve(true)));
  });
}

function start(port: number): Promise<RunningServer> {
  // Online only: with nobody there, save and exit. The host starts it again for the next visitor.
  const sleepMin = Number(process.env.FATE_SLEEP_AFTER_MIN) || 0;
  const staticDir = process.env.FATE_STATIC_DIR;
  return startFateServer({
    port,
    host: process.env.FATE_HOST || '127.0.0.1',
    dataDir: process.env.FATE_DATA_DIR,
    staticDir: staticDir ? staticDir : null,
    dev: process.env.FATE_DEV === '1',
    ...(sleepMin > 0 ? { idle: { afterMs: sleepMin * 60_000, then: () => void shutdown('nobody is here, going to sleep') } } : {}),
    staffTokens: (process.env.FATE_STAFF_TOKENS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  });
}

process.on('message', (msg: ParentMessage) => {
  if (msg?.type === 'shutdown') void shutdown('shutdown requested');
});
// The parent died without asking (crash, task manager): save and leave.
process.on('disconnect', () => void shutdown('parent disconnected'));
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
// A bug nobody caught: save everyone and exit with an error, so the host starts a fresh server.
process.on('uncaughtException', (err) => {
  console.error('[fate] uncaught exception', err);
  void shutdown('crash', 1);
});

main().catch((err: unknown) => {
  tell({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
