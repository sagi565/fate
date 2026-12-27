// ============================================================================
// Spells the AI wrote, as moves of a character: reading its answer, keeping it on
// the path, and saying what a spell is worth. The path grows job by job; `v: 2`.
// ============================================================================
import {
  SPELL_STRIKE_MS, SpellRun, learnSpell, measureSpell, sealSpell, readSpell, type ArtPath, type ArtPathMove, type BuffComp, type EffectComponent, type Element, type SkillKind, type Spell, type SpellFacts, type StatusId,
} from '@fate/shared';
import { STATUS_BASE_MS, STATUS_POWER } from '../lexicon';
import type { ArtMove } from './kit';
import { PATH_ELEMENTS, PATH_STATS, PATH_STATUSES, cleanText, colorPair, pickWord } from './plan';

const FACTS = new Map<string, SpellFacts>();
function factsOf(s: Spell, size: number): SpellFacts {
  const key = `${s.id}:${size}`;
  let f = FACTS.get(key);
  if (!f) { f = measureSpell(s, size); if (FACTS.size > 4000) FACTS.clear(); FACTS.set(key, f); }
  return f;
}

/** Control that ends a fight is rare on attacks thrown again and again; the budget trims it further. */
const CHANCE: Partial<Record<StatusId, number>> = { stun: 0.18, freeze: 0.18, knockup: 0.3, slip: 0.25, root: 0.25, silence: 0.2, confuse: 0.2 };

export function spellComps(m: ArtMove, s: Spell, _el: Element, kind: SkillKind, size: number): EffectComponent[] {
  learnSpell(s);
  const f = factsOf(s, size), out: EffectComponent[] = [];
  const status = s.status, power = status && STATUS_POWER[status];
  out.push({
    type: 'spell', spell: s.id, size, damagePct: f.blows ? 100 : 0, blows: Math.max(1, Math.min(kind === 'ultimate' || s.long ? 24 : 12, f.blows)), crowd: f.crowd, reach: f.reach,
    // what was written as a long move waits before it comes back, however early its last blow falls
    lastsMs: Math.max(s.long ? SPELL_STRIKE_MS + 1 : 0, Math.round(f.last * 1000) || Math.round(f.ends * 1000)), knockback: s.push, travel: f.travel,
    ...(status && f.blows ? { onHit: [{ status, durationMs: STATUS_BASE_MS[status], chance: CHANCE[status] ?? 0.35, ...(power !== undefined ? { power } : {}) }] } : {}),
  });
  for (const g of (m.self ?? []).slice(0, 2)) out.push(g === 'heal' ? { type: 'heal', target: 'self', pct: 14, visual: 'orb' } : { type: 'buff', target: 'self', stat: g, pct: 22, durationMs: 9000 });
  return out;
}

// ---- reading the AI's answer -------------------------------------------------
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export interface ReadMove { move: ArtPathMove | null; problems: string[] }

/** One move. It is only taken when it can be seen and, unless it is a move for oneself, when it strikes. */
export function readSpellMove(raw: unknown, name: string, job: number, taken: ReadonlySet<string>): ReadMove {
  if (!isObj(raw)) return { move: null, problems: ['missing'] };
  const label = cleanText(raw.name, 30, [name]);
  const self = [...new Set((Array.isArray(raw.self) ? raw.self : []).map((s) => (s === 'heal' ? 'heal' as const : pickWord(s, PATH_STATS))).filter((s): s is 'heal' | BuffComp['stat'] => !!s))].slice(0, 2);
  const basicOrFirst = job <= 0;
  const long = !basicOrFirst && (raw.long === true || self.length > 0);
  const { spell, problems } = readSpell(raw, PATH_STATUSES, long);
  if (label.length < 3 || taken.has(label.toLowerCase())) return { move: null, problems: [`"${label}" is no new name`, ...problems] };
  if (!spell) return { move: null, problems };
  let f = factsOf(spell, 1);
  if (!f.blows && !self.length) {
    // forgot to say what strikes: then the things that reach the foe do
    for (const p of spell.pieces) if (p.after !== 'hit') p.hits = true;
    sealSpell(spell); f = factsOf(spell, 1);
  }
  if (!f.blows && !self.length) return { move: null, problems: [`${label}: no piece with "hits" ever touches the target`, ...problems] };
  // too timid to be seen next to the hero: the same thing, larger
  const want = job < 0 ? 44 : 76 + job * 14, boost = Math.round(Math.min(1.9, want / Math.max(1, f.extent)) * 20) / 20;
  if (boost > 1.05) { spell.boost = boost; sealSpell(spell); f = factsOf(spell, 1); }
  if (f.extent < 16) return { move: null, problems: [`${label}: nothing large enough to be seen`, ...problems] };
  if (job < 0 && spell.wind > 0.1) { spell.wind = 0.1; sealSpell(spell); }
  const color = colorPair(raw.color, raw.glow), el = pickWord(raw.element, PATH_ELEMENTS);
  return { move: { name: label, form: '', flavor: cleanText(raw.line, 110, [name]), opts: { ...(el ? { e: el } : {}), ...(color ? { c: color } : {}) }, spell, sees: cleanText(raw.see, 170, [name]), ...(self.length && !basicOrFirst ? { self } : {}) }, problems };
}

/**
 * What a careful eye would send back: things that miss, come late, die in the air or hide in the ground.
 * The attack can be played all the same; the AI is told once and may do better.
 */
export function flawsOf(m: ArtPathMove, job: number): string[] {
  const s = m.spell!, out: string[] = [], D = 130, N = Math.ceil(Math.min(8, factsOf(s, 1).ends) * 60) + 2;
  interface Seen { hit: boolean; near: number; at: string; top: number; end: number; buried: number; frames: number; flat: boolean; x0: number; y0: number; w0: number; r0: number; moved: boolean }
  const seen = new Map<string, Seen>(), me = { x: 0, y: 0 }, foe = { x: D, y: -20 };
  let now = 0, first = Infinity;
  const run = new SpellRun(s, 4242, 0, 0, 1, foe, {
    caster: () => me, target: () => foe, foes: () => [{ id: 't', x: D, y: 0, w: 34, h: 40 }],
    onBlow: (_f, p) => { first = Math.min(first, now); const e = seen.get(p.id); if (e) e.hit = true; else seen.set(p.id, { hit: true, near: 0, at: '', top: 0, end: 0, buried: 0, frames: 0, flat: false, x0: NaN, y0: 0, w0: 0, r0: 0, moved: true }); },
  });
  const go = run.go();
  for (let k = 0; k < N && !run.done; k++) {
    now = k / 60; me.x = go * Math.min(1, now / s.body.goTime);
    run.step(now);
    for (const c of run.live) {
      let e = seen.get(c.piece.id);
      if (!e) seen.set(c.piece.id, (e = { hit: false, near: Infinity, at: '', top: -Infinity, end: 0, buried: 0, frames: 0, flat: false, x0: NaN, y0: 0, w0: 0, r0: 0, moved: false }));
      const y = -c.y, d = Math.hypot(c.x - D, y - 20);
      if (d < e.near) { e.near = d; e.at = `x ${Math.round(c.x)}, y ${Math.round(y)} at ${now.toFixed(2)} s, ${Math.round(c.w)} x ${Math.round(c.h)} px`; }
      if (c.i === 0) {
        if (Number.isNaN(e.x0)) { e.x0 = c.x; e.y0 = y; e.w0 = c.w; e.r0 = c.rot; }
        if (Math.hypot(c.x - e.x0, y - e.y0) > 14 || Math.abs(c.w - e.w0) > e.w0 * 0.25 || Math.abs(c.rot - e.r0) > 0.35) e.moved = true;
        e.top = Math.max(e.top, y); e.end = y; e.frames++; e.flat = c.w > c.h * 2.2;
        if (y < -c.h * 0.15 && c.alpha > 0.2) e.buried++;
      }
    }
  }
  if (first === Infinity) out.push(`${m.name}: against a foe standing at x ${D} nothing strikes`);
  else if (first > (job < 0 ? 0.35 : 0.65) && !s.long) out.push(`${m.name}: the first blow comes after ${first.toFixed(2)} s, that is too late; start the striking piece earlier or make it faster`);
  for (const p of s.pieces) {
    const e = seen.get(p.id);
    if (!e) continue;
    if (p.hits && !e.hit) out.push(`${m.name}: "${p.id}" should strike but never touches the foe at x ${D}, y 0 to 40; the closest it comes is ${e.at}`);
    if (e.top - e.end > 70 && e.end > 75) out.push(`${m.name}: "${p.id}" falls but vanishes in the air at y ${Math.round(e.end)}; let it reach the foe or the ground within its life`);
    if (!e.flat && e.buried > e.frames * 0.5) out.push(`${m.name}: "${p.id}" is under the ground most of the time; its middle must be at least half its height above 0`);
  }
  if (![...seen.values()].some((e) => e.moved)) out.push(`${m.name}: nothing moves`);
  if ((s.boost ?? 1) > 1.4) out.push(`${m.name}: everything is too small to be seen next to the hero`);
  if (job >= 0 && factsOf(s, 1).ends < 0.55) out.push(`${m.name}: over after ${factsOf(s, 1).ends.toFixed(1)} s, too short to tell its story`);
  return out;
}

const movesOf = (p: ArtPath): ArtPathMove[] => [p.basic, ...p.jobs.flat()];
export const isSpellPath = (p: ArtPath | undefined): p is ArtPath => p?.v === 2;
/** Has this job been written? */
export const jobWritten = (p: ArtPath | undefined, j: number): boolean => isSpellPath(p) && (p.jobs[j]?.length ?? 0) > 0;

/** The answer for somebody new: who they are, the plan of all six jobs, the basic attack and the first move. */
export function readBirth(raw: unknown, name: string): { path: ArtPath | null; problems: string[] } {
  if (!isObj(raw)) return { path: null, problems: ['no answer'] };
  const color = colorPair(raw.color, raw.glow), plan = Array.isArray(raw.plan) ? raw.plan.filter(isObj) : [];
  const titles: string[] = [], lines: string[] = [];
  for (const p of plan) { const t = cleanText(p.title, 30, [name]); if (t.length >= 3 && !titles.includes(t) && titles.length < 6) { titles.push(t); lines.push(cleanText(p.brings, 200, [name])); } }
  if (!color || titles.length < 6) return { path: null, problems: [!color ? 'no colour' : 'the plan needs six different titles'] };
  const taken = new Set<string>();
  const basic = readSpellMove(raw.basic, name, -1, taken);
  if (basic.move) taken.add(basic.move.name.toLowerCase());
  const first = readSpellMove(raw.first, name, 0, taken);
  if (!basic.move || !first.move) return { path: null, problems: [...basic.problems, ...first.problems] };
  const traits: ArtPath['traits'] = [];
  for (const t of Array.isArray(raw.traits) ? raw.traits : []) {
    if (!isObj(t) || traits.length >= 2) continue;
    const label = cleanText(t.name, 30, [name]), stats = [...new Set((Array.isArray(t.stats) ? t.stats : []).map((s) => pickWord(s, PATH_STATS)).filter((s): s is BuffComp['stat'] => !!s))].slice(0, 2);
    if (stats.length && label.length >= 3) traits.push({ name: label, stats, flavor: cleanText(t.line, 110, [name]) });
  }
  if (!traits.length) return { path: null, problems: ['no traits'] };
  return { path: { v: 2, element: pickWord(raw.element, PATH_ELEMENTS) ?? 'none', color, idea: cleanText(raw.idea, 400, [name]), plan: lines, titles, basic: basic.move, jobs: [[first.move], [], [], [], [], []], traits, from: 0, shaped: 0 }, problems: [...basic.problems, ...first.problems] };
}

/** Moves a job brings. The first job after the awakening also brings the second move of the awakening itself. */
export const movesDue = (j: number): number => (j === 1 ? 3 : 2);

/** The answer for later jobs: the moves of each job that was asked for. A job with less than two is left for the next ask; `whole`: so is one that is short of any. */
export function readJobs(raw: unknown, name: string, jobs: readonly number[], held: ArtPath, whole = false): { moves: Record<number, ArtPathMove[]>; problems: string[] } {
  const moves: Record<number, ArtPathMove[]> = {}, problems: string[] = [], taken = new Set(movesOf(held).map((m) => m.name.toLowerCase()));
  const given = isObj(raw) && Array.isArray(raw.moves) ? raw.moves.filter(isObj) : [];
  for (const j of jobs) {
    const mine = given.filter((m) => Math.round(Number(m.job)) === j + 1), out: ArtPathMove[] = [];
    for (const m of mine) { if (out.length >= movesDue(j)) break; const r = readSpellMove(m, name, j, taken); problems.push(...r.problems); if (r.move) { out.push(r.move); taken.add(r.move.name.toLowerCase()); } }
    // every job brings an attack that never waits; the last two open with the greatest thing of all
    const free = out.findIndex((m) => !m.self?.length && !m.spell!.long);
    if (out.length < (whole ? movesDue(j) : 2) || free < 0) { problems.push(`job ${j + 1} needs ${movesDue(j)} moves, one of them a plain attack`); continue; }
    if (out.length < movesDue(j)) problems.push(`job ${j + 1} needs ${movesDue(j)} moves`);
    if (j >= 4 && free === 0 && (out[1]!.self?.length || out[1]!.spell!.long)) out.reverse();
    moves[j] = out;
  }
  return { moves, problems };
}

/** After a restart the server has to be told again what the ids in its characters' skills mean. */
export function learnPath(p: ArtPath | undefined): void { if (isSpellPath(p)) for (const m of movesOf(p)) if (m.spell) learnSpell(m.spell); }

/** The path with these jobs written into it. */
export const withJobs = (p: ArtPath, moves: Record<number, ArtPathMove[]>): ArtPath => ({ ...p, jobs: p.jobs.map((ms, j) => (j === 0 && ms.length === 1 && moves[1]?.[2] && !p.jobs[1]!.length ? [...ms, moves[1][2]] : ms.length ? ms : moves[j]?.slice(0, 2) ?? ms)) });
