// Hand-built NameGenomes (no runtime dependency on @fate/name-engine).
import { hash64, type Archetype, type DeedVector, type Element, type NameGenome, type Rank } from '@fate/shared';

export interface GenomeSpec {
  rank?: Rank; rankPower?: number; elements?: Element[]; archetype?: Archetype; tags?: string[]; concept?: string;
}

export function makeGenome(display: string, o: GenomeSpec = {}): NameGenome {
  const canonical = display.toLowerCase();
  return {
    canonical, display, algoVersion: 'test',
    birthRank: o.rank ?? 'B', rankPower: o.rankPower ?? 50,
    scores: { C: 60, A: 60, P: 60, Q: 60, J: 0, words: 1, fusion: 1, score: 60 },
    conceptTier: 5,
    elements: o.elements ?? ['none'],
    archetype: o.archetype ?? 'ordinary',
    tags: o.tags ?? [],
    concept: o.concept ?? 'a name',
    temperament: 'noble',
    palette: { primary: '#c04040', secondary: '#304080', accent: '#f0c030', skin: '#f0c8a0', hair: '#302010', glow: '#ffe080' },
    appearance: { bodyType: 'average', hairStyle: 1, eyeStyle: 1, outfit: 'jacket', headwear: 'none', accessory: 'none', weapon: 'none', auraStyle: 'none' },
    flags: [],
    seed: hash64(`seed:${canonical}`),
  };
}

/** A name nothing at all is known about: the only kind the general forge still writes for. */
export const kindless = (g: NameGenome): NameGenome => ({ ...g, tags: [], archetype: undefined as never });

export const GENOMES = {
  Messi: makeGenome('Messi', { rank: 'S', rankPower: 80, elements: ['wind'], archetype: 'striker', tags: ['football', 'ball', 'speed'], concept: 'football legend' }),
  Tree: makeGenome('Tree', { rank: 'B', rankPower: 55, elements: ['nature', 'earth'], archetype: 'summoner', tags: ['tree', 'forest', 'growth'], concept: 'ancient tree' }),
  Naruto: makeGenome('Naruto', { rank: 'S', rankPower: 82, elements: ['wind'], archetype: 'ninja', tags: ['shuriken', 'clone', 'spiral', 'fox'], concept: 'orange ninja' }),
  Banana: makeGenome('Banana', { rank: 'A', rankPower: 60, elements: ['nature'], archetype: 'trickster', tags: ['banana', 'fruit', 'slip'], concept: 'classic fruit' }),
  God: makeGenome('God', { rank: 'S', rankPower: 98, elements: ['light'], archetype: 'celestial', tags: ['divine', 'creation', 'judgment'], concept: 'the creator' }),
  BlackBear: makeGenome('BlackBear', { rank: 'B', rankPower: 71, elements: ['earth', 'dark'], archetype: 'beast', tags: ['bear', 'claw', 'hibernate'], concept: 'dark bear' }),
  Kevin: makeGenome('Kevin', { rank: 'E', rankPower: 22, elements: ['none'], archetype: 'ordinary', tags: ['ordinary', 'neighbor'], concept: 'ordinary guy' }),
  Light: makeGenome('Light', { rank: 'S', rankPower: 90, elements: ['light'], archetype: 'mage', tags: ['radiance', 'judgment', 'dawn'], concept: 'pure light' }),
  Luffy: makeGenome('Luffy', { rank: 'S', rankPower: 85, elements: ['wind'], archetype: 'pirate', tags: ['pirate', 'rubber', 'straw hat'], concept: 'rubber pirate' }),
  Gordon: makeGenome('Gordon', { rank: 'B', rankPower: 40, elements: ['fire'], archetype: 'chef', tags: ['chef', 'kitchen'], concept: 'angry chef' }),
  Zarblax: makeGenome('Zarblax', { rank: 'D', rankPower: 30, elements: ['void'], archetype: 'glitch', tags: [], concept: 'unknown word' }),
  Moonlight: makeGenome('Moonlight', { rank: 'A', rankPower: 77, elements: ['light', 'dark'], archetype: 'celestial', tags: ['moon', 'night'], concept: 'moonlight' }),
};

export function deeds(partial: Partial<DeedVector> = {}, base = 0.3): DeedVector {
  return { brawl: base, precision: base, arcane: base, guard: base, bond: base, mentor: base, greed: base, wander: base, violence: base, survival: base, boss: base, defiance: base, ...partial };
}
