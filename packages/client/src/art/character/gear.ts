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
}

const RANK_TIER: Record<string, number> = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5 };

const ELEMENT_GEM: Record<string, string> = {
  fire: '#ff5a3c', water: '#3aa8ff', earth: '#c98a3a', wind: '#5fe3a8', lightning: '#ffd83a', ice: '#8fe6ff',
  light: '#fff0a0', dark: '#a05cff', nature: '#6fdc5a', void: '#b46cff', metal: '#d8e2ea', spirit: '#a8b8ff', none: '#e8e0ff',
};

export interface GearInput { appearance: Appearance; elements: string[]; rank: string; rankPower: number }

export function resolveGear(look: GearInput, seed: number): Gear {
  const R = rng(seed ^ 0x6ea7);
  const app = look.appearance;
  const el = look.elements[0] ?? 'none';
  const base = RANK_TIER[look.rank] ?? 1;
  const tier = Math.max(0, Math.min(5, base)) as Gear['tier'];
  const theme: GearTheme =
    app.outfit === 'armor' ? (el === 'dark' || el === 'void' ? 'infernal' : el === 'light' ? 'celestial' : 'knight')
      : app.outfit === 'gi' ? 'martial'
      : app.outfit === 'jersey' ? 'sport'
      : app.outfit === 'fur' ? 'beast'
      : app.outfit === 'robe' || app.outfit === 'dress' ? (el === 'light' ? 'celestial' : el === 'ice' ? 'frost' : el === 'nature' ? 'nature' : 'mystic')
      : app.outfit === 'cloak' ? (el === 'dark' || el === 'void' ? 'shadow' : el === 'nature' ? 'nature' : 'mystic')
      : app.headwear === 'crown' ? 'royal'
      : el === 'lightning' ? 'storm' : el === 'water' ? 'sea' : el === 'fire' ? 'infernal' : el === 'ice' ? 'frost'
      : tier <= 1 ? 'novice' : 'adventurer';
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(R() * xs.length) % xs.length];
  const heavy = theme === 'knight' || theme === 'infernal' || theme === 'royal';
  return {
    tier,
    theme,
    shoulders: tier === 0 ? 'none' : tier === 1 ? pick(['none', 'cloth'] as const)
      : heavy ? (tier >= 4 ? pick(['spiked', 'winged'] as const) : 'plate')
      : theme === 'frost' || theme === 'celestial' ? (tier >= 4 ? 'crystal' : 'cloth')
      : tier >= 4 ? pick(['plate', 'winged', 'crystal'] as const) : pick(['cloth', 'plate'] as const),
    tails: tier === 0 ? 'none' : heavy ? (tier >= 3 ? 'tassets' : 'short') : theme === 'mystic' || theme === 'celestial' || theme === 'shadow' ? (tier >= 3 ? 'long' : 'short') : pick(['short', 'split', 'none'] as const),
    belt: tier === 0 ? 'leather' : theme === 'martial' ? 'sash' : tier >= 4 ? 'ornate' : 'leather',
    pouches: tier === 0 ? 1 : Math.floor(R() * 3),
    gems: Math.max(0, tier - 1),
    gemColor: ELEMENT_GEM[el] ?? ELEMENT_GEM.none,
    trimMetal: tier <= 1 ? 'none' : tier === 2 ? 'bronze' : tier === 3 ? 'silver' : 'gold',
    hairOrnament: tier <= 1 ? (R() < 0.15 ? 'pin' : 'none') : pick(['none', 'pin', 'flower', 'feather', 'ribbon', 'crystal'] as const),
    earring: tier >= 2 && R() < 0.5,
    backPiece: tier <= 2 ? 'none' : tier === 3 ? pick(['none', 'ribbons'] as const)
      : tier === 4 ? pick(['ribbons', 'mini-wings', 'banner'] as const)
      : pick(['energy-wings', 'ring', 'mini-wings'] as const),
    weaponScale: 1 + tier * 0.12,
    weaponOrnate: (tier <= 1 ? 0 : tier <= 2 ? 1 : tier <= 4 ? 2 : 3) as Gear['weaponOrnate'],
    glow: tier >= 4,
  };
}
