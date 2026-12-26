// Genome generation: elements, archetype, tags, concept, temperament, palette,
// appearance and flags — everything other systems read from a name.
import { Rng, type Appearance, type Archetype, type Element, type LookDesign, type NameGenome, type Palette, type Rank } from '@fate/shared';
import type { LookHint } from './lexicon/dsl';
import { complexionOf, dressWords, everyday, forHim, genderOf, hasCostume, hintOf, isFamous, type NameWord } from './dress';
import { designLook } from './look';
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

function pickPalette(elements: Element[], archetype: Archetype, rng: Rng, human: { skin: string; hair: string; natural: boolean }, look: Partial<Palette>): Palette {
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
  const skin = archetype === 'glitch' ? hsl(rng.pick([190, 280, 300]), 20, 78) : human.skin;
  const hairByEl: Partial<Record<Element, string[]>> = {
    fire: ['#b8321f', '#d1561e', '#7a1f14'], ice: ['#e8f4ff', '#bcd9ee', '#f2f2f2'], light: ['#f4d77a', '#fff1c1', '#e8c062'],
    dark: ['#1a1622', '#2b2236', '#0f0f14'], nature: ['#3f6d2e', '#6b4a2b', '#8a6a3a'], lightning: ['#f6d33c', '#e9e2a0', '#2a2a2a'],
    water: ['#2a5ca8', '#1d3557', '#4a3b2a'], void: ['#3a1d5c', '#120a1e', '#e8e8f0'], metal: ['#a6adb8', '#dcdfe4', '#4a4f57'],
    spirit: ['#9fe3d8', '#f2f2f2', '#4a6b8a'], wind: ['#c5e8d6', '#6b4a2b', '#e8d8b0'], earth: ['#5a3a22', '#7a5230', '#2b1d14'],
  };
  const hair = !human.natural && rng.chance(0.55) && hairByEl[elements[0] ?? 'none'] ? rng.pick(hairByEl[elements[0]]!) : human.hair;
  return { primary, secondary, accent, skin, hair, glow, ...look };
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

/** The words of a scored name, in name order, as the dresser reads them. A mirrored word borrows meaning, not costume. */
function wordsOf(r: ScoreResult, tags: readonly string[]): NameWord[] {
  return r.content.filter((s) => s.seg.via !== 'mirror').map((s) => {
    const e = s.entry;
    // a word only the AI knew: a stored character remembers its tags, not its entry
    if (!e || e.tags.includes('ai')) return { text: s.seg.text, kind: tags.includes('ai') ? 'concept' : undefined, tags: tags.includes('ai') ? [...tags] : [] };
    const dressed = !!e.look && Object.keys(e.look.style).length > 0 && (e.kind === 'icon' || e.tags.some((t) => t === 'divine' || t === 'god' || t === 'demigod'));
    return { text: s.seg.via === 'exact' ? s.seg.text : e.word, pos: e.pos, kind: e.kind, tags: e.tags, dressed: (dressed || e.tags.includes('divine')) && !hasCostume(e.word) };
  });
}

export interface DressInput {
  result: ScoreResult; canonical: string; seed: string; elements: Element[]; archetype: Archetype; tags: string[]; flags: string[]; rank: Rank; temperament: Temperament;
  /** what the AI decided for this name, if it was asked */
  design?: LookDesign;
}

/** Colours and clothes of a name: the AI's design, then its famous costume, then its words, then a wardrobe of everyday clothes. */
export function dressName(d: DressInput): { palette: Palette; appearance: Appearance } {
  const rng = new Rng(`dress|${d.seed}`);
  const words = wordsOf(d.result, d.tags);
  const famous = orderedContent(d.result).filter((s) => s.seg.via !== 'mirror' && s.entry?.look && words.some((w) => w.dressed && w.text === (s.seg.via === 'exact' ? s.seg.text : s.entry!.word))).map((s) => s.entry!.look!);
  const others = lookHintsOf(d.result).filter((l) => !famous.includes(l));
  const byWords = dressWords(words, rng, d.canonical);
  if (byWords?.design.outfit && famous.length && isFamous(words)) famous.length = 0;
  const gender = d.design?.gender ?? byWords?.design.gender ?? genderOf(words, d.canonical, rng);
  const human = complexionOf(words, d.canonical, rng);
  const strong = d.rank === 'S' || d.rank === 'A', weak = d.rank === 'E' || d.rank === 'D';
  const looks: LookHint[] = [];
  if (d.design) looks.push(hintOf(d.design));
  if (famous.length) {
    // DarkGoku is Goku, in the dark's colours
    if (byWords && !byWords.design.body) { const { primary, secondary, trim, eyes, back } = byWords.design; looks.push(hintOf({ primary, secondary, trim, eyes, back })); }
    looks.push(...famous);
  } else if (byWords) looks.push(hintOf(gender === 'male' ? forHim(byWords.design) : byWords.design));
  const whole = !famous.length && !!(d.design?.outfit || byWords?.design.outfit);
  if (!whole) looks.push(...others); else looks.push(...others.map((l) => ({ appearance: l.appearance.auraStyle ? { auraStyle: l.appearance.auraStyle } : {}, colors: l.colors, style: {} })));
  const plain = !whole && !famous.length && !others.some((l) => l.appearance.outfit) && (d.archetype === 'ordinary' || words.some((w) => w.kind === 'name' || w.tags.includes('given_name')));
  const base = plain ? hintOf(everyday(rng, gender, strong, weak)) : undefined;
  const palette = pickPalette(d.elements, d.archetype, rng, { ...human, natural: whole || plain }, Object.assign({}, ...[base, ...[...looks].reverse()].map((l) => l?.colors)));
  // The look designer reads only what the genome stores, so stored characters can be restyled identically.
  const appearance = designLook({
    archetype: d.archetype, elements: d.elements, tags: lookTagsOf(d.tags, d.flags), flags: d.flags, rank: d.rank, temperament: d.temperament, palette, seed: d.seed,
    looks, base, gender, dressed: whole,
  });
  return { palette, appearance };
}

/** Lexicon looks of a scored name, strongest word first. A mirrored word borrows meaning, not costume. */
export function lookHintsOf(r: ScoreResult): LookHint[] {
  return orderedContent(r).filter((s) => s.seg.via !== 'mirror').map((s) => s.entry?.look).filter((l): l is LookHint => !!l);
}

/** Tags the costume may read (holy trappings vanish from mirrored names). */
export function lookTagsOf(tags: readonly string[], flags: readonly string[] | Set<string>): string[] {
  const mirrored = Array.isArray(flags) ? flags.includes('mirror') : (flags as Set<string>).has('mirror');
  return mirrored ? tags.filter((t) => !INVERTED_AWAY.has(t)) : [...tags];
}

export function buildGenomeParts(r: ScoreResult, flags: Set<string>, canonical: string, seed: string, design?: LookDesign): GenomeParts {
  const rng = new Rng(`genome|${seed}`);
  const elements = pickElements(r, flags, canonical, rng);
  const archetype = pickArchetype(r, flags, canonical, rng);
  const tags = pickTags(r, flags);
  const concept = pickConcept(r, flags);
  const temperament = pickTemperament(elements, archetype, tags, rng);
  const { palette, appearance } = dressName({ result: r, canonical, seed, elements, archetype, tags, flags: [...flags].sort(), rank: r.rank, temperament, design });
  return { elements, archetype, tags, concept, temperament, palette, appearance };
}
