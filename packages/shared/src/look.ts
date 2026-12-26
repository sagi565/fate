// ============================================================================
// Look vocabulary: everything a character can wear, hold and be coloured with.
// One closed vocabulary shared by the AI (which dresses any typed name), the
// offline look designer and both painters. Shapes are closed, colours are open.
// ============================================================================
import type { Appearance } from './types';

/** Garment cuts: concrete clothes drawn over a base outfit. */
export const CUTS = [
  'coat', 'suit', 'tuxedo', 'uniform', 'admiral', 'racing', 'overalls', 'scrubs', 'hoodie', 'tee', 'sweater', 'puffer', 'spacesuit', 'raincoat',
  'bodysuit', 'costume', 'gown', 'skirt', 'sundress', 'kimono', 'toga', 'tunic', 'tank', 'pajamas', 'hivis',
] as const;
export type Cut = typeof CUTS[number];

export const PATTERNS = ['stripes', 'hoops', 'checks', 'dots', 'splatter', 'scales', 'stars', 'camo', 'spots', 'patches', 'hearts', 'zigzag', 'circuit', 'cracks', 'petals', 'bricks'] as const;
export type Pattern = typeof PATTERNS[number];

export const EYEWEAR = ['glasses', 'round-glasses', 'sunglasses', 'goggles', 'monocle', 'visor'] as const;
export type Eyewear = typeof EYEWEAR[number];

export const BACK_ITEMS = ['backpack', 'quiver', 'jetpack', 'tank', 'guitar', 'shell', 'basket', 'fin', 'leafwings', 'insectwings', 'rolls'] as const;
export type BackItem = typeof BACK_ITEMS[number];

/** Hats beyond the design-v2 list: everyday, professional and themed. All live in the headwear slot `hat`. */
export const HATS3 = [
  'hardhat', 'police', 'captain', 'cowboy', 'nurse', 'jester', 'pail', 'turban', 'sailor', 'graduate', 'party', 'propeller', 'nightcap', 'firefighter', 'sombrero',
  'bowler', 'ushanka', 'flatcap', 'flower-crown', 'bow', 'headphones', 'surgeon', 'santa', 'fez',
  // themed toppers: a name that is a thing wears it
  'fruit', 'gourd', 'cone', 'tines', 'sprout', 'bloom', 'mushroom', 'flame', 'crystal', 'cloud', 'candle', 'shell', 'cog', 'box', 'starcap', 'mooncap', 'wavecap',
  'peel', 'spines', 'cake', 'egg', 'cushion', 'bulb', 'dish', 'sharkfin', 'crest', 'frog', 'bun-loaf', 'cup',
] as const;
/** New helmets, headwear slot `helmet`. */
export const HELMETS3 = ['racing', 'astronaut', 'miner', 'gridiron', 'samurai', 'diver', 'gladiator', 'robot'] as const;
/** New animal ears, headwear slot `ears`. */
export const EARS3 = ['cow', 'pig', 'monkey', 'elf', 'elephant'] as const;
export type HeadVariant3 = typeof HATS3[number] | typeof HELMETS3[number] | typeof EARS3[number];

/** Things in the hand. The value is the weapon class it fights as (poses, basic attack, skills). */
export const PROP_CLASS = {
  wheel: 'shuriken', wrench: 'hammer', broom: 'staff', mop: 'staff', fork: 'staff', spoon: 'hammer', cleaver: 'sword', syringe: 'sword', clipboard: 'book',
  mic: 'sword', guitar: 'hammer', brush: 'sword', pickaxe: 'hammer', shovel: 'staff', axe: 'hammer', pitchfork: 'staff', rod: 'staff', trident: 'staff', spear: 'staff',
  umbrella: 'sword', cane: 'sword', torch: 'sword', lantern: 'hammer', camera: 'book', phone: 'book', cup: 'book', bottle: 'hammer', balloon: 'staff', bouquet: 'book',
  plush: 'book', gamepad: 'book', magnifier: 'hammer', key: 'sword', scissors: 'sword', baton: 'sword', flag: 'staff', plunger: 'hammer', bat: 'hammer', racket: 'hammer',
  club: 'hammer', paddle: 'staff', bone: 'hammer', lollipop: 'staff', icecream: 'book', drumsticks: 'sword', trumpet: 'book', mirror: 'hammer', fan: 'shuriken', quill: 'sword',
  dumbbell: 'hammer', gavel: 'hammer', anchor: 'hammer', cushion: 'hammer', carrot: 'sword', baguette: 'sword', pail: 'hammer', suitcase: 'hammer', pizza: 'shuriken', leaf: 'staff',
  basketball: 'ball', gem: 'book', fish: 'hammer', pencil: 'staff', tray: 'shuriken',
} as const satisfies Record<string, Appearance['weapon']>;
export type Prop = keyof typeof PROP_CLASS;
export const PROPS = Object.keys(PROP_CLASS) as Prop[];

/** What one name should look like, as decided by the AI (or a stored decision). Flat, sanitised, every field optional. */
export interface LookDesign {
  gender?: 'male' | 'female';
  /** human skin tone, hex */
  skin?: string;
  /** whole-body colour of a non-human being (robot, zombie, slime), hex */
  body?: string;
  build?: Appearance['bodyType'];
  hairStyle?: string; hair?: string; hairTint?: string; eyes?: string;
  /** a cut or a base outfit */
  outfit?: string;
  primary?: string; secondary?: string; accent?: string; trim?: string; pants?: string;
  pattern?: string;
  /** headwear slot or any head variant; 'none' = bare head */
  hat?: string; hatColor?: string;
  eyewear?: string; back?: string; accessory?: string;
  /** a prop or a weapon class; 'none' = empty hands */
  holds?: string; holdsColor?: string;
  facialHair?: string; mark?: string; feet?: string; sleeves?: string; emblem?: string; stance?: string;
}
