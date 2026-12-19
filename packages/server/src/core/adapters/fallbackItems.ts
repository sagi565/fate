// Minimal item catalogue following the ARCHITECTURE id conventions. T4's
// content/items.ts replaces/extends it at load time; this only guarantees that
// ids referenced by maps, mobs and starter kits always resolve.
import type { Appearance, ItemDef, ItemSlot } from '@fate/shared';

const WEAPONS: Exclude<Appearance['weapon'], 'none'>[] = ['staff', 'sword', 'fists', 'shuriken', 'bow', 'scythe', 'ball', 'pan', 'claws', 'book', 'hammer'];
const SLOTS: Exclude<ItemSlot, 'weapon'>[] = ['armor', 'helmet', 'gloves', 'boots', 'accessory'];
const TIER_LEVEL = [1, 10, 30, 60, 100];
const TIER_RARITY: ItemDef['rarity'][] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

function potions(): ItemDef[] {
  const p = (id: string, name: string, hp: number, mp: number, price: number): ItemDef => ({
    id, name, kind: 'consumable', rarity: 'common', levelReq: 1, price, effect: { hp, mp }, icon: `potion:${id}`, description: `Restores ${hp ? `${hp} HP` : `${mp} MP`}.`, stack: 200,
  });
  return [
    p('potion_hp_s', 'Red Draught', 60, 0, 40), p('potion_hp_m', 'Crimson Draught', 220, 0, 160), p('potion_hp_l', 'Heartblood Draught', 700, 0, 600),
    p('potion_mp_s', 'Blue Draught', 0, 40, 50), p('potion_mp_m', 'Azure Draught', 0, 150, 200), p('potion_mp_l', 'Deepwell Draught', 0, 500, 700),
    { id: 'elixir', name: 'Elixir of Names', kind: 'consumable', rarity: 'rare', levelReq: 1, price: 3000, effect: { hp: 99999, mp: 99999 }, icon: 'potion:elixir', description: 'Fully restores HP and MP.', stack: 100 },
    { id: 'scroll_return', name: 'Return Scroll', kind: 'consumable', rarity: 'common', levelReq: 1, price: 300, icon: 'scroll:return', description: 'Returns you to Hearthmere.', stack: 100 },
  ];
}

function gear(): ItemDef[] {
  const out: ItemDef[] = [];
  for (let t = 1; t <= 5; t++) {
    const lv = TIER_LEVEL[t - 1];
    for (const w of WEAPONS) {
      out.push({ id: `wpn_${w}_t${t}`, name: `${['Plain', 'Tempered', 'Runed', 'Exalted', 'Mythic'][t - 1]} ${w}`, kind: 'equip', slot: 'weapon', rarity: TIER_RARITY[t - 1], levelReq: lv, price: Math.round(120 * Math.pow(t, 3.2)), stats: { atk: 6 + lv * 1.6, matk: 6 + lv * 1.6 }, icon: `weapon:${w}`, description: `A tier ${t} ${w}.` });
    }
    for (const s of SLOTS) {
      out.push({ id: `arm_${s}_t${t}`, name: `${['Plain', 'Tempered', 'Runed', 'Exalted', 'Mythic'][t - 1]} ${s}`, kind: 'equip', slot: s, rarity: TIER_RARITY[t - 1], levelReq: lv, price: Math.round(90 * Math.pow(t, 3.2)), stats: { def: 3 + lv * 0.8, hp: 10 + lv * 4 }, icon: `armor:${s}`, description: `A tier ${t} ${s}.` });
    }
  }
  return out;
}

const MATS: [string, string, number][] = [
  ['mat_slime_gel', 'Slime Gel', 6], ['mat_mushroom_cap', 'Mushroom Cap', 8], ['mat_soft_feather', 'Soft Feather', 10], ['mat_wolf_pelt', 'Wolf Pelt', 22],
  ['mat_bat_wing', 'Bat Wing', 18], ['mat_iron_ore', 'Iron Ore', 30], ['mat_living_vine', 'Living Vine', 70], ['mat_spirit_dust', 'Spirit Dust', 95],
  ['mat_golem_core', 'Golem Core', 180], ['mat_ember_shard', 'Ember Shard', 320], ['mat_frost_crystal', 'Frost Crystal', 320], ['mat_ancient_rune', 'Ancient Rune', 650],
  ['mat_dragon_scale', 'Dragon Scale', 2400], ['mat_fate_thread', 'Thread of Fate', 3000], ['mat_undercroft_shard', 'Undercroft Shard', 900],
];

export const FALLBACK_ITEMS: ItemDef[] = [
  ...potions(),
  ...gear(),
  ...MATS.map(([id, name, price]): ItemDef => ({ id, name, kind: 'material', rarity: 'common', levelReq: 1, price, icon: `material:${id}`, description: name, stack: 999 })),
];
