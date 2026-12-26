// Phonetic quality model: how "word-like" and pleasant a letter string sounds.
// A letter-bigram model is trained at load time on the lexicon itself (thousands of
// real words), so no external data is needed and results are fully deterministic.
import { FAMOUS } from './lexicon/famous';
import { LEXICON } from './lexicon/index';

const A = 97;
const N = 27; // 26 letters + boundary (index 0)
const idx = (ch: string): number => ch.charCodeAt(0) - A + 1;

const counts = new Float64Array(N * N);
const rowTotals = new Float64Array(N);

function train(word: string): void {
  let prev = 0;
  for (let i = 0; i <= word.length; i++) {
    const cur = i < word.length ? idx(word[i]) : 0;
    counts[prev * N + cur] += 1;
    rowTotals[prev] += 1;
    prev = cur;
  }
}
// Proper names added for their fame alone do not teach the model how words sound, so
// extending that list never moves the rank of an unrelated name.
const UNTAUGHT = new Set(FAMOUS.map((e) => e.word));
for (const w of LEXICON.keys()) if (!UNTAUGHT.has(w)) train(w);

const SMOOTH = 0.35;
const logProb = new Float64Array(N * N);
for (let a = 0; a < N; a++) {
  for (let b = 0; b < N; b++) {
    logProb[a * N + b] = Math.log((counts[a * N + b] + SMOOTH) / (rowTotals[a] + SMOOTH * N));
  }
}

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const isVowel = (ch: string, i: number, s: string): boolean =>
  VOWELS.has(ch) || (ch === 'y' && (i === s.length - 1 || !VOWELS.has(s[i + 1] ?? '')) && i > 0);

/** Average transition log-probability (boundaries included). */
export function bigramScore(word: string): number {
  let prev = 0;
  let sum = 0;
  for (let i = 0; i <= word.length; i++) {
    const cur = i < word.length ? idx(word[i]) : 0;
    sum += logProb[prev * N + cur];
    prev = cur;
  }
  return sum / (word.length + 1);
}

export interface Shape {
  vowelRatio: number;
  maxConsonantRun: number;
  maxVowelRun: number;
  maxRepeat: number;
}

export function shapeOf(word: string): Shape {
  let v = 0, cRun = 0, vRun = 0, maxC = 0, maxV = 0, rep = 1, maxRep = 1;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    if (isVowel(ch, i, word)) { v++; vRun++; cRun = 0; } else { cRun++; vRun = 0; }
    maxC = Math.max(maxC, cRun);
    maxV = Math.max(maxV, vRun);
    rep = i > 0 && word[i - 1] === ch ? rep + 1 : 1;
    maxRep = Math.max(maxRep, rep);
  }
  return { vowelRatio: word.length ? v / word.length : 0, maxConsonantRun: maxC, maxVowelRun: maxV, maxRepeat: maxRep };
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/**
 * Pronounceability in 0..1. ~0.8+ for natural English-like words, ~0.5 for
 * plausible invented fantasy names, < 0.3 for keyboard mash.
 */
export function pronounceability(word: string): number {
  if (!word) return 0;
  const lp = bigramScore(word);
  let p = clamp01((lp + 4.1) / 1.9);
  const s = shapeOf(word);
  if (s.vowelRatio === 0) p *= 0.15;
  else if (s.vowelRatio < 0.2) p *= 0.55;
  else if (s.vowelRatio > 0.75 && word.length > 3) p *= 0.6;
  if (s.maxConsonantRun >= 4) p *= 0.55;
  else if (s.maxConsonantRun === 3) p *= 0.9;
  if (s.maxVowelRun >= 3) p *= 0.75;
  if (s.maxRepeat >= 3) p *= 0.6;
  return clamp01(p);
}

const trigrams = (w: string): string[] => {
  const s = `^${w}$`;
  return Array.from({ length: Math.max(0, s.length - 2) }, (_, i) => s.slice(i, i + 3));
};
const NAME_TRIGRAMS = new Set<string>();
for (const e of LEXICON.values()) if (e.kind === 'name') for (const t of trigrams(e.word)) NAME_TRIGRAMS.add(t);

/** 0..1: how much an unlisted word is built like a real person's name, in any culture we list. */
export function nameLikeness(word: string): number {
  if (word.length < 3) return 0;
  const t = trigrams(word);
  return clamp01((t.filter((x) => NAME_TRIGRAMS.has(x)).length / t.length - 0.4) / 0.6);
}

/** Word-quality Q (0..100) for a single token. */
export function tokenQuality(word: string, known: boolean): number {
  const pron = pronounceability(word);
  const len = word.length;
  if (known) {
    let q = 74 + 22 * pron;
    if (len >= 4 && len <= 7) q += 2;
    if (len > 9) q -= (len - 9) * 2.2;
    return Math.max(52, Math.min(97, q));
  }
  let q = 6 + 66 * Math.pow(pron, 1.15);
  if (len > 10) q -= (len - 10) * 2.5;
  if (len <= 3) q -= 6;
  return Math.max(0, Math.min(74, q));
}

/** Sound-symbolism features used to give invented names a personality. */
export interface SoundProfile {
  harsh: number;   // k g z x r d t
  soft: number;    // l m n vowels
  sibilant: number; // s sh z
  bright: number;  // i e
  dark: number;    // o u
}

export function soundProfile(word: string): SoundProfile {
  const n = Math.max(1, word.length);
  const count = (re: RegExp): number => (word.match(re) ?? []).length / n;
  return {
    harsh: count(/[kgzxrdtq]/g),
    soft: count(/[lmnwy]/g) + count(/[ae]/g) * 0.4,
    sibilant: count(/s|z|sh|c/g),
    bright: count(/[ie]/g),
    dark: count(/[ou]/g),
  };
}
