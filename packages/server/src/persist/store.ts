// ============================================================================
// JsonStore — a tiny durable key/value store. One JSON file per collection in
// the data directory. Reads are served from memory; writes mark the collection
// dirty and are flushed (debounced) with an atomic write: temp file + rename,
// so a crash mid-write never corrupts the previous snapshot.
// ============================================================================
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { KeyValueStore } from '../core/system';

export interface JsonStoreOptions {
  dir: string;
  /** debounce window for flushes (ms) */
  debounceMs?: number;
  /** if false, nothing touches the disk (tests) */
  persist?: boolean;
  log?: (...args: unknown[]) => void;
}

const SAFE = /^[a-z0-9_-]+$/i;

export class JsonStore implements KeyValueStore {
  private readonly data = new Map<string, Map<string, unknown>>();
  private readonly dirty = new Set<string>();
  private timer: NodeJS.Timeout | null = null;
  private readonly dir: string;
  private readonly debounceMs: number;
  private readonly persist: boolean;
  private readonly log: (...args: unknown[]) => void;

  constructor(opts: JsonStoreOptions) {
    this.dir = opts.dir;
    this.debounceMs = opts.debounceMs ?? 1500;
    this.persist = opts.persist ?? true;
    this.log = opts.log ?? (() => {});
    if (this.persist) this.loadAll();
  }

  get<T>(collection: string, key: string): T | undefined {
    return this.col(collection).get(key) as T | undefined;
  }

  set<T>(collection: string, key: string, value: T): void {
    this.col(collection).set(key, value);
    this.markDirty(collection);
  }

  delete(collection: string, key: string): void {
    if (this.col(collection).delete(key)) this.markDirty(collection);
  }

  all<T>(collection: string): T[] {
    return [...this.col(collection).values()] as T[];
  }

  keys(collection: string): string[] {
    return [...this.col(collection).keys()];
  }

  /** Mark a collection dirty after mutating one of its values in place. */
  touch(collection: string): void { this.markDirty(collection); }

  /** Write every dirty collection now (synchronously). */
  flush(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (!this.persist) { this.dirty.clear(); return; }
    if (this.dirty.size === 0) return;
    mkdirSync(this.dir, { recursive: true });
    for (const name of this.dirty) {
      const file = join(this.dir, `${name}.json`);
      const tmp = `${file}.${process.pid}.tmp`;
      const obj = Object.fromEntries(this.col(name));
      try {
        writeFileSync(tmp, JSON.stringify(obj));
        renameSync(tmp, file);
      } catch (err) {
        this.log('store', `failed to write ${name}`, err);
        continue;
      }
    }
    this.dirty.clear();
  }

  private col(name: string): Map<string, unknown> {
    if (!SAFE.test(name)) throw new Error(`invalid collection name: ${name}`);
    let c = this.data.get(name);
    if (!c) { c = new Map(); this.data.set(name, c); }
    return c;
  }

  private markDirty(collection: string): void {
    this.dirty.add(collection);
    if (!this.persist || this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, this.debounceMs);
    this.timer.unref?.();
  }

  private loadAll(): void {
    if (!existsSync(this.dir)) return;
    for (const f of readdirSync(this.dir)) {
      if (!f.endsWith('.json')) continue;
      const name = f.slice(0, -5);
      if (!SAFE.test(name)) continue;
      try {
        const obj = JSON.parse(readFileSync(join(this.dir, f), 'utf8')) as Record<string, unknown>;
        this.data.set(name, new Map(Object.entries(obj)));
      } catch (err) {
        this.log('store', `could not read ${f}; starting that collection empty`, err);
      }
    }
  }
}
