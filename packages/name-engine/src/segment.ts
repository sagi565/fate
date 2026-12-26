// Name segmentation: camelCase hints, Viterbi over the dictionary, then repair
// passes for near-misses (echo), reversed words (mirror), plurals (swarm) and
// stuttered letters.
import { ECHO_TARGETS, LEXICON, MAX_WORD_LEN, type LexEntry } from './lexicon/index';

export type SegmentRole = 'word' | 'connector' | 'unknown' | 'noise';

export interface Segment {
  /** surface text (lowercase) as it appears in the name */
  text: string;
  role: SegmentRole;
  /** dictionary entry this segment resolves to (word / connector) */
  entry?: LexEntry;
  /** how the segment was matched */
  via: 'exact' | 'echo' | 'mirror' | 'plural' | 'derived' | 'stutter' | 'ai' | 'none';
}

export type Overrides = ReadonlyMap<string, LexEntry>;

function lookup(word: string, overrides?: Overrides): LexEntry | undefined {
  return overrides?.get(word) ?? LEXICON.get(word);
}

/** Split display text on case boundaries: "BlackBear" → ["Black","Bear"], "XMLHttp" → ["XML","Http"]. */
export function camelChunks(display: string): string[] {
  const allLower = display === display.toLowerCase();
  const allUpper = display === display.toUpperCase();
  if (allLower || allUpper) return [display];
  const parts = display.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|[A-Z]/g) ?? [display];
  // A single leading capital ("Banana") is not a hint; merge stray one-letter chunks into neighbours
  const merged: string[] = [];
  for (const p of parts) {
    if (p.length === 1 && merged.length && /^[A-Z]$/.test(p)) merged[merged.length - 1] += p;
    else merged.push(p);
  }
  return merged;
}

// ---------------------------------------------------------------------------
// Viterbi
// ---------------------------------------------------------------------------

function wordCost(e: LexEntry): number {
  // names cost the same however classic they are, so they never pull real words apart
  let cost = 2 + (100 - (e.kind === 'name' ? 32 : e.C)) / 45;
  if (e.kind === 'connector') cost += 1.2;
  if (e.kind === 'common') cost += 0.25 * (e.band ?? 2);
  if (e.kind === 'name') cost += 0.5;
  if (e.word.length === 2) cost += 1.6;
  else if (e.word.length === 3) cost += 0.35;
  return cost;
}

const UNKNOWN_BASE = 3.2;
const UNKNOWN_PER_CHAR = 2.6;

interface Cell { cost: number; from: number; entry?: LexEntry }

export function viterbi(s: string, overrides?: Overrides): Segment[] {
  const n = s.length;
  const best: Cell[] = Array.from({ length: n + 1 }, () => ({ cost: Infinity, from: -1 }));
  best[0] = { cost: 0, from: -1 };
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(0, i - Math.max(MAX_WORD_LEN, n)); j < i; j++) {
      if (best[j].cost === Infinity) continue;
      const piece = s.slice(j, i);
      const e = piece.length >= 2 ? lookup(piece, overrides) : undefined;
      if (e) {
        const c = best[j].cost + wordCost(e);
        if (c < best[i].cost) best[i] = { cost: c, from: j, entry: e };
      }
      // unknown span (only if the previous cell was not itself ended by an unknown span)
      const prevUnknown = best[j].from >= 0 && !best[j].entry;
      if (!prevUnknown) {
        const c = best[j].cost + UNKNOWN_BASE + UNKNOWN_PER_CHAR * piece.length;
        if (c < best[i].cost) best[i] = { cost: c, from: j };
      }
    }
  }
  const segs: Segment[] = [];
  for (let i = n; i > 0; i = best[i].from) {
    const cell = best[i];
    const text = s.slice(cell.from, i);
    if (cell.entry) {
      segs.push({ text, role: cell.entry.kind === 'connector' ? 'connector' : 'word', entry: cell.entry, via: 'exact' });
    } else {
      segs.push({ text, role: text.length <= 2 ? 'noise' : 'unknown', via: 'none' });
    }
  }
  return segs.reverse();
}

// ---------------------------------------------------------------------------
// Repair passes for chunks that are not clean dictionary words
// ---------------------------------------------------------------------------

/** Optimal-string-alignment Damerau–Levenshtein distance, early exit above `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length, m = b.length;
  let prev2 = new Array<number>(m + 1).fill(0);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = new Array<number>(m + 1);
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[m];
}

const isMeaningful = (e: LexEntry | undefined): e is LexEntry =>
  !!e && e.kind !== 'connector' && e.kind !== 'blocked' && !(e.kind === 'common' && e.pos === 'other');

function pluralBase(s: string, overrides?: Overrides): LexEntry | undefined {
  const tries: string[] = [];
  if (s.endsWith('ies')) tries.push(s.slice(0, -3) + 'y');
  if (s.endsWith('ves')) tries.push(s.slice(0, -3) + 'f', s.slice(0, -3) + 'fe');
  if (s.endsWith('es')) tries.push(s.slice(0, -2));
  if (s.endsWith('s') && !s.endsWith('ss')) tries.push(s.slice(0, -1));
  for (const t of tries) {
    const e = lookup(t, overrides);
    if (isMeaningful(e) && t.length >= 3) return e;
  }
  return undefined;
}

const DERIV_SUFFIXES = ['ings', 'ing', 'ers', 'er', 'ed', 'est', 'ly', 'ish', 'ness', 'ist', 'y'];

/** Derived forms: Running → run, Dancer → dance, Happily → happy, Stormy → storm. */
function derivedBase(s: string, overrides?: Overrides): LexEntry | undefined {
  for (const suf of DERIV_SUFFIXES) {
    if (!s.endsWith(suf) || s.length - suf.length < 3) continue;
    const stem = s.slice(0, -suf.length);
    const cands = [stem, stem + 'e', stem.replace(/(.)\1$/, '$1'), stem.replace(/i$/, 'y')];
    for (const c of cands) {
      if (c.length < 3) continue;
      const e = lookup(c, overrides);
      if (isMeaningful(e)) return e;
    }
  }
  return undefined;
}

function stutterBase(s: string, overrides?: Overrides): { entry: LexEntry; heavy: boolean } | undefined {
  if (!/(.)\1/.test(s)) return undefined;
  const heavy = /(.)\1\1/.test(s);
  const cands = new Set<string>([
    s.replace(/(.)\1{2,}/g, '$1'),
    s.replace(/(.)\1{2,}/g, '$1$1'),
    s.replace(/(.)\1+/g, '$1'),
  ]);
  // also remove a single duplicated letter at each doubled position
  for (let i = 1; i < s.length; i++) if (s[i] === s[i - 1]) cands.add(s.slice(0, i) + s.slice(i + 1));
  let found: LexEntry | undefined;
  for (const c of cands) {
    if (c === s || c.length < 3) continue;
    const e = lookup(c, overrides);
    if (isMeaningful(e) && (!found || e.C > found.C)) found = e;
  }
  return found ? { entry: found, heavy } : undefined;
}

function mirrorBase(s: string, overrides?: Overrides): LexEntry | undefined {
  const r = [...s].reverse().join('');
  if (r === s) return undefined;
  const e = lookup(r, overrides);
  return isMeaningful(e) && e.C >= 55 && r.length >= (e.kind === 'name' ? 4 : 3) ? e : undefined;
}

/** How a name sounds, ignoring the usual spelling slips: Buda = Buddha, Mikimouse = Mickeymouse. */
export function soundKey(w: string): string {
  return w
    .replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/([bdgkrt])h/g, '$1').replace(/q/g, 'k')
    .replace(/c(?=[eiy])/g, 's').replace(/c(?!h)/g, 'k')
    .replace(/(ey|ie|ee|y)/g, 'i').replace(/oo|ou/g, 'u')
    .replace(/(.)\1+/g, '$1');
}

const SOUNDS = new Map<string, LexEntry>();
for (const e of ECHO_TARGETS) {
  const k = soundKey(e.word);
  const prev = SOUNDS.get(k);
  if (k.length >= 4 && (!prev || e.C > prev.C)) SOUNDS.set(k, e);
}

function nearMiss(s: string): LexEntry | undefined {
  if (s.length < 4) return undefined;
  const maxD = s.length >= 7 ? 2 : 1;
  const same = SOUNDS.get(soundKey(s));
  if (same) return same;
  let best: LexEntry | undefined;
  let bestD = maxD + 1;
  for (const e of ECHO_TARGETS) {
    const w = e.word;
    if (Math.abs(w.length - s.length) > maxD) continue;
    if (w[0] !== s[0] && s.length < 6) continue;
    const d = editDistance(s, w, maxD);
    if (d < bestD || (d === bestD && best && e.C > best.C)) { best = e; bestD = d; }
  }
  return bestD <= maxD ? best : undefined;
}

/** Spelling variants of a person's name (Sofiya, Katia) by sound. */
const NAME_SOUNDS = new Map<string, LexEntry>();
for (const e of LEXICON.values()) {
  if (e.kind !== 'name' || e.word.length < 4) continue;
  const k = soundKey(e.word);
  const prev = NAME_SOUNDS.get(k);
  if (k.length >= 4 && (!prev || e.C > prev.C)) NAME_SOUNDS.set(k, e);
}

/**
 * Short names hide inside almost any word (Hossam = ho|s|sam). A split held together only
 * by names is believed when it is a full name (mayacohen) or a decorated one (xxofir);
 * otherwise the chunk is one word we do not know.
 */
function isNameShrapnel(segs: Segment[]): boolean {
  if (segs.length < 2) return false;
  const known = segs.filter((s) => s.role === 'word');
  if (!known.some((s) => s.entry!.kind === 'name')) return false;
  if (!known.every((s) => s.entry!.kind === 'name' || s.text.length <= 2)) return false;
  if (known.some((s) => s.text.length <= 2)) return true;
  if (segs.some((s) => (s.role === 'unknown' || s.role === 'noise') && !/^(x+|z+|q|yt|xo)$/.test(s.text))) return true;
  return !known.some((s) => s.text.length >= 4);
}

function isClean(segs: Segment[]): boolean {
  return segs.every((s) => s.role === 'word' || s.role === 'connector');
}

/** Segment one chunk (already lowercase). */
export function segmentChunk(chunk: string, overrides?: Overrides): Segment[] {
  const direct = lookup(chunk, overrides);
  if (direct && direct.kind !== 'connector') {
    return [{ text: chunk, role: 'word', entry: direct, via: overrides?.has(chunk) ? 'ai' : 'exact' }];
  }
  const vit = viterbi(chunk, overrides);
  // "mikimouse" splits cleanly into miki + mouse, but everyone hears Mickeymouse
  const heard = vit.length > 1 ? SOUNDS.get(soundKey(chunk)) : undefined;
  if (heard) return [{ text: chunk, role: 'word', entry: heard, via: 'echo' }];
  const shrapnel = isNameShrapnel(vit);
  if (isClean(vit) && !shrapnel) return vit;

  const plural = pluralBase(chunk, overrides);
  if (plural) return [{ text: chunk, role: 'word', entry: plural, via: 'plural' }];
  const derived = derivedBase(chunk, overrides);
  if (derived) return [{ text: chunk, role: 'word', entry: derived, via: 'derived' }];
  const stutter = stutterBase(chunk, overrides);
  if (stutter) return [{ text: chunk, role: 'word', entry: stutter.entry, via: stutter.heavy ? 'stutter' : 'echo' }];
  const mirror = mirrorBase(chunk, overrides);
  if (mirror) return [{ text: chunk, role: 'word', entry: mirror, via: 'mirror' }];
  const sound = NAME_SOUNDS.get(soundKey(chunk));
  if (sound) return [{ text: chunk, role: 'word', entry: sound, via: 'derived' }];
  const near = nearMiss(chunk);
  if (near) return [{ text: chunk, role: 'word', entry: near, via: 'echo' }];

  // Too much unknown material: treat the chunk as one invented word rather than shrapnel.
  const unknownChars = vit.filter((s) => s.role === 'unknown' || s.role === 'noise').reduce((a, s) => a + s.text.length, 0);
  if (shrapnel || unknownChars / chunk.length > 0.5) return [{ text: chunk, role: chunk.length <= 2 ? 'noise' : 'unknown', via: 'none' }];

  // Repair unknown pieces individually (e.g. "Shadoww" inside a longer run)
  return vit.map((s) => {
    if (s.role !== 'unknown') return s;
    const p = pluralBase(s.text, overrides);
    if (p) return { text: s.text, role: 'word', entry: p, via: 'plural' } as Segment;
    const d = derivedBase(s.text, overrides);
    if (d) return { text: s.text, role: 'word', entry: d, via: 'derived' } as Segment;
    const st = stutterBase(s.text, overrides);
    if (st) return { text: s.text, role: 'word', entry: st.entry, via: st.heavy ? 'stutter' : 'echo' } as Segment;
    const nm = nearMiss(s.text);
    if (nm) return { text: s.text, role: 'word', entry: nm, via: 'echo' } as Segment;
    return s;
  });
}

/** Merge adjacent word segments whose concatenation is itself a dictionary word (Iron+Man → Ironman). */
function mergeCompounds(segs: Segment[], overrides?: Overrides): Segment[] {
  const out: Segment[] = [];
  for (let i = 0; i < segs.length; i++) {
    let merged = false;
    for (let span = Math.min(4, segs.length - i); span >= 2; span--) {
      const group = segs.slice(i, i + span);
      if (!group.every((g) => g.role === 'word' || g.role === 'connector')) continue;
      if (!group.every((g) => g.via === 'exact')) continue;
      const text = group.map((g) => g.text).join('');
      const e = lookup(text, overrides);
      if (e && e.kind !== 'common' && e.kind !== 'connector' && e.kind !== 'blocked') {
        out.push({ text, role: 'word', entry: e, via: 'exact' });
        i += span - 1;
        merged = true;
        break;
      }
    }
    if (!merged) out.push(segs[i]);
  }
  return out;
}

/** Full segmentation of a validated display name. */
export function segmentName(display: string, overrides?: Overrides): Segment[] {
  const chunks = camelChunks(display);
  const segs: Segment[] = [];
  for (const c of chunks) segs.push(...segmentChunk(c.toLowerCase(), overrides));
  // A whole-name lookup beats any split ("IronMan" → ironman, "MoonLight" → moonlight)
  const whole = display.toLowerCase();
  const wholeEntry = lookup(whole, overrides);
  if (segs.length > 1 && wholeEntry && wholeEntry.kind !== 'connector') {
    return [{ text: whole, role: 'word', entry: wholeEntry, via: overrides?.has(whole) ? 'ai' : 'exact' }];
  }
  return mergeCompounds(segs, overrides);
}
