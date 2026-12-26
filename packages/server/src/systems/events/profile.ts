// ============================================================================
// Name-genome profiles for resonance: who is here, what their names MEAN, and
// how strong they are. Tag families fold synonyms ("sun", "dawn", "holy") into
// the motifs the Resonance Rules speak about ("light").
// ============================================================================
import type { Element, NameGenome, Rank } from '@fate/shared';
import { RANK_INDEX } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';

export type Family =
  | 'light' | 'shadow' | 'fire' | 'ice' | 'water' | 'wind' | 'earth' | 'lightning' | 'nature' | 'life' | 'death'
  | 'divine' | 'royal' | 'beast' | 'pirate' | 'ninja' | 'icon' | 'sun' | 'moon' | 'star';

const FAMILY_WORDS: Record<Family, string[]> = {
  light: ['light', 'holy', 'sun', 'solar', 'dawn', 'angel', 'radiant', 'saint', 'halo', 'day', 'shine', 'lumen'],
  shadow: ['dark', 'shadow', 'night', 'umbra', 'abyss', 'void', 'demon', 'shade', 'eclipse', 'darkness', 'nightmare'],
  fire: ['fire', 'flame', 'blaze', 'ember', 'inferno', 'phoenix', 'lava', 'magma', 'burn', 'pyro', 'volcano'],
  ice: ['ice', 'frost', 'snow', 'winter', 'glacier', 'cold', 'freeze', 'blizzard', 'frozen'],
  water: ['water', 'sea', 'ocean', 'wave', 'tide', 'rain', 'river', 'aqua', 'lake'],
  wind: ['wind', 'storm', 'air', 'sky', 'gale', 'breeze', 'tempest', 'cloud', 'hurricane'],
  earth: ['earth', 'stone', 'rock', 'mountain', 'ground', 'iron', 'metal', 'golem', 'boulder'],
  lightning: ['lightning', 'thunder', 'bolt', 'spark', 'electric', 'zeus', 'thor', 'volt'],
  nature: ['nature', 'tree', 'forest', 'plant', 'leaf', 'flower', 'root', 'vine', 'garden', 'seed', 'oak', 'rose'],
  life: ['life', 'heal', 'healer', 'rebirth', 'spring', 'bloom', 'mother', 'nurse', 'doctor'],
  death: ['death', 'reaper', 'undead', 'skull', 'grave', 'ghost', 'necro', 'doom', 'soul', 'lich', 'zombie'],
  divine: ['divine', 'god', 'goddess', 'deity', 'zeus', 'allah', 'jesus', 'odin', 'thor', 'ra', 'buddha', 'heaven', 'messiah', 'apollo', 'athena'],
  royal: ['king', 'queen', 'emperor', 'empress', 'royal', 'prince', 'princess', 'crown', 'throne', 'monarch', 'pharaoh', 'sultan', 'czar', 'tsar', 'lord', 'kaiser'],
  beast: ['beast', 'wolf', 'bear', 'lion', 'tiger', 'fox', 'dragon', 'animal', 'hound', 'eagle', 'shark', 'pack', 'panther'],
  pirate: ['pirate', 'captain', 'ship', 'buccaneer', 'corsair', 'anchor', 'strawhat', 'luffy', 'sailor'],
  ninja: ['ninja', 'shinobi', 'shuriken', 'stealth', 'assassin', 'kunai', 'naruto', 'sasuke'],
  icon: ['icon', 'legend', 'famous', 'celebrity', 'superstar', 'hero'],
  sun: ['sun', 'solar', 'sol', 'helios', 'ra', 'sunny'],
  moon: ['moon', 'luna', 'lunar', 'selene', 'crescent'],
  star: ['star', 'stellar', 'astro', 'nova', 'comet', 'constellation', 'sirius'],
};

const ELEMENT_FAMILY: Partial<Record<Element, Family>> = {
  light: 'light', dark: 'shadow', fire: 'fire', ice: 'ice', water: 'water', wind: 'wind', earth: 'earth',
  metal: 'earth', lightning: 'lightning', nature: 'nature', void: 'shadow', spirit: 'death',
};
const ARCHETYPE_FAMILY: Record<string, Family> = {
  beast: 'beast', pirate: 'pirate', ninja: 'ninja', reaper: 'death', celestial: 'star',
};

export const RANK_WEIGHT: Record<Rank, number> = { S: 8, A: 4, B: 2, C: 1, D: 0.5, E: 0.3 };

export interface Profile {
  id: string;
  name: string;
  canonical: string;
  rank: Rank;
  rankPower: number;
  level: number;
  x: number;
  mapId: string;
  partyId?: string;
  clanId?: string;
  archetype: string;
  elements: Element[];
  tags: string[];
  flags: string[];
  families: Set<Family>;
  createdAt: number;
}

/** Motif families the WORDS of a name speak about (its element alone does not count). */
export function wordFamilies(g: Pick<NameGenome, 'tags' | 'concept' | 'canonical' | 'flags'>): Set<Family> {
  const words = new Set<string>([
    ...g.tags.map((t) => t.toLowerCase()),
    ...g.concept.toLowerCase().split(/[^a-z]+/),
    g.canonical,
    ...g.flags.map((f) => f.toLowerCase()),
  ]);
  const families = new Set<Family>();
  for (const [fam, list] of Object.entries(FAMILY_WORDS) as [Family, string[]][]) {
    if (list.some((w) => words.has(w))) families.add(fam);
  }
  return families;
}

export function profileOf(p: OnlinePlayer): Profile {
  const g = p.char.genome;
  const families = wordFamilies(g);
  for (const e of g.elements) { const f = ELEMENT_FAMILY[e]; if (f) families.add(f); }
  const af = ARCHETYPE_FAMILY[g.archetype];
  if (af) families.add(af);
  if (g.flags.includes('icon')) families.add('icon');
  if (families.has('sun')) families.add('light');
  return {
    id: p.id, name: p.name, canonical: g.canonical, rank: p.char.rank, rankPower: g.rankPower, level: p.char.level,
    x: p.x, mapId: p.mapId, partyId: p.char.partyId, clanId: p.char.clanId, archetype: g.archetype,
    elements: g.elements, tags: g.tags, flags: g.flags, families, createdAt: p.char.createdAt,
  };
}

export const has = (p: Profile, f: Family): boolean => p.families.has(f);
export const atLeast = (p: Profile, r: Rank): boolean => RANK_INDEX[p.rank] >= RANK_INDEX[r];
export const strongFirst = (a: Profile, b: Profile): number =>
  RANK_INDEX[b.rank] - RANK_INDEX[a.rank] || b.rankPower - a.rankPower;

/** All players carrying a family, strongest first. */
export function withFamily(ps: Profile[], f: Family): Profile[] {
  return ps.filter((p) => has(p, f)).sort(strongFirst);
}

/** Pick one player per family, all distinct, strongest available. */
export function distinctCarriers(ps: Profile[], fams: Family[]): Profile[] | null {
  const used = new Set<string>();
  const out: Profile[] = [];
  // most constrained family first
  const order = [...fams].sort((a, b) => withFamily(ps, a).length - withFamily(ps, b).length);
  for (const f of order) {
    const p = withFamily(ps, f).find((x) => !used.has(x.id));
    if (!p) return null;
    used.add(p.id);
    out.push(p);
  }
  return out;
}

export function rankWeight(ps: Profile[]): number {
  return ps.reduce((a, p) => a + RANK_WEIGHT[p.rank], 0);
}
