// ============================================================================
// Network edge: HTTP (health + static client build) and WebSocket at /ws.
// ============================================================================
import { unmetSpells, withoutPath } from '../net/spellPost';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import { DEFAULT_PORT, GAME_NAME, type C2S, type S2C, encode } from '@fate/shared';
import { Game, type Log, type Session } from './game';
import { loadAdapters } from './adapters';
import { JsonStore } from '../persist/store';
import { SqliteStore } from '../persist/sqliteStore';
import { StaticFiles } from './static';
import { Frame } from './frame';

export interface ServerOptions {
  port?: number;
  host?: string;
  dataDir?: string;
  persist?: boolean;
  dev?: boolean;
  log?: Log;
  staticDir?: string | null;
  staffTokens?: string[];
  /** new characters per account per UTC day; 0 = unlimited (default, or env FATE_CREATIONS_PER_DAY) */
  creationsPerDay?: number;
  /** new names in the whole world per day of the AI quota (midnight Pacific); 0 = unlimited (default, or env FATE_NAMES_PER_DAY) */
  namesPerDay?: number;
  /** 'json' (default): one file per collection, for a home server. 'sqlite': the online world. Env FATE_STORE. */
  store?: 'json' | 'sqlite';
  /**
   * Request header in which the reverse proxy reports the visitor's address (env FATE_CLIENT_IP_HEADER,
   * e.g. `fly-client-ip`). Unset: the socket's own address, because anyone can send a header.
   */
  clientIpHeader?: string;
  /** open connections allowed per address (env FATE_MAX_CONN_PER_IP, default 100) */
  maxConnectionsPerIp?: number;
  /** Called once when nobody has been connected, and nothing was going on (AI answer, clan war), for `afterMs`. */
  idle?: { afterMs: number; then: () => void };
}

export interface RunningServer {
  port: number;
  game: Game;
  http: Server;
  close(): Promise<void>;
}

const MAX_MSG_BYTES = 16 * 1024;
const MSGS_PER_SEC = 160;
/** A connection that answers no ping for this long is gone (closed laptop, lost Wi-Fi). */
const HEARTBEAT_MS = 20_000;
/** Unsent data at which a slow connection skips snapshots, and at which it is dropped. */
const CONGESTED_BYTES = 256 * 1024;
const HOPELESS_BYTES = 8 * 1024 * 1024;

export const defaultLog: Log = (scope, ...args) => {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`${ts} [${scope}]`, ...args);
};

function defaultStaticDir(): string {
  const here = fileURLToPath(new URL('.', import.meta.url));
  return resolve(here, '../../../client/dist');
}

export async function startFateServer(opts: ServerOptions = {}): Promise<RunningServer> {
  const log = opts.log ?? defaultLog;
  const dataDir = resolve(opts.dataDir ?? process.env.FATE_DATA_DIR ?? './data');
  const persist = opts.persist ?? true;
  const kind = opts.store ?? (process.env.FATE_STORE === 'sqlite' ? 'sqlite' : 'json');
  const storeLog = (...a: unknown[]) => log('store', ...a);
  const store = persist && kind === 'sqlite' ? new SqliteStore({ dir: dataDir, log: storeLog }) : new JsonStore({ dir: dataDir, persist, log: storeLog });
  const staticDir = opts.staticDir === null ? null : resolve(opts.staticDir ?? defaultStaticDir());
  const files = staticDir ? new StaticFiles(staticDir) : null;
  const ipHeader = (opts.clientIpHeader ?? process.env.FATE_CLIENT_IP_HEADER ?? '').toLowerCase();
  const maxPerIp = opts.maxConnectionsPerIp ?? (Number(process.env.FATE_MAX_CONN_PER_IP) || 100);
  const adapters = await loadAdapters(log);
  const game = new Game({ store, adapters, log, dev: opts.dev ?? false, staffTokens: opts.staffTokens, creationsPerDay: opts.creationsPerDay ?? (Number(process.env.FATE_CREATIONS_PER_DAY) || 0), namesPerDay: opts.namesPerDay ?? (Number(process.env.FATE_NAMES_PER_DAY) || 0), build: files?.buildId() });
  await game.init();
  game.start();

  const http = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/health' || path === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, version: '0.1.0', online: game.online.size, tick: game.tickStats, adapters: adapters.status(), ai: game.ai.online }));
      return;
    }
    try {
      if (files && (req.method === 'GET' || req.method === 'HEAD') && files.serve(req, res)) return;
    } catch (err) {
      log('net', 'static file failed', err);
      if (res.headersSent) { res.destroy(); return; }
    }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end(staticDir && existsSync(staticDir) ? 'Not found' : `${GAME_NAME} server is running. Build the client (npm run build) or use the Vite dev server on :5173.`);
  });

  const wss = new WebSocketServer({
    noServer: true, maxPayload: MAX_MSG_BYTES,
    // only the item catalogue (once per login) is large enough to be worth squeezing; snapshots go out as they are
    perMessageDeflate: { threshold: 32_768, serverNoContextTakeover: true, clientNoContextTakeover: true, concurrencyLimit: 2 },
  });
  const perIp = new Map<string, number>();
  const ipOf = (req: IncomingMessage): string => {
    const told = ipHeader ? req.headers[ipHeader] : undefined;
    // With several values, the last one was added by the proxy nearest to us.
    return (Array.isArray(told) ? told.at(-1) : told)?.split(',').at(-1)?.trim() || req.socket.remoteAddress || '?';
  };
  http.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    if ((req.url ?? '').split('?')[0] !== '/ws') { socket.destroy(); return; }
    if ((perIp.get(ipOf(req)) ?? 0) >= maxPerIp) { socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n'); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  const alive = new WeakSet<WebSocket>();
  const heartbeat = setInterval(() => {
    for (const c of wss.clients) {
      if (!alive.delete(c) || c.bufferedAmount > HOPELESS_BYTES) c.terminate(); else c.ping();
    }
  }, HEARTBEAT_MS);

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const ip = ipOf(req);
    perIp.set(ip, (perIp.get(ip) ?? 0) + 1);
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    let budget = MSGS_PER_SEC;
    let windowStart = Date.now();
    const met = new Set<string>();
    const session: Session = {
      id: randomBytes(6).toString('hex'), ip, creating: false,
      send: (msg: S2C) => { session.meet?.(msg); session.sendFrame(new Frame(encode(withoutPath(msg)))); },
      meet: (msg: S2C) => { const list = unmetSpells(msg, met); if (list.length) session.sendFrame(new Frame(encode({ t: 'spells', list }))); },
      sendFrame: (frame: Frame) => { if (ws.readyState === WebSocket.OPEN) ws.send(session.packed ? frame.packed() : frame.raw); },
      congested: () => ws.bufferedAmount > CONGESTED_BYTES,
      close: (code, reason) => { try { ws.close(code, reason); } catch { /* already closed */ } },
    };
    game.connect(session);
    ws.on('message', (data: RawData) => {
      const now = Date.now();
      if (now - windowStart >= 1000) { windowStart = now; budget = MSGS_PER_SEC; }
      if (--budget < 0) return;
      let msg: C2S;
      try { msg = JSON.parse(data.toString()) as C2S; } catch { return; }
      void game.handle(session, msg);
    });
    ws.on('close', () => {
      const left = (perIp.get(ip) ?? 1) - 1;
      if (left > 0) perIp.set(ip, left); else perIp.delete(ip);
      game.disconnect(session);
    });
    ws.on('error', () => game.disconnect(session));
  });

  let quietSince = performance.now();
  const idle = opts.idle;
  const idleTimer = idle && setInterval(() => {
    if (wss.clients.size > 0 || game.busy()) { quietSince = performance.now(); return; }
    if (performance.now() - quietSince < idle.afterMs) return;
    clearInterval(idleTimer);
    idle.then();
  }, Math.min(1000, idle.afterMs / 4));

  const port = await new Promise<number>((res, rej) => {
    http.once('error', rej);
    http.listen(opts.port ?? DEFAULT_PORT, opts.host ?? '0.0.0.0', () => {
      const addr = http.address();
      res(typeof addr === 'object' && addr ? addr.port : opts.port ?? DEFAULT_PORT);
    });
  });
  log('net', `Fate server listening on :${port} (ws path /ws, data ${opts.persist === false ? 'in-memory' : dataDir})`);

  return {
    port, game, http,
    close: async () => {
      clearInterval(heartbeat);
      clearInterval(idleTimer);
      game.stop();
      for (const c of wss.clients) c.terminate();
      await new Promise<void>((r) => wss.close(() => r()));
      http.closeAllConnections();
      await new Promise<void>((r) => http.close(() => r()));
      // Leaving the world saved the last players once more.
      if (store instanceof SqliteStore) store.close(); else store.flush();
    },
  };
}
