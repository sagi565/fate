// ============================================================================
// Fate — the arcane depths: Gloamveil Cemetery, Ravenmoor Manor, Prism Caverns,
// The Clockwork Foundry, Astral Observatory. Each map has its own silhouette:
// three burial mounds, a galleried house with a ballroom, a crystal valley
// between two plateaus, stacked conveyor decks, and a mirrored grand stair.
// ============================================================================
import type { MapDef } from '@fate/shared';
import { MapBuilder } from './mapBuilder';

// Three burial mounds joined by a lych bridge; the last one climbs in a zigzag to the hill crest.
const gloamveil = new MapBuilder(672)
  .row(1, [420, 400], [1240, 540], [2000, 280])
  .row(2, [500, 240], [860, 360], [1330, 360], [2180, 280])
  .row(3, [960, 300], [1410, 200], [2360, 280])
  .row(4, [2130, 240])
  .rope(900, 0, 2).rope(2580, 0, 3)
  .spawn('rattlebone', 0, 440, 760, 4).spawn('rattlebone', 0, 1500, 1100, 5).spawn('rattlebone', 1, 1240, 540, 3)
  .spawn('gravesilk_spider', 1, 420, 400, 2).spawn('gravesilk_spider', 2, 860, 360, 3).spawn('gravesilk_spider', 2, 2180, 280, 2)
  .spawn('lantern_watcher', 3, 960, 300, 2).spawn('lantern_watcher', 2, 1330, 360, 2).spawn('lantern_watcher', 3, 2360, 280, 2)
  .portal('p_wood', 80, 0, 'whisperbark_wood', 'p_gloam', 'Whisperbark Wood')
  .portal('p_manor', 2820, 0, 'ravenmoor_manor', 'p_gloam', 'Ravenmoor Manor')
  .npc({ id: 'npc_gloam_sexton', name: 'Sexton Murn', x: 210, role: 'quest',
    lines: ['I bury them once. After that it is somebody else\'s job. Yours, by the look of you.', 'The lanterns walk when the moon is full. The moon is always full here.'],
    look: { outfit: 'cloak', headwear: 'hat', bodyType: 'slim', hairStyle: 8, weapon: 'scythe', palette: { primary: '#3a4452', secondary: '#6a5a48', hair: '#b8b8b0', skin: '#d8c8b4' } } })
  .npc({ id: 'npc_gloam_alchemist', name: 'Widow Tansy, Grave Alchemist', x: 330, role: 'shop',
    lines: ['Nightshade, moonwater, a little regret. Drink it warm.'],
    look: { outfit: 'dress', headwear: 'hood', accessory: 'necklace', hairStyle: 2, palette: { primary: '#2f5a58', secondary: '#c8e0d0', hair: '#4a3a5a', glow: '#7af0dc' } } });

// West wing stairs lead to a long upper gallery and attic; the east wing is one bare ballroom.
const ravenmoor = new MapBuilder(736)
  .row(1, [420, 220], [900, 320], [1540, 260])
  .row(2, [560, 240], [1660, 260])
  .row(3, [700, 440], [1200, 500])
  .row(4, [820, 260], [1360, 280])
  .row(5, [1040, 340])
  .rope(1100, 1, 3).rope(1280, 0, 3)
  .row(1, [2720, 180]).row(2, [2580, 180])
  .spawn('dread_footman', 0, 440, 760, 4).spawn('dread_footman', 0, 1340, 560, 3).spawn('manor_mimic', 1, 900, 320, 2)
  .spawn('manor_mimic', 3, 700, 440, 2).spawn('widow_weaver', 3, 1200, 500, 3).spawn('widow_weaver', 5, 1040, 340, 2)
  .spawn('dread_footman', 4, 1360, 280, 2).spawn('manor_mimic', 2, 1660, 260, 1)
  .spawn('lady_ravenmoor', 0, 2060, 440, 1, 300_000)
  .portal('p_gloam', 80, 0, 'gloamveil_cemetery', 'p_manor', 'Gloamveil Cemetery')
  .npc({ id: 'npc_manor_housekeeper', name: 'Vesper, the Last Housekeeper', x: 210, role: 'quest',
    lines: ['Wipe your feet. Her Ladyship notices everything that touches the threads.', 'Dinner is at midnight. You are not a guest. You are the menu.'],
    look: { outfit: 'apron', headwear: 'headband', bodyType: 'slim', hairStyle: 11, palette: { primary: '#2c2a3a', secondary: '#e8e4dc', hair: '#c8ccd8', skin: '#d8dce8' } } })
  .npc({ id: 'npc_manor_tailor', name: 'Monsieur Threnody, Shroud Tailor', x: 330, role: 'shop',
    lines: ['Black is forever. So, regrettably, am I.'],
    look: { outfit: 'vest', headwear: 'hat', accessory: 'scarf', hairStyle: 12, palette: { primary: '#7a2438', secondary: '#d8b060', hair: '#1e1a26', skin: '#cfd2dc' } } });

// Two crystal stairways climb to facing plateaus; the valley floor runs unbroken between them.
const prism = new MapBuilder(736)
  .row(1, [380, 240], [860, 340], [1400, 340], [2240, 340])
  .row(2, [520, 240], [1220, 240], [1700, 240], [2440, 300])
  .row(3, [660, 240], [1060, 220], [1460, 200], [1880, 240])
  .row(4, [780, 360], [2040, 480])
  .rope(1160, 1, 3).rope(2330, 1, 4)
  .spawn('prism_beetle', 0, 420, 900, 5).spawn('prism_beetle', 0, 1700, 1000, 4).spawn('prism_beetle', 1, 1400, 340, 2)
  .spawn('geode_mimic', 1, 860, 340, 2).spawn('geode_mimic', 2, 2440, 300, 2).spawn('geode_mimic', 1, 2240, 340, 1)
  .spawn('facet_watcher', 4, 780, 360, 3).spawn('facet_watcher', 3, 1460, 200, 1).spawn('facet_watcher', 4, 2040, 380, 3)
  .portal('p_dunes', 80, 0, 'glasswind_dunes', 'p_prism', 'Glasswind Dunes')
  .portal('p_foundry', 2470, 4, 'clockwork_foundry', 'p_prism', 'The Clockwork Foundry')
  .npc({ id: 'npc_prism_lapidary', name: 'Lapidary Oriel', x: 220, role: 'quest',
    lines: ['White light goes in. Seven truths come out. Mind which one you stand in.', 'The beetles eat the crystal and grow facets. The mimics just eat.'],
    look: { outfit: 'jacket', headwear: 'headband', hairStyle: 4, weapon: 'hammer', palette: { primary: '#e8f4f4', secondary: '#38b0b8', hair: '#f07aa8', glow: '#9af4ff' } } });

// Staggered conveyor decks linked by ladders; a crane gantry overlooks the assembly floor.
const foundry = new MapBuilder(736)
  .row(1, [400, 460], [1040, 480], [1700, 280])
  .row(2, [700, 460], [1360, 460])
  .row(3, [420, 400], [1020, 440], [1580, 280])
  .row(4, [720, 400], [1760, 400])
  .rope(560, 1, 3).rope(1260, 1, 3)
  .row(1, [2900, 160]).row(2, [2760, 160])
  .spawn('cogling', 0, 420, 900, 5).spawn('cogling', 0, 1400, 700, 3).spawn('cogling', 1, 1040, 480, 3)
  .spawn('brass_scarab', 2, 700, 460, 3).spawn('brass_scarab', 3, 1020, 440, 2).spawn('brass_scarab', 2, 1360, 460, 2)
  .spawn('steam_sentinel', 1, 400, 460, 2).spawn('steam_sentinel', 4, 720, 400, 2)
  .spawn('grand_regulator', 0, 2260, 440, 1, 300_000)
  .portal('p_ruins', 80, 0, 'hollow_crown_ruins', 'p_foundry', 'Hollow Crown Ruins')
  .portal('p_prism', 3120, 0, 'prism_caverns', 'p_foundry', 'Prism Caverns')
  .npc({ id: 'npc_foundry_weaponsmith', name: 'Brasca the Gearsmith', x: 230, role: 'shop',
    lines: ['If it squeaks, oil it. If it swings, buy it from me.'],
    look: { outfit: 'apron', bodyType: 'broad', headwear: 'headband', hairStyle: 1, weapon: 'hammer', palette: { primary: '#8a4a2a', secondary: '#e0b050', hair: '#e07a3a', skin: '#a8704a' } } })
  .npc({ id: 'npc_foundry_unit_seven', name: 'Unit Seven, Retired', x: 2080, tier: 4, role: 'quest',
    lines: ['OBSERVATION: the Regulator has not stopped in four hundred years. SUGGESTION: stop it.', 'I was built to count. I have counted eleven heroes. None of them came back up.'],
    look: { outfit: 'armor', headwear: 'helmet', bodyType: 'broad', palette: { primary: '#c08a3e', secondary: '#4f9484', glow: '#ffb648', skin: '#b0a48c' } } });

// A mirrored grand stair rising from both ends to the dais where the Oracle opens.
const observatory = new MapBuilder(864)
  .row(1, [460, 300], [1080, 280], [2040, 280], [2640, 300])
  .row(2, [620, 280], [1500, 400], [2500, 280])
  .row(3, [780, 260], [2360, 260])
  .row(4, [940, 300], [2160, 300])
  .row(5, [1180, 1040])
  .row(6, [1100, 160], [2140, 160])
  .rope(1700, 0, 2).rope(1160, 1, 4).rope(2240, 1, 4)
  .spawn('constellation_revenant', 0, 480, 900, 4).spawn('constellation_revenant', 0, 2020, 900, 4)
  .spawn('comet_beetle', 1, 1080, 280, 2).spawn('comet_beetle', 1, 2040, 280, 2).spawn('comet_beetle', 2, 1500, 400, 3)
  .spawn('starborn_watcher', 2, 620, 280, 2).spawn('starborn_watcher', 2, 2500, 280, 2).spawn('starborn_watcher', 4, 940, 230, 1).spawn('starborn_watcher', 4, 2230, 230, 1)
  .spawn('ninth_oracle', 5, 1460, 480, 1, 420_000)
  .portal('p_storm', 80, 0, 'thunderroost_peaks', 'p_astral', 'Thunderroost Peaks')
  .npc({ id: 'npc_astral_keeper', name: 'Ilvane, Keeper of the Ninth Sky', x: 220, role: 'quest',
    lines: ['Eight skies we charted. The ninth one looked back.', 'Only a name with weight can stand on the dais. Yours has some. We shall see how much.'],
    look: { outfit: 'robe', headwear: 'halo', accessory: 'cape', hairStyle: 16, weapon: 'staff', palette: { primary: '#2c2e74', secondary: '#f0d080', hair: '#e8ecff', glow: '#bcd4ff' } } })
  .npc({ id: 'npc_astral_alchemist', name: 'Quillon, Star Alchemist', x: 350, role: 'shop',
    lines: ['Bottled dawn, distilled dusk. Do not mix them. I did, once.'],
    look: { outfit: 'robe', headwear: 'hat', accessory: 'scarf', hairStyle: 9, weapon: 'book', palette: { primary: '#7a3a8a', secondary: '#ffe0a0', hair: '#3a5ac8' } } });

export const ARCANE_MAPS: MapDef[] = [
  gloamveil.build({ id: 'gloamveil_cemetery', name: 'Gloamveil Cemetery', biome: 'haunted', width: 2900, height: 772, levelRange: [29, 41], music: 'field_haunted' }),
  ravenmoor.build({ id: 'ravenmoor_manor', name: 'Ravenmoor Manor', biome: 'haunted', width: 2960, height: 836, levelRange: [45, 60], music: 'boss_manor' }),
  prism.build({ id: 'prism_caverns', name: 'Prism Caverns', biome: 'crystal', width: 2900, height: 836, levelRange: [48, 64], music: 'field_crystal' }),
  foundry.build({ id: 'clockwork_foundry', name: 'The Clockwork Foundry', biome: 'clockwork', width: 3200, height: 836, levelRange: [63, 84], music: 'field_clockwork' }),
  observatory.build({ id: 'astral_observatory', name: 'Astral Observatory', biome: 'astral', width: 3400, height: 964, levelRange: [105, 142], music: 'zone_astral', rankReq: 'B' }),
];
