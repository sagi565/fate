// ============================================================================
// Fate — the wild coast & sky: Amberleaf Vale, Port Brineholm, Saltwind Coast,
// Coral Sanctum, Thunderroost Peaks. Each map has its own silhouette of tiers:
// harvest hills and a long bridge, harbour landings, a beached hulk and a
// barnacled arena, a drowned ziggurat, and a switchback climb to a summit roost.
// ============================================================================
import type { MapDef } from '@fate/shared';
import { MapBuilder } from './mapBuilder';

// Two rounded hills with a covered-bridge span strung between them.
const amberleaf = new MapBuilder(672)
  .row(1, [240, 540], [1040, 220], [1700, 220], [2160, 520])
  .row(2, [350, 320], [1180, 600], [2250, 340])
  .row(3, [450, 130], [1340, 280], [2350, 170])
  .row(4, [1410, 140])
  .rope(1240, 0, 2).rope(1720, 0, 1)
  .spawn('emberbrush_fox', 0, 260, 1100, 6).spawn('amberwood_elder', 0, 1500, 1150, 4)
  .spawn('emberbrush_fox', 1, 250, 520, 3).spawn('harvest_crow', 2, 1190, 580, 4).spawn('harvest_crow', 3, 1350, 260, 2)
  .spawn('harvest_crow', 2, 360, 300, 2).spawn('emberbrush_fox', 1, 2170, 500, 3).spawn('amberwood_elder', 2, 2260, 320, 1)
  .portal('p_meadow', 80, 0, 'sunpetal_meadow', 'p_amber', 'Sunpetal Meadow')
  .portal('p_coast', 2820, 0, 'saltwind_coast', 'p_amber', 'Saltwind Coast')
  .npc({ id: 'npc_amber_miller', name: 'Miller Josune', x: 190, role: 'flavor',
    lines: ['The foxes are not burning the fields. The fields are burning the foxes. Do keep up.', 'Hang a lantern, stack your hay, and never argue with a crow about whose corn it is.'],
    look: { outfit: 'apron', headwear: 'strawhat', hairStyle: 16, palette: { primary: '#b8622e', secondary: '#f0dcb0', hair: '#7a3a1e' } } });

// Harbour landings at boat-deck height, and a crow's nest over the middle of town.
const brineholm = new MapBuilder(672)
  .row(1, [520, 220], [1200, 380], [2120, 240])
  .row(2, [1270, 240], [2170, 140])
  .row(4, [1330, 120])
  .rope(1390, 2, 4)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_port', 'Hearthmere')
  .portal('p_coast', 2720, 0, 'saltwind_coast', 'p_port', 'Saltwind Coast')
  .portal('p_market', 480, 0, 'town_market', 'p_port', 'Gildmarket')
  .plot(0, 1040, 1170, 1940, 2320, 2450, 2580)
  .npc({ id: 'npc_port_apothecary', name: 'Brinewife Odda', x: 330, role: 'shop',
    lines: ['Salt cures most things. For the rest, there is this.'],
    look: { outfit: 'apron', headwear: 'headband', hairStyle: 11, accessory: 'necklace', palette: { primary: '#2f7f86', secondary: '#f2ead6', hair: '#c9ccd0' } } })
  .npc({ id: 'npc_port_storage', name: 'Tidemaster Bram', x: 620, tier: 1, role: 'storage',
    lines: ['Leave it with me. The tide has never once taken anything I tied down.'],
    look: { outfit: 'vest', bodyType: 'broad', headwear: 'hat', accessory: 'belt', palette: { primary: '#7a4a32', secondary: '#e4c88a', hair: '#5a3a24' } } })
  .npc({ id: 'npc_port_tailor', name: 'Silvestra the Tailor', x: 880, role: 'shop',
    lines: ['The sea takes your hat. I sell you a better one.'],
    look: { outfit: 'dress', headwear: 'hat', hairStyle: 7, accessory: 'scarf', palette: { primary: '#d8587a', secondary: '#fbe6d8', hair: '#f0c060' } } })
  .npc({ id: 'npc_port_captain', name: 'Captain Isolde Marr', x: 1480, role: 'quest',
    lines: ['I had a ship, a crew and a good name. The Barnacle King left me the name.', 'Take the coast road east. If the rocks start walking, those are not rocks.'],
    look: { outfit: 'jacket', headwear: 'hat', hairStyle: 2, accessory: 'cape', weapon: 'sword', palette: { primary: '#26406e', secondary: '#e8c25a', hair: '#9c3a2a' } } })
  .npc({ id: 'npc_port_jeweler', name: 'Corvin the Jeweler', x: 1800, role: 'shop',
    lines: ['Every pearl was once an irritation. Remember that.'],
    look: { outfit: 'vest', hairStyle: 14, accessory: 'necklace', palette: { primary: '#4a2f6e', secondary: '#e8d48a', hair: '#1e1a2a', glow: '#bfe8ff' } } })
  .npc({ id: 'npc_port_netmender', name: 'Netmender Pasco', x: 2060, role: 'flavor',
    lines: ['A net is only holes with good manners.', 'Caught a jelly last week. It caught me back.'],
    look: { outfit: 'gi', headwear: 'strawhat', palette: { primary: '#5a8a6a', secondary: '#e8d8b0', hair: '#e8e8e8' } } })
  .npc({ id: 'npc_port_diver', name: 'Pearl Diver Nahla', x: 2240, tier: 1, role: 'flavor',
    lines: ['There is a temple under the bay with its lights still on. Nobody down there pays for oil.', 'If you hear singing below the reef, swim up. If it knows your name, swim faster.'],
    look: { outfit: 'jersey', headwear: 'headband', hairStyle: 3, accessory: 'belt', palette: { primary: '#1f9aa0', secondary: '#f4d58a', hair: '#2a1a1a' } } })
  .npc({ id: 'npc_port_lookout', name: 'Lookout Finch', x: 1360, tier: 4, role: 'flavor',
    lines: ['Two sails, one storm, no sharks. Quiet morning.', 'On clear days I can see Hearthmere. On clearer days Hearthmere can see me.'],
    look: { outfit: 'cloak', bodyType: 'small', headwear: 'hood', accessory: 'scarf', palette: { primary: '#e0a23a', secondary: '#4a5a7a', hair: '#c46a3a' } } });

// A cliff stair in the west, a beached hulk amidships, and a bare strand where the King holds court.
const saltwind = new MapBuilder(672)
  .row(1, [220, 320], [900, 260], [1300, 520], [2110, 150])
  .row(2, [330, 280], [1360, 360], [3000, 130])
  .row(3, [460, 260], [960, 180])
  .row(4, [600, 220], [1440, 160])
  .rope(1000, 1, 3).rope(1520, 2, 4).rope(3060, 0, 2)
  .spawn('brine_crab', 0, 260, 900, 5).spawn('brine_crab', 0, 1250, 700, 4).spawn('brine_crab', 1, 1310, 500, 3)
  .spawn('squall_gull', 1, 230, 300, 2).spawn('squall_gull', 3, 470, 240, 2).spawn('squall_gull', 2, 1370, 340, 3)
  .spawn('tidepool_jelly', 2, 340, 260, 2).spawn('tidepool_jelly', 1, 910, 240, 2).spawn('tidepool_jelly', 3, 970, 160, 2)
  .spawn('barnacle_king', 0, 2380, 480, 1, 240_000)
  .portal('p_port', 80, 0, 'port_brineholm', 'p_coast', 'Port Brineholm')
  .portal('p_amber', 3110, 0, 'amberleaf_vale', 'p_coast', 'Amberleaf Vale')
  .portal('p_coral', 740, 4, 'coral_sanctum', 'p_coast', 'Coral Sanctum')
  .npc({ id: 'npc_coast_wrecker', name: 'Beachcomber Tully', x: 180, role: 'flavor',
    lines: ['Finders keepers, drowners weepers.', 'The big shell down the beach moved again. I have decided it did not.'],
    look: { outfit: 'cloak', headwear: 'hat', hairStyle: 5, accessory: 'belt', palette: { primary: '#8a7a5a', secondary: '#3a5a6a', hair: '#d8c8a8' } } });

// Zigzag reef shelves, a stepped temple, then open water for the leviathan.
const coral = new MapBuilder(732)
  .row(1, [180, 280], [780, 180], [1420, 180], [1830, 160])
  .row(2, [380, 260], [880, 620])
  .row(3, [180, 280], [980, 420], [2880, 180])
  .row(4, [400, 240], [1090, 200])
  .row(5, [560, 200])
  .rope(1190, 0, 2).rope(2960, 0, 3)
  .spawn('reef_serpent', 0, 260, 1000, 4).spawn('reef_serpent', 0, 1350, 500, 2).spawn('reef_serpent', 2, 890, 600, 3)
  .spawn('moonlit_jelly', 2, 390, 240, 2).spawn('moonlit_jelly', 4, 410, 220, 2).spawn('moonlit_jelly', 3, 990, 400, 3)
  .spawn('coral_crab', 1, 190, 260, 2).spawn('coral_crab', 3, 190, 260, 2).spawn('coral_crab', 0, 700, 900, 3)
  .spawn('nerissa', 0, 2200, 520, 1, 300_000)
  .portal('p_coast', 80, 0, 'saltwind_coast', 'p_coral', 'Saltwind Coast');

// A switchback climb through the clouds to the great roost on the summit.
const thunderroost = new MapBuilder(1184)
  .row(1, [240, 380], [980, 300], [1720, 340], [2320, 240])
  .row(2, [420, 260], [1140, 260], [2120, 280])
  .row(3, [220, 280], [760, 320], [1480, 360], [2360, 220])
  .row(4, [560, 260], [1880, 320])
  .row(5, [280, 260], [1040, 380], [2200, 260])
  .row(6, [860, 240], [1520, 320], [2360, 200])
  .row(7, [480, 320], [1820, 300])
  .row(8, [220, 250], [860, 240], [1660, 220])
  .row(9, [1000, 200], [1520, 180])
  .row(10, [900, 860])
  .rope(300, 1, 3).rope(2400, 1, 3).rope(1540, 3, 6).rope(2440, 3, 6).rope(960, 6, 8)
  .spawn('coilthunder_serpent', 0, 260, 1100, 5).spawn('cloudpine_treant', 0, 1500, 1050, 4)
  .spawn('stormcrest_roc', 1, 990, 280, 2).spawn('coilthunder_serpent', 3, 770, 300, 2).spawn('cloudpine_treant', 3, 1490, 340, 2)
  .spawn('stormcrest_roc', 4, 1890, 300, 2).spawn('cloudpine_treant', 5, 1050, 360, 2).spawn('stormcrest_roc', 6, 1530, 300, 2)
  .spawn('coilthunder_serpent', 7, 490, 300, 2).spawn('stormcrest_roc', 7, 1830, 280, 2)
  .spawn('skarn', 10, 1080, 500, 1, 300_000)
  .portal('p_ridge', 80, 0, 'frostveil_ridge', 'p_storm', 'Frostveil Ridge')
  .portal('p_astral', 320, 8, 'astral_observatory', 'p_storm', 'Astral Observatory', 'B')
  .npc({ id: 'npc_storm_keeper', name: 'Rodkeeper Ysolt', x: 190, role: 'flavor',
    lines: ['Lightning never strikes the same place twice. It strikes me instead.', 'The summit belongs to Skarn. The weather is just how he clears his throat.'],
    look: { outfit: 'fur', headwear: 'hood', accessory: 'scarf', weapon: 'staff', palette: { primary: '#3a4a7a', secondary: '#d8c070', hair: '#e8e8f8', glow: '#a0c8ff' } } });

export const WILD_MAPS: MapDef[] = [
  amberleaf.build({ id: 'amberleaf_vale', name: 'Amberleaf Vale', biome: 'autumn', width: 2900, height: 772, levelRange: [13, 23], music: 'field_autumn' }),
  brineholm.build({ id: 'port_brineholm', name: 'Port Brineholm', biome: 'coast', width: 2800, height: 772, levelRange: [1, 200], music: 'town_port', town: true }),
  saltwind.build({ id: 'saltwind_coast', name: 'Saltwind Coast', biome: 'coast', width: 3200, height: 772, levelRange: [21, 33], music: 'field_coast' }),
  coral.build({ id: 'coral_sanctum', name: 'Coral Sanctum', biome: 'coral', width: 3100, height: 832, levelRange: [40, 54], music: 'field_coral' }),
  thunderroost.build({ id: 'thunderroost_peaks', name: 'Thunderroost Peaks', biome: 'storm', width: 2700, height: 1284, levelRange: [78, 98], music: 'field_storm' }),
];
