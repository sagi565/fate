// Assembles every lexicon source into one lookup table, built once at module load.
import type { ConceptTier } from '@fate/shared';
import { words, type LexEntry, type Pos } from './dsl';
import { COSMIC, PRIMAL, CELESTIAL, EMOTIONS } from './cosmic';
import { GREEK, ROMAN, NORSE, EGYPTIAN, HINDU, ASIAN, AMERICAS, CELTIC, NEAR_EAST, RELIGION } from './divine';
import { ELEMENTS, TERRAIN } from './elements';
import { CREATURES } from './creatures';
import { ARCHETYPES, TITLES, PROFESSIONS } from './heroes';
import { PREDATORS, GENTLE } from './animals';
import { PLANTS, OBJECTS, FOODS, SPORTS, ARTS } from './things';
import { ADJECTIVES, PLACES, FOREIGN } from './words';
import { ICONS_ANIME } from './icons-anime';
import { ICONS_GAMES } from './icons-games';
import { ICONS_SCREEN, ICONS_HISTORY, ICONS_STARS } from './icons-world';
import { COMPOUNDS } from './compounds';
import { NOUNS_CONCRETE, NOUNS_ABSTRACT, ADJS, VERBS, MISC_WORDS, SAFE_WORDS } from './common';
import { FIRST_NAMES, SURNAMES, CONNECTORS } from './names';
import { NAMES_CLASSIC, NAMES_KNOWN, NAMES_RARE } from './names-world';
import { BRANDS } from './brands';
import { CHARACTERS, CITIES, COUNTRIES, DISHES, PEOPLE, SACRED } from './famous';
import { EXPLICIT_SUBSTRING, EXPLICIT_WORD } from './explicit';

export type { LexEntry } from './dsl';

/** Hand-curated concepts (everything with real meaning attached). */
export const CURATED: readonly LexEntry[] = [
  ...COSMIC, ...PRIMAL, ...CELESTIAL, ...EMOTIONS,
  ...GREEK, ...ROMAN, ...NORSE, ...EGYPTIAN, ...HINDU, ...ASIAN, ...AMERICAS, ...CELTIC, ...NEAR_EAST, ...RELIGION,
  ...ELEMENTS, ...TERRAIN, ...CREATURES, ...ARCHETYPES, ...TITLES, ...PROFESSIONS,
  ...PREDATORS, ...GENTLE, ...PLANTS, ...OBJECTS, ...FOODS, ...SPORTS, ...ARTS,
  ...ADJECTIVES, ...PLACES, ...FOREIGN,
  ...COUNTRIES, ...CITIES, ...SACRED, ...DISHES,
];

export const ICONS: readonly LexEntry[] = [...ICONS_ANIME, ...ICONS_GAMES, ...ICONS_SCREEN, ...ICONS_HISTORY, ...ICONS_STARS, ...BRANDS, ...PEOPLE, ...CHARACTERS];

export const DICT_COMPOUNDS: readonly LexEntry[] = COMPOUNDS;

/** Familiarity → base values for uncurated common words, by part of speech and band. */
const COMMON_VALUES: Record<string, { C: number; A: number; P: number; tier: ConceptTier }[]> = {
  concrete: [
    { C: 68, A: 42, P: 12, tier: 10 }, { C: 62, A: 40, P: 11, tier: 10 },
    { C: 56, A: 37, P: 10, tier: 10 }, { C: 51, A: 36, P: 10, tier: 10 },
  ],
  abstract: [
    { C: 62, A: 46, P: 18, tier: 8 }, { C: 58, A: 48, P: 18, tier: 8 },
    { C: 52, A: 46, P: 17, tier: 8 }, { C: 44, A: 36, P: 14, tier: 9 },
  ],
  adj: [{ C: 54, A: 38, P: 18, tier: 8 }, { C: 52, A: 42, P: 19, tier: 8 }, { C: 48, A: 44, P: 19, tier: 8 }],
  verb: [{ C: 46, A: 36, P: 14, tier: 9 }, { C: 42, A: 36, P: 14, tier: 9 }, { C: 38, A: 36, P: 14, tier: 9 }],
  misc: [{ C: 24, A: 16, P: 6, tier: 10 }],
};

const POS_OF: Record<string, Pos> = { concrete: 'noun', abstract: 'noun', adj: 'adj', verb: 'verb', misc: 'other' };

function commonEntry(word: string, kind: keyof typeof COMMON_VALUES, band: number): LexEntry {
  const v = COMMON_VALUES[kind][Math.min(band, COMMON_VALUES[kind].length - 1)];
  return {
    word, C: v.C, A: v.A, P: v.P, tier: v.tier, elements: ['none'], archetype: 'ordinary',
    tags: ['mundane', POS_OF[kind]], concept: `an ordinary ${word}`, kind: 'common', pos: POS_OF[kind], band: band + 1,
  };
}

/**
 * Personal names by how early they would be claimed (1 = "Maya", 2 = "Kevin", 3 = rarer).
 * Level 1 stays under the S gate: S belongs to names that carry a legend, not only fame.
 */
export type NameLevel = 1 | 2 | 3;
export const NAME_VALUES: Record<NameLevel | 'surname', { C: number; A: number; P: number }> = {
  1: { C: 84, A: 76, P: 32 },
  2: { C: 74, A: 58, P: 24 },
  3: { C: 54, A: 46, P: 18 },
  surname: { C: 46, A: 34, P: 14 },
};

function nameEntry(word: string, level: NameLevel | 'surname'): LexEntry {
  const surname = level === 'surname';
  const proper = word.charAt(0).toUpperCase() + word.slice(1); // a person's name reads capitalised
  return {
    word, ...NAME_VALUES[level], tier: 9, elements: ['none'],
    archetype: 'ordinary', tags: ['person', surname ? 'surname' : 'given_name'],
    concept: surname ? `someone of house ${proper}` : `someone called ${proper}`, kind: 'name',
  };
}

const LEX = new Map<string, LexEntry>();

function put(e: LexEntry): void {
  const prev = LEX.get(e.word);
  if (!prev || e.C > prev.C) LEX.set(e.word, e);
}

for (const e of CURATED) put(e);
for (const e of ICONS) put(e);
for (const e of COMPOUNDS) put(e);

// Given names: a curated meaning wins (Grace, Hunter, Raven); otherwise a person.
// Either way the word is at least as classic as the name is.
function putName(w: string, level: NameLevel): void {
  const cur = LEX.get(w);
  if (!cur) { LEX.set(w, nameEntry(w, level)); return; }
  if (cur.tags.includes('given_name')) return; // a better level already claimed it
  const v = NAME_VALUES[level];
  LEX.set(w, { ...cur, C: Math.max(cur.C, v.C), A: Math.max(cur.A, v.A), tags: [...cur.tags, 'given_name'] });
}
for (const w of words(NAMES_CLASSIC)) putName(w, 1);
for (const w of words(FIRST_NAMES)) putName(w, 2);
for (const w of words(NAMES_KNOWN)) putName(w, 2);
for (const w of words(NAMES_RARE)) putName(w, 3);
for (const w of words(SURNAMES)) {
  const cur = LEX.get(w);
  if (!cur) LEX.set(w, nameEntry(w, 'surname'));
  else if (!cur.tags.includes('surname')) LEX.set(w, { ...cur, tags: [...cur.tags, 'surname'] });
}

const COMMON_SOURCES: [keyof typeof COMMON_VALUES, string[]][] = [
  ['concrete', NOUNS_CONCRETE], ['abstract', NOUNS_ABSTRACT], ['adj', ADJS], ['verb', VERBS], ['misc', MISC_WORDS],
];
for (const [kind, bands] of COMMON_SOURCES) {
  bands.forEach((band, i) => {
    for (const w of words(band)) {
      const cur = LEX.get(w);
      if (!cur) LEX.set(w, commonEntry(w, kind, i));
      else if (!cur.pos && (kind === 'adj' || kind === 'verb')) cur.pos = POS_OF[kind];
    }
  });
}
for (const w of words(SAFE_WORDS)) if (!LEX.has(w)) LEX.set(w, commonEntry(w, 'concrete', 2));

for (const w of words(CONNECTORS)) {
  LEX.set(w, {
    word: w, C: 10, A: 10, P: 0, tier: 10, elements: ['none'], archetype: 'ordinary', tags: ['connector'],
    concept: w, kind: 'connector',
  });
}

export const EXPLICIT_SUBSTRINGS: readonly string[] = words(EXPLICIT_SUBSTRING);
export const EXPLICIT_WORDS: ReadonlySet<string> = new Set(words(EXPLICIT_WORD));
for (const w of EXPLICIT_WORDS) {
  if (!LEX.has(w)) {
    LEX.set(w, {
      word: w, C: 30, A: 30, P: 10, tier: 10, elements: ['none'], archetype: 'ordinary', tags: ['explicit'],
      concept: w, kind: 'blocked',
    });
  }
}

/** The full dictionary (read-only view). */
export const LEXICON: ReadonlyMap<string, LexEntry> = LEX;

/** Longest dictionary word, bounds the segmentation search window. */
export const MAX_WORD_LEN = Math.max(...[...LEX.keys()].map((k) => k.length));

/** Entries considered "famous" enough to be echoed by near-miss spellings. */
export const ECHO_TARGETS: readonly LexEntry[] = [...LEX.values()].filter(
  (e) => (e.kind === 'concept' || e.kind === 'icon' || e.kind === 'compound') && e.C >= 72 && e.word.length >= 4,
);

export function lookupEntry(word: string): LexEntry | undefined {
  return LEX.get(word.toLowerCase());
}
