// ============================================================================
// How two names relate when no AI can be asked: read from the MEANING the name
// engine gave each name (tags, motif families, elements, archetype). No pair is
// ever listed by name, so any two names get an answer.
// ============================================================================
import type { Element, NameGenome, NameRelation, SkillIdea } from '@fate/shared';
import { wordFamilies, type Family } from '../events/profile';

export type NameMeaning = Pick<NameGenome, 'canonical' | 'display' | 'tags' | 'concept' | 'elements' | 'archetype' | 'temperament' | 'flags'>;

/** Broad categories: sharing one means "same world", sharing anything narrower means "same story". */
const REALMS = new Set([
  'icon', 'anime', 'hero', 'myth', 'divine', 'religion', 'celebrity', 'screen', 'game', 'book', 'element', 'cosmic', 'celestial', 'animal',
  'food', 'drink', 'place', 'title', 'music', 'brand', 'weapon', 'object', 'plant', 'weather', 'sport', 'color',
]);
/** Say nothing about the name's meaning. */
const EMPTY = new Set(['person', 'given_name', 'surname', 'mundane', 'word', 'compound']);

/** Opposed motifs (not names): whoever carries one stands against whoever carries the other. */
const OPPOSED: [Family, Family, number][] = [
  ['light', 'shadow', 62], ['fire', 'ice', 66], ['life', 'death', 68], ['fire', 'water', 58], ['sun', 'moon', 60],
  ['pirate', 'ninja', 58], ['nature', 'fire', 46], ['wind', 'earth', 46], ['divine', 'death', 44], ['lightning', 'earth', 40],
];
const ELEMENT_FAMILY: Partial<Record<Element, Family>> = {
  light: 'light', dark: 'shadow', fire: 'fire', ice: 'ice', water: 'water', wind: 'wind', earth: 'earth', lightning: 'lightning', nature: 'nature', void: 'shadow',
};
const FAMILY_WORD: Partial<Record<Family, string>> = {
  light: 'Light', shadow: 'Shadow', fire: 'Flame', ice: 'Frost', life: 'Life', death: 'Death', water: 'Tide', sun: 'Sun', moon: 'Moon', pirate: 'Sea',
  ninja: 'Night', nature: 'Forest', wind: 'Wind', earth: 'Stone', divine: 'Heaven', lightning: 'Storm',
};
/** What each element throws, in the Skill Forge's own vocabulary. */
const THROWS: Partial<Record<Element, { creates: string; motion: string; onHit: string }>> = {
  fire: { creates: 'fireball', motion: 'rains from the sky', onHit: 'burn' }, water: { creates: 'wave', motion: 'rolls forward', onHit: 'slow' },
  earth: { creates: 'rock', motion: 'falls from above', onHit: 'stun' }, wind: { creates: 'blade', motion: 'spins forward', onHit: 'knockup' },
  lightning: { creates: 'bolt', motion: 'rains from the sky', onHit: 'shock' }, ice: { creates: 'shard', motion: 'rains from the sky', onHit: 'chill' },
  light: { creates: 'beam', motion: 'straight', onHit: 'blind' }, dark: { creates: 'orb', motion: 'homing', onHit: 'weaken' },
  nature: { creates: 'vine', motion: 'erupts from the ground', onHit: 'root' }, void: { creates: 'orb', motion: 'pulls inward', onHit: 'slow' },
  metal: { creates: 'blade', motion: 'fan of blades', onHit: 'bleed' }, spirit: { creates: 'orb', motion: 'homing', onHit: 'confuse' },
};

const cap = (s: string): string => s.replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());

function throwOf(m: NameMeaning): SkillIdea['mechanics'][number] {
  const el = m.elements.find((e) => e !== 'none');
  const t = (el && THROWS[el]) ?? { creates: 'star', motion: 'straight', onHit: '' };
  return { creates: t.creates, motion: t.motion, target: 'enemies', ...(t.onHit ? { onHit: t.onHit } : {}), ...(el ? { element: el } : {}) };
}

export function relateOffline(a: NameMeaning, b: NameMeaning): NameRelation {
  const tagsB = new Set(b.tags);
  const shared = a.tags.filter((t) => tagsB.has(t) && !EMPTY.has(t));
  const realms = shared.filter((t) => REALMS.has(t)), narrow = shared.filter((t) => !REALMS.has(t));
  const elements = a.elements.filter((e) => e !== 'none' && b.elements.includes(e));

  // ---- together ----
  let bond = 0;
  if (realms.length) bond += 24 + 4 * Math.min(3, realms.length - 1);
  if (narrow.length) bond += 20 + 10 * Math.min(3, narrow.length - 1);
  if (shared.length) { // colour, not a reason of its own
    if (elements.length) bond += 12;
    if (a.archetype === b.archetype && a.archetype !== 'ordinary') bond += 8;
  }

  // ---- against ----
  const wa = wordFamilies(a), wb = wordFamilies(b);
  const strength = (words: Set<Family>, m: NameMeaning, f: Family): number =>
    words.has(f) ? 1 : ELEMENT_FAMILY[m.elements[0] ?? 'none'] === f ? 0.6 : 0;
  let rivalry = 0;
  let sides: [Family, Family] | null = null;
  for (const [x, y, w] of OPPOSED) {
    for (const [fa, fb] of [[x, y], [y, x]] as const) {
      // a name that carries both motifs is torn in itself, not opposed to the other one
      if (wa.has(fb) || wb.has(fa)) continue;
      const v = w * strength(wa, a, fa) * strength(wb, b, fb);
      if (v > rivalry) { rivalry = v; sides = [fa, fb]; }
    }
  }
  if (rivalry && realms.length) rivalry += 12;            // equals make better enemies
  if (!sides && narrow.length >= 2 && a.archetype === b.archetype) rivalry = 40 + 8 * Math.min(3, narrow.length); // two of a kind, one crown

  const theme = (narrow[0] ?? realms[0] ?? elements[0] ?? 'chance').replace(/_/g, ' ');
  const word = cap(theme);
  const [fa, fb] = sides ? [FAMILY_WORD[sides[0]] ?? a.display, FAMILY_WORD[sides[1]] ?? b.display] : [a.display, b.display];
  const opposed = !!sides && rivalry > bond;
  return {
    a: a.display, b: b.display,
    bond: Math.min(100, Math.round(bond)), rivalry: Math.min(100, Math.round(rivalry)),
    theme, bondTitle: `The ${word} Pact`.slice(0, 32), rivalTitle: `${fa} Against ${fb}`.slice(0, 32),
    story: opposed ? `${a.display} and ${b.display} were written on opposite pages of the same book.` : `${a.display} and ${b.display} share one thread of fate: ${theme}.`,
    strike: {
      name: `${word} Convergence`.slice(0, 28), kind: 'ultimate',
      fantasy: `${a.display} and ${b.display} strike as one.`,
      description: `${a.display} and ${b.display} join their powers in a single blow.`,
      mechanics: [throwOf(a), throwOf(b)],
    },
  };
}
