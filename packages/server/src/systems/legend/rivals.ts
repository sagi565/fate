// ============================================================================
// Fated rivals: once a week the two most opposed names of the world are called
// to a duel that everybody may watch.
//
//   pick        Monday (or as soon as two names fit): the relations hub names
//               the truest opposites. At most one AI call per week.
//   announced   everybody is told. Five fixed hours on the weekend (SLOTS), and
//               any moment both rivals are online and pressed Ready.
//   gathering   the rivals stand in the ring, the stands are open (one minute)
//   countdown   three, two, one
//   fight       DuelService fights it (kind 'fated')
//   done        a moment for the winner, then everybody is taken back
//
// Few people play at the same time, so a missed hour only moves the duel on to
// the next one. After the last hour whoever came at least once is honoured, and
// if nobody did the week ends without a duel.
//
// It is for honour. No Fate Points, no deeds; both rivals get a purse by their
// OWN rank whoever wins, so an upset never lifts a lower name over a higher one.
// ============================================================================
import { RANK_INDEX, RIVALRY_MIN, type C2S, type CharacterState, type Rank, type RivalPhase, type RivalPick, type RivalryState, type RivalSide } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import { FATED_ARENA_ID, FATED_RING } from '../../content/maps';
import { socialHubFor } from '../social';
import type { FatedEnd } from '../social/duel';
import type { LegendHub, LegendPart } from './part';

const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** Hours of the week (from Monday 00:00 UTC) at which the duel is held: Saturday and Sunday evening. */
export const FATED_DAMAGE = 0.4;
export const SLOTS = [5 * DAY + 18 * HOUR, 5 * DAY + 20 * HOUR, 6 * DAY + 16 * HOUR, 6 * DAY + 18 * HOUR, 6 * DAY + 20 * HOUR];
export const HEADS_UP_MS = 10 * MINUTE;
export const GATHER_MS = MINUTE;
/** how long a rival may be late */
export const GRACE_MS = 10 * MINUTE;
export const AFTER_MS = 9 * SECOND;
const COUNT_MS = 3 * SECOND;
const BOOT_WAIT_MS = MINUTE;
const CANDIDATES = 60;
const ACTIVE_MS = 14 * DAY;
const MAX_RANK_GAP = 2;
/** a pair that fought rests this many weeks */
const REST_WEEKS = 4;
const PAST_SHOWN = 8;
/** seconds without a blow before somebody may leave for the stands */
const CALM_MS = 5 * SECOND;
/** thanks to both rivals, by their own rank */
export const PURSE: Record<Rank, number> = { E: 200, D: 300, C: 500, B: 800, A: 1200, S: 2000 };

const COLLECTION = 'rivalry';
const KEY = 'state';

interface Pick { aId: string; bId: string; a: string; b: string; title: string; story: string }
interface Spot { mapId: string; x: number; y: number }
interface Saved {
  week: string;
  pick: Pick | null;
  phase: RivalPhase;
  at: number;
  /** the hour everybody was already reminded of */
  remindedAt?: number;
  /** the AI had its say this week */
  asked?: boolean;
  /** rivals who were there when the other one was not */
  came: string[];
  winnerId?: string; result?: string; endedAt?: number;
  /** last winner of a duel that was fought: named on the nameplate until the next one */
  victor?: { id: string; title: string };
  past: RivalryState['past'];
  recent: { pair: string; label: string; at: number }[];
  /** where the people in the arena came from (they are sent back even after a crash) */
  homes: Record<string, Spot>;
}
export interface Candidate { char: CharacterState; account: string }
interface AccountLike { id: string; characterIds?: string[]; lastPlayed?: Record<string, number>; lastSeen?: number }

const pairKey = (a: string, b: string): string => [a, b].sort().join('|');

/** ISO week in UTC: its name ('2026-W52') and the Monday it starts on. */
export function weekOf(ts: number): { key: string; start: number } {
  const day = Math.floor(ts / DAY);
  const start = (day - ((day + 3) % 7)) * DAY; // day 0 was a Thursday
  const thursday = new Date(start + 3 * DAY);
  const n = Math.floor((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / (7 * DAY)) + 1;
  return { key: `${thursday.getUTCFullYear()}-W${String(n).padStart(2, '0')}`, start };
}

/** The next hour of this week that is at least `lead` away; 0 when the week has none left. */
export function nextSlot(now: number, lead = 0): number {
  const { start } = weekOf(now);
  return SLOTS.map((s) => start + s).find((t) => t >= now + lead) ?? 0;
}

/** The pair that fits best: same rank first, then the truest rivalry, then the closest levels. */
export function choosePair(picks: readonly RivalPick[], pool: readonly Candidate[], resting: ReadonlySet<string>): { a: CharacterState; b: CharacterState; pick: RivalPick } | null {
  const byName = new Map(pool.map((c) => [c.char.genome.display.toLowerCase(), c]));
  let best: { a: CharacterState; b: CharacterState; pick: RivalPick } | null = null, bestScore = -Infinity;
  for (const pick of picks) {
    const a = byName.get(pick.a.toLowerCase()), b = byName.get(pick.b.toLowerCase());
    if (!a || !b || a === b || pick.rivalry < RIVALRY_MIN) continue;
    if (a.account === b.account) continue; // one person cannot be in the ring twice
    if (resting.has(pairKey(a.char.id, b.char.id))) continue;
    const gap = Math.abs(RANK_INDEX[a.char.rank] - RANK_INDEX[b.char.rank]);
    if (gap > MAX_RANK_GAP) continue;
    const score = -gap * 1000 + pick.rivalry - Math.min(30, Math.abs(a.char.level - b.char.level) / 4);
    if (score > bestScore) { bestScore = score; best = { a: a.char, b: b.char, pick }; }
  }
  return best;
}

export class Rivals implements LegendPart {
  readonly handles: C2S['t'][] = ['rivalInfo', 'rivalWatch', 'rivalLeave', 'rivalReady'];
  private s: Saved;
  private ready = new Set<string>();
  private picking = false;
  private nextTryAt: number;
  private readonly bootedAt: number;
  private acc = 0;
  private dirty = false;
  private crowdSize = -1;
  private seat = 0;
  /** dev: a short minute */
  private gatherMs = GATHER_MS;

  constructor(private hub: LegendHub) {
    const now = this.ctx.now();
    this.bootedAt = now;
    this.nextTryAt = now + BOOT_WAIT_MS;
    const old = this.ctx.storage.get<Partial<Saved>>(COLLECTION, KEY);
    this.s = {
      week: old?.week ?? weekOf(now).key, pick: old?.pick ?? null, phase: old?.phase ?? 'done', at: old?.at ?? 0,
      remindedAt: old?.remindedAt, asked: old?.asked, came: old?.came ?? [], winnerId: old?.winnerId, result: old?.result, endedAt: old?.endedAt,
      victor: old?.victor, past: old?.past ?? [], recent: old?.recent ?? [], homes: old?.homes ?? {},
    };
    // the server stopped in the middle of it: the duel is held at the next hour
    if (this.s.pick && this.s.phase !== 'announced' && this.s.phase !== 'done') this.reschedule(now);
  }

  private get ctx() { return this.hub.ctx; }
  private get duels() { return socialHubFor(this.ctx)?.duel; }
  private save(): void { this.ctx.storage.set(COLLECTION, KEY, this.s); }
  private isRival(id: string): boolean { return !!this.s.pick && (this.s.pick.aId === id || this.s.pick.bId === id); }
  private get live(): boolean { return this.s.phase === 'gathering' || this.s.phase === 'countdown' || this.s.phase === 'fight'; }
  private get lingering(): boolean { return this.s.phase === 'done' && this.ctx.now() < (this.s.endedAt ?? 0) + AFTER_MS; }

  // ---- what the core asks ------------------------------------------------------

  /** Nobody hurts anybody in the arena, except the two rivals in their duel (about which this is never asked). */
  vetoHarm(a: string, b: string): boolean {
    return this.ctx.playerById(a)?.mapId === FATED_ARENA_ID || this.ctx.playerById(b)?.mapId === FATED_ARENA_ID;
  }

  /** Same cut for both rivals, so the better name keeps its edge: without it the week's duel is over in seconds. */
  damageTakenMult(id: string, from: 'mob' | 'player'): number {
    return from === 'player' && this.s.phase === 'fight' && this.isRival(id) ? FATED_DAMAGE : 1;
  }

  vetoCast(id: string): string | undefined {
    if (this.ctx.playerById(id)?.mapId !== FATED_ARENA_ID) return undefined;
    if (!this.isRival(id)) return 'The stands are for watching. Cheer in the chat!';
    if (this.s.phase === 'fight') return undefined;
    return this.s.phase === 'done' ? 'It is decided.' : 'Wait for the bell.';
  }

  courtTitleOf(id: string): string | undefined {
    const v = this.s.victor;
    if (v?.id !== id || this.hub.court.courtTitleOf?.(id)) return undefined; // a court title says who they serve: it stays
    return `Victor of ${v.title}`;
  }

  // ---- messages ------------------------------------------------------------------

  onMessage(p: OnlinePlayer, msg: C2S): void {
    if (msg.t === 'rivalInfo') this.sendTo(p);
    else if (msg.t === 'rivalWatch') this.watch(p);
    else if (msg.t === 'rivalLeave') this.leave(p);
    else if (msg.t === 'rivalReady') this.setReady(p, msg.ready !== false);
  }

  private fail(p: OnlinePlayer, message: string): void { p.send({ t: 'error', code: 'rivals', message }); }

  private setReady(p: OnlinePlayer, on: boolean): void {
    const { pick, phase } = this.s;
    if (!pick || !this.isRival(p.id)) return this.fail(p, 'Fate did not call you this week.');
    if (phase !== 'announced') return this.fail(p, phase === 'done' ? 'This duel is over.' : 'It has already begun.');
    if (on === this.ready.has(p.id)) return;
    if (on) this.ready.add(p.id); else this.ready.delete(p.id);
    const other = this.ctx.playerById(p.id === pick.aId ? pick.bId : pick.aId);
    if (on && other && !this.ready.has(other.id)) this.note(other.id, `${p.name} is ready to fight you now. Press V and answer.`);
    this.sendAll();
  }

  private watch(p: OnlinePlayer): void {
    if (p.mapId === FATED_ARENA_ID) return;
    if (!this.live) return this.fail(p, this.s.phase === 'announced' && this.s.pick ? 'The stands open one minute before the duel.' : 'The ring is empty.');
    if (this.isRival(p.id)) return this.fail(p, 'You are the one they came to see.');
    if (!(p.char.hp > 0)) return this.fail(p, 'Get back on your feet first.');
    if (this.busy(p)) return this.fail(p, 'Finish your duel or trade first.');
    if (this.ctx.now() - (p.lastCombatAt ?? -Infinity) < CALM_MS) return this.fail(p, 'Not in the middle of a fight.');
    // fill both sides and all rows
    const left = this.seat % 2 === 0, row = Math.floor(this.seat / 2) % 4;
    this.seat++;
    const [from, to] = left ? FATED_RING.left : FATED_RING.right;
    const depth = [60, 60, 190, 320][row]!; // higher rows lie further back
    const inner = left ? to - depth : from + depth, span = 90;
    const x = inner + (left ? -1 : 1) * Math.random() * span;
    this.take(p, x, row);
    this.sendTo(p);
    this.dirty = true;
  }

  private leave(p: OnlinePlayer): void {
    if (p.mapId !== FATED_ARENA_ID) return;
    if (this.isRival(p.id) && this.live) return this.fail(p, 'There is no way out but through.');
    this.sendHome(p);
  }

  // ---- coming and going ------------------------------------------------------------

  private busy(p: OnlinePlayer): boolean {
    const social = socialHubFor(this.ctx);
    return !!social && (!!social.duel.duelOf(p.id) || !!social.trade.tradeOf(p.id));
  }
  private fit(p: OnlinePlayer | undefined): p is OnlinePlayer { return !!p && p.char.hp > 0 && !this.duels?.duelOf(p.id); }

  private take(p: OnlinePlayer, x: number, row = 0): void {
    const map = this.ctx.map(FATED_ARENA_ID);
    if (!map) return;
    if (p.mapId !== FATED_ARENA_ID) this.s.homes[p.id] = { mapId: p.mapId, x: p.x, y: p.y };
    this.save();
    this.ctx.moveTo(p.id, FATED_ARENA_ID, x, map.groundY - row * 64);
  }

  private sendHome(p: OnlinePlayer): void {
    const home = this.s.homes[p.id];
    delete this.s.homes[p.id];
    this.save();
    const map = home && this.ctx.map(home.mapId);
    if (map && !map.stage) this.ctx.moveTo(p.id, home.mapId, home.x, home.y);
    else { const town = this.ctx.maps().find((m) => m.town); if (town) this.ctx.moveTo(p.id, town.id); }
    this.sendTo(p);
    this.dirty = true;
  }

  private emptyArena(): void {
    for (const p of this.ctx.playersOnMap(FATED_ARENA_ID)) {
      if (!(p.char.hp > 0)) continue; // the core brings the fallen to town
      if (this.isRival(p.id)) this.mend(p);
      this.sendHome(p);
    }
  }

  private mend(p: OnlinePlayer): void {
    const d = p.char.derived;
    if (p.char.hp === d.maxHp && p.char.mp >= (d.maxMp ?? 0)) return;
    p.char.hp = d.maxHp;
    p.char.mp = d.maxMp ?? p.char.mp;
    p.send({ t: 'selfPatch', patch: { hp: p.char.hp, mp: p.char.mp } });
  }

  /** Everybody stays on their side of the gatewardens. */
  private keepSides(): void {
    for (const p of this.ctx.playersOnMap(FATED_ARENA_ID)) {
      const [lo, hi] = this.isRival(p.id) ? FATED_RING.ring : p.x < (FATED_RING.ring[0] + FATED_RING.ring[1]) / 2 ? FATED_RING.left : FATED_RING.right;
      if (p.x < lo) p.x = lo; else if (p.x > hi) p.x = hi;
    }
  }

  // ---- hooks -------------------------------------------------------------------------

  onPlayerJoin(p: OnlinePlayer): void {
    if (p.mapId === FATED_ARENA_ID) this.sendHome(p); // the server went down while they were here
    const { pick } = this.s;
    if (pick && this.isRival(p.id)) {
      if (this.s.phase === 'announced') {
        const other = p.id === pick.aId ? pick.b : pick.a, otherOnline = this.ctx.playerById(p.id === pick.aId ? pick.bId : pick.aId);
        this.note(p.id, `Fate calls you: "${pick.title}", you against ${other}. Press V.`);
        if (otherOnline) for (const id of [p.id, otherOnline.id]) this.note(id, 'Your rival is in the world right now. Press V and Ready to settle it.');
      }
      this.sendAll();
    } else this.sendTo(p);
  }

  onPlayerLeave(p: OnlinePlayer): void {
    this.ready.delete(p.id);
    if (p.mapId === FATED_ARENA_ID) {
      const home = this.s.homes[p.id];
      delete this.s.homes[p.id];
      const map = home && this.ctx.map(home.mapId);
      p.char.mapId = map && !map.stage ? home.mapId : this.ctx.maps().find((m) => m.town)?.id ?? p.char.mapId;
      if (this.isRival(p.id)) p.char.hp = p.char.derived.maxHp;
      this.save();
    }
    if (this.isRival(p.id)) { if (this.s.phase === 'gathering') this.callOff(p.id); this.dirty = true; }
  }

  onMapChange(p: OnlinePlayer, from: string): void {
    if (from !== FATED_ARENA_ID) return;
    if (this.s.homes[p.id]) { delete this.s.homes[p.id]; this.save(); } // they found their own way out
    if (this.s.phase === 'gathering' && this.isRival(p.id)) this.callOff(p.id);
    this.dirty = true;
  }

  onTick(dt: number): void {
    if (this.live || this.lingering) this.keepSides();
    if (this.lingering && this.s.pick) { // old burns must not kill anybody after the bell
      for (const id of [this.s.pick.aId, this.s.pick.bId]) { const p = this.ctx.playerById(id); if (p && p.mapId === FATED_ARENA_ID && p.char.hp > 0) this.mend(p); }
    }
    this.acc += dt;
    if (this.acc < SECOND) return;
    this.acc = 0;
    if (!this.ctx.map(FATED_ARENA_ID)) return;
    this.everySecond(this.ctx.now());
    const crowd = this.crowd();
    if (crowd !== this.crowdSize) { this.crowdSize = crowd; this.dirty = true; }
    if (this.dirty) this.sendAll();
  }

  private everySecond(now: number): void {
    const s = this.s;
    switch (s.phase) {
      case 'done':
        if (this.lingering) return;
        if (this.ctx.playersOnMap(FATED_ARENA_ID).length) this.emptyArena();
        if (s.week !== weekOf(now).key) this.newWeek(now);
        if (!s.pick && now >= this.nextTryAt) void this.pickPair();
        return;
      case 'announced': return this.waiting(now);
      case 'gathering': return this.gathering(now);
      default: return; // the duel reports back
    }
  }

  private newWeek(now: number): void {
    this.s = { ...this.s, week: weekOf(now).key, pick: null, phase: 'done', at: 0, asked: false, remindedAt: undefined, came: [], winnerId: undefined, result: undefined, endedAt: undefined };
    this.ready.clear();
    this.nextTryAt = Math.max(now, this.bootedAt + BOOT_WAIT_MS);
    this.save();
    this.dirty = true;
  }

  // ---- the pick ------------------------------------------------------------------------

  /** Names that were worn lately, the highest first. */
  private candidates(now: number): Candidate[] {
    const owner = new Map<string, { id: string; last: number }>();
    for (const acc of this.ctx.storage.all<AccountLike>('accounts')) {
      for (const id of acc.characterIds ?? []) owner.set(id, { id: acc.id, last: acc.lastPlayed?.[id] ?? 0 });
    }
    return this.ctx.storage.all<CharacterState>('characters')
      .filter((c) => c?.id && c.genome?.display && RANK_INDEX[c.rank] !== undefined)
      .filter((c) => !!this.ctx.playerById(c.id) || now - (owner.get(c.id)?.last ?? 0) < ACTIVE_MS)
      .sort((a, b) => RANK_INDEX[b.rank] - RANK_INDEX[a.rank] || b.genome.rankPower - a.genome.rankPower)
      .slice(0, CANDIDATES)
      .map((char) => ({ char, account: owner.get(char.id)?.id ?? char.id }));
  }

  private async pickPair(): Promise<boolean> {
    if (this.picking) return false;
    const now = this.ctx.now();
    if (!nextSlot(now, HEADS_UP_MS)) { this.nextTryAt = now + HOUR; return false; } // too late for this week
    const pool = this.candidates(now);
    if (new Set(pool.map((c) => c.account)).size < 2) { this.nextTryAt = now + HOUR; return false; }
    this.nextTryAt = now + DAY;
    this.picking = true;
    try {
      const week = this.s.week;
      const recent = this.s.recent.filter((r) => now - r.at < REST_WEEKS * 7 * DAY);
      const resting = new Set(recent.map((r) => r.pair));
      const names = pool.map((c) => ({ ...c.char.genome, rank: c.char.rank }));
      let found: ReturnType<typeof choosePair> = null;
      if (this.ctx.ai?.online && !this.s.asked) {
        this.s.asked = true;
        this.save();
        found = choosePair(await this.hub.relations.rivalsAmong(names, recent.map((r) => r.label)), pool, resting);
      }
      found ??= choosePair(await this.hub.relations.rivalsAmong(names, [], false), pool, resting);
      if (!found || this.s.pick || this.s.week !== week) return false;
      this.announce(found.a, found.b, found.pick.title, found.pick.story);
      return true;
    } catch (err) {
      this.ctx.log('legend', 'picking rivals failed', err);
      return false;
    } finally { this.picking = false; }
  }

  private announce(a: CharacterState, b: CharacterState, title: string, story: string): void {
    const now = this.ctx.now();
    const s = this.s;
    s.pick = { aId: a.id, bId: b.id, a: a.genome.display, b: b.genome.display, title, story };
    s.phase = 'announced';
    s.at = nextSlot(now, HEADS_UP_MS) || now + GATHER_MS;
    s.came = []; s.winnerId = undefined; s.result = undefined; s.endedAt = undefined;
    this.ready.clear();
    this.save();
    this.ctx.log('legend', `rivals of ${s.week}: ${s.pick.a} vs ${s.pick.b} (${title})`);
    this.tell(`${title}: ${s.pick.a} (${a.rank}) against ${s.pick.b} (${b.rank}). Fate has set the duel of the week. Press V for the hour.`);
    for (const id of [a.id, b.id]) this.note(id, `Fate calls you to the ring: "${title}". Press V.`);
    this.sendAll();
  }

  // ---- waiting for both ------------------------------------------------------------------

  private waiting(now: number): void {
    const s = this.s, pick = s.pick;
    if (!pick) { s.phase = 'done'; return; }
    const a = this.ctx.playerById(pick.aId), b = this.ctx.playerById(pick.bId);
    // The server may have slept through the hour: whoever turns up days later neither fights that duel nor kept that appointment.
    const slept = now > s.at + GRACE_MS + MINUTE;
    const both = !slept && this.fit(a) && this.fit(b);
    if (both && this.ready.has(pick.aId) && this.ready.has(pick.bId)) return this.gather(a, b, now + this.gatherMs);
    if (now < s.at - GATHER_MS) {
      if (now >= s.at - HEADS_UP_MS && s.remindedAt !== s.at) {
        s.remindedAt = s.at;
        this.save();
        this.tell(`${pick.title} begins in ten minutes. ${pick.a} and ${pick.b}, the ring is waiting.`);
      }
      return;
    }
    if (both) return this.gather(a, b, Math.max(s.at, now + GATHER_MS));
    if (now <= s.at + GRACE_MS) return;
    // one of them did not come
    if (!slept) for (const p of [a, b]) if (p && !s.came.includes(p.id)) s.came.push(p.id);
    this.reschedule(now);
    if (s.phase === 'announced') this.tell(`${pick.title} is put off: ${!a && !b ? 'neither rival' : `no sign of ${a ? pick.b : pick.a}, or not in a state to fight`}. The ring opens again later. Press V for the hour.`);
    this.sendAll();
  }

  private reschedule(now: number): void {
    const s = this.s;
    const next = s.week === weekOf(now).key ? nextSlot(now, GATHER_MS) : 0;
    if (!next) return this.neverFought(now);
    s.phase = 'announced';
    s.at = next;
    this.save();
  }

  /** The last hour of the week has passed. */
  private neverFought(now: number): void {
    const s = this.s, pick = s.pick!;
    const came = s.came.filter((id) => this.isRival(id));
    if (came.length === 1) {
      const aCame = came[0] === pick.aId, winner = aCame ? pick.a : pick.b, loser = aCame ? pick.b : pick.a;
      s.winnerId = came[0];
      s.result = `${winner} came and waited. ${loser} never showed.`;
      this.remember(winner, loser);
    } else s.result = 'The two never stood in the ring together. Fate keeps the question open.';
    // they may be called again soon: nothing was settled
    s.recent.push({ pair: pairKey(pick.aId, pick.bId), label: `${pick.a} vs ${pick.b}`, at: now - (REST_WEEKS - 1) * 7 * DAY });
    this.close(now - AFTER_MS);
    this.tell(`${pick.title}: ${s.result}`);
  }

  // ---- the duel -------------------------------------------------------------------------------

  private gather(a: OnlinePlayer, b: OnlinePlayer, at: number): void {
    const s = this.s, pick = s.pick!;
    s.phase = 'gathering';
    s.at = at;
    this.ready.clear();
    this.gatherMs = GATHER_MS;
    this.take(a, FATED_RING.corners[0]);
    this.take(b, FATED_RING.corners[1]);
    if (a.mapId !== FATED_ARENA_ID || b.mapId !== FATED_ARENA_ID) return this.callOff();
    this.tell(`${pick.title}: ${pick.a} and ${pick.b} are in the ring! The stands are open. Press V to watch.`);
    this.sendAll();
  }

  private gathering(now: number): void {
    const pick = this.s.pick!;
    const a = this.ctx.playerById(pick.aId), b = this.ctx.playerById(pick.bId);
    if (!a || !b || a.mapId !== FATED_ARENA_ID || b.mapId !== FATED_ARENA_ID) return this.callOff(a?.mapId === FATED_ARENA_ID ? pick.bId : pick.aId);
    if (now < this.s.at - COUNT_MS) return;
    const ok = this.duels?.startFated(a, b, {
      onFight: () => {
        for (const id of [pick.aId, pick.bId]) { const p = this.ctx.playerById(id); if (p) this.mend(p); }
        this.s.phase = 'fight';
        this.s.at = this.ctx.now();
        this.sendAll();
      },
      onEnd: (end) => this.ended(end),
    });
    if (!ok) return this.callOff();
    this.s.phase = 'countdown';
    this.sendAll();
  }

  /** It cannot start now: everybody goes back and the next hour counts. */
  private callOff(leftId?: string): void {
    const s = this.s, pick = s.pick!;
    const stayed = leftId === pick.aId ? pick.bId : leftId === pick.bId ? pick.aId : undefined;
    if (stayed && !s.came.includes(stayed)) s.came.push(stayed);
    s.phase = 'announced'; // before anybody moves: moving calls back in here
    this.reschedule(this.ctx.now());
    this.emptyArena();
    if (s.phase === 'announced') this.tell(`${pick.title} is called off${leftId ? `: ${leftId === pick.aId ? pick.a : pick.b} left the ring` : ''}. Fate will try again. Press V for the hour.`);
    this.dirty = true;
  }

  private ended(end: FatedEnd): void {
    const s = this.s, pick = s.pick;
    if (!pick || !this.live) return;
    if (!end.winnerId) return this.callOff(end.leftId);
    const aWon = end.winnerId === pick.aId, winner = aWon ? pick.a : pick.b, loser = aWon ? pick.b : pick.a;
    s.winnerId = end.winnerId;
    s.result = end.leftId ? `${loser} left the ring. ${winner} stands alone in it.`
      : end.note === 'time' ? `Time ran out with ${winner} standing taller.`
        : `${winner} brought ${loser} down.`;
    s.victor = { id: end.winnerId, title: pick.title };
    this.remember(winner, loser);
    const now = this.ctx.now();
    s.recent.push({ pair: pairKey(pick.aId, pick.bId), label: `${pick.a} vs ${pick.b}`, at: now });
    this.close(now);
    for (const id of [pick.aId, pick.bId]) {
      const p = this.ctx.playerById(id);
      if (!p || id === end.leftId) continue;
      this.mend(p);
      const purse = PURSE[p.char.rank];
      this.ctx.grantGlyph(id, purse, 'rivals:purse');
      this.ctx.send(id, { t: 'notify', kind: 'loot', text: `The ring thanks you: ${purse.toLocaleString('en-US')} Glyph.` });
    }
    this.tell(`${pick.title} is decided. ${s.result}`);
  }

  private remember(winner: string, loser: string): void {
    this.s.past = [{ week: this.s.week, title: this.s.pick!.title, winner, loser }, ...this.s.past].slice(0, 30);
  }

  private close(endedAt: number): void {
    this.s.phase = 'done';
    this.s.endedAt = endedAt;
    this.s.recent = this.s.recent.slice(-20);
    this.ready.clear();
    this.save();
    this.sendAll();
  }

  // ---- telling people ----------------------------------------------------------------------------

  private tell(text: string): void { this.ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text, time: this.ctx.now(), system: true }); }
  private note(id: string, text: string): void { this.ctx.send(id, { t: 'notify', kind: 'event', text }); }
  private crowd(): number { return this.ctx.playersOnMap(FATED_ARENA_ID).filter((p) => !this.isRival(p.id)).length; }

  private side(id: string): RivalSide | null {
    const online = this.ctx.playerById(id);
    const c = online?.char ?? this.ctx.storage.get<CharacterState>('characters', id);
    if (!c?.genome) return null;
    const { palette, appearance, elements, flags } = c.genome;
    return {
      id, name: c.genome.display, rank: c.rank, rankPower: c.genome.rankPower, level: c.level, look: { palette, appearance, elements, flags },
      online: !!online, ...(this.ready.has(id) ? { ready: true } : {}),
    };
  }

  /** The state without the part that differs per player. */
  private view(): Omit<RivalryState, 'watching'> | null {
    const { pick, phase, week, at, winnerId, result, past } = this.s;
    const a = pick && this.side(pick.aId), b = pick && this.side(pick.bId);
    if (!pick || !a || !b) return null;
    return {
      week, title: pick.title, story: pick.story, a, b, phase, at, spectators: this.crowd(),
      ...(winnerId ? { winnerId } : {}), ...(result ? { result } : {}), past: past.slice(0, PAST_SHOWN),
    };
  }

  private sendTo(p: OnlinePlayer, v = this.view()): void {
    p.send({ t: 'rivalry', state: v && { ...v, watching: p.mapId === FATED_ARENA_ID && !this.isRival(p.id) } });
  }
  private sendAll(): void {
    this.dirty = false;
    const v = this.view();
    for (const p of this.ctx.players()) this.sendTo(p, v);
  }

  // ---- dev -----------------------------------------------------------------------------------------

  /** `/rivals` picks a pair now; `/rivals Fire Ice` sets that pair and starts as soon as both are online. */
  force(nameA?: string, nameB?: string): string {
    if (this.live) return 'A duel is on already.';
    if (!nameA || !nameB) {
      if (this.s.pick) this.newWeek(this.ctx.now());
      void this.pickPair().then((ok) => { if (!ok) this.ctx.log('legend', 'no fitting rivals'); });
      return 'Looking for rivals.';
    }
    const find = (n: string) => this.ctx.playerByName(n)?.char ?? this.ctx.storage.all<CharacterState>('characters').find((c) => c.genome?.display.toLowerCase() === n.toLowerCase());
    const a = find(nameA), b = find(nameB);
    if (!a || !b || a.id === b.id) return 'Two different names of this world, please.';
    const rel = this.hub.relations.peek(a.genome, b.genome);
    this.announce(a, b, rel.rivalTitle, rel.story);
    this.ready.add(a.id).add(b.id);
    this.gatherMs = 15 * SECOND;
    return `${a.genome.display} against ${b.genome.display}.`;
  }
}
