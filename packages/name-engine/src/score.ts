// Scoring: Score = (0.40 C + 0.30 A + 0.15 P + 0.15 Q + J) × 0.85^(words − 1)
// (ARCHITECTURE override #2). Classicness & aura dominate; fused names pay.
// Names are unique, so classicness also means "how early would someone claim this name":
// one well-known word or first name beats a cool pair, and a pair beats a pile of words.
import { RANK_INDEX, hash32, type Rank } from '@fate/shared';
import { LEXICON, type LexEntry } from './lexicon/index';
import { nameLikeness, pronounceability, tokenQuality } from './phonetics';
import type { Segment } from './segment';

export const ALGO_VERSION = 'fate-name-3.0.0';
/** Seeds (and so looks) do not reshuffle when only the scoring changes. */
export const SEED_VERSION = 'fate-name-2.0.0';

export const WEIGHTS = { C: 0.4, A: 0.3, P: 0.15, Q: 0.15 } as const;
export const FUSION_BASE = 0.85;

/** Score bands, low inclusive. S additionally needs C ≥ 85; A needs C ≥ 60 or Aura ≥ 75. */
export const BANDS: Record<Rank, [number, number]> = {
  S: [82, 100], A: [70, 82], B: [56, 70], C: [42, 56], D: [28, 42], E: [0, 28],
};
export const S_GATE_C = 85;
export const A_GATE_C = 60;
export const A_GATE_AURA = 75;
/** Highest rank by number of content words: two words can be great, but the summit belongs to single names. */
export const WORD_CAP: readonly Rank[] = ['S', 'S', 'B', 'C'];
/** A listed pair this unclassic ("Dragonslayer") is still two words, unlike "Moonlight". */
export const OPEN_PAIR_C = 70;

/** Modifiers applied to a segment's entry by how it was matched. */
const VIA_MOD: Record<Segment['via'], { C: number; A: number; P: number; Q: number }> = {
  exact: { C: 1, A: 1, P: 1, Q: 1 },
  ai: { C: 1, A: 1, P: 1, Q: 1 },
  none: { C: 1, A: 1, P: 1, Q: 1 },
  echo: { C: 0.45, A: 0.6, P: 0.6, Q: 0.72 },
  stutter: { C: 0.7 * 0.6, A: 0.7, P: 0.7, Q: 0.6 },
  mirror: { C: 0.5, A: 0.8, P: 0.8, Q: 0.6 },
  plural: { C: 0.9, A: 0.95, P: 1, Q: 1 },
  derived: { C: 0.78, A: 0.9, P: 0.9, Q: 1 },
};

export type Coherence = 'single' | 'idiom' | 'phrase' | 'title' | 'person' | 'coherent' | 'duality' | 'random' | 'unknown';

export const COHERENCE_K: Record<Coherence, number> = {
  single: 1, idiom: 0.9, phrase: 0.78, title: 0.82, person: 0.86, coherent: 0.72, duality: 0.74, random: 0.63, unknown: 0.62,
};

/** Additional coherence decay for piling words on: 3 words ×0.82, 4 ×0.72, 5+ ×0.64. */
export const PILE_K = [1, 1, 1, 0.82, 0.72, 0.64];

export interface ScoredSegment {
  seg: Segment;
  entry?: LexEntry;
  C: number; A: number; P: number; Q: number;
}

export interface ScoreResult {
  C: number; A: number; P: number; Q: number; J: number;
  words: number; fusion: number; score: number;
  coherence: Coherence;
  k: number;
  rank: Rank;
  rankPower: number;
  gated: boolean;
  content: ScoredSegment[];
  main?: ScoredSegment;
  noise: number;
  connectors: number;
  /** the name is an invented (non-dictionary) word */
  invented: boolean;
  /** pronounceability of the invented material (0..1) */
  pron: number;
}

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
const round1 = (x: number): number => Math.round(x * 10) / 10;

/** Deterministic jitter −4..+4, fixed per canonical name: it looks like "fate". */
export function jitterFor(canonical: string): number {
  return (hash32(`fate-j|${canonical}`) % 9) - 4;
}

/** A lone dictionary word is one of a kind: plain words ("Table") gain classicness, classics already have it. */
function claimLift(C: number): number {
  return 22 * clamp((78 - C) / 45, 0, 1);
}

/** Short handles go first: 3-4 letters are the most wanted, from 9 letters on there is no rush. */
function shortness(len: number): number {
  return len < 3 ? 0 : clamp((9 - len) / 5, 0, 1);
}

/** Two dictionary words written as one listed entry, without the fame of a real compound. */
function isOpenPair(e: LexEntry | undefined): boolean {
  if (!e || e.icon || e.C >= OPEN_PAIR_C) return false;
  for (let i = 3; i <= e.word.length - 3; i++) {
    const a = LEXICON.get(e.word.slice(0, i)), b = LEXICON.get(e.word.slice(i));
    if (a && b && a.kind !== 'connector' && b.kind !== 'connector') return true;
  }
  return false;
}

/** Values for an unknown (invented) token from its phonetics. */
function inventedValues(text: string): { C: number; A: number; P: number; Q: number; pron: number } {
  const pron = pronounceability(text);
  const Q = tokenQuality(text, false);
  const like = nameLikeness(text);
  const wanted = shortness(text.length) * pron;
  const C = 4 + 26 * Math.pow(pron, 1.3) + 24 * wanted + 20 * like;
  const A = 8 + 26 * pron + 14 * wanted + 12 * like;
  const P = 4 + 8 * pron;
  return { C, A, P, Q, pron };
}

function scoreSegment(seg: Segment): ScoredSegment & { pron?: number } {
  if (seg.entry) {
    const m = VIA_MOD[seg.via];
    const q = tokenQuality(seg.text, seg.via === 'exact' || (seg.via === 'ai' && seg.entry.real !== false) || seg.via === 'plural' || seg.via === 'derived');
    return { seg, entry: seg.entry, C: seg.entry.C * m.C, A: seg.entry.A * m.A, P: seg.entry.P * m.P, Q: q * m.Q };
  }
  const v = inventedValues(seg.text);
  return { seg, C: v.C, A: v.A, P: v.P, Q: v.Q, pron: v.pron };
}

const GENERIC_TAGS = new Set(['icon', 'anime', 'game', 'screen', 'history', 'celebrity', 'compound', 'mundane', 'noun', 'adj', 'verb', 'other', 'person', 'given_name', 'surname', 'foreign', 'hero', 'legendary', 'creature', 'animal', 'element', 'object', 'profession', 'place', 'myth', 'primal', 'emotion', 'sport', 'art', 'food', 'plant', 'nature', 'celestial', 'sky', 'divine', 'royal', 'title', 'cosmic', 'predator']);

const OPPOSED: [string, string][] = [['fire', 'ice'], ['fire', 'water'], ['light', 'dark'], ['light', 'void'], ['earth', 'wind'], ['nature', 'void'], ['spirit', 'metal']];

function classify(content: ScoredSegment[], connectors: number): Coherence {
  if (content.length <= 1) return 'single';
  if (content.some((s) => !s.entry)) return 'unknown';
  const es = content.map((s) => s.entry!);
  const isGiven = (e: LexEntry): boolean => e.kind === 'name' || (e.tags.includes('given_name') && !e.tags.includes('title'));
  if (es.every((e) => e.kind === 'name')) return 'person';
  if (isGiven(es[0]) && es.slice(1).every((e) => e.tags.includes('surname'))) return 'person';
  if (es.some((e) => e.tags.includes('title')) && content.length <= 3) return 'title';
  if (content.length === 2 && es[0].pos === 'adj' && es[1].pos !== 'adj') return 'phrase';
  const elSets = es.map((e) => new Set(e.elements.filter((x) => x !== 'none')));
  for (const [a, b] of OPPOSED) {
    if (elSets.some((s) => s.has(a)) && elSets.some((s) => s.has(b)) && !elSets.some((s) => s.has(a) && s.has(b))) return 'duality';
  }
  const sharesEl = [...elSets[0]].some((x) => elSets.slice(1).every((s) => s.has(x)));
  const tagSets = es.map((e) => new Set(e.tags.filter((t) => !GENERIC_TAGS.has(t))));
  const sharesTag = [...tagSets[0]].some((t) => tagSets.slice(1).some((s) => s.has(t)));
  if (sharesEl || sharesTag) return 'coherent';
  return connectors > 0 ? 'title' : 'random';
}

export function rankFor(score: number, C: number, A: number): { rank: Rank; gated: boolean } {
  if (score >= BANDS.S[0]) {
    if (C >= S_GATE_C) return { rank: 'S', gated: false };
    return { rank: 'A', gated: true };
  }
  if (score >= BANDS.A[0]) {
    if (C >= A_GATE_C || A >= A_GATE_AURA) return { rank: 'A', gated: false };
    return { rank: 'B', gated: true };
  }
  if (score >= BANDS.B[0]) return { rank: 'B', gated: false };
  if (score >= BANDS.C[0]) return { rank: 'C', gated: false };
  if (score >= BANDS.D[0]) return { rank: 'D', gated: false };
  return { rank: 'E', gated: false };
}

/** RP = 0.45 P + 0.30 A + 0.25 · 100 · positionInBand, clamped 0..100. */
export function rankPowerFor(rank: Rank, score: number, P: number, A: number, gated: boolean): number {
  const [lo, hi] = BANDS[rank];
  const pos = gated ? 1 : clamp((score - lo) / (hi - lo), 0, 1);
  return Math.round(clamp(0.45 * P + 0.3 * A + 25 * pos, 0, 100));
}

export function scoreSegments(segs: Segment[], canonical: string, displayCase: string): ScoreResult {
  const scored = segs.map(scoreSegment);
  const content = scored.filter((s) => s.seg.role === 'word' || s.seg.role === 'unknown');
  const noise = segs.filter((s) => s.role === 'noise').length;
  const connectors = segs.filter((s) => s.role === 'connector').length;

  // Degenerate: only connectors / noise ("Thex") — treat the whole as invented.
  if (!content.length) {
    const inv = scoreSegment({ text: canonical, role: 'unknown', via: 'none' });
    content.push(inv);
  }

  // a whole name judged by the AI is one segment that may stand for several words
  const words = content.length === 1 ? content[0].entry?.words ?? 1 : content.length;
  const coherence = classify(content, connectors);
  let k = COHERENCE_K[coherence] * PILE_K[Math.min(content.length, PILE_K.length - 1)];
  // A leading article on a single word ("TheKing") reads as a borrowed title.
  if (words === 1 && connectors > 0) k *= 0.84;
  if (noise > 0) k *= Math.pow(0.86, noise);

  const byC = [...content].sort((a, b) => b.C - a.C);
  const byA = [...content].sort((a, b) => b.A - a.A);
  const byP = [...content].sort((a, b) => b.P - a.P);
  const second = <T extends ScoredSegment>(arr: T[], key: 'C' | 'A' | 'P'): number => (arr[1] ? arr[1][key] : 0);

  const lone = words === 1 && connectors === 0 && noise === 0 ? content[0] : undefined;
  if (lone?.entry && lone.seg.via === 'exact' && lone.entry.pos !== 'other' && lone.entry.kind !== 'blocked') {
    lone.C += claimLift(lone.C);
  }

  let C = (byC[0].C + 0.05 * second(byC, 'C')) * k;
  let A = (byA[0].A + 0.04 * second(byA, 'A')) * k;
  let P = (byP[0].P + 0.08 * second(byP, 'P')) * Math.sqrt(k);

  // Q: length-weighted mean of token qualities, minus structure penalties.
  const totalLen = content.reduce((a, s) => a + s.seg.text.length, 0) || 1;
  let Q = content.reduce((a, s) => a + s.Q * s.seg.text.length, 0) / totalLen;
  Q -= 3 * (words - 1) + 9 * noise;
  if (canonical.length > 12) Q -= (canonical.length - 12) * 2;
  if (/(.)\1\1/.test(canonical)) Q *= 0.8;
  // wild alternating case ("lIgHt") reads as noise
  const caseFlips = (displayCase.match(/[a-z][A-Z]/g) ?? []).length;
  if (caseFlips >= 3 && caseFlips > words) Q -= 6 * (caseFlips - words);

  C = clamp(C, 0, 100); A = clamp(A, 0, 100); P = clamp(P, 0, 100); Q = clamp(Q, 0, 100);
  const J = jitterFor(canonical);
  const fusion = Math.pow(FUSION_BASE, words - 1);
  const raw = WEIGHTS.C * C + WEIGHTS.A * A + WEIGHTS.P * P + WEIGHTS.Q * Q + J;
  const score = round1(clamp(raw * fusion, 0, 100));
  let { rank, gated } = rankFor(score, C, A);
  const pair = words === 1 && RANK_INDEX[rank] > RANK_INDEX.B && isOpenPair(content[0].entry);
  const cap = WORD_CAP[Math.min(pair ? 2 : words, WORD_CAP.length - 1)];
  if (RANK_INDEX[rank] > RANK_INDEX[cap]) { rank = cap; gated = true; }
  const rankPower = rankPowerFor(rank, score, P, A, gated);

  const main = [...content].sort((a, b) => (b.C + b.P + b.A) - (a.C + a.P + a.A))[0];
  const inventedSegs = content.filter((s) => !s.entry);
  const invented = inventedSegs.length === content.length;
  const pron = inventedSegs.length
    ? inventedSegs.reduce((a, s) => a + pronounceability(s.seg.text), 0) / inventedSegs.length
    : 1;

  return {
    C: round1(C), A: round1(A), P: round1(P), Q: round1(Q), J, words, fusion: Math.round(fusion * 10000) / 10000,
    score, coherence, k, rank, rankPower, gated, content, main, noise, connectors, invented, pron,
  };
}
