// ============================================================================
// Optional sibling modules (art / ui / fx / audio / name-engine).
// Other teams build these in parallel; any of them may be missing, partial or
// throw at import time. They are discovered with a lazy import.meta.glob (a
// missing file simply yields no entry) and validated by shape. Anything that
// fails falls back to the placeholder implementations in ./fallbacks so the
// client always runs.
// ============================================================================
import type { SpellFoe } from '@fate/shared';
import type { NameGenome } from '@fate/shared';
import type { ArtApi, AudioApi, FxApi, UiApi } from '../contracts';
import { fallbackArt } from './fallbacks/art';
import { fallbackAudio } from './fallbacks/audio';
import { createFallbackFx } from './fallbacks/fx';
import { fallbackUi } from './fallbacks/ui';
import { fallbackAnalyzeName } from './fallbacks/genome';
import { withLiveLooks } from './looks';

type Loader = () => Promise<unknown>;

const artMods = import.meta.glob('../art/index.ts');
const uiMods = import.meta.glob('../ui/index.ts');
const fxMods = import.meta.glob('../fx/index.ts');
const audioMods = import.meta.glob('../audio/index.ts');
const nameMods = import.meta.glob('../../../name-engine/src/index.ts');

/** Optional wiring the FX engine (T9) offers beyond FxApi. */
export interface FxExtras {
  useAudio?(audio: AudioApi | null): void;
  useArt?(art: ArtApi | null): void;
  setLocalPlayer?(id: string | null): void;
  setGroundProbe?(fn: ((x: number, y: number) => number | undefined) | null): void;
  setFoes?(fn: () => readonly SpellFoe[]): void;
  /** ≈0 during hit-stop, 1 otherwise. */
  timeScale?(): number;
}

/** Optional extras the art module (T7) offers beyond ArtApi. */
export interface ArtExtras {
  /** Companion aura sheet for ranks B/A/S (anim `${key}:aura`), drawn behind the character with ADD blend. */
  characterAuraKey?(characterKey: string): string | null;
}

export interface Modules {
  art: ArtApi;
  ui: UiApi;
  fx: FxApi;
  audio: AudioApi;
  analyzeName: (display: string) => NameGenome;
  fxExtras: FxExtras;
  artExtras: ArtExtras;
  /** Which modules are real (true) vs placeholder (false). Shown in the dev console. */
  real: Record<'art' | 'ui' | 'fx' | 'audio' | 'nameEngine', boolean>;
}

const ART_KEYS = ['ensureCharacter', 'ensureMob', 'ensureNpc', 'buildMap', 'ensureVisual', 'itemIcon', 'portrait', 'rankBadge'] as const;
const FX_KEYS = ['attach', 'playSkill', 'syncProjectiles', 'syncSummons', 'syncZones', 'damage', 'death', 'levelUp', 'rankAura', 'worldEvent', 'hitStop', 'shake', 'update'] as const;
const AUDIO_KEYS = ['unlock', 'sfx', 'music', 'leitmotif', 'setVolume', 'setListener', 'creature', 'ambience'] as const;
const UI_KEYS = ['mount', 'isTyping'] as const;

function hasMethods(v: unknown, keys: readonly string[]): boolean {
  if (!v || (typeof v !== 'object' && typeof v !== 'function')) return false;
  const o = v as Record<string, unknown>;
  return keys.every((k) => typeof o[k] === 'function');
}

/**
 * Finds an implementation in a module namespace: a ready object export
 * (default / named) or a zero-arg factory named create* / make*.
 */
function pick<T>(ns: unknown, keys: readonly string[], preferred: string[]): T | null {
  if (!ns || typeof ns !== 'object') return null;
  const mod = ns as Record<string, unknown>;
  const names = [...preferred, 'default', ...Object.keys(mod)];
  for (const name of names) {
    const v = mod[name];
    if (hasMethods(v, keys)) return v as T;
  }
  for (const name of names) {
    const v = mod[name];
    if (typeof v === 'function' && /^(create|make)/.test(name) && v.length === 0) {
      try {
        const made = (v as () => unknown)();
        if (hasMethods(made, keys)) return made as T;
      } catch (err) {
        console.warn(`[modules] factory ${name}() threw`, err);
      }
    }
  }
  return null;
}

/**
 * Wraps a real implementation so a missing or throwing method degrades to the
 * placeholder instead of breaking the frame loop. Each failure is logged once.
 * `both` methods always run on the placeholder as well (e.g. fx.attach).
 */
function guard<T extends object>(label: string, real: T, fallback: T, keys: readonly (keyof T & string)[], both: string[] = []): T {
  const out = {} as Record<string, unknown>;
  const warned = new Set<string>();
  const r = real as Record<string, unknown>;
  const f = fallback as Record<string, unknown>;
  for (const key of keys) {
    const realFn = r[key];
    const fbFn = f[key] as (...a: unknown[]) => unknown;
    if (typeof realFn !== 'function') {
      console.warn(`[modules] ${label}.${key} missing, using placeholder`);
      out[key] = fbFn.bind(fallback);
      continue;
    }
    const alsoFallback = both.includes(key);
    out[key] = (...args: unknown[]) => {
      if (alsoFallback) { try { fbFn.apply(fallback, args); } catch { /* placeholder is best-effort */ } }
      try {
        return (realFn as (...a: unknown[]) => unknown).apply(real, args);
      } catch (err) {
        if (!warned.has(key)) { warned.add(key); console.error(`[modules] ${label}.${key} threw, using placeholder`, err); }
        return alsoFallback ? undefined : fbFn.apply(fallback, args);
      }
    };
  }
  return out as T;
}

function extrasOf(fx: object): FxExtras {
  const o = fx as Record<string, unknown>;
  const out: FxExtras = {};
  for (const k of ['useAudio', 'useArt', 'setLocalPlayer', 'setGroundProbe', 'setFoes'] as const) {
    const fn = o[k];
    if (typeof fn === 'function') {
      (out as Record<string, unknown>)[k] = (...args: unknown[]) => {
        try { (fn as (...a: unknown[]) => unknown).apply(fx, args); } catch (err) { console.warn(`[modules] fx.${k} threw`, err); }
      };
    }
  }
  if (typeof (o as { timeScale?: unknown }).timeScale === 'number' || 'timeScale' in o) {
    out.timeScale = () => {
      const v = (fx as { timeScale?: unknown }).timeScale;
      return typeof v === 'number' && Number.isFinite(v) ? v : 1;
    };
  }
  return out;
}

function artExtrasOf(ns: unknown): ArtExtras {
  const fn = ns && typeof ns === 'object' ? (ns as Record<string, unknown>).characterAuraKey : undefined;
  if (typeof fn !== 'function') return {};
  return {
    characterAuraKey: (key) => {
      try { return (fn as (k: string) => string | null)(key) ?? null; } catch { return null; }
    },
  };
}

async function load(mods: Record<string, Loader>, label: string): Promise<unknown> {
  const loader = Object.values(mods)[0];
  if (!loader) return null;
  try {
    return await loader();
  } catch (err) {
    console.error(`[modules] ${label} failed to load, using placeholder`, err);
    return null;
  }
}

export async function loadModules(): Promise<Modules> {
  const [artNs, uiNs, fxNs, audioNs, nameNs] = await Promise.all([
    load(artMods, 'art'), load(uiMods, 'ui'), load(fxMods, 'fx'), load(audioMods, 'audio'), load(nameMods, 'name-engine'),
  ]);

  const art = pick<ArtApi>(artNs, ['ensureCharacter'], ['art', 'artApi', 'Art']);
  const ui = pick<UiApi>(uiNs, ['mount'], ['ui', 'uiApi', 'Ui', 'UI']);
  const fx = pick<FxApi>(fxNs, ['attach'], ['fx', 'fxApi', 'Fx', 'FX']);
  const audio = pick<AudioApi>(audioNs, ['sfx'], ['audio', 'audioApi', 'Audio']);
  const fxFallback = createFallbackFx();

  let analyzeName: ((display: string) => NameGenome) | null = null;
  const nameExports = nameNs as Record<string, unknown> | null;
  if (nameExports && typeof nameExports.analyzeName === 'function') {
    const real = nameExports.analyzeName as (display: string) => NameGenome;
    analyzeName = (display) => {
      try { return real(display); } catch (err) {
        console.warn('[modules] analyzeName threw, using placeholder genome', err);
        return fallbackAnalyzeName(display);
      }
    };
  }

  const modules: Modules = {
    art: art ? guard('art', art, fallbackArt, ART_KEYS) : fallbackArt,
    ui: ui ? guard('ui', ui, fallbackUi, UI_KEYS) : fallbackUi,
    // The placeholder fx is attached too, so it can stand in for any call the real one throws on.
    fx: fx ? guard('fx', fx, fxFallback, FX_KEYS, ['attach', 'update']) : fxFallback,
    audio: audio ? guard('audio', audio, fallbackAudio, AUDIO_KEYS) : fallbackAudio,
    analyzeName: withLiveLooks(analyzeName ?? fallbackAnalyzeName),
    fxExtras: fx ? extrasOf(fx) : {},
    artExtras: artExtrasOf(artNs),
    real: { art: !!art, ui: !!ui, fx: !!fx, audio: !!audio, nameEngine: !!analyzeName },
  };
  // Optional art extras pass straight through (callers already guard with safe()).
  if (art && typeof art.idleStrip === 'function') modules.art.idleStrip = art.idleStrip.bind(art);
  modules.fxExtras.useAudio?.(modules.audio);
  modules.fxExtras.useArt?.(modules.art);
  const missing = Object.entries(modules.real).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) console.info(`[fate] placeholder modules in use: ${missing.join(', ')}`);
  return modules;
}
