import { describe, expect, it } from 'vitest';
import { RANK_SHOP_DISCOUNT } from '@fate/shared';
import { makeWorld } from './social-fake';
import { getItem } from '../src/content/items';
import { resolveShop, shopBuyPrice, shopSellPrice } from '../src/content/shops';

describe('NPC shops', () => {
  it('opens a shop dialog priced for the player’s rank', () => {
    const w = makeWorld();
    const s = w.add('Light', { rank: 'S' });
    const e = w.add('Kevin', { rank: 'E' });
    for (const p of [s, e]) w.social.onNpcInteract!(p, 'npc_general');
    const sShop = w.last(s, 'npcDialog')!.shop!;
    const eShop = w.last(e, 'npcDialog')!.shop!;
    const potion = getItem('potion_hp_s')!;
    expect(eShop.find((i) => i.itemId === 'potion_hp_s')!.price).toBe(potion.price);
    expect(sShop.find((i) => i.itemId === 'potion_hp_s')!.price).toBe(Math.round(potion.price * (1 - RANK_SHOP_DISCOUNT.S)));
  });

  it('buys with the rank discount, sells back at 25%', () => {
    const w = makeWorld();
    const a = w.add('Banana', { rank: 'A', glyph: 10_000, x: 120 });
    w.msg(a, { t: 'shopBuy', npcId: 'npc_general', itemId: 'potion_hp_m', qty: 10 });
    const unit = shopBuyPrice(getItem('potion_hp_m')!, 'A');
    expect(unit).toBe(Math.round(120 * 0.85));
    expect(a.char.glyph).toBe(10_000 - unit * 10);
    const entry = a.char.inventory.find((i) => i.itemId === 'potion_hp_m')!;
    expect(entry.qty).toBe(10);
    const before = a.char.glyph;
    w.msg(a, { t: 'shopSell', uid: entry.uid, qty: 4 });
    expect(a.char.glyph).toBe(before + shopSellPrice(getItem('potion_hp_m')!) * 4);
    expect(entry.qty).toBe(6);
  });

  it('refuses rank-gated stock and closed shops below their class', () => {
    const w = makeWorld();
    const a = w.add('Banana', { rank: 'A', glyph: 10_000_000, mapId: 'court' });
    w.social.onNpcInteract!(a, 'npc_court');
    expect(w.last(a, 'npcDialog')!.shop).toBeUndefined();
    w.msg(a, { t: 'shopBuy', npcId: 'npc_court', itemId: 'arm_helmet_sovereign', qty: 1 });
    expect(w.errors(a)).toContain('shop.rank');
    const s = w.add('Light', { rank: 'S', glyph: 10_000_000, mapId: 'court' });
    w.msg(s, { t: 'shopBuy', npcId: 'npc_court', itemId: 'arm_helmet_sovereign', qty: 1 });
    expect(s.char.inventory.some((i) => i.itemId === 'arm_helmet_sovereign')).toBe(true);
    expect(s.char.glyph).toBe(10_000_000 - shopBuyPrice(getItem('arm_helmet_sovereign')!, 'S'));
  });

  it('needs funds, proximity and stock', () => {
    const w = makeWorld();
    const p = w.add('Kevin', { glyph: 10, x: 120 });
    w.msg(p, { t: 'shopBuy', npcId: 'npc_general', itemId: 'potion_hp_m', qty: 1 });
    w.msg(p, { t: 'shopBuy', npcId: 'npc_general', itemId: 'wpn_hammer_t5', qty: 1 });
    p.x = 1500;
    w.msg(p, { t: 'shopBuy', npcId: 'npc_general', itemId: 'potion_hp_s', qty: 1 });
    expect(w.errors(p)).toEqual(['shop.funds', 'shop.stock', 'shop.far']);
    expect(p.char.glyph).toBe(10);
  });

  it('infers shops from NPC names', () => {
    const map = w0();
    const smith = map.npcs.find((n) => n.id === 'npc_weaponsmith')!;
    expect(resolveShop(smith, map).items.every((i) => i.slot === 'weapon')).toBe(true);
  });
});

function w0() { return makeWorld().ctx.map('town')!; }
