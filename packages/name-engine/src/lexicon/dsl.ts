// ============================================================================
// Compact lexicon DSL.
//
// Every curated list in this folder is a template string with one entry per
// line, parsed once at module load. Grammar of a line:
//
//   word  [numbers]  [@el1,el2]  [!archetype]  [#tag,tag]  [~concept_text]
//         [=tier]  [%tongue]  [{key=val;key=val}]
//
//   numbers   all <= 9  -> "fame" digit and optional "aura" digit, mapped into
//                          the group's C / A ranges (P follows fame inside the tier)
//             otherwise -> explicit C [A [P]]
//   =tier     override the concept tier (P range follows the tier table)
//   {look}    appearance / palette hints:  b hs es o hw ac w au  and colours
//             hair pri sec acc skin glow (hex without '#')
//             hs takes an index or a HAIR_STYLES id (hs=flare)
//             design-v2 style keys (Appearance.style):
//               hv headVariant   br brows      ey eyeColor (hex)  mk mark
//               fh facialHair    sl sleeves    co collar          tr trim (hex)
//               em emblem        wr wrists     ft feet            st stance
//               ht hairTint (hex) hf hairFx    bt bodyTint (hex)
//
// Blank lines and lines starting with '//' are ignored.
// ============================================================================
import { HAIR_STYLES, type Appearance, type AppearanceStyle, type Archetype, type ConceptEntry, type ConceptTier, type Element, type Palette } from '@fate/shared';

export type EntryKind = 'concept' | 'icon' | 'compound' | 'common' | 'name' | 'connector' | 'blocked';
export type Pos = 'noun' | 'adj' | 'verb' | 'other';

export interface LookHint {
  appearance: Partial<Appearance>;
  colors: Partial<Palette>;
  style: Partial<AppearanceStyle>;
}

export interface LexEntry extends ConceptEntry {
  kind: EntryKind;
  pos?: Pos;
  look?: LookHint;
  tongue?: string;
  /** words this entry stands for when the AI judged a whole fused name (default 1) */
  words?: number;
  /** false when the AI says the word is invented or misspelled */
  real?: boolean;
  /** familiarity band for common words (1 = most common) */
  band?: number;
}

export interface GroupSpec {
  tier: ConceptTier;
  /** C range mapped from fame 1..9 */
  c: [number, number];
  /** A range mapped from aura 1..9 */
  a: [number, number];
  el?: Element[];
  arch?: Archetype;
  tags?: string[];
  /** concept template, `{w}` = the word */
  concept?: string;
  kind?: EntryKind;
  pos?: Pos;
  tongue?: string;
  look?: string;
}

/** Concept tier -> semantic power range (spec table). */
export const TIER_P: Record<ConceptTier, [number, number]> = {
  1: [95, 100], 2: [85, 94], 3: [76, 88], 4: [66, 78], 5: [55, 70],
  6: [40, 58], 7: [28, 45], 8: [15, 35], 9: [10, 20], 10: [5, 15],
};

/** Inverse of TIER_P: the tier a given semantic power belongs to. */
export function tierForP(P: number): ConceptTier {
  if (P >= 95) return 1;
  if (P >= 85) return 2;
  if (P >= 76) return 3;
  if (P >= 66) return 4;
  if (P >= 55) return 5;
  if (P >= 40) return 6;
  if (P >= 28) return 7;
  if (P >= 15) return 8;
  if (P >= 10) return 9;
  return 10;
}

const LOOK_KEYS: Record<string, keyof Appearance> = {
  b: 'bodyType', hs: 'hairStyle', es: 'eyeStyle', o: 'outfit', hw: 'headwear', ac: 'accessory', w: 'weapon', au: 'auraStyle',
};
const COLOR_KEYS: Record<string, keyof Palette> = {
  hair: 'hair', pri: 'primary', sec: 'secondary', acc: 'accent', skin: 'skin', glow: 'glow',
};

const STYLE_KEYS: Record<string, keyof AppearanceStyle> = {
  hv: 'headVariant', br: 'brows', ey: 'eyeColor', mk: 'mark', fh: 'facialHair', sl: 'sleeves', co: 'collar', tr: 'trim',
  em: 'emblem', wr: 'wrists', ft: 'feet', st: 'stance', ht: 'hairTint', hf: 'hairFx', bt: 'bodyTint',
};
const STYLE_HEX = new Set<keyof AppearanceStyle>(['eyeColor', 'trim', 'hairTint', 'bodyTint']);

/** Hair style id or index -> index into HAIR_STYLES. */
export function hairIndex(v: string): number {
  const i = (HAIR_STYLES as readonly string[]).indexOf(v);
  if (i >= 0) return i;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(HAIR_STYLES.length - 1, Math.round(n))) : 0;
}

const lerp = (lo: number, hi: number, t: number): number => Math.round(lo + (hi - lo) * t);

export function parseLook(src: string): LookHint {
  const look: LookHint = { appearance: {}, colors: {}, style: {} };
  const app = look.appearance as Record<string, string | number>;
  const sty = look.style as Record<string, string>;
  for (const pair of src.split(';')) {
    const [k, v] = pair.split('=');
    if (!k || v === undefined) continue;
    if (LOOK_KEYS[k]) {
      const key = LOOK_KEYS[k];
      app[key] = key === 'hairStyle' ? hairIndex(v) : key === 'eyeStyle' ? Number(v) : v;
    } else if (COLOR_KEYS[k]) {
      look.colors[COLOR_KEYS[k]] = '#' + v.toLowerCase();
    } else if (STYLE_KEYS[k]) {
      const key = STYLE_KEYS[k];
      sty[key] = STYLE_HEX.has(key) ? '#' + v.toLowerCase() : v;
    }
  }
  return look;
}

function mergeLook(a: LookHint | undefined, b: LookHint | undefined): LookHint | undefined {
  if (!a) return b;
  if (!b) return a;
  return { appearance: { ...a.appearance, ...b.appearance }, colors: { ...a.colors, ...b.colors }, style: { ...a.style, ...b.style } };
}

export function parseLine(line: string, spec: GroupSpec): LexEntry | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('//')) return null;
  const tokens = trimmed.split(/\s+/);
  const word = tokens[0].toLowerCase();
  if (!/^[a-z]+$/.test(word)) return null;

  const nums: number[] = [];
  let elements: Element[] | undefined;
  let archetype: Archetype | undefined;
  const extraTags: string[] = [];
  let concept: string | undefined;
  let tier = spec.tier;
  let explicitTier = false;
  let tongue = spec.tongue;
  let look = spec.look ? parseLook(spec.look) : undefined;

  for (const tok of tokens.slice(1)) {
    const head = tok[0];
    const body = tok.slice(1);
    if (/^\d+$/.test(tok)) nums.push(Number(tok));
    else if (head === '@') elements = body.split(',') as Element[];
    else if (head === '!') archetype = body as Archetype;
    else if (head === '#') extraTags.push(...body.split(',').filter(Boolean));
    else if (head === '~') concept = body.replace(/_/g, ' ');
    else if (head === '=') { tier = Number(body) as ConceptTier; explicitTier = true; }
    else if (head === '%') tongue = body;
    else if (head === '{') look = mergeLook(look, parseLook(tok.slice(1, -1)));
  }

  const [pLo, pHi] = TIER_P[tier];
  let C: number, A: number, P: number;
  if (nums.length && nums.every((n) => n <= 9)) {
    const fame = (Math.max(1, nums[0]) - 1) / 8;
    const aura = ((nums[1] ?? nums[0]) - 1) / 8;
    C = lerp(spec.c[0], spec.c[1], fame);
    A = lerp(spec.a[0], spec.a[1], Math.max(0, aura));
    P = lerp(pLo, pHi, fame);
  } else if (nums.length) {
    C = nums[0];
    A = nums[1] ?? Math.round(C * 0.9);
    P = nums[2] ?? lerp(pLo, pHi, Math.max(0, Math.min(1, (C - 50) / 45)));
    if (nums[2] !== undefined && !explicitTier) tier = tierForP(P);
  } else {
    C = lerp(spec.c[0], spec.c[1], 0.5);
    A = lerp(spec.a[0], spec.a[1], 0.5);
    P = lerp(pLo, pHi, 0.5);
  }

  const tags = [...(spec.tags ?? []), ...extraTags];
  const entry: LexEntry = {
    word,
    C, A, P,
    tier,
    elements: elements ?? spec.el ?? ['none'],
    archetype: archetype ?? spec.arch ?? 'ordinary',
    tags: [...new Set(tags)],
    concept: concept ?? (spec.concept ?? '{w}').replace(/\{w\}/g, word),
    kind: spec.kind ?? 'concept',
  };
  if (spec.kind === 'icon') entry.icon = true;
  if (spec.pos) entry.pos = spec.pos;
  if (tongue) entry.tongue = tongue;
  if (look) entry.look = look;
  return entry;
}

/** Parse a block of DSL lines sharing one group spec. */
export function group(spec: GroupSpec, body: string): LexEntry[] {
  const out: LexEntry[] = [];
  for (const line of body.split('\n')) {
    const e = parseLine(line, spec);
    if (e) out.push(e);
  }
  return out;
}

/** Split a whitespace separated word list. */
export function words(src: string): string[] {
  return src.split(/\s+/).map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z]+$/.test(w));
}
