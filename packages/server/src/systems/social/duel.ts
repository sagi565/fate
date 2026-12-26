// ============================================================================
// Duels and the Throne Challenge.
//
// Duel: consent → 3s countdown → fight until one side drops to 1 HP (core
// clamps duel damage at 1 HP; a real death also ends it). Optional Glyph wager
// held in escrow; the winner takes the pot minus the market tax on the loser's
// stake. Rank duels move Fate Points (spec s4), with anti-farm limits per pair.
//
// Throne Challenge: a Noble (A) who has completed their FP ladder may challenge
// a Sovereign (S) once per week. The S answers or forfeits. Ranks stay fully
// active — the better name keeps every advantage. The winner takes the seat.
// ============================================================================
import { FP_LOSS_MULT, FP_PROMOTE, RANK_INDEX, RANK_MARKET_TAX } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { DAY, MINUTE, SECOND, WEEK, bumpLedger, creditGlyphRaw, debitGlyph, fail, fmt, makeId, notify, posInt } from './util';

export const DUEL_INVITE_TTL = 30 * SECOND;
export const DUEL_COUNTDOWN_MS = 3 * SECOND;
export const DUEL_TIME_LIMIT = 3 * MINUTE;
export const DUEL_MAX_WAGER = 10_000_000;
export const DUEL_FP_PAIR_COOLDOWN = DAY;
export const DUEL_FP_PAIR_MAX_30D = 3;
export const DUEL_FP_WIN_UP = 120;      // × rank steps, for beating a higher rank
export const DUEL_FP_LOSS_DOWN = 150;   // × rank steps, for losing to a lower rank
export const DUEL_FP_EVEN_WIN = 20;
export const DUEL_FP_EVEN_LOSS = 10;

export const THRONE_INVITE_TTL = 2 * MINUTE;
export const THRONE_TIME_LIMIT = 5 * MINUTE;
export const THRONE_COOLDOWN = WEEK;
export const THRONE_DEFEND_FP = 500;
/** Failing the trial costs 25% of the A ladder, as an absolute amount (spec s4). */
export const THRONE_FAIL_FP = 0.25 * FP_PROMOTE.A;

/** 'fated' = the weekly duel of opposed names (systems/legend/rivals.ts): for honour only, and always with a winner */
export type DuelKind = 'duel' | 'throne' | 'fated';

/** How a fated duel ended. No winner = it was called off before the bell. */
export interface FatedEnd { winnerId: string | null; note?: string; leftId?: string }
export interface FatedHooks { onFight(): void; onEnd(end: FatedEnd): void }

export interface Duel {
  id: string;
  kind: DuelKind;
  a: string;          // challenger
  b: string;          // challenged
  aName: string; bName: string;
  wager: number;
  status: 'pending' | 'countdown' | 'fight' | 'done';
  mapId: string;
  fightAt: number;
  endsAt: number;
  fated?: FatedHooks;
}

interface ThroneLog { sDefendedAt: Record<string, number>; challengedAt: Record<string, number> }
interface PairLog { exchanges: number[] }

export class DuelService {
  private duels = new Map<string, Duel>();
  private byPlayer = new Map<string, string>();

  constructor(private hub: Hub) {}
  private get ctx() { return this.hub.ctx; }

  duelOf(playerId: string): Duel | undefined {
    const id = this.byPlayer.get(playerId);
    const d = id ? this.duels.get(id) : undefined;
    return d && d.status !== 'done' ? d : undefined;
  }

  /** Are these two locked in an active fight with each other? */
  fighting(a: string, b: string): boolean {
    const d = this.duelOf(a);
    return !!d && d.status === 'fight' && ((d.a === a && d.b === b) || (d.a === b && d.b === a));
  }

  // ---- the fated duel --------------------------------------------------------

  /** Two players already standing on the same map start to fight, without invitation or wager. */
  startFated(a: OnlinePlayer, b: OnlinePlayer, fated: FatedHooks): boolean {
    if (a.id === b.id || a.mapId !== b.mapId || this.duelOf(a.id) || this.duelOf(b.id)) return false;
    const now = this.ctx.now();
    const d: Duel = {
      id: makeId('fat', now), kind: 'fated', a: a.id, b: b.id, aName: a.name, bName: b.name, wager: 0, status: 'countdown', mapId: a.mapId,
      fightAt: now + DUEL_COUNTDOWN_MS, endsAt: now + DUEL_COUNTDOWN_MS + DUEL_TIME_LIMIT, fated,
    };
    this.duels.set(d.id, d);
    this.byPlayer.set(a.id, d.id);
    this.byPlayer.set(b.id, d.id);
    this.broadcast(d);
    return true;
  }

  /** Time is up, or both fell at once: whoever kept the larger share of their health. Dead even, the greater name stands. */
  private verdict(a: OnlinePlayer, b: OnlinePlayer): string {
    const share = (p: OnlinePlayer) => p.char.hp / Math.max(1, p.char.derived.maxHp);
    const name = (p: OnlinePlayer) => RANK_INDEX[p.char.rank] * 1000 + (p.char.genome?.rankPower ?? 0);
    return (share(a) - share(b) || name(a) - name(b)) >= 0 ? a.id : b.id;
  }

  // ---- duel requests ---------------------------------------------------------

  request(p: OnlinePlayer, targetName: string, wagerRaw?: unknown): void {
    const { ctx } = this;
    const target = ctx.playerByName(targetName);
    if (!target) return fail(ctx, p.id, 'duel.notFound', `${targetName} is not online.`);
    if (target.id === p.id) return fail(ctx, p.id, 'duel.self', 'You cannot duel yourself.');
    if (target.mapId !== p.mapId) return fail(ctx, p.id, 'duel.far', `${target.name} must be on the same map.`);
    if (ctx.map(p.mapId)?.stage) return fail(ctx, p.id, 'duel.stage', 'This ring is taken. Settle it outside.');
    if (this.duelOf(p.id) || this.duelOf(target.id)) return fail(ctx, p.id, 'duel.busy', 'One of you is already in a duel.');
    let wager = 0;
    if (wagerRaw !== undefined && wagerRaw !== '' && wagerRaw !== 0) {
      const w = posInt(wagerRaw, DUEL_MAX_WAGER);
      if (!w) return fail(ctx, p.id, 'duel.wager', `Wagers go up to ${fmt(DUEL_MAX_WAGER)} Glyph.`);
      if (p.char.glyph < w) return fail(ctx, p.id, 'duel.funds', 'You cannot cover that wager.');
      wager = w;
    }
    this.invite(p, target, 'duel', wager, DUEL_INVITE_TTL);
    notify(ctx, p.id, `Duel challenge sent to ${target.name}${wager ? ` for ${fmt(wager)} Glyph` : ''}.`);
  }

  private invite(p: OnlinePlayer, target: OnlinePlayer, kind: DuelKind, wager: number, ttl: number): Duel {
    const { ctx } = this;
    const now = ctx.now();
    const duel: Duel = { id: makeId(kind === 'throne' ? 'thr' : 'dul', now), kind, a: p.id, b: target.id, aName: p.name, bName: target.name, wager, status: 'pending', mapId: p.mapId, fightAt: 0, endsAt: now + ttl };
    this.duels.set(duel.id, duel);
    this.hub.invites.add({
      key: `duel:${duel.id}`, kind: kind === 'throne' ? 'throne' : 'duel', toId: target.id, fromId: p.id, fromName: p.name,
      expiresAt: now + ttl,
      accept: () => this.begin(duel.id),
      decline: () => this.declined(duel.id, false),
      expire: () => this.declined(duel.id, true),
    });
    ctx.send(target.id, { t: 'duelInvite', duelId: duel.id, from: p.name });
    return duel;
  }

  accept(p: OnlinePlayer, duelId: string): void {
    const inv = this.hub.invites.take(p.id, `duel:${duelId}`);
    if (!inv) return fail(this.ctx, p.id, 'duel.noInvite', 'That challenge has expired.');
    inv.accept();
  }

  private declined(duelId: string, timedOut: boolean): void {
    const d = this.duels.get(duelId);
    if (!d || d.status !== 'pending') return;
    this.duels.delete(duelId);
    const a = this.ctx.playerById(d.a), b = this.ctx.playerById(d.b);
    if (d.kind === 'throne') {
      // The Throne does not wait: refusing (or ignoring while present) forfeits the seat.
      if (a && b && b.char.rank === 'S' && a.char.rank === 'A') {
        this.throneOutcome(a, b, true, timedOut ? 'did not answer the challenge' : 'refused the challenge');
      } else if (a) notify(this.ctx, a.id, 'The Throne Challenge lapsed.');
      return;
    }
    if (a) notify(this.ctx, a.id, `${b?.name ?? 'Your opponent'} ${timedOut ? 'did not answer' : 'declined'} the duel.`);
  }

  private begin(duelId: string): void {
    const { ctx } = this;
    const d = this.duels.get(duelId);
    if (!d || d.status !== 'pending') return;
    const a = ctx.playerById(d.a), b = ctx.playerById(d.b);
    const abort = (msg: string) => { this.duels.delete(d.id); if (b) fail(ctx, b.id, 'duel.abort', msg); if (a) fail(ctx, a.id, 'duel.abort', msg); };
    if (!a || !b) return abort('Your opponent left.');
    if (a.mapId !== b.mapId) return abort('Duelists must be on the same map.');
    if (ctx.map(a.mapId)?.stage) return abort('This ring is taken. Settle it outside.');
    if (this.duelOf(a.id) || this.duelOf(b.id)) return abort('One of you is already in a duel.');
    if (this.hub.trade.tradeOf(a.id) || this.hub.trade.tradeOf(b.id)) return abort('Finish trading before duelling.');
    if (d.wager > 0) {
      if (a.char.glyph < d.wager || b.char.glyph < d.wager) return abort('Both duelists must be able to cover the wager.');
      debitGlyph(ctx, a, d.wager);
      debitGlyph(ctx, b, d.wager);
    }
    const now = ctx.now();
    d.status = 'countdown';
    d.mapId = a.mapId;
    d.fightAt = now + DUEL_COUNTDOWN_MS;
    d.endsAt = d.fightAt + (d.kind === 'throne' ? THRONE_TIME_LIMIT : DUEL_TIME_LIMIT);
    this.byPlayer.set(a.id, d.id);
    this.byPlayer.set(b.id, d.id);
    this.broadcast(d);
    if (d.kind === 'throne') {
      ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `THRONE CHALLENGE — ${a.name} faces the Sovereign ${b.name}. The seat goes to the victor.`, time: now, system: true });
    }
  }

  private broadcast(d: Duel, winner?: string): void {
    const status = d.status === 'pending' ? 'countdown' : d.status;
    // players see names; ids ride along for code that needs them
    const winnerName = winner === d.a ? d.aName : winner === d.b ? d.bName : undefined;
    const msg = { t: 'duel' as const, duelId: d.id, a: d.aName, b: d.bName, aId: d.a, bId: d.b, status, ...(winner ? { winner: winnerName ?? winner, winnerId: winner } : {}) };
    this.ctx.broadcastMap(d.mapId, msg);
    // the duelists always hear about it, even if one has just left the map
    for (const id of [d.a, d.b]) {
      const p = this.ctx.playerById(id);
      if (p && p.mapId !== d.mapId) this.ctx.send(id, msg);
    }
  }

  // ---- resolution ---------------------------------------------------------------

  /** Core reports a player kill; returns true if it was a duel kill (and was handled). */
  handleKill(killerId: string, victimId: string): boolean {
    const d = this.duelOf(victimId);
    if (!d || d.status !== 'fight') return false;
    if (killerId !== d.a && killerId !== d.b) return false;
    this.finish(d, killerId);
    return true;
  }

  /** Death from anything while in a duel = loss. */
  handleDeath(playerId: string): void {
    const d = this.duelOf(playerId);
    if (!d) return;
    if (d.status === 'fight') this.finish(d, d.a === playerId ? d.b : d.a);
    else this.cancel(d, 'The duel was called off.');
  }

  /** Leaving the map or the game forfeits. */
  forfeit(playerId: string, why: string): void {
    const d = this.duelOf(playerId);
    if (!d) return;
    if (d.status === 'fight') { this.finish(d, d.a === playerId ? d.b : d.a, why, playerId); return; }
    this.cancel(d, why, playerId);
  }

  private cancel(d: Duel, why: string, leftId?: string): void {
    d.status = 'done';
    this.duels.delete(d.id);
    this.release(d);
    this.refund(d);
    this.broadcast(d);
    if (d.fated) { d.fated.onEnd({ winnerId: null, note: why, leftId }); return; }
    for (const id of [d.a, d.b]) if (this.ctx.playerById(id)) notify(this.ctx, id, why);
  }

  private release(d: Duel): void {
    for (const id of [d.a, d.b]) {
      if (this.byPlayer.get(id) === d.id) this.byPlayer.delete(id);
      if (this.ctx.playerById(id)) this.ctx.setPvpFlag(id, 'duel', false);
    }
  }

  private refund(d: Duel): void {
    if (d.wager <= 0) return;
    for (const id of [d.a, d.b]) this.hub.pvp.credit(id, d.wager, `Duel wager of ${fmt(d.wager)} Glyph returned.`);
  }

  private finish(d: Duel, winnerId: string | null, note?: string, leftId?: string): void {
    const { ctx } = this;
    if (d.status === 'done') return;
    d.status = 'done';
    this.duels.delete(d.id);
    this.release(d);
    this.broadcast(d, winnerId ?? undefined);
    // honour only: no Fate Points, no wager, no deeds in the ledger
    if (d.fated) { d.fated.onEnd({ winnerId, note, leftId }); return; }
    const a = ctx.playerById(d.a), b = ctx.playerById(d.b);

    if (!winnerId) {
      this.refund(d);
      if (d.kind === 'throne' && a && b) {
        ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `The Throne Challenge ends in a stalemate. ${b.name} keeps the seat.`, time: ctx.now(), system: true });
      }
      for (const p of [a, b]) if (p) notify(ctx, p.id, 'Time! The duel ends in a draw.');
      return;
    }
    const loserId = winnerId === d.a ? d.b : d.a;
    const winner = ctx.playerById(winnerId), loser = ctx.playerById(loserId);
    if (winner) bumpLedger(winner.char, 'pvpWins');
    if (loser) bumpLedger(loser.char, 'pvpLosses');

    if (d.wager > 0) {
      const loserRank = loser?.char.rank ?? 'E';
      const tax = Math.floor(d.wager * RANK_MARKET_TAX[loserRank]);
      const pot = d.wager * 2 - tax;
      if (winner) { creditGlyphRaw(ctx, winner, pot); notify(ctx, winnerId, `You won ${fmt(pot)} Glyph.`, 'loot'); }
      else this.hub.pvp.credit(winnerId, pot, `Duel winnings: ${fmt(pot)} Glyph.`);
    }

    if (d.kind === 'throne') {
      if (winner && loser) {
        const challengerWon = winnerId === d.a;
        this.throneOutcome(challengerWon ? winner : loser, challengerWon ? loser : winner, challengerWon, note ?? 'was defeated in single combat');
      }
      return;
    }

    if (winner && loser) {
      this.rankDuelFp(winner, loser);
      ctx.broadcastMap(d.mapId, { t: 'chat', channel: 'map', from: 'Fate', text: `${winner.name} defeated ${loser.name} in a duel${note ? ` (${note})` : ''}.`, time: ctx.now(), system: true });
    }
  }

  /** Fate Points for a duel between different (or equal) ranks, limited per pair (anti-farm). */
  private rankDuelFp(winner: OnlinePlayer, loser: OnlinePlayer): void {
    const { ctx } = this;
    const key = [winner.id, loser.id].sort().join(':');
    const now = ctx.now();
    const log = ctx.storage.get<PairLog>('duelPairs', key) ?? { exchanges: [] };
    log.exchanges = log.exchanges.filter((t) => t > now - 30 * DAY);
    const last = log.exchanges[log.exchanges.length - 1] ?? -Infinity;
    if (now - last < DUEL_FP_PAIR_COOLDOWN || log.exchanges.length >= DUEL_FP_PAIR_MAX_30D) return;
    const steps = RANK_INDEX[loser.char.rank] - RANK_INDEX[winner.char.rank];
    const gain = steps > 0 ? DUEL_FP_WIN_UP * steps : steps === 0 ? DUEL_FP_EVEN_WIN : 0;
    const loss = steps > 0 ? DUEL_FP_LOSS_DOWN * steps : steps === 0 ? DUEL_FP_EVEN_LOSS : 0;
    if (gain) ctx.grantFatePoints(winner.id, gain, 'duel:win');
    if (loss) ctx.grantFatePoints(loser.id, -loss, 'duel:loss');
    log.exchanges.push(now);
    ctx.storage.set('duelPairs', key, log);
  }

  // ---- throne -------------------------------------------------------------------

  private throneLog(): ThroneLog {
    return this.ctx.storage.get<ThroneLog>('throne', 'log') ?? { sDefendedAt: {}, challengedAt: {} };
  }

  challengeThrone(p: OnlinePlayer, targetName: string): void {
    const { ctx } = this;
    if (p.char.rank !== 'A') return fail(ctx, p.id, 'throne.rank', 'Only a Noble (A) may challenge for the Throne.');
    if (p.char.fatePoints < FP_PROMOTE.A) {
      return fail(ctx, p.id, 'throne.ladder', `Complete your Fate ladder first (${fmt(p.char.fatePoints)} / ${fmt(FP_PROMOTE.A)} FP).`);
    }
    const target = ctx.playerByName(targetName);
    if (!target || target.char.rank !== 'S') return fail(ctx, p.id, 'throne.target', `${targetName} is not an online Sovereign.`);
    if (target.mapId !== p.mapId) return fail(ctx, p.id, 'throne.far', `Stand before ${target.name} — you must be on the same map.`);
    if (this.duelOf(p.id) || this.duelOf(target.id)) return fail(ctx, p.id, 'throne.busy', 'One of you is already in a duel.');
    const log = this.throneLog();
    const now = ctx.now();
    if (now - (log.challengedAt[p.id] ?? -Infinity) < THRONE_COOLDOWN) return fail(ctx, p.id, 'throne.cooldown', 'You may challenge for the Throne once per week.');
    if (now - (log.sDefendedAt[target.id] ?? -Infinity) < THRONE_COOLDOWN) return fail(ctx, p.id, 'throne.cooldown', `${target.name} has already answered a challenge this week.`);
    log.challengedAt[p.id] = now;
    log.sDefendedAt[target.id] = now;
    ctx.storage.set('throne', 'log', log);
    this.invite(p, target, 'throne', 0, THRONE_INVITE_TTL);
    notify(ctx, target.id, `${p.name} challenges you for the Throne! Accept within 2 minutes — refusing forfeits your seat.`, 'rank');
    notify(ctx, p.id, `You have challenged ${target.name} for the Throne.`, 'rank');
  }

  private throneOutcome(challenger: OnlinePlayer, sovereign: OnlinePlayer, challengerWon: boolean, how: string): void {
    const { ctx } = this;
    const now = ctx.now();
    if (challengerWon) {
      ctx.setRank(sovereign.id, 'A', `throne:lost to ${challenger.name}`);
      ctx.setRank(challenger.id, 'S', `throne:won from ${sovereign.name}`);
      ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `${sovereign.name} ${how}. ${challenger.name} takes the Throne and rises as a Sovereign!`, time: now, system: true });
      ctx.broadcastAll({ t: 'notify', kind: 'rank', text: `${challenger.name} has taken the Throne.` });
    } else {
      ctx.grantFatePoints(sovereign.id, THRONE_DEFEND_FP, 'throne:defended');
      ctx.grantFatePoints(challenger.id, -Math.round(THRONE_FAIL_FP / FP_LOSS_MULT.A), 'throne:failed');
      ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `${sovereign.name} defends the Throne against ${challenger.name}.`, time: now, system: true });
    }
  }

  // ---- tick ---------------------------------------------------------------------

  tick(): void {
    const { ctx } = this;
    const now = ctx.now();
    for (const d of [...this.duels.values()]) {
      if (d.status === 'pending') {
        if (now > d.endsAt + SECOND) this.duels.delete(d.id); // invite expiry already handled
        continue;
      }
      const a = ctx.playerById(d.a), b = ctx.playerById(d.b);
      if (!a || !b) { this.forfeit(!a ? d.a : d.b, 'Opponent left the field.'); continue; }
      if (a.mapId !== d.mapId || b.mapId !== d.mapId) { this.forfeit(a.mapId !== d.mapId ? d.a : d.b, 'fled the field'); continue; }
      if (d.status === 'countdown' && now >= d.fightAt) {
        d.status = 'fight';
        ctx.setPvpFlag(d.a, 'duel', true, { duelId: d.id, opponentId: d.b, kind: d.kind });
        ctx.setPvpFlag(d.b, 'duel', true, { duelId: d.id, opponentId: d.a, kind: d.kind });
        this.broadcast(d);
        d.fated?.onFight();
        continue;
      }
      if (d.status !== 'fight') continue;
      if (d.fated && (now >= d.endsAt || (a.char.hp <= 1 && b.char.hp <= 1))) { this.finish(d, this.verdict(a, b), now >= d.endsAt ? 'time' : undefined); continue; }
      const aDown = a.char.hp <= 1, bDown = b.char.hp <= 1;
      if (aDown || bDown) {
        if (aDown && bDown) this.finish(d, null);
        else this.finish(d, aDown ? d.b : d.a);
        continue;
      }
      if (now >= d.endsAt) this.finish(d, null);
    }
  }
}
