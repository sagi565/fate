// ---------------------------------------------------------------------------
// Design v2: resolves the full AppearanceStyle for a look. The name engine
// fills `appearance.style` for new genomes; older or partial looks (NPCs,
// stored characters) get a deterministic default from the seed + archetype
// cues already present in the appearance. Shared by the sprite renderer and
// the portrait painter, so both always agree.
// ---------------------------------------------------------------------------
import type { Appearance, AppearanceStyle, Palette } from '@fate/shared';
import { HATS3, HELMETS3, EARS3 } from '@fate/shared';
import { rng } from '../core/rng';

export type FullStyle = AppearanceStyle & Required<Pick<AppearanceStyle, 'brows' | 'mark' | 'facialHair' | 'sleeves' | 'collar' | 'emblem' | 'wrists' | 'feet' | 'stance'>>;

type HeadVariant = NonNullable<AppearanceStyle['headVariant']>;
/** Which headVariants belong to which headwear slot (first = the default look). */
export const HEAD_VARIANTS: Partial<Record<Appearance['headwear'], readonly HeadVariant[]>> = {
  headband: ['cloth-band', 'sweatband', 'bandana', 'plate-band'],
  hat: ['wizard', 'top', 'cap', 'beret', 'tricorn', 'witch', 'wide', 'beanie', 'chef', 'fedora'],
  crown: ['spiked', 'circlet', 'laurel'],
  helmet: ['visor', 'winged', 'horned', 'open'],
  horns: ['curled', 'antlers', 'straight', 'small'],
  ears: ['cat', 'fox', 'wolf', 'rabbit', 'bear', 'mouse'],
};

/** Design v3 variants: drawn when asked for, never picked by default. */
const WEAR: Partial<Record<Appearance['headwear'], readonly string[]>> = { hat: HATS3, helmet: HELMETS3, ears: EARS3 };

/** The headVariant to draw for this look: the stored one if it fits the headwear slot, else a stable default. */
export function headVariantOf(app: Appearance, seed: number): HeadVariant | undefined {
  const list = HEAD_VARIANTS[app.headwear];
  if (!list) return undefined;
  const v = app.style?.headVariant;
  if (v && (list.includes(v) || WEAR[app.headwear]?.includes(v))) return v;
  if (app.headwear === 'hat' && app.outfit === 'robe') return seed % 3 === 0 ? 'witch' : 'wizard';
  if (app.headwear === 'hat' && app.outfit === 'apron') return 'chef';
  if (app.headwear === 'headband') return 'cloth-band'; // the metal plate only when asked for
  return list[(seed >>> 5) % list.length];
}

function pick<T>(R: () => number, xs: readonly T[]): T { return xs[Math.floor(R() * xs.length) % xs.length]; }

/** Stance of a look: the stored one, else derived from outfit / accessory cues. */
export function defaultStance(app: Appearance): AppearanceStyle['stance'] {
  if (app.style?.stance) return app.style.stance;
  const o = app.outfit;
  return o === 'gi' ? 'martial' : o === 'armor' ? 'heavy' : o === 'robe' ? 'arcane' : o === 'jersey' ? 'athletic'
    : o === 'fur' ? 'feral' : app.accessory === 'mask' ? 'sneaky' : app.headwear === 'crown' ? 'regal' : 'casual';
}

export function resolveStyle(app: Appearance, palette: Palette, seed: number): FullStyle {
  const R = rng(seed ^ 0x5f17e);
  const s = app.style;
  const o = app.outfit;
  const stance = defaultStance(app);
  const base: FullStyle = {
    brows: pick(R, ['soft', 'sharp', 'thick', 'angled', 'thin'] as const),
    mark: 'none',
    facialHair: 'none',
    sleeves: o === 'gi' || o === 'vest' || o === 'jersey' ? 'short' : o === 'armor' || o === 'robe' || o === 'cloak' ? 'long' : pick(R, ['short', 'long'] as const),
    collar: o === 'fur' ? 'fur' : o === 'armor' ? 'mantle' : o === 'robe' || o === 'cloak' ? 'high' : o === 'gi' ? 'v' : 'round',
    emblem: 'none',
    wrists: o === 'gi' ? 'wraps' : o === 'armor' ? 'bracers' : 'none',
    feet: o === 'armor' ? 'greaves' : o === 'jersey' ? 'cleats' : o === 'gi' ? (R() < 0.6 ? 'boots' : 'sandals') : o === 'fur' ? 'barefoot' : o === 'dress' ? 'shoes' : 'boots',
    stance,
    hairFx: 'none',
    trim: palette.accent,
  };
  const out = { ...base, ...Object.fromEntries(Object.entries(s ?? {}).filter(([, v]) => v !== undefined && v !== null)) } as FullStyle;
  // keep the fallback chain total: a missing / mismatched head variant gets a stable default
  out.headVariant = headVariantOf(app, seed);
  return out;
}
