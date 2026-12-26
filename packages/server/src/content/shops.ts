// ============================================================================
// Fate — NPC shop inventories and pricing (T4: social & economy).
//
// A map NPC with role 'shop' may list `shopItems` explicitly (T3 maps); when it
// doesn't, the shop is inferred from the NPC id/name and the map it stands on.
// Pricing follows the strict class hierarchy: higher ranks get a standing
// discount (RANK_SHOP_DISCOUNT); NPCs buy back at a flat 25%.
// ============================================================================
import { RANK_INDEX, RANK_SHOP_DISCOUNT } from '@fate/shared';
import type { ItemDef, MapDef, NpcDef, Rank } from '@fate/shared';
import { ARMOR_SLOTS, ITEMS, WEAPON_KINDS, armorId, getItem, weaponId } from './items';
import type { Tier } from './items';
import { ACCESSORY_SPECS, THEMED_ARMOR, THEMED_WEAPONS } from './wearables';

export type ShopId =
  | 'general' | 'apothecary' | 'weaponsmith' | 'armorer' | 'tailor'
  | 'jeweler' | 'undercroft' | 'spire' | 'court';

export interface ShopDef {
  id: ShopId;
  name: string;
  /** greeting lines when the shop opens */
  lines: string[];
  items: string[];
  /** newer stock: also joins shops whose map lists its own `shopItems` */
  arrivals?: string[];
  /** minimum rank to trade here at all (the Spire and the Court are closed shops) */
  rankReq?: Rank;
}

const weapons = (...tiers: Tier[]) => WEAPON_KINDS.flatMap((k) => tiers.map((t) => weaponId(k, t)));
const armors = (...tiers: Tier[]) => ARMOR_SLOTS.flatMap((s) => tiers.map((t) => armorId(s, t)));
/** Regional side-grades of the given tiers (boss trophies are never for sale). */
const accessories = (...tiers: Tier[]) => ACCESSORY_SPECS.filter((a) => !a.trophy && tiers.includes(a.tier)).map((a) => `arm_accessory_${a.id}`);
const themedArmor = (...tiers: Tier[]) => THEMED_ARMOR.filter((a) => tiers.includes(a.tier)).map((a) => a.id);
const themedWeapons = (...tiers: Tier[]) => THEMED_WEAPONS.filter((w) => tiers.includes(w.tier)).map((w) => w.id);
/** Everything edible or drinkable, cheapest region first. */
const KITCHEN = ['food_fish_skewer', 'food_apple_tart', 'food_amber_honeycomb', 'food_pumpkin_stew', 'food_grilled_crab', 'food_kelp_soup', 'food_ghost_pepper',
  'food_pearl_pudding', 'food_rock_candy', 'food_engine_coffee', 'food_thunder_jerky', 'food_star_mochi'];

export const SHOPS: Record<ShopId, ShopDef> = {
  general: {
    id: 'general', name: 'General Store',
    lines: ['Potions, bread, scrolls — the things heroes forget until they need them.'],
    items: ['potion_hp_s', 'potion_hp_m', 'potion_mp_s', 'potion_mp_m', 'food_bread', 'food_rice_ball', 'scroll_return', 'scroll_leap',
      'wpn_sword_t1', 'wpn_staff_t1', 'wpn_bow_t1', 'arm_armor_t1', 'arm_boots_t1'],
    arrivals: ['food_fish_skewer', 'food_apple_tart', 'food_pumpkin_stew', 'food_kelp_soup'],
  },
  apothecary: {
    id: 'apothecary', name: 'Apothecary',
    lines: ['Every draught brewed fresh. Mostly fresh. Do not ask about the green ones.'],
    items: ['potion_hp_s', 'potion_hp_m', 'potion_hp_l', 'potion_mp_s', 'potion_mp_m', 'potion_mp_l', 'elixir',
      'scroll_might', 'scroll_guard', 'scroll_haste', 'scroll_focus', 'scroll_vigor', 'scroll_clarity', 'scroll_leap', 'food_feast'],
    arrivals: ['potion_hp_xl', 'potion_mp_xl', 'tonic_updraft', 'tonic_quicksilver', ...KITCHEN],
  },
  weaponsmith: {
    id: 'weaponsmith', name: 'Weaponsmith',
    lines: ['Steel for every name. Pick what fits your hand — or your legend.'],
    items: weapons(1, 2, 3),
    arrivals: themedWeapons(2, 3),
  },
  armorer: {
    id: 'armorer', name: 'Armorer',
    lines: ['Plate, leather, rings and charms. Everything that stands between you and the grave.'],
    items: armors(1, 2, 3),
    arrivals: themedArmor(2, 3),
  },
  tailor: {
    id: 'tailor', name: 'Tailor',
    lines: ['Looking good is half of every legend.'],
    items: ITEMS.filter((i) => i.kind === 'cosmetic' && (!i.rankReq || RANK_INDEX[i.rankReq] <= RANK_INDEX.A)).map((i) => i.id),
  },
  jeweler: {
    id: 'jeweler', name: 'Jeweler',
    lines: ['Rings, brooches, charms. Tell me what you fear and I will tell you what to wear.'],
    items: [armorId('accessory', 1), ...accessories(1), armorId('accessory', 2), ...accessories(2), armorId('accessory', 3), ...accessories(3),
      'arm_accessory_oathring', armorId('accessory', 4), ...accessories(4)],
  },
  undercroft: {
    id: 'undercroft', name: 'Undercroft Exchange',
    lines: ['Down here we sell cheap and we sell honest. Up there they buy our shards and call it luck.'],
    items: ['potion_hp_s', 'potion_hp_m', 'potion_mp_s', 'potion_mp_m', 'food_bread', 'food_rice_ball', 'scroll_return',
      ...weapons(1, 2), ...armors(1, 2)],
  },
  spire: {
    id: 'spire', name: 'Spire Quartermaster', rankReq: 'A',
    lines: ['Nobles only. The Spire provides for those who were named to stand above.'],
    items: ['potion_hp_l', 'potion_mp_l', 'elixir', 'scroll_focus', 'food_feast', 'arm_accessory_signet', 'cos_angel_wings', 'cos_golden_aura',
      ...weapons(4), ...armors(4)],
    arrivals: ['arm_accessory_noble_astrolabe', 'cos_golden_laurel', 'cos_halo', ...themedWeapons(4), ...themedArmor(4), ...accessories(4)],
  },
  court: {
    id: 'court', name: 'Treasury of the Sovereign Court', rankReq: 'S',
    lines: ['The Court does not haggle. The Court does not need to.'],
    items: ['elixir', 'food_feast', 'arm_helmet_sovereign', 'wpn_sword_regalia', 'cos_sovereign_mantle', 'cos_sovereign_crown',
      'mat_court_silk', 'mat_starlight_ingot', ...weapons(4, 5), ...armors(4, 5)],
    arrivals: ['arm_accessory_fatebinder', ...themedWeapons(4, 5), ...themedArmor(4, 5), ...accessories(4, 5)],
  },
};

/** NPC id/name keywords → shop. First match wins. */
const KEYWORDS: [RegExp, ShopId][] = [
  [/court|treasur|sovereign|throne/i, 'court'],
  [/spire|quartermaster|noble/i, 'spire'],
  [/undercroft|exchange|fence/i, 'undercroft'],
  [/jewel|gemcutter|lapidar/i, 'jeweler'],
  [/potion|apothec|alchem|herb|brew/i, 'apothecary'],
  [/weapon|smith|blade|forge|arms/i, 'weaponsmith'],
  [/armou?r|plate|guard|shield/i, 'armorer'],
  [/tailor|cloth|cosmetic|dress|fashion|wardrobe/i, 'tailor'],
];

/** Which shop an NPC runs. */
export function shopIdFor(npc: Pick<NpcDef, 'id' | 'name'>, map?: Pick<MapDef, 'rankReq' | 'id' | 'name'>): ShopId {
  for (const [re, id] of KEYWORDS) if (re.test(npc.id) || re.test(npc.name)) return id;
  if (map?.rankReq === 'S') return 'court';
  if (map?.rankReq === 'A') return 'spire';
  if (map && /undercroft/i.test(map.id + map.name)) return 'undercroft';
  return 'general';
}

export interface ResolvedShop {
  name: string;
  lines: string[];
  items: ItemDef[];
  rankReq?: Rank;
}

/** Resolve the full inventory for a shop NPC. Explicit `shopItems` on the map replace the base stock; arrivals always join. */
export function resolveShop(npc: NpcDef, map?: MapDef): ResolvedShop {
  const def = SHOPS[shopIdFor(npc, map)];
  const ids = npc.shopItems && npc.shopItems.length > 0 ? npc.shopItems : def.items;
  const items = [...new Set([...ids, ...(def.arrivals ?? [])])].map(getItem).filter((i): i is ItemDef => !!i);
  return { name: def.name, lines: npc.lines.length > 0 ? npc.lines : def.lines, items, ...(def.rankReq ? { rankReq: def.rankReq } : {}) };
}

/** What a player of `rank` pays per unit. */
export function shopBuyPrice(item: Pick<ItemDef, 'price'>, rank: Rank): number {
  return Math.max(1, Math.round(item.price * (1 - RANK_SHOP_DISCOUNT[rank])));
}

export const SELL_BACK_RATE = 0.25;

/** What an NPC pays per unit. */
export function shopSellPrice(item: Pick<ItemDef, 'price'>): number {
  return Math.floor(item.price * SELL_BACK_RATE);
}

/** May this rank buy this item at all? (rank-gated gear is never sold below its class) */
export function rankAllows(item: Pick<ItemDef, 'rankReq'>, rank: Rank): boolean {
  return !item.rankReq || RANK_INDEX[rank] >= RANK_INDEX[item.rankReq];
}
