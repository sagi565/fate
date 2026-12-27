// ============================================================================
// Bonds: two related names, both A or S right now, strike together.
//
//   meet   a pair in one party, or side by side for a few seconds, is looked up
//          (relations.peek) and judged once in the background
//   call   one of them presses B; the other has CALL_MS to press it too
//   strike both cast the pair's attack at the same spot, each with the strength
//          of their OWN rank and level
//
// Power (strikeShare): an S puts a whole ultimate into the strike, an A only
// 0.58-0.7 of one, and underS() then holds every single blow below half of what
// the weakest S of that level would deal with it. So two A's together never
// outdo one S, whatever attack the AI wrote.
// ============================================================================
import { BOND_MIN, BOND_MIN_RANK, RANK_DAMAGE_BASE, RANK_INDEX, RANK_STAT_BASE, hash64, type BondView, type C2S, type JudgedRelation, type NameRelation, type Rank, type SkillDef, type StatusId } from '@fate/shared';
import { compileIdea } from '@fate/skill-forge';
import type { OnlinePlayer } from '../../core/system';
import { socialHubFor } from '../social';
import { fail, notify, systemChat } from '../social/util';
import type { LegendHub, LegendPart } from './part';

export const SCAN_MS = 700;
export const STRIKE_RANGE = 260;
/** Close enough to count as meeting, and for how long. */
export const MEET_RANGE = 420;
export const MEET_MS = 4000;
export const CALL_MS = 4000;
/** Per player, so also per pair: nobody chains strikes through many partners. */
export const STRIKE_COOLDOWN_MS = 90_000;
/** Shared wind-up: the flourish first, then both blows at once. */
export const STRIKE_CAST_MS = 550;
/** Partners cannot hurt each other while the strike they made is still raging. */
const TRUCE_MS = 13_000;
/** An answered call waits this long for a stun or another cast to end. */
const ANSWER_GRACE_MS = 1500;
/** Drifting a little out of range does not break an open call. */
const CALL_SLACK = 80;
const REASK_MS = 30 * 60_000;
const MAX_VIEWS = 5;
const MET = 'bondsMet';
const HELD: ReadonlySet<StatusId> = new Set(['stun', 'freeze', 'knockup', 'slip', 'silence']);

interface Call { by: string; until: number; answer?: { x: number; y: number } }
interface Link { a: string; b: string; nearMs: number; met: boolean; told?: boolean; rel?: JudgedRelation; call?: Call }
type Caster = { genome: OnlinePlayer['char']['genome']; rank: Rank; level: number };

const pairId = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
const highborn = (p: OnlinePlayer): boolean => RANK_INDEX[p.char.rank] >= RANK_INDEX[BOND_MIN_RANK];
const dist = (a: OnlinePlayer, b: OnlinePlayer): number => (a.mapId === b.mapId ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity);

/** Part of an own ultimate a rank puts into the strike. Rises toward weaker A's so the pair stays worth it, never enough to overtake a better name. */
export function strikeShare(rank: Rank, rankPower: number): number {
  if (rank === 'S') return 1;
  return 0.7 - 0.12 * Math.min(100, Math.max(0, rankPower)) / 100;
}

/** The budget prices some ideas (summons, party buffs) unevenly; this holds each blow below half of the weakest S's. */
function underS(own: SkillDef, s: SkillDef, rank: Rank, rankPower: number): SkillDef {
  const might = (r: Rank, rp: number) => (RANK_STAT_BASE[r] + 0.2 * rp / 100) * (RANK_DAMAGE_BASE[r] + 0.05 * rp / 100);
  const limit = 0.48 * might('S', 0) / might(rank, rankPower);
  const cap = (mine: number, theirs: number) => (theirs > 0 ? Math.min(mine, Math.max(1, Math.floor(theirs * limit))) : mine);
  const components = own.components.map((c, i) => {
    const ref = s.components[i];
    if (ref?.type !== c.type) return c;
    if (c.type === 'summon' && ref.type === 'summon') return { ...c, powerPct: cap(c.powerPct, ref.powerPct) };
    if ('damagePct' in c && 'damagePct' in ref) return { ...c, damagePct: cap(c.damagePct, ref.damagePct) };
    return c;
  });
  return { ...own, components };
}

/** The pair's attack in one caster's hands. Both get the same shape; only the strength is their own. */
export function compileStrike(rel: NameRelation, c: Caster, id: string): SkillDef {
  const compile = (rank: Rank, rankPower: number): SkillDef => compileIdea({ ...rel.strike, kind: 'ultimate' }, {
    genome: c.genome, rank, rankPower, level: c.level, jobIndex: 0, id, tier: 'fusion', rarity: 'mythic',
    budgetMult: strikeShare(rank, rankPower), seed: hash64(`bond:${rel.a}|${rel.b}`), signature: null,
  });
  const own = compile(c.rank, c.genome.rankPower);
  const skill = c.rank === 'S' ? own : underS(own, compile('S', 0), c.rank, c.genome.rankPower);
  // the waiting time is kept here (per player), not by the skill
  return { ...skill, castMs: STRIKE_CAST_MS, cooldownMs: 0 };
}

export class Bonds implements LegendPart {
  readonly handles: C2S['t'][] = ['bondStrike'];
  private links = new Map<string, Link>();
  private readyAt = new Map<string, number>();
  private truce = new Map<string, number>();
  private asked = new Map<string, number>();
  private skills = new Map<string, SkillDef>();
  private sent = new Map<string, string>();
  private sinceScan = 0;

  constructor(private hub: LegendHub) {}
  private get ctx() { return this.hub.ctx; }

  // ---- hooks -----------------------------------------------------------------
  onTick(dtMs: number): void {
    this.sinceScan += dtMs;
    for (const l of this.links.values()) if (l.call?.answer) this.fire(l);
    if (this.sinceScan < SCAN_MS) return;
    this.scan(this.sinceScan);
    this.sinceScan = 0;
  }
  onPlayerJoin(p: OnlinePlayer): void { this.sent.delete(p.id); }
  onPlayerLeave(p: OnlinePlayer): void { this.drop(p.id); this.sent.delete(p.id); }
  /** The client forgets its bonds with every map, so the next scan has to tell it again. */
  onMapChange(p: OnlinePlayer): void { this.hangUp(p.id); this.sent.delete(p.id); }
  onDeath(id: string): void { this.hangUp(id); this.pushPartners(id); }
  vetoHarm(a: string, b: string): boolean { return this.truce.size > 0 && (this.truce.get(pairId(a, b)) ?? 0) > this.ctx.now(); }

  onMessage(p: OnlinePlayer, msg: C2S): void {
    if (msg.t !== 'bondStrike') return;
    const now = this.ctx.now();
    const facing = msg.facing === -1 ? -1 : 1;
    const num = (v: unknown, def: number, reach: number) => (Number.isFinite(v) ? Math.max(def - reach, Math.min(def + reach, v as number)) : def);
    const aim = { x: num(msg.aimX, p.x + facing * 160, 640), y: num(msg.aimY, p.y - 24, 400) };

    const mine = [...this.links.values()].filter((l) => (l.a === p.id || l.b === p.id) && this.bonded(l));
    const called = mine.filter((l) => l.call && l.call.by !== p.id && l.call.until > now && !l.call.answer).sort((x, y) => x.call!.until - y.call!.until)[0];
    const open = called ?? this.best(p, mine);
    if (!open) return;
    const partner = this.partner(open, p.id)!;
    const no = this.obstacle(p, partner, CALL_SLACK * (called ? 1 : 0)) ?? this.manaLack(p, open);
    if (no) return fail(this.ctx, p.id, 'bond.no', no);
    if (called) {
      called.call!.answer = aim;
      this.fire(called);
    } else if (!open.call?.answer && !mine.some((l) => l.call?.by === p.id && l.call.until > now)) {
      open.call = { by: p.id, until: now + CALL_MS };
    }
    this.push(p); this.push(partner);
  }

  // ---- who is bonded with whom ------------------------------------------------
  private scan(elapsed: number): void {
    const { ctx } = this;
    const now = ctx.now();
    const pool = [...ctx.players()].filter(highborn);
    const seen = new Set<string>();
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const a = pool[i]!, b = pool[j]!;
        const party = !!a.char.partyId && a.char.partyId === b.char.partyId;
        if (!party && a.mapId !== b.mapId) continue;
        const key = pairId(a.id, b.id);
        let l = this.links.get(key);
        const near = party || dist(a, b) <= MEET_RANGE;
        if (!l && !near) continue;
        if (!l) this.links.set(key, (l = { a: a.id, b: b.id, nearMs: 0, met: false }));
        seen.add(key);
        if (!l.met) {
          l.nearMs = near ? l.nearMs + elapsed : 0;
          l.met = party || l.nearMs >= MEET_MS;
        }
        if (l.met) this.know(l, a, b);
        if (l.call && l.call.until <= now && !l.call.answer) delete l.call;
      }
    }
    for (const key of this.links.keys()) if (!seen.has(key)) this.links.delete(key);
    for (const [k, t] of this.truce) if (t <= now) this.truce.delete(k);
    for (const [k, t] of this.readyAt) if (t <= now) this.readyAt.delete(k);
    for (const p of ctx.players()) this.push(p);
  }

  /** What the pair is to each other: the best answer at once, the AI's when it arrives. */
  private know(l: Link, a: OnlinePlayer, b: OnlinePlayer): void {
    const { ctx } = this;
    const [ga, gb] = [a.char.genome, b.char.genome];
    if (ga.canonical === gb.canonical) return;
    l.rel = this.hub.relations.peek(ga, gb);
    if (l.rel.source === 'ai') return this.introduce(l, a, b);
    const key = pairId(ga.canonical, gb.canonical);
    if ((this.asked.get(key) ?? -Infinity) > ctx.now() - REASK_MS) return;
    if (this.asked.size > 5000) this.asked.clear();
    this.asked.set(key, ctx.now());
    // the story is told once, so it waits for the final answer
    void this.hub.relations.judge(ga, gb).then((rel) => {
      const live = this.links.get(pairId(a.id, b.id));
      if (live) { live.rel = rel; this.introduce(live, a, b); }
    }).catch((err) => ctx.log('legend', 'bond judging failed', err));
  }

  private introduce(l: Link, a: OnlinePlayer, b: OnlinePlayer): void {
    const { ctx } = this;
    if (l.told || !l.rel || !this.bonded(l)) return;
    l.told = true;
    if (ctx.storage.get(MET, pairId(a.id, b.id))) return;
    ctx.storage.set(MET, pairId(a.id, b.id), { at: ctx.now() });
    for (const [p, q] of [[a, b], [b, a]] as const) {
      notify(ctx, p.id, `Your name is bound to ${q.name}: ${l.rel.bondTitle}`, 'rank');
      systemChat(ctx, p.id, `${l.rel.bondTitle}. ${l.rel.story} Stand together and press your bond key (B unless you moved it) to strike as one.`);
    }
  }

  private partner(l: Link, id: string): OnlinePlayer | undefined { return this.ctx.playerById(l.a === id ? l.b : l.a); }

  /** Both still there, both still A or S, and the names belong together. */
  private bonded(l: Link): boolean {
    const a = this.ctx.playerById(l.a), b = this.ctx.playerById(l.b);
    return !!a && !!b && l.met && highborn(a) && highborn(b) && (l.rel?.bond ?? 0) >= BOND_MIN;
  }

  /** Whom to call when several could answer: the deepest bond, then the closest. */
  private best(p: OnlinePlayer, links: Link[]): Link | undefined {
    const rows = links.map((l) => ({ l, q: this.partner(l, p.id)! })).filter(({ q }) => dist(p, q) <= STRIKE_RANGE);
    const free = rows.filter(({ q }) => !this.obstacle(p, q));
    return (free.length ? free : rows).sort((x, y) => y.l.rel!.bond - x.l.rel!.bond || dist(p, x.q) - dist(p, y.q))[0]?.l;
  }

  // ---- may they? ----------------------------------------------------------------
  private ready(a: string, b: string): number { return Math.max(this.readyAt.get(a) ?? 0, this.readyAt.get(b) ?? 0); }

  /** A place and a moment where the two could strike (cooldown and mana aside). */
  private canStand(a: OnlinePlayer, b: OnlinePlayer, slack = 0): boolean {
    return dist(a, b) <= STRIKE_RANGE + slack && a.char.hp > 0 && b.char.hp > 0 && !this.ctx.map(a.mapId)?.town
      && !a.pvpFlags?.has('duel') && !b.pvpFlags?.has('duel') && !this.trading(a.id, b.id);
  }
  private trading(a: string, b: string): boolean {
    const t = socialHubFor(this.ctx)?.trade.tradeOf(a);
    return !!t && (t.a === b || t.b === b);
  }

  private obstacle(p: OnlinePlayer, q: OnlinePlayer, slack = 0): string | null {
    if (this.ctx.map(p.mapId)?.town) return 'No strikes inside the town walls.';
    if (!this.canStand(p, q, slack)) return `You and ${q.name} cannot strike together right now.`;
    const now = this.ctx.now();
    const left = (id: string) => Math.ceil(((this.readyAt.get(id) ?? 0) - now) / 1000);
    if (left(p.id) > 0) return `Your next joint strike is ready in ${left(p.id)}s.`;
    if (left(q.id) > 0) return `${q.name} needs ${left(q.id)}s before another joint strike.`;
    return null;
  }

  private manaLack(p: OnlinePlayer, l: Link): string | null {
    const cost = this.skillFor(l, p).mpCost;
    return p.char.mp < cost ? `The joint strike costs you ${cost} MP.` : null;
  }

  // ---- the strike -----------------------------------------------------------------
  private skillFor(l: Link, p: OnlinePlayer): SkillDef {
    const { rank, level, genome } = p.char, rel = l.rel!;
    const key = `${pairId(l.a, l.b)}|${p.id}|${rank}|${genome.rankPower}|${level}|${rel.source}`;
    let s = this.skills.get(key);
    if (!s) {
      if (this.skills.size > 400) this.skills.clear();
      this.skills.set(key, (s = compileStrike(rel, { genome, rank, level }, `bond:${hash64(pairId(l.a, l.b)).slice(0, 10)}`)));
    }
    return s;
  }

  /** Both cast, or nobody does. Waits out a short stun or a running cast. */
  private fire(l: Link): void {
    const { ctx } = this;
    const call = l.call!, now = ctx.now();
    const a = ctx.playerById(call.by), b = this.partner(l, call.by);
    const giveUp = (why: string) => {
      delete l.call;
      for (const p of [a, b]) if (p) { fail(ctx, p.id, 'bond.broken', why); this.push(p); }
    };
    if (!a || !b || !this.bonded(l) || !this.canStand(a, b, CALL_SLACK) || this.ready(a.id, b.id) > now) return giveUp('The joint strike fell apart.');
    for (const p of [a, b]) if (this.manaLack(p, l)) return giveUp(`${p.name} is out of mana for the joint strike.`);
    const held = [a, b].some((p) => { const s = ctx.snapOf(p.id); return !!s && (!!s.castSkillId || s.statuses.some((x) => HELD.has(x))); });
    if (held) { if (now > call.until + ANSWER_GRACE_MS) giveUp('The joint strike was interrupted.'); return; }

    const { x, y } = call.answer!, rel = l.rel!;
    delete l.call;
    for (const p of [a, b]) this.readyAt.set(p.id, now + STRIKE_COOLDOWN_MS);
    this.truce.set(pairId(a.id, b.id), now + TRUCE_MS);
    ctx.broadcastMap(a.mapId, {
      t: 'bondStrike', aId: a.id, bId: b.id, a: a.name, b: b.name, title: rel.bondTitle, strikeName: this.skillFor(l, a).name,
      colors: [a.char.genome.palette.primary, b.char.genome.palette.primary], x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2),
    });
    // the caller aims where the answer points: two blows, one spot
    for (const p of [a, b]) {
      const err = ctx.castSkillAs(p.id, this.skillFor(l, p), x, y, x < p.x ? -1 : 1);
      if (err) ctx.log('legend', `bond strike: ${p.name} could not cast (${err})`);
    }
    // any other open call of the two is moot now
    for (const id of [a.id, b.id]) { this.hangUp(id); this.pushPartners(id); }
  }

  // ---- cleaning up and telling the clients ---------------------------------------
  private hangUp(id: string): void { for (const l of this.links.values()) if (l.a === id || l.b === id) delete l.call; }
  private drop(id: string): void {
    const others: OnlinePlayer[] = [];
    for (const [k, l] of this.links) {
      if (l.a !== id && l.b !== id) continue;
      const q = this.partner(l, id);
      this.links.delete(k);
      if (q) others.push(q);
    }
    for (const q of others) this.push(q);
  }
  private pushPartners(id: string): void {
    const p = this.ctx.playerById(id);
    if (p) this.push(p);
    for (const l of this.links.values()) if (l.a === id || l.b === id) { const q = this.partner(l, id); if (q) this.push(q); }
  }

  viewsFor(p: OnlinePlayer): BondView[] {
    if (!highborn(p)) return [];
    const now = this.ctx.now();
    const rows: { bond: number; v: BondView }[] = [];
    for (const l of this.links.values()) {
      if ((l.a !== p.id && l.b !== p.id) || !this.bonded(l)) continue;
      const q = this.partner(l, p.id)!, rel = l.rel!, skill = this.skillFor(l, p);
      const call = l.call && !l.call.answer && l.call.until > now ? l.call : undefined;
      const ready = this.ready(p.id, q.id);
      rows.push({ bond: rel.bond, v: {
        partnerId: q.id, partnerName: q.name, partnerRank: q.char.rank, title: rel.bondTitle, theme: rel.theme, story: rel.story,
        strikeName: skill.name, strikeText: `${rel.strike.description ?? ''} Costs you ${skill.mpCost} MP.`.trim(),
        inRange: this.canStand(p, q, call ? CALL_SLACK : 0), readyAt: ready > now ? ready : 0,
        callUntil: call?.until ?? 0, ...(call ? { callBy: call.by } : {}),
      } });
    }
    return rows.sort((x, y) => y.bond - x.bond || (x.v.partnerId < y.v.partnerId ? -1 : 1)).slice(0, MAX_VIEWS).map((r) => r.v);
  }

  /** Only when something changed. */
  private push(p: OnlinePlayer): void {
    const bonds = this.viewsFor(p), json = bonds.length ? JSON.stringify(bonds) : '';
    if ((this.sent.get(p.id) ?? '') === json) return;
    this.sent.set(p.id, json);
    this.ctx.send(p.id, { t: 'bonds', bonds });
  }
}
