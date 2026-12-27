// ============================================================================
// Found gear: what monsters drop. Each piece belongs to someone (ItemDef.fit):
//   weapons   one per weapon kind and element   wpn_<kind>_<element><tier>
//   armour    a set per calling                 arm_<slot>_<archetype><tier>
//             and one per element               arm_<slot>_<element><tier>
//   charms    by element, and by what a name    arm_accessory_<element><tier>
//             means (sea, music, royalty...)    arm_accessory_<family>_<tier>
// Every piece spends (nearly) its tier's stat budget (budget.ts), and is blended
// toward the standard piece until it is no better at hitting, enduring or casting
// than the best crafted one, so none of it lets a lower name catch up. NPCs do not sell it, and pay little for it.
// ============================================================================
import type { Archetype, ItemDef, NameGenome, Rank } from '@fate/shared';
import { RANK_DAMAGE_BASE } from '@fate/shared';
import { autoAllocate, computeDerived, initialStats, isMagicUser, statFocus } from '../core/character';
import { MP_PRICE, STAT_WEIGHT, spread, statBudget, statCost, type StatLine, type StatName } from './budget';
import type { ArmorSlot, Tier, WeaponKind } from './items';
import { CHARM_FAMILIES, ELEMENTS, ELEMENT_ARMOR, ELEMENT_CHARMS, SETS, WEAPON_NOUNS, type RealElement, type Shares } from './found-gear-words';

type SetSlot = Exclude<ArmorSlot, 'accessory'>;
const SET_SLOTS: SetSlot[] = ['helmet', 'armor', 'gloves', 'boots'];
const TIERS: Tier[] = [1, 2, 3, 4, 5];
/** Low on purpose: NPCs buy at a quarter of this, so farming drops never floods the realm with Glyph. */
const PRICE: Record<Tier, number> = { 1: 120, 2: 700, 3: 2_400, 4: 5_200, 5: 9_000 };
/** Share of the standard weapon's attack a found one keeps. The rest of the budget is its element. */
const EDGE = 0.95;
/** A found piece may be a touch rougher than a crafted one, which leaves it room for character. */
const FOUND = 0.95;

/** Spend a budget where `power` means attack and magic attack together (only one of them ever counts). */
export function spend(budget: number, shares: Shares): StatLine {
  const { power, ...rest } = shares;
  if (!power) return spread(budget, rest);
  const s = spread(budget, { ...rest, atk: power + (rest.atk ?? 0) });
  const matk = Math.round(((s.atk ?? 0) * power) / (power + (rest.atk ?? 0)));
  return matk > 0 ? { ...s, matk } : s;
}

function setShares(slot: SetSlot, a: Archetype): Shares {
  const of = { archetype: a } as NameGenome;
  const [main, second] = statFocus(of);
  switch (slot) {
    case 'helmet': return { def: 5, hp: 4, [main]: 4 };
    case 'armor': return { def: 6, hp: 4, [main]: 1, [second]: 2 };
    case 'gloves': return { def: 3, [main]: 4, [isMagicUser(of) ? 'matk' : 'atk']: 4 };
    case 'boots': return { def: 4, agi: 5, ...(second === 'agi' ? { hp: 3 } : { [second]: 3 }) };
  }
}

/** Element armour: the slot's defense first, then whatever the element gives. */
function elementShares(slot: SetSlot, element: StatLine): Shares {
  const total = Object.values(element).reduce((a, b) => a + b, 0);
  const out: Shares = slot === 'armor' ? { def: 7, hp: 3 } : slot === 'helmet' ? { def: 5, hp: 2 } : slot === 'gloves' ? { def: 3, power: 4 } : { def: 4, agi: 3 };
  for (const [k, v] of Object.entries(element) as [keyof StatLine, number][]) out[k] = (out[k] ?? 0) + (v / total) * 4;
  return out;
}

/** Fraction of its budget a standard piece puts into each stat. */
function sharesOf(stats: ItemDef['stats']): Shares {
  const out: Shares = {};
  for (const [k, v] of Object.entries(stats ?? {}) as [StatName, number][]) out[k] = v * (k === 'mp' ? MP_PRICE : STAT_WEIGHT[k]);
  return out;
}
function blend(a: Shares, b: Shares, k: number): Shares {
  const sum = (s: Shares) => Object.values(s).reduce((x, y) => x + y, 0) || 1;
  const sa = sum(a), sb = sum(b), out: Shares = {};
  for (const [s, f] of [[a, (1 - k) / sa], [b, k / sb]] as const) for (const [key, v] of Object.entries(s) as [keyof Shares, number][]) if (v * f > 0) out[key] = (out[key] ?? 0) + v * f;
  return out;
}

/** At least as good in everything, and better in something. */
function dominates(a: StatLine, b: StatLine): boolean {
  let more = false;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<StatName>) {
    const d = (a[k] ?? 0) - (b[k] ?? 0);
    if (d < 0) return false;
    if (d > 0) more = true;
  }
  return more;
}

/** What a piece is worth to a fighter and to a caster, at the ends of the ranks: hitting, enduring, casting. */
class Judge {
  private refs: ((slot: ArmorSlot | 'weapon', item: ItemDef) => number[])[] = [];
  private best = new Map<string, number[]>();
  constructor(crafted: ItemDef[], tier: Tier, level: number, gate: Rank | undefined) {
    for (const archetype of ['knight', 'mage'] as Archetype[]) for (const rank of [gate ?? 'E', 'A'] as Rank[]) {
      const g = { archetype, rankPower: 50, seed: 'judge' } as NameGenome;
      const stats = initialStats(g);
      for (let l = 2; l <= level; l++) autoAllocate(g, stats, l);
      const worn = crafted.filter((i) => i.id === `wpn_${archetype === 'mage' ? 'staff' : 'sword'}_t${tier}` || (i.slot !== 'weapon' && i.id.endsWith(`_t${tier}`)));
      this.refs.push((slot, item) => {
        const d = computeDerived({ level, rank, rankPower: 50, stats, genome: g, equipment: [...worn.filter((w) => w.slot !== slot), item], buffs: [] });
        return [(archetype === 'mage' ? d.matk : d.atk) * RANK_DAMAGE_BASE[rank] * (1 + d.critChance * (d.critMult - 1)), d.maxHp * (1 + d.def / 300), d.maxMp];
      });
    }
    for (const i of crafted) if (i.slot && i.levelReq === level && i.rankReq === gate) {
      const s = this.score(i), was = this.best.get(i.slot);
      this.best.set(i.slot, was ? was.map((v, k) => Math.max(v, s[k])) : s);
    }
  }
  private score(i: ItemDef): number[] { return this.refs.flatMap((f) => f(i.slot!, i)); }
  fair(slot: ItemDef['slot'], stats: StatLine): boolean {
    const best = this.best.get(slot!)!;
    return this.score({ slot, stats } as ItemDef).every((v, k) => v <= best[k] + 1e-6);
  }
}

interface Kit {
  /** the standard pieces and every crafted side-grade */
  crafted: ItemDef[];
  /** rarity, level and rank gate of a tier */
  gates: (tier: Tier) => Pick<ItemDef, 'rarity' | 'levelReq' | 'rankReq'>;
  weaponPower: Record<Tier, number>;
  kinds: WeaponKind[];
}

export function buildFoundGear({ crafted, gates, weaponPower, kinds }: Kit): ItemDef[] {
  const std = new Map(crafted.map((i) => [i.id, i]));
  const out: ItemDef[] = [];
  const add = (tier: Tier, d: Pick<ItemDef, 'id' | 'name' | 'slot' | 'stats' | 'icon' | 'description' | 'fit'>) =>
    out.push({ ...d, kind: 'equip', ...gates(tier), price: PRICE[tier] });

  for (const tier of TIERS) {
    const t = tier - 1;
    const gate = gates(tier);
    const judge = new Judge(crafted, tier, gate.levelReq, gate.rankReq);
    /** what each slot (or weapon kind) already offers in this tier: nothing may be plainly better than anything else */
    const shelf = new Map<string, StatLine[]>();
    for (const i of crafted) if (i.levelReq === gate.levelReq && i.rankReq === gate.rankReq) {
      const key = i.slot === 'weapon' ? i.id.split('_')[1] : i.slot!;
      shelf.set(key, [...(shelf.get(key) ?? []), i.stats!]);
    }
    /** The most characterful stats that are still fair. `budget` is what the piece should cost. */
    const tame = (slot: ItemDef['slot'], key: string, budget: number, make: (k: number, budget: number) => StatLine): StatLine => {
      const beside = shelf.get(key)!;
      for (let k = 0; k < 1; k += 0.1) for (const f of [1, FOUND]) {
        const s = make(k, budget * f);
        if (statCost(s) < budget * 0.93 || !judge.fair(slot, s) || beside.some((o) => dominates(o, s) || dominates(s, o))) continue;
        beside.push(s);
        return s;
      }
      return make(1, slot === 'weapon' ? budget * FOUND : budget);
    };
    const piece = (slot: ArmorSlot, shares: Shares) => {
      const base = std.get(`arm_${slot}_t${tier}`)!.stats;
      // casters' gloves drift toward speed and luck: the crafted ones only teach punching
      const plain = slot === 'gloves' && (shares.matk || shares.power) ? { def: 5, agi: 5 } : sharesOf(base);
      return tame(slot, slot, statBudget(base), (k, points) => spend(points, blend(shares, plain, k)));
    };
    for (const kind of kinds) {
      const base = std.get(`wpn_${kind}_t${tier}`)!.stats!;
      const top = Math.max(base.atk ?? 0, base.matk ?? 0);
      const { atk: _a, matk: _m, ...bonus } = base;
      for (const [el, e] of Object.entries(ELEMENTS) as [RealElement, (typeof ELEMENTS)[RealElement]][]) {
        add(tier, {
          id: `wpn_${kind}_${el}${tier}`, name: `${e.names[t]} ${WEAPON_NOUNS[kind].names[t]}`, slot: 'weapon',
          stats: tame('weapon', kind, statBudget(base), (k, points) => {
            // both attacks: a bard with a sword and a rogue with a staff each get their own weapon's worth
            const atk = Math.floor(top * (EDGE + (1 - EDGE) * k)), matk = Math.min(atk, Math.floor(weaponPower[tier] * EDGE));
            return { atk, matk, ...spread(points - 2 * atk, blend(e.weapon, sharesOf(bonus), k)) };
          }),
          icon: `weapon:${kind}:${tier}:${el}`, description: `${e.line} ${WEAPON_NOUNS[kind].line}`, fit: { elements: [el] },
        });
      }
    }
    for (const [a, s] of Object.entries(SETS) as [Archetype, (typeof SETS)[Archetype]][]) {
      for (const slot of SET_SLOTS) {
        add(tier, {
          id: `arm_${slot}_${a}${tier}`, name: `${s.names[t]} ${s.pieces[slot]}`, slot,
          stats: piece(slot, setShares(slot, a)),
          icon: `armor:${slot}:${tier}:${a}`, description: s.lines[slot], fit: { archetypes: [a] },
        });
      }
    }
    for (const [el, e] of Object.entries(ELEMENTS) as [RealElement, (typeof ELEMENTS)[RealElement]][]) {
      add(tier, {
        id: `arm_accessory_${el}${tier}`, name: `${e.names[t]} ${ELEMENT_CHARMS[t]}`, slot: 'accessory', stats: piece('accessory', e.charm),
        icon: `armor:accessory:${tier}:${el}`, description: e.line, fit: { elements: [el] },
      });
      for (const slot of SET_SLOTS) {
        const words = ELEMENT_ARMOR[slot];
        add(tier, {
          id: `arm_${slot}_${el}${tier}`, name: `${e.names[t]} ${words.names[t]}`, slot,
          stats: piece(slot, elementShares(slot, e.weapon)),
          icon: `armor:${slot}:${tier}:${el}`, description: `${e.line} ${words.line}`, fit: { elements: [el] },
        });
      }
    }
    for (const f of CHARM_FAMILIES) {
      add(tier, {
        id: `arm_accessory_${f.id}_${tier}`, name: f.names[t], slot: 'accessory', stats: piece('accessory', f.shares),
        icon: `armor:accessory:${tier}:${f.id}`, description: f.line, fit: { tags: f.tags },
      });
    }
  }
  return out;
}
