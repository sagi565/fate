// ============================================================================
// A path of moves written by the live AI for one name: titles, a basic attack,
// two moves for every job and two traits. It is the same thing as a hand-written
// kit (kit.ts), so the forge plays, balances and draws both alike. The AI picks
// names, forms, colours and sizes; nothing here decides how strong a move is.
// The path is kept on the genome (`genome.arts`), so it is asked for once.
// ============================================================================
import { canBeFree, type ArtPath, type ArtPathMove, type BuffComp, type Element, type NameGenome, type StatusId, type VisualBase } from '@fate/shared';
import { originalize } from '../canon';
import { STATUS_BASE_MS } from '../lexicon';
import { FORMS } from './forms';
import type { ArtKit, ArtMove, ArtTrait } from './kit';

export const PATH_LOOKS: readonly VisualBase[] = [
  'ball', 'orb', 'shuriken', 'leaf', 'seed', 'fireball', 'bolt', 'wave', 'peel', 'pan', 'blade', 'arrow', 'rock', 'bubble', 'star', 'feather', 'coin', 'skull', 'note', 'tree', 'plant',
  'clone', 'beast', 'wall', 'spike', 'ring', 'cloud', 'fist', 'card', 'anchor', 'flame', 'shard', 'vine', 'slash', 'book', 'crown', 'banana', 'food', 'wing', 'hammer', 'bird', 'web',
];
export const PATH_ELEMENTS: readonly Element[] = ['none', 'fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit'];
export const PATH_STATUSES = Object.keys(STATUS_BASE_MS) as StatusId[];
export const PATH_STATS: readonly BuffComp['stat'][] = ['atk', 'def', 'speed', 'crit', 'regen', 'lifesteal'];

export const PATH_BASICS = ['cut', 'jab', 'kick', 'shot', 'whip', 'kickball', 'lob', 'boomerang', 'gunfire', 'flyslash', 'breath', 'megabeam', 'seeker', 'ricochet', 'orbthrust', 'disc', 'volley'] as const;
const BASICS: ReadonlySet<string> = new Set(PATH_BASICS);
/** The nearest quick attack for a basic that was given a larger form. */
const quick = (f: unknown): string => (typeof f === 'string' && FORMS[f]?.comps({}, 'none', 'active').some((c) => c.type === 'projectile') ? 'shot' : 'jab');
const SMALL = new Set(['cut', 'jab', 'kick', 'shot', 'blink', 'heal', 'wall', 'tackle', 'pet', 'field']);
export const isDash = (form: string): boolean => FORMS[form]!.comps({}, 'none', 'active').some((c) => c.type === 'dash');
export const isFreeForm = (form: string): boolean => canBeFree('active', FORMS[form]!.comps({}, 'none', 'active')) && !FORMS[form]!.cooldownMs;
export const DASH_FORMS = Object.keys(FORMS).filter(isDash);
export const FREE_FORMS = Object.keys(FORMS).filter(isFreeForm);

/** What a form does, in lower case words. */
export const formText = (f: string): string => FORMS[f]!.text.replace('{n}', 'friends').toLowerCase();

/** The forms in words, for the AI's brief. */
export function formGuide(): string {
  const line = (f: string): string => `${f}: ${formText(f)}`;
  const names = Object.keys(FORMS);
  return [
    `DASHES (attacks that carry the hero forward):\n${names.filter((f) => isDash(f) && isFreeForm(f)).map(line).join('\n')}`,
    `ATTACKS:\n${names.filter((f) => !isDash(f) && isFreeForm(f)).map(line).join('\n')}`,
    `SUPPORT (these need time to come back):\n${names.filter((f) => !isFreeForm(f)).map(line).join('\n')}`,
  ].join('\n');
}

/** A kit as the AI writes one: used for the examples in the brief, and as the reference for a character we know. */
export function pathExample(kit: ArtKit): Record<string, unknown> {
  const move = (m: ArtMove): Record<string, unknown> => {
    const [color = '', glow = ''] = (m.opts.c ?? '').split('/');
    return { name: m.name, form: m.form, look: m.opts.v ?? '', element: m.opts.e ?? '', color: color && `#${color}`, glow: glow && `#${glow}`, count: m.opts.n ?? 0, size: m.opts.x ?? 1, status: (m.opts.s ?? '').split(',')[0]!.replace('none', ''), line: m.flavor };
  };
  const [color, glow] = kit.color.split('/');
  return {
    element: kit.element, color: `#${color}`, glow: `#${glow}`, basic: move(kit.basic),
    jobs: kit.jobs.map((ms, j) => ({ title: kit.titles[j], moves: ms.map(move) })),
    traits: kit.traits.slice(0, 2).map((t) => ({ name: t.name, stats: t.stats.slice(0, 2), line: t.flavor })),
  };
}

// ---- reading the AI's answer -------------------------------------------------
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
export const cleanText = (v: unknown, max: number, protect: string[]): string => {
  if (typeof v !== 'string') return '';
  const s = originalize(v.replace(/[\u0000-\u001f\u007f<>|{}`]+/g, ' ').replace(/\s+/g, ' ').trim(), protect);
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), Math.floor(max * 0.6))).replace(/[\s,;:.-]+$/, '');
};
export const pickWord = <T extends string>(v: unknown, from: readonly T[]): T | undefined => (typeof v === 'string' ? from.find((x) => x === v.trim().toLowerCase()) : undefined);
const num = (v: unknown, lo: number, hi: number): number | undefined => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(hi, Math.max(lo, n)) : undefined; };
const hex = (v: unknown): string | undefined => (typeof v === 'string' ? /^#?([0-9a-f]{6})$/i.exec(v.trim())?.[1]?.toLowerCase() : undefined);
const light = (h: string): number => (parseInt(h.slice(0, 2), 16) * 0.3 + parseInt(h.slice(2, 4), 16) * 0.59 + parseInt(h.slice(4, 6), 16) * 0.11) / 255;
const towards = (h: string, to: number, t: number): string => [0, 2, 4].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - t) + to * t).toString(16).padStart(2, '0')).join('');
/** Main colour and glow that read on every background: the body never black, the glow always lighter than the body. */
export function colorPair(color: unknown, glow: unknown): string | undefined {
  let c = hex(color);
  if (!c) return undefined;
  if (light(c) < 0.12) c = towards(c, 255, 0.2);
  let g = hex(glow) ?? towards(c, 255, 0.7);
  if (light(g) < Math.max(0.55, light(c))) g = towards(g, 255, 0.6);
  return `${c}/${g}`;
}

/**
 * Read an answer into a path, or null when it is not good enough to play. Rules the game relies on are
 * enforced here whatever the AI wrote: two moves per job, attacks first, a dash by the second job.
 */
export function readArtPath(raw: unknown, name: string): ArtPath | null {
  if (!isObj(raw)) return null;
  const given = Array.isArray(raw.jobs) ? raw.jobs : [1, 2, 3, 4, 5, 6].map((n) => raw[`job${n}`]);
  if (given.length < 6) return null;
  const protect = [name], used = new Set<string>();
  const color = colorPair(raw.color, raw.glow);
  const element = pickWord(raw.element, PATH_ELEMENTS) ?? 'none';
  if (!color) return null;
  const unique = (s: string): boolean => { const k = s.toLowerCase(); if (s.length < 3 || used.has(k)) return false; used.add(k); return true; };
  const read = (v: unknown, j: number): ArtPathMove | null => {
    if (!isObj(v)) return null;
    const form = pickWord(v.form, Object.keys(FORMS));
    if (!form) return null;
    let label = cleanText(v.name, 30, protect);
    if (!unique(label)) { label = `True ${label}`.slice(0, 30); if (label.length < 8 || !unique(label)) return null; }
    const big = 1.1 + j * 0.3;
    const n = num(v.count, 1, 12), x = num(v.size, 0.7, big), e = pickWord(v.element, PATH_ELEMENTS), s = pickWord(v.status, PATH_STATUSES), look = pickWord(v.look, PATH_LOOKS), c = colorPair(v.color, v.glow);
    return { name: label, form, flavor: cleanText(v.line, 110, protect), opts: { ...(n && n > 1 ? { n: Math.round(n) } : {}), ...(x && Math.abs(x - 1) > 0.04 ? { x: Math.round(x * 10) / 10 } : {}), ...(e && e !== element ? { e } : {}), ...(s ? { s } : {}), ...(look ? { v: look } : {}), ...(c && c !== color ? { c } : {}) } };
  };
  const small = isObj(raw.basic) && !BASICS.has(String(raw.basic.form)) ? { ...raw.basic, form: quick(raw.basic.form) } : raw.basic;
  const basic = read(small, 0);
  if (!basic) return null;
  basic.opts = { ...basic.opts, ...(basic.opts.n ? { n: Math.min(3, basic.opts.n) } : {}) };
  const jobs: ArtPathMove[][] = [], titles: string[] = [];
  for (let j = 0; j < 6; j++) {
    const job = given[j];
    if (!isObj(job) || !Array.isArray(job.moves)) return null;
    const title = cleanText(job.title, 30, protect);
    if (title.length < 3 || titles.includes(title)) return null;
    titles.push(title);
    const moves = job.moves.slice(0, 3).map((m) => read(m, j)).filter((m): m is ArtPathMove => !!m).slice(0, 2);
    if (moves.length < 2) return null;
    jobs.push(moves);
  }
  // Every job brings an attack that never waits, and the first job nothing but attacks: a job that lacks one trades with a richer one.
  const free = (ms: ArtPathMove[]): number => ms.filter((m) => isFreeForm(m.form)).length;
  for (let j = 0; j < 6; j++) for (let turn = 0; turn < 2 && free(jobs[j]!) < (j === 0 ? 2 : 1); turn++) {
    const donor = [1, 2, 3, 4, 5, 0].find((k) => k !== j && free(jobs[k]!) === 2) ?? (j === 0 ? undefined : -1);
    if (donor === undefined || donor < 0) return null;
    const give = jobs[donor]!, a = isFreeForm(jobs[j]![1]!.form) ? 0 : 1;
    [give[1], jobs[j]![a]] = [jobs[j]![a]!, give[1]!];
  }
  // the ultimate comes first in the last two jobs, and it is never a small thing
  for (const j of [4, 5]) if (SMALL.has(jobs[j]![0]!.form)) { if (SMALL.has(jobs[j]![1]!.form)) return null; jobs[j]!.reverse(); }
  const all = jobs.flat();
  if (new Set(all.map((m) => m.form)).size < 6 || all.filter((m) => isFreeForm(m.form)).length < 7) return null;
  if (!jobs.slice(0, 2).flat().some((m) => isDash(m.form))) {
    // bring a later dash forward; a path without any gets a plain one
    const at = [2, 3, 4, 5].flatMap((j) => jobs[j]!.map((m, i) => ({ j, i, m }))).find((x) => isDash(x.m.form) && !(x.j >= 4 && x.i === 0));
    const slot = isFreeForm(jobs[1]![0]!.form) ? 1 : 0;
    const out = jobs[1]![slot]!;
    if (at && !(jobs[at.j]!.some((m, i) => i !== at.i && m.form === out.form)) && (isFreeForm(out.form) || isFreeForm(jobs[at.j]![1 - at.i]!.form))) { jobs[1]![slot] = at.m; jobs[at.j]![at.i] = out; }
    // the same move, thrown forward: whatever it was about, it still is
    else jobs[1]![slot] = { ...out, form: jobs[1]![1 - slot]!.form === 'tackle' ? 'crossdash' : 'tackle' };
  }
  const traits: ArtPath['traits'] = [];
  for (const t of Array.isArray(raw.traits) ? raw.traits : []) {
    if (!isObj(t) || traits.length >= 2) continue;
    const label = cleanText(t.name, 30, protect), stats = [...new Set((Array.isArray(t.stats) ? t.stats : []).map((s) => pickWord(s, PATH_STATS)).filter((s): s is BuffComp['stat'] => !!s))].slice(0, 2);
    if (stats.length && unique(label)) traits.push({ name: label, stats, flavor: cleanText(t.line, 110, protect) });
  }
  if (!traits.length) return null;
  return { element, color, titles, basic, jobs, traits, from: 0, shaped: 0 };
}

/**
 * Put a fresh path on a character who already holds the jobs before `from`: what they learned stays as it is,
 * everything from `from` on is new. Without earlier jobs (`from` 0) the fresh path is the whole of it.
 */
export function joinArtPath(old: ArtPath | undefined, fresh: ArtPath, from: number): ArtPath {
  if (from <= 0) return { ...fresh, from: 0, shaped: 0 };
  if (!old) return { ...fresh, from, shaped: from };
  const own = (m: ArtPathMove): ArtPathMove => ({ ...m, opts: { ...m.opts, e: m.opts.e ?? fresh.element, c: m.opts.c ?? fresh.color } });
  const held = new Set([old.basic, ...old.jobs.slice(0, from).flat(), ...old.traits].map((m) => m.name.toLowerCase()));
  return {
    ...old, shaped: from,
    titles: old.titles.map((t, j) => (j < from ? t : fresh.titles[j] ?? t)),
    // a fresh move that repeats a name they already hold gives way to the one planned before
    jobs: old.jobs.map((ms, j) => (j < from ? ms : ms.map((m, i) => { const f = fresh.jobs[j]?.[i]; return f && !held.has(f.name.toLowerCase()) ? own(f) : m; }))),
    traits: [from > 2 ? old.traits[0] : fresh.traits[0], from > 4 ? old.traits[1] : fresh.traits[1]].filter((t): t is ArtTrait => !!t),
  };
}

const CACHE = new WeakMap<ArtPath, ArtKit>();
/** The kit a saved path plays as. `base` is the hand-written kit of the same character: it covers the jobs before the path. */
export function kitOfPath(g: Pick<NameGenome, 'canonical'>, path: ArtPath, base: ArtKit | undefined): ArtKit {
  const hit = CACHE.get(path);
  if (hit) return hit;
  const f = path.from;
  let kit: ArtKit = { names: [g.canonical], element: path.element, color: path.color, titles: path.titles, basic: path.basic, jobs: path.jobs, traits: path.traits };
  if (f > 0 && base) {
    const own = (m: ArtPathMove): ArtMove => ({ ...m, opts: { ...m.opts, e: m.opts.e ?? path.element, c: m.opts.c ?? path.color } });
    kit = {
      ...base, titles: base.titles.map((t, j) => (j < f ? t : path.titles[j] ?? t)), jobs: base.jobs.map((ms, j) => (j < f ? ms : path.jobs[j]!.map(own))),
      traits: [f > 2 ? base.traits[0] : path.traits[0], f > 4 ? base.traits[1] : path.traits[1]].filter((t): t is ArtTrait => !!t),
    };
  } else if (f > 0) kit.from = f;
  CACHE.set(path, kit);
  return kit;
}
