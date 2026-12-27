// ============================================================================
// Fate — item catalogue (T4: social & economy).
//
// Id conventions (ARCHITECTURE.md, cross-team):
//   potions   potion_hp_s|m|l, potion_mp_s|m|l, elixir, scroll_return, scroll_<buff>
//   weapons   wpn_<Appearance.weapon>_t1..t5   (every weapon except 'none')
//   armor     arm_<slot>_t1..t5                (helmet, armor, gloves, boots, accessory)
//   regalia   arm_<slot>_<title>               (rank-gated crown jewels)
//   themed    arm_<slot>_<name>, wpn_<weapon>_<name>   (side-grades, see wearables.ts + budget.ts)
//   found     wpn_<weapon>_<element>N, arm_<slot>_<archetype>N, arm_accessory_<element>N|<family>_N   (dropped by monsters, see found-gear.ts)
//   food      food_*, tonics tonic_*
//   materials mat_*      cosmetics cos_* (worn in the wardrobe, see ItemDef.look)
//
// Icon keys are `<family>:<base>:<variant>` so the procedural icon painter (T7)
// can parse them: 'weapon:sword:3', 'armor:helmet:5', 'potion:hp:m',
// 'scroll:might', 'material:ore', 'cosmetic:crown'.
//
// Strict class hierarchy: tier 4 gear needs Guildfolk (C+), tier 5 needs Knight
// (B+), regalia is Noble / Sovereign only. Rank never changes how an item
// works — only who may wield it.
// ============================================================================
import type { Appearance, BuffComp, CosmeticLook, ItemDef, ItemRarity, ItemSlot, Rank } from '@fate/shared';
import { spread, statBudget } from './budget';
import { buildFoundGear } from './found-gear';
import { ACCESSORY_SPECS, REGALIA_ACCESSORIES, THEMED_ARMOR, THEMED_WEAPONS } from './wearables';

export type WeaponKind = Exclude<Appearance['weapon'], 'none'>;
export type ArmorSlot = Exclude<ItemSlot, 'weapon'>;
export type Tier = 1 | 2 | 3 | 4 | 5;

export const WEAPON_KINDS: WeaponKind[] = [
  'staff', 'sword', 'fists', 'shuriken', 'bow', 'scythe', 'ball', 'pan', 'claws', 'book', 'hammer',
];
export const ARMOR_SLOTS: ArmorSlot[] = ['helmet', 'armor', 'gloves', 'boots', 'accessory'];
export const TIERS: Tier[] = [1, 2, 3, 4, 5];

/** Per-tier economy curve. Prices grow ~5x per tier, levels follow job advancements. */
const TIER_TABLE: Record<Tier, { level: number; price: number; rarity: ItemRarity; rankReq?: Rank }> = {
  1: { level: 1, price: 250, rarity: 'common' },
  2: { level: 10, price: 2_400, rarity: 'uncommon' },
  3: { level: 30, price: 14_000, rarity: 'rare' },
  4: { level: 60, price: 62_000, rarity: 'epic', rankReq: 'C' },
  5: { level: 100, price: 260_000, rarity: 'legendary', rankReq: 'B' },
};

/** Weapon attack per tier before the per-weapon modifier. */
const WEAPON_POWER: Record<Tier, number> = { 1: 12, 2: 30, 3: 62, 4: 115, 5: 200 };
/** Base defense per tier for body armor; other slots take a fraction. */
const ARMOR_POWER: Record<Tier, number> = { 1: 6, 2: 15, 3: 32, 4: 60, 5: 104 };

interface WeaponProfile {
  magic: boolean;               // scales MATK instead of ATK
  mult: number;                 // power multiplier vs the tier curve
  bonus: 'pow' | 'agi' | 'mnd' | 'vit' | 'fte';
  priceMult: number;
  names: [string, string, string, string, string];
  lines: [string, string, string, string, string];
}

const WEAPONS: Record<WeaponKind, WeaponProfile> = {
  staff: {
    magic: true, mult: 1.0, bonus: 'mnd', priceMult: 1.0,
    names: ['Willow Staff', 'Oakheart Staff', 'Runebound Staff', 'Starwoven Staff', 'Sceptre of First Light'],
    lines: [
      'A green branch that still remembers rain.',
      'Heartwood that hums when spells are spoken near it.',
      'Carved runes drink mana and give back fire.',
      'Threads of starlight are spun around its crown.',
      'It was lit before the sun, and it has not gone out.',
    ],
  },
  sword: {
    magic: false, mult: 1.0, bonus: 'pow', priceMult: 1.0,
    names: ['Rusted Shortsword', 'Iron Longsword', "Knight's Oath", 'Dawnsteel Saber', 'Kingsbane'],
    lines: [
      'Rust on the blade, but the edge still bites.',
      'Honest iron, balanced for honest work.',
      'Every notch on the guard is a promise kept.',
      'Forged at sunrise, it gleams even in caves.',
      'Whispered about in throne rooms. Rarely drawn twice.',
    ],
  },
  fists: {
    magic: false, mult: 0.92, bonus: 'agi', priceMult: 0.9,
    names: ['Wrapped Knuckles', 'Brass Knuckles', 'Iron Cestus', 'Thunderfist Cestus', 'Fists of the Meteor'],
    lines: [
      'Linen wraps and a stubborn attitude.',
      'Brass makes every argument shorter.',
      'Studded iron straps for a heavier conversation.',
      'Each punch arrives a heartbeat before its thunder.',
      'Strike the ground and the sky remembers falling.',
    ],
  },
  shuriken: {
    magic: false, mult: 0.88, bonus: 'agi', priceMult: 0.95,
    names: ['Tin Stars', 'Steel Shuriken', 'Crescent Shuriken', 'Shadowmoon Stars', 'Eclipse Pinwheel'],
    lines: [
      'Cheap, light, and surprisingly sharp.',
      'Four points of tempered steel. Return not guaranteed.',
      'Curved blades that sing on the way out and back.',
      'Thrown at dusk, they land at midnight.',
      'It hides the sun for the length of one throw.',
    ],
  },
  bow: {
    magic: false, mult: 0.95, bonus: 'agi', priceMult: 1.0,
    names: ['Ashwood Shortbow', "Hunter's Recurve", 'Galewind Longbow', 'Skypiercer', 'Bow of the Last Dawn'],
    lines: [
      'A first bow for a patient hunter.',
      'The curve of a bow that has fed a village.',
      'The wind itself leans in to carry its arrows.',
      'Its arrows leave holes in the clouds.',
      'Drawn once at the end of the world, to start the next one.',
    ],
  },
  scythe: {
    magic: false, mult: 1.1, bonus: 'pow', priceMult: 1.1,
    names: ["Farmer's Scythe", 'Grim Sickle', 'Harvest Moon', 'Soulreaper', 'Edge of the End'],
    lines: [
      'Made for wheat. Works on slimes.',
      'A thin moon of iron and bad intentions.',
      'Its arc glows pale whenever the moon is full.',
      'It reaps more than it cuts.',
      'Every story ends. This is the blade that writes it.',
    ],
  },
  ball: {
    magic: false, mult: 0.95, bonus: 'agi', priceMult: 0.95,
    names: ['Scuffed Ball', 'Leather Match Ball', 'Comet Ball', "Champion's Orb", 'Ball of a Thousand Goals'],
    lines: [
      'Kicked against every wall in town.',
      'Stitched leather that knows where the goal is.',
      'Leaves a tail of sparks on every free kick.',
      'Crowds roar when it merely rolls.',
      'It has never once missed the net.',
    ],
  },
  pan: {
    magic: false, mult: 0.9, bonus: 'vit', priceMult: 0.9,
    names: ['Dented Pan', 'Cast Iron Skillet', "Chef's Wok", 'Dragonfire Wok', 'Pan of the Feast Eternal'],
    lines: [
      'Dented from breakfast and from bandits.',
      'Heavy enough to cook and to argue.',
      'Seasoned by a hundred stir-fries and two duels.',
      'Its flame was borrowed from a sleeping dragon.',
      'No one has ever left its table hungry — or standing.',
    ],
  },
  claws: {
    magic: false, mult: 0.93, bonus: 'agi', priceMult: 0.95,
    names: ['Bone Claws', 'Iron Talons', 'Wolfsbane Claws', 'Nightstalker Talons', 'Claws of the Wild King'],
    lines: [
      'Carved from something that lost a fight.',
      'Three iron hooks and a hungry grip.',
      'Steeped in wolfsbane; beasts flinch at the scent.',
      'They shine only when nothing else does.',
      'The forest bows when these are bared.',
    ],
  },
  book: {
    magic: true, mult: 0.92, bonus: 'mnd', priceMult: 1.0,
    names: ['Torn Primer', "Scholar's Tome", 'Grimoire of Ash', 'Starlit Codex', 'The Unwritten Chapter'],
    lines: [
      'Half the pages are missing. The spells still work.',
      'Margins full of notes from wiser hands.',
      'Its pages are warm, and some are scorched.',
      'Constellations rearrange themselves on every page.',
      'Blank, until its reader decides what happens next.',
    ],
  },
  hammer: {
    magic: false, mult: 1.15, bonus: 'pow', priceMult: 1.1,
    names: ['Wooden Mallet', 'Iron Warhammer', 'Forgebreaker', "Titan's Maul", 'Hammer of Mountains'],
    lines: [
      'For tent pegs and stubborn goblins.',
      'A square head of iron on an honest handle.',
      'It shattered the anvil it was made on.',
      'Only giants were meant to lift it.',
      'The ranges of the north were struck from one swing.',
    ],
  },
};

interface ArmorProfile {
  defMult: number;
  names: [string, string, string, string, string];
  lines: [string, string, string, string, string];
}

const ARMORS: Record<ArmorSlot, ArmorProfile> = {
  helmet: {
    defMult: 0.55,
    names: ['Leather Cap', 'Iron Helm', 'Guardian Helm', 'Dragonbone Helm', 'Helm of the Vigil'],
    lines: [
      'Keeps the rain out, mostly.',
      'A dome of iron and a slit to see through.',
      'Worn by town guards who never sleep.',
      'Cut from the skull of a wyrm that lost.',
      'Its wearer never sleeps, and never needs to.',
    ],
  },
  armor: {
    defMult: 1.0,
    names: ['Padded Tunic', 'Chainmail Vest', "Knight's Plate", 'Dragonscale Cuirass', 'Raiment of Ages'],
    lines: [
      'Quilted cloth that turns a scratch into a story.',
      'Ten thousand rings, all holding hands.',
      'Polished plate that rings like a bell when struck.',
      'Every scale once deflected a blade meant for a dragon.',
      'Woven across centuries by people who never met.',
    ],
  },
  gloves: {
    defMult: 0.4,
    names: ['Cloth Wraps', 'Leather Gloves', 'Steel Gauntlets', 'Emberforged Gauntlets', 'Grasp of Titans'],
    lines: [
      'Better grip, fewer blisters.',
      'Supple leather, stitched for a firm hold.',
      'Plated fingers for hands that never let go.',
      'Still warm from the forge after a hundred years.',
      'Whatever these hands hold, they keep.',
    ],
  },
  boots: {
    defMult: 0.4,
    names: ['Worn Sandals', "Traveler's Boots", 'Swiftstride Greaves', 'Windwalker Boots', 'Steps of the Horizon'],
    lines: [
      'They have walked further than you have.',
      'Sturdy soles for long roads.',
      'Light greaves that make every jump a little higher.',
      'The wind walks beside you, then behind you.',
      'Wherever the horizon is, these have been.',
    ],
  },
  accessory: {
    defMult: 0.25,
    names: ['Copper Ring', 'Silver Pendant', 'Sapphire Amulet', 'Phoenix Feather Charm', 'Heart of Fate'],
    lines: [
      'Green on the finger, lucky on the heart.',
      'A silver drop that catches moonlight.',
      'A deep blue stone that hums with quiet mana.',
      'Warm to the touch. It refuses to stay broken.',
      'It beats in time with the name that wears it.',
    ],
  },
};

const round = (n: number) => Math.max(1, Math.round(n));

function weaponItems(): ItemDef[] {
  const out: ItemDef[] = [];
  for (const kind of WEAPON_KINDS) {
    const w = WEAPONS[kind];
    for (const tier of TIERS) {
      const t = TIER_TABLE[tier];
      const power = round(WEAPON_POWER[tier] * w.mult);
      const bonus = round(tier * tier * 1.5);
      out.push({
        id: `wpn_${kind}_t${tier}`,
        name: w.names[tier - 1],
        kind: 'equip',
        slot: 'weapon',
        rarity: t.rarity,
        levelReq: t.level,
        ...(t.rankReq ? { rankReq: t.rankReq } : {}),
        price: round(t.price * w.priceMult),
        stats: w.magic
          ? { matk: power, atk: round(power * 0.15), [w.bonus]: bonus, ...(kind === 'book' ? { mp: tier * 40 } : {}) }
          : { atk: power, [w.bonus]: bonus, ...(kind === 'pan' ? { hp: tier * 45 } : {}) },
        icon: `weapon:${kind}:${tier}`,
        description: w.lines[tier - 1],
      });
    }
  }
  return out;
}

function armorItems(): ItemDef[] {
  const out: ItemDef[] = [];
  for (const slot of ARMOR_SLOTS) {
    const a = ARMORS[slot];
    for (const tier of TIERS) {
      const t = TIER_TABLE[tier];
      const def = round(ARMOR_POWER[tier] * a.defMult);
      const minor = round(tier * tier * 1.2);
      const stats: ItemDef['stats'] =
        slot === 'helmet' ? { def, mnd: minor, hp: tier * 30 }
        : slot === 'armor' ? { def, vit: minor, hp: tier * 80 }
        : slot === 'gloves' ? { def, pow: minor, atk: round(tier * tier * 1.6) }
        : slot === 'boots' ? { def, agi: minor }
        : { def, fte: minor + tier, hp: tier * 25, mp: tier * 25 };
      out.push({
        id: `arm_${slot}_t${tier}`,
        name: a.names[tier - 1],
        kind: 'equip',
        slot,
        rarity: t.rarity,
        levelReq: t.level,
        ...(t.rankReq ? { rankReq: t.rankReq } : {}),
        price: round(t.price * (slot === 'armor' ? 1.1 : slot === 'accessory' ? 1.2 : 0.75)),
        stats,
        icon: `armor:${slot}:${tier}`,
        description: a.lines[tier - 1],
      });
    }
  }
  return out;
}

/** Crown jewels of the class hierarchy. Bound to their owner, never traded. */
const REGALIA: ItemDef[] = [
  {
    id: 'arm_helmet_sovereign', name: 'Sovereign Crown', kind: 'equip', slot: 'helmet', rarity: 'legendary',
    levelReq: 60, rankReq: 'S', price: 2_500_000, bound: true, icon: 'armor:helmet:crown',
    stats: { def: 70, pow: 30, agi: 30, mnd: 30, vit: 30, fte: 30, hp: 600 },
    description: 'Only a Sovereign may wear it. Everyone else may only kneel.',
  },
  {
    id: 'arm_accessory_signet', name: 'Noble Signet', kind: 'equip', slot: 'accessory', rarity: 'epic',
    levelReq: 30, rankReq: 'A', price: 480_000, bound: true, icon: 'armor:accessory:signet',
    stats: { def: 22, fte: 24, mnd: 12, hp: 220, mp: 220 },
    description: 'Pressed into wax, it opens doors that do not have handles.',
  },
  {
    id: 'arm_armor_knight_tabard', name: "Knight's Tabard", kind: 'equip', slot: 'armor', rarity: 'rare',
    levelReq: 20, rankReq: 'B', price: 60_000, bound: true, icon: 'armor:armor:tabard',
    stats: { def: 30, vit: 14, pow: 6, hp: 260 },
    description: 'Embroidered with the crest of the Knight class. Earned, never bought by the low.',
  },
  {
    id: 'wpn_sword_regalia', name: 'Throneblade', kind: 'equip', slot: 'weapon', rarity: 'legendary',
    levelReq: 100, rankReq: 'S', price: 3_200_000, bound: true, icon: 'weapon:sword:throne',
    stats: { atk: 245, pow: 45, fte: 20 },
    description: 'Drawn only by the one who sits the Throne. It hums when a challenger approaches.',
  },
];

const STANDARD: ItemDef[] = [...weaponItems(), ...armorItems()];
/** Stat budget of a tier's standard piece: what every alternative in that tier gets to spend. */
const tierBudget = (id: string): number => statBudget(STANDARD.find((i) => i.id === id)?.stats);

/** The parts every tiered item shares. */
const tiered = (tier: Tier, priceMult: number) => {
  const t = TIER_TABLE[tier];
  return { rarity: t.rarity, levelReq: t.level, ...(t.rankReq ? { rankReq: t.rankReq } : {}), price: round(t.price * priceMult) };
};

const ACCESSORIES: ItemDef[] = [
  ...ACCESSORY_SPECS.map((a): ItemDef => ({
    id: `arm_accessory_${a.id}`, name: a.name, kind: 'equip', slot: 'accessory', ...tiered(a.tier, 1.2),
    stats: spread(tierBudget(`arm_accessory_t${a.tier}`), a.shares), icon: `armor:accessory:${a.id}`, description: a.description,
  })),
  ...REGALIA_ACCESSORIES.map((a): ItemDef => ({
    id: `arm_accessory_${a.id}`, name: a.name, kind: 'equip', slot: 'accessory', rarity: a.rarity, levelReq: a.level, rankReq: a.rankReq, price: a.price,
    bound: true, stats: spread(a.budget, a.shares), icon: `armor:accessory:${a.id}`, description: a.description,
  })),
];

const THEMED_GEAR: ItemDef[] = [
  ...THEMED_ARMOR.map((a): ItemDef => ({
    id: a.id, name: a.name, kind: 'equip', slot: a.slot, ...tiered(a.tier, a.slot === 'armor' ? 1.1 : 0.75),
    stats: spread(tierBudget(`arm_${a.slot}_t${a.tier}`), a.shares), icon: `armor:${a.slot}:${a.id.replace(`arm_${a.slot}_`, '')}`, description: a.description, fit: a.fit,
  })),
  ...THEMED_WEAPONS.map((w): ItemDef => {
    const std = STANDARD.find((i) => i.id === weaponId(w.kind, w.tier))!.stats!;
    const attack = Object.fromEntries((['matk', 'atk'] as const).flatMap((k) => (std[k] ? [[k, Math.floor(std[k]! * w.edge)]] : [])));
    return {
      id: w.id, name: w.name, kind: 'equip', slot: 'weapon', ...tiered(w.tier, WEAPONS[w.kind].priceMult),
      stats: { ...attack, ...spread(statBudget(std) - statBudget(attack), w.shares) },
      icon: `weapon:${w.kind}:${w.id.replace(`wpn_${w.kind}_`, '')}`, description: w.description,
    };
  }),
];

export const FOUND_GEAR: ItemDef[] = buildFoundGear({
  crafted: [...STANDARD, ...ACCESSORIES, ...THEMED_GEAR], weaponPower: WEAPON_POWER, kinds: WEAPON_KINDS,
  gates: (tier) => { const t = TIER_TABLE[tier]; return { rarity: t.rarity, levelReq: t.level, ...(t.rankReq ? { rankReq: t.rankReq } : {}) }; },
});

const buff = (stat: BuffComp['stat'], pct: number, minutes: number): BuffComp =>
  ({ type: 'buff', target: 'self', stat, pct, durationMs: minutes * 60_000 });

const CONSUMABLES: ItemDef[] = [
  { id: 'potion_hp_s', name: 'Red Draught', kind: 'consumable', rarity: 'common', levelReq: 1, price: 25, stack: 100,
    effect: { hp: 60 }, icon: 'potion:hp:s', description: 'Restores 60 HP. Tastes like cherries and iron.' },
  { id: 'potion_hp_m', name: 'Crimson Tonic', kind: 'consumable', rarity: 'common', levelReq: 15, price: 120, stack: 100,
    effect: { hp: 250 }, icon: 'potion:hp:m', description: 'Restores 250 HP. A healer’s favourite.' },
  { id: 'potion_hp_l', name: 'Heartblood Flask', kind: 'consumable', rarity: 'uncommon', levelReq: 45, price: 520, stack: 100,
    effect: { hp: 1000 }, icon: 'potion:hp:l', description: 'Restores 1000 HP. You can hear it beating.' },
  { id: 'potion_mp_s', name: 'Blue Draught', kind: 'consumable', rarity: 'common', levelReq: 1, price: 30, stack: 100,
    effect: { mp: 40 }, icon: 'potion:mp:s', description: 'Restores 40 MP. Cool, like a river at dawn.' },
  { id: 'potion_mp_m', name: 'Azure Tonic', kind: 'consumable', rarity: 'common', levelReq: 15, price: 150, stack: 100,
    effect: { mp: 170 }, icon: 'potion:mp:m', description: 'Restores 170 MP. Sparkles faintly when shaken.' },
  { id: 'potion_mp_l', name: 'Starwell Flask', kind: 'consumable', rarity: 'uncommon', levelReq: 45, price: 600, stack: 100,
    effect: { mp: 650 }, icon: 'potion:mp:l', description: 'Restores 650 MP. Drawn from a well that reflects stars at noon.' },
  { id: 'elixir', name: 'Elixir of Fate', kind: 'consumable', rarity: 'rare', levelReq: 30, price: 3_200, stack: 50,
    effect: { hp: 999_999, mp: 999_999 }, icon: 'potion:elixir:gold', description: 'Fully restores HP and MP. Fate takes a breath with you.' },
  { id: 'scroll_return', name: 'Scroll of Return', kind: 'consumable', rarity: 'common', levelReq: 1, price: 300, stack: 50,
    icon: 'scroll:return', description: 'Read aloud to return to the nearest town.' },
  { id: 'scroll_might', name: 'Scroll of Might', kind: 'consumable', rarity: 'uncommon', levelReq: 10, price: 900, stack: 50,
    effect: { buff: buff('atk', 10, 5) }, icon: 'scroll:might', description: '+10% attack for 5 minutes.' },
  { id: 'scroll_guard', name: 'Scroll of Guarding', kind: 'consumable', rarity: 'uncommon', levelReq: 10, price: 900, stack: 50,
    effect: { buff: buff('def', 12, 5) }, icon: 'scroll:guard', description: '+12% defense for 5 minutes.' },
  { id: 'scroll_haste', name: 'Scroll of Haste', kind: 'consumable', rarity: 'uncommon', levelReq: 10, price: 800, stack: 50,
    effect: { buff: buff('speed', 15, 5) }, icon: 'scroll:haste', description: '+15% movement speed for 5 minutes.' },
  { id: 'scroll_focus', name: 'Scroll of Focus', kind: 'consumable', rarity: 'rare', levelReq: 30, price: 2_400, stack: 50,
    effect: { buff: buff('crit', 8, 5) }, icon: 'scroll:focus', description: '+8% critical chance for 5 minutes.' },
  { id: 'scroll_vigor', name: 'Scroll of Vigor', kind: 'consumable', rarity: 'uncommon', levelReq: 20, price: 1_200, stack: 50,
    effect: { buff: buff('regen', 20, 10) }, icon: 'scroll:vigor', description: '+20% HP regeneration for 10 minutes.' },
  { id: 'scroll_leap', name: 'Scroll of the Leaping Hare', kind: 'consumable', rarity: 'common', levelReq: 5, price: 400, stack: 50,
    effect: { buff: buff('jump', 15, 5) }, icon: 'scroll:leap', description: '+15% jump power for 5 minutes.' },
  { id: 'scroll_clarity', name: 'Scroll of Clarity', kind: 'consumable', rarity: 'uncommon', levelReq: 20, price: 1_100, stack: 50,
    effect: { buff: buff('mpregen', 25, 10) }, icon: 'scroll:clarity', description: '+25% MP regeneration for 10 minutes.' },
  { id: 'food_bread', name: 'Fresh Bread', kind: 'consumable', rarity: 'common', levelReq: 1, price: 12, stack: 100,
    effect: { hp: 30 }, icon: 'food:bread', description: 'Restores 30 HP. Still warm from the oven.' },
  { id: 'food_rice_ball', name: 'Rice Ball', kind: 'consumable', rarity: 'common', levelReq: 1, price: 40, stack: 100,
    effect: { hp: 45, mp: 25 }, icon: 'food:riceball', description: 'Restores 45 HP and 25 MP. Wrapped in seaweed and hope.' },
  { id: 'food_feast', name: 'Hero’s Feast', kind: 'consumable', rarity: 'rare', levelReq: 40, price: 4_000, stack: 20,
    effect: { hp: 1500, mp: 500, buff: buff('regen', 30, 15) }, icon: 'food:feast',
    description: 'Restores 1500 HP, 500 MP and boosts regeneration for 15 minutes.' },
  // Content v5 — flasks for the high roads, and what each region cooks. Buffs never exceed the scrolls and never stack with them.
  { id: 'potion_hp_xl', name: 'Leviathan Draught', kind: 'consumable', rarity: 'rare', levelReq: 80, price: 1_500, stack: 100,
    effect: { hp: 2500 }, icon: 'potion:hp:xl', description: 'Restores 2500 HP. It has a tide of its own.' },
  { id: 'potion_mp_xl', name: 'Bottled Midnight', kind: 'consumable', rarity: 'rare', levelReq: 80, price: 1_700, stack: 100,
    effect: { mp: 1600 }, icon: 'potion:mp:xl', description: 'Restores 1600 MP. Best kept away from mornings.' },
  { id: 'tonic_updraft', name: 'Updraft Tonic', kind: 'consumable', rarity: 'uncommon', levelReq: 30, price: 900, stack: 50,
    effect: { buff: buff('jump', 15, 10) }, icon: 'potion:tonic:updraft', description: '+15% jump power for 10 minutes. Your hair will not settle until it wears off.' },
  { id: 'tonic_quicksilver', name: 'Quicksilver Tonic', kind: 'consumable', rarity: 'rare', levelReq: 60, price: 1_700, stack: 50,
    effect: { buff: buff('speed', 15, 10) }, icon: 'potion:tonic:quicksilver', description: '+15% movement speed for 10 minutes. Not actually quicksilver. Probably.' },
  { id: 'food_fish_skewer', name: 'Dockside Skewer', kind: 'consumable', rarity: 'common', levelReq: 5, price: 42, stack: 100,
    effect: { hp: 95 }, icon: 'food:skewer', description: 'Restores 95 HP. Three small fish that never saw it coming.' },
  { id: 'food_apple_tart', name: 'Vale Apple Tart', kind: 'consumable', rarity: 'common', levelReq: 8, price: 72, stack: 100,
    effect: { hp: 145, mp: 10 }, icon: 'food:tart', description: 'Restores 145 HP and 10 MP. The lattice is for steam. The corner is for you.' },
  { id: 'food_amber_honeycomb', name: 'Amber Honeycomb', kind: 'consumable', rarity: 'uncommon', levelReq: 15, price: 420, stack: 50,
    effect: { mp: 90, buff: buff('mpregen', 12, 5) }, icon: 'food:honeycomb', description: 'Restores 90 MP, +12% MP regeneration for 5 minutes.' },
  { id: 'food_pumpkin_stew', name: 'Hollow Pumpkin Stew', kind: 'consumable', rarity: 'common', levelReq: 18, price: 165, stack: 100,
    effect: { hp: 330 }, icon: 'food:pumpkin', description: 'Restores 330 HP. Eat the bowl last.' },
  { id: 'food_grilled_crab', name: 'Grilled Brine Crab', kind: 'consumable', rarity: 'uncommon', levelReq: 22, price: 820, stack: 50,
    effect: { hp: 300, buff: buff('def', 8, 5) }, icon: 'food:crab', description: 'Restores 300 HP, +8% defense for 5 minutes. Some of the shell rubs off.' },
  { id: 'food_kelp_soup', name: 'Tidepool Soup', kind: 'consumable', rarity: 'common', levelReq: 25, price: 300, stack: 100,
    effect: { hp: 230, mp: 190 }, icon: 'food:soup', description: 'Restores 230 HP and 190 MP. Something in it winks.' },
  { id: 'food_ghost_pepper', name: 'Haunted Pepper', kind: 'consumable', rarity: 'uncommon', levelReq: 34, price: 850, stack: 50,
    effect: { buff: buff('atk', 9, 5) }, icon: 'food:pepper', description: '+9% attack for 5 minutes. It screams a little. So will you.' },
  { id: 'food_pearl_pudding', name: 'Pearl Pudding', kind: 'consumable', rarity: 'rare', levelReq: 40, price: 1_700, stack: 50,
    effect: { mp: 450, buff: buff('mpregen', 20, 10) }, icon: 'food:pudding', description: 'Restores 450 MP, +20% MP regeneration for 10 minutes. Count the pearls. Then count again.' },
  { id: 'food_rock_candy', name: 'Cavern Rock Candy', kind: 'consumable', rarity: 'rare', levelReq: 50, price: 2_100, stack: 50,
    effect: { buff: buff('crit', 7, 5) }, icon: 'food:rockcandy', description: '+7% critical chance for 5 minutes. Check that it is candy before you bite.' },
  { id: 'food_engine_coffee', name: "Engineer's Coffee", kind: 'consumable', rarity: 'uncommon', levelReq: 60, price: 1_100, stack: 50,
    effect: { mp: 120, buff: buff('speed', 12, 8) }, icon: 'food:coffee', description: 'Restores 120 MP, +12% movement speed for 8 minutes. The spoon stands up by itself.' },
  { id: 'food_thunder_jerky', name: 'Thunder Jerky', kind: 'consumable', rarity: 'rare', levelReq: 78, price: 2_300, stack: 50,
    effect: { hp: 1200, buff: buff('atk', 10, 5) }, icon: 'food:jerky', description: 'Restores 1200 HP, +10% attack for 5 minutes. Cured in a single flash.' },
  { id: 'food_star_mochi', name: 'Star Mochi', kind: 'consumable', rarity: 'rare', levelReq: 100, price: 3_000, stack: 50,
    effect: { hp: 2200, mp: 1200 }, icon: 'food:mochi', description: 'Restores 2200 HP and 1200 MP. Pounded on the observatory roof at new moon.' },
];

interface MatSpec { id: string; name: string; rarity: ItemRarity; level: number; price: number; icon: string; description: string; bound?: boolean }

const MATERIAL_SPECS: MatSpec[] = [
  { id: 'mat_slime_gel', name: 'Slime Gel', rarity: 'common', level: 1, price: 6, icon: 'material:gel', description: 'Wobbly, sticky, oddly useful.' },
  { id: 'mat_mushroom_cap', name: 'Mushroom Cap', rarity: 'common', level: 1, price: 8, icon: 'material:mushroom', description: 'Spongy and faintly glowing at the rim.' },
  { id: 'mat_soft_feather', name: 'Soft Feather', rarity: 'common', level: 5, price: 10, icon: 'material:feather', description: 'Lighter than a rumour.' },
  { id: 'mat_wolf_pelt', name: 'Wolf Pelt', rarity: 'common', level: 10, price: 22, icon: 'material:pelt', description: 'Thick grey fur, warm through any winter.' },
  { id: 'mat_bat_wing', name: 'Bat Wing', rarity: 'common', level: 12, price: 18, icon: 'material:wing', description: 'Leathery and silent, even when flapped.' },
  { id: 'mat_iron_ore', name: 'Iron Ore', rarity: 'common', level: 10, price: 30, icon: 'material:ore', description: 'Rough ore, waiting for a forge.' },
  { id: 'mat_living_vine', name: 'Living Vine', rarity: 'uncommon', level: 20, price: 70, icon: 'material:vine', description: 'It still tries to grow while you hold it.' },
  { id: 'mat_spirit_dust', name: 'Spirit Dust', rarity: 'uncommon', level: 25, price: 95, icon: 'material:dust', description: 'What remains when a wisp forgets itself.' },
  { id: 'mat_golem_core', name: 'Golem Core', rarity: 'uncommon', level: 35, price: 180, icon: 'material:core', description: 'A heavy stone heart that still ticks.' },
  { id: 'mat_ember_shard', name: 'Ember Shard', rarity: 'rare', level: 45, price: 320, icon: 'material:ember', description: 'A splinter of a volcano that never cooled.' },
  { id: 'mat_frost_crystal', name: 'Frost Crystal', rarity: 'rare', level: 45, price: 320, icon: 'material:frost', description: 'Cold enough to burn. Never melts.' },
  { id: 'mat_ancient_rune', name: 'Ancient Rune', rarity: 'rare', level: 60, price: 650, icon: 'material:rune', description: 'A carved stone in a language only names remember.' },
  { id: 'mat_dragon_scale', name: 'Dragon Scale', rarity: 'epic', level: 90, price: 2_400, icon: 'material:scale', description: 'Shed by something that should not exist anymore.' },
  { id: 'mat_fate_thread', name: 'Thread of Fate', rarity: 'epic', level: 80, price: 3_000, icon: 'material:thread', description: 'A golden thread pulled loose from someone’s destiny.' },
  { id: 'mat_undercroft_shard', name: 'Undercroft Shard', rarity: 'rare', level: 20, price: 900, icon: 'material:undershard', description: 'Mined only in the Undercroft, where the low-born dig. Even Sovereigns must buy it.' },
  // Content v5 — the wild coast, the arcane depths and the sky above them.
  { id: 'mat_fox_tail', name: 'Emberbrush Tail', rarity: 'common', level: 14, price: 26, icon: 'material:tail', description: 'A plume of russet fur that stays warm all winter.' },
  { id: 'mat_amber_sap', name: 'Amber Sap', rarity: 'uncommon', level: 20, price: 65, icon: 'material:amber', description: 'Slow gold. Something small is sleeping inside.' },
  { id: 'mat_crab_shell', name: 'Brine Shell', rarity: 'common', level: 22, price: 45, icon: 'material:shell', description: 'Salt-scoured and harder than it looks.' },
  { id: 'mat_old_bone', name: 'Old Bone', rarity: 'common', level: 30, price: 60, icon: 'material:bone', description: 'It has been buried more than once.' },
  { id: 'mat_grave_silk', name: 'Grave Silk', rarity: 'uncommon', level: 34, price: 130, icon: 'material:webbing', description: 'Finer than linen, stronger than regret.' },
  { id: 'mat_pearl', name: 'Moonwake Pearl', rarity: 'rare', level: 40, price: 340, icon: 'material:pearl', description: 'It holds the light of one particular tide.' },
  { id: 'mat_prism_shard', name: 'Prism Shard', rarity: 'rare', level: 50, price: 380, icon: 'material:prism', description: 'White light goes in. A choir of colours comes out.' },
  { id: 'mat_brass_cog', name: 'Brass Cog', rarity: 'uncommon', level: 62, price: 420, icon: 'material:cog', description: 'Still turning. Nobody wound it.' },
  { id: 'mat_storm_feather', name: 'Storm Feather', rarity: 'rare', level: 78, price: 1100, icon: 'material:stormfeather', description: 'Your hair stands up when you hold it.' },
  { id: 'mat_star_fragment', name: 'Star Fragment', rarity: 'epic', level: 105, price: 4200, icon: 'material:star', description: 'A piece of a sky that has not been drawn yet.' },
  // Sovereign Court — the rarest materials, found only where the S walk.
  { id: 'mat_court_silk', name: 'Court Silk', rarity: 'epic', level: 100, price: 12_000, icon: 'material:silk', description: 'Woven in the Sovereign Court from moonlight and obedience.' },
  { id: 'mat_starlight_ingot', name: 'Starlight Ingot', rarity: 'epic', level: 110, price: 18_000, icon: 'material:ingot', description: 'Smelted from a fallen star in the Court forges.' },
  { id: 'mat_throne_gold', name: 'Throne Gold', rarity: 'legendary', level: 120, price: 60_000, icon: 'material:gold', description: 'Scraped from the Throne itself. The Court counts every flake.' },
  { id: 'mat_sovereign_seal', name: 'Sovereign Seal', rarity: 'legendary', level: 150, price: 150_000, icon: 'material:seal', description: 'A wax seal still warm with a Sovereign’s will. Bound to whoever claims it.', bound: true },
];

const MATERIALS: ItemDef[] = MATERIAL_SPECS.map((m) => ({
  id: m.id, name: m.name, kind: 'material', rarity: m.rarity, levelReq: m.level, price: m.price,
  icon: m.icon, description: m.description, stack: 200, ...(m.bound ? { bound: true } : {}),
}));

interface CosSpec { id: string; name: string; rarity: ItemRarity; price: number; rankReq?: Rank; icon: string; description: string; bound?: boolean; look: CosmeticLook }

/** Auras are only painted for Knights and above (art/aura.ts), so aura cosmetics are gated at B or carry something else to see. */
const COSMETIC_SPECS: CosSpec[] = [
  // ---- head
  { id: 'cos_party_hat', name: 'Party Hat', rarity: 'common', price: 800, icon: 'cosmetic:partyhat', description: 'For victories, birthdays, and the occasional boss kill.', look: { slot: 'head', headwear: 'hat', headVariant: 'wizard' } },
  { id: 'cos_flower_crown', name: 'Flower Crown', rarity: 'common', price: 1_500, icon: 'cosmetic:flowercrown', description: 'Meadow blossoms woven by a patient hand.', look: { slot: 'head', headwear: 'leaves' } },
  { id: 'cos_straw_hat', name: 'Harvest Straw Hat', rarity: 'common', price: 1_200, icon: 'cosmetic:strawhat', description: 'Wide enough for you and one opinionated crow.', look: { slot: 'head', headwear: 'strawhat' } },
  { id: 'cos_deckhand_bandana', name: 'Deckhand Bandana', rarity: 'common', price: 1_800, icon: 'cosmetic:bandana', description: 'Polka dots strike fear into no one, which is the trick.', look: { slot: 'head', headwear: 'headband', headVariant: 'bandana' } },
  { id: 'cos_painter_beret', name: "Painter's Beret", rarity: 'common', price: 2_200, icon: 'cosmetic:beret', description: 'Tilt it until strangers ask about your process.', look: { slot: 'head', headwear: 'hat', headVariant: 'beret' } },
  { id: 'cos_snow_beanie', name: 'Bobble Beanie', rarity: 'common', price: 2_000, icon: 'cosmetic:beanie', description: 'Knitted by a yeti with excellent tension.', look: { slot: 'head', headwear: 'hat', headVariant: 'beanie' } },
  { id: 'cos_cat_ears', name: 'Alley Cat Ears', rarity: 'uncommon', price: 5_000, icon: 'cosmetic:catears', description: 'They turn toward the sound of an opening fish tin.', look: { slot: 'head', headwear: 'ears', headVariant: 'cat' } },
  { id: 'cos_rabbit_ears', name: 'Meadow Rabbit Ears', rarity: 'uncommon', price: 5_000, icon: 'cosmetic:rabbitears', description: 'One stands up. One has given up.', look: { slot: 'head', headwear: 'ears', headVariant: 'rabbit' } },
  { id: 'cos_pirate_hat', name: "Captain's Tricorne", rarity: 'uncommon', price: 6_500, icon: 'cosmetic:tricorne', description: 'Smells faintly of salt and stolen gold.', look: { slot: 'head', headwear: 'hat', headVariant: 'tricorn' } },
  { id: 'cos_witch_hat', name: 'Manor Witch Hat', rarity: 'uncommon', price: 7_500, icon: 'cosmetic:witchhat', description: 'The bend in the tip is from listening at keyholes.', look: { slot: 'head', headwear: 'hat', headVariant: 'witch' } },
  { id: 'cos_top_hat', name: "Foundry Master's Top Hat", rarity: 'uncommon', price: 8_500, icon: 'cosmetic:tophat', description: 'Tall enough to keep a spare, smaller hat inside.', look: { slot: 'head', headwear: 'hat', headVariant: 'top' } },
  { id: 'cos_antlers', name: 'Amberwood Antlers', rarity: 'rare', price: 18_000, icon: 'cosmetic:antlers', description: 'Dropped each winter by something polite and very old.', look: { slot: 'head', headwear: 'horns', headVariant: 'antlers' } },
  { id: 'cos_moon_circlet', name: 'Moonwake Circlet', rarity: 'rare', price: 34_000, rankReq: 'C', icon: 'cosmetic:circlet', description: 'A single drop of moonlight, worn where a thought would be.', look: { slot: 'head', headwear: 'crown', headVariant: 'circlet' } },
  { id: 'cos_knight_plume', name: "Knight's Plume", rarity: 'rare', price: 45_000, rankReq: 'B', icon: 'cosmetic:plume', description: 'A tall plume in the colours of the Knight class.', look: { slot: 'head', headwear: 'helmet', headVariant: 'visor' } },
  { id: 'cos_golden_laurel', name: 'Golden Laurel', rarity: 'epic', price: 150_000, rankReq: 'A', icon: 'cosmetic:laurel', description: 'Awarded for a victory nobody else was invited to.', look: { slot: 'head', headwear: 'crown', headVariant: 'laurel' } },
  { id: 'cos_halo', name: 'Borrowed Halo', rarity: 'epic', price: 220_000, rankReq: 'A', icon: 'cosmetic:halo', description: 'It is due back at the end of the world.', look: { slot: 'head', headwear: 'halo' } },
  { id: 'cos_sovereign_crown', name: 'Crown of the Named', rarity: 'legendary', price: 2_000_000, rankReq: 'S', bound: true, icon: 'cosmetic:crown', description: 'A purely ceremonial crown. Wearing it is never purely ceremonial.', look: { slot: 'head', headwear: 'crown', headVariant: 'spiked' } },
  // ---- adornment
  { id: 'cos_red_scarf', name: 'Red Scarf', rarity: 'uncommon', price: 4_000, icon: 'cosmetic:scarf', description: 'Long enough to flutter dramatically in any wind.', look: { slot: 'adorn', accessory: 'scarf', palette: { accent: '#d8343c' } } },
  { id: 'cos_tide_scarf', name: 'Tideglass Scarf', rarity: 'uncommon', price: 5_500, icon: 'cosmetic:tidescarf', description: 'Dyed in a rock pool. It is always slightly ahead of the weather.', look: { slot: 'adorn', accessory: 'scarf', palette: { accent: '#2fb7b4' } } },
  { id: 'cos_fox_mask', name: 'Fox Mask', rarity: 'uncommon', price: 7_000, icon: 'cosmetic:foxmask', description: 'Hides your face. Never your name.', look: { slot: 'adorn', accessory: 'mask' } },
  { id: 'cos_fox_tail', name: 'Emberbrush Tail', rarity: 'uncommon', price: 8_000, icon: 'cosmetic:foxtail', description: 'It wags before you have decided to be happy. It takes the colour of your hair.', look: { slot: 'adorn', accessory: 'tail' } },
  { id: 'cos_pearl_strand', name: 'Moonwake Strand', rarity: 'rare', price: 20_000, icon: 'cosmetic:pearls', description: 'A fine gold chain and one pearl that glows in your own colour.', look: { slot: 'adorn', accessory: 'necklace' } },
  { id: 'cos_shadow_cape', name: 'Shadow Cape', rarity: 'rare', price: 32_000, rankReq: 'C', icon: 'cosmetic:shadowcape', description: 'A cape that moves a half-second after you do.', look: { slot: 'adorn', accessory: 'cape' } },
  { id: 'cos_angel_wings', name: 'Seraph Wings', rarity: 'epic', price: 180_000, rankReq: 'A', icon: 'cosmetic:wings', description: 'Feathered wings that only Nobles are permitted to unfold.', look: { slot: 'adorn', accessory: 'wings' } },
  { id: 'cos_sovereign_mantle', name: 'Sovereign Mantle', rarity: 'legendary', price: 1_500_000, rankReq: 'S', bound: true, icon: 'cosmetic:mantle', description: 'Ermine and starlight. The mantle of those who sit the Throne.', look: { slot: 'adorn', accessory: 'cape', collar: 'fur', palette: { accent: '#f0c04a' } } },
  // ---- aura
  { id: 'cos_star_trail', name: 'Star Trail', rarity: 'rare', price: 25_000, icon: 'cosmetic:startrail', description: 'A star stitched on your chest. Around Knights and above, more of them follow.', look: { slot: 'aura', auraStyle: 'motes', emblem: 'star' } },
  { id: 'cos_storm_aura', name: 'Tempest Aura', rarity: 'epic', price: 90_000, rankReq: 'B', icon: 'cosmetic:stormaura', description: 'Skarn’s leftover weather, looking for somewhere to live.', look: { slot: 'aura', auraStyle: 'electric' } },
  { id: 'cos_autumn_aura', name: 'Everfall Aura', rarity: 'epic', price: 90_000, rankReq: 'B', icon: 'cosmetic:autumnaura', description: 'The leaves have been falling around you for some time now.', look: { slot: 'aura', auraStyle: 'leaves' } },
  { id: 'cos_golden_aura', name: 'Gilded Aura', rarity: 'epic', price: 400_000, rankReq: 'A', icon: 'cosmetic:aura', description: 'A soft golden haze that tells every room who arrived.', look: { slot: 'aura', auraStyle: 'halo', palette: { glow: '#ffd45a' } } },
  // ---- dye
  { id: 'cos_dye_coral', name: 'Coral Dye', rarity: 'common', price: 2_500, icon: 'cosmetic:dye:coral', description: 'Recolours your trims and accents in temple coral.', look: { slot: 'dye', palette: { accent: '#ff6f61' } } },
  { id: 'cos_dye_verdigris', name: 'Verdigris Dye', rarity: 'common', price: 2_500, icon: 'cosmetic:dye:verdigris', description: 'Recolours your trims and accents in old foundry copper.', look: { slot: 'dye', palette: { accent: '#3fae8c' } } },
  { id: 'cos_dye_astral', name: 'Astral Dye', rarity: 'uncommon', price: 9_000, icon: 'cosmetic:dye:astral', description: 'Recolours your trims and accents in the violet between two stars.', look: { slot: 'dye', palette: { accent: '#8a6cff' } } },
];

const COSMETICS: ItemDef[] = COSMETIC_SPECS.map((c) => ({
  id: c.id, name: c.name, kind: 'cosmetic', rarity: c.rarity, levelReq: 1, price: c.price, look: c.look,
  icon: c.icon, description: c.description, ...(c.rankReq ? { rankReq: c.rankReq } : {}), ...(c.bound ? { bound: true } : {}),
}));

export const ITEMS: ItemDef[] = [
  ...CONSUMABLES,
  ...STANDARD,
  ...REGALIA,
  ...ACCESSORIES,
  ...THEMED_GEAR,
  ...FOUND_GEAR,
  ...MATERIALS,
  ...COSMETICS,
];

export const ITEM_MAP: ReadonlyMap<string, ItemDef> = new Map(ITEMS.map((i) => [i.id, i]));

export function getItem(id: string): ItemDef | undefined {
  return ITEM_MAP.get(id);
}

export function weaponId(kind: WeaponKind, tier: Tier): string { return `wpn_${kind}_t${tier}`; }
export function armorId(slot: ArmorSlot, tier: Tier): string { return `arm_${slot}_t${tier}`; }

/** Tier (1..5) of a standard weapon/armor id, or undefined for anything else. */
export function tierOf(id: string): Tier | undefined {
  const m = /_t([1-5])$/.exec(id);
  return m ? (Number(m[1]) as Tier) : undefined;
}

/** Max stack size: equipment never stacks. */
export function stackLimit(def: ItemDef): number {
  return def.kind === 'equip' ? 1 : def.stack ?? 1;
}
