// ============================================================================
// SqliteStore — persistence for the online world. Same contract as JsonStore
// (reads from memory, debounced writes), but only the records that changed are
// written, in one transaction, so saving stays cheap with thousands of
// characters. Uses Node's built-in SQLite (Node 22.13+); nothing to install.
// A dated backup is written next to the database once a day.
// ============================================================================
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync, StatementSync } from 'node:sqlite';
import type { KeyValueStore } from '../core/system';

export interface SqliteStoreOptions {
  dir: string;
  debounceMs?: number;
  /** daily backups to keep; 0 = no backups */
  keepBackups?: number;
  log?: (...args: unknown[]) => void;
}

const BACKUP_CHECK_MS = 3600_000;

export class SqliteStore implements KeyValueStore {
  private readonly data = new Map<string, Map<string, unknown>>();
  private readonly dirty = new Map<string, Set<string>>();
  private readonly db: DatabaseSync;
  private readonly put: StatementSync;
  private readonly del: StatementSync;
  private timer: NodeJS.Timeout | null = null;
  private backupTimer: NodeJS.Timeout | null = null;
  private readonly debounceMs: number;
  private readonly keepBackups: number;
  private readonly backupDir: string;
  private readonly log: (...args: unknown[]) => void;

  constructor(opts: SqliteStoreOptions) {
    this.debounceMs = opts.debounceMs ?? 1500;
    this.keepBackups = opts.keepBackups ?? 7;
    this.backupDir = join(opts.dir, 'backups');
    this.log = opts.log ?? (() => {});
    mkdirSync(opts.dir, { recursive: true });
    // Looked up at run time: bundlers and older Nodes do not know `node:sqlite`.
    const sqlite = process.getBuiltinModule?.('node:sqlite');
    if (!sqlite) throw new Error('The SQLite store needs Node 22.13 or newer.');
    this.db = new sqlite.DatabaseSync(join(opts.dir, 'fate.db'));
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; CREATE TABLE IF NOT EXISTS kv (col TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (col, key)) WITHOUT ROWID;');
    this.put = this.db.prepare('INSERT INTO kv (col, key, value) VALUES (?, ?, ?) ON CONFLICT (col, key) DO UPDATE SET value = excluded.value');
    this.del = this.db.prepare('DELETE FROM kv WHERE col = ? AND key = ?');
    for (const r of this.db.prepare('SELECT col, key, value FROM kv').iterate() as Iterable<{ col: string; key: string; value: string }>) {
      this.col(r.col).set(r.key, JSON.parse(r.value));
    }
    if (this.keepBackups > 0) {
      this.backupTimer = setInterval(() => this.backup(), BACKUP_CHECK_MS);
      this.backupTimer.unref();
      this.backup();
    }
  }

  get<T>(collection: string, key: string): T | undefined { return this.col(collection).get(key) as T | undefined; }
  all<T>(collection: string): T[] { return [...this.col(collection).values()] as T[]; }

  set<T>(collection: string, key: string, value: T): void {
    this.col(collection).set(key, value);
    this.mark(collection, key);
  }

  delete(collection: string, key: string): void {
    if (this.col(collection).delete(key)) this.mark(collection, key);
  }

  /** Write every changed record now, all or nothing. A failed write is kept and retried. */
  flush(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (this.dirty.size === 0) return;
    try {
      this.db.exec('BEGIN');
      for (const [col, keys] of this.dirty) {
        for (const key of keys) {
          const value = this.col(col).get(key);
          if (value === undefined) this.del.run(col, key); else this.put.run(col, key, JSON.stringify(value));
        }
      }
      this.db.exec('COMMIT');
      this.dirty.clear();
    } catch (err) {
      try { this.db.exec('ROLLBACK'); } catch { /* nothing was open */ }
      this.log('write failed, will retry', err);
      this.schedule(10_000);
    }
  }

  close(): void {
    if (!this.db.isOpen) return;
    if (this.backupTimer) clearInterval(this.backupTimer);
    this.flush();
    if (this.timer) clearTimeout(this.timer);
    this.db.close();
  }

  /** Today's backup, unless it already exists; old ones are pruned. */
  private backup(): void {
    const file = join(this.backupDir, `fate-${new Date().toISOString().slice(0, 10)}.db`);
    if (existsSync(file)) return;
    try {
      mkdirSync(this.backupDir, { recursive: true });
      this.flush();
      this.db.prepare('VACUUM INTO ?').run(file);
      const old = readdirSync(this.backupDir).filter((f) => /^fate-\d{4}-\d\d-\d\d\.db$/.test(f)).sort().slice(0, -this.keepBackups);
      for (const f of old) rmSync(join(this.backupDir, f));
      this.log(`backup written: ${file}`);
    } catch (err) {
      this.log('backup failed', err);
    }
  }

  private col(name: string): Map<string, unknown> {
    let c = this.data.get(name);
    if (!c) { c = new Map(); this.data.set(name, c); }
    return c;
  }

  private mark(col: string, key: string): void {
    let keys = this.dirty.get(col);
    if (!keys) { keys = new Set(); this.dirty.set(col, keys); }
    keys.add(key);
    this.schedule(this.debounceMs);
  }

  private schedule(ms: number): void {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, ms);
    this.timer.unref();
  }
}
