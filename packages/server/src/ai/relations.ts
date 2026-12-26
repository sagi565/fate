// ============================================================================
// Fate Director: how names relate to each other (bonds and fated rivals).
// Briefs, JSON schemas and validators for relateNames / pickRivals. The model
// judges meaning only; the game decides ranks, ranges, cooldowns and damage.
// ============================================================================
import type { NameHint, NameRelation, RivalPick } from '@fate/shared';
import { SKILL_IDEAS_SCHEMA } from './prompts';
import { anyPorn, clampInt, cleanText, orig, sanitizeSkillIdeas } from './sanitize';

export const RELATE_NAMES_BRIEF = `TASK: judge how two names relate. You get "pairs"; each has an index i and two names a and b with what the game knows about them. Use everything YOU know about both names (myth, history, religion, sport, film, games, nature, language, opposites, famous couples, teams, siblings), not only the given tags.
For every pair return one entry with the same i:
- bond 0-100: do they belong together, would people say the two in one breath? Zeus+Thor 85 (thunder gods), Sun+Moon 95, Romeo+Juliet 98, Batman+Robin 97, Lion+Tiger 75, Salt+Pepper 96, Messi+Ronaldo 78. Two names that only share a broad category (two animals, two first names, two cities) get 20-45. Unrelated names (Banana+Zeus) 0-15.
- rivalry 0-100: are they opposites or famous enemies? Fire+Ice 95, Angel+Demon 96, Cat+Mouse 90, Batman+Joker 98, Messi+Ronaldo 95, Sun+Moon 70. Unrelated 0-15. Bond and rivalry are independent; both may be high.
- Be honest and strict: most random pairs score low on both. Never invent a link just to be nice.
- theme: 1-3 lowercase words for what ties them ("thunder gods").
- bondTitle: 2-4 words, the pair as allies ("The Storm Court"). rivalTitle: 2-4 words, the pair as enemies ("The Long Thaw").
- story: one sentence of at most 140 characters that names both.
- strike: ONE joint attack they make together, kind "ultimate". It must visibly combine BOTH meanings (Sun+Moon: an eclipse beam while silver light rains; Salt+Pepper: a stinging two-coloured storm). Original name of 1-3 words, never a canonical attack. 1-3 mechanics that hurt enemies; use "" for fields you do not need. Never mention numbers.`;

export const PICK_RIVALS_BRIEF = `TASK: choose the fated duel of the week. You get "names" that live in this world, with ranks, and "recentPairs" that already fought.
Find the pairs that are truest opposites or famous rivals (Fire/Ice, Angel/Demon, Cat/Mouse, Batman/Joker, Messi/Ronaldo). Use everything YOU know about the names, not only their tags.
Return up to 5 pairs, best first:
- a and b copied exactly from the list, never the same name twice in a pair.
- Strongly prefer two names of the SAME rank, and higher ranks over lower ones. Skip recentPairs.
- rivalry 0-100, honest: under 50 means they are not really opposed.
- title: 2-4 words like a fight poster ("The Long Thaw"). story: one sentence of at most 140 characters that names both and says why fate set them against each other.
Return an empty list if nothing is truly opposed.`;

const str = { type: 'string' } as const;
const num = { type: 'number' } as const;

export const RELATIONS_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['pairs'],
  properties: {
    pairs: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['i', 'bond', 'rivalry', 'theme', 'bondTitle', 'rivalTitle', 'story', 'strike'],
        properties: { i: num, bond: num, rivalry: num, theme: str, bondTitle: str, rivalTitle: str, story: str, strike: SKILL_IDEAS_SCHEMA.properties.skills.items },
      },
    },
  },
} as const;

export const RIVALS_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['rivals'],
  properties: {
    rivals: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['a', 'b', 'rivalry', 'title', 'story'], properties: { a: str, b: str, rivalry: num, title: str, story: str } },
    },
  },
} as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** One entry per asked pair, in the asked order; null where the answer is missing or unusable. */
export function sanitizeRelations(raw: unknown, pairs: readonly (readonly [NameHint, NameHint])[]): (NameRelation | null)[] | null {
  const list = isObj(raw) && Array.isArray(raw.pairs) ? raw.pairs.filter(isObj) : null;
  if (!list) return null;
  const out = pairs.map(([a, b], i): NameRelation | null => {
    const r = list.find((x) => Number(x.i) === i) ?? (list.length === pairs.length && list.every((x) => x.i === undefined) ? list[i] : undefined);
    if (!r || anyPorn(r)) return null;
    const names = [a.name, b.name];
    const strike = sanitizeSkillIdeas([r.strike], { maxUltimates: 1, min: 1 })?.[0];
    const text = (v: unknown, max: number) => orig(cleanText(v, max), names);
    const theme = text(r.theme, 28), bondTitle = text(r.bondTitle, 32), rivalTitle = text(r.rivalTitle, 32), story = text(r.story, 180);
    if (!strike || !theme || !bondTitle || !rivalTitle || !story) return null;
    return {
      a: a.name, b: b.name, bond: clampInt(r.bond, 0, 100, 0), rivalry: clampInt(r.rivalry, 0, 100, 0),
      theme: theme.toLowerCase(), bondTitle, rivalTitle, story,
      strike: { ...strike, name: orig(strike.name, names) ?? strike.name, kind: 'ultimate' },
    };
  });
  return out.some(Boolean) ? out : null;
}

export function sanitizeRivals(raw: unknown, names: readonly NameHint[]): RivalPick[] | null {
  const list = isObj(raw) && Array.isArray(raw.rivals) ? raw.rivals : null;
  if (!list) return null;
  const known = new Map(names.map((n) => [n.name.toLowerCase(), n.name]));
  const out: RivalPick[] = [];
  for (const r of list.slice(0, 8)) {
    if (!isObj(r) || anyPorn(r)) continue;
    const a = known.get(String(r.a).toLowerCase()), b = known.get(String(r.b).toLowerCase());
    const title = a && b ? orig(cleanText(r.title, 32), [a, b]) : null;
    const story = a && b ? orig(cleanText(r.story, 180), [a, b]) : null;
    if (!a || !b || a === b || !title || !story) continue;
    out.push({ a, b, rivalry: clampInt(r.rivalry, 0, 100, 0), title, story });
  }
  return out;
}
