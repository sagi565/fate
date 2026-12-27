// ============================================================================
// Spells: attacks the AI invents as a whole. A spell is data: things it has drawn
// itself (simple vector shapes), and pieces of those things that move, grow, turn
// and vanish by formulas (formula.ts). Nothing here is chosen from a list of moves.
//
// The same SpellRun plays a spell on the server (who is struck, and when) and on
// every screen (what is seen), so a blow lands exactly where the picture is.
// How hard a blow is never comes from the spell: the forge balances that.
//
// Space: x grows forward from the caster, y grows upward, 0,0 is between their feet.
// Pixels; a hero is 44 tall. Time is in seconds.
// ============================================================================
import { parseFormula, VARS, type Formula, type Vars } from './formula';
import { SKILL_POSES, type SkillPose, type StatusId } from './types';

export const SPELL_LIMITS = { arts: 6, layers: 9, layerChars: 420, pieces: 7, copies: 24, live: 72, life: 3, longLife: 8, size: 620, reach: 640,
  /** Formula steps all copies together may take in one frame: copies are cut down to it, so no attack slows the world. */
  work: 2400 } as const;

/** One layer of a drawing: a shape in a box from -50 to 50, facing right, y downward as in SVG. */
export interface SpellLayer { shape: string; fill?: string; fill2?: string; stroke?: string; lw?: number }
export interface SpellArt { id: string; layers: SpellLayer[] }
export interface SpellSparks { rate: number; color: string; size: number; speed: number; life: number; rise: number }
export interface SpellPiece {
  id: string;
  /** Drawing id, two of them ("open,shut") to flip between, or "hero": a copy of the caster. */
  art: string[];
  n: number;
  at: string; life: string;
  x: string; y: string; w: string; h: string;
  /** Degrees counter-clockwise, or "path": points where it flies. */
  rot: string; alpha: string;
  /** What x,y mean: the middle of the drawing, its left end (a sword's grip, a beam's mouth) or its foot. It also turns around it. */
  pivot?: 'left' | 'bottom';
  glow: number; trail: number;
  behind?: boolean;
  /** Strikes whoever it touches; `again`: seconds until it may strike the same foe once more (0 = never). */
  hits?: boolean; again: number;
  /** Ends on the first foe it touches. */
  stop?: boolean;
  /** Born where every copy of that piece ends, or "hit": where a foe is struck. */
  after?: string;
  sparks?: SpellSparks;
  /** 0..1 thump of the ground when it appears. */
  shake: number;
}
export interface SpellSound { at: number; from: number; to: number; len: number; noise: number; vol: number; wave: 'sine' | 'square' | 'sawtooth' | 'triangle' }
export interface SpellBody { pose: SkillPose; go: string; goTime: number; lift: string; rot: string; alpha: string }
export interface Spell {
  id: string;
  /** Pieces may stay for up to eight seconds instead of three: only for moves that take a while to come back. */
  long?: boolean;
  /** Everything it shows is drawn this much larger: the reader lifts what would be too small to see. */
  boost?: number;
  wind: number;
  art: SpellArt[]; pieces: SpellPiece[]; body: SpellBody; sound: SpellSound[];
  status?: StatusId; push: number;
}

// ---- reading -----------------------------------------------------------------
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const fin = (v: unknown, lo: number, hi: number, d: number): number => { const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN; return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000 : d; };
const hex = (v: string | undefined): string | undefined => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})(?:[0-9a-f]{2})?$/i.exec((v ?? '').trim()); if (!m) return undefined; const h = m[1]!.toLowerCase(); return `#${h.length === 3 ? [...h].map((c) => c + c).join('') : h}`; };
const word = (v: unknown): string => (typeof v === 'string' ? v.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20) : '');
const SHAPE = /^(?:circle|ellipse|poly|line|rect)[\s,0-9.eE+-]+$|^[MmLlHhVvCcSsQqTtAaZz0-9\s,.eE+-]+$/;
/** A letter, a number or a sign, for names that are about them. Two at most: a drawing says no words. */
export const TEXT_SHAPE = /^text\s+(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+([\d.]+)[\s,]+["']?([A-Za-z0-9!?+*\/=%#$&@<>^~\u2665\u2660\u2663\u2666\u266a\u266b\u221e\u03c0-]{1,2})["']?$/;

function readLayer(v: unknown, bad: (s: string) => void): SpellLayer | null {
  if (typeof v !== 'string') return null;
  const [shape = '', fill = '', stroke = ''] = v.split('|').map((s) => s.trim());
  const s = shape.replace(/^path\s+/i, '');
  if (!s || s.length > SPELL_LIMITS.layerChars || (!TEXT_SHAPE.test(s) && (!SHAPE.test(s) || !/\d/.test(s) || !/^(?:[Mm]|circle|ellipse|poly|line|rect)/.test(s)))) { bad(`cannot draw "${s.slice(0, 40)}"`); return null; }
  const sign = TEXT_SHAPE.exec(s), dots = /^(?:poly|line)\s+(.*)/i.exec(s);
  if ((sign && [1, 2, 3].some((k) => !Number.isFinite(Number(sign[k])))) || (dots && dots[1]!.split(/[\s,]+/).filter((n) => n && Number.isFinite(Number(n))).length < 4)) { bad(`cannot draw "${s.slice(0, 40)}"`); return null; }
  const [f1, f2] = fill.split('>');
  const st = /^(#?[0-9a-f]{3,8})\s*([\d.]+)?/i.exec(stroke);
  const a = hex(f1), b = hex(f2), c = hex(st?.[1]);
  if (!a && !c) { bad(`no colour for "${s.slice(0, 30)}"`); return null; }
  return { shape: s, ...(a ? { fill: a } : {}), ...(a && b ? { fill2: b } : {}), ...(c ? { stroke: c, lw: fin(st?.[2], 0.5, 30, 4) } : {}) };
}

export interface ReadSpell { spell: Spell | null; problems: string[] }

/** Read what the AI wrote. Whatever cannot be understood is left out and named in `problems`. */
export function readSpell(raw: unknown, statuses: readonly string[] = [], long = false): ReadSpell {
  const problems: string[] = [];
  const bad = (s: string): void => { if (problems.length < 12) problems.push(s); };
  if (!isObj(raw)) return { spell: null, problems: ['no spell'] };
  const art: SpellArt[] = [];
  for (const a of Array.isArray(raw.art) ? raw.art.slice(0, SPELL_LIMITS.arts) : []) {
    if (!isObj(a)) continue;
    const id = word(a.id), layers = (Array.isArray(a.layers) ? a.layers : []).slice(0, SPELL_LIMITS.layers).map((l) => readLayer(l, bad)).filter((l): l is SpellLayer => !!l);
    if (id && id !== 'hero' && layers.length && !art.some((x) => x.id === id)) art.push({ id, layers });
  }
  const maxLife = long ? SPELL_LIMITS.longLife : SPELL_LIMITS.life;
  const formula = (v: unknown, d: string, what: string): string => {
    if (v === undefined || v === null || v === '') return d;
    const s = (typeof v === 'number' ? String(v) : typeof v === 'string' ? v : '').trim().slice(0, 260);
    try { parseFormula(s); return s; } catch (e) { bad(`${what}: ${(e as Error).message}`); return d; }
  };
  const pieces: SpellPiece[] = [];
  for (const [k, p] of (Array.isArray(raw.pieces) ? raw.pieces.slice(0, SPELL_LIMITS.pieces) : []).entries()) {
    if (!isObj(p)) continue;
    const names = String(p.art ?? '').split(',').map(word).filter((n) => n === 'hero' || art.some((a) => a.id === n)).slice(0, 4);
    if (!names.length) { bad(`piece ${k}: there is no drawing "${String(p.art).slice(0, 20)}"`); continue; }
    const id = word(p.id) || `p${k}`, at = (f: string) => `${id}.${f}`;
    const after = word(p.after);
    const w = formula(p.w ?? p.size, names[0] === 'hero' ? '44' : '30', at('w')), sparks = isObj(p.sparks) ? p.sparks : undefined, sc = hex(sparks ? String(sparks.color ?? '') : '');
    pieces.push({
      id, art: names, n: Math.round(fin(p.n, 1, SPELL_LIMITS.copies, 1)), at: formula(p.at, '0', at('at')), life: formula(p.life, '0.6', at('life')),
      x: formula(p.x, '0', at('x')), y: formula(p.y, '22', at('y')), w, h: formula(p.h, w, at('h')),
      rot: /^(path|auto)$/i.test(String(p.rot ?? '').trim()) ? 'path' : formula(p.rot, '0', at('rot')), alpha: formula(p.alpha, '1', at('alpha')),
      ...(p.pivot === 'left' || p.pivot === 'bottom' ? { pivot: p.pivot } : {}),
      glow: fin(p.glow, 0, 1, 0), trail: fin(p.trail, 0, 1, 0), ...(p.behind === true ? { behind: true } : {}),
      ...(p.hits === true ? { hits: true } : {}), again: fin(p.again, 0, 5, 0), ...(p.stop === true ? { stop: true } : {}),
      ...(after ? { after } : {}), shake: fin(p.shake, 0, 1, 0),
      ...(sparks && sc ? { sparks: { color: sc, rate: fin(sparks.rate, 1, 60, 20), size: fin(sparks.size, 1, 14, 3), speed: fin(sparks.speed, 0, 400, 50), life: fin(sparks.life, 0.1, 1.5, 0.4), rise: fin(sparks.rise, -300, 300, 0) } } : {}),
    });
  }
  // a piece may only follow one that stands before it, so no chain ever closes on itself
  for (const [k, p] of pieces.entries()) if (p.after && p.after !== 'hit' && !pieces.slice(0, k).some((x) => x.id === p.after)) { bad(`${p.id}: "${p.after}" must be listed before it`); delete p.after; }
  // what is born from a blow is only a picture: it would strike without end
  const bloom = new Set<string>();
  for (const p of pieces) if (p.after === 'hit' || (p.after && bloom.has(p.after))) { bloom.add(p.id); delete p.hits; delete p.stop; }
  const steps = (p: SpellPiece): number => [p.x, p.y, p.w, p.h, p.alpha, ...(p.rot === 'path' ? [p.x, p.y] : [p.rot])].reduce((a, f) => a + (parseFormula(f).size ?? 1), 0);
  const work = pieces.reduce((a, p) => a + Math.min(p.n, SPELL_LIMITS.live) * steps(p), 0);
  if (work > SPELL_LIMITS.work) { bad('too many copies with long formulas: fewer copies, shorter formulas'); for (const p of pieces) p.n = Math.max(1, Math.floor((p.n * SPELL_LIMITS.work) / work)); }
  if (!pieces.some((p) => !p.after)) return { spell: null, problems: [...problems, 'nothing appears'] };
  const b = isObj(raw.body) ? raw.body : {};
  const pose = SKILL_POSES.find((x) => x === word(b.pose)) ?? 'cast';
  const sound: SpellSound[] = (Array.isArray(raw.sound) ? raw.sound.slice(0, 5) : []).filter(isObj).map((s) => ({
    at: fin(s.at, 0, maxLife, 0), from: fin(s.from, 30, 6000, 300), to: fin(s.to, 30, 6000, 200), len: fin(s.len, 0.03, 1.6, 0.25), noise: fin(s.noise, 0, 1, 0), vol: fin(s.vol, 0.05, 1, 0.5),
    wave: (['sine', 'square', 'sawtooth', 'triangle'] as const).find((w) => w === s.wave) ?? 'triangle',
  }));
  const status = word(raw.status);
  const spell: Spell = {
    id: '', ...(long ? { long: true } : {}), wind: fin(raw.wind, 0, 0.9, 0.08), art, pieces, sound,
    body: { pose, go: formula(b.go, '0', 'body.go'), goTime: fin(b.goTime, 0.06, 0.6, 0.16), lift: formula(b.lift, '0', 'body.lift'), rot: formula(b.rot, '0', 'body.rot'), alpha: formula(b.alpha, '1', 'body.alpha') },
    ...(statuses.includes(status) ? { status: status as StatusId } : {}), push: fin(raw.push, -260, 420, 90),
  };
  spell.id = spellId(spell);
  return { spell, problems };
}

/** Give a spell that was changed its new name. */
export function sealSpell(s: Spell): void { s.id = spellId(s); }

function spellId(s: Spell): string {
  const text = JSON.stringify({ ...s, id: '' });
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/** Every spell in play, by id: skills carry only the id. */
const BOOK = new Map<string, Spell>();
export function learnSpell(s: Spell): void { if (!BOOK.has(s.id)) BOOK.set(s.id, s); }
export const spellById = (id: string): Spell | undefined => BOOK.get(id);

// ---- playing -----------------------------------------------------------------
interface Compiled { p: SpellPiece; at: Formula; life: Formula; x: Formula; y: Formula; w: Formula; h: Formula; rot: Formula | null; alpha: Formula; kids: number[]; maxLife: number }
interface CompiledSpell { pieces: Compiled[]; /** Does this piece, or anything born from it, strike? */ strikes: boolean[]; onHit: number[]; go: Formula; lift: Formula; rot: Formula; alpha: Formula }
const COMPILED = new WeakMap<Spell, CompiledSpell>();
function compile(s: Spell): CompiledSpell {
  let c = COMPILED.get(s);
  if (!c) {
    const f = (t: string): Formula => { try { return parseFormula(t); } catch { return () => 0; } };
    const maxLife = s.long ? SPELL_LIMITS.longLife : SPELL_LIMITS.life;
    const kids = (id: string): number[] => s.pieces.flatMap((p, i) => (p.after === id ? [i] : []));
    const strikes = (p: SpellPiece): boolean => !!p.hits || s.pieces.some((k) => k.after === p.id && k !== p && strikes(k));
    c = {
      strikes: s.pieces.map(strikes),
      pieces: s.pieces.map((p) => ({ p, at: f(p.at), life: f(p.life), x: f(p.x), y: f(p.y), w: f(p.w), h: f(p.h), rot: p.rot === 'path' ? null : f(p.rot), alpha: f(p.alpha), kids: kids(p.id), maxLife })),
      onHit: kids('hit'), go: f(s.body.go), lift: f(s.body.lift), rot: f(s.body.rot), alpha: f(s.body.alpha),
    };
    COMPILED.set(s, c);
  }
  return c;
}

export interface SpellFoe { id: string; x: number; y: number; w: number; h: number }
/** The world as a spell sees it. Everything here is in world coordinates (y downward, feet of the body). */
export interface SpellWorld {
  caster(): { x: number; y: number } | undefined;
  /** Middle of whoever the spell was aimed at; undefined when they are gone. */
  target(): { x: number; y: number } | undefined;
  foes(): readonly SpellFoe[];
  onBlow?(foe: SpellFoe, piece: SpellPiece, x: number, y: number): void;
}
export interface SpellCopy {
  /** Changes with every copy; stable while it lives. */
  key: number; piece: SpellPiece; index: number; i: number;
  born: number; life: number;
  /** World position of its middle, size in pixels, turn in radians as the screen has it, 0..1. */
  x: number; y: number; w: number; h: number; rot: number; alpha: number; age: number;
  /** @internal */ px: number; py: number; r: number; q: number; lx: number; ly: number; seen: boolean; dead: boolean; struck: Map<string, number>;
}

const V = Object.fromEntries(VARS.map((v, i) => [v, i])) as Record<typeof VARS[number], number>;
const hash01 = (a: number, b: number, c: number): number => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35) ^ Math.imul(c + 7, 0x27d4eb2f); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
const lim = (v: number, a: number): number => (v > a ? a : v < -a ? -a : v);

export class SpellRun {
  readonly live: SpellCopy[] = [];
  done = false;
  private readonly c: CompiledSpell;
  private readonly v: Vars = new Float64Array(VARS.length);
  private waiting: { index: number; i: number; at: number; px: number; py: number }[] = [];
  private total = 0;
  private readonly size: number;
  private aim: { x: number; y: number };
  now = 0;

  /** `ox, oy`: feet of the caster when it began. `size`: larger for the greatest names. `blowsOnly`: leave out what is only a picture. */
  constructor(readonly spell: Spell, readonly seed: number, private readonly ox: number, private readonly oy: number, private readonly f: 1 | -1, aim: { x: number; y: number }, private readonly world: SpellWorld, size = 1, private readonly blowsOnly = false) {
    this.size = size * (spell.boost ?? 1);
    this.c = compile(spell);
    this.aim = aim;
    this.look();
    this.c.pieces.forEach((p, k) => { if (!p.p.after) this.plant(k, 0, 0, 0, 0); });
  }

  private look(): void {
    const t = this.world.target() ?? this.aim, me = this.world.caster(), v = this.v;
    this.aim = t;
    v[V.tx] = lim((t.x - this.ox) * this.f, 900); v[V.ty] = lim(this.oy - t.y, 900);
    if (me) { v[V.cx] = lim((me.x - this.ox) * this.f, 900); v[V.cy] = lim(this.oy - me.y, 900); }
  }

  private plant(index: number, at: number, px: number, py: number, salt: number): void {
    if (this.blowsOnly && !this.c.strikes[index]) return;
    const c = this.c.pieces[index]!, v = this.v;
    for (let i = 0; i < c.p.n; i++) {
      if (this.total >= SPELL_LIMITS.live * 2) return;
      v[V.t] = 0; v[V.u] = 0; v[V.i] = i; v[V.n] = c.p.n; v[V.px] = px; v[V.py] = py; v[V.life] = 0;
      v[V.r] = hash01(this.seed, index * 64 + i, salt); v[V.q] = hash01(this.seed ^ 0x5bd1e995, index * 64 + i, salt);
      this.total++;
      this.waiting.push({ index, i, at: at + Math.min(c.maxLife, Math.max(0, c.at(v))), px, py });
    }
  }

  /** Where a dash of the body ends, in pixels forward. */
  go(): number { this.v[V.t] = 0; this.v[V.u] = 0; return Math.round(lim(this.c.go(this.v), 320)); }

  body(sec: number): { lift: number; rot: number; alpha: number } {
    const v = this.v, len = Math.max(0.35, this.spell.body.goTime + 0.25);
    v[V.t] = sec; v[V.u] = Math.min(1, sec / len); v[V.i] = 0; v[V.n] = 1; v[V.life] = len;
    if (sec >= len) return { lift: 0, rot: 0, alpha: 1 };
    const out = Math.min(1, (len - sec) / 0.1); // whatever was asked, the body comes back to the ground
    return { lift: lim(this.c.lift(v), 160) * out, rot: lim(this.c.rot(v), 1080) * out, alpha: 1 + (Math.min(1, Math.max(0.05, this.c.alpha(v))) - 1) * out };
  }

  private place(c: SpellCopy, sec: number): void {
    const k = this.c.pieces[c.index]!, v = this.v, t = sec - c.born;
    v[V.t] = t; v[V.u] = Math.min(1, t / c.life); v[V.i] = c.i; v[V.n] = c.piece.n; v[V.r] = c.r; v[V.q] = c.q; v[V.px] = c.px; v[V.py] = c.py; v[V.life] = c.life;
    const x = lim(k.x(v), SPELL_LIMITS.reach), y = lim(k.y(v), SPELL_LIMITS.reach);
    c.w = Math.min(SPELL_LIMITS.size, Math.max(0, k.w(v)) * this.size); c.h = Math.min(SPELL_LIMITS.size, Math.max(0, k.h(v)) * this.size);
    c.alpha = Math.min(1, Math.max(0, k.alpha(v)));
    let turn = 0;
    if (k.rot) turn = (lim(k.rot(v), 36000) * Math.PI) / 180;
    else {
      v[V.t] = t + 0.016; v[V.u] = (t + 0.016) / c.life;
      const dx = k.x(v) - x, dy = k.y(v) - y;
      turn = dx * dx + dy * dy > 1e-4 ? Math.atan2(dy, dx) : c.seen ? -c.rot * this.f : 0;
    }
    // from the pivot to the middle of the drawing
    const p = c.piece.pivot, mx = p === 'left' ? Math.cos(turn) * c.w / 2 : p === 'bottom' ? -Math.sin(turn) * c.h / 2 : 0, my = p === 'left' ? Math.sin(turn) * c.w / 2 : p === 'bottom' ? Math.cos(turn) * c.h / 2 : 0;
    const X = this.ox + this.f * (x + mx), Y = this.oy - (y + my);
    c.lx = c.seen ? c.x : X; c.ly = c.seen ? c.y : Y;
    c.x = X; c.y = Y; c.rot = -turn * this.f; c.age = t; c.seen = true;
  }

  /** Play up to `sec` seconds after it began. */
  step(sec: number): void {
    if (this.done) return;
    this.now = sec;
    this.look();
    for (let guard = 0; guard < 4; guard++) {
      let grew = false;
      if (this.waiting.length) {
        const due = this.waiting.filter((w) => w.at <= sec);
        if (due.length) {
          this.waiting = this.waiting.filter((w) => w.at > sec);
          for (const w of due) {
            if (this.live.length >= SPELL_LIMITS.live) break;
            const k = this.c.pieces[w.index]!, v = this.v, salt = Math.round(w.px * 7 + w.py * 13);
            const c: SpellCopy = { key: ++this.keys, piece: k.p, index: w.index, i: w.i, born: w.at, life: 1, x: 0, y: 0, w: 0, h: 0, rot: 0, alpha: 0, age: 0, px: w.px, py: w.py, lx: 0, ly: 0, seen: false, dead: false, struck: new Map(),
              r: hash01(this.seed, w.index * 64 + w.i, salt), q: hash01(this.seed ^ 0x5bd1e995, w.index * 64 + w.i, salt) };
            v[V.t] = 0; v[V.u] = 0; v[V.i] = w.i; v[V.n] = k.p.n; v[V.r] = c.r; v[V.q] = c.q; v[V.px] = w.px; v[V.py] = w.py;
            c.life = Math.min(k.maxLife, Math.max(0.05, k.life(v)));
            this.live.push(c);
          }
          grew = true;
        }
      }
      for (const c of this.live) {
        if (c.dead || (guard > 0 && c.age > 0)) continue;
        this.place(c, Math.min(sec, c.born + c.life));
        if (c.piece.hits && c.alpha > 0.08) this.strike(c, sec);
        if (c.stopped || sec >= c.born + c.life) this.end(c, c.stopped ? sec : c.born + c.life);
      }
      if (!grew) break;
    }
    for (let i = this.live.length - 1; i >= 0; i--) if (this.live[i]!.dead) this.live.splice(i, 1);
    if (!this.live.length && !this.waiting.length) this.done = true;
  }
  private keys = 0;

  private end(c: SpellCopy, at: number): void {
    c.dead = true;
    for (const k of this.c.pieces[c.index]!.kids) this.plant(k, at, (c.x - this.ox) * this.f, this.oy - c.y, c.key);
  }

  /** Whoever stands in the picture now, or stood between here and where it was a moment ago. */
  private strike(c: SpellCopy, sec: number): void {
    // thin things still have a body; the picture is a little larger than what hurts
    const hw = Math.max(5, c.w * 0.44), hh = Math.max(5, c.h * 0.44), cos = Math.cos(c.rot), sin = Math.sin(c.rot);
    const dx = c.x - c.lx, dy = c.y - c.ly, steps = Math.min(5, 1 + Math.floor(Math.hypot(dx, dy) / Math.max(12, Math.min(hw, hh) * 1.6)));
    for (const foe of this.world.foes()) {
      const last = c.struck.get(foe.id);
      if (last !== undefined && (c.piece.again <= 0 || sec - last < Math.max(0.08, c.piece.again))) continue;
      const fx = foe.x, fy = foe.y - foe.h / 2, a = foe.w / 2, b = foe.h / 2;
      let hit = false;
      for (let s = 0; s < steps && !hit; s++) {
        const k = s / steps, X = fx - (c.x - dx * k), Y = fy - (c.y - dy * k);
        if (Math.abs(X) > hw + hh + a || Math.abs(Y) > hw + hh + b) continue;
        // separating axes: the two of the box, the two of the body
        hit = Math.abs(X) <= a + Math.abs(cos) * hw + Math.abs(sin) * hh && Math.abs(Y) <= b + Math.abs(sin) * hw + Math.abs(cos) * hh
          && Math.abs(X * cos + Y * sin) <= hw + a * Math.abs(cos) + b * Math.abs(sin) && Math.abs(-X * sin + Y * cos) <= hh + a * Math.abs(sin) + b * Math.abs(cos);
      }
      if (!hit) continue;
      c.struck.set(foe.id, sec);
      this.world.onBlow?.(foe, c.piece, fx, fy);
      for (const k of this.c.onHit) if (this.total < SPELL_LIMITS.live * 1.5) this.plant(k, sec, (fx - this.ox) * this.f, this.oy - fy, c.key + Math.round(sec * 1000));
      if (c.piece.stop) { c.stopped = true; return; }
    }
  }
}
export interface SpellCopy { /** @internal */ stopped?: boolean }

// ---- measuring ---------------------------------------------------------------
export interface SpellFacts {
  /** Blows one foe can take, how many foes stand in it, and from how far it still strikes. */
  blows: number; crowd: number; reach: number;
  /** Seconds: first blow, last blow, end of the picture. */
  first: number; last: number; ends: number;
  /** Largest thing seen, pixels. */
  extent: number; travel: number;
}
const FOE = { w: 34, h: 40 };

/** Play a spell against dummies standing at several distances and see what it does. */
export function measureSpell(spell: Spell, size = 1): SpellFacts {
  const out: SpellFacts = { blows: 0, crowd: 1, reach: 0, first: Infinity, last: 0, ends: 0, extent: 0, travel: 0 };
  for (const d of [55, 110, 180, 270, 380]) {
    // the whole row stands there, but the spell is aimed at one of them
    const row: SpellFoe[] = [{ id: 't', x: d, y: 0, ...FOE }];
    for (let x = -200; x <= 520; x += 40) if (Math.abs(x - d) > 25) row.push({ id: `d${x}`, x, y: 0, ...FOE });
    const count = new Map<string, number>();
    let now = 0;
    const me = { x: 0, y: 0 };
    const run = new SpellRun(spell, 12345 + d, 0, 0, 1, { x: d, y: -20 }, {
      caster: () => me, target: () => ({ x: d, y: -20 }), foes: () => row,
      onBlow: (foe) => { count.set(foe.id, (count.get(foe.id) ?? 0) + 1); if (foe.id === 't') { out.first = Math.min(out.first, now); out.last = Math.max(out.last, now); } },
    }, size, d !== 110);
    const go = run.go();
    if (d === 110) out.travel = go;
    for (let k = 0; !run.done && k < 420; k++) {
      now = k / 30; me.x = go * Math.min(1, now / spell.body.goTime);
      run.step(now);
      if (d === 110) for (const c of run.live) if (c.alpha > 0.1) out.extent = Math.max(out.extent, Math.min(c.w, 400), Math.min(c.h, 400));
    }
    out.ends = Math.max(out.ends, now);
    const mine = count.get('t') ?? 0;
    if (mine) { out.reach = d; out.blows = Math.max(out.blows, mine); out.crowd = Math.max(out.crowd, count.size); }
  }
  if (out.first === Infinity) out.first = 0;
  return out;
}
