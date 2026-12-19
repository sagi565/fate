// Generator of "realistic" player names for distribution checks.
// The mixture approximates what people type into MMO name boxes: gamer compounds,
// given names, invented fantasy names, keyboard mash, decorated and misspelled words,
// and — rarely — a single famous word (those are claimed early in a real server).
import { Rng } from '@fate/shared';
import { LEXICON, CURATED, ICONS, type LexEntry } from '../src/lexicon/index';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const all = [...LEXICON.values()];
const by = (f: (e: LexEntry) => boolean): string[] => all.filter(f).map((e) => e.word).filter((w) => w.length >= 3 && w.length <= 9);

const GAMER_MOD = by((e) => e.kind === 'concept' && (e.pos === 'adj' || e.tags.includes('element') || e.tags.includes('primal') || e.tags.includes('celestial')) && e.C >= 60);
const GAMER_HEAD = by((e) => e.kind === 'concept' && (e.tags.includes('creature') || e.tags.includes('animal') || e.tags.includes('hero') || e.tags.includes('title') || e.tags.includes('object')) && e.C >= 55);
const COMMON_NOUN = by((e) => e.kind === 'common' && e.pos === 'noun');
const COMMON_ADJ = by((e) => (e.kind === 'common' || e.kind === 'concept') && e.pos === 'adj');
const VERBS = by((e) => e.kind === 'common' && e.pos === 'verb');
const FIRST = by((e) => e.kind === 'name' && !e.tags.includes('surname'));
const SURNAME = by((e) => e.tags.includes('surname'));
const CURATED_WORDS = CURATED.map((e) => e.word).filter((w) => w.length >= 3 && w.length <= 12);
const ICON_WORDS = ICONS.map((e) => e.word).filter((w) => w.length <= 12);

const ONSET = ['k', 'z', 'v', 'th', 'r', 'l', 'm', 'n', 'x', 'dr', 'gr', 'br', 's', 'sh', 'a', 'e', 'el', 'ar', 'kr', 'y', 'j', 'f', 'tr', 'q', 'b', 'd', 'g', 'h', 'p', 't', 'w'];
const NUCLEUS = ['a', 'e', 'i', 'o', 'u', 'ae', 'y', 'ei', 'ia', 'ou', 'ai'];
const CODA = ['', '', 'n', 'r', 'th', 'x', 'l', 's', 'k', 'z', 'rn', 'nd', 'sh', 'm', 'ss', 'rk'];

function invented(rng: Rng): string {
  const syl = rng.int(2, 3);
  let s = '';
  for (let i = 0; i < syl; i++) s += rng.pick(ONSET) + rng.pick(NUCLEUS) + (i === syl - 1 || rng.chance(0.3) ? rng.pick(CODA) : '');
  return cap(s.slice(0, 12));
}

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
function mash(rng: Rng): string {
  if (rng.chance(0.5)) {
    const row = rng.pick(ROWS);
    const start = rng.int(0, row.length - 4);
    return cap(row.slice(start, start + rng.int(4, 6)));
  }
  const letters = 'bcdfghjklmnpqrstvwxzaeiouy';
  let s = '';
  const n = rng.int(4, 8);
  for (let i = 0; i < n; i++) s += letters[rng.int(0, letters.length - 1)];
  return cap(s);
}

function misspell(rng: Rng, w: string): string {
  const r = rng.next();
  if (r < 0.35) return w + w[w.length - 1];
  if (r < 0.55) return w + rng.pick(['z', 'x', 'y']);
  if (r < 0.75 && w.length > 4) { const i = rng.int(1, w.length - 2); return w.slice(0, i) + w.slice(i + 1); }
  const i = rng.int(1, w.length - 1);
  return w.slice(0, i) + w[i] + w.slice(i);
}

type Maker = (rng: Rng) => string;

export const MIX: { w: number; item: Maker; label: string }[] = [
  { label: 'gamer-compound', w: 16, item: (r) => cap(r.pick(GAMER_MOD)) + cap(r.pick(GAMER_HEAD)) },
  { label: 'everyday-pair', w: 10, item: (r) => cap(r.pick(r.chance(0.5) ? COMMON_ADJ : VERBS)) + cap(r.pick(COMMON_NOUN)) },
  { label: 'given-name', w: 13, item: (r) => cap(r.pick(FIRST)) },
  { label: 'name+word', w: 6, item: (r) => cap(r.pick(FIRST)) + cap(r.pick(r.chance(0.5) ? SURNAME : [...COMMON_NOUN, ...GAMER_HEAD])) },
  { label: 'invented', w: 12, item: invented },
  { label: 'mash', w: 8, item: mash },
  { label: 'single-common', w: 7, item: (r) => cap(r.pick([...COMMON_NOUN, ...COMMON_ADJ, ...VERBS])) },
  { label: 'single-curated', w: 4, item: (r) => cap(r.pick(CURATED_WORDS)) },
  { label: 'icon', w: 1.2, item: (r) => cap(r.pick(ICON_WORDS)) },
  { label: 'triple', w: 6, item: (r) => cap(r.pick(GAMER_MOD)) + cap(r.pick(GAMER_HEAD)) + cap(r.pick([...GAMER_HEAD, ...COMMON_NOUN])) },
  { label: 'misspelled', w: 6, item: (r) => cap(misspell(r, r.pick([...CURATED_WORDS, ...ICON_WORDS, ...FIRST]))) },
  { label: 'decorated', w: 5, item: (r) => r.pick(['Xx', 'Mr', 'Its', 'The', 'Iam', 'Lil', 'Sir', 'Dj', 'Real']) + cap(r.pick([...GAMER_HEAD, ...FIRST, ...COMMON_NOUN])) + (r.chance(0.3) ? r.pick(['xX', 'Z', 'X', 'Yt']) : '') },
  { label: 'run-together', w: 4, item: (r) => r.pick(GAMER_MOD) + r.pick(GAMER_HEAD) },
  { label: 'invented+word', w: 2, item: (r) => invented(r) + cap(r.pick(GAMER_HEAD)) },
];

export function realisticNames(n: number, seed = 'fate-distribution'): { name: string; label: string }[] {
  const rng = new Rng(seed);
  const out: { name: string; label: string }[] = [];
  const seen = new Set<string>();
  while (out.length < n) {
    const m = rng.weighted(MIX.map((x) => ({ item: x, w: x.w })));
    let name = m.item(rng).replace(/[^A-Za-z]/g, '');
    if (name.length > 16) name = name.slice(0, 16);
    if (name.length < 3 || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({ name, label: m.label });
  }
  return out;
}
