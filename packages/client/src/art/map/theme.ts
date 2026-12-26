// Biome art direction: every color and decoration choice per biome lives here.
import type { Biome } from '@fate/shared';
import { WILD_THEMES, type WildSilhouette, type WildProp, type WildAmbient } from './themes-wild';
import { ARCANE_THEMES, type ArcaneSilhouette, type ArcaneProp, type ArcaneAmbient, type ArcaneCap, type ArcaneRope, type ArcaneSky } from './themes-arcane';

export type Cap = 'grass' | 'moss' | 'snow' | 'sand' | 'ash' | 'stone' | 'marble' | 'cloud' | 'crystal' | 'cobble' | ArcaneCap;
export type Silhouette = 'hills' | 'pines' | 'skyline' | 'dunes' | 'peaks' | 'volcano' | 'columns' | 'islands' | 'spires' | 'palace' | 'mesas' | 'canopy' | 'houses' | 'cloudsea' | WildSilhouette | ArcaneSilhouette;
export type Ambient = 'pollen' | 'leaves' | 'dust' | 'sand' | 'snow' | 'embers' | 'motes' | 'feathers' | 'wisps' | 'petals' | 'fireflies' | WildAmbient | ArcaneAmbient;
export type PropKind =
  | 'tree' | 'pine' | 'bush' | 'flowers' | 'rock' | 'fence' | 'sign' | 'mushroom' | 'log' | 'fern' | 'lamp' | 'banner'
  | 'house' | 'crate' | 'barrel' | 'stall' | 'cactus' | 'palm' | 'bones' | 'pot' | 'snowpine' | 'icecrystal' | 'snowman'
  | 'spire' | 'brazier' | 'skull' | 'pillar' | 'statue' | 'vines' | 'crystal' | 'windmill' | 'column' | 'tallgrass' | 'glowshroom'
  | 'well' | 'torch' | WildProp | ArcaneProp;

export interface Theme {
  sky: [string, string, string];          // top, middle, horizon
  /** hand-painted sky pass over the gradient, stars and sun (moons, nebulae, planets) */
  skyArt?: ArcaneSky;
  sun?: { x: number; y: number; r: number; color: string; kind: 'sun' | 'moon' | 'eclipse' };
  stars?: number;                          // 0..1 density
  clouds: { color: string; shade: string; density: number; y: number } | null;
  layers: { kind: Silhouette; color: string; accent?: string; height: number; factor: number; detail?: string }[];
  haze: string;                            // aerial perspective color
  soil: string; soilDeep: string; stone: string;
  cap: Cap; capColor: string; capLight: string;
  rope: 'rope' | 'ladder' | 'vine' | 'chain' | ArcaneRope;
  props: PropKind[];
  smallProps: PropKind[];
  ambient: Ambient;
  light: string;                           // key light tint (rim on terrain)
  water?: string;
  lava?: boolean;
  /** soft light shafts + glow veil painted over the parallax (additive) */
  rays?: { color: string; strength: number; from: 'sun' | 'top' | 'bottom'; count?: number; /** each shaft takes its own hue (light split by a prism) */ spectrum?: string[] };
}

export const THEMES: Record<Biome, Theme> = {
  meadow: {
    sky: ['#4f8fe0', '#8cc4f2', '#e6f2ee'], sun: { x: 0.78, y: 0.2, r: 16, color: '#fff6d0', kind: 'sun' },
    clouds: { color: '#ffffff', shade: '#c4d8f0', density: 0.7, y: 0.25 },
    layers: [
      { kind: 'hills', color: '#8ab8b0', height: 0.42, factor: 0.12 },
      { kind: 'hills', color: '#5f9a6a', accent: '#7cb870', height: 0.3, factor: 0.3, detail: 'trees' },
      { kind: 'canopy', color: '#3f7a46', accent: '#5a9a50', height: 0.2, factor: 0.55 },
    ],
    haze: '#cfe6f0', soil: '#8a5a3a', soilDeep: '#4a2e24', stone: '#9a8a7a',
    cap: 'grass', capColor: '#5ab048', capLight: '#a8e070', rope: 'rope',
    props: ['tree', 'tree', 'bush', 'fence', 'rock', 'sign', 'tallgrass'], smallProps: ['flowers', 'flowers', 'tallgrass', 'rock'],
    rays: { color: '#fff4c8', strength: 0.42, from: 'sun', count: 7 }, ambient: 'pollen', light: '#fff2c0',
  },
  forest: {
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
  city: {
    sky: ['#3a3a7a', '#c86a7a', '#ffc890'], sun: { x: 0.22, y: 0.62, r: 22, color: '#ffe0a0', kind: 'sun' },
    clouds: { color: '#ffc8b0', shade: '#a86a8a', density: 0.5, y: 0.35 },
    layers: [
      { kind: 'skyline', color: '#8a6a9a', accent: '#ffd890', height: 0.5, factor: 0.12 },
      { kind: 'skyline', color: '#5a4a72', accent: '#ffd070', height: 0.38, factor: 0.3 },
      { kind: 'houses', color: '#3e3654', accent: '#ffc860', height: 0.3, factor: 0.55 },
    ],
    haze: '#e8a8a0', soil: '#6a5a5a', soilDeep: '#3a3038', stone: '#8a8090',
    cap: 'cobble', capColor: '#a89aa0', capLight: '#e0d4d0', rope: 'ladder',
    props: ['house', 'house', 'lamp', 'banner', 'crate', 'barrel', 'stall', 'well'], smallProps: ['crate', 'barrel', 'flowers', 'lamp'],
    rays: { color: '#ffc890', strength: 0.6, from: 'sun', count: 6 }, ambient: 'petals', light: '#ffd8a0',
  },
  desert: {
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
  snow: {
    sky: ['#5a70b0', '#a8c0e8', '#f0f0ff'], sun: { x: 0.8, y: 0.16, r: 11, color: '#ffffff', kind: 'sun' },
    clouds: { color: '#ffffff', shade: '#b8c8e8', density: 0.6, y: 0.22 }, stars: 0.0,
    layers: [
      { kind: 'peaks', color: '#b8c8e8', accent: '#ffffff', height: 0.6, factor: 0.1 },
      { kind: 'peaks', color: '#8aa0c8', accent: '#e8f0ff', height: 0.42, factor: 0.25 },
      { kind: 'pines', color: '#4a6a8a', accent: '#e8f4ff', height: 0.3, factor: 0.55, detail: 'snowy' },
    ],
    haze: '#dce6f8', soil: '#6a6a80', soilDeep: '#3a3a52', stone: '#8a92a8',
    cap: 'snow', capColor: '#e8f0fa', capLight: '#ffffff', rope: 'rope',
    props: ['snowpine', 'snowpine', 'icecrystal', 'rock', 'snowman', 'lamp'], smallProps: ['icecrystal', 'rock', 'tallgrass'],
    rays: { color: '#e8f4ff', strength: 0.5, from: 'sun', count: 7 }, ambient: 'snow', light: '#e0f0ff',
  },
  volcano: {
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
  ruins: {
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
  sky: {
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
  abyss: {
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
  palace: {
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
  ...WILD_THEMES,
  ...ARCANE_THEMES,
};
