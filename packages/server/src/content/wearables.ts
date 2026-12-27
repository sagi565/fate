// ============================================================================
// Fate — themed equipment: accessories, boss trophies and regional gear.
//
// Nothing here is stronger than the standard piece of its tier: each entry lists
// SHARES of that piece's stat budget (see budget.ts), so it is a different way
// to spend the same points. The few pieces with their own `budget` are regalia
// and sit behind a rank gate.
// ============================================================================
import type { ItemDef, Rank } from '@fate/shared';
import type { ArmorSlot, Tier, WeaponKind } from './items';
import type { StatLine } from './budget';

export interface AccessorySpec {
  id: string; name: string; tier: Tier; shares: StatLine; description: string;
  /** bound to its finder, dropped by a boss, never sold in shops */
  trophy?: boolean;
}

export const ACCESSORY_SPECS: AccessorySpec[] = [
  // ---- tier 1: things you can find in a pocket ------------------------------------
  { id: 'clover_charm', name: 'Clover Charm', tier: 1, shares: { fte: 8, hp: 1 }, description: 'Four leaves. The fifth fell off, which seems unlucky.' },
  { id: 'acorn_brooch', name: 'Acorn Brooch', tier: 1, shares: { vit: 4, hp: 3, def: 1 }, description: 'It plans to be an oak. It is in no hurry.' },
  { id: 'driftwood_ring', name: 'Driftwood Ring', tier: 1, shares: { pow: 5, atk: 4 }, description: 'Carved by the tide and finished with a pocket knife.' },
  { id: 'gull_feather', name: 'Gull Feather Earring', tier: 1, shares: { agi: 7, def: 2 }, description: 'Stolen from a gull that was stealing a sandwich.' },
  { id: 'candle_pendant', name: 'Candlewick Pendant', tier: 1, shares: { mnd: 5, mp: 4 }, description: 'A stub of wax that relights whenever you think hard.' },

  // ---- tier 2: Autumn Vale ---------------------------------------------------------
  { id: 'maple_brooch', name: 'Mapleflame Brooch', tier: 2, shares: { pow: 4, atk: 4, def: 4 }, description: 'One red leaf that refused to fall with the others.' },
  { id: 'foxfire_earrings', name: 'Foxfire Earrings', tier: 2, shares: { agi: 6, fte: 4, def: 1 }, description: 'Two cold little flames. They chase each other when you sleep.' },
  { id: 'amber_drop', name: 'Amber Teardrop', tier: 2, shares: { mnd: 5, matk: 4, mp: 2 }, description: 'A gnat has been inside for nine thousand years. It looks calm.' },
  { id: 'crow_talisman', name: 'Harvest Crow Talisman', tier: 2, shares: { fte: 4, atk: 3, agi: 4 }, description: 'Crows remember faces. This one has decided to like yours.' },
  { id: 'sailors_knot', name: "Sailor's Knot", tier: 2, shares: { vit: 5, hp: 5, pow: 2 }, description: 'Tied by someone who meant to come home, and did.' },
  { id: 'harvest_bangle', name: 'Harvest Bangle', tier: 2, shares: { def: 5, hp: 4, fte: 3 }, description: 'Plaited straw dipped in bronze. Good for one more year.' },

  // ---- tier 3: Salt Coast, Coral Temple, Haunted Manor, Crystal Cavern --------------
  { id: 'coral_ring', name: 'Living Coral Ring', tier: 3, shares: { pow: 5, hp: 4, atk: 3 }, description: 'It grows a new branch for every fight you win.' },
  { id: 'siren_earrings', name: "Siren's Earrings", tier: 3, shares: { matk: 5, mnd: 5, mp: 2 }, description: 'You hear the sea in them. The sea hears you back.' },
  { id: 'saltwind_compass', name: 'Saltwind Compass', tier: 3, shares: { agi: 5, fte: 5, hp: 2 }, description: 'It does not point north. It points at what you are avoiding.' },
  { id: 'pilgrim_scallop', name: 'Pilgrim Scallop', tier: 3, shares: { def: 4, mnd: 4, hp: 3, mp: 1 }, description: 'Worn by those who walked to the temple before it sank.' },
  { id: 'grave_lantern', name: 'Grave Lantern Charm', tier: 3, shares: { matk: 6, def: 3, fte: 3 }, description: 'It lights the way for people who are no longer walking.' },
  { id: 'mourning_brooch', name: 'Mourning Brooch', tier: 3, shares: { vit: 5, def: 4, mp: 3 }, description: 'Jet roses, one for each name nobody says at dinner.' },
  { id: 'knucklebone', name: 'Knucklebone Dice', tier: 3, shares: { atk: 5, fte: 5, pow: 2 }, description: 'The previous owner lost a bet. These are the bet.' },
  { id: 'prism_pendant', name: 'Prism Pendant', tier: 3, shares: { mnd: 5, fte: 4, mp: 3 }, description: 'Hold it to a candle and the wall fills with weather.' },
  { id: 'geode_ring', name: 'Geode Ring', tier: 3, shares: { def: 5, vit: 3, mp: 4 }, description: 'Plain stone outside. All the vanity is on the inside.' },

  // ---- tier 4: Clockwork Foundry, Storm Peaks, the deep manor -----------------------
  { id: 'cogtooth_ring', name: 'Cogtooth Ring', tier: 4, shares: { pow: 5, atk: 4, def: 3 }, description: 'Turns one notch each time you make a fist.' },
  { id: 'regulator_monocle', name: "Regulator's Monocle", tier: 4, shares: { fte: 6, atk: 4, agi: 2 }, description: 'Through it, everything has a tolerance and a weak point.' },
  { id: 'brass_butterfly', name: 'Brass Butterfly', tier: 4, shares: { agi: 6, fte: 3, def: 3 }, description: 'Wind it up and it lands on whoever is about to lie.' },
  { id: 'bottled_lightning', name: 'Bottled Lightning', tier: 4, shares: { agi: 4, matk: 6, mp: 2 }, description: 'The cork is not decorative. Please leave the cork.' },
  { id: 'thunder_bell', name: 'Thunder Bell', tier: 4, shares: { vit: 4, hp: 4, agi: 4 }, description: 'Ring it once and count. The mountain always answers.' },
  { id: 'choirglass_earrings', name: 'Choirglass Earrings', tier: 4, shares: { mnd: 7, mp: 2, matk: 2 }, description: 'Two crystals tuned a hair apart, so they are never quite silent.' },
  { id: 'key_to_no_door', name: 'Key to No Door', tier: 4, shares: { mnd: 5, def: 4, hp: 2 }, description: 'The manor has one hundred and nine locks. It fits none of them.' },

  // ---- tier 5: Astral Observatory ----------------------------------------------------
  { id: 'comet_brooch', name: 'Comet Brooch', tier: 5, shares: { pow: 5, atk: 4, agi: 3 }, description: 'It comes round every eighty years. You are wearing it early.' },
  { id: 'orrery_ring', name: 'Orrery Ring', tier: 5, shares: { mnd: 5, matk: 5, fte: 2 }, description: 'Seven tiny planets, all on time.' },
  { id: 'event_horizon', name: 'Event Horizon', tier: 5, shares: { def: 5, vit: 4, hp: 3 }, description: 'Blows fall toward it and are not heard from again.' },
  { id: 'small_hours', name: 'Hourglass of Small Hours', tier: 5, shares: { agi: 6, fte: 4, mp: 2 }, description: 'Runs only between two and four in the morning, wherever you are.' },
  { id: 'observatory_eye', name: 'Eye of the Observatory', tier: 5, shares: { fte: 6, matk: 4, mp: 2 }, description: 'It blinked first. The astronomers wrote that down as a victory.' },

  // ---- boss trophies -----------------------------------------------------------------
  { id: 'barnacle_band', name: 'Barnacle Band', tier: 3, trophy: true, shares: { def: 5, hp: 3, pow: 4 },
    description: 'Pried from the Barnacle King’s smallest claw. It has already begun to grow onto your finger.' },
  { id: 'tidesong_pearl', name: 'Tidesong Pearl', tier: 3, trophy: true, shares: { mnd: 5, hp: 4, mp: 2 },
    description: 'Nerissa sang one note for three centuries. This is what the note became.' },
  { id: 'widows_locket', name: "Widow's Locket", tier: 4, trophy: true, shares: { matk: 5, fte: 5, mp: 2 },
    description: 'The portrait inside changes each night. It is always someone who trusted her.' },
  { id: 'perpetual_watch', name: 'Perpetual Watch', tier: 4, trophy: true, shares: { agi: 5, fte: 3, mp: 2, def: 2 },
    description: 'It has never been wound and never been wrong. Mostly it counts down.' },
  { id: 'stormcaller_plume', name: 'Stormcaller Plume', tier: 4, trophy: true, shares: { atk: 6, agi: 5, hp: 1 },
    description: 'The last feather Skarn shed. Every cloud within a mile leans toward it.' },
  { id: 'ninth_star', name: 'The Ninth Star', tier: 5, trophy: true, shares: { fte: 5, vit: 3, hp: 2, mp: 2 },
    description: 'The charts show eight. The ninth was removed from the sky, and from the charts, and given to you.' },
];

/** More than a tier's budget: only behind a rank gate, and each rank clearly above the one below. */
export interface RegaliaSpec {
  id: string; name: string; rankReq: Rank; level: number; budget: number; price: number; rarity: ItemDef['rarity']; shares: StatLine; description: string;
}
export const REGALIA_ACCESSORIES: RegaliaSpec[] = [
  { id: 'oathring', name: "Knight's Oathring", rankReq: 'B', level: 30, budget: 92, price: 72_000, rarity: 'rare', shares: { vit: 4, pow: 4, def: 3, hp: 1 },
    description: 'The oath is engraved on the inside, where only the finger can read it.' },
  { id: 'noble_astrolabe', name: 'Noble Astrolabe', rankReq: 'A', level: 60, budget: 225, price: 720_000, rarity: 'epic', shares: { fte: 5, mnd: 3, def: 3, hp: 2, mp: 2 },
    description: 'It does not tell a Noble where they are. It tells the stars where the Noble is.' },
  { id: 'fatebinder', name: 'Fatebinder', rankReq: 'S', level: 100, budget: 380, price: 3_600_000, rarity: 'legendary', shares: { fte: 4, pow: 3, mnd: 3, def: 3, vit: 2, hp: 2, mp: 1 },
    description: 'One golden thread, knotted once. Everyone you will ever meet is somewhere along it.' },
];

export interface GearSpec { id: string; name: string; tier: Tier; slot: ArmorSlot; shares: StatLine; description: string;
  /** who it can drop for (any match) */
  fit: NonNullable<ItemDef['fit']> }
export const THEMED_ARMOR: GearSpec[] = [
  { id: 'arm_helmet_harvest_cowl', name: 'Harvest Cowl', slot: 'helmet', tier: 2, shares: { def: 5, fte: 2, hp: 4 }, description: 'Dyed with walnut and the last warm day of the year.', fit: { elements: ['nature', 'earth'], archetypes: ['ordinary', 'ranger'] } },
  { id: 'arm_helmet_diver', name: "Pearl Diver's Helm", slot: 'helmet', tier: 3, shares: { def: 5, vit: 2, hp: 3, mp: 2 }, description: 'Copper, one window, and a very long breath.', fit: { elements: ['water'], archetypes: ['pirate'] } },
  { id: 'arm_helmet_gravewarden', name: "Gravewarden's Hood", slot: 'helmet', tier: 3, shares: { def: 6, matk: 2, mp: 2 }, description: 'Grave silk lets you hear footsteps that stopped long ago.', fit: { elements: ['dark', 'spirit'], archetypes: ['reaper', 'summoner'] } },
  { id: 'arm_helmet_pressure', name: 'Pressure Helm', slot: 'helmet', tier: 4, shares: { def: 6, pow: 3, hp: 3 }, description: 'The gauge on the brow rises with your temper.', fit: { elements: ['metal', 'fire'], archetypes: ['artisan', 'warlord'] } },
  { id: 'arm_helmet_stargazer', name: 'Stargazer Diadem', slot: 'helmet', tier: 5, shares: { def: 5, mnd: 4, fte: 1, mp: 4 }, description: 'A thin silver arc with a gap left open for the right star.', fit: { elements: ['light', 'void'], archetypes: ['celestial', 'sage', 'mage'] } },

  { id: 'arm_armor_fieldhand', name: "Fieldhand's Longcoat", slot: 'armor', tier: 2, shares: { def: 6, agi: 1, hp: 4 }, description: 'Russet wool, deep pockets, and a smell of apples.', fit: { elements: ['nature', 'earth'], archetypes: ['ordinary', 'chef', 'ranger'] } },
  { id: 'arm_armor_coralmail', name: 'Coralmail', slot: 'armor', tier: 3, shares: { def: 5, mnd: 1, hp: 5 }, description: 'Temple divers grew it, link by patient link.', fit: { elements: ['water'], archetypes: ['pirate', 'beast'] } },
  { id: 'arm_armor_boilerplate', name: 'Boilerplate', slot: 'armor', tier: 4, shares: { def: 7, pow: 1, hp: 4 }, description: 'Rated for forty atmospheres and one bad day.', fit: { elements: ['metal', 'fire'], archetypes: ['artisan', 'knight', 'warlord'] } },
  { id: 'arm_armor_astral', name: 'Mantle of the Ninth House', slot: 'armor', tier: 5, shares: { def: 5, mnd: 1, hp: 4, mp: 3 }, description: 'The constellations on the lining are correct. For tomorrow.', fit: { elements: ['light', 'void'], archetypes: ['celestial', 'mage', 'summoner'] } },

  { id: 'arm_gloves_kelp', name: 'Kelpwoven Grips', slot: 'gloves', tier: 3, shares: { def: 4, agi: 4, atk: 4 }, description: 'Wet rope, wet hilt, wet stone: nothing slips.', fit: { elements: ['water'], archetypes: ['pirate', 'striker'] } },
  { id: 'arm_gloves_piston', name: 'Piston Gauntlets', slot: 'gloves', tier: 4, shares: { atk: 7, def: 3, vit: 2 }, description: 'Your punch arrives, and then the second half of it arrives.', fit: { elements: ['metal', 'lightning'], archetypes: ['brawler', 'glitch', 'artisan'] } },

  { id: 'arm_boots_tidewalker', name: 'Tidewalkers', slot: 'boots', tier: 3, shares: { vit: 2, def: 5, agi: 3, hp: 1 }, description: 'They leave wet footprints, even in the desert.', fit: { elements: ['water'], archetypes: ['pirate', 'monk'] } },
  { id: 'arm_boots_stormstride', name: 'Stormstride Boots', slot: 'boots', tier: 4, shares: { agi: 5, def: 4, atk: 2 }, description: 'Copper heels. Do not run in long grass.', fit: { elements: ['lightning', 'wind'], archetypes: ['ninja', 'striker'] } },
  { id: 'arm_boots_comet', name: 'Comet Treads', slot: 'boots', tier: 5, shares: { agi: 5, fte: 2, def: 5 }, description: 'Each step cools behind you with a quiet tick.', fit: { elements: ['void', 'fire', 'light'], archetypes: ['trickster', 'bard'] } },
];

/** `edge`: share of the standard weapon's attack it keeps (never above 1). The rest of the budget goes to `shares`. */
export interface ThemedWeaponSpec { id: string; name: string; kind: WeaponKind; tier: Tier; edge: number; shares: StatLine; description: string }
export const THEMED_WEAPONS: ThemedWeaponSpec[] = [
  { id: 'wpn_bow_amberlimb', name: 'Amberlimb Bow', kind: 'bow', tier: 2, edge: 0.95, shares: { fte: 4, hp: 2 }, description: 'Resin runs in the grain. In sunlight the whole bow glows.' },
  { id: 'wpn_claws_vixen', name: "Vixen's Claws", kind: 'claws', tier: 2, edge: 0.9, shares: { agi: 4, fte: 3 }, description: 'Russet-lacquered, and quicker than an apology.' },
  { id: 'wpn_pan_galley', name: 'Galley Skillet', kind: 'pan', tier: 2, edge: 0.95, shares: { def: 3, vit: 3 }, description: 'It has fed a crew of forty and stopped at least one harpoon.' },
  { id: 'wpn_sword_tidecutter', name: 'Tidecutter', kind: 'sword', tier: 3, edge: 0.95, shares: { agi: 4, hp: 2 }, description: 'The edge is always wet, and it is not always water.' },
  { id: 'wpn_ball_moonpearl', name: 'Moonpearl Ball', kind: 'ball', tier: 3, edge: 0.96, shares: { fte: 5, mp: 2 }, description: 'It rolls out with the tide and always comes back.' },
  { id: 'wpn_staff_prism', name: 'Prismwood Staff', kind: 'staff', tier: 3, edge: 0.95, shares: { fte: 5, mnd: 3, mp: 1 }, description: 'One spell goes in. The colours argue about which comes out.' },
  { id: 'wpn_scythe_gravemist', name: 'Gravemist Scythe', kind: 'scythe', tier: 3, edge: 0.94, shares: { vit: 4, hp: 3 }, description: 'It hangs in the manor garden and mows when nobody is looking.' },
  { id: 'wpn_hammer_steam', name: 'Steamhammer', kind: 'hammer', tier: 4, edge: 0.96, shares: { vit: 3, def: 4 }, description: 'Exhale, whistle, thud.' },
  { id: 'wpn_shuriken_gale', name: 'Galeglass Stars', kind: 'shuriken', tier: 4, edge: 0.97, shares: { fte: 5, agi: 3 }, description: 'Cut from the frozen edge of a thunderhead.' },
  { id: 'wpn_fists_overwound', name: 'Overwound Knuckles', kind: 'fists', tier: 4, edge: 0.94, shares: { pow: 5, hp: 2 }, description: 'Clockwork that stores every blow you decide not to throw.' },
  { id: 'wpn_book_atlas', name: 'Atlas of Missing Stars', kind: 'book', tier: 5, edge: 0.96, shares: { fte: 5, mnd: 3, mp: 3 }, description: 'Every blank space on its maps is labelled in the same worried hand.' },
];
