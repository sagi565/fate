// ============================================================================
// Look designer — turns what a name *means* into how it is drawn.
//
// Input is only data frozen in a genome (archetype, elements, tags, flags,
// birth rank, temperament, palette, seed) plus the lexicon looks of its words,
// so the same function both dresses new names and restyles stored characters
// (see restyleGenome). It never touches rank, scores, elements or archetype.
//
// Order of authority, per field: explicit lexicon look (main word first)
// → tag rules (context aware) → archetype tables (seeded, weighted).
// ============================================================================
import {
  HAIR_STYLES, Rng, type Appearance, type AppearanceStyle, type Archetype, type Element, type HairStyleId,
  type NameGenome, type Palette, type Rank,
} from '@fate/shared';
import { EARS3, HATS3, HELMETS3 } from '@fate/shared';
import { ARCH_CUT, hintOf } from './dress';
import type { LookHint } from './lexicon/dsl';

/** Bump when the look designer changes enough that stored characters should be restyled. */
export const LOOK_VERSION = 3;

type Temperament = NameGenome['temperament'];
type Look = Partial<Appearance>;
type Style = Partial<AppearanceStyle>;
type Weights<T extends string> = Partial<Record<T, number>>;
type Headwear = Appearance['headwear'];
type HeadVariant = NonNullable<AppearanceStyle['headVariant']>;

export interface LookContext {
  archetype: Archetype;
  elements: Element[];
  tags: string[];
  flags: readonly string[];
  rank: Rank;
  temperament: Temperament;
  palette: Palette;
  seed: string;
  /** Lexicon looks of the name's words, strongest (main) first. */
  looks: LookHint[];
  /** Everyday clothes, used after the tag rules and before the archetype tables. */
  base?: LookHint;
  gender: 'male' | 'female';
  /** The looks already describe a whole costume. */
  dressed?: boolean;
}

interface Ctx extends LookContext {
  has(...t: string[]): boolean;
  weak: boolean;
  strong: boolean;    // S or A
  icon: boolean;
  /** A hand-tuned lexicon look (style keys present): keep it canonical, no random marks or streaks. */
  designed: boolean;
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function wpick<T extends string>(rng: Rng, w: Weights<T>): T {
  const items = (Object.keys(w) as T[]).map((item) => ({ item, w: w[item] ?? 0 }));
  return rng.weighted(items);
}

const HS = (id: HairStyleId): number => (HAIR_STYLES as readonly string[]).indexOf(id);

function hexMix(a: string, b: string, t: number): string {
  const p = (h: string, i: number): number => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t));
  return '#' + out.map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('');
}

const HEX = /^#[0-9a-f]{6}$/;
const okHex = (h: string | undefined): h is string => !!h && HEX.test(h);

const set = <T extends object>(o: T, k: keyof T, v: unknown): void => {
  if ((o as Record<string, unknown>)[k as string] === undefined && v !== undefined) (o as Record<string, unknown>)[k as string] = v;
};

// ---------------------------------------------------------------------------
// archetype tables
// ---------------------------------------------------------------------------

interface ArchLook {
  o: Weights<Appearance['outfit']>;
  hw: Weights<Headwear>;
  ac: Weights<Appearance['accessory']>;
  w: Weights<Appearance['weapon']>;
  au: Appearance['auraStyle'][];
  b: Weights<Appearance['bodyType']>;
  hair: Weights<HairStyleId>;
  stance: Weights<AppearanceStyle['stance']>;
  wrists: Weights<AppearanceStyle['wrists']>;
  feet: Weights<AppearanceStyle['feet']>;
  mark: Weights<AppearanceStyle['mark']>;
  /** chance of facial hair */
  beard: number;
}

const ARCH: Record<Archetype, ArchLook> = {
  celestial: {
    o: { robe: 5, dress: 1, armor: 1 }, hw: { halo: 3, crown: 1, none: 3 }, ac: { wings: 2, cape: 2, necklace: 2 }, w: { staff: 2, book: 1, sword: 1 },
    au: ['halo', 'motes'], b: { average: 2, slim: 2 },
    hair: { long: 3, waves: 3, hime: 1, braid: 1, flare: 1, sideswept: 1 }, stance: { regal: 4, arcane: 2 },
    wrists: { none: 3, bands: 1, bracers: 1 }, feet: { sandals: 3, barefoot: 1, boots: 1 }, mark: { none: 5, gem: 3 }, beard: 0.15,
  },
  mage: {
    o: { robe: 3, cloak: 2, dress: 1, jacket: 1 }, hw: { hat: 3, hood: 2, none: 4 }, ac: { cape: 2, necklace: 2, none: 2, scarf: 1 }, w: { staff: 3, book: 2 },
    au: ['motes', 'sparks'], b: { slim: 3, average: 2 },
    hair: { long: 3, waves: 2, hime: 2, braid: 2, sideswept: 2, bun: 1, curly: 1, undercut: 1 }, stance: { arcane: 6, regal: 1 },
    wrists: { none: 3, bands: 1, gloves: 1 }, feet: { boots: 2, shoes: 2, sandals: 1 }, mark: { none: 5, gem: 2, tattoo: 1 }, beard: 0.12,
  },
  reaper: {
    o: { cloak: 3, robe: 1, jacket: 1 }, hw: { hood: 4, horns: 1, none: 3 }, ac: { cape: 2, mask: 1, none: 2, scarf: 1 }, w: { scythe: 3, sword: 1 },
    au: ['shadow', 'motes'], b: { slim: 3, average: 1 },
    hair: { long: 2, hime: 2, sideswept: 2, shaggy: 1, slick: 1, undercut: 1 }, stance: { sneaky: 3, arcane: 2, regal: 1 },
    wrists: { gloves: 2, wraps: 1, none: 2 }, feet: { boots: 4, barefoot: 1 }, mark: { none: 4, tattoo: 2, scar: 1, eyepatch: 1 }, beard: 0.08,
  },
  brawler: {
    o: { gi: 3, vest: 2, jacket: 1 }, hw: { none: 7, headband: 2 }, ac: { belt: 3, scarf: 1, none: 2 }, w: { fists: 4, hammer: 1 },
    au: ['sparks', 'flames'], b: { broad: 3, average: 2 },
    hair: { spiky: 3, buzz: 2, short: 2, messy: 2, mohawk: 1, topknot: 1, shaggy: 1, afro: 1, undercut: 1, bald: 0.6, flare: 0.6 },
    stance: { martial: 6, swagger: 1, heavy: 1 }, wrists: { wraps: 4, bands: 2, gloves: 1 }, feet: { boots: 2, sandals: 2, barefoot: 1, shoes: 1 },
    mark: { none: 5, scar: 3, tattoo: 1 }, beard: 0.22,
  },
  knight: {
    o: { armor: 6, cloak: 1 }, hw: { helmet: 3, none: 4 }, ac: { cape: 3, belt: 2 }, w: { sword: 4, hammer: 1 },
    au: ['halo', 'sparks', 'none'], b: { broad: 2, average: 2 },
    hair: { short: 3, sideswept: 2, ponytail: 1, braid: 1, long: 1, undercut: 1, slick: 1 }, stance: { heavy: 4, regal: 2, martial: 1 },
    wrists: { bracers: 4, gloves: 1 }, feet: { greaves: 4, boots: 2 }, mark: { none: 6, scar: 2 }, beard: 0.2,
  },
  pirate: {
    o: { vest: 2, jacket: 2, cloak: 1 }, hw: { hat: 4, headband: 2, none: 2 }, ac: { cape: 1, scarf: 2, belt: 2 }, w: { sword: 3, fists: 1 },
    au: ['none', 'sparks'], b: { average: 2, broad: 2 },
    hair: { messy: 2, shaggy: 2, long: 1, ponytail: 1, curly: 1, braid: 1, waves: 1 }, stance: { swagger: 6, casual: 1 },
    wrists: { bands: 2, none: 2, gloves: 1 }, feet: { boots: 5, sandals: 1 }, mark: { none: 3, scar: 2, eyepatch: 2, tattoo: 1 }, beard: 0.4,
  },
  ninja: {
    o: { gi: 3, cloak: 2, jacket: 1 }, hw: { headband: 2, hood: 3, none: 2 }, ac: { mask: 2, scarf: 3 }, w: { shuriken: 3, sword: 2 },
    au: ['shadow', 'none'], b: { slim: 4, average: 1 },
    hair: { spiky: 3, messy: 2, ponytail: 2, short: 1, undercut: 1, topknot: 1, hime: 1, sideswept: 1 }, stance: { sneaky: 6, martial: 2 },
    wrists: { wraps: 4, gloves: 1, bracers: 1 }, feet: { sandals: 3, boots: 2 }, mark: { none: 5, scar: 2, tattoo: 1 }, beard: 0.05,
  },
  trickster: {
    o: { jacket: 2, cloak: 1, vest: 2 }, hw: { hat: 2, hood: 2, none: 5 }, ac: { mask: 1, scarf: 2, cape: 1, none: 1 }, w: { staff: 1, book: 1, ball: 1 },
    au: ['sparks', 'motes'], b: { slim: 3, small: 2 },
    hair: { messy: 2, sideswept: 2, undercut: 2, pigtails: 1, twintails: 1, curly: 1, shaggy: 1, mohawk: 1 }, stance: { swagger: 3, sneaky: 3, casual: 1 },
    wrists: { gloves: 2, bands: 1, none: 2 }, feet: { shoes: 3, boots: 2 }, mark: { none: 4, freckles: 2, tattoo: 1, gem: 1 }, beard: 0.12,
  },
  beast: {
    o: { fur: 3, vest: 2 }, hw: { ears: 5, horns: 1, none: 1 }, ac: { tail: 4, none: 1 }, w: { claws: 3, fists: 1 },
    au: ['none', 'sparks'], b: { average: 2, broad: 2, small: 1 },
    hair: { mane: 3, shaggy: 3, messy: 2, spiky: 1, afro: 0.5 }, stance: { feral: 6 },
    wrists: { none: 3, wraps: 1 }, feet: { barefoot: 4, sandals: 1, boots: 1 }, mark: { none: 2, whiskers: 2, stripes: 2, scar: 1 }, beard: 0.05,
  },
  summoner: {
    o: { robe: 3, cloak: 2, dress: 1 }, hw: { hood: 2, leaves: 2, none: 4 }, ac: { necklace: 3, cape: 2 }, w: { book: 2, staff: 2 },
    au: ['motes', 'leaves'], b: { slim: 3, average: 2 },
    hair: { long: 2, hime: 2, waves: 2, braid: 1, bun: 1, pigtails: 1 }, stance: { arcane: 6 },
    wrists: { none: 3, bands: 2 }, feet: { sandals: 2, shoes: 2, barefoot: 1 }, mark: { none: 4, gem: 2, tattoo: 2 }, beard: 0.08,
  },
  monk: {
    o: { gi: 3, robe: 2 }, hw: { none: 6, headband: 1 }, ac: { necklace: 3, belt: 2 }, w: { fists: 3, staff: 2 },
    au: ['motes', 'halo'], b: { average: 2, broad: 2 },
    hair: { bald: 3, buzz: 2, topknot: 2, bun: 1, short: 1 }, stance: { martial: 5, arcane: 1 },
    wrists: { wraps: 3, bands: 2 }, feet: { sandals: 4, barefoot: 2 }, mark: { none: 4, gem: 2, tattoo: 1 }, beard: 0.2,
  },
  striker: {
    o: { jersey: 6, jacket: 1 }, hw: { none: 7, headband: 2, hat: 1 }, ac: { none: 4, scarf: 1 }, w: { ball: 3, fists: 1 },
    au: ['sparks', 'none'], b: { slim: 2, average: 2 },
    hair: { short: 3, undercut: 2, buzz: 1, ponytail: 1, curly: 1, afro: 1, sideswept: 1, messy: 1 }, stance: { athletic: 6 },
    wrists: { bands: 3, none: 2 }, feet: { cleats: 3, shoes: 3 }, mark: { none: 8, freckles: 1 }, beard: 0.15,
  },
  sage: {
    o: { robe: 5, cloak: 1 }, hw: { hood: 2, hat: 2, none: 4 }, ac: { necklace: 2, cape: 2 }, w: { book: 3, staff: 2 },
    au: ['motes', 'halo'], b: { average: 2, slim: 2 },
    hair: { long: 2, bun: 2, slick: 1, braid: 1, bald: 1, waves: 1, sideswept: 1 }, stance: { arcane: 4, regal: 1, casual: 1 },
    wrists: { none: 4, bands: 1 }, feet: { sandals: 3, shoes: 2 }, mark: { none: 6, gem: 1, tattoo: 1 }, beard: 0.45,
  },
  chef: {
    o: { apron: 6 }, hw: { hat: 4, headband: 1, none: 2 }, ac: { scarf: 2, belt: 2 }, w: { pan: 5 },
    au: ['sparks', 'none'], b: { average: 2, broad: 2 },
    hair: { short: 2, bun: 2, buzz: 1, slick: 1, curly: 1, ponytail: 1 }, stance: { casual: 4, swagger: 1 },
    wrists: { none: 2, gloves: 1, bands: 1 }, feet: { shoes: 4, boots: 1 }, mark: { none: 6, freckles: 1 }, beard: 0.3,
  },
  ranger: {
    o: { cloak: 2, jacket: 2 }, hw: { hood: 3, hat: 2, none: 3 }, ac: { cape: 2, scarf: 2 }, w: { bow: 5 },
    au: ['leaves', 'none'], b: { slim: 3, average: 2 },
    hair: { ponytail: 2, braid: 2, shaggy: 2, messy: 1, long: 1, short: 1 }, stance: { sneaky: 3, athletic: 2 },
    wrists: { bracers: 3, gloves: 2, wraps: 1 }, feet: { boots: 5 }, mark: { none: 4, freckles: 2, scar: 1 }, beard: 0.2,
  },
  warlord: {
    o: { armor: 4, fur: 2 }, hw: { helmet: 2, crown: 1, horns: 1, none: 3 }, ac: { cape: 5 }, w: { sword: 3, hammer: 2 },
    au: ['flames', 'shadow'], b: { broad: 5 },
    hair: { mane: 2, long: 2, slick: 2, topknot: 1, mohawk: 1, bald: 1, undercut: 1, braid: 1 }, stance: { heavy: 4, regal: 3 },
    wrists: { bracers: 4, gloves: 1 }, feet: { greaves: 4, boots: 2 }, mark: { none: 3, scar: 3, tattoo: 1 }, beard: 0.45,
  },
  ordinary: {
    o: { jacket: 3, vest: 2, dress: 1, jersey: 1 }, hw: { none: 9, hat: 2, hood: 1, headband: 0.5 }, ac: { none: 4, scarf: 2, belt: 1, necklace: 1 }, w: { none: 3, fists: 1 },
    au: ['none'], b: { average: 3, slim: 2, small: 1 },
    hair: {
      short: 3, bob: 2, ponytail: 2, long: 2, curly: 2, sideswept: 2, bun: 1, buzz: 1, waves: 1, afro: 1, pigtails: 1,
      undercut: 1, messy: 1, braid: 1, twintails: 0.4, slick: 0.6, shaggy: 1, spiky: 0.5,
    },
    stance: { casual: 6, swagger: 1 }, wrists: { none: 6, bands: 1 }, feet: { shoes: 5, boots: 2, sandals: 1 },
    mark: { none: 8, freckles: 2 }, beard: 0.15,
  },
  glitch: {
    o: { cloak: 1, jacket: 2 }, hw: { none: 3, hood: 2 }, ac: { mask: 1, none: 1 }, w: { none: 1, fists: 1 },
    au: ['electric', 'sparks'], b: { average: 1, slim: 1 },
    hair: { undercut: 2, spiky: 2, mohawk: 2, messy: 1, hime: 1 }, stance: { arcane: 2, sneaky: 1, casual: 1 },
    wrists: { gloves: 1, bands: 1 }, feet: { boots: 2, shoes: 1 }, mark: { none: 2, tattoo: 2, gem: 1 }, beard: 0,
  },
  artisan: {
    o: { apron: 2, vest: 2 }, hw: { none: 5, helmet: 1, headband: 2 }, ac: { belt: 3, none: 1 }, w: { hammer: 3, book: 1 },
    au: ['sparks', 'none'], b: { average: 2, broad: 2 },
    hair: { short: 2, bun: 2, buzz: 1, ponytail: 1, messy: 1, shaggy: 1 }, stance: { casual: 3, heavy: 1 },
    wrists: { gloves: 4, wraps: 1 }, feet: { boots: 5 }, mark: { none: 6, scar: 1, freckles: 1 }, beard: 0.35,
  },
  bard: {
    o: { jacket: 2, dress: 1, cloak: 1 }, hw: { hat: 2, none: 5 }, ac: { scarf: 2, cape: 2 }, w: { book: 1, none: 1 },
    au: ['motes', 'sparks'], b: { slim: 2, average: 2 },
    hair: { curly: 2, shaggy: 2, waves: 2, sideswept: 2, pigtails: 1, braid: 1, afro: 1, bob: 1 }, stance: { swagger: 3, casual: 2 },
    wrists: { none: 3, bands: 2 }, feet: { boots: 3, shoes: 2 }, mark: { none: 5, freckles: 2, gem: 1 }, beard: 0.15,
  },
};

// ---------------------------------------------------------------------------
// tag rules — earlier rules win, explicit lexicon looks win over all of them
// ---------------------------------------------------------------------------

interface Rule {
  tags: string[];
  if?: (c: Ctx) => boolean;
  app?: { [K in keyof Appearance]?: Appearance[K] | Appearance[K][] };
  style?: { [K in keyof AppearanceStyle]?: AppearanceStyle[K] | NonNullable<AppearanceStyle[K]>[] };
  hair?: HairStyleId;
}

const ROBED: ReadonlySet<Archetype> = new Set(['celestial', 'sage', 'monk', 'mage', 'summoner', 'bard']);
const WARRIOR: ReadonlySet<Archetype> = new Set(['brawler', 'warlord', 'knight', 'striker', 'ranger', 'pirate', 'beast']);

const NICKNAME_KINGS: ReadonlySet<Archetype> = new Set(['striker', 'ordinary', 'chef', 'artisan']);

const RULES: Rule[] = [
  { tags: ['football', 'soccer'], app: { outfit: 'jersey', weapon: 'ball' }, style: { feet: 'cleats', emblem: 'number', stance: 'athletic', sleeves: 'short', collar: ['round', 'v'] } },
  { tags: ['basketball', 'baseball', 'tennis', 'golf', 'ball'], app: { outfit: 'jersey', weapon: 'ball' }, style: { feet: 'shoes', emblem: 'number', stance: 'athletic', wrists: 'bands' } },
  { tags: ['boxing', 'karate', 'taijutsu', 'kungfu', 'martial', 'fist'], app: { weapon: 'fists' }, style: { wrists: 'wraps', stance: 'martial' } },
  { tags: ['strawhat'], app: { headwear: 'strawhat' }, style: { feet: 'sandals' } },
  { tags: ['chef', 'cooking', 'baking'], app: { outfit: 'apron', weapon: 'pan', headwear: 'hat' }, style: { headVariant: 'chef' } },
  { tags: ['angel', 'seraph'], app: { accessory: 'wings', headwear: 'halo', auraStyle: 'halo' }, style: { feet: 'sandals', stance: 'regal' } },
  // Holy robes only for those who would wear them; a war god stays a warrior.
  {
    tags: ['divine', 'holy', 'god', 'messiah'], if: (c) => ROBED.has(c.archetype),
    app: { headwear: 'halo', outfit: 'robe', auraStyle: 'halo' }, style: { collar: 'high', feet: 'sandals', stance: 'regal', trim: '#d4af37' },
  },
  {
    tags: ['thunder', 'storm', 'war'], if: (c) => c.has('divine', 'god', 'demigod') && WARRIOR.has(c.archetype),
    app: { outfit: 'armor', accessory: 'cape', headwear: ['none', 'none', 'helmet'] },
    style: { headVariant: 'winged', collar: 'mantle', wrists: 'bracers', feet: 'boots', stance: 'heavy' },
  },
  { tags: ['divine', 'god', 'demigod'], if: (c) => WARRIOR.has(c.archetype), app: { accessory: 'cape' }, style: { trim: '#d4af37', wrists: 'bracers' } },
  { tags: ['ninja', 'shinobi'], app: { headwear: 'headband', weapon: 'shuriken' }, style: { headVariant: 'plate-band', feet: 'sandals', wrists: 'wraps', stance: 'sneaky' } },
  { tags: ['samurai'], hair: 'topknot', app: { weapon: 'sword' }, style: { headVariant: 'cloth-band', feet: 'sandals', stance: 'martial', collar: 'v' } },
  { tags: ['katana', 'swordsman', 'sword', 'blades'], app: { weapon: 'sword' } },
  { tags: ['pirate'], app: { headwear: ['hat', 'hat', 'headband'] }, style: { feet: 'boots', stance: 'swagger', mark: ['scar', 'eyepatch', 'none'] } },
  { tags: ['vampire', 'count'], app: { accessory: 'cape', outfit: 'cloak' }, style: { collar: 'high', stance: 'regal' } },
  { tags: ['queen', 'empress', 'princess'], app: { headwear: 'crown', accessory: 'cape' }, style: { headVariant: 'circlet', collar: 'mantle', stance: 'regal', trim: '#d4af37' } },
  // "King" as a nickname (a sports king, a kitchen king) earns no crown.
  { tags: ['king', 'emperor', 'ruler', 'crown', 'pharaoh', 'prince'], if: (c) => !NICKNAME_KINGS.has(c.archetype), app: { headwear: 'crown', accessory: 'cape' }, style: { collar: 'fur', stance: 'regal', trim: '#d4af37' } },
  { tags: ['death', 'scythe', 'shinigami'], app: { weapon: 'scythe', headwear: 'hood', auraStyle: 'shadow' }, style: { stance: 'sneaky' } },
  { tags: ['dragon'], app: { headwear: 'horns', accessory: 'wings', weapon: 'claws' }, style: { headVariant: 'straight', mark: 'stripes' } },
  { tags: ['demon', 'devil', 'infernal'], app: { headwear: 'horns', accessory: 'tail' }, style: { headVariant: 'curled' } },
  { tags: ['reindeer', 'deer', 'stag', 'antler'], app: { headwear: 'horns' }, style: { headVariant: 'antlers' } },
  { tags: ['mouse', 'rodent', 'rat', 'hamster'], app: { headwear: 'ears', accessory: 'tail' }, style: { headVariant: 'mouse', mark: 'whiskers' } },
  { tags: ['bear', 'panda'], app: { headwear: 'ears' }, style: { headVariant: 'bear' } },
  { tags: ['rabbit', 'bunny', 'hare'], app: { headwear: 'ears' }, style: { headVariant: 'rabbit' } },
  { tags: ['fox', 'kitsune'], app: { headwear: 'ears', accessory: 'tail' }, style: { headVariant: 'fox', mark: 'whiskers' } },
  { tags: ['wolf', 'dog', 'jackal', 'hound'], app: { headwear: 'ears', accessory: 'tail' }, style: { headVariant: 'wolf' } },
  { tags: ['lion', 'mane'], hair: 'mane', app: { headwear: 'ears', accessory: 'tail' }, style: { headVariant: 'cat' } },
  { tags: ['tiger', 'stripes'], app: { headwear: 'ears', accessory: 'tail' }, style: { headVariant: 'cat', mark: 'stripes' } },
  { tags: ['cat', 'leopard', 'panther', 'bat'], app: { headwear: 'ears', accessory: 'tail' }, style: { headVariant: 'cat', mark: 'whiskers' } },
  { tags: ['bird', 'wings', 'wing', 'fae', 'butterfly', 'insect'], app: { accessory: 'wings' } },
  { tags: ['tree', 'plant', 'flower', 'forest', 'leaf', 'garden'], app: { headwear: 'leaves', auraStyle: 'leaves' }, style: { feet: ['sandals', 'barefoot'], emblem: 'leaf' } },
  { tags: ['witch'], app: { headwear: 'hat', weapon: 'staff' }, style: { headVariant: 'witch' } },
  { tags: ['wizard', 'sorcerer', 'warlock'], app: { headwear: 'hat', weapon: 'staff' }, style: { headVariant: 'wizard' } },
  { tags: ['detective', 'deduction', 'spy'], app: { headwear: 'hat', outfit: 'cloak' }, style: { headVariant: 'fedora', collar: 'high', stance: 'sneaky' } },
  { tags: ['archery', 'bow', 'archer', 'hunt', 'hunter'], app: { weapon: 'bow' }, style: { wrists: 'bracers' } },
  { tags: ['hammer', 'forge', 'smith', 'axe'], app: { weapon: 'hammer' }, style: { wrists: 'gloves' } },
  { tags: ['book', 'wisdom', 'knowledge', 'study', 'writing', 'science', 'genius'], app: { weapon: 'book' } },
  { tags: ['soldier', 'military', 'general'], style: { wrists: 'gloves', feet: 'boots', collar: 'high' } },
  { tags: ['food', 'fruit', 'sweet'], app: { outfit: 'apron' } },
  { tags: ['mask', 'assassin', 'stealth', 'spy'], app: { accessory: 'mask' }, style: { stance: 'sneaky' } },
  { tags: ['music', 'song', 'flute', 'guitar'], style: { stance: 'swagger', emblem: 'star' } },
  { tags: ['fire', 'flame', 'lava', 'hell', 'explosion'], app: { auraStyle: 'flames' } },
  { tags: ['ice', 'snow', 'winter', 'frost', 'ice_queen'], app: { auraStyle: 'frost' } },
  { tags: ['lightning', 'thunder', 'electric', 'storm'], app: { auraStyle: 'electric' } },
  { tags: ['shadow', 'dark', 'night', 'undead'], app: { auraStyle: 'shadow' } },
  { tags: ['star', 'magic', 'spirit', 'soul', 'moon'], app: { auraStyle: 'motes' } },
];

// ---------------------------------------------------------------------------
// detail tables
// ---------------------------------------------------------------------------

const ELEMENT_AURA: Partial<Record<Element, Appearance['auraStyle']>> = {
  fire: 'flames', ice: 'frost', lightning: 'electric', dark: 'shadow', void: 'shadow', light: 'halo',
  nature: 'leaves', spirit: 'motes', wind: 'motes', metal: 'sparks', water: 'motes', earth: 'sparks',
};

const ELEMENT_EMBLEM: Record<Element, AppearanceStyle['emblem']> = {
  none: 'circle', fire: 'flame', water: 'wave', earth: 'crest', wind: 'wave', lightning: 'bolt', ice: 'star',
  light: 'star', dark: 'sigil', nature: 'leaf', void: 'sigil', metal: 'crest', spirit: 'circle',
};

const ELEMENT_EYES: Record<Element, string[]> = {
  none: ['#5a3a22', '#3d6b8a'], fire: ['#e8642a', '#d9a030'], water: ['#2f7fd0', '#3aa0c8'], earth: ['#a8743a', '#7a5a30'],
  wind: ['#3fbf9a', '#6ad0b0'], lightning: ['#f2c230', '#5ab0ff'], ice: ['#8fd8ff', '#bfe8ff'], light: ['#f0c040', '#ffd870'],
  dark: ['#a02a3a', '#7a4ab0'], nature: ['#4f9a3a', '#7ab840'], void: ['#9a5aff', '#c070ff'], metal: ['#8a9aac', '#b0bcc8'],
  spirit: ['#4fd8c8', '#8ae8e0'],
};
const NATURAL_EYES = ['#5a3a22', '#3d6b8a', '#4f7a3a', '#6b5a3a', '#2a2420', '#7a8a96', '#8a5a2a'];

const ELEMENT_TIP: Record<Element, string> = {
  none: '#c8b090', fire: '#ffb347', water: '#6fc3ff', earth: '#c8935a', wind: '#bff5df', lightning: '#fff3a0', ice: '#e8f6ff',
  light: '#fff6d0', dark: '#6a3d9a', nature: '#9be36b', void: '#b06cff', metal: '#e0e4ea', spirit: '#9ff5e8',
};

const BROWS: Record<Temperament, Weights<AppearanceStyle['brows']>> = {
  serene: { soft: 3, thin: 2 }, wrathful: { angled: 3, thick: 2, sharp: 1 }, playful: { soft: 3, thick: 1, thin: 1 },
  cold: { sharp: 3, thin: 2 }, noble: { sharp: 2, thin: 2, soft: 1 }, wild: { thick: 3, angled: 2 }, mysterious: { thin: 3, sharp: 2 },
};

const TEMPER_HAIR: Record<Temperament, HairStyleId[]> = {
  serene: ['long', 'waves', 'bun', 'braid'], wrathful: ['spiky', 'flare', 'mohawk'], playful: ['pigtails', 'twintails', 'curly', 'afro'],
  cold: ['sideswept', 'hime', 'slick', 'undercut'], noble: ['slick', 'long', 'braid', 'hime'], wild: ['messy', 'shaggy', 'mane', 'spiky'],
  mysterious: ['hime', 'sideswept', 'long'],
};

const ORDINARY_HATS: Weights<HeadVariant> = { cap: 4, beanie: 3, beret: 2, fedora: 1, wide: 1 };

/** Non-human bodies: creatures get a skin tint so they never read as a plain human. */
const CREATURE_TINT: [string[], string | null][] = [
  [['golem', 'clay', 'construct', 'stone'], '#9a8b76'],
  [['slime'], null],                 // palette primary
  [['ogre', 'troll', 'orc', 'goblin', 'swamp'], '#8fae5a'],
  [['skeleton', 'bone'], '#ece4d0'],
  [['ghost'], '#dfe8f4'],
];

// ---------------------------------------------------------------------------
// head variants
// ---------------------------------------------------------------------------

function variantFor(hw: Headwear, c: Ctx, rng: Rng): HeadVariant | undefined {
  const a = c.archetype;
  switch (hw) {
    case 'headband':
      if (c.has('ninja', 'shinobi')) return 'plate-band';
      if (a === 'striker' || c.has('sport', 'football', 'soccer', 'basketball', 'tennis', 'athlete')) return 'sweatband';
      if (a === 'pirate' || a === 'chef' || a === 'artisan' || c.has('pirate')) return 'bandana';
      if (a === 'brawler' || a === 'monk') return wpick(rng, { 'cloth-band': 3, sweatband: 1 });
      if (a === 'ordinary') return wpick(rng, { sweatband: 1, bandana: 1 });
      return 'cloth-band';
    case 'hat':
      if (c.has('chef', 'cooking', 'baking') || a === 'chef') return 'chef';
      if (c.has('witch')) return 'witch';
      if (c.has('wizard', 'sorcerer')) return 'wizard';
      if (a === 'pirate' || c.has('pirate')) return 'tricorn';
      if (c.has('detective')) return 'fedora';
      if (a === 'mage') return wpick(rng, { wizard: 3, witch: 2, wide: 1 });
      if (a === 'sage') return wpick(rng, { wizard: 2, wide: 2 });
      if (a === 'ranger') return wpick(rng, { wide: 3, cap: 1 });
      if (a === 'trickster') return wpick(rng, { top: 2, fedora: 1, beret: 1 });
      if (a === 'bard') return wpick(rng, { beret: 2, wide: 1, fedora: 1 });
      if (a === 'warlord') return 'tricorn';
      if (a === 'striker') return 'cap';
      if (a === 'brawler') return wpick(rng, { cap: 1, wide: 1 });
      return wpick(rng, ORDINARY_HATS);
    case 'crown':
      if (c.has('greek', 'roman', 'laurel', 'olympus')) return 'laurel';
      if (c.has('queen', 'empress', 'princess', 'elf')) return 'circlet';
      if (a === 'celestial') return wpick(rng, { circlet: 2, laurel: 1 });
      if (a === 'warlord' || c.has('demon', 'tyrant', 'king', 'emperor')) return 'spiked';
      return 'circlet';
    case 'helmet':
      if (c.has('norse', 'valkyrie', 'thunder')) return 'winged';
      if (c.has('viking', 'demon', 'barbarian')) return 'horned';
      if (a === 'knight') return wpick(rng, { visor: 3, open: 1 });
      if (a === 'warlord') return wpick(rng, { horned: 2, visor: 1 });
      return 'open';
    case 'horns':
      if (c.has('demon', 'devil', 'infernal')) return 'curled';
      if (c.has('reindeer', 'deer', 'stag')) return 'antlers';
      if (c.has('oni', 'goblin', 'imp', 'small')) return 'small';
      if (c.has('dragon', 'unicorn')) return 'straight';
      return wpick(rng, { curled: 1, straight: 1, small: 1 });
    case 'ears':
      if (c.has('mouse', 'rodent')) return 'mouse';
      if (c.has('bear', 'panda')) return 'bear';
      if (c.has('rabbit', 'bunny', 'moon_rabbit')) return 'rabbit';
      if (c.has('fox', 'kitsune')) return 'fox';
      if (c.has('wolf', 'dog', 'jackal', 'hound')) return 'wolf';
      if (c.has('cat', 'lion', 'tiger', 'bat', 'leopard')) return 'cat';
      return wpick(rng, { wolf: 2, cat: 2, fox: 1 });
    default:
      return undefined;
  }
}

/** Does an explicit variant belong to the chosen headwear? */
const VARIANTS_OF: Partial<Record<Headwear, HeadVariant[]>> = {
  headband: ['cloth-band', 'plate-band', 'sweatband', 'bandana'],
  hat: ['wizard', 'top', 'cap', 'beret', 'tricorn', 'witch', 'wide', 'beanie', 'chef', 'fedora', ...HATS3],
  crown: ['circlet', 'spiked', 'laurel'],
  helmet: ['visor', 'winged', 'horned', 'open', ...HELMETS3],
  horns: ['curled', 'antlers', 'straight', 'small'],
  ears: ['cat', 'fox', 'wolf', 'rabbit', 'bear', 'mouse', ...EARS3],
};

// ---------------------------------------------------------------------------
// the designer
// ---------------------------------------------------------------------------

/** Put on what is still missing; a hat brings its own shape and colour, a tool its own picture. */
function wear(look: Look, sty: Style, l: LookHint): void {
  const st = { ...(l.style ?? {}) } as Record<string, unknown>;
  if (look.headwear !== undefined) { delete st.headVariant; delete st.hatTint; }
  if (look.weapon !== undefined) { delete st.prop; delete st.propTint; }
  if (look.outfit !== undefined) { delete st.cut; delete st.pattern; delete st.pantsTint; }
  for (const [k, v] of Object.entries(l.appearance)) set(look, k as keyof Look, v);
  for (const [k, v] of Object.entries(st)) set(sty, k as keyof Style, v);
}

export function designLook(input: LookContext): Appearance {
  const tagSet = new Set(input.tags);
  const c: Ctx = {
    ...input,
    has: (...t: string[]) => t.some((x) => tagSet.has(x)),
    weak: input.rank === 'E' || input.rank === 'D',
    strong: input.rank === 'S' || input.rank === 'A',
    icon: input.flags.includes('icon'),
    designed: !!input.dressed || input.looks.some((l) => Object.keys(l.style ?? {}).length > 0),
  };
  const rng = new Rng(`look|${input.seed}`);
  const d = ARCH[c.archetype] ?? ARCH.ordinary;

  // 1) explicit lexicon looks, strongest word first
  const look: Look = {};
  const sty: Style = {};
  for (const l of c.looks) wear(look, sty, l);
  if (c.dressed) {
    set(look, 'headwear', 'none');
    set(look, 'accessory', c.strong && rng.chance(0.6) ? 'cape' : 'none');
  }
  const explicitHeadwear = look.headwear !== undefined;
  const explicitAura = look.auraStyle !== undefined;
  const explicitAccessory = look.accessory !== undefined;

  // 2) tag rules
  for (const r of RULES) {
    if (!c.has(...r.tags)) continue;
    if (r.if && !r.if(c)) continue;
    for (const [k, v] of Object.entries(r.app ?? {})) set(look, k as keyof Look, Array.isArray(v) ? rng.pick(v as readonly unknown[]) : v);
    for (const [k, v] of Object.entries(r.style ?? {})) set(sty, k as keyof Style, Array.isArray(v) ? rng.pick(v as readonly unknown[]) : v);
    if (r.hair) set(look, 'hairStyle', HS(r.hair));
  }

  // 3) everyday clothes, then a real cut the archetype may wear
  if (c.base) wear(look, sty, c.base);
  if (look.outfit === undefined) {
    const cuts = ARCH_CUT[c.archetype]?.[c.gender === 'female' ? 'f' : 'm'];
    const cut = cuts && rng.weighted(cuts.map(([item, w]) => ({ item, w })));
    if (cut) wear(look, sty, hintOf({ outfit: cut }));
  }

  // 4) archetype defaults
  const app: Appearance = {
    bodyType: look.bodyType ?? wpick(rng, d.b),
    hairStyle: look.hairStyle ?? HS(pickHair(c, d, rng)),
    eyeStyle: look.eyeStyle ?? rng.int(0, 5),
    outfit: look.outfit ?? wpick(rng, c.gender === 'male' ? { ...d.o, dress: 0 } : d.o),
    headwear: look.headwear ?? wpick(rng, d.hw),
    accessory: look.accessory ?? wpick(rng, d.ac),
    weapon: look.weapon ?? wpick(rng, d.w),
    auraStyle: look.auraStyle ?? (rng.chance(0.6) ? ELEMENT_AURA[c.elements[0]] ?? rng.pick(d.au) : rng.pick(d.au)),
  };
  // Humble names start humble: no aura unless the name itself demands one...
  if (c.weak && !explicitAura) app.auraStyle = 'none';
  // ...and regalia must be earned or named, never rolled.
  if (c.weak) {
    if (app.headwear === 'crown' && !explicitHeadwear) app.headwear = 'none';
    if (app.headwear === 'halo' && !explicitHeadwear) app.headwear = 'hood';
    if (app.accessory === 'wings' && !explicitAccessory) app.accessory = 'cape';
  }
  app.hairStyle = Math.max(0, Math.min(HAIR_STYLES.length - 1, Math.round(app.hairStyle)));
  app.style = designStyle(app, sty, c, d, rng);
  return app;
}

const HER_HAIR: Weights<HairStyleId> = { bald: 0, buzz: 0.02, mohawk: 0.1, mane: 0.1, topknot: 0.3, slick: 0.2, short: 0.25, spiky: 0.2, undercut: 0.3, long: 2.2, waves: 2.4, ponytail: 2, bob: 2, braid: 2, bun: 1.6, pigtails: 1.3, twintails: 1.2, hime: 1.6 };
const HIS_HAIR: Weights<HairStyleId> = { pigtails: 0, twintails: 0, hime: 0.05, bob: 0.08, bun: 0.15, long: 0.25, waves: 0.3, braid: 0.02, ponytail: 0.2 };

function pickHair(c: Ctx, d: ArchLook, rng: Rng): HairStyleId {
  const w: Weights<HairStyleId> = { ...d.hair };
  for (const h of TEMPER_HAIR[c.temperament]) w[h] = (w[h] ?? 0) + 0.8;
  // A little of everything so two names of the same archetype rarely match.
  for (const h of HAIR_STYLES) w[h] = (w[h] ?? 0) + 0.15;
  // The flame-like silhouette is a powered-up look: rare below the top ranks.
  if (!c.strong) w.flare = (w.flare ?? 0) * 0.15;
  const by = c.gender === 'female' ? HER_HAIR : HIS_HAIR;
  for (const h of HAIR_STYLES) w[h] = (w[h] ?? 0) * (by[h] ?? 1);
  if (c.weak) { w.bald = (w.bald ?? 0) * 0.5; w.mane = (w.mane ?? 0) * 0.4; }
  return wpick(rng, w);
}

function sleevesFor(app: Appearance, c: Ctx, rng: Rng): AppearanceStyle['sleeves'] {
  switch (app.outfit) {
    case 'gi': return c.archetype === 'brawler' && rng.chance(0.3) ? 'none' : 'short';
    case 'vest': return 'none';
    case 'jersey': return 'short';
    case 'armor': case 'robe': case 'cloak': return 'long';
    case 'fur': return c.archetype === 'beast' ? 'torn' : rng.pick(['none', 'torn'] as const);
    case 'dress': return rng.pick(['none', 'short', 'long'] as const);
    case 'apron': return rng.pick(['short', 'long'] as const);
    default: return rng.pick(['long', 'long', 'short'] as const);
  }
}

function collarFor(app: Appearance, c: Ctx, rng: Rng): AppearanceStyle['collar'] {
  switch (app.outfit) {
    case 'robe': return rng.pick(['high', 'v', 'mantle'] as const);
    case 'cloak': return rng.pick(['high', 'mantle'] as const);
    case 'armor': return c.archetype === 'warlord' ? rng.pick(['fur', 'mantle'] as const) : 'mantle';
    case 'gi': return 'v';
    case 'jersey': return rng.pick(['round', 'v'] as const);
    case 'jacket': return rng.pick(['high', 'round', 'v'] as const);
    case 'vest': return rng.pick(['none', 'v'] as const);
    case 'dress': return rng.pick(['v', 'round', 'none'] as const);
    case 'fur': return 'fur';
    default: return 'round';
  }
}

function bodyTintFor(c: Ctx, palette: Palette): string | undefined {
  for (const [tags, tint] of CREATURE_TINT) if (c.has(...tags)) return tint ?? hexMix(palette.primary, '#ffffff', 0.25);
  if (c.has('undead') && !c.has('blood', 'vampire') && c.archetype !== 'reaper') return '#a3b38c';
  if (c.has('pokemon', 'digimon') && c.archetype === 'beast') return hexMix(palette.primary, palette.skin, 0.15);
  // Animal concepts (Wolf, Tiger, Black Bear) wear their fur; famous people with beast archetypes stay human.
  if (c.archetype === 'beast' && !c.icon && !c.flags.includes('person') && c.has('animal', 'creature')) {
    return hexMix(palette.skin, palette.hair, 0.45);
  }
  return undefined;
}

function designStyle(app: Appearance, sty: Style, c: Ctx, d: ArchLook, rng: Rng): AppearanceStyle {
  const el = c.elements[0] ?? 'none';
  const pal = c.palette;
  const bodyTint = okHex(sty.bodyTint) ? sty.bodyTint : bodyTintFor(c, pal);
  const creature = !!bodyTint;
  const bald = HAIR_STYLES[app.hairStyle] === 'bald';

  // head variant: explicit if it fits the headwear, otherwise resolved from context
  let headVariant: HeadVariant | undefined = sty.headVariant;
  const fits = VARIANTS_OF[app.headwear];
  if (!fits) headVariant = undefined;
  else if (!headVariant || !fits.includes(headVariant)) headVariant = variantFor(app.headwear, c, rng);
  // A metal forehead plate is a ninja's mark, never anyone else's.
  if (headVariant === 'plate-band' && !c.has('ninja', 'shinobi')) headVariant = 'cloth-band';
  // Top hats are a showman's: ordinary people do not roll them.
  if (headVariant === 'top' && c.archetype === 'ordinary' && sty.headVariant !== 'top') headVariant = wpick(rng, ORDINARY_HATS);

  const markW: Weights<AppearanceStyle['mark']> = { ...d.mark };
  if (c.weak) markW.none = (markW.none ?? 0) + 4;
  const mark = sty.mark ?? (c.designed || c.icon ? 'none' : wpick(rng, markW));

  const facialHair = c.gender === 'female' ? 'none' : sty.facialHair ?? (creature || app.bodyType === 'small' || !rng.chance(d.beard)
    ? 'none'
    : wpick(rng, c.archetype === 'sage' || c.archetype === 'warlord' ? { full: 3, goatee: 1, mustache: 1 } : { stubble: 3, goatee: 1, full: 1, mustache: 1 }));

  const eyeColor = okHex(sty.eyeColor) ? sty.eyeColor
    : !c.weak && !c.designed && !c.icon && c.archetype !== 'ordinary' && el !== 'none' && rng.chance(c.strong ? 0.85 : 0.6) ? rng.pick(ELEMENT_EYES[el])
      : rng.pick(NATURAL_EYES);

  const tintChance = c.rank === 'S' ? 0.45 : c.rank === 'A' ? 0.3 : c.rank === 'B' ? 0.15 : c.rank === 'C' ? 0.08
    : ['trickster', 'bard', 'glitch'].includes(c.archetype) ? 0.1 : 0.03;
  const hairTint = okHex(sty.hairTint) ? sty.hairTint : !bald && !c.designed && !c.icon && rng.chance(tintChance)
    ? (c.archetype === 'ordinary' || el === 'none' ? hexMix(pal.hair, pal.accent, 0.6) : hexMix(pal.hair, ELEMENT_TIP[el], 0.7))
    : undefined;

  let hairFx: AppearanceStyle['hairFx'] = sty.hairFx;
  if (!hairFx) {
    hairFx = 'none';
    if (c.strong && !bald && !c.icon) {
      const p = c.rank === 'S' ? 0.5 : 0.25;
      if ((el === 'fire' || el === 'lightning') && rng.chance(p)) hairFx = 'flicker';
      else if (el === 'light' && rng.chance(p)) hairFx = 'glow';
      else if ((el === 'spirit' || el === 'void' || c.has('ki')) && rng.chance(p * 0.8)) hairFx = 'float';
    }
  }
  if (bald) hairFx = 'none';

  const trim = okHex(sty.trim) ? sty.trim
    : c.archetype === 'knight' ? '#d8dde6'
      : (c.archetype === 'warlord' || c.archetype === 'celestial') && !c.weak ? '#d4af37'
        : c.strong && rng.chance(0.3) ? pal.glow : pal.accent;

  const emblemChance = c.rank === 'S' ? 0.8 : c.rank === 'A' ? 0.65 : c.rank === 'B' || c.rank === 'C' ? 0.45 : 0.12;
  const emblem: AppearanceStyle['emblem'] = sty.emblem ?? (
    c.archetype === 'striker' && app.outfit === 'jersey' ? 'number'
      : !rng.chance(emblemChance) ? 'none'
        : (c.archetype === 'knight' || c.archetype === 'warlord') && rng.chance(0.5) ? 'crest'
          : c.archetype === 'ordinary' ? rng.pick(['circle', 'star', 'none'] as const)
            : ELEMENT_EMBLEM[el]);

  const wrists = sty.wrists ?? (app.outfit === 'armor' ? 'bracers' : wpick(rng, d.wrists));
  const feet = sty.feet ?? (app.outfit === 'armor' ? (rng.chance(0.7) ? 'greaves' : 'boots')
    : creature && c.archetype === 'beast' ? 'barefoot'
      : app.outfit === 'jersey' && c.archetype !== 'striker' ? 'shoes'
        : wpick(rng, d.feet));

  const stance = sty.stance ?? (
    app.headwear === 'crown' && !c.weak ? 'regal'
      : app.outfit === 'jersey' && c.archetype !== 'ordinary' ? 'athletic'
        : wpick(rng, d.stance));

  const out: AppearanceStyle = {
    hairFx,
    brows: sty.brows ?? wpick(rng, BROWS[c.temperament]),
    eyeColor,
    mark,
    facialHair,
    sleeves: sty.sleeves ?? sleevesFor(app, c, rng),
    collar: sty.collar ?? collarFor(app, c, rng),
    trim,
    emblem,
    wrists,
    feet,
    stance,
  };
  out.gender = c.gender;
  if (sty.cut) out.cut = sty.cut;
  if (sty.pattern && (sty.pattern as string) !== 'none') out.pattern = sty.pattern;
  if (sty.eyewear && (sty.eyewear as string) !== 'none') out.eyewear = sty.eyewear;
  if (sty.back && (sty.back as string) !== 'none') out.back = sty.back;
  if (sty.prop && app.weapon !== 'none') { out.prop = sty.prop; if (okHex(sty.propTint)) out.propTint = sty.propTint; }
  if ((headVariant || app.headwear === 'hood') && okHex(sty.hatTint)) out.hatTint = sty.hatTint;
  if (okHex(sty.pantsTint)) out.pantsTint = sty.pantsTint;
  if (headVariant) out.headVariant = headVariant;
  if (hairTint) out.hairTint = hairTint;
  if (bodyTint) out.bodyTint = bodyTint;
  return out;
}
