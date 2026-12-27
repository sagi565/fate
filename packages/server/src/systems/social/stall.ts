// ============================================================================
// Player shops and the market board.
//
//   rent a plot → put goods on the counter (they leave the bag) → the shop
//   sells by itself, also while the owner hunts or is offline
//
// Goods live in the shop record, so nothing can be sold twice. Every deal
// changes goods, bag and Glyph in one go and is written in one transaction.
// The seller pays the market tax of their rank, half of it in a market city.
// Money earned while away waits in the till and is paid at the next login.
// ============================================================================
import {
  MARKET_PAGE, RANK_INDEX, STALL_LEASE_MS, STALL_MAX_PRICE, STALL_MIN_LEVEL, STALL_REACH, STALL_SLOTS, STALL_TITLE_MAX,
  itemFits, stallTaxRate,
  type InventoryEntry, type ItemDef, type MapDef, type MarketQuery, type MarketRow, type MarketSlot, type MyStall, type PlotDef,
  type Rank, type StallGood, type StallLook, type StallSale, type StallSign,
} from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import { INVENTORY_SLOTS } from '../../core/inventory';
import type { Hub } from './hub';
import { MINUTE, creditGlyphRaw, debitGlyph, fail, fmt, makeId, notify, posInt } from './util';

const COLLECTION = 'stalls';
const PRICES = 'stallPrices';
const SALES_KEPT = 20;
const PRICES_KEPT = 15;
const WARES_SHOWN = 3;
const LEASE_CHECK_MS = MINUTE;
const MAX_QTY = 9999;

interface Stall {
  ownerId: string; owner: string; rank: Rank; look: StallLook;
  title: string;
  mapId?: string; plotId?: string;
  /** the plot is kept until then; moves forward whenever the owner plays */
  until: number;
  goods: StallGood[];
  /** Glyph earned while the owner was away, and what sold */
  till: number; away: StallSale[];
  sales: StallSale[];
  earned: number;
}

/** What buyers paid for one, newest last. */
interface PriceBook { itemId: string; paid: number[]; sold: number }

export function marketSlotOf(def: ItemDef): MarketSlot {
  if (def.kind === 'equip') return def.slot ?? 'etc';
  return def.kind === 'cosmetic' ? 'look' : def.kind === 'consumable' ? 'use' : 'etc';
}

const isMarketCity = (map: MapDef | undefined): boolean => !!map?.npcs.some((n) => n.role === 'market');

export class StallService {
  private stalls = new Map<string, Stall>();
  private byPlot = new Map<string, Stall>();
  private nextLeaseCheck = 0;

  constructor(private hub: Hub) {
    for (const s of this.ctx.storage.all<Stall>(COLLECTION)) {
      this.stalls.set(s.ownerId, s);
      if (!s.plotId || !s.mapId) continue;
      // the world may have changed since: a shop never stands on a plot that is gone or taken
      if (this.plot(s.mapId, s.plotId) && !this.byPlot.has(this.key(s.mapId, s.plotId))) this.byPlot.set(this.key(s.mapId, s.plotId), s);
      else { delete s.mapId; delete s.plotId; this.save(s); }
    }
  }

  private get ctx() { return this.hub.ctx; }
  private key(mapId: string, plotId: string): string { return `${mapId}/${plotId}`; }
  private plot(mapId: string, plotId: string): PlotDef | undefined { return this.ctx.map(mapId)?.plots?.find((q) => q.id === plotId); }
  private place(s: Stall): string { return (s.mapId && this.ctx.map(s.mapId)?.name) || ''; }
  private taxOf(s: Stall): number { return stallTaxRate(s.rank, isMarketCity(s.mapId ? this.ctx.map(s.mapId) : undefined)); }

  /** The shop and everybody whose bag or purse changed with it, in one transaction. */
  private save(s: Stall, ...people: OnlinePlayer[]): void {
    this.ctx.storage.set(COLLECTION, s.ownerId, s);
    for (const p of people) this.ctx.storage.set('characters', p.id, p.char);
  }

  // ---- what people see ---------------------------------------------------------
  private sign(s: Stall): StallSign {
    return {
      plotId: s.plotId!, ownerId: s.ownerId, owner: s.owner, rank: s.rank, title: s.title, look: s.look,
      wares: s.goods.slice(0, WARES_SHOWN).map((g) => g.entry.itemId), count: s.goods.length,
    };
  }
  private signs(mapId: string): StallSign[] { return [...this.byPlot.values()].filter((s) => s.mapId === mapId).map((s) => this.sign(s)); }

  private showMap(mapId: string | undefined): void {
    if (mapId) this.ctx.broadcastMap(mapId, { t: 'stalls', mapId, signs: this.signs(mapId) });
  }

  mine(p: OnlinePlayer): void {
    const s = this.stalls.get(p.id);
    const stall: MyStall | null = s ? {
      title: s.title, goods: s.goods, slots: STALL_SLOTS[p.char.rank], tax: this.taxOf(s), sales: s.sales, earned: s.earned,
      ...(s.mapId && s.plotId ? { at: { mapId: s.mapId, place: this.place(s), plotId: s.plotId } } : {}),
    } : null;
    this.ctx.send(p.id, { t: 'stallMine', stall });
  }

  visit(p: OnlinePlayer, ownerId: string): void {
    const s = this.stalls.get(ownerId);
    if (!s?.plotId || s.mapId !== p.mapId) { this.ctx.send(p.id, { t: 'stall', stall: null }); return fail(this.ctx, p.id, 'stall.gone', 'That shop is closed.'); }
    if (!this.near(p, s)) return fail(this.ctx, p.id, 'stall.far', 'Walk closer to the shop.');
    this.ctx.send(p.id, { t: 'stall', stall: { ownerId: s.ownerId, owner: s.owner, rank: s.rank, title: s.title, look: s.look, goods: s.goods } });
  }

  private near(p: OnlinePlayer, s: Stall): boolean {
    const plot = s.mapId === p.mapId && s.plotId ? this.plot(s.mapId, s.plotId) : undefined;
    return !!plot && this.atPlot(p, plot);
  }
  private atPlot(p: OnlinePlayer, plot: PlotDef): boolean { return Math.abs(plot.x - p.x) <= STALL_REACH && Math.abs(plot.y - p.y) <= 70; }

  // ---- opening and closing --------------------------------------------------------
  private title(raw: unknown, p: OnlinePlayer): string {
    const t = String(raw ?? '').replace(/[\p{C}<>]/gu, ' ').replace(/\s+/g, ' ').trim();
    return [...t].slice(0, STALL_TITLE_MAX).join('') || [...`${p.name}'s shop`].slice(0, STALL_TITLE_MAX).join('');
  }

  private lookOf(p: OnlinePlayer): StallLook {
    const g = p.char.genome;
    return { appearance: g?.appearance, palette: g?.palette, elements: g?.elements ?? [], flags: g?.flags ?? [], rankPower: g?.rankPower ?? 0 };
  }

  open(p: OnlinePlayer, plotId: string, title: string): void {
    const { ctx } = this;
    const plot = this.plot(p.mapId, plotId);
    if (!plot) return fail(ctx, p.id, 'stall.plot', 'There is no plot here.');
    if (!this.atPlot(p, plot)) return fail(ctx, p.id, 'stall.far', 'Walk closer to the plot.');
    if (p.char.level < STALL_MIN_LEVEL) return fail(ctx, p.id, 'stall.level', `Shops are for level ${STALL_MIN_LEVEL} and above.`);
    const key = this.key(p.mapId, plotId);
    const there = this.byPlot.get(key);
    if (there) return fail(ctx, p.id, 'stall.taken', there.ownerId === p.id ? 'Your shop is already here.' : 'This plot is taken.');
    let s = this.stalls.get(p.id);
    const from = s?.mapId;
    if (s) this.vacate(s);
    else {
      s = { ownerId: p.id, owner: p.name, rank: p.char.rank, look: this.lookOf(p), title: '', until: 0, goods: [], till: 0, away: [], sales: [], earned: 0 };
      this.stalls.set(p.id, s);
    }
    s.title = this.title(title || s.title, p);
    s.mapId = p.mapId; s.plotId = plotId;
    this.byPlot.set(key, s);
    this.refresh(s, p);
    this.save(s);
    if (from && from !== p.mapId) this.showMap(from);
    this.showMap(p.mapId);
    this.mine(p);
    notify(ctx, p.id, from ? `Your shop moved to ${this.place(s)}.` : 'Your shop is open. Put something on the counter.', 'success');
  }

  rename(p: OnlinePlayer, title: string): void {
    const s = this.stalls.get(p.id);
    if (!s) return;
    s.title = this.title(title, p);
    this.save(s);
    this.showMap(s.mapId);
    this.mine(p);
  }

  private vacate(s: Stall): void {
    if (s.mapId && s.plotId) this.byPlot.delete(this.key(s.mapId, s.plotId));
    delete s.mapId; delete s.plotId;
  }

  /** Take the shop down. What does not fit in the bag stays in the storeroom. */
  close(p: OnlinePlayer): void {
    const { ctx } = this;
    const s = this.stalls.get(p.id);
    if (!s) return;
    const from = s.mapId;
    this.vacate(s);
    s.goods = s.goods.filter((g) => !this.giveBack(p, g.entry));
    this.save(s, p);
    this.showMap(from);
    this.bag(p);
    this.mine(p);
    notify(ctx, p.id, s.goods.length ? `Shop closed. Your bag is full: ${s.goods.length} goods wait in the storeroom.` : 'Shop closed. Your goods are back in your bag.', s.goods.length ? 'warning' : 'info');
  }

  private bag(p: OnlinePlayer): void { this.ctx.send(p.id, { t: 'selfPatch', patch: { inventory: p.char.inventory, glyph: p.char.glyph } }); }

  /** False (and nothing changes) when the bag has no room. */
  private giveBack(p: OnlinePlayer, entry: InventoryEntry): boolean {
    if (!entry.enhance) return this.ctx.giveItem(p.id, entry.itemId, entry.qty);
    if (p.char.inventory.length + entry.qty > INVENTORY_SLOTS) return false;
    for (let i = 0; i < entry.qty; i++) p.char.inventory.push({ itemId: entry.itemId, qty: 1, uid: makeId('st', this.ctx.now()), enhance: entry.enhance });
    return true;
  }

  // ---- goods ------------------------------------------------------------------------
  put(p: OnlinePlayer, uid: string, qtyRaw: number, priceRaw: number): void {
    const { ctx } = this;
    const s = this.stalls.get(p.id);
    if (!s?.plotId) return fail(ctx, p.id, 'stall.none', 'Open a shop on a free plot in a town first.');
    if (s.mapId !== p.mapId) return fail(ctx, p.id, 'stall.far', `Your shop is in ${this.place(s)}. Bring the goods there.`);
    const price = posInt(priceRaw, STALL_MAX_PRICE);
    if (!price) return fail(ctx, p.id, 'stall.price', 'Set a price in Glyph.');
    const entry = p.char.inventory.find((e) => e.uid === uid);
    const def = entry && ctx.itemDef(entry.itemId);
    if (!entry || !def) return fail(ctx, p.id, 'stall.item', 'You do not have that item.');
    if (def.bound) return fail(ctx, p.id, 'stall.bound', `${def.name} is bound to you and cannot be sold.`);
    const qty = posInt(qtyRaw, MAX_QTY);
    if (!qty || qty > entry.qty) return fail(ctx, p.id, 'stall.qty', 'Invalid quantity.');
    const enhance = entry.enhance;
    const same = def.kind === 'equip' ? undefined : s.goods.find((g) => g.entry.itemId === entry.itemId && g.price === price && !g.entry.enhance && !enhance && g.entry.qty + qty <= MAX_QTY);
    if (!same && s.goods.length >= STALL_SLOTS[p.char.rank]) return fail(ctx, p.id, 'stall.full', `The counter is full: rank ${p.char.rank} holds ${STALL_SLOTS[p.char.rank]} goods.`);
    if (!ctx.takeItem(p.id, uid, qty)) return fail(ctx, p.id, 'stall.item', 'You do not have that item.');
    if (same) { same.entry.qty += qty; this.changed(s, same.id, same); }
    else {
      const id = makeId('gd', ctx.now());
      const good: StallGood = { id, entry: { itemId: def.id, qty, uid: id, ...(enhance ? { enhance } : {}) }, price, at: ctx.now() };
      s.goods.push(good);
      this.changed(s, id, good);
    }
    this.save(s, p);
    this.showMap(s.mapId);
    this.mine(p);
  }

  price(p: OnlinePlayer, goodId: string, priceRaw: number): void {
    const s = this.stalls.get(p.id);
    const good = s?.goods.find((g) => g.id === goodId);
    const price = posInt(priceRaw, STALL_MAX_PRICE);
    if (!s || !good) return this.mine(p);
    if (!price) return fail(this.ctx, p.id, 'stall.price', 'Set a price in Glyph.');
    good.price = price;
    this.save(s);
    this.changed(s, goodId, good);
    this.mine(p);
  }

  /** From anywhere: the owner's own goods are always theirs to take. */
  take(p: OnlinePlayer, goodId: string): void {
    const s = this.stalls.get(p.id);
    const good = s?.goods.find((g) => g.id === goodId);
    if (!s || !good) return this.mine(p);
    if (!this.giveBack(p, good.entry)) return fail(this.ctx, p.id, 'stall.bag', 'Your bag is full.');
    s.goods = s.goods.filter((g) => g !== good);
    this.save(s, p);
    this.bag(p);
    this.changed(s, goodId, null);
    this.showMap(s.mapId);
    this.mine(p);
  }

  /** Tell people looking at this counter. */
  private changed(s: Stall, goodId: string, good: StallGood | null): void {
    if (s.mapId) this.ctx.broadcastMap(s.mapId, { t: 'stallGood', ownerId: s.ownerId, goodId, good });
  }

  // ---- buying ------------------------------------------------------------------------
  buy(p: OnlinePlayer, ownerId: string, goodId: string, qtyRaw: number, shown: number): void {
    const { ctx } = this;
    const s = this.stalls.get(ownerId);
    const good = s?.plotId ? s.goods.find((g) => g.id === goodId) : undefined;
    const gone = () => ctx.send(p.id, { t: 'stallGood', ownerId: String(ownerId), goodId: String(goodId), good: good ?? null });
    if (!s || !good) { gone(); return fail(ctx, p.id, 'stall.sold', 'Somebody was faster: that is gone.'); }
    if (s.ownerId === p.id) return fail(ctx, p.id, 'stall.own', 'That is your own shop.');
    if (!this.near(p, s) && !isMarketCity(ctx.map(p.mapId))) return fail(ctx, p.id, 'stall.far', 'Buy at the shop itself, or from the board in a market city.');
    if (good.price !== shown) { gone(); return fail(ctx, p.id, 'stall.changed', 'The price just changed. Look again.'); }
    const qty = posInt(qtyRaw, MAX_QTY);
    if (!qty) return fail(ctx, p.id, 'stall.qty', 'Invalid quantity.');
    if (qty > good.entry.qty) { gone(); return fail(ctx, p.id, 'stall.left', `Only ${good.entry.qty} left.`); }
    const total = good.price * qty;
    if (p.char.glyph < total) return fail(ctx, p.id, 'stall.funds', `You need ${fmt(total)} Glyph.`);
    if (!this.giveBack(p, { ...good.entry, qty })) return fail(ctx, p.id, 'stall.bag', 'Your bag is full.');
    debitGlyph(ctx, p, total);

    good.entry.qty -= qty;
    const left = good.entry.qty > 0 ? good : null;
    if (!left) s.goods = s.goods.filter((g) => g !== good);
    const got = total - Math.floor(total * this.taxOf(s));
    const sale: StallSale = { itemId: good.entry.itemId, qty, got, buyer: p.name, at: ctx.now() };
    s.sales = [sale, ...s.sales].slice(0, SALES_KEPT);
    s.earned += got;
    this.remember(sale.itemId, good.price);

    const name = `${qty > 1 ? `${qty}× ` : ''}${ctx.itemDef(sale.itemId)?.name ?? sale.itemId}`;
    const owner = ctx.playerById(s.ownerId);
    if (owner) {
      creditGlyphRaw(ctx, owner, got);
      notify(ctx, owner.id, `${p.name} bought ${name} from your shop: +${fmt(got)} Glyph.`, 'loot');
    } else { s.till += got; s.away = [sale, ...s.away].slice(0, SALES_KEPT); }
    this.save(s, p, ...(owner ? [owner] : []));
    this.bag(p);
    notify(ctx, p.id, `Bought ${name} from ${s.owner} for ${fmt(total)} Glyph.`, 'loot');
    this.changed(s, goodId, left);
    ctx.send(p.id, { t: 'stallGood', ownerId: s.ownerId, goodId, good: left, bought: true });
    if (!left) this.showMap(s.mapId);
    if (owner) this.mine(owner);
    ctx.log('social', `stall: ${p.name} bought ${qty}x ${sale.itemId} from ${s.owner} for ${total}g (tax ${total - got})`);
  }

  // ---- prices -------------------------------------------------------------------------
  private remember(itemId: string, price: number): void {
    const book = this.ctx.storage.get<PriceBook>(PRICES, itemId) ?? { itemId, paid: [], sold: 0 };
    this.ctx.storage.set(PRICES, itemId, { itemId, paid: [...book.paid, price].slice(-PRICES_KEPT), sold: book.sold + 1 });
  }

  /** The middle of what people really paid, else just under the cheapest on sale, else the item's worth. */
  hint(p: OnlinePlayer, itemId: string): void {
    const def = this.ctx.itemDef(itemId);
    if (!def) return;
    const book = this.ctx.storage.get<PriceBook>(PRICES, itemId);
    let lowest: number | undefined;
    for (const s of this.byPlot.values()) if (s.ownerId !== p.id) for (const g of s.goods) if (g.entry.itemId === itemId && (lowest === undefined || g.price < lowest)) lowest = g.price;
    const paid = [...(book?.paid ?? [])].sort((a, b) => a - b);
    const price = paid.length ? paid[Math.floor(paid.length / 2)] : lowest !== undefined ? Math.max(1, Math.floor(lowest * 0.98)) : Math.max(1, def.price);
    this.ctx.send(p.id, { t: 'stallHint', itemId, price, sold: book?.sold ?? 0, ...(lowest !== undefined ? { lowest } : {}) });
  }

  // ---- the market board -----------------------------------------------------------------
  market(p: OnlinePlayer, raw: MarketQuery): void {
    const { ctx } = this;
    const q: Required<MarketQuery> = {
      text: String(raw?.text ?? '').trim().toLowerCase().slice(0, 40), slot: raw?.slot ?? null, mine: !!raw?.mine,
      sort: raw?.sort ?? 'new', page: Math.max(0, Math.floor(Number(raw?.page) || 0)),
    };
    const found: { row: MarketRow; level: number }[] = [];
    let shops = 0;
    for (const s of this.byPlot.values()) {
      if (s.goods.length) shops++;
      for (const good of s.goods) {
        const def = ctx.itemDef(good.entry.itemId);
        if (!def) continue;
        if (q.slot && marketSlotOf(def) !== q.slot) continue;
        if (q.text && !def.name.toLowerCase().includes(q.text) && !s.owner.toLowerCase().includes(q.text)) continue;
        if (q.mine && !this.suits(p, def)) continue;
        found.push({ row: { ownerId: s.ownerId, owner: s.owner, rank: s.rank, place: this.place(s), good }, level: def.levelReq });
      }
    }
    const by = { new: (a, b) => b.row.good.at - a.row.good.at, cheap: (a, b) => a.row.good.price - b.row.good.price, dear: (a, b) => b.row.good.price - a.row.good.price, level: (a, b) => b.level - a.level || a.row.good.price - b.row.good.price } satisfies Record<string, (a: typeof found[number], b: typeof found[number]) => number>;
    found.sort(by[q.sort] ?? by.new);
    q.page = Math.min(q.page, Math.max(0, Math.ceil(found.length / MARKET_PAGE) - 1));
    ctx.send(p.id, {
      t: 'market', query: q, total: found.length, shops, here: isMarketCity(ctx.map(p.mapId)),
      rows: found.slice(q.page * MARKET_PAGE, (q.page + 1) * MARKET_PAGE).map((f) => f.row),
    });
  }

  /** Belongs to this name, and can be worn right now. */
  private suits(p: OnlinePlayer, def: ItemDef): boolean {
    return itemFits(def, p.char.genome) && p.char.level >= def.levelReq && (!def.rankReq || RANK_INDEX[p.char.rank] >= RANK_INDEX[def.rankReq]);
  }

  // ---- life of the world ------------------------------------------------------------------
  /** The owner plays: the plot stays theirs, and the shop shows them as they are now. */
  private refresh(s: Stall, p: OnlinePlayer): void {
    s.until = this.ctx.now() + STALL_LEASE_MS;
    s.owner = p.name; s.rank = p.char.rank; s.look = this.lookOf(p);
  }

  onJoin(p: OnlinePlayer): void {
    const { ctx } = this;
    const s = this.stalls.get(p.id);
    if (s) {
      const rank = s.rank;
      this.refresh(s, p);
      if (s.till > 0) {
        const n = s.away.reduce((a, x) => a + x.qty, 0);
        creditGlyphRaw(ctx, p, s.till);
        notify(ctx, p.id, `While you were away your shop sold ${n} ${n === 1 ? 'item' : 'items'}: +${fmt(s.till)} Glyph.`, 'success');
        s.till = 0; s.away = [];
      }
      if (!s.plotId && s.goods.length) notify(ctx, p.id, `Your shop lost its plot. ${s.goods.length} goods wait in the storeroom: open My Shop.`, 'warning');
      this.save(s, p);
      if (s.mapId && rank !== s.rank) this.showMap(s.mapId);
    }
    this.mine(p);
    this.onMap(p);
  }

  onMap(p: OnlinePlayer): void {
    if (this.ctx.map(p.mapId)?.plots?.length) this.ctx.send(p.id, { t: 'stalls', mapId: p.mapId, signs: this.signs(p.mapId) });
  }

  tick(): void {
    const now = this.ctx.now();
    if (now < this.nextLeaseCheck) return;
    this.nextLeaseCheck = now + LEASE_CHECK_MS;
    for (const s of [...this.byPlot.values()]) {
      const owner = this.ctx.playerById(s.ownerId);
      if (owner) {
        const rank = s.rank;
        this.refresh(s, owner);
        this.ctx.storage.set(COLLECTION, s.ownerId, s);
        if (rank !== s.rank) this.showMap(s.mapId);
      } else if (now > s.until) {
        const from = s.mapId;
        this.vacate(s);
        this.save(s);
        this.showMap(from);
      }
    }
  }
}
