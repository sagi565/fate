// ============================================================================
// Fate — the arcane depths: Gloamveil Cemetery, Ravenmoor Manor, Prism Caverns,
// The Clockwork Foundry, Astral Observatory. (SCAFFOLD layouts: refine freely,
// keep ids, portal links, level ranges and mob ids.)
// ============================================================================
import type { MapDef } from '@fate/shared';
import { MapBuilder } from './mapBuilder';

const base = (g = 672) => new MapBuilder(g)
  .row(1, [240, 300], [800, 300], [1400, 300], [2000, 300]).row(2, [300, 180], [1460, 180]).row(3, [860, 220]).rope(940, 1, 3);

const gloamveil = base()
  .spawn('rattlebone', 0, 300, 1300, 5).spawn('gravesilk_spider', 1, 800, 300, 3).spawn('lantern_watcher', 1, 1400, 300, 3)
  .portal('p_wood', 80, 0, 'whisperbark_wood', 'p_gloam', 'Whisperbark Wood')
  .portal('p_manor', 2720, 0, 'ravenmoor_manor', 'p_gloam', 'Ravenmoor Manor');

const ravenmoor = base()
  .spawn('manor_mimic', 1, 240, 300, 2).spawn('dread_footman', 0, 300, 1300, 4).spawn('widow_weaver', 1, 1400, 300, 3).spawn('lady_ravenmoor', 0, 2000, 400, 1, 300_000)
  .portal('p_gloam', 80, 0, 'gloamveil_cemetery', 'p_manor', 'Gloamveil Cemetery');

const prism = base()
  .spawn('prism_beetle', 0, 300, 1300, 5).spawn('geode_mimic', 1, 1400, 300, 2).spawn('facet_watcher', 1, 800, 300, 3)
  .portal('p_dunes', 80, 0, 'glasswind_dunes', 'p_prism', 'Glasswind Dunes')
  .portal('p_foundry', 2720, 0, 'clockwork_foundry', 'p_prism', 'The Clockwork Foundry');

const foundry = base()
  .spawn('cogling', 0, 300, 1300, 5).spawn('brass_scarab', 1, 800, 300, 3).spawn('steam_sentinel', 1, 1400, 300, 2).spawn('grand_regulator', 0, 2000, 400, 1, 300_000)
  .portal('p_ruins', 80, 0, 'hollow_crown_ruins', 'p_foundry', 'Hollow Crown Ruins')
  .portal('p_prism', 2720, 0, 'prism_caverns', 'p_foundry', 'Prism Caverns');

const observatory = base()
  .spawn('starborn_watcher', 1, 800, 300, 3).spawn('constellation_revenant', 0, 300, 1300, 4).spawn('comet_beetle', 1, 1400, 300, 3).spawn('ninth_oracle', 0, 2000, 400, 1, 420_000)
  .portal('p_storm', 80, 0, 'thunderroost_peaks', 'p_astral', 'Thunderroost Peaks');

export const ARCANE_MAPS: MapDef[] = [
  gloamveil.build({ id: 'gloamveil_cemetery', name: 'Gloamveil Cemetery', biome: 'haunted', width: 2800, height: 772, levelRange: [29, 41], music: 'field_haunted' }),
  ravenmoor.build({ id: 'ravenmoor_manor', name: 'Ravenmoor Manor', biome: 'haunted', width: 2800, height: 772, levelRange: [45, 60], music: 'boss_manor' }),
  prism.build({ id: 'prism_caverns', name: 'Prism Caverns', biome: 'crystal', width: 2800, height: 772, levelRange: [48, 64], music: 'field_crystal' }),
  foundry.build({ id: 'clockwork_foundry', name: 'The Clockwork Foundry', biome: 'clockwork', width: 2800, height: 772, levelRange: [63, 84], music: 'field_clockwork' }),
  observatory.build({ id: 'astral_observatory', name: 'Astral Observatory', biome: 'astral', width: 2800, height: 772, levelRange: [105, 142], music: 'zone_astral', rankReq: 'B' }),
];
