// Saves live in a folder named after the game. After a rename the first start copies the old
// folder (characters, settings, login tokens) to the new name. The old folder is never changed.
import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/** Rebuilt by itself, or held open by a running copy of the old game. */
const SKIP = new Set([
  'logs', 'cache', 'code cache', 'gpucache', 'dawncache', 'dawngraphitecache', 'dawnwebgpucache', 'shadercache', 'grshadercache',
  'crashpad', 'lock', 'lockfile', 'singletonlock', 'singletoncookie', 'singletonsocket',
]);
const isUsed = (dir: string): boolean => existsSync(join(dir, 'settings.json')) || existsSync(join(dir, 'data'));

/**
 * The folder to run in: `<appData>/<name>`, filled from the newest former folder when it is new.
 * If the copy fails, the old folder itself, so nobody ever starts without their characters.
 */
export function carryOver(appData: string, name: string, formerNames: readonly string[]): string {
  const dir = join(appData, name);
  if (isUsed(dir)) return dir;
  const old = formerNames.filter((n) => n !== name).map((n) => join(appData, n)).find(isUsed);
  if (!old) { mkdirSync(dir, { recursive: true }); return dir; }
  const part = join(dirname(dir), `${basename(dir)}.copying`);
  try {
    rmSync(part, { recursive: true, force: true });
    cpSync(old, part, { recursive: true, filter: (src) => src === old || !SKIP.has(basename(src).toLowerCase()) });
    // complete first, then visible under the real name: a crash half way never looks like a finished copy
    if (existsSync(dir)) cpSync(part, dir, { recursive: true }); else renameSync(part, dir);
    rmSync(part, { recursive: true, force: true });
    return dir;
  } catch {
    return old;
  }
}
