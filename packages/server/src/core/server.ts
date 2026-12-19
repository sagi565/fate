// ============================================================================
// Network edge: HTTP (health + static client build) and WebSocket at /ws.
// ============================================================================
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import { DEFAULT_PORT, type C2S, type S2C, encode } from '@fate/shared';
import { Game, type Log, type Session } from './game';
import { loadAdapters } from './adapters';
import { JsonStore } from '../persist/store';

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
}

export interface RunningServer {
  port: number;
  game: Game;
  http: Server;
  close(): Promise<void>;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.webp': 'image/webp', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8',
};

const MAX_MSG_BYTES = 16 * 1024;
const MSGS_PER_SEC = 160;

export const defaultLog: Log = (scope, ...args) => {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`${ts} [${scope}]`, ...args);
};

function defaultStaticDir(): string {
  const here = fileURLToPath(new URL('.', import.meta.url));
  return resolve(here, '../../../client/dist');
}

function serveStatic(root: string, req: IncomingMessage, res: ServerResponse): boolean {
  const url = new URL(req.url ?? '/', 'http://x');
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(root, rel));
  if (!file.startsWith(root + sep) && file !== root) return false;
  let target = file;
  if (!existsSync(target) || !statSync(target).isFile()) {
    if (extname(rel)) return false;
    target = join(root, 'index.html'); // SPA fallback
    if (!existsSync(target)) return false;
  }
  res.writeHead(200, {
    'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': target.endsWith('index.html') ? 'no-cache' : 'public, max-age=3600',
  });
  res.end(readFileSync(target));
  return true;
}

export async function startFateServer(opts: ServerOptions = {}): Promise<RunningServer> {
  const log = opts.log ?? defaultLog;
  const dataDir = resolve(opts.dataDir ?? process.env.FATE_DATA_DIR ?? './data');
  const store = new JsonStore({ dir: dataDir, persist: opts.persist ?? true, log: (...a) => log('store', ...a) });
  const adapters = await loadAdapters(log);
  const game = new Game({ store, adapters, log, dev: opts.dev ?? false, staffTokens: opts.staffTokens, creationsPerDay: opts.creationsPerDay ?? (Number(process.env.FATE_CREATIONS_PER_DAY) || 0) });
  await game.init();
  game.start();

  const staticDir = opts.staticDir === null ? null : resolve(opts.staticDir ?? defaultStaticDir());
  const http = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/health' || path === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, version: '0.1.0', online: game.online.size, tick: game.tickStats, adapters: adapters.status(), ai: game.ai.online }));
      return;
    }
    if (staticDir && existsSync(staticDir) && (req.method === 'GET' || req.method === 'HEAD') && serveStatic(staticDir, req, res)) return;
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end(staticDir && existsSync(staticDir) ? 'Not found' : 'Fate server is running. Build the client (npm run build) or use the Vite dev server on :5173.');
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MSG_BYTES });
  http.on('upgrade', (req, socket, head) => {
    if ((req.url ?? '').split('?')[0] !== '/ws') { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const ip = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ?? req.socket.remoteAddress ?? '?';
    let budget = MSGS_PER_SEC;
    let windowStart = Date.now();
    const session: Session = {
      id: randomBytes(6).toString('hex'), ip, creating: false,
      send: (msg: S2C) => { if (ws.readyState === WebSocket.OPEN) ws.send(encode(msg)); },
      sendRaw: (raw: string) => { if (ws.readyState === WebSocket.OPEN) ws.send(raw); },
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
    ws.on('close', () => game.disconnect(session));
    ws.on('error', () => game.disconnect(session));
  });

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
      game.stop();
      for (const c of wss.clients) c.terminate();
      await new Promise<void>((r) => wss.close(() => r()));
      await new Promise<void>((r) => http.close(() => r()));
    },
  };
}
