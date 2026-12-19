// NPC shops: buy with the rank discount, sell back at 25%, rank-gated stock.
import { RANK_CLASS_NAME, RANK_SHOP_DISCOUNT } from '@fate/shared';
import type { ItemDef, MapDef, NpcDef } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { rankAllows, resolveShop, shopBuyPrice, shopSellPrice } from '../../content/shops';
import { getItem, stackLimit } from '../../content/items';
import { debitGlyph, fail, fmt, notify } from './util';

/** How close (px) a player must stand to an NPC to trade with it. */
export const NPC_REACH = 260;
export const SHOP_MAX_QTY = 999;

export class ShopService {
  constructor(private hub: Hub) {}
  private get ctx() { return this.hub.ctx; }

  /** Ctx item defs win (T3 may extend), our catalogue is the fallback. */
  item(id: string): ItemDef | undefined { return this.ctx.itemDef(id) ?? getItem(id); }

  private npcOn(p: OnlinePlayer, npcId: string): { npc: NpcDef; map: MapDef } | undefined {
    const map = this.ctx.map(p.mapId);
    const npc = map?.npcs.find((n) => n.id === npcId);
    return map && npc ? { npc, map } : undefined;
  }

  /** Open the shop window. */
  open(p: OnlinePlayer, npc: NpcDef, map: MapDef): void {
    const shop = resolveShop(npc, map);
    const rank = p.char.rank;
    if (shop.rankReq && !rankAllows(shop, rank)) {
      this.ctx.send(p.id, { t: 'npcDialog', npcId: npc.id, name: npc.name, lines: [`The ${shop.name} serves ${RANK_CLASS_NAME[shop.rankReq]}s and above. Step aside.`] });
      return;
    }
    const discount = RANK_SHOP_DISCOUNT[rank];
    const lines = [...shop.lines];
    if (discount > 0) lines.push(`As a ${RANK_CLASS_NAME[rank]}, you pay ${Math.round(discount * 100)}% less.`);
    this.ctx.send(p.id, {
      t: 'npcDialog', npcId: npc.id, name: npc.name, lines,
      shop: shop.items.filter((i) => rankAllows(i, rank)).map((i) => ({ itemId: i.id, price: shopBuyPrice(i, rank) })),
    });
  }

  buy(p: OnlinePlayer, npcId: string, itemId: string, qtyRaw: number): void {
    const { ctx } = this;
    const found = this.npcOn(p, npcId);
    if (!found || found.npc.role !== 'shop') return fail(ctx, p.id, 'shop.npc', 'There is no shop here.');
    if (Math.abs(found.npc.x - p.x) > NPC_REACH) return fail(ctx, p.id, 'shop.far', `Walk closer to ${found.npc.name}.`);
    const shop = resolveShop(found.npc, found.map);
    const item = shop.items.find((i) => i.id === itemId);
    if (!item) return fail(ctx, p.id, 'shop.stock', `${found.npc.name} does not sell that.`);
    if ((shop.rankReq && !rankAllows(shop, p.char.rank)) || !rankAllows(item, p.char.rank)) {
      return fail(ctx, p.id, 'shop.rank', `${item.name} is reserved for ${RANK_CLASS_NAME[item.rankReq ?? shop.rankReq ?? 'S']}s and above.`);
    }
    const qty = Math.floor(Number(qtyRaw));
    if (!Number.isFinite(qty) || qty < 1 || qty > SHOP_MAX_QTY) return fail(ctx, p.id, 'shop.qty', 'Invalid quantity.');
    if (item.kind === 'equip' && qty > 10) return fail(ctx, p.id, 'shop.qty', 'Buy equipment ten at a time at most.');
    const unit = shopBuyPrice(item, p.char.rank);
    const total = unit * qty;
    if (!debitGlyph(ctx, p, total)) return fail(ctx, p.id, 'shop.funds', `You need ${fmt(total)} Glyph.`);
    // Equipment never stacks: give one at a time so each piece gets its own uid.
    const per = item.kind === 'equip' ? 1 : Math.max(1, stackLimit(item));
    let given = 0;
    while (given < qty) {
      const n = Math.min(per, qty - given);
      if (!ctx.giveItem(p.id, item.id, n)) break;
      given += n;
    }
    if (given < qty) {
      p.char.glyph += unit * (qty - given);
      ctx.send(p.id, { t: 'selfPatch', patch: { glyph: p.char.glyph } });
      if (given === 0) return fail(ctx, p.id, 'shop.full', 'Your inventory is full.');
      notify(ctx, p.id, `Inventory full — bought ${given} of ${qty}. The rest was refunded.`, 'warning');
    } else {
      notify(ctx, p.id, `Bought ${qty > 1 ? `${qty}× ` : ''}${item.name} for ${fmt(unit * given)} Glyph.`, 'loot');
    }
    ctx.pushSelf(p.id);
  }

  sell(p: OnlinePlayer, uid: string, qtyRaw: number): void {
    const { ctx } = this;
    const map = ctx.map(p.mapId);
    const near = map?.npcs.some((n) => n.role === 'shop' && Math.abs(n.x - p.x) <= NPC_REACH);
    if (!near) return fail(ctx, p.id, 'shop.far', 'Find a shopkeeper to sell to.');
    const entry = p.char.inventory.find((e) => e.uid === uid);
    if (!entry) return fail(ctx, p.id, 'shop.item', 'You do not have that item.');
    if (Object.values(p.char.equipment ?? {}).some((e) => e?.uid === uid)) return fail(ctx, p.id, 'shop.equipped', 'Unequip it first.');
    const qty = Math.floor(Number(qtyRaw));
    if (!Number.isFinite(qty) || qty < 1 || qty > entry.qty) return fail(ctx, p.id, 'shop.qty', 'Invalid quantity.');
    const item = this.item(entry.itemId);
    if (!item) return fail(ctx, p.id, 'shop.item', 'The merchant does not recognise that item.');
    const value = shopSellPrice(item) * qty;
    if (!ctx.takeItem(p.id, uid, qty)) return fail(ctx, p.id, 'shop.item', 'Could not sell that item.');
    if (value > 0) ctx.grantGlyph(p.id, value, `shop:sell:${item.id}`);
    notify(ctx, p.id, `Sold ${qty > 1 ? `${qty}× ` : ''}${item.name} for ${fmt(value)} Glyph.`, 'loot');
    ctx.pushSelf(p.id);
  }
}
