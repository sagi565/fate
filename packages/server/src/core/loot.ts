// ============================================================================
// Smart loot. A monster decides WHEN something falls; the character it falls
// for decides WHAT. Only gear that belongs to their name can drop (itemFits):
// their kind of weapon in their elements, their calling's armour, charms of
// what the name means. Accessories without an owner are shared by everybody.
//   - never a tier the character's rank could not wear, never above the monster
//   - pieces the character is missing come up more often than ones they own
// Pure and quick: no AI, a small index, works for any name.
// ============================================================================
import {
  RANK_INDEX, itemFits, type CharacterState, type ItemDef, type ItemSlot, type MobDef, type Rng,
} from '@fate/shared';
import { ACCESSORY_SPECS } from '../content/wearables';
import { isMagicUser } from './character';

const LEVELS = [1, 10, 30, 60, 100];
/** Chance of a personal piece per ordinary kill, by tier. */
export const GEAR_CHANCE = [0.06, 0.05, 0.04, 0.03, 0.022];
/** A boss hands this many to each fighter who did their part. */
export const BOSS_PIECES = 2;
export const BOSS_SHARE = 0.1;
const SLOT_WEIGHT: Record<ItemSlot, number> = { weapon: 20, helmet: 14, armor: 14, gloves: 14, boots: 14, accessory: 24 };
/** Accessories everybody can find. A boss's trophy stays with that boss. */
const SHARED = new Set(ACCESSORY_SPECS.filter((a) => !a.trophy).map((a) => `arm_accessory_${a.id}`));
const SLOTS = Object.keys(SLOT_WEIGHT) as ItemSlot[];

type Finder = Pick<CharacterState, 'genome' | 'rank' | 'inventory' | 'equipment'>;
const tierOfLevel = (level: number) => LEVELS.reduce((t, l, i) => (level >= l ? i : t), 0);

export class LootTable {
  /** tier → slot → everything that may drop there */
  private pool = new Map<string, ItemDef[]>();
  private fits = new Map<string, ItemDef[]>();

  constructor(private items: ReadonlyMap<string, ItemDef>) {
    for (const d of items.values()) {
      if (d.kind !== 'equip' || !d.slot || d.bound || !(d.fit || SHARED.has(d.id))) continue;
      const key = `${tierOfLevel(d.levelReq)}:${d.slot}`;
      const list = this.pool.get(key);
      if (list) list.push(d); else this.pool.set(key, [d]);
    }
  }

  /** Everything of a tier and slot that belongs to this character. */
  options(c: Finder, tier: number, slot: ItemSlot): ItemDef[] {
    const g = c.genome;
    // the genome's parts, not its name: a restyled or AI-shaped genome may change them
    const key = `${tier}:${slot}:${g.canonical}:${g.archetype}:${g.elements.join()}:${g.appearance.weapon}:${g.tags.join()}`;
    let list = this.fits.get(key);
    if (!list) {
      list = (this.pool.get(`${tier}:${slot}`) ?? []).filter((d) => itemFits(d, g));
      if (this.fits.size > 4000) this.fits.clear();
      this.fits.set(key, list);
    }
    return list.filter((d) => !d.rankReq || RANK_INDEX[c.rank] >= RANK_INDEX[d.rankReq]);
  }

  /** The best tier a monster of this level may leave for this character. */
  tier(c: Finder, mobLevel: number, boss = false): number {
    let t = tierOfLevel(mobLevel + (boss ? 8 : 3));
    while (t > 0 && !this.options(c, t, 'armor').length) t--;
    return t;
  }

  /** One piece for this character, leaning toward what they still lack. */
  pick(c: Finder, tier: number, rng: Rng, slot?: ItemSlot): ItemDef | null {
    const worn = c.equipment;
    const s = slot ?? weighted(SLOTS, rng, (k) => {
      const on = worn[k] ? this.items.get(worn[k]!.itemId) : undefined;
      const have = on ? tierOfLevel(on.levelReq) : -1;
      return SLOT_WEIGHT[k] * (have < tier ? 2 : 1);
    });
    const owned = new Set([...c.inventory.map((e) => e.itemId), ...Object.values(worn).map((e) => e?.itemId)]);
    const list = this.options(c, tier, s);
    if (!list.length) return null;
    const shared = list.filter((d) => !d.fit).length;
    return weighted(list, rng, (d) => {
      // one accessory in four is a shared one, however many of either there are
      const w = !shared || shared === list.length ? 1 : d.fit ? 3 / (list.length - shared) : 1 / shared;
      return w * (owned.has(d.id) ? 0.15 : 1) * (this.useful(d, c) ? 1 : 0.1);
    });
  }

  /** Is this piece from a monster's own table right for the character? If not, what they get instead. */
  suit(c: Finder, def: ItemDef, rng: Rng): ItemDef | null {
    if (def.kind !== 'equip' || !def.slot || def.bound) return def;
    const own = itemFits(def, c.genome);
    if (def.slot === 'accessory' ? own : own && (def.slot === 'weapon' ? this.useful(def, c) : def.fit)) return def;
    let tier = tierOfLevel(def.levelReq);
    for (; tier >= 0; tier--) { const p = this.pick(c, tier, rng, def.slot); if (p) return p; }
    return null;
  }

  /** Whatever adds attack should add the kind its owner uses. */
  private useful(def: ItemDef, c: Finder): boolean {
    const { atk = 0, matk = 0 } = def.stats ?? {};
    return isMagicUser(c.genome) ? matk >= atk : atk >= matk;
  }

  /** What one kill leaves for its killer. `luck` is the FTE bonus on every chance. */
  roll(c: Finder, mob: Pick<MobDef, 'level' | 'boss' | 'drops'>, luck: number, rng: Rng): string[] {
    const out: string[] = [];
    for (const d of mob.drops) {
      const def = this.items.get(d.itemId);
      if (!def || !rng.chance(Math.min(1, d.chance * luck))) continue;
      const right = this.suit(c, def, rng);
      if (right) out.push(right.id);
    }
    if (!mob.boss) {
      const tier = this.tier(c, mob.level);
      if (rng.chance(GEAR_CHANCE[tier] * luck)) { const p = this.pick(c, tier, rng); if (p) out.push(p.id); }
    }
    return out;
  }

  /** A boss's gift to everyone who fought it. */
  bossGift(c: Finder, mobLevel: number, rng: Rng): string[] {
    const tier = this.tier(c, mobLevel, true);
    const out: string[] = [];
    for (let i = 0; i < BOSS_PIECES * 3 && out.length < BOSS_PIECES; i++) {
      const p = this.pick(c, tier, rng);
      if (p && !out.includes(p.id)) out.push(p.id);
    }
    return out;
  }
}

function weighted<T>(list: T[], rng: Rng, weight: (t: T) => number): T {
  const w = list.map(weight);
  let r = rng.next() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { r -= w[i]; if (r < 0) return list[i]; }
  return list[list.length - 1];
}
