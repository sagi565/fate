// ============================================================================
// Personal arts: characters everybody knows get their own moves, job by job,
// instead of a genre kit. Which name owns which kit, and how a kit line becomes
// a balanced SkillDef.
// ============================================================================
import {
  canBeFree,
  type Element, type NameGenome, type Rank, type SkillDef, type SkillKind, type SkillRarity, type SkillTier, type Spell,
} from '@fate/shared';
import { balanceSkill, budgetFor, mpCostFor } from '../budget';
import { SKILL_GEN, describe } from '../compile';
import { varyFor } from '../style';
import { skillVisual } from '../visual';
import { FORMS, type FormSpec } from './forms';
import type { ArtKit, ArtMove, ArtTrait } from './kit';
import { spellComps } from './spells';
import { ANIME_KITS } from './kits-anime';
import { MORE_KITS } from './kits-more';
import { WORLD_KITS } from './kits-world';
import { themeKitFor, type Themed } from './themes';
import { kitOfPath } from './plan';

export const ART_KITS: readonly ArtKit[] = [...ANIME_KITS, ...WORLD_KITS, ...MORE_KITS];

const BY_NAME = new Map<string, ArtKit>();
for (const k of ART_KITS) for (const n of k.names) BY_NAME.set(n, k);

/** What a character fights with: the path the AI wrote for them, else the kit of a character we know, else the kit of their kind. */
export function artKitFor(g: Themed & Pick<NameGenome, 'arts'>): ArtKit | undefined {
  const known = knownKitFor(g);
  return g.arts ? kitOfPath(g, g.arts, known) : known ?? themeKitFor(g);
}

/** The hand-written kit of a name: the character itself, however it is decorated ("xXZoroXx", "Zoro_99", "Roronoa Zoro"). */
export function knownKitFor(g: Pick<NameGenome, 'canonical' | 'display'>): ArtKit | undefined {
  const plain = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const s of [plain(g.canonical), plain(g.display ?? '')]) {
    const bare = s.replace(/^[0-9]+|[0-9]+$/g, '');
    const hit = BY_NAME.get(s) ?? BY_NAME.get(bare) ?? BY_NAME.get(bare.replace(/^x+(?=.{3})|x+$/g, ''));
    if (hit) return hit;
  }
  return undefined;
}

export interface ArtContext {
  genome: NameGenome; rank: Rank; rankPower: number; level: number; jobIndex: number; id: string;
  kind?: SkillKind; tier?: SkillTier; rarity?: SkillRarity; key?: string; budgetMult?: number; skillLevel?: number;
}

/** What a move is outside the ultimate slots: an attack, or a support move that takes a while to come back. */
export function artKind(m: ArtMove): SkillKind {
  if (m.spell) return m.self?.length && !m.spell.pieces.some((p) => p.hits) ? 'utility' : 'active';
  const spec = FORMS[m.form]!;
  if (!spec.cooldownMs) return 'active';
  return m.form === 'field' || m.form === 'timestop' || m.form === 'pet' ? 'active' : 'utility';
}

const DEFAULT_COLOR: Record<string, string> = { ice: '8ad8ff/ffffff', fire: 'ff6a1f/ffe08a', water: '3a9aff/d8f8ff', lightning: 'ffd83a/ffffd8', wind: '9affd0/ffffff', nature: '5ac84a/e0ffb0', earth: 'c08a4a/ffe0a8', metal: 'c0ccd8/ffffff', dark: '7a3ad8/d8b0ff', void: '8a3aff/e0c0ff', light: 'ffe88a/ffffff', spirit: '9ab0ff/ffffff', none: 'ffe8c8/ffffff' };

const TRAIL: Record<Element, NonNullable<SkillDef['visual']['trail']>> = { none: 'ribbon', fire: 'fire', water: 'ribbon', earth: 'smoke', wind: 'ribbon', lightning: 'lightning', ice: 'frost', light: 'sparkle', dark: 'ink', nature: 'petals', void: 'ink', metal: 'afterimage', spirit: 'sparkle' };

function colors(kit: ArtKit, m: ArtMove, el: Element): { primary: string; glow: string } {
  const c = m.opts.c ?? (m.opts.e && m.opts.e !== kit.element ? DEFAULT_COLOR[el]! : kit.color);
  const [a, b] = c.split('/');
  return { primary: `#${a}`, glow: `#${b ?? a}` };
}

/** What the skill's card and icon need to know of a move that has no form. */
function spellSpec(m: ArtMove, s: Spell): FormSpec {
  return { comps: () => [], castMs: Math.round(s.wind * 1000), style: { pose: s.body.pose, cast: 'none', impact: 'burst', motion: 'straight', trail: 'none' }, text: m.sees ?? '' };
}

/** High names are felt from the first minute: their first attacks are larger and closer to full strength. */
const BIRTH: Record<Rank, { size: number; power: number }> = {
  S: { size: 1.4, power: 1.25 }, A: { size: 1.25, power: 1.15 }, B: { size: 1.1, power: 1.06 }, C: { size: 1, power: 1 }, D: { size: 1, power: 1 }, E: { size: 1, power: 1 },
};

export function artSkill(kit: ArtKit, m: ArtMove, ctx: ArtContext): SkillDef {
  const spec = m.spell ? spellSpec(m, m.spell) : FORMS[m.form]!;
  const kind = ctx.kind ?? artKind(m);
  const el = m.opts.e ?? kit.element;
  const early = ctx.jobIndex === 0 ? BIRTH[ctx.rank] : BIRTH.C;
  const comps = m.spell ? spellComps(m, m.spell, el, kind, ctx.id.endsWith(':basic') ? 1 : early.size) : spec.comps(early.size > 1 ? { ...m.opts, x: Math.round((m.opts.x ?? 1) * early.size * 100) / 100 } : m.opts, el, kind);
  const free = canBeFree(kind, comps);
  const basic = ctx.id.endsWith(':basic');
  const budget = budgetFor(ctx.level, ctx.rank, ctx.rankPower, kind, basic ? [] : comps) * (ctx.budgetMult ?? 1) * early.power;
  const { primary, glow } = colors(kit, m, el);
  const look = skillVisual(ctx.genome.palette, el, `${m.name} ${spec.text}`.toLowerCase(), comps, undefined);
  const draft: SkillDef = {
    id: ctx.id, name: m.name, description: '', fantasy: m.flavor, kind, tier: ctx.tier ?? 'branch', rarity: ctx.rarity ?? 'common',
    element: el, jobIndex: ctx.jobIndex, level: ctx.skillLevel ?? 1,
    cooldownMs: basic ? 450 : m.spell && !free ? (kind === 'ultimate' ? 45000 : m.self?.length ? 16000 : 8000) : kind === 'ultimate' ? 45000 : spec.cooldownMs ?? 0, mpCost: 0, castMs: basic ? 60 : spec.castMs,
    components: comps,
    visual: { ...look, primary, glow, trail: TRAIL[el], ...spec.style, vary: varyFor(ctx.id), ...(spec.form ? { form: spec.form } : {}) },
    budget, cost: 0, ...(ctx.key ? { key: ctx.key } : {}),
  };
  const s = balanceSkill(draft, budget);
  s.mpCost = basic || free ? 0 : mpCostFor(kind, s.cost);
  s.description = m.spell ? `${m.sees ? `${m.sees.replace(/\.$/, '')}. ` : ''}${describe(s.components, [], kind)}` : `${spec.text.replace('{n}', (m.opts.n ?? 1) > 1 ? 'friends' : 'a friend')}. ${describe(s.components, m.form === 'become' ? [{ motion: 'becomes something greater' }] : [], kind)}`;
  s.gen = SKILL_GEN;
  return s;
}

export function artTrait(t: ArtTrait, ctx: ArtContext): SkillDef {
  const g = ctx.genome, el = g.elements[0] ?? 'none';
  const comps: SkillDef['components'] = t.stats.slice(0, 2).map((stat) => ({ type: 'buff', target: 'self', stat, pct: 10, durationMs: 0 }));
  const budget = budgetFor(ctx.level, ctx.rank, ctx.rankPower, 'passive', []);
  const s = balanceSkill({
    id: ctx.id, name: t.name, description: '', fantasy: t.flavor, kind: 'passive', tier: 'branch', rarity: ctx.rarity ?? 'uncommon', element: el,
    jobIndex: ctx.jobIndex, level: ctx.skillLevel ?? 1, cooldownMs: 0, mpCost: 0, castMs: 0, components: comps,
    visual: { ...skillVisual(g.palette, el, t.name.toLowerCase(), comps, undefined), vary: varyFor(ctx.id), cast: 'none', impact: 'ring', motion: 'orbit', trail: 'none', pose: 'channel' },
    budget, cost: 0,
  }, budget);
  s.description = describe(s.components, [], 'passive');
  s.gen = SKILL_GEN;
  return s;
}

/** The same skill at the character's new level and rank: rebuilt from the kit, so it also gets every improvement made to the kit. */
export function regrowArt(kit: ArtKit, old: SkillDef, at: { genome: NameGenome; rank: Rank; rankPower: number; level: number; budgetMult?: number }): SkillDef | undefined {
  const ctx: ArtContext = { ...at, jobIndex: old.jobIndex, id: old.id, kind: old.kind, tier: old.tier, rarity: old.rarity, skillLevel: old.level, ...(old.key ? { key: old.key } : {}) };
  const m = [kit.basic, ...kit.jobs.flat()].find((x) => x.name === old.name);
  if (m) return artSkill(kit, m, ctx);
  const t = kit.traits.find((x) => x.name === old.name);
  return t ? artTrait(t, ctx) : undefined;
}
