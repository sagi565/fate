// ============================================================================
// Fate — creatures of the arcane depths. (SCAFFOLD: names, levels, shapes, elements and drops are the
// contract with the map and item files; palettes, attacks and tuning are open.)
// ============================================================================
import type { MobDef } from '@fate/shared';
import type { BossScript } from './mobs';
import { mob, bite, shot, slam, charge, d, POTS_MID, POTS_HIGH } from './mobKit';

export const ARCANE_MOBS: MobDef[] = [
  mob('rattlebone', "Rattlebone", 30, 'skeleton', 'dark', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_old_bone', 0.35), ...POTS_MID] }),
  mob('gravesilk_spider', "Gravesilk Spider", 34, 'spider', 'nature', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_grave_silk', 0.3), ...POTS_MID] }),
  mob('lantern_watcher', "Lantern Watcher", 39, 'watcher', 'spirit', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_spirit_dust', 0.25), ...POTS_MID] }),
  mob('manor_mimic', "Manor Mimic", 46, 'mimic', 'dark', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_old_bone', 0.3), ...POTS_MID] }),
  mob('dread_footman', "Dread Footman", 50, 'skeleton', 'metal', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_old_bone', 0.35), ...POTS_MID] }),
  mob('widow_weaver', "Widow Weaver", 54, 'spider', 'dark', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_grave_silk', 0.35), ...POTS_MID] }),
  mob('lady_ravenmoor', "Lady Ravenmoor", 60, 'spider', 'dark', {},
    { boss: true, size: 2.8, attacks: [bite('slash', 90, 120), shot('orb', 90), slam('ring', 140, 130), charge('slash', 220, 130)], drops: [d('mat_grave_silk', 1), d('arm_accessory_widows_locket', 0.12), ...POTS_HIGH] }),
  mob('prism_beetle', "Prism Beetle", 50, 'beetle', 'earth', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_prism_shard', 0.12), ...POTS_MID] }),
  mob('geode_mimic', "Geode Mimic", 56, 'mimic', 'earth', {},
    { size: 1.2, attacks: [bite('slash', 42, 110)], drops: [d('mat_prism_shard', 0.2), ...POTS_HIGH] }),
  mob('facet_watcher', "Facet Watcher", 62, 'watcher', 'light', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_prism_shard', 0.15), ...POTS_HIGH] }),
  mob('cogling', "Cogling", 64, 'automaton', 'metal', {},
    { size: 0.8, attacks: [bite('slash', 42, 110)], drops: [d('mat_brass_cog', 0.3), ...POTS_HIGH] }),
  mob('brass_scarab', "Brass Scarab", 70, 'beetle', 'metal', {},
    { attacks: [bite('slash', 42, 110)], drops: [d('mat_brass_cog', 0.3), ...POTS_HIGH] }),
  mob('steam_sentinel', "Steam Sentinel", 77, 'automaton', 'fire', {},
    { size: 1.5, attacks: [bite('slash', 42, 110)], drops: [d('mat_brass_cog', 0.35), ...POTS_HIGH] }),
  mob('grand_regulator', "The Grand Regulator", 84, 'automaton', 'metal', {},
    { boss: true, size: 3, attacks: [bite('slash', 90, 120), shot('orb', 90), slam('ring', 140, 130), charge('slash', 220, 130)], drops: [d('mat_brass_cog', 1), d('arm_accessory_perpetual_watch', 0.12), ...POTS_HIGH] }),
  mob('starborn_watcher', "Starborn Watcher", 108, 'watcher', 'void', {},
    { size: 1.2, attacks: [bite('slash', 42, 110)], drops: [d('mat_star_fragment', 0.06), ...POTS_HIGH] }),
  mob('constellation_revenant', "Constellation Revenant", 118, 'skeleton', 'light', {},
    { size: 1.2, attacks: [bite('slash', 42, 110)], drops: [d('mat_star_fragment', 0.07), ...POTS_HIGH] }),
  mob('comet_beetle', "Comet Beetle", 126, 'beetle', 'fire', {},
    { size: 1.3, attacks: [bite('slash', 42, 110)], drops: [d('mat_star_fragment', 0.08), ...POTS_HIGH] }),
  mob('ninth_oracle', "Oracle of the Ninth Sky", 142, 'watcher', 'void', {},
    { boss: true, size: 3, attacks: [bite('slash', 90, 120), shot('orb', 90), slam('ring', 140, 130), charge('slash', 220, 130)], drops: [d('mat_star_fragment', 1), d('arm_accessory_ninth_star', 0.08), ...POTS_HIGH] }),
];

export const ARCANE_BOSS_SCRIPTS: Record<string, BossScript> = {
  lady_ravenmoor: { addMobId: 'widow_weaver', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['...', '...', '...'] },
  grand_regulator: { addMobId: 'cogling', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['...', '...', '...'] },
  ninth_oracle: { addMobId: 'starborn_watcher', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['...', '...', '...'] },
};
