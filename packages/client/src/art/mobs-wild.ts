// Creature rigs: fox, crab, bird, jelly, serpent, treant. Same kit as mobs.ts (local units, feet at y = 0, facing +x).
// SCAFFOLD: every painter below is a placeholder blob.
import type { Palette } from '@fate/shared';
import { eyePair, type MobKit, type MP, type ShapeFn } from './mobs';

export type WildShape = 'fox' | 'crab' | 'bird' | 'jelly' | 'serpent' | 'treant';

export const WILD_SIZE: Record<WildShape, [number, number]> = {
  fox: [50, 38], crab: [54, 38], bird: [52, 46], jelly: [40, 50], serpent: [62, 52], treant: [56, 66],
};

export const WILD_PAL: Record<WildShape, Partial<Palette>> = {
  fox: { primary: '#e8743a', secondary: '#fff0dc', accent: '#5a2a1e', glow: '#ffc060' },
  crab: { primary: '#e0583a', secondary: '#f8d8b0', accent: '#7a2a20', glow: '#ffb060' },
  bird: { primary: '#4a4458', secondary: '#e0a040', accent: '#2a2434', glow: '#ffd060' },
  jelly: { primary: '#78c8f0', secondary: '#c8a0f0', accent: '#ffffff', glow: '#a0f0ff' },
  serpent: { primary: '#2a9a90', secondary: '#e8e0a8', accent: '#f0a040', glow: '#80ffe0' },
  treant: { primary: '#7a5238', secondary: '#d87a2a', accent: '#f0b840', glow: '#ffd070' },
};

function blob(K: MobKit, P: MP) {
  K.r.ellipse(0, -10, 12, 10, K.m.prim, { g: 1 });
  eyePair(K, P, 0, -11, 6, 1.6, 2.1, { skin: K.m.prim });
}

export const WILD_SHAPES: Record<WildShape, ShapeFn> = {
  fox: blob, crab: blob, bird: blob, jelly: blob, serpent: blob, treant: blob,
};
