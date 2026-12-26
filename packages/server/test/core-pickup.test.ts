import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { startFateServer, type RunningServer } from '../src/core/server';
import { INVENTORY_SLOTS } from '../src/core/inventory';
import { TestClient, sleep } from './support/client';

describe('picking up drops', () => {
  let server: RunningServer;
  let c: TestClient;
  const ITEM = 'pickup_test_item';

  beforeAll(async () => {
    server = await startFateServer({ port: 0, persist: false, dev: false, staticDir: null, log: () => {} });
    c = new TestClient(`ws://127.0.0.1:${server.port}/ws`, 'picker');
    await c.create('Collector');
    await c.waitFor('snapshot', (s) => s.players.some((p) => p.id === c.youId));
    const game = server.game;
    const real = game.itemDef.bind(game);
    game.itemDef = (id: string) => (id === ITEM ? { id: ITEM, name: 'Test Pebble', kind: 'material', stack: 1 } as never : real(id));
  });
  afterAll(async () => { c.close(); await server.close(); });

  const me = () => server.game.online.get(c.youId!)!;
  const map = () => server.game.mapOf(me())!;
  const held = () => me().char.inventory.filter((e) => e.itemId === ITEM).length;
  afterEach(() => { map().drops.clear(); me().char.inventory = me().char.inventory.filter((e) => e.itemId !== ITEM && e.itemId !== 'filler'); });

  it('collects nearby items and Glyph without a key press, after they land', async () => {
    const glyph = me().char.glyph;
    map().addDrop(ITEM, 1, me().x + 20, me().y, me().id);
    map().addDrop('glyph', 1, me().x - 20, me().y, me().id, 7);
    await sleep(200);
    expect(map().drops.size).toBe(2);
    await sleep(900);
    expect(map().drops.size).toBe(0);
    expect(held()).toBe(1);
    expect(me().char.glyph).toBe(glyph + 7);
  });

  it('leaves drops that are far away or still belong to someone else', async () => {
    const dir = me().x > map().map.width / 2 ? -1 : 1;
    map().addDrop(ITEM, 1, me().x + dir * 150, me().y, me().id);
    map().addDrop(ITEM, 1, me().x, me().y, 'someone-else');
    await sleep(1000);
    expect(map().drops.size).toBe(2);
    expect(held()).toBe(0);
  });

  it('with a full bag keeps the item on the ground, still takes Glyph, and warns once', async () => {
    const inv = me().char.inventory;
    while (inv.length < INVENTORY_SLOTS) inv.push({ itemId: 'filler', qty: 1, uid: `f${inv.length}` });
    let warnings = 0;
    const p = me(), send = p.send.bind(p);
    p.send = (m) => { if (m.t === 'error' && m.code === 'full') warnings++; send(m); };
    map().addDrop(ITEM, 1, p.x, p.y, p.id);
    map().addDrop('glyph', 1, p.x + 30, p.y, p.id, 3);
    const id = [...map().drops.keys()][0];
    await sleep(1200);
    expect([...map().drops.keys()]).toEqual([id]);
    expect(warnings).toBe(1);
  });

  it('does not collect while dead', async () => {
    const p = me();
    p.alive = false;
    map().addDrop(ITEM, 1, p.x, p.y, p.id);
    await sleep(900);
    expect(map().drops.size).toBe(1);
    p.alive = true;
  });
});
