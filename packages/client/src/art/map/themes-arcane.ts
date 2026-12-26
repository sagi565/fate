// Art direction for haunted, crystal, clockwork, astral. The silhouettes, props, ground
// materials and skies only these biomes use are painted in ./arcane/*; this file holds the
// themes and the registries that background/props/ambient/terrain/plan dispatch into.
import type { Theme } from './theme';
import type { LCtx } from './background';
import type { PCtx } from './props';
import type { AmbientSpec, AmbientPainter } from './ambient';
import { HAUNTED_LAYERS, HAUNTED_PROPS, HAUNTED_PROP_SIZE, HAUNTED_BIG, skyMoonlit, flame, type HauntedProp } from './arcane/haunted';
import { CRYSTAL_LAYERS, CRYSTAL_PROPS, CRYSTAL_PROP_SIZE, CRYSTAL_BIG, skyCavern, type CrystalProp } from './arcane/crystal';
import { CLOCKWORK_LAYERS, CLOCKWORK_PROPS, CLOCKWORK_PROP_SIZE, CLOCKWORK_BIG, skyFurnace, type ClockworkProp } from './arcane/clockwork';
import { ASTRAL_LAYERS, ASTRAL_PROPS, ASTRAL_PROP_SIZE, ASTRAL_BIG, skyNebula, type AstralProp } from './arcane/astral';
import { X2D, glow, sparkle, hx, WHITE } from './arcane/brush';

export { ARCANE_CAPS, ARCANE_ROPES, type ArcaneCap, type ArcaneRope } from './arcane/caps';

export type ArcaneSilhouette = keyof typeof HAUNTED_LAYERS | keyof typeof CRYSTAL_LAYERS | keyof typeof CLOCKWORK_LAYERS | keyof typeof ASTRAL_LAYERS;
export type ArcaneProp = HauntedProp | CrystalProp | ClockworkProp | AstralProp;
export type ArcaneAmbient = 'gl_wisps' | 'rm_dust' | 'pr_glints' | 'cw_sparks' | 'as_stardust';
export type ArcaneSky = 'moonlit' | 'cavern' | 'furnace' | 'nebula';

export const ARCANE_LAYERS: Record<ArcaneSilhouette, (c: LCtx, seed: number) => void> = { ...HAUNTED_LAYERS, ...CRYSTAL_LAYERS, ...CLOCKWORK_LAYERS, ...ASTRAL_LAYERS };
/** Sky painters run over the gradient, stars and sun of renderSky. */
export const ARCANE_SKIES: Record<ArcaneSky, (x: X2D, w: number, h: number, t: Theme, seed: number) => void> = { moonlit: skyMoonlit, cavern: skyCavern, furnace: skyFurnace, nebula: skyNebula };

const size = (o: Record<string, readonly [number, number]>) => Object.fromEntries(Object.entries(o).map(([k, [w, h]]) => [k, [w, h] as [number, number]]));
export const ARCANE_PROP_SIZE = size({ ...HAUNTED_PROP_SIZE, ...CRYSTAL_PROP_SIZE, ...CLOCKWORK_PROP_SIZE, ...ASTRAL_PROP_SIZE }) as Record<ArcaneProp, [number, number]>;
export const ARCANE_PROPS: Record<ArcaneProp, (P: PCtx) => void> = { ...HAUNTED_PROPS, ...CRYSTAL_PROPS, ...CLOCKWORK_PROPS, ...ASTRAL_PROPS };
/** Props drawn behind the actors (tall ones). */
export const ARCANE_BIG: ArcaneProp[] = [...HAUNTED_BIG, ...CRYSTAL_BIG, ...CLOCKWORK_BIG, ...ASTRAL_BIG];

export const ARCANE_AMBIENT: Record<ArcaneAmbient, AmbientSpec> = {
  gl_wisps: { tex: 'gl_wisp', n: 13, vx: [-7, 7], vy: [-6, 3], sway: 26, add: true, blink: true, spin: false, alpha: [0.35, 0.85] },
  rm_dust: { tex: 'rm_mote', n: 30, vx: [-4, 5], vy: [-3, 5], sway: 9, add: true, blink: true, spin: false, alpha: [0.2, 0.6] },
  pr_glints: { tex: 'pr_glint', n: 26, vx: [-3, 3], vy: [-5, 3], sway: 8, add: true, blink: true, spin: true, alpha: [0.35, 0.95] },
  cw_sparks: { tex: 'cw_spark', n: 26, vx: [-6, 8], vy: [-26, -9], sway: 14, add: true, blink: true, spin: false, alpha: [0.35, 0.9] },
  as_stardust: { tex: 'as_star', n: 28, vx: [-9, -2], vy: [3, 11], sway: 8, add: true, blink: true, spin: true, alpha: [0.35, 1] },
};
/** Extra particle textures: key → [w, h, painter] (world units). */
export const ARCANE_AMBIENT_TEX: Record<string, [number, number, AmbientPainter]> = {
  gl_wisp: [18, 18, (x) => { glow(x, 9, 10, 8.6, hx('#5ff0d8'), 0.75); flame(x, 9, 12, 5.4, hx('#9ffbe8')); }],
  rm_mote: [5, 5, (x) => { glow(x, 2.5, 2.5, 2.5, hx('#ffdca0'), 0.9); }],
  pr_glint: [8, 8, (x) => { glow(x, 4, 4, 4, hx('#9af4ff'), 0.4); sparkle(x, 4, 4, 3.2, WHITE); }],
  cw_spark: [6, 6, (x) => { glow(x, 3, 3, 3, hx('#ffb040'), 0.9); x.fillStyle = '#fff2c0'; x.beginPath(); x.arc(3, 3, 0.7, 0, Math.PI * 2); x.fill(); }],
  as_star: [8, 8, (x) => { glow(x, 4, 4, 4, hx('#b8c8ff'), 0.45); sparkle(x, 4, 4, 3.4, hx('#fff0c8')); }],
};

/** Ravenmoor shares the haunted biome but is a place of its own: the web-hung great hall. */
const RAVENMOOR: Theme = {
  sky: ['#0c1024', '#26305a', '#6c7cae'], stars: 0.5,
  clouds: null,
  layers: [
    { kind: 'rm_outside', color: '#3a4470', accent: '#ffb860', height: 0.85, factor: 0.07 },
    { kind: 'rm_hall', color: '#25403f', accent: '#ffb45a', height: 0.98, factor: 0.15 },
    { kind: 'rm_chandeliers', color: '#2a2028', accent: '#ffb45a', height: 0.6, factor: 0.165 },
  ],
  haze: '#33443f', soil: '#6a4334', soilDeep: '#1c1218', stone: '#7a6a62',
  cap: 'gallery', capColor: '#9c2c3c', capLight: '#e8707a', rope: 'silk',
  props: ['h_candelabra', 'h_armor', 'h_clock', 'h_bookshelf', 'h_webbed', 'h_candelabra', 'h_piano', 'h_cocoon', 'h_bookshelf'],
  smallProps: ['h_vase', 'h_books', 'h_candles', 'h_vase', 'h_skulls'],
  rays: { color: '#a8c4ff', strength: 0.5, from: 'top', count: 6 }, ambient: 'rm_dust', light: '#ffd8a8',
};
export const ARCANE_MAP_THEMES: Record<string, Theme> = { ravenmoor_manor: RAVENMOOR };

export const ARCANE_THEMES: Record<'haunted' | 'crystal' | 'clockwork' | 'astral', Theme> = {
  haunted: {
    sky: ['#0b1430', '#2a4470', '#86a4b4'], sun: { x: 0.69, y: 0.27, r: 47, color: '#dce8ea', kind: 'moon' }, stars: 0.9, skyArt: 'moonlit',
    clouds: null,
    layers: [
      { kind: 'gl_hills', color: '#4a6488', accent: '#ffc070', height: 0.5, factor: 0.08 },
      { kind: 'gl_graves', color: '#33496a', accent: '#7af0dc', height: 0.6, factor: 0.26 },
      { kind: 'gl_fence', color: '#24364e', accent: '#7af0dc', height: 0.6, factor: 0.52 },
    ],
    haze: '#6f93a4', soil: '#4c4450', soilDeep: '#171826', stone: '#7d8798',
    cap: 'grave', capColor: '#4f7c74', capLight: '#b4e0cc', rope: 'chain',
    props: ['h_tombstone', 'h_cross', 'h_deadtree', 'h_fence', 'h_angel', 'h_lantern', 'h_mausoleum', 'h_freshgrave', 'h_fence', 'h_obelisk', 'h_lantern'],
    smallProps: ['h_grass', 'h_tombstone', 'h_candles', 'h_skulls', 'h_grass', 'h_cross'],
    rays: { color: '#b8d4ec', strength: 0.42, from: 'sun', count: 6 }, ambient: 'gl_wisps', light: '#cfe6f4',
  },
  crystal: {
    sky: ['#0d4a5e', '#2f9aa4', '#b8f4e4'], skyArt: 'cavern',
    clouds: null,
    layers: [
      { kind: 'pr_cavern', color: '#2c7488', accent: '#c8fff0', height: 0.98, factor: 0.07 },
      { kind: 'pr_lake', color: '#1f566c', accent: '#c8fff0', height: 0.98, factor: 0.16 },
      { kind: 'pr_shore', color: '#163e54', accent: '#8ff0e4', height: 0.3, factor: 0.48 },
    ],
    haze: '#6cc4c8', soil: '#3c6e84', soilDeep: '#0c2434', stone: '#5a8a9c',
    cap: 'prism', capColor: '#9adbe0', capLight: '#f4ffff', rope: 'crystalvine',
    props: ['c_cluster', 'c_prism', 'c_geode', 'c_stalagmite', 'c_floating', 'c_cluster', 'c_arch', 'c_stalagmite'],
    smallProps: ['c_shards', 'c_bloom', 'c_pebbles', 'c_bloom'],
    rays: { color: '#eafff4', strength: 0.5, from: 'top', count: 7, spectrum: ['#ff8aa0', '#ffd08a', '#f6ffb0', '#90ffb8', '#80dcff', '#b0a0ff', '#ffffff'] }, ambient: 'pr_glints', light: '#dcfff6',
  },
  clockwork: {
    sky: ['#4a2a22', '#a8602c', '#ffcf7a'], skyArt: 'furnace',
    clouds: null,
    layers: [
      { kind: 'cw_hall', color: '#7a4c34', accent: '#ffc060', height: 0.98, factor: 0.08 },
      { kind: 'cw_gears', color: '#94643a', accent: '#ffd080', height: 0.98, factor: 0.16 },
      { kind: 'cw_machines', color: '#4a2e2a', accent: '#ffb050', height: 0.4, factor: 0.46 },
    ],
    haze: '#c08450', soil: '#5c4644', soilDeep: '#1e1418', stone: '#6a5450',
    cap: 'brass', capColor: '#bc8438', capLight: '#ffe6a4', rope: 'brassladder',
    props: ['k_gears', 'k_boiler', 'k_furnace', 'k_pipes', 'k_gauge', 'k_lamp', 'k_automaton', 'k_lamp', 'k_gears'],
    smallProps: ['k_cogs', 'k_crate', 'k_valve', 'k_vent', 'k_tools'],
    rays: { color: '#ffc070', strength: 0.55, from: 'top', count: 6 }, ambient: 'cw_sparks', light: '#ffe0a8',
  },
  astral: {
    sky: ['#0c0a2c', '#241c5c', '#5a4a9c'], stars: 1, skyArt: 'nebula',
    clouds: null,
    layers: [
      { kind: 'as_islands', color: '#5a56a0', accent: '#ffe0a0', height: 0.7, factor: 0.06 },
      { kind: 'as_orrery', color: '#6a66a8', accent: '#a8d0ff', height: 0.75, factor: 0.18 },
      { kind: 'as_terrace', color: '#3c3a78', accent: '#a8d0ff', height: 0.35, factor: 0.46 },
    ],
    haze: '#6458a8', soil: '#3a3c80', soilDeep: '#100e30', stone: '#d8d8f0',
    cap: 'astral', capColor: '#c4c8ea', capLight: '#ffffff', rope: 'starchain',
    props: ['a_telescope', 'a_column', 'a_orrery', 'a_armillary', 'a_statue', 'a_banner', 'a_lamp', 'a_column', 'a_lamp'],
    smallProps: ['a_starflower', 'a_scrolls', 'a_crystalball', 'a_globe', 'a_starflower'],
    rays: { color: '#a8b8ff', strength: 0.3, from: 'top', count: 5 }, ambient: 'as_stardust', light: '#f0ecff',
  },
};
