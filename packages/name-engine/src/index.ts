// ============================================================================
// @fate/name-engine — a name becomes a destiny.
//
//   validateName(raw)                → NameValidation   (letters only, 3–16, porn-only block)
//   analyzeName(display)             → NameGenome       (pure, deterministic, browser-safe)
//   analyzeNameWithAi(display, judge)→ Promise<NameGenome> (AI judges the whole name when the lexicon cannot settle it)
//   omenFor(genome)                  → one evocative line, never leaks rank
//   explainScores(genome)            → human readable breakdown
//   lookupConcept(word)              → ConceptEntry | undefined
// ============================================================================
import { hash64, type ConceptEntry, type ConceptTier, type Element, type Archetype, type LookDesign, type NameGenome } from '@fate/shared';
import { lookupEntry, type LexEntry } from './lexicon/index';
import { camelChunks, segmentName, type Overrides, type Segment } from './segment';
import { ALGO_VERSION, BANDS, SEED_VERSION, COHERENCE_K, scoreSegments, type ScoreResult } from './score';
import { ARCHETYPES_ALL, ELEMENTS_ALL, buildGenomeParts, dressName } from './genome';
import { sanitizeDesign } from './dress';
import { LOOK_VERSION } from './look';
import { validateName } from './validate';
import { omenFor } from './omen';
import { tierForP } from './lexicon/dsl';

export { ALGO_VERSION, BANDS } from './score';
export { validateName } from './validate';
export { omenFor } from './omen';
export { segmentName } from './segment';
export { LOOK_VERSION } from './look';
export { DESIGN_COLORS, DESIGN_VOCAB, sanitizeDesign } from './dress';
export type { Segment } from './segment';

/** Internal analysis (exposed for tests and the server's naming-rite logs). */
export interface NameAnalysis {
  genome: NameGenome;
  segments: Segment[];
  result: ScoreResult;
}

function flagsFor(segs: Segment[], r: ScoreResult, canonical: string): Set<string> {
  const flags = new Set<string>();
  for (const s of segs) {
    if (s.via === 'echo') flags.add('echo');
    if (s.via === 'stutter') { flags.add('echo'); flags.add('stutter'); }
    if (s.via === 'mirror') flags.add('mirror');
    if (s.via === 'plural') flags.add('swarm');
    if (s.via === 'derived') flags.add('derived');
    if (s.via === 'ai') flags.add('ai');
    if (s.role === 'connector') flags.add('connector');
    if (s.role === 'noise') flags.add('noise');
  }
  const main = r.main?.entry;
  if (main?.icon && r.main?.seg.via === 'exact') flags.add('icon');
  if (main?.kind === 'compound') flags.add('compound');
  if (main?.tongue) flags.add('foreign');
  if (main && (main.kind === 'common' || main.kind === 'name')) flags.add('mundane');
  if (main?.kind === 'name') flags.add('person');
  if (r.content.some((s) => s.seg.via !== 'mirror' && s.entry?.tags.some((t) => t === 'divine' || t === 'celestial' || t === 'holy' || t === 'angel'))) flags.add('celestial');
  if (r.coherence === 'duality') flags.add('duality');
  if (r.words >= 3) flags.add('fused');
  if (r.content.some((s) => !s.entry)) flags.add('unwritten');
  if (r.invented && r.pron < 0.36) flags.add('glitch');
  if (canonical.length >= 3 && canonical === [...canonical].reverse().join('')) flags.add('palindrome');
  return flags;
}

function analyzeInternal(display: string, overrides?: Overrides, design?: LookDesign): NameAnalysis {
  const clean = (display ?? '').normalize('NFKC').trim().replace(/[^A-Za-z]/g, '');
  const canonical = clean.toLowerCase();
  const segments = segmentName(clean || 'x', overrides);
  const result = scoreSegments(segments, canonical, clean);
  const seed = hash64(`fate-seed|${canonical}|${SEED_VERSION}`);
  const flags = flagsFor(segments, result, canonical);
  const parts = buildGenomeParts(result, flags, canonical, seed, design);
  const genome: NameGenome = {
    canonical,
    display: clean,
    algoVersion: ALGO_VERSION,
    birthRank: result.rank,
    rankPower: result.rankPower,
    scores: {
      C: result.C, A: result.A, P: result.P, Q: result.Q, J: result.J,
      words: result.words, fusion: result.fusion, score: result.score,
    },
    conceptTier: result.main?.entry ? tierForP(result.P) : 10,
    elements: parts.elements,
    archetype: parts.archetype,
    tags: parts.tags,
    concept: parts.concept,
    temperament: parts.temperament,
    palette: parts.palette,
    appearance: parts.appearance,
    flags: [...flags].sort(),
    seed,
    lookVersion: LOOK_VERSION,
  };
  if (design) genome.design = design;
  return { genome, segments, result };
}

/** Pure, deterministic analysis. Call validateName first; invalid characters are stripped. */
export function analyzeName(display: string): NameGenome {
  return analyzeInternal(display).genome;
}

/** Full analysis including segmentation and scoring internals. */
export function analyzeNameDetailed(display: string): NameAnalysis {
  return analyzeInternal(display);
}

// ---------------------------------------------------------------------------
// Restyle: re-dress a stored genome with the current look designer
// ---------------------------------------------------------------------------

/**
 * Recompute only the visual layer (colours, appearance, style) of a stored genome with the
 * current look designer. Rank, scores, elements, archetype, tags, temperament, concept,
 * flags, seed and the AI's own design are kept exactly.
 * Deterministic; returns the same object when it is already current (unless `force`).
 */
export function restyleGenome(g: NameGenome, opts: { force?: boolean } = {}): NameGenome {
  if (!opts.force && (g.lookVersion ?? 0) >= LOOK_VERSION && g.appearance?.style) return g;
  // a name the AI judged is one word with the stored meaning, not the pieces the dictionary finds in it
  const judged = Array.isArray(g.flags) && g.flags.includes('ai') && Array.isArray(g.tags) && !!g.canonical;
  const entry = judged ? sanitizeJudgement(g.canonical, { ...g.scores, tags: g.tags, concept: g.concept, elements: g.elements, archetype: g.archetype }) : undefined;
  const fresh = analyzeInternal(g.display || g.canonical, entry && new Map([[entry.word, entry]]));
  const f = fresh.genome;
  const { palette, appearance } = dressName({
    result: fresh.result,
    canonical: f.canonical,
    seed: g.seed ?? f.seed,
    elements: g.elements?.length ? g.elements : f.elements,
    archetype: g.archetype ?? f.archetype,
    tags: Array.isArray(g.tags) ? g.tags : f.tags,
    flags: Array.isArray(g.flags) ? [...g.flags].sort() : [],
    rank: g.birthRank,
    temperament: g.temperament ?? f.temperament,
    design: sanitizeDesign(g.design),
  });
  return { ...g, palette, appearance, lookVersion: LOOK_VERSION };
}

/** The same character, dressed the way the AI sees the name. */
export function applyDesign(g: NameGenome, raw: unknown): NameGenome {
  const design = sanitizeDesign(raw);
  return design ? restyleGenome({ ...g, design }, { force: true }) : g;
}

// ---------------------------------------------------------------------------
// AI-assisted analysis (Fate Director): names the lexicon cannot settle
// ---------------------------------------------------------------------------

export type NameJudge = (word: string) => Promise<Partial<ConceptEntry> | null>;

const clampN = (x: unknown, lo: number, hi: number, dflt: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : dflt;

/** AI ceilings: the AI may recognise fame, but cannot mint the very top of the S pool. */
export const AI_LIMITS = { C: 94, A: 94, P: 98 } as const;

/** Sanitise an AI judgement into a lexicon entry (clamped, validated, tagged 'ai'). */
export function sanitizeJudgement(word: string, j: Partial<ConceptEntry>): LexEntry {
  const elements = (Array.isArray(j.elements) ? j.elements : [])
    .map((e) => String(e).toLowerCase())
    .filter((e): e is Element => (ELEMENTS_ALL as readonly string[]).includes(e))
    .slice(0, 2);
  const archetype = (ARCHETYPES_ALL as readonly string[]).includes(String(j.archetype)) ? (j.archetype as Archetype) : 'ordinary';
  const P = clampN(j.P, 0, AI_LIMITS.P, 20);
  const tags = (Array.isArray(j.tags) ? j.tags : [])
    .map((t) => String(t).toLowerCase().replace(/[^a-z_]/g, '').slice(0, 24))
    .filter(Boolean)
    .slice(0, 8);
  const concept = typeof j.concept === 'string' ? j.concept.replace(/[\r\n\t]/g, ' ').trim().slice(0, 80) : '';
  const tier = clampN(j.tier, 1, 10, tierForP(P)) as ConceptTier;
  return {
    word,
    C: clampN(j.C, 0, AI_LIMITS.C, 20),
    A: clampN(j.A, 0, AI_LIMITS.A, 20),
    P,
    tier: Math.round(tier) as ConceptTier,
    elements: elements.length ? elements : ['none'],
    archetype,
    tags: [...new Set([...tags, 'ai'])],
    concept: concept || `the one called ${word}`,
    icon: !!j.icon,
    ...(j.real === false ? { real: false } : {}),
    // a legend's full name is one name, like the listed Michaeljackson
    words: j.icon && j.real ? 1 : Math.round(clampN(j.words, 1, 6, 1)),
    kind: j.icon ? 'icon' : 'concept',
  };
}

/** Why a name is worth asking about, or null when the dictionary already settles it. */
function doubtAbout(clean: string, segs: Segment[]): 'unknown' | 'respelled' | 'split' | null {
  if (segs.some((s) => s.role === 'unknown' || s.role === 'noise')) return 'unknown';
  if (segs.some((s) => s.role === 'word' && s.via !== 'exact')) return 'respelled';
  // typed as one word but read as several: "churchill" may be church + hill, or the man
  if (segs.length > 1 && camelChunks(clean).length === 1) return 'split';
  return null;
}

/**
 * Like analyzeName, but a name the lexicon cannot settle is judged by `judge` (the AI
 * Director), which always receives the WHOLE name as typed, never a piece of it. The
 * result is still deterministic given the judgement, so callers should cache judgements
 * by name. A failing or null judge leaves the offline analysis.
 */
export async function analyzeNameWithAi(display: string, judge?: NameJudge): Promise<NameGenome> {
  const first = analyzeInternal(display);
  if (!judge) return first.genome;
  const clean = first.genome.display;
  const doubt = clean.length >= 3 ? doubtAbout(clean, first.segments) : null;
  if (!doubt) return first.genome;
  let j: Partial<ConceptEntry> | null;
  try { j = await judge(clean); } catch { j = null; }
  if (!j) return first.genome;
  const entry = sanitizeJudgement(first.genome.canonical, j);
  // The dictionary's own reading stands unless the AI knows the name for real.
  if (doubt === 'respelled' && !j.real) return first.genome;
  if (doubt === 'split' && !(j.real && entry.words === 1)) return first.genome;
  return analyzeInternal(display, new Map([[entry.word, entry]])).genome;
}

// ---------------------------------------------------------------------------
// Explanations & lookup
// ---------------------------------------------------------------------------

export function explainScores(genome: NameGenome): string[] {
  const { segments, result: r } = analyzeInternal(genome.display);
  const s = genome.scores;
  const segText = segments.map((g) => {
    const tag = g.role === 'word'
      ? g.via === 'exact' ? '' : ` (${g.via}${g.entry ? ` of ${g.entry.word}` : ''})`
      : ` (${g.role})`;
    return `${g.text}${tag}`;
  }).join(' + ');
  const lines = [
    `Name: ${genome.display} — segments: ${segText}`,
    `Content words: ${s.words}, coherence: ${r.coherence} (k=${r.k.toFixed(3)}, base ${COHERENCE_K[r.coherence]}), fusion ×${s.fusion}`,
    `C classicness ${s.C} · A aura ${s.A} · P power ${s.P} · Q quality ${s.Q} · J fate ${s.J >= 0 ? '+' : ''}${s.J}`,
    `Score = (0.40·${s.C} + 0.30·${s.A} + 0.15·${s.P} + 0.15·${s.Q} ${s.J >= 0 ? '+' : '−'} ${Math.abs(s.J)}) × ${s.fusion} = ${s.score}`,
    `Rank ${genome.birthRank}${r.gated ? ' (held back by the classicness or word-count gate)' : ''}, band ${BANDS[genome.birthRank].join('–')}, rank power ${genome.rankPower}`,
    `Concept tier T${genome.conceptTier}: ${genome.concept}`,
    `Elements ${genome.elements.join('/')} · archetype ${genome.archetype} · temperament ${genome.temperament}`,
  ];
  if (genome.flags.length) lines.push(`Flags: ${genome.flags.join(', ')}`);
  if (genome.flags.includes('ai')) lines.push('The whole name was judged live by the Fate Director; the segment list above is the offline reading.');
  return lines;
}

/** Public lexicon lookup (curated concepts, icons, compounds, common words, names). */
export function lookupConcept(word: string): ConceptEntry | undefined {
  const e = lookupEntry(word);
  if (!e || e.kind === 'blocked' || e.kind === 'connector') return undefined;
  const out: ConceptEntry = {
    word: e.word, C: e.C, A: e.A, P: e.P, tier: e.tier, elements: [...e.elements], archetype: e.archetype,
    tags: [...e.tags], concept: e.concept,
  };
  if (e.icon) out.icon = true;
  return out;
}

/** Convenience for UIs: validation + analysis + omen in one call. */
export function nameRite(raw: string): { validation: ReturnType<typeof validateName>; genome?: NameGenome; omen?: string } {
  const validation = validateName(raw);
  if (!validation.ok) return { validation };
  const genome = analyzeName(validation.display);
  return { validation, genome, omen: omenFor(genome) };
}
