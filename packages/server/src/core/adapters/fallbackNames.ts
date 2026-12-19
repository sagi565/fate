// Procedural stand-in for @fate/name-engine, used only while that package is
// unavailable. Follows the OVERRIDES formula shape so ranks feel plausible.
import {
  hash64, Rng,
  type Appearance, type Archetype, type ConceptTier, type Element, type NameGenome, type NameValidation, type Rank,
} from '@fate/shared';

const PORN = ['porn', 'xxx', 'hentai', 'nsfw', 'blowjob', 'cumshot', 'milf', 'gangbang', 'dildo', 'anal'];

export function fallbackValidateName(raw: string): NameValidation {
  const display = (raw ?? '').trim();
  const canonical = display.toLowerCase();
  if (!display) return { ok: false, canonical, display, error: 'empty', message: 'Every legend needs a name.' };
  if (!/^[A-Za-z]+$/.test(display)) return { ok: false, canonical, display, error: 'chars', message: 'Names use English letters only.' };
  if (display.length < 2 || display.length > 16) return { ok: false, canonical, display, error: 'length', message: 'Names are 2 to 16 letters.' };
  if (PORN.some((p) => canonical.includes(p))) return { ok: false, canonical, display, error: 'porn', message: 'That name cannot be written in the Book of Fate.' };
  return { ok: true, canonical, display };
}

interface Seed { C: number; A: number; P: number; tier: ConceptTier; elements: Element[]; archetype: Archetype; tags: string[]; concept: string; weapon: Appearance['weapon'] }
const KNOWN: Record<string, Seed> = {
  god: { C: 100, A: 100, P: 100, tier: 10, elements: ['light'], archetype: 'celestial', tags: ['divine', 'light', 'creation'], concept: 'the divine', weapon: 'staff' },
  messi: { C: 92, A: 88, P: 70, tier: 8, elements: ['wind'], archetype: 'striker', tags: ['football', 'ball', 'speed'], concept: 'football legend', weapon: 'ball' },
  naruto: { C: 90, A: 90, P: 78, tier: 8, elements: ['wind'], archetype: 'ninja', tags: ['ninja', 'shuriken', 'clone'], concept: 'shadow-clone ninja', weapon: 'shuriken' },
  tree: { C: 80, A: 62, P: 55, tier: 5, elements: ['nature'], archetype: 'summoner', tags: ['plant', 'growth', 'roots'], concept: 'living tree', weapon: 'staff' },
  banana: { C: 84, A: 72, P: 40, tier: 5, elements: ['nature'], archetype: 'trickster', tags: ['fruit', 'peel', 'slip'], concept: 'mischievous fruit', weapon: 'fists' },
  kevin: { C: 30, A: 18, P: 15, tier: 2, elements: ['none'], archetype: 'ordinary', tags: ['ordinary', 'everyman'], concept: 'an ordinary soul', weapon: 'sword' },
};

const ELEMENTS: Element[] = ['fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'metal'];
const ARCHETYPES: Archetype[] = ['mage', 'brawler', 'knight', 'ninja', 'ranger', 'trickster', 'monk', 'striker', 'reaper', 'bard'];
const WEAPON_FOR: Partial<Record<Archetype, Appearance['weapon']>> = {
  mage: 'staff', brawler: 'fists', knight: 'sword', ninja: 'shuriken', ranger: 'bow', trickster: 'claws', monk: 'fists',
  striker: 'ball', reaper: 'scythe', bard: 'book', celestial: 'staff', summoner: 'staff', chef: 'pan', ordinary: 'sword',
};

function rankOf(score: number, C: number, A: number): Rank {
  if (score >= 82 && C >= 85) return 'S';
  if (score >= 70 && (C >= 60 || A >= 75)) return 'A';
  if (score >= 56) return 'B';
  if (score >= 42) return 'C';
  if (score >= 28) return 'D';
  return 'E';
}

const BANDS: Record<Rank, [number, number]> = { E: [0, 28], D: [28, 42], C: [42, 56], B: [56, 70], A: [70, 82], S: [82, 100] };

export function fallbackAnalyzeName(display: string): NameGenome {
  const canonical = display.toLowerCase();
  const seed = hash64(`fate:${canonical}`);
  const rng = new Rng(seed);
  const known = KNOWN[canonical];
  const words = Math.max(1, (display.match(/[A-Z][a-z]+/g) ?? [display]).length);
  const C = known?.C ?? Math.round(Math.max(5, 60 - Math.abs(canonical.length - 5) * 7 - (words - 1) * 12 + rng.range(-15, 15)));
  const A = known?.A ?? Math.round(Math.max(5, rng.range(15, 65)));
  const P = known?.P ?? Math.round(rng.range(10, 60));
  const Q = Math.round(Math.max(10, 90 - Math.abs(canonical.length - 6) * 6));
  const J = Math.round(rng.range(-4, 4));
  const fusion = Math.pow(0.88, words - 1);
  const score = Math.max(0, Math.min(100, (0.4 * C + 0.3 * A + 0.15 * P + 0.15 * Q + J) * fusion));
  const birthRank = rankOf(score, C, A);
  const [lo, hi] = BANDS[birthRank];
  const pos = Math.max(0, Math.min(1, (score - lo) / Math.max(1, hi - lo)));
  const rankPower = Math.round(Math.max(0, Math.min(100, 0.45 * P + 0.3 * A + 25 * pos)));
  const elements = known?.elements ?? [rng.pick(ELEMENTS)];
  const archetype = known?.archetype ?? rng.pick(ARCHETYPES);
  const hue = rng.int(0, 359);
  const hsl = (h: number, s: number, l: number) => {
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
    const f = (n: number) => { const k = (n + h / 30) % 12; const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * c).toString(16).padStart(2, '0'); };
    return `#${f(0)}${f(8)}${f(4)}`;
  };
  return {
    canonical, display, algoVersion: 'fallback-1', birthRank, rankPower,
    scores: { C, A, P, Q, J, words, fusion, score: Math.round(score * 10) / 10 },
    conceptTier: known?.tier ?? (Math.max(1, Math.min(10, Math.round(score / 10))) as ConceptTier),
    elements, archetype,
    tags: known?.tags ?? ['unknown'],
    concept: known?.concept ?? 'an unwritten wanderer',
    temperament: rng.pick(['serene', 'wrathful', 'playful', 'cold', 'noble', 'wild', 'mysterious'] as const),
    palette: {
      primary: hsl(hue, 55, 48), secondary: hsl((hue + 40) % 360, 35, 30), accent: hsl((hue + 180) % 360, 70, 60),
      skin: rng.pick(['#f1c9a5', '#e0ac69', '#c68642', '#8d5524', '#ffdbac']), hair: hsl((hue + 200) % 360, 40, 28), glow: hsl(hue, 90, 70),
    },
    appearance: {
      bodyType: rng.pick(['slim', 'average', 'broad', 'small'] as const), hairStyle: rng.int(0, 11), eyeStyle: rng.int(0, 5),
      outfit: rng.pick(['robe', 'armor', 'jacket', 'gi', 'cloak', 'vest'] as const), headwear: 'none',
      accessory: rng.pick(['none', 'scarf', 'cape', 'belt'] as const), weapon: known?.weapon ?? WEAPON_FOR[archetype] ?? 'sword',
      auraStyle: birthRank === 'S' ? 'halo' : birthRank === 'A' ? 'motes' : 'none',
    },
    flags: [], seed,
  };
}

export function fallbackOmen(g: NameGenome): string {
  const lines = ['The ink is still wet.', 'Something stirs in the margins.', 'The Book turns a page for you.', 'An old wind remembers this name.'];
  return lines[parseInt(g.seed.slice(0, 2), 16) % lines.length];
}
