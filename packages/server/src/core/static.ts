// Serves the built web client from memory: gzip once, long caching for hashed assets.
import { existsSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.webp': 'image/webp', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8',
};
const COMPRESSIBLE = /^(text\/|application\/json|image\/svg)/;

interface Entry { mtimeMs: number; body: Buffer; gzip: Buffer | null; type: string }

export class StaticFiles {
  private readonly cache = new Map<string, Entry>();
  constructor(private readonly root: string) {}

  /** Short id of the client build (index.html names every hashed asset), or undefined without a build. */
  buildId(): string | undefined {
    const index = join(this.root, 'index.html');
    return existsSync(index) ? createHash('sha256').update(readFileSync(index)).digest('hex').slice(0, 12) : undefined;
  }

  /** False when there is nothing to serve at this address. */
  serve(req: IncomingMessage, res: ServerResponse): boolean {
    let rel: string;
    try { rel = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname); } catch { return false; }
    if (rel.includes('\0')) return false;
    if (rel.endsWith('/')) rel += 'index.html';
    let file = normalize(join(this.root, rel));
    if (!file.startsWith(this.root + sep)) return false;
    if (!existsSync(file) || !statSync(file).isFile()) {
      if (extname(rel)) return false;
      file = join(this.root, 'index.html'); // SPA fallback
      if (!existsSync(file)) return false;
    }
    const e = this.load(file);
    const gzip = e.gzip && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
    const body = gzip ? e.gzip! : e.body;
    const hashed = file.startsWith(join(this.root, 'assets') + sep);
    res.writeHead(200, {
      'content-type': e.type,
      'content-length': body.length,
      'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
      ...(e.gzip ? { vary: 'accept-encoding' } : {}),
      ...(gzip ? { 'content-encoding': 'gzip' } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  }

  private load(file: string): Entry {
    const { mtimeMs } = statSync(file);
    const hit = this.cache.get(file);
    if (hit && hit.mtimeMs === mtimeMs) return hit;
    const body = readFileSync(file);
    const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
    const e: Entry = { mtimeMs, body, type, gzip: COMPRESSIBLE.test(type) && body.length > 1024 ? gzipSync(body) : null };
    this.cache.set(file, e);
    return e;
  }
}
