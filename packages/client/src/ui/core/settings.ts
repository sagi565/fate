// Persistent UI/audio settings.
export interface UiSettings { master: number; music: number; sfx: number; scale: 0 | 1 | 2 | 3 | 4; chatFade: boolean }
const KEY = 'fate.settings';
const DEFAULTS: UiSettings = { master: 0.8, music: 0.6, sfx: 0.8, scale: 0, chatFade: true };
let cur: UiSettings = load();
const subs = new Set<(s: UiSettings) => void>();
function load(): UiSettings { try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<UiSettings>) }; } catch { return { ...DEFAULTS }; } }
export const settings = {
  get: () => cur,
  set(p: Partial<UiSettings>) { cur = { ...cur, ...p }; try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* private mode */ } subs.forEach((f) => f(cur)); },
  subscribe(f: (s: UiSettings) => void) { subs.add(f); return () => subs.delete(f); },
};
