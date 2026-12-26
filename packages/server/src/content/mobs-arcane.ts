// ============================================================================
// Fate — creatures of the arcane depths: the Gloamveil dead, Ravenmoor's household, crystal caverns, the
// Clockwork Foundry and the Astral Observatory. Stats stay on the shared curve (mobKit.ts); each creature
// fights the way it is built.
// ============================================================================
import type { MobDef } from '@fate/shared';
import type { BossScript } from './mobs';
import { mob, st, bite, shot, slam, charge, call, d, POTS_MID, POTS_HIGH } from './mobKit';

export const ARCANE_MOBS: MobDef[] = [
  mob('rattlebone', "Rattlebone", 30, 'skeleton', 'dark', { primary: '#efe6d0', secondary: '#6a5490', accent: '#3a2f4a', glow: '#8dff7a' },
    { speed: 58, attacks: [bite('fist', 44, 112, { knockback: 45 }), shot('rock', 85, { gravity: 520, speed: 250, lifetimeMs: 1500 })], drops: [d('mat_old_bone', 0.35), ...POTS_MID] }),
  mob('gravesilk_spider', "Gravesilk Spider", 34, 'spider', 'nature', { primary: '#8f7fa6', secondary: '#eee8de', accent: '#d8d0e8', glow: '#b4ff5a' },
    { speed: 78, hpMul: 0.95, attacks: [charge('vine', 120, 110), shot('cloud', 70, { speed: 230, onHit: [st('slow', 2200, 0.45)] })], drops: [d('mat_grave_silk', 0.3), ...POTS_MID] }),
  mob('lantern_watcher', "Lantern Watcher", 39, 'watcher', 'spirit', { primary: '#6a5a86', secondary: '#3a3850', accent: '#d8cfe8', glow: '#7dffe0' },
    { speed: 50, defMul: 1.1, attacks: [shot('beam', 100, { speed: 380, pierce: 1, onHit: [st('blind', 1800, 0.25)] }), slam('orb', 80, 75, { placement: 'target', durationMs: 2000, tickMs: 500 })], drops: [d('mat_spirit_dust', 0.25), ...POTS_MID] }),
  mob('manor_mimic', "Manor Mimic", 46, 'mimic', 'dark', { primary: '#8a4a32', secondary: '#e2ae4a', accent: '#8e2450', glow: '#ffe066' },
    { speed: 66, hpMul: 1.3, defMul: 1.3, attacks: [bite('vine', 74, 118, { onHit: [st('root', 800, 0.3)] }), shot('coin', 70, { count: 4, spreadDeg: 44, gravity: 460, speed: 270, lifetimeMs: 1400 })], drops: [d('mat_old_bone', 0.3), ...POTS_MID] }),
  mob('dread_footman', "Dread Footman", 50, 'skeleton', 'metal', { primary: '#e6dfcc', secondary: '#8a2440', accent: '#e0b04a', glow: '#b98cff' },
    { speed: 56, hpMul: 1.2, defMul: 1.2, attacks: [bite('flame', 54, 118, { onHit: [st('burn', 2500, 0.3)] }), shot('pan', 95, { speed: 320, bounce: 1 })], drops: [d('mat_old_bone', 0.35), ...POTS_MID] }),
  mob('widow_weaver', "Widow Weaver", 54, 'spider', 'dark', { primary: '#362b46', secondary: '#7a3a5c', accent: '#e2b64a', glow: '#ff5a70' },
    { speed: 76, attacks: [bite('spike', 50, 80, { hits: 2, onHit: [st('poison', 4000, 0.35)] }), shot('spike', 90, { count: 2, spreadDeg: 14, speed: 380 }), charge('slash', 140, 118)], drops: [d('mat_grave_silk', 0.35), ...POTS_MID] }),
  mob('lady_ravenmoor', "Lady Ravenmoor", 60, 'spider', 'dark', { primary: '#4a3468', secondary: '#9c2348', accent: '#e4bd62', glow: '#c65aff' },
    { boss: true, speed: 62, size: 2.5, attacks: [
      bite('blade', 130, 135, { hits: 2, width: 60, onHit: [st('bleed', 4000, 0.5)] }),
      shot('spike', 80, { count: 7, spreadDeg: 80, speed: 340, onHit: [st('poison', 4000, 0.4)] }),
      shot('feather', 95, { count: 4, spreadDeg: 50, speed: 240, homing: 0.35, curve: 30, lifetimeMs: 2600 }),
      { type: 'zone', visual: 'vine', radius: 150, durationMs: 4500, tickMs: 500, damagePct: 34, healPct: 0, slowPct: 50, placement: 'target', onHit: [st('root', 900, 0.25)] },
      charge('slash', 260, 145, [st('knockup', 500, 0.4)]),
      call('skull', 'melee', 2, 80),
    ], drops: [d('mat_grave_silk', 1), d('arm_accessory_widows_locket', 0.12), d('mat_spirit_dust', 0.6), d('elixir', 0.4), ...POTS_HIGH] }),
  mob('prism_beetle', "Prism Beetle", 50, 'beetle', 'earth', { primary: '#7f8cf0', secondary: '#3a3470', accent: '#f4c8ff', glow: '#8ff0ff' },
    { speed: 48, hpMul: 1.2, defMul: 1.5, attacks: [charge('shard', 130, 120), shot('shard', 70, { count: 3, spreadDeg: 40, speed: 300, bounce: 1 })], drops: [d('mat_prism_shard', 0.12), ...POTS_MID] }),
  mob('geode_mimic', "Geode Mimic", 56, 'mimic', 'earth', { primary: '#75708c', secondary: '#5a2f9a', accent: '#b070ff', glow: '#7ff0ff' },
    { speed: 58, size: 1.2, hpMul: 1.4, defMul: 1.5, attacks: [bite('shard', 84, 122, { onHit: [st('bleed', 3000, 0.3)] }), slam('spike', 80, 110, { placement: 'target', durationMs: 600, onHit: [st('knockup', 400, 0.3)] })], drops: [d('mat_prism_shard', 0.2), ...POTS_HIGH] }),
  mob('facet_watcher', "Facet Watcher", 62, 'watcher', 'light', { primary: '#ffdf9c', secondary: '#d9a0d8', accent: '#ffc4de', glow: '#fff2b0' },
    { speed: 54, attacks: [shot('beam', 72, { count: 3, spreadDeg: 26, speed: 460, pierce: 1 }), shot('shard', 95, { homing: 0.4, speed: 220, onHit: [st('blind', 1800, 0.25)] })], drops: [d('mat_prism_shard', 0.15), ...POTS_HIGH] }),
  mob('cogling', "Cogling", 64, 'automaton', 'metal', { primary: '#d99a48', secondary: '#6a4434', accent: '#56cbb8', glow: '#8affe6' },
    { speed: 76, size: 0.8, hpMul: 0.8, attacks: [bite('fist', 62, 110, { knockback: 70 }), charge('ring', 90, 95)], drops: [d('mat_brass_cog', 0.3), ...POTS_HIGH] }),
  mob('brass_scarab', "Brass Scarab", 70, 'beetle', 'metal', { primary: '#c8873e', secondary: '#5a3c2c', accent: '#58c8b4', glow: '#6affdc' },
    { speed: 50, hpMul: 1.3, defMul: 1.6, attacks: [charge('ring', 150, 122), bite('blade', 48, 72, { hits: 2, onHit: [st('bleed', 3000, 0.25)] }), slam('cloud', 80, 60, { placement: 'self', durationMs: 1800, tickMs: 450, onHit: [st('burn', 2000, 0.25)] })], drops: [d('mat_brass_cog', 0.3), ...POTS_HIGH] }),
  mob('steam_sentinel', "Steam Sentinel", 77, 'automaton', 'fire', { primary: '#6d7f94', secondary: '#c98a3e', accent: '#d0693c', glow: '#ff9a3d' },
    { speed: 36, size: 1.5, hpMul: 1.7, defMul: 1.6, attacks: [bite('fist', 92, 138, { knockback: 90, onHit: [st('stun', 700, 0.3)] }), slam('flame', 95, 70, { placement: 'front', durationMs: 1800, tickMs: 450, onHit: [st('burn', 3000, 0.35)] }), shot('cloud', 95, { size: 1.6, speed: 170, lifetimeMs: 2200, onHit: [st('slow', 2000, 0.4)] })], drops: [d('mat_brass_cog', 0.35), d('mat_golem_core', 0.15), ...POTS_HIGH] }),
  mob('grand_regulator', "The Grand Regulator", 84, 'automaton', 'metal', { primary: '#c98a3c', secondary: '#7a2438', accent: '#4fc0b0', glow: '#ffd06a' },
    { boss: true, speed: 42, size: 2.4, attacks: [
      bite('fist', 140, 150, { width: 80, knockback: 80, onHit: [st('stun', 900, 0.4)] }),
      { type: 'zone', visual: 'ring', radius: 190, durationMs: 2400, tickMs: 600, damagePct: 48, healPct: 0, slowPct: 55, placement: 'self', onHit: [st('slow', 2500, 0.6)] },
      shot('ring', 88, { count: 6, spreadDeg: 360, speed: 210, bounce: 2, lifetimeMs: 2800 }),
      shot('blade', 115, { count: 2, spreadDeg: 24, speed: 300, curve: 45, pierce: 4, size: 1.8, lifetimeMs: 2200 }),
      slam('anchor', 120, 145, { placement: 'target', durationMs: 500, onHit: [st('silence', 1800, 0.4)] }),
      call('ring', 'bomber', 3, 100),
    ], drops: [d('mat_brass_cog', 1), d('arm_accessory_perpetual_watch', 0.12), d('mat_golem_core', 0.8), d('elixir', 0.5), ...POTS_HIGH] }),
  mob('starborn_watcher', "Starborn Watcher", 108, 'watcher', 'void', { primary: '#4a3aa0', secondary: '#a24ad0', accent: '#f2c55c', glow: '#e0a8ff' },
    { speed: 60, size: 1.2, hpMul: 1.1, attacks: [shot('beam', 118, { speed: 500, pierce: 3, size: 1.3, onHit: [st('confuse', 1200, 0.2)] }), shot('star', 75, { count: 4, spreadDeg: 70, speed: 210, homing: 0.4, lifetimeMs: 2400 })], drops: [d('mat_star_fragment', 0.06), ...POTS_HIGH] }),
  mob('constellation_revenant', "Constellation Revenant", 118, 'skeleton', 'light', { primary: '#d3e2ff', secondary: '#2b3482', accent: '#ffd98a', glow: '#9fe4ff' },
    { speed: 56, size: 1.2, hpMul: 1.5, defMul: 1.4, attacks: [bite('star', 66, 78, { hits: 2, onHit: [st('bleed', 3000, 0.3)] }), shot('wave', 115, { speed: 420, pierce: 2 }), charge('star', 150, 125)], drops: [d('mat_star_fragment', 0.07), ...POTS_HIGH] }),
  mob('comet_beetle', "Comet Beetle", 126, 'beetle', 'fire', { primary: '#463a68', secondary: '#241c38', accent: '#ffb84a', glow: '#ffd27a' },
    { speed: 54, size: 1.3, hpMul: 1.6, defMul: 1.6, attacks: [charge('fireball', 220, 135, [st('burn', 3500, 0.45)]), slam('rock', 95, 125, { placement: 'target', durationMs: 500, onHit: [st('knockup', 500, 0.4)] }), shot('fireball', 85, { count: 3, spreadDeg: 40, gravity: 420, speed: 330, lifetimeMs: 1700 })], drops: [d('mat_star_fragment', 0.08), ...POTS_HIGH] }),
  mob('ninth_oracle', "Oracle of the Ninth Sky", 142, 'watcher', 'void', { primary: '#33207a', secondary: '#f0bf56', accent: '#c43ce0', glow: '#c98aff' },
    { boss: true, speed: 52, size: 2.5, attacks: [
      shot('beam', 135, { speed: 560, pierce: 6, size: 1.8, onHit: [st('blind', 2000, 0.35)] }),
      shot('star', 78, { count: 9, spreadDeg: 360, speed: 190, homing: 0.3, lifetimeMs: 3200 }),
      { type: 'zone', visual: 'star', radius: 170, durationMs: 3200, tickMs: 400, damagePct: 46, healPct: 0, slowPct: 30, placement: 'target', onHit: [st('confuse', 1500, 0.35)] },
      bite('ring', 150, 140, { width: 90, hits: 2, knockback: 90 }),
      shot('orb', 145, { size: 2.6, speed: 150, homing: 0.5, splitOnHit: 9, lifetimeMs: 3400, onHit: [st('silence', 1800, 0.4)] }),
      call('orb', 'orbit', 4, 95),
    ], drops: [d('mat_star_fragment', 1), d('arm_accessory_ninth_star', 0.08), d('mat_fate_thread', 0.6), d('elixir', 1), ...POTS_HIGH] }),
];

export const ARCANE_BOSS_SCRIPTS: Record<string, BossScript> = {
  lady_ravenmoor: { addMobId: 'widow_weaver', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['"You have torn the lace. My household will see to you."', 'Lady Ravenmoor lifts her veil. Every curtain in the manor begins to move.', '"You will stay for supper. I insist."'] },
  grand_regulator: { addMobId: 'cogling', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['The gavel falls. "Order! The court of hours will have order!"', '"Objection overruled. Your time is hereby forfeit."', 'The pendulum stops. The clock strikes thirteen.'] },
  ninth_oracle: { addMobId: 'starborn_watcher', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['The great eye opens wider, and eight skies go dark.', '"I have already seen how you fall. Shall I show you?"', 'The ninth star descends. It has your name on it.'] },
};
