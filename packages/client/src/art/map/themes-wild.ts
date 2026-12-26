// Art direction for autumn, coast, coral and storm, plus the silhouettes, props, terrain touches and
// ambient particles only these biomes use. The painting itself lives in ./wild/*.
import type { Theme } from './theme';
import type { LCtx } from './background';
import type { PCtx } from './props';
import type { TerrainPalette } from './terrain';
import type { AmbientSpec, AmbientPainter } from './ambient';
import { harvestFar, harvestMid, mapleGrove, openSea, seaMid, shoreNear } from './wild/layers-land';
import { sunkenTemple, kelpForest, coralGarden, thunderheads, stormPeaks, cloudCrags } from './wild/layers-deep';
import { PAINT, SIZES, wildHouse, type WildPropKind } from './wild/props';
import { autumnSurface, coastSurface, coralSurface, stormSurface, paintPier, pierPlatform, type Surface } from './wild/surface';
import { isPort } from './wild/kit';

export type WildSilhouette = 'harvest_far' | 'harvest_mid' | 'maple_grove' | 'open_sea' | 'sea_mid' | 'shore_near' | 'sunken_temple' | 'kelp_forest' | 'coral_garden' | 'thunderheads' | 'storm_peaks' | 'cloud_crags';
export type WildProp = WildPropKind;
export type WildAmbient = 'maple_leaves' | 'sea_glints' | 'bubbles' | 'storm_rain';

export const WILD_LAYERS: Record<WildSilhouette, (c: LCtx, seed: number) => void> = {
  harvest_far: harvestFar, harvest_mid: harvestMid, maple_grove: mapleGrove,
  open_sea: openSea, sea_mid: seaMid, shore_near: shoreNear,
  sunken_temple: sunkenTemple, kelp_forest: kelpForest, coral_garden: coralGarden,
  thunderheads, storm_peaks: stormPeaks, cloud_crags: cloudCrags,
};

export const WILD_PROP_SIZE: Record<WildProp, [number, number]> = SIZES as Record<WildProp, [number, number]>;
export const WILD_PROPS: Record<WildProp, (P: PCtx) => void> = PAINT;
/** Props drawn behind the actors (tall ones). */
export const WILD_BIG: WildProp[] = [
  'maple', 'haybale', 'scarecrow', 'lantern_post', 'harvest_cart', 'corn',
  'rowboat', 'net_rack', 'lobster_pots', 'anchor', 'dock_lamp', 'fish_barrel',
  'reef_coral', 'sea_fan', 'tube_sponge', 'giant_clam', 'kelp', 'temple_column', 'amphora', 'brain_coral',
  'bent_pine', 'lightning_rod', 'roc_nest', 'crag', 'rune_stone', 'roc_feather', 'storm_shards',
];

export const WILD_AMBIENT: Record<WildAmbient, AmbientSpec> = {
  maple_leaves: { tex: 'maple_pair', n: 20, vx: [10, 30], vy: [12, 26], sway: 22, add: false, blink: false, spin: true, alpha: [0.85, 1] },
  sea_glints: { tex: 'sea_glint', n: 22, vx: [6, 18], vy: [-7, 2], sway: 12, add: true, blink: true, spin: false, alpha: [0.25, 0.75] },
  bubbles: { tex: 'bubble_trio', n: 24, vx: [-3, 3], vy: [-34, -14], sway: 18, add: false, blink: false, spin: false, alpha: [0.45, 0.9] },
  storm_rain: { tex: 'rain_streak', n: 90, vx: [-150, -110], vy: [430, 560], sway: 0, add: false, blink: false, spin: false, alpha: [0.22, 0.5] },
};

const mapleLeaf = (x: CanvasRenderingContext2D, cx: number, cy: number, s: number, rot: number, c1: string, c2: string) => {
  x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, s);
  const half: [number, number][] = [[0, -3], [0.7, -1.7], [1.5, -2.1], [1.35, -0.9], [2.9, -0.8], [2.2, 0.1], [2.5, 0.7], [0.7, 1], [0.25, 1.2]];
  x.beginPath(); half.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); [...half].reverse().forEach(([a, b]) => x.lineTo(-a, b)); x.closePath();
  const g = x.createLinearGradient(-2, -3, 2, 1.4); g.addColorStop(0, c1); g.addColorStop(1, c2);
  x.fillStyle = g; x.lineJoin = 'round'; x.fill();
  x.strokeStyle = 'rgba(110,34,16,0.55)'; x.lineWidth = 0.22; x.beginPath(); x.moveTo(0, 2.6); x.lineTo(0, -2.2); x.moveTo(0, 0.8); x.lineTo(2, -0.5); x.moveTo(0, 0.8); x.lineTo(-2, -0.5); x.stroke();
  x.restore();
};
/** Extra particle textures: key → [w, h, painter] (world units). */
export const WILD_AMBIENT_TEX: Record<string, [number, number, AmbientPainter]> = {
  // two leaves of different sizes tumbling round a shared centre read as independent leaves
  maple_pair: [22, 18, (x) => { mapleLeaf(x, 5, 5, 1.05, 0.5, '#ffb04a', '#d8502a'); mapleLeaf(x, 17, 13, 0.72, -0.9, '#ffe07a', '#e8962e'); }],
  sea_glint: [8, 8, (x) => {
    const g = x.createRadialGradient(4, 4, 0, 4, 4, 2.6); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,250,214,0.7)'); g.addColorStop(1, 'rgba(255,240,190,0)');
    x.fillStyle = g; x.fillRect(0, 0, 8, 8); x.strokeStyle = 'rgba(255,255,240,0.65)'; x.lineWidth = 0.3; x.lineCap = 'round'; x.beginPath(); x.moveTo(1, 4); x.lineTo(7, 4); x.moveTo(4, 1); x.lineTo(4, 7); x.stroke();
  }],
  bubble_trio: [14, 18, (x) => {
    for (const [cx, cy, r] of [[5, 11, 3.1], [10.5, 6, 1.7], [7, 2.6, 0.9]]) {
      const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.7, 'rgba(170,240,255,0.14)'); g.addColorStop(0.92, 'rgba(210,250,255,0.75)'); g.addColorStop(1, 'rgba(210,250,255,0.1)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.95)'; x.beginPath(); x.ellipse(cx - r * 0.4, cy - r * 0.45, r * 0.24, r * 0.15, -0.7, 0, Math.PI * 2); x.fill();
    }
  }],
  rain_streak: [8, 24, (x) => {
    const g = x.createLinearGradient(7, 1, 1.4, 23); g.addColorStop(0, 'rgba(190,214,255,0)'); g.addColorStop(1, 'rgba(214,230,255,0.95)');
    x.strokeStyle = g; x.lineWidth = 0.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(7, 1); x.lineTo(1.4, 23); x.stroke();
  }],
};

export const WILD_THEMES: Record<'autumn' | 'coast' | 'coral' | 'storm', Theme> = {
  autumn: {
    sky: ['#5f93bd', '#f2cf9c', '#ffeccb'], sun: { x: 0.24, y: 0.3, r: 17, color: '#fff0c4', kind: 'sun' },
    clouds: { color: '#fff1dc', shade: '#e2ae90', density: 0.45, y: 0.24 },
    layers: [
      { kind: 'harvest_far', color: '#cfa26c', accent: '#eccb78', height: 0.5, factor: 0.12 },
      { kind: 'harvest_mid', color: '#b5834c', accent: '#e2b458', height: 0.52, factor: 0.28 },
      { kind: 'maple_grove', color: '#6e4240', accent: '#a8623c', height: 0.56, factor: 0.55 },
    ],
    haze: '#f0cd9c', soil: '#7a4c34', soilDeep: '#38211f', stone: '#a08672',
    cap: 'grass', capColor: '#c99a34', capLight: '#ffe27c', rope: 'rope',
    props: ['maple', 'maple', 'haybale', 'pumpkins', 'scarecrow', 'lantern_post', 'harvest_cart', 'corn', 'fence'], smallProps: ['pumpkins', 'leafpile', 'toadstool', 'corn', 'leafpile'],
    rays: { color: '#ffdc98', strength: 0.55, from: 'sun', count: 8 }, ambient: 'maple_leaves', light: '#ffe6b0',
  },
  coast: {
    sky: ['#2c7fd6', '#7cc6f0', '#e4f7f4'], sun: { x: 0.72, y: 0.16, r: 17, color: '#fffbe4', kind: 'sun' },
    clouds: { color: '#ffffff', shade: '#b4d4ec', density: 0.6, y: 0.24 },
    layers: [
      { kind: 'open_sea', color: '#3aa6bc', accent: '#2f86bc', height: 0.36, factor: 0.08 },
      { kind: 'sea_mid', color: '#c2a88e', accent: '#7fb06a', height: 0.6, factor: 0.24 },
      { kind: 'shore_near', color: '#dcbf92', accent: '#f2dcb0', height: 0.36, factor: 0.52 },
    ],
    haze: '#a8e0e2', soil: '#d2b184', soilDeep: '#a5835f', stone: '#b9a48c',
    cap: 'sand', capColor: '#f0d49a', capLight: '#fff6d4', rope: 'rope',
    props: ['house', 'house', 'rowboat', 'dock_lamp', 'net_rack', 'lobster_pots', 'house', 'anchor', 'fish_barrel', 'dock_lamp'], smallProps: ['seashells', 'starfish', 'rope_coil', 'driftwood', 'seashells'],
    rays: { color: '#fff6d0', strength: 0.4, from: 'sun', count: 7 }, ambient: 'sea_glints', light: '#fff4d0',
  },
  coral: {
    sky: ['#5fd6e0', '#1f86b4', '#123e78'], sun: { x: 0.46, y: -0.2, r: 26, color: '#dcfff4', kind: 'sun' },
    clouds: null,
    layers: [
      { kind: 'sunken_temple', color: '#3a7f9e', accent: '#48a89a', height: 0.72, factor: 0.1 },
      { kind: 'kelp_forest', color: '#1f7a7c', accent: '#3c9a72', height: 0.74, factor: 0.28 },
      { kind: 'coral_garden', color: '#1c4a78', accent: '#3a7aa4', height: 0.34, factor: 0.55 },
    ],
    haze: '#2f8fb0', soil: '#3f5d92', soilDeep: '#13234e', stone: '#6f8fc0',
    cap: 'sand', capColor: '#a9d6c4', capLight: '#eafff0', rope: 'vine',
    props: ['reef_coral', 'sea_fan', 'kelp', 'tube_sponge', 'giant_clam', 'temple_column', 'brain_coral', 'reef_coral', 'kelp', 'amphora'], smallProps: ['anemone', 'polyps', 'starfish', 'seashells', 'polyps', 'brain_coral'],
    rays: { color: '#c0fff4', strength: 0.85, from: 'sun', count: 10 }, ambient: 'bubbles', light: '#c4fff0',
  },
  storm: {
    sky: ['#151b36', '#3d4a78', '#97a0c4'],
    clouds: { color: '#465078', shade: '#2a3156', density: 0.8, y: 0.2 },
    layers: [
      { kind: 'thunderheads', color: '#414b74', accent: '#a9c2ff', height: 0.78, factor: 0.08 },
      { kind: 'storm_peaks', color: '#4d5880', accent: '#d3e2f6', height: 0.74, factor: 0.24 },
      { kind: 'cloud_crags', color: '#444d74', accent: '#42746e', height: 0.42, factor: 0.5 },
    ],
    haze: '#7d88b4', soil: '#565c7c', soilDeep: '#20233f', stone: '#8a92b0',
    cap: 'moss', capColor: '#4e8e84', capLight: '#b8efd8', rope: 'chain',
    props: ['bent_pine', 'crag', 'lightning_rod', 'rune_stone', 'roc_nest', 'bent_pine', 'storm_shards'], smallProps: ['stormgrass', 'pebbles', 'roc_feather', 'stormgrass', 'storm_shards'],
    rays: { color: '#a8c0ff', strength: 0.34, from: 'top', count: 5 }, ambient: 'storm_rain', light: '#cfe0ff',
  },
};

// ------------------------------------------------------------------ hooks for terrain.ts / props.ts
const SURFACES = new Map<Theme, Surface>([[WILD_THEMES.autumn, autumnSurface], [WILD_THEMES.coast, coastSurface], [WILD_THEMES.coral, coralSurface], [WILD_THEMES.storm, stormSurface]]);
/** Extra painted detail along a walkable surface (no-op for other biomes). */
export function wildSurface(x: CanvasRenderingContext2D, t: Theme, P: TerrainPalette, xa: number, xb: number, sy: number, seed: number, ground: boolean): void {
  if (!isPort(seed)) SURFACES.get(t)?.(x, t, P, xa, xb, sy, seed, ground);
}
/** The coastal town builds harbour houses instead of the city's; false = draw the stock one. */
export function wildHouseFor(P: PCtx): boolean { if (P.t !== WILD_THEMES.coast) return false; wildHouse(P); return true; }
export { isPort, paintPier, pierPlatform };
