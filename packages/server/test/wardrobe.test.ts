// Cosmetics over a real connection: visible to everyone, worth nothing in a fight, always reversible.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dressLook, wardrobeSlotRef, type CharacterState, type S2C } from '@fate/shared';
import { startFateServer, type RunningServer } from '../src/core/server';
import { WARDROBE_COOLDOWN_MS } from '../src/core/inventory';
import { ITEMS, getItem } from '../src/content/items';
import { TestClient, sleep } from './support/client';

type Looks = Extract<S2C, { t: 'playerLooks' }>;
const rest = () => sleep(WARDROBE_COOLDOWN_MS + 60);

describe('cosmetic catalogue', () => {
  const cosmetics = ITEMS.filter((i) => i.kind === 'cosmetic');
  it('has 25+ cosmetics, each with its own visible look', () => {
    expect(cosmetics.length).toBeGreaterThanOrEqual(25);
    const seen = new Set<string>();
    for (const c of cosmetics) {
      expect(c.look, c.id).toBeDefined();
      const key = JSON.stringify(c.look);
      expect(seen.has(key), `${c.id} looks like another cosmetic`).toBe(false);
      seen.add(key);
      // auras are only painted from rank B up: below that a cosmetic must show in another way
      const visible = c.look!.headwear || c.look!.accessory || c.look!.emblem || c.look!.palette?.accent;
      if (!visible) expect(['B', 'A', 'S'], c.id).toContain(c.rankReq);
    }
  });
});

describe('wardrobe', () => {
  let server: RunningServer;
  let url: string;
  const clients: TestClient[] = [];
  const join = async (name: string) => { const c = new TestClient(url, name); clients.push(c); const created = await c.create(name); return { c, token: created.token, p: server.game.online.get(c.youId!)! }; };
  const give = (char: CharacterState, itemId: string) => { char.inventory.push({ itemId, qty: 1, uid: `t_${itemId}` }); return `t_${itemId}`; };

  beforeAll(async () => {
    server = await startFateServer({ port: 0, persist: false, dev: false, staticDir: null, log: () => {} });
    url = `ws://127.0.0.1:${server.port}/ws`;
  });
  afterAll(async () => { for (const c of clients) c.close(); await server.close(); });

  it('shows the outfit to its wearer and to others, changes no numbers, and comes off cleanly', async () => {
    const a = await join('Hatter');
    const b = await join('Onlooker');
    const together = b.c.waitFor('playerLooks', (m) => m.looks.some((l) => l.name === 'Hatter'));
    server.game.placeOnMap(b.p, a.p.mapId, a.p.x, a.p.y, null);
    await together; // arriving introduces everyone
    const born = structuredClone(a.p.char.genome);
    const derived = structuredClone(a.p.char.derived);

    const self = a.c.waitFor('selfPatch', (m) => !!m.patch.genome);
    const others = b.c.waitFor('playerLooks', (m) => m.looks.some((l) => l.name === 'Hatter'));
    a.c.send({ t: 'equip', uid: give(a.p.char, 'cos_witch_hat') });
    const mine = (await self).patch, theirs = (await others as Looks).looks[0];
    expect(mine.wardrobe!.head!.itemId).toBe('cos_witch_hat');
    expect(mine.genome!.appearance.headwear).toBe('hat');
    expect(theirs.appearance.style!.headVariant).toBe('witch');
    expect(a.p.char.inventory.some((e) => e.itemId === 'cos_witch_hat')).toBe(false);
    // the character itself is untouched
    expect(a.p.char.genome).toEqual(born);
    expect(a.p.char.derived).toEqual(derived);

    // swapping returns the old hat to the bag; other slots are independent
    await rest();
    a.c.send({ t: 'equip', uid: give(a.p.char, 'cos_cat_ears') });
    await a.c.waitFor('selfPatch', (m) => m.patch.wardrobe?.head?.itemId === 'cos_cat_ears');
    expect(a.p.char.inventory.some((e) => e.itemId === 'cos_witch_hat')).toBe(true);
    await rest();
    a.c.send({ t: 'equip', uid: give(a.p.char, 'cos_red_scarf') });
    const both = await a.c.waitFor('selfPatch', (m) => !!m.patch.wardrobe?.adorn);
    expect(both.patch.genome!.appearance).toMatchObject({ headwear: 'ears', accessory: 'scarf' });

    // a newcomer sees it on arrival
    const late = new TestClient(url, 'late'); clients.push(late);
    const seen = late.waitFor('playerLooks', (m) => m.looks.some((l) => l.name === 'Hatter' && l.appearance.headwear === 'ears'), 10_000);
    await late.create('Latecomer');
    server.game.placeOnMap(server.game.online.get(late.youId!)!, a.p.mapId, a.p.x, a.p.y, null);
    await seen;

    for (const slot of ['head', 'adorn'] as const) {
      await rest();
      a.c.send({ t: 'unequip', slot: wardrobeSlotRef(slot) });
      await a.c.waitFor('selfPatch', (m) => !!m.patch.wardrobe && !m.patch.wardrobe[slot]);
    }
    expect(a.c.character!.genome.appearance).toEqual(born.appearance);
    expect(a.c.character!.genome.palette).toEqual(born.palette);
    expect(a.p.char.inventory.filter((e) => /^cos_/.test(e.itemId)).map((e) => e.itemId).sort()).toEqual(['cos_cat_ears', 'cos_red_scarf', 'cos_witch_hat']);
  });

  it('is saved with the character and loads old saves without a wardrobe', async () => {
    const { c, token, p } = await join('Keeper');
    expect(p.char.wardrobe).toBeUndefined(); // exactly what an old save looks like
    c.send({ t: 'equip', uid: give(p.char, 'cos_antlers') });
    await c.waitFor('selfPatch', (m) => !!m.patch.wardrobe?.head);
    const id = c.youId!;
    c.send({ t: 'goHome' });
    await c.waitFor('roster');
    const stored = server.game.store.get<CharacterState>('characters', id)!;
    expect(stored.wardrobe!.head!.itemId).toBe('cos_antlers');
    expect(stored.genome.appearance.style?.headVariant).not.toBe('antlers'); // the born look is what is stored
    c.send({ t: 'login', token, charId: id });
    const back = await c.waitFor('loggedIn', (m) => m.character.id === id);
    expect(back.character.genome.appearance).toMatchObject({ headwear: 'horns', style: { headVariant: 'antlers' } });
  });

  it('respects rank: refused below it, hidden after a fall, back after the climb', async () => {
    const { c, p } = await join('Climber');
    p.char.rank = 'E';
    const uid = give(p.char, 'cos_halo');
    c.send({ t: 'equip', uid });
    expect((await c.waitFor('error')).code).toBe('rank');
    expect(p.char.wardrobe?.head).toBeUndefined();
    p.char.rank = 'A';
    c.send({ t: 'equip', uid });
    await c.waitFor('selfPatch', (m) => m.patch.genome?.appearance.headwear === 'halo');
    p.char.rank = 'B';
    server.game.items.refreshLook(p);
    const fallen = await c.waitFor('selfPatch', (m) => !!m.patch.genome);
    expect(fallen.patch.genome!.appearance).toEqual(p.char.genome.appearance);
    expect(fallen.patch.wardrobe!.head!.itemId).toBe('cos_halo'); // still owned and worn
    p.char.rank = 'A';
    server.game.items.refreshLook(p);
    await c.waitFor('selfPatch', (m) => m.patch.genome?.appearance.headwear === 'halo');
  });

  it('refuses a rapid costume strobe without losing the item', async () => {
    const { c, p } = await join('Strober');
    const one = give(p.char, 'cos_party_hat'), two = give(p.char, 'cos_top_hat');
    const err = c.waitFor('error');
    c.send({ t: 'equip', uid: one }); c.send({ t: 'equip', uid: two });
    expect((await err).code).toBe('wardrobe_busy');
    expect(p.char.wardrobe!.head!.itemId).toBe('cos_party_hat');
    expect(p.char.inventory.some((e) => e.uid === two)).toBe(true);
  });

  it('food and scrolls never stack on the same stat', async () => {
    const { c, p } = await join('Gourmet');
    p.char.level = 80;
    const base = p.char.derived.atk;
    const scroll = give(p.char, 'scroll_might'), food = give(p.char, 'food_ghost_pepper');
    c.send({ t: 'useItem', uid: scroll });
    await sleep(120);
    expect(p.buffs.filter((b) => b.stat === 'atk')).toHaveLength(1);
    expect(getItem('food_ghost_pepper')!.effect!.buff!.pct).toBeLessThan(getItem('scroll_might')!.effect!.buff!.pct);
    await sleep(1200);
    c.send({ t: 'useItem', uid: food });
    await sleep(150);
    expect(p.buffs.filter((b) => b.stat === 'atk')).toHaveLength(1);
    expect(p.char.inventory.some((e) => e.uid === food)).toBe(true); // refused, not eaten
    expect(p.char.derived.atk).toBeGreaterThanOrEqual(base);
  });

  it('dressLook never mutates the born look', () => {
    const g = [...server.game.online.values()][0].char.genome;
    const copy = structuredClone(g);
    for (const i of ITEMS) if (i.look) dressLook(g, [i.look]);
    expect(g).toEqual(copy);
  });
});
