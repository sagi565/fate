// ---------------------------------------------------------------------------
// Design v3 ("adventure-MMO chibi"): fantasy gear derived dynamically from ANY
// look — no name lists. Rank decides how ornate the gear is (E = plain novice
// clothes … S = layered, gem-set, winged legendary gear); the theme comes from
// the outfit, weapon, elements and seed. Shared by the sprite renderer and the
// portrait painter so both agree.
// ---------------------------------------------------------------------------
import type { Appearance } from '@fate/shared';
import { rng } from '../core/rng';

export type GearTheme =
  | 'novice' | 'adventurer' | 'knight' | 'mystic' | 'shadow' | 'nature' | 'royal'
  | 'celestial' | 'infernal' | 'frost' | 'storm' | 'sea' | 'beast' | 'martial' | 'sport' | 'tech';

/** Silhouette language of hems / plates / wings for a theme. */
export type GearEdge = 'straight' | 'scallop' | 'zigzag' | 'leaf' | 'ragged' | 'wave' | 'feather';

export interface Gear {
  /** 0 novice … 5 legendary: how many layers / ornaments / gems / glow. */
  tier: 0 | 1 | 2 | 3 | 4 | 5;
  theme: GearTheme;
  /** shoulder pieces: none, cloth caps, plates, spiked, winged, crystal */
  shoulders: 'none' | 'cloth' | 'plate' | 'spiked' | 'winged' | 'crystal';
  /** layered skirt / coat tails / tassets below the belt */
  tails: 'none' | 'short' | 'long' | 'split' | 'tassets';
  belt: 'none' | 'sash' | 'leather' | 'ornate';
  pouches: number;          // 0..2 small belt pouches
  gems: number;             // 0..4 gem sockets on chest / belt / weapon
  gemColor: string;         // hex, from element
  trimMetal: 'none' | 'bronze' | 'silver' | 'gold';
  /** hair ornament (pin, flower, feather, ribbon, crystal) — independent of headwear */
  hairOrnament: 'none' | 'pin' | 'flower' | 'feather' | 'ribbon' | 'crystal' | 'horns-small';
  earring: boolean;
  /** back piece on top of accessory: small floating wings/halo-ring for high tiers */
  backPiece: 'none' | 'ribbons' | 'mini-wings' | 'energy-wings' | 'ring' | 'banner';
  /** weapon ornateness and size: 1 = plain starter, 1.6 = huge legendary */
  weaponScale: number;
  weaponOrnate: 0 | 1 | 2 | 3;
  /** emissive accents (runes, edge glow) for tier ≥ 4 */
  glow: boolean;
  // ---- v3 refinements (derived, never stored)
  edge: GearEdge;
  /** chest layer over the outfit: none, crossing strap, breastplate, laced corset, harness */
  chest: 'none' | 'strap' | 'plate' | 'corset' | 'harness';
  /** heavy themes wear metal plates, light ones cloth/crystal */
  heavy: boolean;
  /** forearm guard (gauntlet / vambrace) drawn over the sleeve */
  vambrace: boolean;
  /** shin guards over the boots */
  greaves: boolean;
  /** stable per-look variety 0..1 */
  vary: number;
}

const RANK_TIER: Record<string, number> = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5 };

export const ELEMENT_GEM: Record<string, string> = {
  fire: '#ff5a3c', water: '#3aa8ff', earth: '#e0a040', wind: '#5fe3a8', lightning: '#ffd83a', ice: '#8fe6ff',
  light: '#fff0a0', dark: '#a05cff', nature: '#6fdc5a', void: '#b46cff', metal: '#d8e2ea', spirit: '#a8b8ff', none: '#ff6ab0',
};

const THEME_EDGE: Record<GearTheme, GearEdge> = {
  novice: 'straight', adventurer: 'straight', knight: 'straight', royal: 'scallop', mystic: 'scallop',
  celestial: 'feather', infernal: 'zigzag', shadow: 'ragged', nature: 'leaf', frost: 'zigzag',
  storm: 'zigzag', sea: 'wave', beast: 'ragged', martial: 'straight', sport: 'straight', tech: 'straight',
};

export interface GearInput { appearance: Appearance; elements: string[]; rank: string; rankPower: number }

export function resolveGear(look: GearInput, seed: number): Gear {
  const R = rng(seed ^ 0x6ea7);
  const app = look.appearance;
  const el = look.elements[0] ?? 'none';
  const base = RANK_TIER[look.rank] ?? 1;
  const tier = Math.max(0, Math.min(5, base)) as Gear['tier'];
  const theme: GearTheme =
    app.outfit === 'armor' ? (el === 'dark' || el === 'void' || el === 'fire' ? 'infernal' : el === 'light' ? 'celestial' : el === 'ice' ? 'frost' : app.headwear === 'crown' ? 'royal' : 'knight')
      : app.outfit === 'gi' ? 'martial'
      : app.outfit === 'jersey' ? 'sport'
      : app.outfit === 'fur' ? 'beast'
      : app.outfit === 'robe' || app.outfit === 'dress' ? (el === 'light' ? 'celestial' : el === 'ice' ? 'frost' : el === 'nature' || el === 'earth' ? 'nature' : el === 'dark' || el === 'void' ? 'shadow' : el === 'water' ? 'sea' : app.headwear === 'crown' ? 'royal' : 'mystic')
      : app.outfit === 'cloak' ? (el === 'dark' || el === 'void' ? 'shadow' : el === 'nature' ? 'nature' : el === 'lightning' ? 'storm' : 'mystic')
      : app.headwear === 'crown' ? 'royal'
      : el === 'metal' ? 'tech'
      : el === 'lightning' ? 'storm' : el === 'water' ? 'sea' : el === 'fire' ? 'infernal' : el === 'ice' ? 'frost'
      : el === 'nature' ? 'nature' : el === 'dark' || el === 'void' ? 'shadow' : el === 'light' ? 'celestial'
      : tier <= 1 ? 'novice' : 'adventurer';
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(R() * xs.length) % xs.length];
  const heavy = theme === 'knight' || theme === 'infernal' || theme === 'royal' || (app.outfit === 'armor');
  const flowing = theme === 'mystic' || theme === 'celestial' || theme === 'shadow' || theme === 'frost' || theme === 'sea' || theme === 'nature';
  const shoulders: Gear['shoulders'] = tier === 0 ? 'none' : tier === 1 ? 'cloth'
    : heavy ? (tier >= 4 ? (theme === 'infernal' ? 'spiked' : theme === 'celestial' || theme === 'royal' ? 'winged' : pick(['spiked', 'winged', 'plate'] as const)) : 'plate')
    : theme === 'frost' || theme === 'celestial' ? (tier >= 3 ? 'crystal' : 'cloth')
    : theme === 'beast' ? (tier >= 3 ? 'spiked' : 'cloth')
    : theme === 'martial' || theme === 'sport' ? (tier >= 3 ? 'plate' : 'cloth')
    : tier >= 4 ? pick(['plate', 'winged', 'crystal'] as const) : tier >= 3 ? 'plate' : 'cloth';
  const tails: Gear['tails'] = tier === 0 ? 'none'
    : heavy ? (tier >= 3 ? 'tassets' : tier >= 2 ? 'short' : 'none')
    : flowing ? (tier >= 3 ? 'long' : tier >= 2 ? 'short' : 'none')
    : theme === 'martial' ? (tier >= 2 ? 'split' : 'none')
    : tier >= 4 ? pick(['long', 'split'] as const) : tier >= 2 ? pick(['short', 'split'] as const) : 'none';
  const chest: Gear['chest'] = tier <= 1 ? (tier === 1 && R() < 0.5 ? 'strap' : 'none')
    : heavy ? 'plate'
    : theme === 'shadow' || theme === 'beast' ? 'harness'
    : flowing ? (tier >= 3 ? 'corset' : 'strap')
    : tier >= 3 ? pick(['plate', 'harness', 'corset'] as const) : 'strap';
  // real clothes (a cut) stay readable: rank shows in trims, gems, shoulders and the back piece
  if (app.style?.cut) return {
    tier, theme, shoulders: tier >= 4 ? shoulders : 'none', tails: 'none', belt: 'none', pouches: 0, gems: Math.max(0, tier - 1),
    gemColor: ELEMENT_GEM[el] ?? ELEMENT_GEM.none, trimMetal: tier <= 1 ? 'none' : tier === 2 ? 'bronze' : tier === 3 ? 'silver' : 'gold',
    hairOrnament: 'none', earring: app.style.gender === 'female' && tier >= 1,
    backPiece: tier <= 3 || app.style.back ? 'none' : tier === 4 ? 'mini-wings' : pick(['energy-wings', 'ring'] as const),
    weaponScale: 1 + tier * 0.1, weaponOrnate: (tier <= 1 ? 0 : tier <= 2 ? 1 : tier <= 4 ? 2 : 3) as Gear['weaponOrnate'], glow: tier >= 4,
    edge: THEME_EDGE[theme], chest: 'none', heavy: false, vambrace: false, greaves: false, vary: R(),
  };
  return {
    tier,
    theme,
    shoulders,
    tails,
    belt: theme === 'martial' ? 'sash' : tier >= 4 ? 'ornate' : 'leather',
    pouches: tier === 0 ? 1 : tier >= 4 ? 1 : Math.floor(R() * 3),
    gems: Math.max(0, tier - 1),
    gemColor: ELEMENT_GEM[el] ?? ELEMENT_GEM.none,
    trimMetal: tier <= 1 ? 'none' : tier === 2 ? 'bronze' : tier === 3 ? 'silver' : 'gold',
    hairOrnament: tier <= 1 ? (R() < 0.15 ? 'pin' : 'none')
      : tier <= 2 ? pick(['none', 'pin', theme === 'nature' || theme === 'mystic' || theme === 'celestial' ? 'flower' : 'feather'] as const)
      : theme === 'infernal' || theme === 'beast' ? pick(['horns-small', 'feather', 'pin'] as const)
      : theme === 'nature' ? pick(['flower', 'feather'] as const)
      : theme === 'frost' || theme === 'celestial' || theme === 'mystic' ? pick(['crystal', 'feather', 'flower'] as const)
      : theme === 'sea' ? pick(['crystal', 'ribbon', 'flower'] as const)
      : theme === 'royal' ? pick(['crystal', 'feather', 'pin'] as const)
      : pick(['pin', 'feather', 'crystal'] as const),
    earring: tier >= 2 && R() < 0.5,
    backPiece: tier <= 2 ? 'none' : tier === 3 ? pick(['none', 'ribbons'] as const)
      : tier === 4 ? (heavy ? pick(['banner', 'mini-wings'] as const) : pick(['ribbons', 'mini-wings', 'mini-wings'] as const))
      : app.accessory === 'wings' ? 'ring' : pick(['energy-wings', 'energy-wings', 'ring', 'mini-wings'] as const),
    weaponScale: 1 + tier * 0.1 + Math.max(0, Math.min(1, (look.rankPower ?? 0) / 100)) * 0.05,
    weaponOrnate: (tier <= 1 ? 0 : tier <= 2 ? 1 : tier <= 4 ? 2 : 3) as Gear['weaponOrnate'],
    glow: tier >= 4,
    edge: THEME_EDGE[theme],
    chest,
    heavy,
    vambrace: tier >= 2,
    greaves: tier >= 3 && (heavy || R() < 0.5),
    vary: R(),
  };
}
