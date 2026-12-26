// What a Fate Card says: picked from a character in play or from a name in the hall. No drawing here.
// Only public things go in (never ids, codes or tokens), so the picture is safe to post anywhere.
import { GAME_NAME, RANK_CLASS_NAME } from '@fate/shared';
import type { CharacterState, CharacterSummary, Rank, SkillDef } from '@fate/shared';
import type { CharacterLook } from '../../contracts';
import { skillPrimaryVisual, elementLabel } from '../core/format';

/** Where friends play. The one place the card and its share text take the address from. */
export const GAME_ADDRESS = 'godname.fly.dev';

export interface CardAttack { name: string; line: string; glyph: string; color: string; color2: string; element: string; ultimate: boolean }
export interface CardData {
  name: string; rank: Rank; rankPower: number;
  /** what the name means ("king of olympus") */
  concept: string;
  /** job or earned title ("Young Titan") */
  title: string;
  look: CharacterLook;
  attacks: CardAttack[];
}

/** What follows "I got S." on the card. Every rank is worth posting, E most of all. */
export const RANK_CALL: Record<Rank, string> = {
  S: 'What are you?',
  A: 'Can you top that?',
  B: 'Your move.',
  C: 'What are you?',
  D: 'D is for danger.',
  E: "Beat that. It won't be hard.",
};

export function shareText(d: Pick<CardData, 'name' | 'rank'>): string {
  const ask = d.rank === 'S' || d.rank === 'C' ? RANK_CALL[d.rank] : `${RANK_CALL[d.rank]} What are you?`;
  return `I typed "${d.name}" into ${GAME_NAME} and got ${d.rank}. ${ask}`;
}
export const shareUrl = `https://${GAME_ADDRESS}`;
export const fileName = (d: Pick<CardData, 'name' | 'rank'>): string =>
  `${GAME_NAME}-${d.name.replace(/[^\p{L}\p{N}]+/gu, '') || 'name'}-${d.rank}.png`;

/** One short line for an attack: its flavour when that is short, else the plain description without the numbers in brackets. */
export function attackLine(s: Pick<SkillDef, 'fantasy' | 'description'>, max = 54): string {
  const tidy = (t: string) => (t ?? '').replace(/\s+/g, ' ').trim();
  const fantasy = tidy(s.fantasy);
  if (fantasy && fantasy.length <= max) return fantasy;
  const first = tidy(s.description).replace(/\s*\([^)]*\)/g, '').split(/;|(?<=[.!?])\s/)[0].trim();
  const pick = first || fantasy;
  if (pick.length <= max) return pick;
  const cut = pick.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:.]+$/, '');
  return `${cut || pick.slice(0, max)}…`;
}

const RARITY = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
/** The best attacks first: ultimates, then rarer and later ones. The plain weapon hit closes a short list. */
export function bestAttacks(skills: SkillDef[], n = 3): CardAttack[] {
  const basic = (s: SkillDef) => s.id.endsWith(':basic');
  const score = (s: SkillDef) => (s.kind === 'ultimate' ? 100 : s.kind === 'active' ? 20 : 0) + RARITY.indexOf(s.rarity) * 8 + s.jobIndex - (basic(s) ? 200 : 0);
  return skills.filter((s) => s.kind !== 'passive').sort((a, b) => score(b) - score(a)).slice(0, n).map((s) => ({
    name: s.name, line: attackLine(s), glyph: skillPrimaryVisual(s), color: s.visual.primary, color2: s.visual.secondary, element: s.element, ultimate: s.kind === 'ultimate',
  }));
}

export function cardOf(me: CharacterState): CardData {
  const g = me.genome;
  return {
    name: g.display, rank: me.rank, rankPower: g.rankPower, concept: g.concept, title: me.job?.title ?? '',
    look: { appearance: g.appearance, palette: g.palette, elements: g.elements, rank: me.rank, rankPower: g.rankPower, flags: g.flags },
    attacks: bestAttacks(me.skills ?? []),
  };
}

/** A name in the hall: the server's summary has no attacks, so they come from the last time it was played here. */
export function cardOfSummary(c: CharacterSummary): CardData {
  return {
    name: c.name, rank: c.rank, rankPower: c.rankPower, concept: c.concept, title: c.jobTitle,
    look: { appearance: c.appearance, palette: c.palette, elements: c.elements, rank: c.rank, rankPower: c.rankPower, flags: c.flags },
    attacks: recall(c.name),
  };
}

export const factsLine = (d: CardData): string =>
  [RANK_CLASS_NAME[d.rank], `Power ${Math.round(d.rankPower)}`, ...d.look.elements.filter((e) => e !== 'none').map(elementLabel)].join('  ·  ');

// ---- attacks remembered on this device -------------------------------------
const KEY = 'fate.card.attacks';
const KEEP = 40;
type Memory = Record<string, CardAttack[]>;
function memory(): Memory {
  try { const m = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Memory; return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch { return {}; }
}
const isAttack = (a: unknown): a is CardAttack => !!a && ['name', 'line', 'glyph', 'color', 'color2'].every((k) => typeof (a as Record<string, unknown>)[k] === 'string');

export function remember(me: CharacterState | null): void {
  const attacks = me ? bestAttacks(me.skills ?? []) : [];
  if (!me || !attacks.length) return;
  const key = me.genome.display.toLowerCase();
  const rest = Object.entries(memory()).filter(([k]) => k !== key).slice(-(KEEP - 1));
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...rest, [key, attacks]]))); } catch { /* storage full or blocked: the card shows the concept instead */ }
}
export function recall(name: string): CardAttack[] {
  const a = memory()[name.toLowerCase()];
  return Array.isArray(a) ? a.filter(isAttack).slice(0, 3) : [];
}
