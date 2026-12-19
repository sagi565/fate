// ============================================================================
// Direct player-to-player trade.
//
//   request → accept → both sides offer (items + Glyph)
//   → both Lock → both Confirm → atomic swap (re-validated against live state)
//
// Any change to an offer drops both locks and starts a short re-lock delay, so
// nobody can swap an item at the last second. Bound items never move. Glyph is
// taxed at the payer's RANK_MARKET_TAX — the tax leaves the economy (sink).
// ============================================================================
import { RANK_MARKET_TAX } from '@fate/shared';
import type { InventoryEntry, ItemDef } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { stackLimit } from '../../content/items';
import { SECOND, bumpLedger, fail, fmt, makeId, notify } from './util';

export const TRADE_INVITE_TTL = 30 * SECOND;
export const TRADE_RELOCK_MS = 3 * SECOND;
export const TRADE_MAX_SLOTS = 12;
export const TRADE_IDLE_MS = 5 * 60 * SECOND;

interface Offer { items: { uid: string; qty: number }[]; glyph: number; locked: boolean; confirmed: boolean }

export interface Trade {
  id: string;
  a: string;
  b: string;
  offers: Record<string, Offer>;
  status: 'open' | 'done' | 'cancelled';
  relockAt: number;
  touchedAt: number;
}

export function tradeTax(glyph: number, rank: keyof typeof RANK_MARKET_TAX): number {
  return Math.floor(glyph * RANK_MARKET_TAX[rank]);
}

const emptyOffer = (): Offer => ({ items: [], glyph: 0, locked: false, confirmed: false });

export class TradeService {
  private trades = new Map<string, Trade>();
  private byPlayer = new Map<string, string>();
  private uidSeq = 0;

  constructor(private hub: Hub) {}
  private get ctx() { return this.hub.ctx; }

  tradeOf(playerId: string): Trade | undefined {
    const id = this.byPlayer.get(playerId);
    const t = id ? this.trades.get(id) : undefined;
    return t && t.status === 'open' ? t : undefined;
  }

  request(p: OnlinePlayer, targetName: string): void {
    const { ctx } = this;
    const target = ctx.playerByName(targetName);
    if (!target) return fail(ctx, p.id, 'trade.notFound', `${targetName} is not online.`);
    if (target.id === p.id) return fail(ctx, p.id, 'trade.self', 'You cannot trade with yourself.');
    if (target.mapId !== p.mapId) return fail(ctx, p.id, 'trade.far', `${target.name} must be on the same map to trade.`);
    if (this.tradeOf(p.id) || this.tradeOf(target.id)) return fail(ctx, p.id, 'trade.busy', 'One of you is already trading.');
    const tradeId = makeId('trd', ctx.now());
    this.hub.invites.add({
      key: `trade:${tradeId}`, kind: 'trade', toId: target.id, fromId: p.id, fromName: p.name,
      expiresAt: ctx.now() + TRADE_INVITE_TTL,
      accept: () => this.open(tradeId, p.id, target.id),
      decline: () => notify(ctx, p.id, `${target.name} declined to trade.`),
    });
    ctx.send(target.id, { t: 'tradeInvite', tradeId, from: p.name });
    notify(ctx, p.id, `Trade request sent to ${target.name}.`);
  }

  accept(p: OnlinePlayer, tradeId: string): void {
    const inv = this.hub.invites.take(p.id, `trade:${tradeId}`);
    if (!inv) return fail(this.ctx, p.id, 'trade.noInvite', 'That trade request has expired.');
    inv.accept();
  }

  private open(id: string, aId: string, bId: string): void {
    const { ctx } = this;
    const a = ctx.playerById(aId), b = ctx.playerById(bId);
    if (!a || !b) return fail(ctx, bId, 'trade.gone', 'Your trade partner left.');
    if (this.tradeOf(aId) || this.tradeOf(bId)) return fail(ctx, bId, 'trade.busy', 'One of you is already trading.');
    if (a.mapId !== b.mapId) return fail(ctx, bId, 'trade.far', 'You must be on the same map to trade.');
    const now = ctx.now();
    const trade: Trade = { id, a: aId, b: bId, offers: { [aId]: emptyOffer(), [bId]: emptyOffer() }, status: 'open', relockAt: now, touchedAt: now };
    this.trades.set(id, trade);
    this.byPlayer.set(aId, id);
    this.byPlayer.set(bId, id);
    this.push(trade);
  }

  private mine(p: OnlinePlayer, tradeId: string): Trade | undefined {
    const t = this.tradeOf(p.id);
    if (!t || t.id !== tradeId) { fail(this.ctx, p.id, 'trade.none', 'That trade is no longer open.'); return undefined; }
    return t;
  }

  offer(p: OnlinePlayer, tradeId: string, items: { uid: string; qty: number }[], glyph: number): void {
    const { ctx } = this;
    const t = this.mine(p, tradeId);
    if (!t) return;
    if (!Array.isArray(items) || items.length > TRADE_MAX_SLOTS) return fail(ctx, p.id, 'trade.slots', `At most ${TRADE_MAX_SLOTS} item slots per trade.`);
    const g = Number.isInteger(glyph) && glyph >= 0 ? glyph : -1;
    const clean = items.map((i) => ({ uid: String(i?.uid ?? ''), qty: Number(i?.qty) }));
    const problem = validateOffer(p, clean, g, (id) => ctx.itemDef(id));
    if (problem) return fail(ctx, p.id, 'trade.invalid', problem);
    t.offers[p.id] = { items: clean, glyph: g, locked: false, confirmed: false };
    const other = t.a === p.id ? t.b : t.a;
    t.offers[other].locked = false;
    t.offers[other].confirmed = false;
    t.relockAt = ctx.now() + TRADE_RELOCK_MS;
    t.touchedAt = ctx.now();
    this.push(t);
  }

  lock(p: OnlinePlayer, tradeId: string): void {
    const t = this.mine(p, tradeId);
    if (!t) return;
    if (this.ctx.now() < t.relockAt) return fail(this.ctx, p.id, 'trade.wait', 'The offer just changed — look it over before locking.');
    t.offers[p.id].locked = true;
    t.touchedAt = this.ctx.now();
    this.push(t);
  }

  confirm(p: OnlinePlayer, tradeId: string): void {
    const t = this.mine(p, tradeId);
    if (!t) return;
    if (!t.offers[t.a].locked || !t.offers[t.b].locked) return fail(this.ctx, p.id, 'trade.unlocked', 'Both sides must lock before confirming.');
    t.offers[p.id].confirmed = true;
    t.touchedAt = this.ctx.now();
    if (t.offers[t.a].confirmed && t.offers[t.b].confirmed) this.execute(t);
    else this.push(t);
  }

  cancel(p: OnlinePlayer, tradeId: string): void {
    const t = this.tradeOf(p.id);
    if (!t || t.id !== tradeId) return;
    this.close(t, 'cancelled', `${p.name} cancelled the trade.`);
  }

  /** Cancel any open trade involving this player (logout, map change, death). */
  abort(playerId: string, reason: string): void {
    const t = this.tradeOf(playerId);
    if (t) this.close(t, 'cancelled', reason);
  }

  private close(t: Trade, status: 'done' | 'cancelled', line?: string): void {
    t.status = status;
    this.push(t);
    this.trades.delete(t.id);
    for (const id of [t.a, t.b]) {
      if (this.byPlayer.get(id) === t.id) this.byPlayer.delete(id);
      if (line && this.ctx.playerById(id)) notify(this.ctx, id, line, status === 'done' ? 'success' : 'info');
    }
  }

  /** The swap. Everything is validated first; nothing is mutated unless all checks pass. */
  private execute(t: Trade): void {
    const { ctx } = this;
    const a = ctx.playerById(t.a), b = ctx.playerById(t.b);
    if (!a || !b) return this.close(t, 'cancelled', 'Your trade partner left.');
    const oa = t.offers[t.a], ob = t.offers[t.b];
    const def = (id: string) => ctx.itemDef(id);
    const problem = validateOffer(a, oa.items, oa.glyph, def) ?? validateOffer(b, ob.items, ob.glyph, def);
    if (problem) return this.close(t, 'cancelled', `Trade failed: ${problem}`);
    // close first: a second confirm arriving re-entrantly finds no open trade
    t.status = 'done';
    this.trades.delete(t.id);
    this.byPlayer.delete(t.a);
    this.byPlayer.delete(t.b);

    const movedA = this.extract(a, oa.items);
    const movedB = this.extract(b, ob.items);
    for (const e of movedA) this.deposit(b, e);
    for (const e of movedB) this.deposit(a, e);

    const taxA = tradeTax(oa.glyph, a.char.rank), taxB = tradeTax(ob.glyph, b.char.rank);
    a.char.glyph += -oa.glyph + (ob.glyph - taxB);
    b.char.glyph += -ob.glyph + (oa.glyph - taxA);

    bumpLedger(a.char, 'tradesDone');
    bumpLedger(b.char, 'tradesDone');
    ctx.log('social', `trade ${t.id}: ${a.name} -> ${b.name} [${oa.items.length} items, ${oa.glyph}g] / [${ob.items.length} items, ${ob.glyph}g] tax ${taxA + taxB}`);
    for (const [p, tax] of [[a, taxA], [b, taxB]] as const) {
      ctx.send(p.id, { t: 'selfPatch', patch: { inventory: p.char.inventory, glyph: p.char.glyph } });
      notify(ctx, p.id, tax > 0 ? `Trade complete. Market tax: ${fmt(tax)} Glyph.` : 'Trade complete.', 'success');
    }
    this.pushStatus(t, 'done');
  }

  /** Remove offered quantities from a player's inventory, returning the entries to hand over. */
  private extract(p: OnlinePlayer, items: { uid: string; qty: number }[]): InventoryEntry[] {
    const out: InventoryEntry[] = [];
    for (const { uid, qty } of items) {
      const idx = p.char.inventory.findIndex((e) => e.uid === uid);
      const entry = p.char.inventory[idx];
      if (qty >= entry.qty) {
        p.char.inventory.splice(idx, 1);
        out.push(entry);
      } else {
        entry.qty -= qty;
        out.push({ itemId: entry.itemId, qty, uid: this.newUid(), ...(entry.enhance ? { enhance: entry.enhance } : {}) });
      }
    }
    return out;
  }

  private deposit(p: OnlinePlayer, entry: InventoryEntry): void {
    const def = this.ctx.itemDef(entry.itemId);
    const limit = def ? stackLimit(def) : 1;
    let qty = entry.qty;
    if (limit > 1 && !entry.enhance) {
      for (const e of p.char.inventory) {
        if (qty <= 0) break;
        if (e.itemId !== entry.itemId || e.enhance || e.qty >= limit) continue;
        const add = Math.min(limit - e.qty, qty);
        e.qty += add;
        qty -= add;
      }
    }
    if (qty <= 0) return;
    if (qty === entry.qty && !p.char.inventory.some((e) => e.uid === entry.uid)) {
      p.char.inventory.push(entry);
    } else {
      p.char.inventory.push({ ...entry, qty, uid: this.newUid() });
    }
  }

  private newUid(): string {
    this.uidSeq++;
    return `tr${this.ctx.now().toString(36)}${this.uidSeq.toString(36)}`;
  }

  private entriesFor(p: OnlinePlayer | undefined, offer: Offer): InventoryEntry[] {
    if (!p) return [];
    return offer.items.flatMap(({ uid, qty }) => {
      const e = p.char.inventory.find((x) => x.uid === uid);
      return e ? [{ ...e, qty }] : [];
    });
  }

  private push(t: Trade): void { this.pushStatus(t, t.status); }

  private pushStatus(t: Trade, status: Trade['status']): void {
    const { ctx } = this;
    for (const [me, them] of [[t.a, t.b], [t.b, t.a]] as const) {
      const pm = ctx.playerById(me), pt = ctx.playerById(them);
      if (!pm) continue;
      const om = t.offers[me], ot = t.offers[them];
      ctx.send(me, {
        t: 'trade', tradeId: t.id, status,
        you: { items: this.entriesFor(pm, om), glyph: om.glyph, locked: om.locked, confirmed: om.confirmed },
        them: { name: pt?.name ?? '???', items: this.entriesFor(pt, ot), glyph: ot.glyph, locked: ot.locked, confirmed: ot.confirmed },
      });
    }
  }

  tick(): void {
    const now = this.ctx.now();
    for (const t of [...this.trades.values()]) {
      const a = this.ctx.playerById(t.a), b = this.ctx.playerById(t.b);
      if (!a || !b) this.close(t, 'cancelled', 'Your trade partner left.');
      else if (a.mapId !== b.mapId) this.close(t, 'cancelled', 'Trade cancelled: you are no longer on the same map.');
      else if (now - t.touchedAt > TRADE_IDLE_MS) this.close(t, 'cancelled', 'Trade timed out.');
    }
  }
}

/** Returns a human-readable problem, or undefined if the offer is valid right now. */
export function validateOffer(
  p: OnlinePlayer, items: { uid: string; qty: number }[], glyph: number, def: (id: string) => ItemDef | undefined,
): string | undefined {
  if (!Number.isInteger(glyph) || glyph < 0) return 'Invalid Glyph amount.';
  if (glyph > p.char.glyph) return `${p.name} does not have ${fmt(glyph)} Glyph.`;
  const equipped = new Set(Object.values(p.char.equipment ?? {}).map((e) => e?.uid).filter(Boolean));
  const seen = new Set<string>();
  for (const { uid, qty } of items) {
    if (seen.has(uid)) return 'The same item is offered twice.';
    seen.add(uid);
    if (!Number.isInteger(qty) || qty <= 0) return 'Invalid quantity.';
    const entry = p.char.inventory.find((e) => e.uid === uid);
    if (!entry) return `${p.name} no longer has an offered item.`;
    if (equipped.has(uid)) return 'Equipped items cannot be traded.';
    if (qty > entry.qty) return `${p.name} does not have enough of an offered item.`;
    const d = def(entry.itemId);
    if (!d) return 'Unknown item.';
    if (d.bound) return `${d.name} is bound to its owner and cannot be traded.`;
  }
  return undefined;
}
