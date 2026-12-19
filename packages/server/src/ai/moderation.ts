// ============================================================================
// Moderation policy (ARCHITECTURE override #3): NOTHING is blocked except
// pornographic / sexual content. Celebrities, religion, profanity, violence,
// copyrighted characters are all fine. This filter is applied to every string
// the AI produces before it can reach players.
// ============================================================================

const PORN_STEMS = [
  'porn', 'hentai', 'xxx', 'nsfw', 'nude', 'nudes', 'naked', 'orgasm', 'orgy', 'blowjob', 'handjob', 'cumshot',
  'masturbat', 'erotic', 'fetish', 'dildo', 'genital', 'penis', 'vagina', 'clitor', 'intercourse', 'sexual',
  'sex', 'sexy', 'stripper', 'striptease', 'onlyfans', 'milf', 'boobs', 'tits', 'horny', 'rape', 'incest', 'bdsm',
  'lewd', 'aroused', 'foreplay', 'threesome', 'camgirl', 'escort service', 'brothel',
];

// stems that may continue (masturbat-ion, genital-s, clitor-is, erotic-a); the rest must be whole words
const OPEN_STEMS = new Set(['porn', 'masturbat', 'genital', 'clitor', 'erotic', 'fetish', 'orgasm']);

const PATTERN = new RegExp(
  '\\b(?:' + PORN_STEMS.map((w) => w.replace(/ /g, '\\s+') + (OPEN_STEMS.has(w) ? '[a-z]*' : 's?')).join('|') + ')\\b',
  'i',
);

export function isPornographic(text: string): boolean {
  if (!text) return false;
  // also catch spaced / dotted evasions like "p.o.r.n" or "s e x"
  const squashed = text.replace(/(?<=\b\w)[ ._-](?=\w\b)/g, '');
  return PATTERN.test(text) || PATTERN.test(squashed);
}
