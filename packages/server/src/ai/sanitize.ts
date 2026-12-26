// ============================================================================
// Hand-written validators for AI output. The model is never trusted: every
// value is type-checked, trimmed, clamped and mapped onto the game's closed
// vocabularies. Anything unusable becomes `null` so callers fall back to the
// procedural generators.
// ============================================================================
import type {
  Archetype, ConceptEntry, Element, EventContext, EventDecision, QuestDraft, SkillIdea, WorldEventSnap,
} from '@fate/shared';
import { originalize, sanitizeIdea, sanitizeStyleHint } from '@fate/skill-forge';
import { isPornographic } from './moderation';

export const ELEMENTS: readonly Element[] = [
  'none', 'fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit',
];
export const ARCHETYPES: readonly Archetype[] = [
  'celestial', 'mage', 'reaper', 'brawler', 'knight', 'pirate', 'ninja', 'trickster', 'beast', 'summoner', 'monk',
  'striker', 'sage', 'chef', 'ranger', 'warlord', 'ordinary', 'glitch', 'artisan', 'bard',
];
export const WEATHERS: readonly NonNullable<WorldEventSnap['weather']>[] = [
  'none', 'rain', 'snow', 'ash', 'petals', 'storm', 'eclipse', 'steam', 'stars',
];
export const EVENT_TIERS: readonly EventDecision['tier'][] = ['local', 'regional', 'global', 'mythic'];
export const SKILL_KINDS: readonly SkillIdea['kind'][] = ['active', 'passive', 'ultimate', 'utility'];
export const QUEST_OBJECTIVE_KINDS: readonly QuestDraft['objectives'][number]['kind'][] = ['kill', 'collect', 'visit', 'survive', 'talk'];

// ---- primitives ------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Single-line, trimmed, length-capped string; null if empty or not a string. */
export function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  // collapse whitespace, strip control chars and markdown fences
  const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/`{3,}/g, '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.-]+$/, '') + '…';
}

export function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNum(v, min, max, fallback));
}

export function oneOf<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.trim().toLowerCase();
  return allowed.find((a) => a === s);
}

export function hexColor(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) return ('#' + s.slice(1).split('').map((c) => c + c).join('')).toLowerCase();
  return undefined;
}

function tagList(v: unknown, maxItems: number): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const t of v) {
    if (typeof t !== 'string') continue;
    const s = t.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-');
    if (s && s.length <= 24 && !out.includes(s)) out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Canon guard: famous names are welcome, their canonical moves, titles and
 * catchphrases are not. Renames denylisted terms; `protect` keeps player names.
 */
export function orig(v: string | null, protect: readonly string[]): string | null {
  return v == null ? v : originalize(v, protect);
}

/** Any string anywhere in the value that is pornographic poisons the whole output. */
export function anyPorn(v: unknown, depth = 0): boolean {
  if (depth > 6) return false;
  if (typeof v === 'string') return isPornographic(v);
  if (Array.isArray(v)) return v.some((x) => anyPorn(x, depth + 1));
  if (isObj(v)) return Object.values(v).some((x) => anyPorn(x, depth + 1));
  return false;
}

// ---- judgeName ---------------------------------------------------------------

export function sanitizeConcept(raw: unknown, word: string): Partial<ConceptEntry> | null {
  if (!isObj(raw) || anyPorn(raw)) return null;
  const elements = (Array.isArray(raw.elements) ? raw.elements : [])
    .map((e) => oneOf(e, ELEMENTS))
    .filter((e): e is Element => !!e && e !== 'none');
  const uniq = [...new Set(elements)].slice(0, 2);
  const concept = cleanText(raw.concept, 60);
  if (!concept) return null;
  return {
    word: word.toLowerCase(),
    C: clampInt(raw.C, 0, 100, 30),
    A: clampInt(raw.A, 0, 100, 30),
    P: clampInt(raw.P, 0, 100, 30),
    tier: clampInt(raw.tier, 1, 10, 3) as ConceptEntry['tier'],
    elements: uniq.length ? uniq : ['none'],
    archetype: oneOf(raw.archetype, ARCHETYPES) ?? 'ordinary',
    tags: tagList(raw.tags, 8),
    concept,
    icon: raw.icon === true,
    words: clampInt(raw.words, 1, 6, 1),
    real: raw.real === true,
  };
}

// ---- ideateSkills ------------------------------------------------------------

const MECH_KEYS = ['creates', 'motion', 'behavior', 'onHit', 'target', 'element'] as const;

export function sanitizeSkillIdeas(raw: unknown, opts: { maxUltimates: number; min?: number }): SkillIdea[] | null {
  const list = isObj(raw) && Array.isArray(raw.skills) ? raw.skills : Array.isArray(raw) ? raw : null;
  if (!list || anyPorn(list)) return null;
  const out: SkillIdea[] = [];
  const seen = new Set<string>();
  let ultimates = 0;
  for (const item of list) {
    if (!isObj(item) || !cleanText(item.name, 60)) continue;
    // the Skill Forge's own normaliser first (kind aliases, string mechanics, drops empty fields),
    // then our stricter checks: moderation, dedupe, ultimate cap, closed vocabularies
    const s = sanitizeIdea(item) as unknown as Obj;
    const name = cleanText(s.name, 28);
    const description = cleanText(s.description, 160) ?? cleanText(s.fantasy, 160);
    if (!name || !description || seen.has(name.toLowerCase())) continue;
    let kind = oneOf(s.kind, SKILL_KINDS) ?? 'active';
    if (kind === 'ultimate') {
      if (ultimates >= opts.maxUltimates) kind = 'active';
      else ultimates++;
    }
    const mechanics: SkillIdea['mechanics'] = [];
    for (const m of Array.isArray(s.mechanics) ? s.mechanics.slice(0, 4) : []) {
      if (!isObj(m)) continue;
      const mech: SkillIdea['mechanics'][number] = {};
      for (const k of MECH_KEYS) {
        const val = cleanText(m[k], 120);
        if (val) mech[k] = k === 'element' ? (oneOf(val, ELEMENTS) ?? undefined) : val.toLowerCase();
        if (mech[k] === undefined) delete mech[k];
      }
      if (Object.keys(mech).length) mechanics.push(mech);
    }
    if (!mechanics.length) continue;
    seen.add(name.toLowerCase());
    const style = sanitizeStyleHint(s.style);
    out.push({ name, fantasy: cleanText(s.fantasy, 120) ?? description, description, kind, mechanics, ...(style ? { style } : {}) });
    if (out.length >= 5) break;
  }
  return out.length >= (opts.min ?? 2) ? out : null;
}

// ---- directEvent -------------------------------------------------------------

export function sanitizeEventDecision(
  raw: unknown,
  ctx: EventContext,
  opts: { maxTier: EventDecision['tier']; knownTemplates?: readonly string[] },
): EventDecision | null {
  if (!isObj(raw) || anyPorn(raw)) return null;
  const fire = raw.fire === true;
  const protect = ctx.players.map((p) => p.name);
  const title = orig(cleanText(raw.title, 40), protect);
  const description = orig(cleanText(raw.description, 220), protect);
  if (fire && (!title || !description)) return null;
  const maxIdx = EVENT_TIERS.indexOf(opts.maxTier);
  const tierRaw = oneOf(raw.tier, EVENT_TIERS) ?? 'local';
  const tier = EVENT_TIERS[Math.min(EVENT_TIERS.indexOf(tierRaw), maxIdx)];
  const ids = new Set(ctx.players.map((p) => p.id));
  const byName = new Map(ctx.players.map((p) => [p.name.toLowerCase(), p.id]));
  const participants = [...new Set(
    (Array.isArray(raw.participants) ? raw.participants : [])
      .map((p) => (typeof p === 'string' ? (ids.has(p) ? p : byName.get(p.toLowerCase())) : undefined))
      .filter((p): p is string => !!p),
  )];
  const spawn: NonNullable<EventDecision['spawn']> = [];
  let bosses = 0;
  for (const s of Array.isArray(raw.spawn) ? raw.spawn.slice(0, 3) : []) {
    if (!isObj(s)) continue;
    const mobConcept = orig(cleanText(s.mobConcept, 32), protect);
    if (!mobConcept) continue;
    const boss = s.boss === true && bosses < 1;
    if (boss) bosses++;
    spawn.push({ mobConcept, count: boss ? 1 : clampInt(s.count, 1, 12, 4), boss });
  }
  let templateId = typeof raw.templateId === 'string' ? raw.templateId.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') : undefined;
  if (templateId && opts.knownTemplates && !opts.knownTemplates.includes(templateId)) templateId = 'ai_vision';
  return {
    fire,
    templateId: templateId || undefined,
    title: title ?? 'Quiet Winds',
    description: description ?? 'Nothing stirs.',
    tier,
    durationSec: clampInt(raw.durationSec, 60, 900, 300),
    participants,
    weather: oneOf(raw.weather, WEATHERS),
    skyTint: hexColor(raw.skyTint),
    spawn: spawn.length ? spawn : undefined,
    rewardHint: orig(cleanText(raw.rewardHint, 80), protect) ?? undefined,
  };
}

// ---- writeQuest --------------------------------------------------------------

const OBJECTIVE_COUNT: Record<QuestDraft['objectives'][number]['kind'], [number, number]> = {
  kill: [3, 40], collect: [1, 20], visit: [1, 1], survive: [30, 300], talk: [1, 1],
};

export function sanitizeQuestDraft(raw: unknown, protect: readonly string[] = []): QuestDraft | null {
  if (!isObj(raw) || anyPorn(raw)) return null;
  const title = orig(cleanText(raw.title, 40), protect);
  const description = orig(cleanText(raw.description, 320), protect);
  if (!title || !description) return null;
  const objectives: QuestDraft['objectives'] = [];
  for (const o of Array.isArray(raw.objectives) ? raw.objectives.slice(0, 3) : []) {
    if (!isObj(o)) continue;
    const kind = oneOf(o.kind, QUEST_OBJECTIVE_KINDS);
    const target = cleanText(o.target, 40);
    if (!kind || !target) continue;
    const [lo, hi] = OBJECTIVE_COUNT[kind];
    objectives.push({ kind, target, count: clampInt(o.count, lo, hi, lo), label: orig(cleanText(o.label, 60), protect) ?? `${kind} ${target}` });
  }
  if (!objectives.length) return null;
  return { title, description, objectives, rewardFlavor: orig(cleanText(raw.rewardFlavor, 100), protect) ?? 'Fate remembers.' };
}

// ---- npcLine -----------------------------------------------------------------

export function sanitizeNpcLine(raw: unknown, protect: readonly string[] = []): string | null {
  const v = isObj(raw) ? raw.line : raw;
  if (anyPorn(v)) return null;
  const line = orig(cleanText(v, 160), protect);
  if (!line) return null;
  return line.replace(/^["“']+|["”']+$/g, '');
}
