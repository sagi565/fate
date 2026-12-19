// ============================================================================
// Fate — bestiary. Original creatures only. Stats come from a single curve so
// the world scales smoothly; individual mobs tweak multipliers, looks and
// attacks (attacks are plain EffectComponents executed by the same engine as
// player skills).
// ============================================================================
import type { EffectComponent, Element, MobDef, Palette, StatusApply, VisualBase } from '@fate/shared';

type Shape = MobDef['look']['shape'];

interface MobOpts {
  hpMul?: number; atkMul?: number; defMul?: number; xpMul?: number; glyphMul?: number;
  speed?: number; size?: number; boss?: boolean;
  attacks: EffectComponent[];
  drops?: MobDef['drops'];
}

export function mobHp(level: number): number { return Math.round(30 + 14 * level + 0.9 * level * level); }
export function mobAtk(level: number): number { return Math.round(8 + 3.2 * level); }
export function mobDef(level: number): number { return Math.round(2 + 1.0 * level); }
export function mobXp(level: number): number { return Math.round(6 + 10 * Math.pow(level, 1.5)); }

function mob(id: string, name: string, level: number, shape: Shape, element: Element, palette: Partial<Palette>, o: MobOpts): MobDef {
  const boss = o.boss ?? false;
  return {
    id, name, level,
    hp: Math.round(mobHp(level) * (o.hpMul ?? 1) * (boss ? 14 : 1)),
    atk: Math.round(mobAtk(level) * (o.atkMul ?? 1) * (boss ? 1.35 : 1)),
    def: Math.round(mobDef(level) * (o.defMul ?? 1) * (boss ? 1.4 : 1)),
    xp: Math.round(mobXp(level) * (o.xpMul ?? 1) * (boss ? 25 : 1)),
    glyph: [Math.round((2 + level * 1.5) * (o.glyphMul ?? 1) * (boss ? 12 : 1)), Math.round((5 + level * 3) * (o.glyphMul ?? 1) * (boss ? 12 : 1))],
    speed: o.speed ?? 60,
    element, boss,
    look: { shape, palette, size: o.size ?? 1 },
    attacks: o.attacks,
    drops: o.drops ?? [],
  };
}

// ---- attack vocabulary --------------------------------------------------------------
const st = (status: StatusApply['status'], durationMs: number, chance: number, power?: number): StatusApply => ({ status, durationMs, chance, ...(power !== undefined ? { power } : {}) });

function bite(visual: VisualBase, range: number, pct: number, extra: Partial<Extract<EffectComponent, { type: 'melee' }>> = {}): EffectComponent {
  return { type: 'melee', visual, range, width: 40, hits: 1, damagePct: pct, knockback: 20, lunge: 0, ...extra };
}
function shot(visual: VisualBase, pct: number, extra: Partial<Extract<EffectComponent, { type: 'projectile' }>> = {}): EffectComponent {
  return { type: 'projectile', visual, speed: 260, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 1600, size: 1, damagePct: pct, ...extra };
}
function slam(visual: VisualBase, radius: number, pct: number, extra: Partial<Extract<EffectComponent, { type: 'zone' }>> = {}): EffectComponent {
  return { type: 'zone', visual, radius, durationMs: 350, tickMs: 1000, damagePct: pct, healPct: 0, slowPct: 0, placement: 'front', ...extra };
}
function charge(visual: VisualBase, distance: number, pct: number, onHit?: StatusApply[]): EffectComponent {
  return { type: 'dash', visual, distance, iframesMs: 0, damagePct: pct, passThrough: true, ...(onHit ? { onHit } : {}) };
}
function call(visual: VisualBase, behavior: Extract<EffectComponent, { type: 'summon' }>['behavior'], count: number, powerPct: number): EffectComponent {
  return { type: 'summon', visual, count, durationMs: 12000, behavior, hpPct: 4, powerPct, actionMs: 1500 };
}

const d = (itemId: string, chance: number) => ({ itemId, chance });
const POTS_LOW = [d('potion_hp_s', 0.08), d('potion_mp_s', 0.05)];
const POTS_MID = [d('potion_hp_m', 0.07), d('potion_mp_m', 0.05)];
const POTS_HIGH = [d('potion_hp_l', 0.06), d('potion_mp_l', 0.05), d('elixir', 0.01)];

// ---- the bestiary -----------------------------------------------------------------
export const MOBS: MobDef[] = [
  // The Lowlands ----------------------------------------------------------------
  mob('puddle_slime', 'Puddle Slime', 1, 'slime', 'water', { primary: '#5fb4e8', secondary: '#2f6f9e', accent: '#d8f3ff', glow: '#9fe0ff' },
    { speed: 38, size: 0.8, attacks: [bite('bubble', 34, 90)], drops: [d('mat_slime_gel', 0.4), ...POTS_LOW] }),
  mob('sproutcap', 'Sproutcap', 3, 'mushroom', 'nature', { primary: '#d8743c', secondary: '#f3e2c2', accent: '#7cc464', glow: '#ffd27a' },
    { speed: 42, size: 0.9, attacks: [bite('fist', 36, 100), shot('seed', 90, { speed: 220, gravity: 500, lifetimeMs: 1400 })], drops: [d('mat_mushroom_cap', 0.4), ...POTS_LOW] }),
  mob('reed_wisp', 'Reed Wisp', 6, 'spirit', 'wind', { primary: '#b8e6c1', secondary: '#5a9d74', accent: '#ffffff', glow: '#d9ffe4' },
    { speed: 55, size: 0.8, attacks: [shot('feather', 95, { speed: 240, curve: 30 })], drops: [d('mat_soft_feather', 0.35), ...POTS_LOW] }),
  mob('mudhopper', 'Mudhopper', 8, 'slime', 'earth', { primary: '#8a6a45', secondary: '#4d3a24', accent: '#c7a26b', glow: '#e3c08a' },
    { speed: 48, size: 1.1, hpMul: 1.2, attacks: [bite('rock', 36, 100), slam('rock', 56, 120, { placement: 'self' })], drops: [d('mat_slime_gel', 0.3), d('mat_iron_ore', 0.1), ...POTS_LOW] }),
  mob('mire_monarch', 'The Mire Monarch', 12, 'slime', 'water', { primary: '#3d8fb8', secondary: '#1d4f6b', accent: '#ffd84a', glow: '#7fd9ff' },
    { boss: true, speed: 40, size: 2.6, attacks: [
      bite('bubble', 70, 110, { knockback: 50 }),
      slam('wave', 110, 130, { placement: 'self', onHit: [st('slow', 2000, 0.6)] }),
      shot('bubble', 90, { count: 5, spreadDeg: 60, speed: 200, gravity: 380, lifetimeMs: 1800 }),
      call('bubble', 'melee', 3, 60),
    ], drops: [d('mat_slime_gel', 1), d('wpn_sword_t2', 0.15), d('wpn_staff_t2', 0.15), d('arm_helmet_t2', 0.2), d('potion_hp_m', 0.6)] }),

  // Sunpetal Meadow ------------------------------------------------------------------
  mob('petal_imp', 'Petal Imp', 10, 'imp', 'nature', { primary: '#f28fb1', secondary: '#7a3d63', accent: '#ffe066', glow: '#ffc2d9' },
    { speed: 62, attacks: [shot('leaf', 100, { curve: -40, speed: 260 })], drops: [d('mat_soft_feather', 0.25), ...POTS_LOW] }),
  mob('thistle_wolf', 'Thistle Wolf', 13, 'wolf', 'wind', { primary: '#a7a9b8', secondary: '#565a6e', accent: '#c7f0a8', glow: '#e8ffe0' },
    { speed: 82, attacks: [bite('slash', 40, 110), charge('slash', 120, 120)], drops: [d('mat_wolf_pelt', 0.35), ...POTS_LOW] }),
  mob('pollen_bat', 'Pollen Bat', 15, 'bat', 'wind', { primary: '#e6c34a', secondary: '#6b4f1e', accent: '#fff3b0', glow: '#ffe98a' },
    { speed: 70, size: 0.8, attacks: [shot('cloud', 90, { speed: 200, onHit: [st('blind', 2000, 0.25)] })], drops: [d('mat_bat_wing', 0.35), ...POTS_LOW] }),

  // Whisperbark Wood / Mossheart Hollow ---------------------------------------------------
  mob('barkling', 'Barkling', 18, 'golem', 'nature', { primary: '#7a5a3a', secondary: '#3e2c1c', accent: '#8fd16a', glow: '#c6ff9e' },
    { speed: 40, hpMul: 1.3, defMul: 1.3, attacks: [slam('rock', 60, 120, { onHit: [st('stun', 600, 0.2)] })], drops: [d('mat_living_vine', 0.2), d('mat_iron_ore', 0.15), ...POTS_MID] }),
  mob('thornvine_creeper', 'Thornvine Creeper', 22, 'plant', 'nature', { primary: '#3f8f4a', secondary: '#1f4a26', accent: '#e05a7a', glow: '#9cff9c' },
    { speed: 30, attacks: [shot('seed', 85, { count: 3, spreadDeg: 30, speed: 240 }), bite('vine', 60, 100, { onHit: [st('root', 900, 0.3)] })], drops: [d('mat_living_vine', 0.35), ...POTS_MID] }),
  mob('mossback_wolf', 'Mossback Wolf', 26, 'wolf', 'earth', { primary: '#5f7a4a', secondary: '#2f3d26', accent: '#d9c27a', glow: '#b6e07a' },
    { speed: 86, attacks: [bite('slash', 44, 115, { onHit: [st('bleed', 3000, 0.3)] }), charge('slash', 140, 125)], drops: [d('mat_wolf_pelt', 0.4), ...POTS_MID] }),
  mob('hollow_wisp', 'Hollow Wisp', 30, 'spirit', 'dark', { primary: '#5a4a8a', secondary: '#221a3d', accent: '#b9a6ff', glow: '#8e7bff' },
    { speed: 58, attacks: [shot('orb', 100, { homing: 0.5, speed: 190, lifetimeMs: 2600 })], drops: [d('mat_spirit_dust', 0.3), ...POTS_MID] }),
  mob('bramblemaw', 'Bramblemaw', 35, 'plant', 'nature', { primary: '#2f6b33', secondary: '#16341a', accent: '#ff5a6e', glow: '#a8ff6a' },
    { boss: true, speed: 30, size: 2.8, attacks: [
      bite('vine', 120, 120, { width: 70, knockback: 40, onHit: [st('root', 1200, 0.4)] }),
      shot('seed', 80, { count: 7, spreadDeg: 90, speed: 230, gravity: 420, lifetimeMs: 2000 }),
      slam('spike', 160, 140, { placement: 'self', durationMs: 600 }),
      call('plant', 'shooter', 2, 70),
      { type: 'zone', visual: 'vine', radius: 140, durationMs: 4000, tickMs: 500, damagePct: 35, healPct: 0, slowPct: 40, placement: 'target', onHit: [st('poison', 4000, 0.5)] },
    ], drops: [d('mat_living_vine', 1), d('wpn_bow_t3', 0.12), d('wpn_scythe_t3', 0.12), d('arm_armor_t3', 0.15), d('potion_hp_m', 0.8)] }),

  // Glasswind Dunes -----------------------------------------------------------------------
  mob('glassback_slime', 'Glassback Slime', 32, 'slime', 'earth', { primary: '#e8d49a', secondary: '#9e8650', accent: '#9ee8ff', glow: '#fff1c2' },
    { speed: 46, defMul: 1.4, attacks: [bite('shard', 40, 110), shot('shard', 90, { count: 3, spreadDeg: 50, gravity: 600, speed: 260, lifetimeMs: 1200 })], drops: [d('mat_slime_gel', 0.3), d('mat_iron_ore', 0.2), ...POTS_MID] }),
  mob('cinder_djinnling', 'Cinder Djinnling', 36, 'imp', 'fire', { primary: '#ff8a3d', secondary: '#7a2a12', accent: '#ffe08a', glow: '#ffb15a' },
    { speed: 66, attacks: [shot('fireball', 110, { speed: 280, onHit: [st('burn', 3000, 0.35)] })], drops: [d('mat_ember_shard', 0.08), ...POTS_MID] }),
  mob('dune_colossus', 'Dune Colossus', 42, 'golem', 'earth', { primary: '#c49a5a', secondary: '#6b4e26', accent: '#4fd1c5', glow: '#ffe2a8' },
    { speed: 36, size: 1.4, hpMul: 1.6, defMul: 1.5, attacks: [slam('rock', 80, 140, { placement: 'self', onHit: [st('knockup', 500, 0.4)] }), bite('fist', 56, 120, { knockback: 50 })], drops: [d('mat_golem_core', 0.2), ...POTS_MID] }),

  // Frostveil Ridge -------------------------------------------------------------------------
  mob('rimefang', 'Rimefang', 45, 'wolf', 'ice', { primary: '#cfe8f7', secondary: '#5b7f9e', accent: '#7fd3ff', glow: '#e0f6ff' },
    { speed: 90, attacks: [bite('shard', 44, 115, { onHit: [st('chill', 2500, 0.4)] }), charge('shard', 150, 120)], drops: [d('mat_wolf_pelt', 0.3), d('mat_frost_crystal', 0.06), ...POTS_MID] }),
  mob('snowveil_wraith', 'Snowveil Wraith', 50, 'spirit', 'ice', { primary: '#e8f4ff', secondary: '#8aa3c7', accent: '#bfe3ff', glow: '#ffffff' },
    { speed: 54, attacks: [shot('shard', 105, { homing: 0.35, onHit: [st('chill', 2000, 0.5)] }), slam('cloud', 90, 80, { placement: 'target', durationMs: 2500, tickMs: 500, slowPct: 35 })], drops: [d('mat_frost_crystal', 0.12), d('mat_spirit_dust', 0.2), ...POTS_MID] }),
  mob('glacier_sentinel', 'Glacier Sentinel', 54, 'knight', 'ice', { primary: '#9fc4e0', secondary: '#3d5a75', accent: '#e8f8ff', glow: '#bfe8ff' },
    { speed: 44, hpMul: 1.4, defMul: 1.4, attacks: [bite('blade', 56, 125, { hits: 2 }), charge('shard', 110, 120, [st('freeze', 1000, 0.25)])], drops: [d('mat_frost_crystal', 0.15), d('arm_helmet_t3', 0.02), ...POTS_MID] }),

  // Cinderforge Caldera ---------------------------------------------------------------------
  mob('magma_slime', 'Magma Slime', 56, 'slime', 'fire', { primary: '#ff5a2a', secondary: '#5a1a0a', accent: '#ffd23f', glow: '#ff9a3d' },
    { speed: 44, attacks: [bite('flame', 38, 115, { onHit: [st('burn', 3000, 0.4)] }), slam('flame', 60, 100, { placement: 'self', durationMs: 2000, tickMs: 500 })], drops: [d('mat_ember_shard', 0.15), ...POTS_HIGH] }),
  mob('ember_imp', 'Ember Imp', 60, 'imp', 'fire', { primary: '#e0452a', secondary: '#3d0f0a', accent: '#ffb000', glow: '#ff7a1a' },
    { speed: 72, attacks: [shot('fireball', 105, { count: 2, spreadDeg: 16, speed: 300, onHit: [st('burn', 3000, 0.3)] }), charge('flame', 120, 110)], drops: [d('mat_ember_shard', 0.18), ...POTS_HIGH] }),
  mob('obsidian_golem', 'Obsidian Golem', 66, 'golem', 'fire', { primary: '#2a2230', secondary: '#120d16', accent: '#ff5a1a', glow: '#ff8a3d' },
    { speed: 34, size: 1.5, hpMul: 1.8, defMul: 1.7, attacks: [slam('rock', 90, 150, { placement: 'self', onHit: [st('stun', 800, 0.3)] }), shot('rock', 120, { gravity: 700, speed: 340, lifetimeMs: 1400, size: 1.6 })], drops: [d('mat_golem_core', 0.25), d('mat_ember_shard', 0.1), ...POTS_HIGH] }),
  mob('emberwyrm_kaal', 'Emberwyrm Kaal', 72, 'dragon', 'fire', { primary: '#b8261a', secondary: '#3d0a06', accent: '#ffd23f', glow: '#ff6a1a' },
    { boss: true, speed: 50, size: 3, attacks: [
      shot('fireball', 90, { count: 5, spreadDeg: 50, speed: 300, onHit: [st('burn', 4000, 0.5)] }),
      bite('flame', 130, 140, { width: 80, knockback: 60 }),
      charge('flame', 260, 150, [st('burn', 3000, 0.6)]),
      { type: 'zone', visual: 'flame', radius: 120, durationMs: 3000, tickMs: 400, damagePct: 45, healPct: 0, slowPct: 0, placement: 'target', onHit: [st('burn', 3000, 0.4)] },
      shot('fireball', 140, { count: 1, size: 2.6, speed: 160, homing: 0.4, splitOnHit: 6, lifetimeMs: 3000 }),
      call('flame', 'bomber', 3, 120),
    ], drops: [d('mat_dragon_scale', 0.6), d('mat_ember_shard', 1), d('wpn_hammer_t4', 0.1), d('wpn_claws_t4', 0.1), d('arm_gloves_t4', 0.12), d('elixir', 0.5)] }),

  // Hollow Crown Ruins ------------------------------------------------------------------------
  mob('hollow_crown_knight', 'Hollow Crown Knight', 70, 'knight', 'metal', { primary: '#8a8f98', secondary: '#3a3d44', accent: '#d4a84a', glow: '#ffe08a' },
    { speed: 52, hpMul: 1.3, attacks: [bite('blade', 58, 125, { hits: 2, onHit: [st('bleed', 3000, 0.3)] }), charge('blade', 130, 120)], drops: [d('mat_iron_ore', 0.3), d('mat_ancient_rune', 0.06), ...POTS_HIGH] }),
  mob('relic_bat', 'Relic Bat', 74, 'bat', 'dark', { primary: '#4a3d5a', secondary: '#1a1422', accent: '#d4a84a', glow: '#a88aff' },
    { speed: 76, size: 0.9, attacks: [shot('skull', 100, { homing: 0.3, speed: 230, onHit: [st('weaken', 3000, 0.3)] })], drops: [d('mat_bat_wing', 0.3), d('mat_ancient_rune', 0.05), ...POTS_HIGH] }),
  mob('runebound_golem', 'Runebound Golem', 80, 'golem', 'metal', { primary: '#6a7380', secondary: '#2a2e36', accent: '#5ad1ff', glow: '#7fe0ff' },
    { speed: 36, size: 1.5, hpMul: 1.8, defMul: 1.8, attacks: [slam('ring', 100, 140, { placement: 'self', onHit: [st('silence', 1500, 0.3)] }), shot('bolt', 110, { speed: 420, pierce: 2 })], drops: [d('mat_ancient_rune', 0.15), d('mat_golem_core', 0.2), ...POTS_HIGH] }),

  // The Underdeep -------------------------------------------------------------------------------
  mob('voidling', 'Voidling', 88, 'spirit', 'void', { primary: '#2a1a3d', secondary: '#0a0512', accent: '#ff4af0', glow: '#c04aff' },
    { speed: 60, attacks: [shot('orb', 110, { homing: 0.45, speed: 220, onHit: [st('silence', 1200, 0.25)] }), charge('cloud', 120, 110)], drops: [d('mat_spirit_dust', 0.35), d('mat_fate_thread', 0.01), ...POTS_HIGH] }),
  mob('drowned_knight', 'Drowned Knight', 96, 'knight', 'water', { primary: '#3d6b7a', secondary: '#13262d', accent: '#9ef0e0', glow: '#5ae0d1' },
    { speed: 48, hpMul: 1.5, defMul: 1.4, attacks: [bite('anchor', 66, 135, { knockback: 60 }), slam('wave', 100, 110, { onHit: [st('slow', 2000, 0.5)] })], drops: [d('mat_ancient_rune', 0.1), ...POTS_HIGH] }),
  mob('drowned_choir', 'The Drowned Choir', 110, 'spirit', 'void', { primary: '#1a2a3d', secondary: '#05080d', accent: '#7affea', glow: '#4affd4' },
    { boss: true, speed: 46, size: 3, attacks: [
      shot('note', 90, { count: 8, spreadDeg: 140, speed: 200, curve: 25, lifetimeMs: 2600 }),
      { type: 'zone', visual: 'wave', radius: 180, durationMs: 2500, tickMs: 500, damagePct: 50, healPct: 0, slowPct: 30, placement: 'self', onHit: [st('confuse', 1500, 0.35)] },
      shot('skull', 120, { homing: 0.6, speed: 180, count: 3, spreadDeg: 40, lifetimeMs: 3200, onHit: [st('silence', 1500, 0.4)] }),
      call('orb', 'orbit', 4, 80),
      charge('wave', 300, 140),
    ], drops: [d('mat_fate_thread', 0.4), d('mat_spirit_dust', 1), d('wpn_book_t4', 0.12), d('arm_accessory_t4', 0.12), d('elixir', 0.7)] }),

  // Upper Spire (A+) ----------------------------------------------------------------------------
  mob('gilded_imp', 'Gilded Imp', 105, 'imp', 'light', { primary: '#ffd84a', secondary: '#8a6a12', accent: '#ffffff', glow: '#fff0a0' },
    { speed: 78, attacks: [shot('star', 110, { count: 3, spreadDeg: 24, speed: 340, onHit: [st('blind', 2000, 0.25)] }), charge('star', 140, 120)], drops: [d('mat_fate_thread', 0.03), ...POTS_HIGH] }),
  mob('skyscale_drake', 'Skyscale Drake', 115, 'dragon', 'wind', { primary: '#7ac7e8', secondary: '#2a5a7a', accent: '#ffffff', glow: '#bff0ff' },
    { speed: 70, size: 1.4, hpMul: 1.5, attacks: [shot('wave', 115, { speed: 380, pierce: 3, size: 1.4 }), bite('wing', 70, 130, { knockback: 70 })], drops: [d('mat_dragon_scale', 0.08), ...POTS_HIGH] }),
  mob('warden_aurelion', 'Warden Aurelion', 130, 'knight', 'light', { primary: '#f5f0e0', secondary: '#b8962e', accent: '#ffd84a', glow: '#fff6c2' },
    { boss: true, speed: 56, size: 2.4, attacks: [
      bite('blade', 110, 140, { hits: 3, width: 70, knockback: 40 }),
      charge('beam', 320, 150, [st('stun', 800, 0.4)]),
      shot('beam', 130, { speed: 520, pierce: 5, count: 3, spreadDeg: 20, size: 1.6 }),
      { type: 'zone', visual: 'crown', radius: 200, durationMs: 1200, tickMs: 400, damagePct: 70, healPct: 0, slowPct: 0, placement: 'self', onHit: [st('knockup', 500, 0.5)] },
      call('wall', 'taunt', 2, 0),
    ], drops: [d('mat_fate_thread', 0.6), d('wpn_sword_t5', 0.06), d('arm_armor_t5', 0.06), d('elixir', 1)] }),

  // Sovereign Court (S) --------------------------------------------------------------------------
  mob('throne_guard', 'Throne Guard', 140, 'knight', 'light', { primary: '#e8e0c8', secondary: '#5a4a2a', accent: '#ffd84a', glow: '#fff2b0' },
    { speed: 54, hpMul: 1.6, defMul: 1.5, attacks: [bite('blade', 64, 135, { hits: 2 }), shot('beam', 120, { speed: 480, pierce: 2 })], drops: [d('mat_court_silk', 0.04), ...POTS_HIGH] }),
  mob('crowned_specter', 'Crowned Specter', 155, 'spirit', 'spirit', { primary: '#c8b8ff', secondary: '#3d2a6b', accent: '#ffd84a', glow: '#e8dcff' },
    { speed: 62, attacks: [shot('crown', 120, { homing: 0.5, count: 2, spreadDeg: 30, onHit: [st('weaken', 3000, 0.4)] }), slam('ring', 110, 120, { placement: 'target', durationMs: 2000, tickMs: 500 })], drops: [d('mat_court_silk', 0.06), d('mat_fate_thread', 0.05), ...POTS_HIGH] }),
  mob('last_regent', 'The Last Regent', 180, 'knight', 'void', { primary: '#1a1422', secondary: '#ffd84a', accent: '#c04aff', glow: '#ffe680' },
    { boss: true, speed: 60, size: 2.6, attacks: [
      bite('slash', 130, 150, { hits: 4, width: 80 }),
      shot('crown', 120, { count: 6, spreadDeg: 360, speed: 260, homing: 0.25, lifetimeMs: 2600 }),
      { type: 'zone', visual: 'skull', radius: 220, durationMs: 3000, tickMs: 500, damagePct: 60, healPct: 0, slowPct: 40, placement: 'self', onHit: [st('silence', 2000, 0.4)] },
      charge('slash', 360, 160, [st('bleed', 4000, 0.6)]),
      call('clone', 'melee', 3, 110),
    ], drops: [d('mat_throne_gold', 0.3), d('mat_court_silk', 1), d('wpn_scythe_t5', 0.08), d('arm_helmet_t5', 0.08), d('elixir', 1)] }),
];

/** Boss scripting beyond MobDef: phase adds and enrage. */
export interface BossScript { addMobId?: string; addCount: number; enrageAfterMs: number; phaseLines: string[] }
export const BOSS_SCRIPTS: Record<string, BossScript> = {
  mire_monarch: { addMobId: 'puddle_slime', addCount: 3, enrageAfterMs: 10 * 60_000, phaseLines: ['The Mire Monarch swells with stagnant water!', 'The Monarch calls its court of slime!', 'The Monarch boils over!'] },
  bramblemaw: { addMobId: 'thornvine_creeper', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['Bramblemaw\'s roots tear through the soil!', 'Thorns bloom across the Hollow!', 'Bramblemaw devours the light!'] },
  emberwyrm_kaal: { addMobId: 'ember_imp', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['Kaal spreads its burning wings!', 'The caldera answers its master!', 'Kaal\'s heart becomes a sun!'] },
  drowned_choir: { addMobId: 'voidling', addCount: 3, enrageAfterMs: 10 * 60_000, phaseLines: ['The Choir finds a second voice.', 'The Choir sings of names long drowned.', 'Silence. Then the final verse.'] },
  warden_aurelion: { addMobId: 'gilded_imp', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['Aurelion raises the Spire\'s banner!', '"Only nobility may pass."', 'Aurelion burns like a falling star!'] },
  last_regent: { addMobId: 'throne_guard', addCount: 2, enrageAfterMs: 10 * 60_000, phaseLines: ['The Regent rises from the throne.', '"Kneel."', 'The crown cracks. Something older looks out.'] },
};

export const MOB_MAP: ReadonlyMap<string, MobDef> = new Map(MOBS.map((m) => [m.id, m]));
