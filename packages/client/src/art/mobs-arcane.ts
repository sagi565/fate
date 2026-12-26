// Creature rigs: skeleton, spider, beetle, automaton, watcher, mimic. Same kit as mobs.ts (local units, feet at y = 0, facing +x).
// SCAFFOLD: every painter below is a placeholder blob.
import type { Palette } from '@fate/shared';
import { eyePair, type MobKit, type MP, type ShapeFn } from './mobs';

export type ArcaneShape = 'skeleton' | 'spider' | 'beetle' | 'automaton' | 'watcher' | 'mimic';

export const ARCANE_SIZE: Record<ArcaneShape, [number, number]> = {
  skeleton: [44, 56], spider: [56, 38], beetle: [48, 38], automaton: [48, 58], watcher: [46, 50], mimic: [46, 42],
};

export const ARCANE_PAL: Record<ArcaneShape, Partial<Palette>> = {
  skeleton: { primary: '#ece4d0', secondary: '#6a5a7a', accent: '#3a3048', glow: '#a0f080' },
  spider: { primary: '#4a3a5a', secondary: '#8a5a9a', accent: '#c8ff70', glow: '#d070ff' },
  beetle: { primary: '#5a7ad8', secondary: '#2a2a4a', accent: '#e8d070', glow: '#90f0ff' },
  automaton: { primary: '#c89048', secondary: '#6a5040', accent: '#5ad0c0', glow: '#ffd070' },
  watcher: { primary: '#7a5aa8', secondary: '#e8d8f0', accent: '#f0c050', glow: '#c090ff' },
  mimic: { primary: '#8a5a34', secondary: '#d8a848', accent: '#6a2a4a', glow: '#ff70a0' },
};

function blob(K: MobKit, P: MP) {
  K.r.ellipse(0, -10, 12, 10, K.m.prim, { g: 1 });
  eyePair(K, P, 0, -11, 6, 1.6, 2.1, { skin: K.m.prim });
}

export const ARCANE_SHAPES: Record<ArcaneShape, ShapeFn> = {
  skeleton: blob, spider: blob, beetle: blob, automaton: blob, watcher: blob, mimic: blob,
};
