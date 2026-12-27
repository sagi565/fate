// ============================================================================
// Gildmarket — the market city. Three terraces of plots for players' shops
// around the Great Ledger, the board that lists every good of every shop.
// ============================================================================
import type { MapDef } from '@fate/shared';
import { MapBuilder } from './mapBuilder';

export const MARKET_MAP_ID = 'town_market';
const POTIONS = ['potion_hp_s', 'potion_hp_m', 'potion_hp_l', 'potion_mp_s', 'potion_mp_m', 'potion_mp_l', 'elixir', 'scroll_return'];

const gildmarket = new MapBuilder(672)
  .row(1, [250, 150], [1190, 160], [1850, 160], [2800, 150])
  .row(2, [410, 720], [2070, 720])
  .row(3, [1320, 560])
  .rope(1100, 0, 2).rope(2100, 0, 2).rope(1345, 1, 3).rope(1855, 1, 3)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_market', 'Hearthmere')
  .portal('p_port', 3120, 0, 'port_brineholm', 'p_market', 'Port Brineholm')
  .plot(0, 480, 610, 740, 870, 1000, 2200, 2330, 2460, 2590, 2720)
  .plot(2, 480, 610, 740, 870, 1000, 2200, 2330, 2460, 2590, 2720)
  .plot(3, 1430, 1560, 1690, 1800)
  .npc({ id: 'npc_market_ledger', name: 'Sable, Keeper of the Ledger', x: 1600, role: 'market',
    lines: ['Every shop in every town writes here. Tell me what you want and I will tell you who has it.'],
    look: { outfit: 'robe', headwear: 'hat', hairStyle: 9, accessory: 'necklace', weapon: 'book', palette: { primary: '#6a2a4a', secondary: '#f0d088', hair: '#1e1a2a', glow: '#ffe08a' } } })
  .npc({ id: 'npc_market_crier', name: 'Crier Pim', x: 200, role: 'flavor',
    lines: ['Empty plot, open purse! Stand on it, name your shop, and it sells while you sleep.', 'The town takes half its usual cut here. That is why everybody shouts.'],
    look: { outfit: 'vest', bodyType: 'small', headwear: 'hat', accessory: 'scarf', palette: { primary: '#c0563a', secondary: '#f4e0b0', hair: '#c46a3a' } } })
  .npc({ id: 'npc_market_storage', name: 'Coffer Warden Ilka', x: 1410, role: 'storage',
    lines: ['Gold is heavy. Regret is heavier. Leave the first one here.'],
    look: { outfit: 'armor', bodyType: 'broad', accessory: 'belt', palette: { primary: '#4a5a6a', secondary: '#d8b84a', hair: '#8a2a2a' } } })
  .npc({ id: 'npc_market_apothecary', name: 'Tincture Tomas', x: 1800, role: 'shop', shopItems: POTIONS,
    lines: ['Bottled this morning. Probably this morning.'],
    look: { outfit: 'apron', headwear: 'headband', hairStyle: 6, palette: { primary: '#3a7a6a', secondary: '#f2ead6', hair: '#e8c070' } } })
  .npc({ id: 'npc_market_appraiser', name: 'Appraiser Venn', x: 2960, role: 'flavor',
    lines: ['Monsters only drop what your own name can use. Your neighbour finds what you need, and you find what they need.', 'So we have a market. It is the oldest reason there is.'],
    look: { outfit: 'cloak', hairStyle: 12, accessory: 'scarf', palette: { primary: '#5a4a8a', secondary: '#e8d8b0', hair: '#d0d0d8' } } });

export const MARKET_MAPS: MapDef[] = [
  gildmarket.build({ id: MARKET_MAP_ID, name: 'Gildmarket', biome: 'city', width: 3200, height: 772, levelRange: [1, 200], music: 'town_market', town: true }),
];
