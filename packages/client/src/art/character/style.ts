// ---------------------------------------------------------------------------
// Design v2: resolves the full AppearanceStyle for a look. The name engine
// fills `appearance.style` for new genomes; older or partial looks (NPCs,
// stored characters) get a deterministic default from the seed + archetype
// cues already present in the appearance. Shared by the sprite renderer and
// the portrait painter, so both always agree.
// ---------------------------------------------------------------------------
import type { Appearance, AppearanceStyle, Palette } from '@fate/shared';
import { rng } from '../core/rng';

export type FullStyle = AppearanceStyle & Required<Pick<AppearanceStyle, 'brows' | 'mark' | 'facialHair' | 'sleeves' | 'collar' | 'emblem' | 'wrists' | 'feet' | 'stance'>>;

function pick<T>(R: () => number, xs: readonly T[]): T { return xs[Math.floor(R() * xs.length) % xs.length]; }

export function resolveStyle(app: Appearance, palette: Palette, seed: number): FullStyle {
  const R = rng(seed ^ 0x5f17e);
  const s = app.style;
  const o = app.outfit;
  const stance: AppearanceStyle['stance'] =
    o === 'gi' ? 'martial' : o === 'armor' ? 'heavy' : o === 'robe' ? 'arcane' : o === 'jersey' ? 'athletic'
      : o === 'fur' ? 'feral' : app.accessory === 'mask' ? 'sneaky' : app.headwear === 'crown' ? 'regal' : 'casual';
  const base: FullStyle = {
    brows: pick(R, ['soft', 'sharp', 'thick', 'angled', 'thin'] as const),
    mark: 'none',
    facialHair: 'none',
    sleeves: o === 'gi' || o === 'vest' || o === 'jersey' ? 'short' : o === 'armor' || o === 'robe' || o === 'cloak' ? 'long' : pick(R, ['short', 'long'] as const),
    collar: o === 'fur' ? 'fur' : o === 'armor' ? 'mantle' : o === 'robe' || o === 'cloak' ? 'high' : o === 'gi' ? 'v' : 'round',
    emblem: 'none',
    wrists: o === 'gi' ? 'wraps' : o === 'armor' ? 'bracers' : 'none',
    feet: o === 'armor' ? 'greaves' : o === 'jersey' ? 'cleats' : o === 'gi' ? 'sandals' : 'boots',
    stance,
    hairFx: 'none',
    trim: palette.accent,
  };
  return { ...base, ...(s ?? {}) } as FullStyle;
}
