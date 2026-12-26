// ============================================================================
// Fate — creatures of the wild coast & sky. (SCAFFOLD: names, levels, shapes, elements and drops are the
// contract with the map and item files; palettes, attacks and tuning are open.)
// ============================================================================
import type { MobDef } from '@fate/shared';
import type { BossScript } from './mobs';
import { mob, bite, shot, slam, charge, d, POTS_LOW, POTS_MID, POTS_HIGH } from './mobKit';

export const WILD_MOBS: MobDef[] = [
  mob('emberbrush_fox', "Emberbrush Fox", 14, 'fox', 'fire', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_fox_tail', 0.35), ...POTS_LOW] }),
  mob('harvest_crow', "Harvest Crow", 17, 'bird', 'wind', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_soft_feather', 0.35), ...POTS_LOW] }),
  mob('amberwood_elder', "Amberwood Elder", 21, 'treant', 'nature', {},
    { size: 1.3, attacks: [bite('slash', 42, 110)], drops: [d('mat_amber_sap', 0.3), ...POTS_MID] }),
  mob('brine_crab', "Brine Crab", 22, 'crab', 'water', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_crab_shell', 0.35), ...POTS_MID] }),
  mob('squall_gull', "Squall Gull", 25, 'bird', 'wind', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_soft_feather', 0.35), ...POTS_MID] }),
  mob('tidepool_jelly', "Tidepool Jelly", 29, 'jelly', 'lightning', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_pearl', 0.05), ...POTS_MID] }),
  mob('barnacle_king', "The Barnacle King", 33, 'crab', 'water', {},
    { boss: true, size: 2.6, attacks: [bite('slash', 90, 120), shot('orb', 90), slam('ring', 140, 130), charge('slash', 220, 130)], drops: [d('mat_crab_shell', 1), d('mat_pearl', 0.6), d('arm_accessory_barnacle_band', 0.15), ...POTS_MID] }),
  mob('reef_serpent', "Reef Serpent", 42, 'serpent', 'water', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_pearl', 0.1), ...POTS_MID] }),
  mob('moonlit_jelly', "Moonlit Jelly", 45, 'jelly', 'light', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_pearl', 0.12), ...POTS_MID] }),
  mob('coral_crab', "Coral Crab", 48, 'crab', 'nature', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_crab_shell', 0.3), ...POTS_MID] }),
  mob('nerissa', "Nerissa, the Tide Leviathan", 54, 'serpent', 'water', {},
    { boss: true, size: 3, attacks: [bite('slash', 90, 120), shot('orb', 90), slam('ring', 140, 130), charge('slash', 220, 130)], drops: [d('mat_pearl', 1), d('arm_accessory_tidesong_pearl', 0.15), ...POTS_MID] }),
  mob('stormcrest_roc', "Stormcrest Roc", 80, 'bird', 'lightning', {},
    { size: 1.4, attacks: [bite('slash', 42, 110)], drops: [d('mat_storm_feather', 0.15), ...POTS_HIGH] }),
  mob('coilthunder_serpent', "Coilthunder Serpent", 86, 'serpent', 'lightning', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_storm_feather', 0.12), ...POTS_HIGH] }),
  mob('cloudpine_treant', "Cloudpine Treant", 92, 'treant', 'wind', {},
    { size: 1.5, attacks: [bite('slash', 42, 110)], drops: [d('mat_amber_sap', 0.3), ...POTS_HIGH] }),
  mob('skarn', "Skarn, the Tempest Roc", 98, 'bird', 'lightning', {},
    { boss: true, size: 3, attacks: [bite('slash', 90, 120), shot('orb', 90), slam('ring', 140, 130), charge('slash', 220, 130)], drops: [d('mat_storm_feather', 1), d('arm_accessory_stormcaller_plume', 0.12), ...POTS_HIGH] }),
];

export const WILD_BOSS_SCRIPTS: Record<string, BossScript> = {
  barnacle_king: { addMobId: 'brine_crab', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['...', '...', '...'] },
  nerissa: { addMobId: 'reef_serpent', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['...', '...', '...'] },
  skarn: { addMobId: 'stormcrest_roc', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['...', '...', '...'] },
};
