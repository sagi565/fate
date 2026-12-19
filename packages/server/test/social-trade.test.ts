import { describe, expect, it } from 'vitest';
import { RANK_MARKET_TAX } from '@fate/shared';
import { makeWorld } from './social-fake';
import type { World, FakePlayer } from './social-fake';

function openTrade(w: World, a: FakePlayer, b: FakePlayer): string {
  w.msg(a, { t: 'tradeRequest', targetName: b.name });
  const inv = w.last(b, 'tradeInvite')!;
  w.msg(b, { t: 'tradeAccept', tradeId: inv.tradeId });
  return inv.tradeId;
}

function lockAndConfirm(w: World, a: FakePlayer, b: FakePlayer, id: string) {
  w.advance(3_100);
  w.msg(a, { t: 'tradeLock', tradeId: id });
  w.msg(b, { t: 'tradeLock', tradeId: id });
  w.msg(a, { t: 'tradeConfirm', tradeId: id });
  w.msg(b, { t: 'tradeConfirm', tradeId: id });
}

describe('trade', () => {
  it('swaps items and Glyph atomically, taxing Glyph at the payer’s rank', () => {
    const w = makeWorld();
    const a = w.add('Kevin', { rank: 'E', glyph: 10_000, inventory: [{ itemId: 'wpn_sword_t2', qty: 1, uid: 'a1', enhance: 3 }, { itemId: 'potion_hp_s', qty: 20, uid: 'a2' }] });
    const b = w.add('Banana', { rank: 'A', glyph: 500, inventory: [{ itemId: 'potion_hp_s', qty: 90, uid: 'b1' }] });
    const id = openTrade(w, a, b);
    w.msg(a, { t: 'tradeOffer', tradeId: id, items: [{ uid: 'a1', qty: 1 }, { uid: 'a2', qty: 15 }], glyph: 1000 });
    lockAndConfirm(w, a, b, id);

    expect(w.last(a, 'trade')!.status).toBe('done');
    expect(a.char.inventory.find((e) => e.uid === 'a1')).toBeUndefined();
    expect(a.char.inventory.find((e) => e.uid === 'a2')!.qty).toBe(5);
    const sword = b.char.inventory.find((e) => e.itemId === 'wpn_sword_t2')!;
    expect(sword.enhance).toBe(3); // enhancement travels with the item
    const potions = b.char.inventory.filter((e) => e.itemId === 'potion_hp_s').reduce((s, e) => s + e.qty, 0);
    expect(potions).toBe(105);
    expect(b.char.inventory.find((e) => e.uid === 'b1')!.qty).toBe(100); // merged into the existing stack up to its limit
    expect(a.char.glyph).toBe(9_000);
    expect(b.char.glyph).toBe(500 + 1000 - Math.floor(1000 * RANK_MARKET_TAX.E));
    expect(a.char.ledger.tradesDone).toBe(1);
  });

  it('refuses bound items and equipped items', () => {
    const w = makeWorld();
    const crown = { itemId: 'arm_helmet_sovereign', qty: 1, uid: 'c1' };
    const sword = { itemId: 'wpn_sword_t1', qty: 1, uid: 's1' };
    const a = w.add('Light', { rank: 'S', inventory: [crown, sword] });
    a.char.equipment = { weapon: sword };
    const b = w.add('Kevin', { rank: 'E' });
    const id = openTrade(w, a, b);
    w.msg(a, { t: 'tradeOffer', tradeId: id, items: [{ uid: 'c1', qty: 1 }], glyph: 0 });
    w.msg(a, { t: 'tradeOffer', tradeId: id, items: [{ uid: 's1', qty: 1 }], glyph: 0 });
    expect(w.errors(a).filter((c) => c === 'trade.invalid')).toHaveLength(2);
  });

  it('cannot duplicate: items that vanish before the final confirm cancel the trade', () => {
    const w = makeWorld();
    const a = w.add('Kevin', { inventory: [{ itemId: 'mat_dragon_scale', qty: 5, uid: 'd1' }] });
    const b = w.add('Banana', { glyph: 100 });
    const id = openTrade(w, a, b);
    w.msg(a, { t: 'tradeOffer', tradeId: id, items: [{ uid: 'd1', qty: 5 }], glyph: 0 });
    w.advance(3_100);
    w.msg(a, { t: 'tradeLock', tradeId: id });
    w.msg(b, { t: 'tradeLock', tradeId: id });
    w.msg(a, { t: 'tradeConfirm', tradeId: id });
    // Kevin sells the scales to an NPC behind the trade window...
    w.ctx.takeItem(a.id, 'd1', 5);
    w.msg(b, { t: 'tradeConfirm', tradeId: id });
    expect(w.last(b, 'trade')!.status).toBe('cancelled');
    expect(b.char.inventory).toHaveLength(0);
    // ...and a replayed confirm after the fact does nothing.
    w.msg(b, { t: 'tradeConfirm', tradeId: id });
    expect(b.char.inventory).toHaveLength(0);
  });

  it('a completed trade cannot be confirmed twice', () => {
    const w = makeWorld();
    const a = w.add('Kevin', { glyph: 1000 });
    const b = w.add('Banana', { glyph: 0 });
    const id = openTrade(w, a, b);
    w.msg(a, { t: 'tradeOffer', tradeId: id, items: [], glyph: 1000 });
    lockAndConfirm(w, a, b, id);
    const after = b.char.glyph;
    w.msg(a, { t: 'tradeConfirm', tradeId: id });
    w.msg(b, { t: 'tradeConfirm', tradeId: id });
    expect(b.char.glyph).toBe(after);
    expect(a.char.glyph).toBe(0);
  });

  it('changing an offer drops both locks and enforces a re-lock delay', () => {
    const w = makeWorld();
    const a = w.add('Kevin', { glyph: 1000 });
    const b = w.add('Banana', { glyph: 1000 });
    const id = openTrade(w, a, b);
    w.advance(3_100);
    w.msg(a, { t: 'tradeLock', tradeId: id });
    w.msg(b, { t: 'tradeLock', tradeId: id });
    w.msg(b, { t: 'tradeOffer', tradeId: id, items: [], glyph: 1 });
    const view = w.last(a, 'trade')!;
    expect(view.you.locked).toBe(false);
    expect(view.them.locked).toBe(false);
    w.msg(a, { t: 'tradeLock', tradeId: id });
    expect(w.errors(a)).toContain('trade.wait');
    w.msg(a, { t: 'tradeConfirm', tradeId: id });
    expect(w.errors(a)).toContain('trade.unlocked');
  });

  it('cancels when a trader leaves', () => {
    const w = makeWorld();
    const a = w.add('Kevin', { glyph: 1000 });
    const b = w.add('Banana');
    const id = openTrade(w, a, b);
    w.msg(a, { t: 'tradeOffer', tradeId: id, items: [], glyph: 1000 });
    w.remove(b);
    expect(w.last(a, 'trade')!.status).toBe('cancelled');
    expect(a.char.glyph).toBe(1000);
  });
});
