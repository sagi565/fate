// ============================================================================
// Which kind of character a name is (kits-themes.ts), read from the meaning the
// name engine found: its tags first, then its archetype. A name of two words
// fights as its noun and wears the other word: BlackBear is a bear in black.
// ============================================================================
import { hash32, type Archetype, type Element, type NameGenome } from '@fate/shared';
import type { ArtKit, ArtMove } from './kit';
import { THEME_KITS } from './kits-themes';
import { isDash, isFreeForm } from './plan';

export type Themed = Pick<NameGenome, 'canonical' | 'display'> & Partial<Pick<NameGenome, 'tags' | 'archetype'>>;

const byTag = new Map<string, ArtKit>();
for (const k of THEME_KITS) for (const t of k.names) if (!byTag.has(t)) byTag.set(t, k);
const kind = (tag: string): ArtKit => byTag.get(tag)!;

/** Tags so common that any other tag knows better. */
const VAGUE = new Set(['predator', 'cosmic', 'object', 'place', 'land', 'city', 'hero', 'superhero', 'legend', 'other', 'animal', 'wild', 'creature', 'title', 'leader', 'profession', 'fantasy', 'game', 'cute', 'school', 'story', 'party', 'work', 'energy', 'speed', 'ball', 'warrior', 'war', 'weather', 'family', 'friend', 'giant', 'religion', 'divine', 'celestial', 'light', 'nature', 'primal', 'evil', 'spirit', 'screen', 'eternal', 'infinite', 'sky', 'night', 'desert', 'summer', 'market', 'beach']);

/** People and invented words mean nothing by themselves; how they look decides, and the look comes from the archetype. */
const BY_ARCHETYPE: Record<Archetype, string> = {
  celestial: 'angel', mage: 'wizard', reaper: 'death', brawler: 'boxing', knight: 'sword', pirate: 'pirate', ninja: 'ninja', trickster: 'cards', beast: 'wolf', summoner: 'wizard',
  monk: 'boxing', striker: 'football', sage: 'book', chef: 'chef', ranger: 'archer', warlord: 'king', ordinary: 'street', glitch: 'robot', artisan: 'forge', bard: 'music',
};

const PEOPLE = ['street', 'boxing', 'music', 'football', 'cards', 'sword', 'archer', 'forge', 'street', 'book', 'ninja', 'gun'];

/** What the other word of a two-word name paints everything with. */
const PAINT: Record<string, { e?: Element; c: string }> = {
  fire: { e: 'fire', c: 'ff6a2a/ffe88a' }, flame: { e: 'fire', c: 'ff6a2a/ffe88a' }, ice: { e: 'ice', c: '8ad8ff/ffffff' }, snow: { e: 'ice', c: 'b8e8ff/ffffff' }, frost: { e: 'ice', c: '8ad8ff/ffffff' },
  water: { e: 'water', c: '3a9aff/d8f8ff' }, sea: { e: 'water', c: '3a9aff/d8f8ff' }, thunder: { e: 'lightning', c: 'ffd83a/ffffe0' }, lightning: { e: 'lightning', c: 'ffd83a/ffffe0' }, storm: { e: 'lightning', c: '7ab0ff/ffffd8' },
  wind: { e: 'wind', c: '9affd0/ffffff' }, dark: { e: 'dark', c: '6a4a9a/d8b8ff' }, black: { e: 'dark', c: '4a4a5a/c8c8e8' }, shadow: { e: 'dark', c: '5a3a8a/d0b0ff' }, night: { e: 'dark', c: '4a5ab8/d0d8ff' },
  light: { e: 'light', c: 'ffe88a/ffffff' }, white: { e: 'light', c: 'f0f4ff/ffffff' }, gold: { c: 'ffc83a/fff8c8' }, golden: { c: 'ffc83a/fff8c8' }, silver: { e: 'metal', c: 'c8d4e8/ffffff' }, iron: { e: 'metal', c: 'a8b4c4/ffffff' }, metal: { e: 'metal', c: 'b8c4d4/ffffff' },
  stone: { e: 'earth', c: 'b89a7a/fff0d8' }, poison: { e: 'nature', c: '8ad83a/f0ffb0' }, blood: { e: 'dark', c: 'd83a4a/ffc8d0' }, red: { c: 'f04a3a/ffd8c8' }, blue: { c: '3a7af0/d8ecff' }, green: { c: '4ac85a/e0ffd8' }, purple: { c: '9a4af0/ecd8ff' }, pink: { c: 'ff7ac0/ffe8f4' },
  moon: { e: 'light', c: 'b8c8ff/ffffff' }, star: { e: 'light', c: 'ffe07a/ffffff' }, space: { e: 'void', c: '6a7aff/f0e8ff' },
};

/** Kinds the tags speak of, the clearest first. */
function kindsOf(g: Themed): { kit: ArtKit; score: number }[] {
  const score = new Map<ArtKit, number>();
  (g.tags ?? []).forEach((t, i) => {
    const k = byTag.get(t);
    if (k) score.set(k, (score.get(k) ?? 0) + (VAGUE.has(t) ? 0.2 : 1) * (1 - Math.min(0.6, i * 0.06)));
  });
  return [...score].map(([kit, n]) => ({ kit, score: n })).sort((a, b) => b.score - a.score);
}

/** The kind of character a name is, or undefined when nothing at all is known about it. */
export function themeOf(g: Themed): ArtKit | undefined {
  const best = kindsOf(g)[0];
  if (best) return best.kit;
  if (!g.archetype) return undefined;
  // nobody has ever heard this word: some of them stay a riddle
  if (g.tags?.includes('unwritten') && hash32(`kind:${g.canonical}`) % 3 === 0) return kind('unwritten');
  // ordinary people find their own way: which one is written in the name
  if (g.archetype === 'ordinary') return kind(PEOPLE[hash32(`way:${g.canonical}`) % PEOPLE.length]!);
  return kind(BY_ARCHETYPE[g.archetype]);
}

/** "BlackBear" and "Black Bear" are two words; "Bear" is one. */
function wordsOf(display: string): [string, string] | undefined {
  const w = display.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s_]+/).filter((x) => /^[a-z]{3,}$/i.test(x));
  return w.length === 2 ? [w[0]!, w[1]!] : undefined;
}

const CACHE = new Map<string, ArtKit>();

/**
 * The kit of a name's kind, made its own: two footballers learn their moves in another order and one of them
 * brings something from outside the game. The order never touches what the path needs to work.
 */
export function themeKitFor(g: Themed): ArtKit | undefined {
  const theme = themeOf(g);
  if (!theme) return undefined;
  const second = kindsOf(g).find((k) => k.kit !== theme && k.score >= 0.5)?.kit;
  const words = wordsOf(g.display ?? '');
  const word = words ? words[0][0]!.toUpperCase() + words[0].slice(1).toLowerCase() : '';
  const paint = words ? PAINT[word.toLowerCase()] ?? (g.tags ?? []).map((t) => PAINT[t]).find((p) => p && p.e !== theme.element) : undefined;
  const key = `${g.canonical}|${theme.names[0]}|${second?.names[0] ?? ''}|${word}`;
  const hit = CACHE.get(key);
  if (hit) return hit;

  const jobs = theme.jobs.map((ms) => [...ms]);
  const seed = (what: string, n: number): number => hash32(`${what}:${g.canonical}`) % n;
  const fits = (j: number, i: number, m: ArtMove): boolean => {
    const other = jobs[j]![1 - i]!;
    // the first job is all attacks, and beside an ultimate there is always one
    if (m.form === other.form || !(isFreeForm(m.form) || (j > 0 && j < 4 && isFreeForm(other.form)))) return false;
    // nobody loses the only early dash
    return !(j < 2 && isDash(jobs[j]![i]!.form)) || isDash(m.form);
  };
  // everything but the opening move and the ultimates may trade places
  const slots: [number, number][] = [[0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1], [5, 1]];
  for (let t = 0; t < 8; t++) {
    const [aj, ai] = slots[seed(`from${t}`, slots.length)]!, [bj, bi] = slots[seed(`to${t}`, slots.length)]!;
    const a = jobs[aj]![ai]!, b = jobs[bj]![bi]!;
    if (aj === bj || !fits(aj, ai, b) || !fits(bj, bi, a)) continue;
    jobs[aj]![ai] = b; jobs[bj]![bi] = a;
  }
  // both meanings of a name fight: the other kind lends a move to every second job
  if (second) for (const j of [1, 2, 4]) {
    const lent = second.jobs[j]![1]!, taken = new Set([theme.basic, ...jobs.flat(), ...theme.traits].map((m) => m.name));
    if (!taken.has(lent.name) && fits(j, 1, lent)) jobs[j]![1] = { ...lent, opts: { ...lent.opts, e: lent.opts.e ?? second.element, c: lent.opts.c ?? second.color } };
  }
  const say = (m: ArtMove, i: number): ArtMove => {
    if (!words || i % 3 !== 0) return m;
    const bare = m.name.replace(/^(The|A) /, '');
    const name = bare.split(' ').length <= 3 && bare.length + word.length < 28 && !m.name.includes(word) ? `${word} ${bare}` : m.name;
    // every third move wears the first word; the others keep the noun's own colours
    return { ...m, name, opts: paint ? { ...m.opts, c: paint.c } : m.opts };
  };
  const out: ArtKit = {
    ...theme, names: [g.canonical], ...(paint ? { color: paint.c, ...(paint.e ? { element: paint.e } : {}) } : {}),
    jobs: jobs.map((ms, j) => ms.map((m, i) => say(m, j * 2 + i))),
    traits: seed('trait', 2) ? [...theme.traits].reverse() : theme.traits,
  };
  if (CACHE.size > 5000) CACHE.clear();
  CACHE.set(key, out);
  return out;
}
