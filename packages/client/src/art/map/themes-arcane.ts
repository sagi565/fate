// Art direction for haunted, crystal, clockwork, astral, plus the silhouettes, props and
// ambient particles only these biomes use (painted here, dispatched from background/props/ambient).
import type { Theme } from './theme';
import type { LCtx } from './background';
import type { PCtx } from './props';
import type { AmbientSpec, AmbientPainter } from './ambient';

// SCAFFOLD: replace the placeholder unions with the real vocabularies.
export type ArcaneSilhouette = 'arcane_ridge';
export type ArcaneProp = 'arcane_prop';
export type ArcaneAmbient = 'arcane_motes';

export const ARCANE_LAYERS: Record<ArcaneSilhouette, (c: LCtx, seed: number) => void> = {
  arcane_ridge() { /* scaffold */ },
};

export const ARCANE_PROP_SIZE: Record<ArcaneProp, [number, number]> = { arcane_prop: [24, 24] };
export const ARCANE_PROPS: Record<ArcaneProp, (P: PCtx) => void> = {
  arcane_prop() { /* scaffold */ },
};
/** Props drawn behind the actors (tall ones). */
export const ARCANE_BIG: ArcaneProp[] = [];

export const ARCANE_AMBIENT: Record<ArcaneAmbient, AmbientSpec> = {
  arcane_motes: { tex: 'mote', n: 22, vx: [-3, 3], vy: [-8, -2], sway: 10, add: true, blink: true, spin: false, alpha: [0.3, 0.8] },
};
/** Extra particle textures: key → [w, h, painter] (world units). */
export const ARCANE_AMBIENT_TEX: Record<string, [number, number, AmbientPainter]> = {};

export const ARCANE_THEMES: Record<'haunted' | 'crystal' | 'clockwork' | 'astral', Theme> = {
  haunted: {
    sky: ['#2a2a4a', '#5a6a8a', '#c8c0b0'], sun: { x: 0.7, y: 0.22, r: 14, color: '#f0f0e0', kind: 'moon' }, stars: 0.35,
    clouds: { color: '#b0b0c0', shade: '#6a6a88', density: 0.4, y: 0.3 },
    layers: [
      { kind: 'columns', color: '#7a7a92', height: 0.5, factor: 0.12 },
      { kind: 'columns', color: '#565a72', accent: '#8aa070', height: 0.4, factor: 0.3 },
      { kind: 'canopy', color: '#2e3a3a', accent: '#4a6a4a', height: 0.22, factor: 0.55 },
    ],
    haze: '#a8a8b0', soil: '#5a5a62', soilDeep: '#2a2a34', stone: '#8a8a92',
    cap: 'stone', capColor: '#9a9aa0', capLight: '#c8c8c8', rope: 'vine',
    props: ['pillar', 'pillar', 'statue', 'vines', 'crystal', 'banner', 'rock', 'torch'], smallProps: ['rock', 'vines', 'tallgrass', 'crystal'],
    rays: { color: '#c8dcff', strength: 0.6, from: 'sun', count: 7 }, ambient: 'motes', light: '#d0e0ff',
  },
  crystal: {
    sky: ['#06040e', '#1a0e30', '#3a1a50'], stars: 0.6,
    sun: { x: 0.6, y: 0.25, r: 26, color: '#c080ff', kind: 'eclipse' },
    clouds: { color: '#3a1a5a', shade: '#1a0a2a', density: 0.4, y: 0.4 },
    layers: [
      { kind: 'spires', color: '#2a1a42', accent: '#b060ff', height: 0.65, factor: 0.1 },
      { kind: 'spires', color: '#1a1030', accent: '#d070ff', height: 0.45, factor: 0.3 },
      { kind: 'canopy', color: '#100a1c', accent: '#60f0e0', height: 0.25, factor: 0.55, detail: 'tendrils' },
    ],
    haze: '#3a2060', soil: '#2a1e3a', soilDeep: '#0e0a18', stone: '#3a2e4e',
    cap: 'crystal', capColor: '#5a3a8a', capLight: '#c890ff', rope: 'chain',
    props: ['crystal', 'crystal', 'glowshroom', 'spire', 'skull', 'vines'], smallProps: ['glowshroom', 'crystal', 'skull'],
    rays: { color: '#7a68ff', strength: 0.38, from: 'top', count: 6 }, ambient: 'wisps', light: '#c080ff',
  },
  clockwork: {
    sky: ['#1a0e1e', '#5a1e22', '#c8502a'], sun: { x: 0.5, y: 0.3, r: 30, color: '#ff8a40', kind: 'eclipse' },
    clouds: { color: '#5a3a3a', shade: '#2a1a22', density: 0.6, y: 0.18 }, stars: 0.1,
    layers: [
      { kind: 'volcano', color: '#4a2a2e', accent: '#ff7a2a', height: 0.6, factor: 0.1 },
      { kind: 'spires', color: '#2e1a22', accent: '#ff6a20', height: 0.4, factor: 0.3 },
      { kind: 'spires', color: '#1e1218', accent: '#ff5a1a', height: 0.26, factor: 0.55 },
    ],
    haze: '#a8402a', soil: '#3a2a2a', soilDeep: '#1a1218', stone: '#4a3a3a',
    cap: 'ash', capColor: '#5a4a4a', capLight: '#8a7a70', rope: 'chain',
    props: ['spire', 'brazier', 'skull', 'rock', 'bones'], smallProps: ['skull', 'rock', 'bones'],
    rays: { color: '#ff7030', strength: 0.6, from: 'bottom', count: 0 }, ambient: 'embers', light: '#ff9a60', lava: true,
  },
  astral: {
    sky: ['#1e1a4a', '#6a4a8a', '#f0b880'], sun: { x: 0.5, y: 0.5, r: 26, color: '#ffe8b0', kind: 'sun' }, stars: 0.3,
    clouds: { color: '#f0c8b8', shade: '#8a5a8a', density: 0.4, y: 0.4 },
    layers: [
      { kind: 'palace', color: '#8a6aa0', accent: '#ffd890', height: 0.7, factor: 0.1 },
      { kind: 'palace', color: '#5a4a7a', accent: '#ffd070', height: 0.5, factor: 0.28 },
      { kind: 'columns', color: '#3a2e52', accent: '#e8b850', height: 0.36, factor: 0.55 },
    ],
    haze: '#c8a0b8', soil: '#d8d0d8', soilDeep: '#7a7088', stone: '#e8e0e8',
    cap: 'marble', capColor: '#f0ecf4', capLight: '#ffffff', rope: 'chain',
    props: ['column', 'column', 'statue', 'banner', 'column', 'brazier', 'flowers'], smallProps: ['flowers', 'flowers', 'pot'],
    rays: { color: '#ffe0a0', strength: 0.65, from: 'sun', count: 9 }, ambient: 'petals', light: '#ffe8c0',
  },
};
