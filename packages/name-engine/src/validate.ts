// Name rules: letters A–Z only, 3–16 characters, nothing blocked except pornography.
import { GAME_NAME, type NameValidation } from '@fate/shared';
import { EXPLICIT_SUBSTRINGS, EXPLICIT_WORDS } from './lexicon/index';
import { segmentName } from './segment';

export const NAME_MIN = 3;
export const NAME_MAX = 16;

/** Collapse runs of the same letter: "pooorn" → "porn". */
const collapse = (s: string): string => s.replace(/(.)\1+/g, '$1');

/** Patterns with no doubled letters can be matched against a collapsed skeleton. */
const SINGLE_PATTERNS = EXPLICIT_SUBSTRINGS.filter((p) => collapse(p) === p);

/**
 * Skeletons of a display name used for matching: plain lowercase, letter runs collapsed,
 * and ASCII confusables resolved (capital I posing as l, "vv" posing as w).
 */
function skeletons(display: string): { text: string; patterns: readonly string[] }[] {
  const lower = display.toLowerCase();
  return [
    { text: lower, patterns: EXPLICIT_SUBSTRINGS },
    { text: collapse(lower), patterns: SINGLE_PATTERNS },
    { text: display.replace(/I/g, 'l').toLowerCase().replace(/vv/g, 'w'), patterns: EXPLICIT_SUBSTRINGS },
  ];
}

/** True if the name contains an unambiguous explicit term. */
export function hasExplicitSubstring(display: string): boolean {
  return skeletons(display).some(({ text, patterns }) => patterns.some((p) => text.includes(p)));
}

/** True if a clean segmentation of the name contains an explicit word as a whole segment. */
export function hasExplicitWord(display: string): boolean {
  const variants = new Set([display]);
  if (/.I/.test(display)) variants.add(display[0] + display.slice(1).replace(/I/g, 'l'));
  for (const v of variants) {
    const canonical = v.toLowerCase();
    if (EXPLICIT_WORDS.has(canonical) || EXPLICIT_WORDS.has(collapse(canonical))) return true;
    const segs = segmentName(v);
    const clean = segs.every((s) => s.role === 'word' || s.role === 'connector');
    if (clean && segs.some((s) => EXPLICIT_WORDS.has(s.text) || EXPLICIT_WORDS.has(collapse(s.text)))) return true;
  }
  return false;
}

export function validateName(raw: string): NameValidation {
  const display = (raw ?? '').normalize('NFKC').trim();
  const canonical = display.toLowerCase();
  if (!display) return { ok: false, canonical, display, error: 'empty', message: 'Every legend needs a name.' };
  if (!/^[A-Za-z]+$/.test(display)) {
    return { ok: false, canonical, display, error: 'chars', message: 'Names use the letters A–Z only — no spaces, digits or symbols.' };
  }
  if (display.length < NAME_MIN || display.length > NAME_MAX) {
    return { ok: false, canonical, display, error: 'length', message: `Names are ${NAME_MIN} to ${NAME_MAX} letters long.` };
  }
  if (hasExplicitSubstring(display) || hasExplicitWord(display)) {
    return { ok: false, canonical, display, error: 'porn', message: `That name is not allowed in ${GAME_NAME}.` };
  }
  return { ok: true, canonical, display };
}
