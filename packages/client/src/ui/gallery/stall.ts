// Gallery scenes of the players' shops and the market board.
import type { MarketRow, MyStall, StallGood, StallView } from '@fate/shared';
import type { ClientState } from '../../contracts';
import type { GameState, Scene } from '../gallery';
import { ITEM_DEFS, PERSONAS } from '../mock/data';

const NOW = Date.now();
const goods = (n: number): StallGood[] => Object.values(ITEM_DEFS).filter((d) => !d.bound).slice(0, n)
  .map((d, i) => ({ id: `g${i}`, entry: { itemId: d.id, qty: d.kind === 'equip' ? 1 : 7 + i * 13, uid: `g${i}` }, price: Math.max(1, Math.round(d.price * (1 + i / 7))), at: NOW - i * 3_000_000 }));
const mine = (o: Partial<MyStall> = {}): MyStall => ({
  title: 'Golden Boots & Co', at: { mapId: 'lumen_fields', place: 'Lumen Fields', plotId: '0:300' }, goods: goods(5), slots: 20, tax: 0.005, earned: 1_284_300,
  sales: goods(6).map((g, i) => ({ itemId: g.entry.itemId, qty: g.entry.qty, got: g.price * g.entry.qty, buyer: ['Banana', 'Tree', 'Qzxv'][i % 3], at: NOW - i * 5_400_000 })), ...o,
});
const look = (name: string) => { const p = PERSONAS[name]; return { appearance: p.appearance, palette: p.palette, elements: p.elements, flags: [], rankPower: p.rankPower }; };
const view = (n: number): StallView => ({ ownerId: 'p2', owner: 'Banana', rank: 'A', title: 'Slippery Bargains', look: look('Banana'), goods: goods(n) });

export function stallScenes(game: GameState): Record<string, Scene> {
  const closed = game().windows ?? {};
  const w = (id: 'stall' | 'visit' | 'market') => ({ ...Object.fromEntries(['inventory', 'skills', 'stats', 'quests', 'party', 'clan', 'map', 'settings', 'chatFull', 'court', 'rivals', 'card', 'keys', 'stall', 'visit', 'market'].map((k) => [k, false])), ...closed, [id]: true }) as ClientState['windows'];
  const scene = (title: string, id: 'stall' | 'visit' | 'market', extra: Partial<ClientState>, name = 'Messi'): Scene => ({ title, group: 'Shops', initial: game(name, { windows: w(id), ...extra }), run() {} });
  const rows: MarketRow[] = goods(12).map((good, i) => ({ ownerId: i % 4 ? 'p2' : 'me', owner: ['Messi', 'Banana', 'Mmmmmmmmmmmmmmmm', 'Tree'][i % 4], rank: (['S', 'A', 'B', 'C'] as const)[i % 4], place: i % 2 ? 'Gildmarket' : 'Port Brineholm', good }));
  const board = (o: object = {}) => ({ t: 'market' as const, query: {}, rows, total: 61, shops: 9, here: true, ...o });
  return {
    'stall-mine': scene('My shop', 'stall', { myStall: mine() }),
    'stall-away': scene('My shop, from another map', 'stall', { myStall: mine({ at: { mapId: 'x', place: 'Gildmarket', plotId: 'a' } }) }),
    'stall-none': scene('No shop yet', 'stall', { myStall: null }),
    'stall-storeroom': scene('Lost its plot', 'stall', { myStall: mine({ at: undefined }) }),
    'stall-visit': scene('Somebody else’s shop', 'visit', { stallView: view(8) }, 'Qzxv'),
    'stall-sold-out': scene('Sold out', 'visit', { stallView: view(0) }),
    market: scene('Market board', 'market', { market: board() }),
    'market-far': scene('Market board from far away', 'market', { market: board({ here: false }) }),
    'market-empty': scene('Market board, nothing on sale', 'market', { market: board({ rows: [], total: 0, shops: 0 }) }),
  };
}
