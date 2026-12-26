// ============================================================================
// Fate — creatures of the wild coast & sky: Amberleaf's foxes and elders, the
// drowned shoreline of the Barnacle King, Nerissa's reef and Skarn's storm.
// Names, levels, shapes, elements and drops are the contract with the map and
// item files. Boss attacks unlock in order (three in phase 1, one more per phase).
// ============================================================================
import type { MobDef } from '@fate/shared';
import type { BossScript } from './mobs';
import { mob, st, bite, shot, slam, charge, d, POTS_LOW, POTS_MID, POTS_HIGH } from './mobKit';

export const WILD_MOBS: MobDef[] = [
  // Amberleaf ---------------------------------------------------------------------
  // a skirmisher: pounces in, flicks embers off its brush
  mob('emberbrush_fox', 'Emberbrush Fox', 14, 'fox', 'fire', { primary: '#ea7434', secondary: '#fff0da', accent: '#55291f', glow: '#ffb648' },
    { speed: 88, size: 0.95, attacks: [
      charge('flame', 120, 110, [st('burn', 2000, 0.25)]),
      bite('slash', 38, 105),
      shot('flame', 80, { count: 2, spreadDeg: 22, speed: 230, gravity: 260, lifetimeMs: 900, size: 0.7 }),
    ], drops: [d('mat_fox_tail', 0.35), ...POTS_LOW] }),
  // dives for the eyes, scatters loose feathers
  mob('harvest_crow', 'Harvest Crow', 17, 'bird', 'wind', { primary: '#4d4763', secondary: '#7b7396', accent: '#2a2538', glow: '#ffd25e' },
    { speed: 74, size: 0.9, attacks: [
      charge('wing', 130, 105, [st('blind', 1500, 0.2)]),
      shot('feather', 75, { count: 3, spreadDeg: 28, speed: 270 }),
    ], drops: [d('mat_soft_feather', 0.35), ...POTS_LOW] }),
  // slow, broad, patient: roots and falling amber
  mob('amberwood_elder', 'Amberwood Elder', 21, 'treant', 'nature', { primary: '#8a5d3d', secondary: '#dd7a2a', accent: '#f2b83e', glow: '#ffc44d' },
    { speed: 32, size: 1.3, hpMul: 1.6, defMul: 1.4, xpMul: 1.3, attacks: [
      slam('leaf', 72, 125, { onHit: [st('stun', 600, 0.2)] }),
      bite('vine', 66, 105, { width: 60, onHit: [st('root', 1000, 0.3)] }),
      shot('seed', 90, { count: 3, spreadDeg: 34, speed: 260, gravity: 460, lifetimeMs: 1500 }),
    ], drops: [d('mat_amber_sap', 0.3), d('mat_living_vine', 0.12), ...POTS_MID] }),

  // The tideline --------------------------------------------------------------------
  mob('brine_crab', 'Brine Crab', 22, 'crab', 'water', { primary: '#3f8fae', secondary: '#a8dce4', accent: '#e8875a', glow: '#8fe8ff' },
    { speed: 44, size: 0.9, hpMul: 1.15, defMul: 1.5, attacks: [
      bite('slash', 42, 115, { knockback: 30 }),
      shot('bubble', 80, { count: 2, spreadDeg: 20, speed: 170, lifetimeMs: 1800, onHit: [st('slow', 1500, 0.3)] }),
    ], drops: [d('mat_crab_shell', 0.35), ...POTS_MID] }),
  mob('squall_gull', 'Squall Gull', 25, 'bird', 'wind', { primary: '#f6f4ee', secondary: '#93a8bf', accent: '#6d84a0', glow: '#c8f4ff' },
    { speed: 82, size: 0.9, attacks: [
      shot('wave', 90, { speed: 300, pierce: 2, size: 0.9, onHit: [st('slow', 1200, 0.25)] }),
      charge('wing', 160, 115),
    ], drops: [d('mat_soft_feather', 0.35), ...POTS_MID] }),
  mob('tidepool_jelly', 'Tidepool Jelly', 29, 'jelly', 'lightning', { primary: '#62c6ea', secondary: '#a6ecf0', accent: '#ffffff', glow: '#fff07a' },
    { speed: 40, size: 0.9, attacks: [
      slam('bolt', 62, 105, { placement: 'self', onHit: [st('shock', 2000, 0.4)] }),
      shot('orb', 90, { speed: 170, homing: 0.35, lifetimeMs: 2200, onHit: [st('shock', 1500, 0.25)] }),
    ], drops: [d('mat_pearl', 0.05), ...POTS_MID] }),
  mob('barnacle_king', 'The Barnacle King', 33, 'crab', 'water', { primary: '#a8433f', secondary: '#e8c79a', accent: '#5a2434', glow: '#7ff0e0' },
    { boss: true, speed: 40, size: 2.6, defMul: 1.15, attacks: [
      bite('anchor', 104, 130, { width: 70, knockback: 70, onHit: [st('stun', 600, 0.25)] }),
      shot('coin', 70, { count: 7, spreadDeg: 80, speed: 330, gravity: 620, lifetimeMs: 1700, size: 1.2 }),
      charge('wave', 260, 125, [st('knockup', 400, 0.35)]),
      { type: 'zone', visual: 'bubble', radius: 105, durationMs: 2600, tickMs: 500, damagePct: 40, healPct: 0, slowPct: 35, placement: 'target' },
      shot('anchor', 140, { speed: 300, gravity: 420, lifetimeMs: 2000, size: 2.2, onHit: [st('root', 1200, 0.5)] }),
      slam('wave', 170, 135, { placement: 'self', onHit: [st('slow', 2500, 0.6)] }),
    ], drops: [d('mat_crab_shell', 1), d('mat_pearl', 0.6), d('arm_accessory_barnacle_band', 0.15), d('potion_hp_l', 0.5), ...POTS_MID] }),

  // Moonwake reef ----------------------------------------------------------------------
  mob('reef_serpent', 'Reef Serpent', 42, 'serpent', 'water', { primary: '#1f9c96', secondary: '#f6e7a6', accent: '#ff8a4a', glow: '#a4ffe4' },
    { speed: 70, attacks: [
      bite('slash', 58, 120, { lunge: 24, onHit: [st('poison', 4000, 0.35)] }),
      shot('wave', 95, { speed: 320, pierce: 2 }),
    ], drops: [d('mat_pearl', 0.1), ...POTS_MID] }),
  mob('moonlit_jelly', 'Moonlit Jelly', 45, 'jelly', 'light', { primary: '#a99cf0', secondary: '#e6d6ff', accent: '#ffffff', glow: '#fff3b8' },
    { speed: 42, size: 1.05, attacks: [
      shot('star', 90, { count: 3, spreadDeg: 50, speed: 190, homing: 0.4, lifetimeMs: 2200 }),
      { type: 'zone', visual: 'ring', radius: 85, durationMs: 2200, tickMs: 500, damagePct: 38, healPct: 0, slowPct: 25, placement: 'target', onHit: [st('blind', 1500, 0.2)] },
    ], drops: [d('mat_pearl', 0.12), ...POTS_MID] }),
  mob('coral_crab', 'Coral Crab', 48, 'crab', 'nature', { primary: '#f0707e', secondary: '#ffd9a0', accent: '#b83a78', glow: '#8affd8' },
    { speed: 42, size: 1.1, hpMul: 1.35, defMul: 1.6, xpMul: 1.15, attacks: [
      bite('slash', 52, 115, { hits: 2, knockback: 24 }),
      shot('spike', 80, { count: 5, spreadDeg: 90, speed: 280, gravity: 380, lifetimeMs: 1300 }),
      slam('spike', 78, 110, { placement: 'self', onHit: [st('bleed', 3000, 0.35)] }),
    ], drops: [d('mat_crab_shell', 0.3), d('mat_pearl', 0.06), ...POTS_MID] }),
  mob('nerissa', 'Nerissa, the Tide Leviathan', 54, 'serpent', 'water', { primary: '#4a8fd0', secondary: '#f4ecd8', accent: '#5fd8d0', glow: '#b8fff4' },
    { boss: true, speed: 54, size: 3, attacks: [
      shot('wave', 100, { count: 3, spreadDeg: 26, speed: 330, pierce: 4, size: 1.6 }),
      bite('slash', 130, 135, { width: 80, lunge: 30, knockback: 50 }),
      { type: 'zone', visual: 'wave', radius: 120, durationMs: 2800, tickMs: 500, damagePct: 42, healPct: 0, slowPct: 35, placement: 'target' },
      shot('bubble', 80, { count: 6, spreadDeg: 150, speed: 170, homing: 0.35, lifetimeMs: 3000, size: 1.4, onHit: [st('silence', 1200, 0.3)] }),
      charge('wave', 300, 145, [st('knockup', 500, 0.45)]),
      { type: 'zone', visual: 'ring', radius: 200, durationMs: 1600, tickMs: 400, damagePct: 55, healPct: 0, slowPct: 0, placement: 'self', onHit: [st('confuse', 1200, 0.3)] },
    ], drops: [d('mat_pearl', 1), d('arm_accessory_tidesong_pearl', 0.15), d('mat_spirit_dust', 0.6), d('elixir', 0.4), ...POTS_MID] }),

  // The storm crags ------------------------------------------------------------------------
  mob('stormcrest_roc', 'Stormcrest Roc', 80, 'bird', 'lightning', { primary: '#3f5486', secondary: '#f4ead2', accent: '#7f9fdc', glow: '#ffe45c' },
    { speed: 84, size: 1.4, hpMul: 1.4, xpMul: 1.2, attacks: [
      charge('bolt', 190, 125, [st('shock', 2500, 0.35)]),
      shot('feather', 85, { count: 4, spreadDeg: 36, speed: 360, onHit: [st('shock', 1500, 0.2)] }),
      bite('wing', 70, 120, { knockback: 70 }),
    ], drops: [d('mat_storm_feather', 0.15), ...POTS_HIGH] }),
  mob('coilthunder_serpent', 'Coilthunder Serpent', 86, 'serpent', 'lightning', { primary: '#4b3f8c', secondary: '#e9dcb8', accent: '#8a6ae0', glow: '#ffe84a' },
    { speed: 62, size: 1.1, hpMul: 1.3, xpMul: 1.1, attacks: [
      shot('bolt', 115, { speed: 460, pierce: 2, onHit: [st('shock', 2500, 0.4)] }),
      bite('slash', 66, 130, { lunge: 26, onHit: [st('poison', 4000, 0.35)] }),
      slam('bolt', 88, 115, { placement: 'self', onHit: [st('stun', 700, 0.25)] }),
    ], drops: [d('mat_storm_feather', 0.12), ...POTS_HIGH] }),
  mob('cloudpine_treant', 'Cloudpine Treant', 92, 'treant', 'wind', { primary: '#6d6a78', secondary: '#2f8078', accent: '#a8e0d0', glow: '#b8fff0' },
    { speed: 34, size: 1.5, hpMul: 1.8, defMul: 1.6, xpMul: 1.35, attacks: [
      slam('cloud', 100, 135, { onHit: [st('knockup', 450, 0.35)] }),
      shot('spike', 80, { count: 6, spreadDeg: 40, speed: 380 }),
      { type: 'zone', visual: 'cloud', radius: 100, durationMs: 2600, tickMs: 500, damagePct: 38, healPct: 0, slowPct: 35, placement: 'target' },
    ], drops: [d('mat_amber_sap', 0.3), d('mat_living_vine', 0.25), ...POTS_HIGH] }),
  mob('skarn', 'Skarn, the Tempest Roc', 98, 'bird', 'lightning', { primary: '#33305e', secondary: '#e6e4f6', accent: '#7a62d8', glow: '#9ff0ff' },
    { boss: true, speed: 72, size: 3, attacks: [
      shot('bolt', 90, { count: 5, spreadDeg: 54, speed: 440, pierce: 1, size: 1.4, onHit: [st('shock', 2500, 0.45)] }),
      bite('wing', 140, 135, { width: 100, knockback: 110 }),
      charge('bolt', 340, 150, [st('stun', 700, 0.35)]),
      shot('feather', 75, { count: 10, spreadDeg: 160, speed: 300, gravity: 200, lifetimeMs: 2000, size: 1.5, onHit: [st('bleed', 3000, 0.35)] }),
      { type: 'zone', visual: 'cloud', radius: 150, durationMs: 3000, tickMs: 500, damagePct: 50, healPct: 0, slowPct: 30, placement: 'target', onHit: [st('shock', 2000, 0.4)] },
      { type: 'zone', visual: 'bolt', radius: 220, durationMs: 1500, tickMs: 500, damagePct: 75, healPct: 0, slowPct: 0, placement: 'self', onHit: [st('knockup', 500, 0.5)] },
    ], drops: [d('mat_storm_feather', 1), d('arm_accessory_stormcaller_plume', 0.12), d('mat_fate_thread', 0.12), d('elixir', 0.6), ...POTS_HIGH] }),
];

export const WILD_BOSS_SCRIPTS: Record<string, BossScript> = {
  barnacle_king: { addMobId: 'brine_crab', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: [
    'The Barnacle King rattles his hoard: "Every ship pays the toll."',
    'Timber groans. The tideline crawls to its king!',
    'His crown splits, and the whole drowned fleet roars with him!',
  ] },
  nerissa: { addMobId: 'reef_serpent', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: [
    'Nerissa unfurls her fins, and the tide forgets which way to fall.',
    '"I was old when the moon learned to pull."',
    'The sea draws one long breath, and stands up.',
  ] },
  skarn: { addMobId: 'stormcrest_roc', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: [
    'Skarn beats his wings, and the sky answers in thunder!',
    'Lightning nests in his feathers. The flock is coming.',
    'The storm has no eye now. It has Skarn.',
  ] },
};
