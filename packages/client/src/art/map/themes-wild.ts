// Art direction for autumn, coast, coral, storm, plus the silhouettes, props and
// ambient particles only these biomes use (painted here, dispatched from background/props/ambient).
import type { Theme } from './theme';
import type { LCtx } from './background';
import type { PCtx } from './props';
import type { AmbientSpec, AmbientPainter } from './ambient';

// SCAFFOLD: replace the placeholder unions with the real vocabularies.
export type WildSilhouette = 'wild_ridge';
export type WildProp = 'wild_prop';
export type WildAmbient = 'wild_motes';

export const WILD_LAYERS: Record<WildSilhouette, (c: LCtx, seed: number) => void> = {
  wild_ridge() { /* scaffold */ },
};

export const WILD_PROP_SIZE: Record<WildProp, [number, number]> = { wild_prop: [24, 24] };
export const WILD_PROPS: Record<WildProp, (P: PCtx) => void> = {
  wild_prop() { /* scaffold */ },
};
/** Props drawn behind the actors (tall ones). */
export const WILD_BIG: WildProp[] = [];

export const WILD_AMBIENT: Record<WildAmbient, AmbientSpec> = {
  wild_motes: { tex: 'mote', n: 22, vx: [-3, 3], vy: [-8, -2], sway: 10, add: true, blink: true, spin: false, alpha: [0.3, 0.8] },
};
/** Extra particle textures: key → [w, h, painter] (world units). */
export const WILD_AMBIENT_TEX: Record<string, [number, number, AmbientPainter]> = {};

export const WILD_THEMES: Record<'autumn' | 'coast' | 'coral' | 'storm', Theme> = {
  autumn: {
    sky: ['#2a5a5a', '#5a9a80', '#c8e0b0'], sun: { x: 0.3, y: 0.12, r: 12, color: '#fff8d8', kind: 'sun' },
    clouds: { color: '#e8f4e0', shade: '#a8c8b0', density: 0.3, y: 0.15 },
    layers: [
      { kind: 'pines', color: '#6a9a88', height: 0.55, factor: 0.12 },
      { kind: 'pines', color: '#3f6e58', height: 0.45, factor: 0.28 },
      { kind: 'canopy', color: '#244a38', accent: '#3a6a44', height: 0.38, factor: 0.55, detail: 'trunks' },
    ],
    haze: '#a8d0b8', soil: '#5a3e2e', soilDeep: '#2a1e1a', stone: '#6a6a5a',
    cap: 'moss', capColor: '#3f8a3a', capLight: '#88c860', rope: 'vine',
    props: ['tree', 'tree', 'log', 'mushroom', 'fern', 'rock', 'lamp'], smallProps: ['fern', 'mushroom', 'glowshroom', 'tallgrass'],
    rays: { color: '#f0ffc8', strength: 0.85, from: 'sun', count: 9 }, ambient: 'fireflies', light: '#e8ffc0',
  },
  coast: {
    sky: ['#3a7ad0', '#90c0e8', '#fde4b0'], sun: { x: 0.65, y: 0.18, r: 20, color: '#fffbe0', kind: 'sun' },
    clouds: { color: '#fff4e0', shade: '#e0c0a0', density: 0.2, y: 0.2 },
    layers: [
      { kind: 'mesas', color: '#d8a88a', height: 0.4, factor: 0.12 },
      { kind: 'dunes', color: '#d89a60', accent: '#f0c080', height: 0.28, factor: 0.3 },
      { kind: 'dunes', color: '#c07a48', accent: '#e0a060', height: 0.18, factor: 0.55, detail: 'cacti' },
    ],
    haze: '#f8dcb0', soil: '#c08a50', soilDeep: '#7a4a30', stone: '#b89070',
    cap: 'sand', capColor: '#e8c078', capLight: '#fff0b8', rope: 'rope',
    props: ['cactus', 'palm', 'rock', 'bones', 'pot', 'pillar'], smallProps: ['rock', 'bones', 'pot', 'cactus'],
    rays: { color: '#fff0c0', strength: 0.45, from: 'sun', count: 6 }, ambient: 'sand', light: '#fff0c0',
  },
  coral: {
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
  storm: {
    sky: ['#2a6ae0', '#70b0f8', '#e8f6ff'], sun: { x: 0.85, y: 0.12, r: 18, color: '#ffffff', kind: 'sun' },
    clouds: { color: '#ffffff', shade: '#b0d0f0', density: 0.9, y: 0.45 },
    layers: [
      { kind: 'cloudsea', color: '#e8f4ff', accent: '#b8d4f0', height: 0.3, factor: 0.08 },
      { kind: 'islands', color: '#8ab0d8', accent: '#b8e0a8', height: 0.5, factor: 0.2 },
      { kind: 'islands', color: '#5a8ab8', accent: '#80c070', height: 0.5, factor: 0.45 },
    ],
    haze: '#d8ecff', soil: '#b8b0c8', soilDeep: '#6a6a90', stone: '#d8d4e4',
    cap: 'cloud', capColor: '#f4f8ff', capLight: '#ffffff', rope: 'rope',
    props: ['windmill', 'crystal', 'banner', 'bush', 'rock'], smallProps: ['flowers', 'tallgrass', 'crystal'],
    rays: { color: '#ffffff', strength: 0.5, from: 'sun', count: 8 }, ambient: 'feathers', light: '#ffffff',
  },
};
