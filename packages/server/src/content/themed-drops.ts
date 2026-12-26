// Themed gear found on the creatures it belongs to. Kept apart from the bestiary so the
// loot of a whole region can be read (and tuned) in one place. Tier and rank gates live on
// the items themselves, so a lucky low rank may carry a legendary home but not wear it.
import type { MobDef } from '@fate/shared';

/** Ordinary creatures drop a given piece about once in 170 kills, bosses about once in 16. */
const COMMON = 0.006;
const BOSS = 0.06;

const THEMED_DROPS: Record<string, string[]> = {
  // Autumn vale and the coast
  emberbrush_fox: ['arm_accessory_foxfire_earrings', 'wpn_claws_vixen'],
  harvest_crow: ['arm_accessory_crow_talisman', 'arm_helmet_harvest_cowl'],
  amberwood_elder: ['arm_accessory_amber_drop', 'wpn_bow_amberlimb', 'arm_armor_fieldhand'],
  brine_crab: ['arm_accessory_sailors_knot', 'wpn_pan_galley'],
  squall_gull: ['arm_accessory_saltwind_compass'],
  tidepool_jelly: ['arm_accessory_pilgrim_scallop'],
  barnacle_king: ['wpn_sword_tidecutter', 'arm_helmet_diver'],
  // Coral sanctum
  reef_serpent: ['arm_accessory_siren_earrings', 'arm_gloves_kelp'],
  moonlit_jelly: ['wpn_ball_moonpearl'],
  coral_crab: ['arm_accessory_coral_ring', 'arm_armor_coralmail'],
  nerissa: ['wpn_ball_moonpearl', 'arm_armor_coralmail', 'arm_boots_tidewalker'],
  // Cemetery and manor
  rattlebone: ['arm_accessory_knucklebone'],
  gravesilk_spider: ['arm_accessory_mourning_brooch'],
  lantern_watcher: ['arm_accessory_grave_lantern', 'arm_helmet_gravewarden'],
  dread_footman: ['wpn_scythe_gravemist'],
  manor_mimic: ['arm_accessory_key_to_no_door'],
  lady_ravenmoor: ['wpn_scythe_gravemist', 'arm_accessory_key_to_no_door'],
  // Prism caverns
  prism_beetle: ['arm_accessory_prism_pendant'],
  geode_mimic: ['arm_accessory_geode_ring'],
  facet_watcher: ['wpn_staff_prism', 'arm_accessory_choirglass_earrings'],
  // Foundry
  cogling: ['arm_accessory_cogtooth_ring', 'arm_gloves_piston'],
  brass_scarab: ['arm_accessory_brass_butterfly', 'wpn_fists_overwound'],
  steam_sentinel: ['arm_helmet_pressure', 'arm_armor_boilerplate', 'wpn_hammer_steam'],
  grand_regulator: ['arm_accessory_regulator_monocle', 'wpn_hammer_steam', 'arm_armor_boilerplate'],
  // Thunderroost
  stormcrest_roc: ['wpn_shuriken_gale'],
  coilthunder_serpent: ['arm_accessory_bottled_lightning', 'arm_boots_stormstride'],
  cloudpine_treant: ['arm_accessory_thunder_bell'],
  skarn: ['wpn_shuriken_gale', 'arm_boots_stormstride', 'arm_accessory_bottled_lightning'],
  // Observatory: tier 5 outside the Sovereign Court, for the B and A ranks who may enter
  starborn_watcher: ['arm_accessory_observatory_eye', 'arm_helmet_stargazer'],
  constellation_revenant: ['arm_accessory_orrery_ring', 'arm_armor_astral'],
  comet_beetle: ['arm_accessory_comet_brooch', 'arm_boots_comet'],
  ninth_oracle: ['wpn_book_atlas', 'arm_accessory_event_horizon', 'arm_accessory_small_hours', 'arm_armor_astral', 'arm_helmet_stargazer'],
};

export const withThemedDrops = (m: MobDef): MobDef => {
  const ids = THEMED_DROPS[m.id];
  return ids ? { ...m, drops: [...m.drops, ...ids.map((itemId) => ({ itemId, chance: m.boss ? BOSS : COMMON }))] } : m;
};

export const THEMED_DROP_MOBS = Object.keys(THEMED_DROPS);
