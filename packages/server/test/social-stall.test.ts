import { describe, expect, it } from 'vitest';
import { RANK_MARKET_TAX, STALL_LEASE_MS, STALL_SLOTS, itemFits } from '@fate/shared';
import type { InventoryEntry, NameGenome } from '@fate/shared';
import { MAPS as FAKE, makeWorld, type FakePlayer, type World } from './social-fake';
import { ITEMS, getItem } from '../src/content/items';
import { MAPS } from '../src/content/maps';
import { createSocial } from '../src/systems/social';

const market = MAPS.find((m) => m.id === 'town_market')!;
const home = MAPS.find((m) => m.id === 'town_hearthmere')!;
for (const m of [market, home]) if (!FAKE.includes(m)) FAKE.push(m);
const PLOT = home.plots![0], PLOT2 = home.plots![1], MPLOT = market.plots![0];
const bag = (...e: [string, number, number?][]): InventoryEntry[] => e.map(([itemId, qty, enhance], i) => ({ itemId, qty, uid: `b${i}`, ...(enhance ? { enhance } : {}) }));
const sword = ITEMS.find((i) => i.icon.startsWith('weapon:sword') && !i.bound)!;

function at(w: World, name: string, o: Parameters<World['add']>[1], plot = PLOT, mapId = home.id): FakePlayer {
  const p = w.add(name, { mapId, x: plot.x, level: 20, ...o });
  p.y = plot.y;
  return p;
}
function shop(w: World, inventory = bag(['potion_hp_m', 10], [sword.id, 1])) {
  const s = at(w, 'Seller', { rank: 'B', inventory });
  w.msg(s, { t: 'stallOpen', plotId: PLOT.id, title: 'Fine <b>things</b>' });
  return s;
}
const mine = (w: World, p: FakePlayer) => w.last(p, 'stallMine')!.stall!;
const total = (p: FakePlayer, id: string) => p.char.inventory.filter((e) => e.itemId === id).reduce((a, e) => a + e.qty, 0);

describe('player shops', () => {
  it('opens on a free plot, and everybody there sees it', () => {
    const w = makeWorld();
    const other = at(w, 'Other', {});
    const s = shop(w);
    expect(mine(w, s)).toMatchObject({ at: { mapId: home.id, plotId: PLOT.id, place: 'Hearthmere' }, slots: STALL_SLOTS.B });
    const sign = w.last(other, 'stalls')!.signs[0];
    expect(sign).toMatchObject({ plotId: PLOT.id, owner: 'Seller' });
    expect(sign.title).not.toContain('<');
    w.msg(other, { t: 'stallOpen', plotId: PLOT.id, title: 'x' });
    expect(w.errors(other)).toContain('stall.taken');
    w.msg(other, { t: 'stallOpen', plotId: MPLOT.id, title: 'x' });
    expect(w.errors(other)).toContain('stall.plot');
  });

  it('sells for the asked price, takes the tax and moves the goods', () => {
    const w = makeWorld();
    const s = shop(w);
    const b = at(w, 'Buyer', { glyph: 5000 });
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 6, price: 100 });
    expect(total(s, 'potion_hp_m')).toBe(4);
    w.msg(b, { t: 'stallVisit', ownerId: s.id });
    const good = w.last(b, 'stall')!.stall!.goods[0];
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: good.id, qty: 4, price: 100 });
    expect(b.char.glyph).toBe(4600);
    expect(total(b, 'potion_hp_m')).toBe(4);
    expect(s.char.glyph).toBe(400 - Math.floor(400 * RANK_MARKET_TAX.B));
    expect(mine(w, s).goods[0].entry.qty).toBe(2);
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: good.id, qty: 3, price: 100 });
    expect(w.errors(b)).toContain('stall.left');
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: good.id, qty: 2, price: 100 });
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: good.id, qty: 1, price: 100 });
    expect(w.errors(b)).toContain('stall.sold');
    expect(total(b, 'potion_hp_m')).toBe(6);
  });

  it('never creates or loses anything on bad requests', () => {
    const w = makeWorld();
    const s = shop(w, bag(['potion_hp_m', 5], [sword.id, 1, 7]));
    const b = at(w, 'Buyer', { glyph: 50 });
    for (const qty of [0, -1, 1.5, NaN, 6, Infinity]) w.msg(s, { t: 'stallPut', uid: 'b0', qty, price: 100 });
    for (const price of [0, -5, 1.2, NaN, 2e9]) w.msg(s, { t: 'stallPut', uid: 'b0', qty: 1, price });
    expect(mine(w, s).goods).toHaveLength(0);
    expect(total(s, 'potion_hp_m')).toBe(5);
    w.msg(s, { t: 'stallPut', uid: 'b1', qty: 1, price: 40 });
    const g = mine(w, s).goods[0];
    w.msg(s, { t: 'stallBuy', ownerId: s.id, goodId: g.id, qty: 1, price: 40 });
    expect(w.errors(s)).toContain('stall.own');
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: g.id, qty: -1, price: 40 });
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: g.id, qty: 1, price: 1 });
    expect(w.errors(b)).toContain('stall.changed');
    w.msg(s, { t: 'stallPrice', goodId: g.id, price: 60 });
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: g.id, qty: 1, price: 60 });
    expect(w.errors(b)).toContain('stall.funds');
    expect(b.char).toMatchObject({ glyph: 50, inventory: [] });
    w.msg(s, { t: 'stallPrice', goodId: g.id, price: 50 });
    b.x += 900;
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: g.id, qty: 1, price: 50 });
    expect(w.errors(b)).toContain('stall.far');
    b.x -= 900;
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: g.id, qty: 1, price: 50 });
    expect(b.char.inventory[0]).toMatchObject({ itemId: sword.id, qty: 1, enhance: 7 });
  });

  it('a full bag stops the sale before any Glyph moves', () => {
    const w = makeWorld();
    const s = shop(w);
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 1, price: 10 });
    const b = at(w, 'Buyer', { glyph: 100, inventory: Array.from({ length: 96 }, (_, i) => ({ itemId: sword.id, qty: 1, uid: `x${i}` })) });
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: mine(w, s).goods[0].id, qty: 1, price: 10 });
    expect(w.errors(b)).toContain('stall.bag');
    expect(b.char.glyph).toBe(100);
    expect(mine(w, s).goods).toHaveLength(1);
  });

  it('bound things stay home, and the counter grows with rank', () => {
    const w = makeWorld();
    const bound = ITEMS.find((i) => i.bound);
    const s = at(w, 'Small', { rank: 'E', inventory: [...bag(['potion_hp_m', 50]), ...(bound ? [{ itemId: bound.id, qty: 1, uid: 'bd' }] : [])] });
    w.msg(s, { t: 'stallOpen', plotId: PLOT.id, title: '' });
    if (bound) { w.msg(s, { t: 'stallPut', uid: 'bd', qty: 1, price: 5 }); expect(w.errors(s)).toContain('stall.bound'); }
    for (let i = 0; i < 9; i++) w.msg(s, { t: 'stallPut', uid: 'b0', qty: 1, price: 10 + i });
    expect(mine(w, s).goods).toHaveLength(STALL_SLOTS.E);
    expect(w.errors(s)).toContain('stall.full');
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 5, price: 10 }); // the same goods at the same price share a place
    expect(mine(w, s).goods[0].entry.qty).toBe(6);
  });

  it('keeps selling while the owner is offline and pays at the next login', () => {
    const w = makeWorld();
    const s = shop(w);
    w.msg(s, { t: 'stallPut', uid: 'b1', qty: 1, price: 1000 });
    const goodId = mine(w, s).goods[0].id;
    w.remove(s);
    const b = at(w, 'Buyer', { glyph: 1000 }, market.plots![5], market.id);
    w.msg(b, { t: 'market', query: {} });
    expect(w.last(b, 'market')!).toMatchObject({ total: 1, here: true });
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId, qty: 1, price: 1000 });
    expect(b.char.inventory).toHaveLength(1);
    const again = at(w, 'Seller', { rank: 'B', glyph: 0 });
    expect(again.char.glyph).toBe(1000 - Math.floor(1000 * RANK_MARKET_TAX.B));
    const third = at(w, 'Seller', { rank: 'B', glyph: 0 });
    expect(third.char.glyph).toBe(0); // paid once
  });

  it('survives a restart of the server', () => {
    const w = makeWorld();
    const s = shop(w);
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 3, price: 70 });
    const after = createSocial(w.ctx);
    const b = at(w, 'Buyer', { glyph: 500 });
    after.onMessage!(b, { t: 'stallVisit', ownerId: s.id });
    expect(w.last(b, 'stall')!.stall!.goods[0]).toMatchObject({ price: 70, entry: { qty: 3 } });
  });

  it('moves with its goods, closes back into the bag, and frees the plot', () => {
    const w = makeWorld();
    const s = shop(w);
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 10, price: 70 });
    s.x = PLOT2.x; s.y = PLOT2.y;
    w.msg(s, { t: 'stallOpen', plotId: PLOT2.id, title: '' });
    expect(mine(w, s)).toMatchObject({ at: { plotId: PLOT2.id }, title: 'Fine b things /b' });
    expect(w.last(s, 'stalls')!.signs).toHaveLength(1);
    w.msg(s, { t: 'stallClose' });
    expect(total(s, 'potion_hp_m')).toBe(10);
    expect(mine(w, s)).toMatchObject({ goods: [] });
    expect(w.last(s, 'stalls')!.signs).toHaveLength(0);
  });

  it('gives the plot back after a long absence, never the goods', () => {
    const w = makeWorld();
    const s = shop(w);
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 10, price: 70 });
    w.advance(STALL_LEASE_MS + 120_000);
    expect(mine(w, s).at).toBeDefined(); // the owner is here
    w.remove(s);
    w.advance(STALL_LEASE_MS + 120_000);
    const o = at(w, 'Other', {});
    expect(w.last(o, 'stalls')!.signs).toHaveLength(0);
    const back = at(w, 'Seller', { rank: 'B' });
    const books = mine(w, back);
    expect(books.at).toBeUndefined();
    w.msg(back, { t: 'stallTake', goodId: books.goods[0].id });
    expect(total(back, 'potion_hp_m')).toBe(10);
  });

  it('the market city takes half the tax', () => {
    const w = makeWorld();
    const s = at(w, 'Seller', { rank: 'E', inventory: bag(['potion_hp_m', 1]) }, MPLOT, market.id);
    w.msg(s, { t: 'stallOpen', plotId: MPLOT.id, title: 'M' });
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 1, price: 10_000 });
    const b = at(w, 'Buyer', { glyph: 10_000 }, MPLOT, market.id);
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: mine(w, s).goods[0].id, qty: 1, price: 10_000 });
    expect(s.char.glyph).toBe(10_000 - 300);
  });
});

describe('the market board', () => {
  it('filters by what belongs to the name, by slot and by text, and sorts by price', () => {
    const w = makeWorld();
    const g = { archetype: 'knight', elements: ['fire'], tags: [], canonical: 'tester', appearance: { weapon: 'sword' } } as unknown as NameGenome;
    const equips = ITEMS.filter((i) => i.kind === 'equip' && !i.bound && i.levelReq <= 20 && !i.rankReq);
    const own = equips.filter((i) => itemFits(i, g)).slice(0, 6), foreign = equips.filter((i) => !itemFits(i, g)).slice(0, 6);
    const s = at(w, 'Seller', { rank: 'S', inventory: bag(...[...own, ...foreign].map((i): [string, number] => [i.id, 1]), ['potion_hp_m', 3]) });
    w.msg(s, { t: 'stallOpen', plotId: PLOT.id, title: 'All' });
    for (let i = 0; i < 13; i++) w.msg(s, { t: 'stallPut', uid: `b${i}`, qty: 1, price: 500 - i });
    const b = at(w, 'Buyer', {});
    b.char.genome = g;
    const ask = (query: object) => { w.msg(b, { t: 'market', query }); return w.last(b, 'market')!; };
    expect(ask({})).toMatchObject({ total: 13, shops: 1, here: false });
    const fit = ask({ mine: true, sort: 'cheap' });
    expect(fit.total).toBe(7);
    expect(fit.rows.map((r) => r.good.price)).toEqual(fit.rows.map((r) => r.good.price).slice().sort((x, y) => x - y));
    expect(ask({ slot: 'use' }).total).toBe(1);
    expect(ask({ text: getItem('potion_hp_m')!.name.slice(0, 5) }).total).toBeGreaterThan(0);
    expect(ask({ page: 99 }).rows).toHaveLength(13);
    w.msg(b, { t: 'market', query: null as never });
    expect(w.last(b, 'market')!.total).toBe(13);
  });

  it('suggests what people really pay', () => {
    const w = makeWorld();
    const s = shop(w);
    w.msg(s, { t: 'stallHint', itemId: 'potion_hp_m' });
    expect(w.last(s, 'stallHint')).toMatchObject({ price: getItem('potion_hp_m')!.price, sold: 0 });
    w.msg(s, { t: 'stallPut', uid: 'b0', qty: 10, price: 333 });
    const b = at(w, 'Buyer', { glyph: 5000 });
    w.msg(b, { t: 'stallBuy', ownerId: s.id, goodId: mine(w, s).goods[0].id, qty: 1, price: 333 });
    w.msg(b, { t: 'stallHint', itemId: 'potion_hp_m' });
    expect(w.last(b, 'stallHint')).toMatchObject({ price: 333, lowest: 333, sold: 1 });
  });
});

describe('plots', () => {
  it('stand on solid ground, apart from each other, people and gates', () => {
    for (const m of MAPS) for (const p of m.plots ?? []) {
      expect(m.town).toBe(true);
      const floor = p.y === m.groundY || m.platforms.some((q) => q.y === p.y && q.x <= p.x - 40 && q.x + q.w >= p.x + 40);
      expect(floor, `${m.id} ${p.id}`).toBe(true);
      for (const o of [...m.plots!.filter((q) => q !== p).map((q) => ({ ...q, gap: 105 })), ...m.npcs.map((n) => ({ ...n, gap: 60 })), ...m.portals.map((n) => ({ ...n, gap: 80 }))]) {
        if (Math.abs(o.y - p.y) < 40) expect(Math.abs(o.x - p.x), `${m.id} ${p.id} vs ${o.id}`).toBeGreaterThanOrEqual(o.gap);
      }
    }
  });
});
