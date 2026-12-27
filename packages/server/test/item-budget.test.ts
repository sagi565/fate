// "A better name means better everything": no item may let a lower rank catch up.
import { describe, expect, it } from 'vitest';
import { RANKS, RANK_DAMAGE_BASE, RANK_INDEX, type Archetype, type ItemDef, type ItemSlot, type NameGenome, type Rank, type Stats } from '@fate/shared';
import { FOUND_GEAR, ITEMS, WEAPON_KINDS, getItem } from '../src/content/items';
import { statBudget, statCost, type StatName } from '../src/content/budget';
import { ACCESSORY_SPECS, REGALIA_ACCESSORIES, THEMED_ARMOR, THEMED_WEAPONS } from '../src/content/wearables';
import { autoAllocate, computeDerived, initialStats, isMagicUser } from '../src/core/character';

const equip = ITEMS.filter((i) => i.kind === 'equip');
const isStandard = (i: ItemDef) => /_t[1-5]$/.test(i.id);
const gate = (i: ItemDef) => (i.rankReq ? RANK_INDEX[i.rankReq] : 0);
/** The standard piece an alternative competes with: same slot (and weapon kind), same gates. */
function standardOf(i: ItemDef): ItemDef | undefined {
  const kind = WEAPON_KINDS.find((k) => i.id.startsWith(`wpn_${k}_`));
  return equip.find((s) => isStandard(s) && s.slot === i.slot && s.levelReq === i.levelReq && s.rankReq === i.rankReq && (!kind || s.id.startsWith(`wpn_${kind}_`)));
}
const dominates = (a: ItemDef, b: ItemDef) => {
  const keys = new Set([...Object.keys(a.stats!), ...Object.keys(b.stats!)]) as Set<StatName>;
  let more = false;
  for (const k of keys) { const d = (a.stats![k] ?? 0) - (b.stats![k] ?? 0); if (d < 0) return false; if (d > 0) more = true; }
  return more;
};

describe('item budget', () => {
  it('the catalogue is as rich as promised', () => {
    expect(ACCESSORY_SPECS.length).toBeGreaterThanOrEqual(35);
    for (const t of [1, 2, 3, 4, 5]) expect(ACCESSORY_SPECS.filter((a) => a.tier === t && !a.trophy).length, `tier ${t}`).toBeGreaterThanOrEqual(5);
    for (const id of ['barnacle_band', 'tidesong_pearl', 'widows_locket', 'perpetual_watch', 'stormcaller_plume', 'ninth_star']) {
      const def = getItem(`arm_accessory_${id}`)!;
      expect(def.description, id).not.toBe(def.name);
    }
  });

  it('every alternative spends its tier’s budget: never more, and not noticeably less', () => {
    const alternatives = equip.filter((i) => !isStandard(i) && standardOf(i));
    expect(alternatives.length).toBe(ACCESSORY_SPECS.length + THEMED_ARMOR.length + THEMED_WEAPONS.length + FOUND_GEAR.length);
    for (const i of alternatives) {
      const budget = statBudget(standardOf(i)!.stats);
      expect(statCost(i.stats), i.id).toBeLessThanOrEqual(budget + 1e-6);
      expect(statCost(i.stats), i.id).toBeGreaterThanOrEqual(budget * 0.93 - 0.5);
    }
  });

  it('no piece is strictly better than another in the same tier', () => {
    for (const a of equip) for (const b of equip) {
      if (a === b || a.slot !== b.slot || a.levelReq !== b.levelReq || a.rankReq !== b.rankReq) continue;
      if (a.slot === 'weapon' && standardOf(a) !== standardOf(b)) continue;
      if (gate(a) === RANK_INDEX.S) continue;
      expect(dominates(a, b), `${a.id} > ${b.id}`).toBe(false);
    }
  });

  it('anything above a tier’s budget is rank-gated, and a higher gate always means more', () => {
    for (const a of equip) for (const b of equip) {
      // b asks for a better name and at least the same level: it must be the better piece
      if (a.slot !== b.slot || gate(b) <= gate(a) || b.levelReq < a.levelReq) continue;
      if (a.slot === 'weapon' && a.id.split('_')[1] !== b.id.split('_')[1]) continue;
      expect(statBudget(b.stats), `${b.id} (${b.rankReq}) vs ${a.id} (${a.rankReq ?? 'any'})`).toBeGreaterThan(statBudget(a.stats));
    }
    for (const r of REGALIA_ACCESSORIES) expect(getItem(`arm_accessory_${r.id}`)!.bound).toBe(true);
  });

  it('cosmetics and materials carry no stats', () => {
    for (const i of ITEMS) if (i.kind !== 'equip') expect(i.stats, i.id).toBeUndefined();
  });

  it('new consumables never out-buff the scrolls or out-heal the price of a potion', () => {
    const cap: Record<string, number> = { atk: 10, def: 12, speed: 15, crit: 8, regen: 30, mpregen: 25, jump: 15 };
    for (const i of ITEMS) {
      const b = i.effect?.buff;
      if (b) { expect(b.pct, i.id).toBeLessThanOrEqual(cap[b.stat] ?? 0); expect(b.target).toBe('self'); }
      if (i.kind === 'consumable' && i.id !== 'elixir' && (i.effect?.hp ?? 0) > 0) expect(i.effect!.hp! / i.price, i.id).toBeLessThanOrEqual(2.5);
    }
  });
});

// The rule that matters to players, measured on real derived stats.
describe('ranks stay in order whatever they wear', () => {
  const SLOTS: ItemSlot[] = ['weapon', 'armor', 'helmet', 'gloves', 'boots', 'accessory'];
  const before = equip.filter((i) => isStandard(i) || ['arm_helmet_sovereign', 'arm_accessory_signet', 'arm_armor_knight_tabard', 'wpn_sword_regalia'].includes(i.id));

  type Metric = 'offence' | 'bulk' | 'mana';
  function score(metric: Metric, g: NameGenome, rank: Rank, level: number, stats: Stats, equipment: ItemDef[]): number {
    const d = computeDerived({ level, rank, rankPower: g.rankPower, stats, genome: g, equipment, buffs: [] });
    if (metric === 'mana') return d.maxMp;
    return metric === 'offence'
      ? (isMagicUser(g) ? d.matk : d.atk) * (RANK_DAMAGE_BASE[rank] + 0.05 * (g.rankPower / 100)) * (1 + d.critChance * (d.critMult - 1))
      : d.maxHp * (1 + d.def / 300);
  }
  /** Best loadout a rank can wear from a pool (slot by slot, two passes). */
  function best(metric: Metric, pool: ItemDef[], g: NameGenome, rank: Rank, level: number, stats: Stats): number {
    const worn = new Map<ItemSlot, ItemDef>();
    for (let pass = 0; pass < 2; pass++) for (const slot of SLOTS) {
      let top = -1;
      for (const i of pool) {
        if (i.slot !== slot || i.levelReq > level || gate(i) > RANK_INDEX[rank]) continue;
        const v = score(metric, g, rank, level, stats, [...[...worn].filter(([s]) => s !== slot).map(([, x]) => x), i]);
        if (v > top) { top = v; worn.set(slot, i); }
      }
    }
    return score(metric, g, rank, level, stats, [...worn.values()]);
  }

  for (const archetype of ['knight', 'mage', 'ninja', 'glitch', 'chef'] as Archetype[]) {
    it(`${archetype}: the best new loadout of a rank stays below the next rank in the OLD gear`, () => {
      const g = { archetype, rankPower: 50, seed: 'budget' } as NameGenome;
      for (const level of [10, 30, 60, 100, 150]) {
        const stats = initialStats(g);
        for (let l = 2; l <= level; l++) autoAllocate(g, stats, l);
        for (let r = 0; r + 1 < RANKS.length; r++) for (const metric of ['offence', 'bulk', 'mana'] as const) {
          const low = best(metric, equip, g, RANKS[r], level, stats), high = best(metric, before, g, RANKS[r + 1], level, stats);
          expect(low, `${metric} ${RANKS[r]} vs ${RANKS[r + 1]} at ${level}`).toBeLessThan(high);
        }
      }
    });
  }
});
