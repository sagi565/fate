// Creature rigs: skeleton, spider, beetle, automaton, watcher, mimic. Same kit as mobs.ts (local units, feet at y = 0, facing +x).
// One file per rig in ./arcane; mobs sharing a rig branch on K.id for their own bodies and gear.
import type { Palette } from '@fate/shared';
import type { ShapeFn } from './mobs';
import { automaton } from './arcane/automaton';
import { beetle } from './arcane/beetle';
import { mimic } from './arcane/mimic';
import { skeleton } from './arcane/skeleton';
import { spider } from './arcane/spider';
import { watcher } from './arcane/watcher';

export type ArcaneShape = 'skeleton' | 'spider' | 'beetle' | 'automaton' | 'watcher' | 'mimic';

export const ARCANE_SIZE: Record<ArcaneShape, [number, number]> = {
  skeleton: [80, 60], spider: [86, 64], beetle: [80, 52], automaton: [100, 68], watcher: [88, 66], mimic: [92, 58],
};

export const ARCANE_PAL: Record<ArcaneShape, Partial<Palette>> = {
  skeleton: { primary: '#ece4d0', secondary: '#6a5a7a', accent: '#3a3048', glow: '#a0f080' },
  spider: { primary: '#4a3a5a', secondary: '#8a5a9a', accent: '#c8ff70', glow: '#d070ff' },
  beetle: { primary: '#5a7ad8', secondary: '#2a2a4a', accent: '#e8d070', glow: '#90f0ff' },
  automaton: { primary: '#c89048', secondary: '#6a5040', accent: '#5ad0c0', glow: '#ffd070' },
  watcher: { primary: '#7a5aa8', secondary: '#e8d8f0', accent: '#f0c050', glow: '#c090ff' },
  mimic: { primary: '#8a5a34', secondary: '#d8a848', accent: '#6a2a4a', glow: '#ff70a0' },
};

export const ARCANE_SHAPES: Record<ArcaneShape, ShapeFn> = { skeleton, spider, beetle, automaton, watcher, mimic };
