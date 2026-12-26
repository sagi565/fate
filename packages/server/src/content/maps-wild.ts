// ============================================================================
// Fate — the wild coast & sky: Amberleaf Vale, Port Brineholm, Saltwind Coast,
// Coral Sanctum, Thunderroost Peaks. (SCAFFOLD layouts: refine freely, keep ids,
// portal links, level ranges and mob ids.)
// ============================================================================
import type { MapDef } from '@fate/shared';
import { MapBuilder } from './mapBuilder';

const base = (g = 672) => new MapBuilder(g)
  .row(1, [240, 300], [800, 300], [1400, 300], [2000, 300]).row(2, [300, 180], [1460, 180]).row(3, [860, 220]).rope(940, 1, 3);

const amberleaf = base()
  .spawn('emberbrush_fox', 0, 300, 1000, 5).spawn('harvest_crow', 1, 800, 300, 3).spawn('amberwood_elder', 0, 1500, 900, 3)
  .portal('p_meadow', 80, 0, 'sunpetal_meadow', 'p_amber', 'Sunpetal Meadow')
  .portal('p_coast', 2720, 0, 'saltwind_coast', 'p_amber', 'Saltwind Coast');

const brineholm = base()
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_port', 'Hearthmere')
  .portal('p_coast', 2520, 0, 'saltwind_coast', 'p_port', 'Saltwind Coast')
  .npc({ id: 'npc_port_apothecary', name: 'Brinewife Odda', x: 500, role: 'shop', lines: ['Salt cures most things. For the rest, there is this.'], look: { outfit: 'apron' } })
  .npc({ id: 'npc_port_tailor', name: 'Silvestra the Tailor', x: 900, role: 'shop', lines: ['The sea takes your hat. I sell you a better one.'], look: { outfit: 'dress' } })
  .npc({ id: 'npc_port_jeweler', name: 'Corvin the Jeweler', x: 1300, role: 'shop', lines: ['Every pearl was once an irritation. Remember that.'], look: { outfit: 'vest' } });

const saltwind = base()
  .spawn('brine_crab', 0, 300, 1400, 6).spawn('squall_gull', 1, 800, 300, 3).spawn('tidepool_jelly', 1, 1400, 300, 3).spawn('barnacle_king', 0, 2100, 400, 1, 240_000)
  .portal('p_port', 80, 0, 'port_brineholm', 'p_coast', 'Port Brineholm')
  .portal('p_amber', 2720, 0, 'amberleaf_vale', 'p_coast', 'Amberleaf Vale')
  .portal('p_coral', 960, 3, 'coral_sanctum', 'p_coast', 'Coral Sanctum');

const coral = base()
  .spawn('reef_serpent', 0, 300, 1300, 5).spawn('moonlit_jelly', 1, 800, 300, 3).spawn('coral_crab', 1, 1400, 300, 3).spawn('nerissa', 0, 2000, 400, 1, 300_000)
  .portal('p_coast', 80, 0, 'saltwind_coast', 'p_coral', 'Saltwind Coast');

const thunderroost = base()
  .spawn('stormcrest_roc', 1, 800, 300, 3).spawn('coilthunder_serpent', 0, 300, 1300, 4).spawn('cloudpine_treant', 0, 1500, 500, 2).spawn('skarn', 0, 2100, 400, 1, 300_000)
  .portal('p_ridge', 80, 0, 'frostveil_ridge', 'p_storm', 'Frostveil Ridge')
  .portal('p_astral', 960, 3, 'astral_observatory', 'p_storm', 'Astral Observatory', 'B');

export const WILD_MAPS: MapDef[] = [
  amberleaf.build({ id: 'amberleaf_vale', name: 'Amberleaf Vale', biome: 'autumn', width: 2800, height: 772, levelRange: [13, 23], music: 'field_autumn' }),
  brineholm.build({ id: 'port_brineholm', name: 'Port Brineholm', biome: 'coast', width: 2600, height: 772, levelRange: [1, 200], music: 'town_port', town: true }),
  saltwind.build({ id: 'saltwind_coast', name: 'Saltwind Coast', biome: 'coast', width: 2800, height: 772, levelRange: [21, 33], music: 'field_coast' }),
  coral.build({ id: 'coral_sanctum', name: 'Coral Sanctum', biome: 'coral', width: 2800, height: 772, levelRange: [40, 54], music: 'field_coral' }),
  thunderroost.build({ id: 'thunderroost_peaks', name: 'Thunderroost Peaks', biome: 'storm', width: 2800, height: 772, levelRange: [78, 98], music: 'field_storm' }),
];
