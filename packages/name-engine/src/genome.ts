// Genome generation: elements, archetype, tags, concept, temperament, palette,
// appearance and flags — everything other systems read from a name.
import { Rng, type Appearance, type Archetype, type Element, type NameGenome, type Palette } from '@fate/shared';
import type { LexEntry } from './lexicon/index';
import { soundProfile } from './phonetics';
import type { ScoreResult, ScoredSegment } from './score';

export const ELEMENTS_ALL: readonly Element[] = ['none', 'fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit'];
export const ARCHETYPES_ALL: readonly Archetype[] = ['celestial', 'mage', 'reaper', 'brawler', 'knight', 'pirate', 'ninja', 'trickster', 'beast', 'summoner', 'monk', 'striker', 'sage', 'chef', 'ranger', 'warlord', 'ordinary', 'glitch', 'artisan', 'bard'];

const MIRROR_ELEMENT: Record<Element, Element> = {
  none: 'void', fire: 'ice', water: 'fire', earth: 'wind', wind: 'earth', lightning: 'earth', ice: 'fire',
  light: 'dark', dark: 'light', nature: 'void', void: 'light', metal: 'nature', spirit: 'void',
};

// ---------------------------------------------------------------------------
// Elements & archetype
// ---------------------------------------------------------------------------

/** Sound-symbolic element guess for names without meaning. */
function phoneticElement(word: string, rng: Rng): Element {
  const s = soundProfile(word);
  const cand: { item: Element; w: number }[] = [
    { item: 'fire', w: 0.4 + (word.match(/[rf]/g)?.length ?? 0) * 0.6 + s.harsh },
    { item: 'water', w: 0.4 + (word.match(/[lmw]/g)?.length ?? 0) * 0.5 + s.dark },
    { item: 'earth', w: 0.4 + (word.match(/[gdbk]/g)?.length ?? 0) * 0.5 },
    { item: 'wind', w: 0.4 + (word.match(/[hwfv]/g)?.length ?? 0) * 0.5 + s.sibilant },
    { item: 'lightning', w: 0.3 + (word.match(/[zxkq]/g)?.length ?? 0) * 0.9 },
    { item: 'ice', w: 0.3 + (word.match(/[iy]/g)?.length ?? 0) * 0.3 + (word.match(/[kc]/g)?.length ?? 0) * 0.2 },
    { item: 'light', w: 0.3 + s.bright * 2 },
    { item: 'dark', w: 0.3 + s.dark * 2 + (word.match(/[mn]/g)?.length ?? 0) * 0.2 },
    { item: 'nature', w: 0.3 + (word.match(/[lv]/g)?.length ?? 0) * 0.4 },
    { item: 'spirit', w: 0.3 + s.soft },
  ];
  return rng.weighted(cand);
}

function pickElements(r: ScoreResult, flags: Set<string>, canonical: string, rng: Rng): Element[] {
  const ordered = orderedContent(r);
  const out: Element[] = [];
  for (const s of ordered) {
    for (const el of (s.entry?.elements ?? []) as Element[]) {
      if (el !== 'none' && ELEMENTS_ALL.includes(el) && !out.includes(el)) out.push(el);
    }
  }
  if (!out.length) out.push(phoneticElement(canonical, rng));
  if (flags.has('mirror')) out[0] = MIRROR_ELEMENT[out[0]];
  return [...new Set(out)].slice(0, 2);
}

/** Main segment first, then the others in name order. */
function orderedContent(r: ScoreResult): ScoredSegment[] {
  if (!r.main) return r.content;
  return [r.main, ...r.content.filter((s) => s !== r.main)];
}

function phoneticArchetype(word: string, rng: Rng): Archetype {
  const s = soundProfile(word);
  return rng.weighted<Archetype>([
    { item: 'warlord', w: 0.2 + s.harsh * 2 },
    { item: 'brawler', w: 0.2 + s.harsh * 1.5 },
    { item: 'ninja', w: 0.2 + s.sibilant * 2 },
    { item: 'trickster', w: 0.2 + s.sibilant + s.bright },
    { item: 'mage', w: 0.25 + s.soft },
    { item: 'sage', w: 0.2 + s.dark + s.soft * 0.5 },
    { item: 'bard', w: 0.2 + s.soft + s.bright },
    { item: 'ranger', w: 0.25 },
    { item: 'knight', w: 0.2 + s.dark * 0.5 },
    { item: 'summoner', w: 0.15 + s.soft * 0.5 },
  ]);
}

function pickArchetype(r: ScoreResult, flags: Set<string>, canonical: string, rng: Rng): Archetype {
  if (flags.has('glitch')) return 'glitch';
  // English is head-final: the last noun carries the identity ("Black Bear" is a bear).
  const nouns = r.content.filter((s) => s.entry && s.entry.pos !== 'adj' && s.entry.archetype !== 'ordinary');
  const head = nouns[nouns.length - 1];
  const strongest = r.main?.entry && r.main.entry.archetype !== 'ordinary' ? r.main : undefined;
  const pick = (head && strongest && strongest.P > head.P + 25 ? strongest : head) ?? strongest;
  if (pick?.entry) return pick.entry.archetype as Archetype;
  if (r.content.some((s) => s.entry)) {
    const any = r.content.find((s) => s.entry && s.entry.archetype !== 'ordinary');
    return (any?.entry?.archetype as Archetype) ?? 'ordinary';
  }
  return phoneticArchetype(canonical, rng);
}

// ---------------------------------------------------------------------------
// Tags, concept, temperament
// ---------------------------------------------------------------------------

const HIDDEN_TAGS = new Set(['mundane', 'noun', 'adj', 'verb', 'other', 'explicit', 'connector']);

function pickTags(r: ScoreResult, flags: Set<string>): string[] {
  const tags: string[] = [];
  for (const s of orderedContent(r)) for (const t of s.entry?.tags ?? []) if (!HIDDEN_TAGS.has(t) && !tags.includes(t)) tags.push(t);
  if (flags.has('glitch')) tags.push('glitch');
  if (flags.has('swarm')) tags.push('swarm');
  if (flags.has('mirror')) tags.push('inverse');
  if (!tags.length) tags.push('unwritten');
  return tags.slice(0, 10);
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function pickConcept(r: ScoreResult, flags: Set<string>): string {
  if (flags.has('glitch')) return 'a glitch in the world';
  const segs = r.content;
  const main = r.main;
  if (!main?.entry) return segs.length > 1 ? 'a name the world has never spoken' : 'an unwritten soul';
  let core = main.entry.concept;
  if (flags.has('echo')) core = `an echo of ${stripArticle(core)}`;
  if (flags.has('mirror')) core = `the mirror of ${stripArticle(core)}`;
  if (flags.has('swarm')) core = `a host of ${stripArticle(core)}`;
  if (segs.length === 1) return core;
  const mods = segs.filter((s) => s !== main);
  const adjs = mods.filter((s) => s.entry?.pos === 'adj').map((s) => s.seg.text);
  const nouns = mods.filter((s) => s.entry && s.entry.pos !== 'adj').map((s) => s.seg.text);
  const unknown = mods.filter((s) => !s.entry).map((s) => cap(s.seg.text));
  let out = core;
  if (adjs.length) out = `${adjs.join(', ')} ${stripArticle(out)}`;
  if (nouns.length) out = `${out} of ${nouns.join(' and ')}`;
  if (unknown.length) out = `${out} called ${unknown.join(' ')}`;
  return out;
}

function stripArticle(s: string): string {
  return s.replace(/^(a|an|the)\s+/i, '');
}

type Temperament = NameGenome['temperament'];

function pickTemperament(elements: Element[], archetype: Archetype, tags: string[], rng: Rng): Temperament {
  const w: Record<Temperament, number> = { serene: 1, wrathful: 1, playful: 1, cold: 1, noble: 1, wild: 1, mysterious: 1 };
  const byEl: Partial<Record<Element, Temperament>> = {
    fire: 'wrathful', water: 'serene', earth: 'noble', wind: 'playful', lightning: 'wild', ice: 'cold',
    light: 'noble', dark: 'mysterious', nature: 'serene', void: 'mysterious', metal: 'cold', spirit: 'serene',
  };
  const byArch: Partial<Record<Archetype, Temperament>> = {
    celestial: 'noble', mage: 'mysterious', reaper: 'cold', brawler: 'wrathful', knight: 'noble', pirate: 'wild',
    ninja: 'cold', trickster: 'playful', beast: 'wild', summoner: 'mysterious', monk: 'serene', striker: 'playful',
    sage: 'serene', chef: 'playful', ranger: 'wild', warlord: 'wrathful', glitch: 'mysterious', bard: 'playful', artisan: 'noble',
  };
  if (elements[0] && byEl[elements[0]]) w[byEl[elements[0]]!] += 4;
  if (elements[1] && byEl[elements[1]]) w[byEl[elements[1]]!] += 1.5;
  if (byArch[archetype]) w[byArch[archetype]!] += 5;
  if (tags.some((t) => ['food', 'cute', 'joke', 'party', 'sweet'].includes(t))) w.playful += 4;
  if (tags.some((t) => ['king', 'queen', 'royal', 'holy', 'divine'].includes(t))) w.noble += 3;
  if (tags.some((t) => ['death', 'shadow', 'ghost', 'curse'].includes(t))) w.mysterious += 2;
  return rng.weighted((Object.keys(w) as Temperament[]).map((item) => ({ item, w: w[item] })));
}

// ---------------------------------------------------------------------------
// Palette — harmonious, element driven
// ---------------------------------------------------------------------------

interface HueSpec { h: number; s: number; l: number }

const ELEMENT_HUE: Record<Element, HueSpec> = {
  none: { h: 30, s: 18, l: 50 },
  fire: { h: 12, s: 82, l: 52 },
  water: { h: 205, s: 70, l: 48 },
  earth: { h: 30, s: 45, l: 40 },
  wind: { h: 158, s: 48, l: 58 },
  lightning: { h: 50, s: 92, l: 55 },
  ice: { h: 192, s: 70, l: 70 },
  light: { h: 46, s: 88, l: 68 },
  dark: { h: 262, s: 38, l: 26 },
  nature: { h: 112, s: 50, l: 42 },
  void: { h: 278, s: 55, l: 22 },
  metal: { h: 212, s: 14, l: 58 },
  spirit: { h: 176, s: 52, l: 60 },
};

const SKIN = ['#f6d7c3', '#eec4a4', '#e0ac8a', '#c98e6a', '#a86f4e', '#7d5036', '#5a3a28', '#f3e1d4'];

function hsl(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number): number => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number): number => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x: number): string => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

function pickPalette(elements: Element[], archetype: Archetype, rng: Rng, look: Partial<Palette>): Palette {
  const e1 = ELEMENT_HUE[elements[0] ?? 'none'];
  const e2 = ELEMENT_HUE[elements[1] ?? elements[0] ?? 'none'];
  const baseHue = elements[0] === 'none' || !elements[0] ? rng.int(0, 359) : e1.h + rng.range(-8, 8);
  const primary = hsl(baseHue, e1.s + rng.range(-6, 6), e1.l + rng.range(-5, 5));
  const secondary = elements[1]
    ? hsl(e2.h + rng.range(-6, 6), e2.s * 0.85, Math.max(18, e2.l - 10))
    : hsl(baseHue + rng.pick([-28, 28, 180]), e1.s * 0.55, Math.max(16, e1.l - 18));
  // Accent: split-complement or analogous of the primary — vivid but never neon-clashing.
  const accentHue = baseHue + rng.pick([150, 210, 35, -35]);
  const accent = hsl(accentHue, 58 + rng.range(0, 16), 56 + rng.range(-4, 8));
  const glowSrc = elements.includes('light') ? ELEMENT_HUE.light : elements.includes('void') || elements.includes('dark') ? { h: 275, s: 80, l: 70 } : e1;
  const glow = hsl(glowSrc.h, Math.min(100, glowSrc.s + 10), Math.min(86, glowSrc.l + 22));
  const skin = archetype === 'glitch' ? hsl(rng.pick([190, 280, 300]), 20, 78) : rng.pick(SKIN);
  const hairByEl: Partial<Record<Element, string[]>> = {
    fire: ['#b8321f', '#d1561e', '#7a1f14'], ice: ['#e8f4ff', '#bcd9ee', '#f2f2f2'], light: ['#f4d77a', '#fff1c1', '#e8c062'],
    dark: ['#1a1622', '#2b2236', '#0f0f14'], nature: ['#3f6d2e', '#6b4a2b', '#8a6a3a'], lightning: ['#f6d33c', '#e9e2a0', '#2a2a2a'],
    water: ['#2a5ca8', '#1d3557', '#4a3b2a'], void: ['#3a1d5c', '#120a1e', '#e8e8f0'], metal: ['#a6adb8', '#dcdfe4', '#4a4f57'],
    spirit: ['#9fe3d8', '#f2f2f2', '#4a6b8a'], wind: ['#c5e8d6', '#6b4a2b', '#e8d8b0'], earth: ['#5a3a22', '#7a5230', '#2b1d14'],
  };
  const natural = ['#2b1d14', '#4a3020', '#7a5230', '#c49a5a', '#1a1a1a'];
  const hair = rng.chance(0.55) && hairByEl[elements[0] ?? 'none'] ? rng.pick(hairByEl[elements[0]]!) : rng.pick(natural);
  return { primary, secondary, accent, skin, hair, glow, ...look };
}

// ---------------------------------------------------------------------------
// Appearance
// ---------------------------------------------------------------------------

type Look = Partial<Appearance>;

const ARCH_LOOK: Record<Archetype, { o: Appearance['outfit'][]; hw: Appearance['headwear'][]; ac: Appearance['accessory'][]; w: Appearance['weapon'][]; au: Appearance['auraStyle'][]; b: Appearance['bodyType'][] }> = {
  celestial: { o: ['robe'], hw: ['halo', 'crown', 'none'], ac: ['wings', 'cape', 'necklace'], w: ['staff', 'book'], au: ['halo', 'motes'], b: ['average', 'slim'] },
  mage: { o: ['robe', 'cloak'], hw: ['hat', 'hood', 'none'], ac: ['cape', 'necklace', 'none'], w: ['staff', 'book'], au: ['motes', 'sparks'], b: ['slim', 'average'] },
  reaper: { o: ['cloak', 'robe'], hw: ['hood', 'horns', 'none'], ac: ['cape', 'mask', 'none'], w: ['scythe', 'sword'], au: ['shadow', 'motes'], b: ['slim', 'average'] },
  brawler: { o: ['gi', 'vest', 'jacket'], hw: ['headband', 'none'], ac: ['belt', 'scarf', 'none'], w: ['fists', 'hammer'], au: ['sparks', 'flames'], b: ['broad', 'average'] },
  knight: { o: ['armor'], hw: ['helmet', 'none'], ac: ['cape', 'belt'], w: ['sword', 'hammer'], au: ['halo', 'sparks', 'none'], b: ['broad', 'average'] },
  pirate: { o: ['vest', 'jacket', 'cloak'], hw: ['hat', 'headband'], ac: ['cape', 'scarf', 'belt'], w: ['sword', 'fists'], au: ['none', 'sparks'], b: ['average', 'broad'] },
  ninja: { o: ['gi', 'cloak'], hw: ['headband', 'hood'], ac: ['mask', 'scarf'], w: ['shuriken', 'sword'], au: ['shadow', 'none'], b: ['slim'] },
  trickster: { o: ['jacket', 'cloak', 'vest'], hw: ['hat', 'hood', 'none'], ac: ['mask', 'scarf', 'cape'], w: ['staff', 'book', 'ball'], au: ['sparks', 'motes'], b: ['slim', 'small'] },
  beast: { o: ['fur', 'vest'], hw: ['ears', 'horns'], ac: ['tail'], w: ['claws', 'fists'], au: ['none', 'sparks'], b: ['average', 'broad'] },
  summoner: { o: ['robe', 'cloak'], hw: ['hood', 'leaves', 'none'], ac: ['necklace', 'cape'], w: ['book', 'staff'], au: ['motes', 'leaves'], b: ['slim', 'average'] },
  monk: { o: ['gi', 'robe'], hw: ['none', 'headband'], ac: ['necklace', 'belt'], w: ['fists', 'staff'], au: ['motes', 'halo'], b: ['average', 'broad'] },
  striker: { o: ['jersey'], hw: ['headband', 'none'], ac: ['none', 'scarf'], w: ['ball', 'fists'], au: ['sparks', 'none'], b: ['slim', 'average'] },
  sage: { o: ['robe'], hw: ['hood', 'hat', 'none'], ac: ['necklace', 'cape'], w: ['book', 'staff'], au: ['motes', 'halo'], b: ['average', 'slim'] },
  chef: { o: ['apron'], hw: ['hat', 'headband'], ac: ['scarf', 'belt'], w: ['pan'], au: ['sparks', 'none'], b: ['average', 'broad'] },
  ranger: { o: ['cloak', 'jacket'], hw: ['hood', 'hat'], ac: ['cape', 'scarf'], w: ['bow'], au: ['leaves', 'none'], b: ['slim', 'average'] },
  warlord: { o: ['armor', 'fur'], hw: ['helmet', 'crown', 'horns'], ac: ['cape'], w: ['sword', 'hammer'], au: ['flames', 'shadow'], b: ['broad'] },
  ordinary: { o: ['jacket', 'vest', 'dress', 'jersey'], hw: ['none', 'hat'], ac: ['none', 'scarf', 'belt'], w: ['none', 'fists'], au: ['none'], b: ['average', 'slim', 'small'] },
  glitch: { o: ['cloak', 'jacket'], hw: ['none', 'hood'], ac: ['mask', 'none'], w: ['none', 'fists'], au: ['electric', 'sparks'], b: ['average', 'slim'] },
  artisan: { o: ['apron', 'vest'], hw: ['none', 'helmet', 'headband'], ac: ['belt', 'none'], w: ['hammer', 'book'], au: ['sparks', 'none'], b: ['average', 'broad'] },
  bard: { o: ['jacket', 'dress', 'cloak'], hw: ['hat', 'none'], ac: ['scarf', 'cape'], w: ['book', 'none'], au: ['motes', 'sparks'], b: ['slim', 'average'] },
};

/** Tag → appearance hints, strongest first. Applied in order; earlier wins. */
const TAG_LOOK: [string[], Look][] = [
  [['football', 'soccer', 'basketball', 'baseball', 'tennis', 'golf', 'ball'], { outfit: 'jersey', weapon: 'ball' }],
  [['strawhat'], { headwear: 'strawhat' }],
  [['chef', 'cooking', 'baking'], { outfit: 'apron', weapon: 'pan', headwear: 'hat' }],
  [['angel', 'seraph'], { accessory: 'wings', headwear: 'halo', auraStyle: 'halo' }],
  [['divine', 'holy', 'god', 'messiah'], { headwear: 'halo', outfit: 'robe', auraStyle: 'halo' }],
  [['ninja', 'shinobi'], { headwear: 'headband', weapon: 'shuriken' }],
  [['samurai', 'katana', 'swordsman', 'sword'], { weapon: 'sword' }],
  [['pirate'], { headwear: 'hat' }],
  [['king', 'queen', 'emperor', 'empress', 'crown', 'ruler'], { headwear: 'crown', accessory: 'cape' }],
  [['death', 'scythe', 'shinigami'], { weapon: 'scythe', headwear: 'hood', auraStyle: 'shadow' }],
  [['dragon'], { headwear: 'horns', accessory: 'wings', weapon: 'claws' }],
  [['demon', 'devil', 'infernal'], { headwear: 'horns', accessory: 'tail' }],
  [['wolf', 'cat', 'fox', 'dog', 'rabbit', 'lion', 'tiger'], { headwear: 'ears', accessory: 'tail' }],
  [['bird', 'wings', 'wing', 'fae', 'butterfly'], { accessory: 'wings' }],
  [['tree', 'plant', 'flower', 'forest', 'leaf', 'garden'], { headwear: 'leaves', auraStyle: 'leaves' }],
  [['vampire'], { accessory: 'cape', outfit: 'cloak' }],
  [['witch', 'wizard'], { headwear: 'hat', weapon: 'staff' }],
  [['archery', 'bow', 'archer', 'hunt'], { weapon: 'bow' }],
  [['hammer', 'forge', 'smith', 'axe'], { weapon: 'hammer' }],
  [['book', 'wisdom', 'knowledge', 'study', 'writing'], { weapon: 'book' }],
  [['boxing', 'martial', 'fist', 'kick'], { weapon: 'fists' }],
  [['food', 'fruit', 'sweet'], { outfit: 'apron' }],
  [['mask', 'assassin', 'stealth', 'spy'], { accessory: 'mask' }],
  [['fire', 'flame', 'lava', 'hell'], { auraStyle: 'flames' }],
  [['ice', 'snow', 'winter', 'frost'], { auraStyle: 'frost' }],
  [['lightning', 'thunder', 'electric', 'storm'], { auraStyle: 'electric' }],
  [['shadow', 'dark', 'night', 'undead'], { auraStyle: 'shadow' }],
  [['star', 'magic', 'spirit', 'soul', 'moon'], { auraStyle: 'motes' }],
];

const ELEMENT_AURA: Partial<Record<Element, Appearance['auraStyle']>> = {
  fire: 'flames', ice: 'frost', lightning: 'electric', dark: 'shadow', void: 'shadow', light: 'halo',
  nature: 'leaves', spirit: 'motes', wind: 'motes', metal: 'sparks', water: 'motes', earth: 'sparks',
};

function pickAppearance(archetype: Archetype, elements: Element[], tags: string[], rng: Rng, entryLooks: Look[], weak: boolean): Appearance {
  const d = ARCH_LOOK[archetype];
  const look: Look = {};
  // 1) explicit looks from the strongest segment first
  for (const l of entryLooks) for (const [k, v] of Object.entries(l)) if ((look as Record<string, unknown>)[k] === undefined) (look as Record<string, unknown>)[k] = v;
  // 2) tag hints
  for (const [keys, hint] of TAG_LOOK) {
    if (!keys.some((k) => tags.includes(k))) continue;
    for (const [k, v] of Object.entries(hint)) if ((look as Record<string, unknown>)[k] === undefined) (look as Record<string, unknown>)[k] = v;
  }
  // 3) archetype defaults (seeded)
  const app: Appearance = {
    bodyType: look.bodyType ?? rng.pick(d.b),
    hairStyle: look.hairStyle ?? rng.int(0, 11),
    eyeStyle: look.eyeStyle ?? rng.int(0, 5),
    outfit: look.outfit ?? rng.pick(d.o),
    headwear: look.headwear ?? rng.pick(d.hw),
    accessory: look.accessory ?? rng.pick(d.ac),
    weapon: look.weapon ?? rng.pick(d.w),
    auraStyle: look.auraStyle ?? (rng.chance(0.6) ? ELEMENT_AURA[elements[0]] ?? rng.pick(d.au) : rng.pick(d.au)),
  };
  // Humble names start humble: no aura unless the name itself demands one.
  if (weak && look.auraStyle === undefined) app.auraStyle = 'none';
  // ...and regalia must be earned or named, never rolled.
  if (weak) {
    if (app.headwear === 'crown' && look.headwear !== 'crown') app.headwear = 'hat';
    if (app.headwear === 'halo' && look.headwear !== 'halo') app.headwear = 'hood';
    if (app.accessory === 'wings' && look.accessory !== 'wings') app.accessory = 'cape';
  }
  return app;
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

/** Holy trappings do not survive being read backwards. */
const INVERTED_AWAY = new Set(['holy', 'divine', 'angel', 'god', 'messiah', 'light', 'radiance', 'seraph']);

export interface GenomeParts {
  elements: Element[];
  archetype: Archetype;
  tags: string[];
  concept: string;
  temperament: Temperament;
  palette: Palette;
  appearance: Appearance;
}

export function buildGenomeParts(r: ScoreResult, flags: Set<string>, canonical: string, seed: string): GenomeParts {
  const rng = new Rng(`genome|${seed}`);
  const elements = pickElements(r, flags, canonical, rng);
  const archetype = pickArchetype(r, flags, canonical, rng);
  const tags = pickTags(r, flags);
  const concept = pickConcept(r, flags);
  const temperament = pickTemperament(elements, archetype, tags, rng);
  // A mirrored or echoed word borrows meaning, not costume.
  const looks = orderedContent(r).filter((s) => s.seg.via !== 'mirror').map((s) => s.entry?.look).filter((l): l is NonNullable<LexEntry['look']> => !!l);
  const palette = pickPalette(elements, archetype, rng, Object.assign({}, ...[...looks].reverse().map((l) => l.colors)));
  const weak = r.rank === 'E' || r.rank === 'D';
  const lookTags = flags.has('mirror') ? tags.filter((t) => !INVERTED_AWAY.has(t)) : tags;
  const appearance = pickAppearance(archetype, elements, lookTags, rng, looks.map((l) => l.appearance), weak);
  return { elements, archetype, tags, concept, temperament, palette, appearance };
}
