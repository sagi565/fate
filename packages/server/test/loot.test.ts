// Smart loot: only what belongs to a name may drop for it, for every name.
import { describe, expect, it } from 'vitest';
import { RANKS, RANK_INDEX, Rng, itemFits, weaponKindOf, weaponOfGenome, type CharacterState, type ItemSlot, type Rank } from '@fate/shared';
import { analyzeName } from '@fate/name-engine';
import { FOUND_GEAR, ITEMS, ITEM_MAP } from '../src/content/items';
import { MOBS } from '../src/content/mobs';
import { ACCESSORY_SPECS } from '../src/content/wearables';
import { isMagicUser } from '../src/core/character';
import { LootTable } from '../src/core/loot';

const table = new LootTable(ITEM_MAP);
const NAMES = ['Zoro', 'Messi', 'Mozart', 'Table', 'Shark', 'Dana', 'Qwerty', 'Robot', 'Zeus', 'Pizza', 'Ofir', 'Vampire', 'Xqzvb', 'Moon', 'Rose', 'Goku', 'Ninja', 'Bob', 'Glitch', 'Pirate'];
const finder = (name: string, rank: Rank = 'S') => ({ genome: analyzeName(name), rank, inventory: [], equipment: {} }) as unknown as CharacterState;
const SLOTS: ItemSlot[] = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'accessory'];
const trophies = new Set(ACCESSORY_SPECS.filter((a) => a.trophy).map((a) => `arm_accessory_${a.id}`));

describe('found gear', () => {
  it('is a large catalogue with its own ids and names, and none of it looks like shop stock', () => {
    expect(FOUND_GEAR.length).toBeGreaterThan(1400);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    expect(new Set(FOUND_GEAR.map((i) => i.name)).size).toBe(FOUND_GEAR.length);
    for (const i of FOUND_GEAR) { expect(i.id).not.toMatch(/_t\d$/); expect(i.fit, i.id).toBeTruthy(); }
  });
});

describe('smart loot', () => {
  it('has something for every name in every slot and tier', () => {
    for (const n of NAMES) for (let tier = 0; tier < 5; tier++) for (const s of SLOTS) {
      expect(table.options(finder(n), tier, s).length, `${n} ${tier} ${s}`).toBeGreaterThanOrEqual(1);
    }
  });

  it('never drops gear of somebody else, from any monster', () => {
    const rng = new Rng('loot');
    for (const n of NAMES) {
      const c = finder(n);
      for (const mob of MOBS) for (let k = 0; k < 4; k++) {
        const got = [...table.roll(c, { ...mob, drops: mob.drops.map((d) => ({ ...d, chance: 1 })) }, 20, rng), ...(mob.boss ? table.bossGift(c, mob.level, rng) : [])];
        for (const id of got) {
          const def = ITEM_MAP.get(id)!;
          expect(itemFits(def, c.genome), `${n} got ${id} from ${mob.id}`).toBe(true);
          if (def.slot === 'weapon') {
            expect(weaponKindOf(def)).toBe(weaponOfGenome(c.genome));
            expect(isMagicUser(c.genome) ? (def.stats!.matk ?? 0) : (def.stats!.atk ?? 0), `${n} ${id}`).toBeGreaterThan(5);
          }
          if (def.kind === 'equip' && !def.fit && def.slot !== 'weapon') expect(def.slot).toBe('accessory'); // only accessories are shared
        }
      }
    }
  });

  it('two characters of one element share its accessories; different callings never share armour', () => {
    const a = table.options(finder('Zeus'), 2, 'accessory'), b = table.options(finder('Thor'), 2, 'accessory');
    expect(a.filter((d) => d.fit && b.includes(d)).length).toBeGreaterThan(0);
    expect(a.filter((d) => !d.fit && b.includes(d)).length).toBeGreaterThan(5);
    const set = (n: string) => table.options(finder(n), 2, 'armor').filter((d) => d.fit?.archetypes && !d.fit.elements).map((d) => d.id);
    expect(set('Zeus')).not.toEqual(set('Thor'));
  });

  it('a drop can always be worn by the rank that finds it', () => {
    const rng = new Rng('rank');
    for (const rank of RANKS) for (const n of NAMES) for (const level of [1, 20, 60, 100, 160]) {
      const c = finder(n, rank);
      const p = table.pick(c, table.tier(c, level), rng)!;
      expect(p.rankReq ? RANK_INDEX[rank] >= RANK_INDEX[p.rankReq] : true).toBe(true);
      expect(p.levelReq).toBeLessThanOrEqual(level + 3);
      expect(trophies.has(p.id)).toBe(false);
    }
  });

  it('leans toward what the character lacks', () => {
    const rng = new Rng('need');
    const c = finder('Zoro');
    for (const s of SLOTS) if (s !== 'boots') (c.equipment as Record<string, unknown>)[s] = { itemId: table.options(c, 1, s)[0].id, qty: 1, uid: s };
    let boots = 0;
    for (let i = 0; i < 2000; i++) if (table.pick(c, 1, rng)!.slot === 'boots') boots++;
    expect(boots / 2000).toBeGreaterThan(0.2); // 14% without the lean
  });

  it('drops often enough to notice, rarely enough to matter', () => {
    const rng = new Rng('rate');
    const c = finder('Messi');
    let n = 0;
    for (let i = 0; i < 10_000; i++) n += table.roll(c, { level: 12, boss: false, drops: [] }, 1, rng).length;
    expect(n / 10_000).toBeGreaterThan(0.035);
    expect(n / 10_000).toBeLessThan(0.065);
  });
});
