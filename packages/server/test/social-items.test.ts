import { describe, expect, it } from 'vitest';
import { ITEMS, getItem, WEAPON_KINDS, ARMOR_SLOTS } from '../src/content/items';
import { SHOPS } from '../src/content/shops';

describe('item catalogue', () => {
  it('has at least 80 unique items with names and descriptions', () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) {
      expect(i.name.length).toBeGreaterThan(2);
      expect(i.description.length).toBeGreaterThan(8);
      expect(i.price).toBeGreaterThan(0);
    }
  });

  it('covers the cross-team id conventions', () => {
    for (const id of ['potion_hp_s', 'potion_hp_m', 'potion_hp_l', 'potion_mp_s', 'potion_mp_m', 'potion_mp_l', 'elixir', 'scroll_return']) {
      expect(getItem(id), id).toBeDefined();
    }
    for (const k of WEAPON_KINDS) for (let t = 1; t <= 5; t++) expect(getItem(`wpn_${k}_t${t}`)?.slot).toBe('weapon');
    for (const s of ARMOR_SLOTS) for (let t = 1; t <= 5; t++) expect(getItem(`arm_${s}_t${t}`)?.slot).toBe(s);
    expect(ITEMS.some((i) => i.id.startsWith('mat_court'))).toBe(true);
    expect(getItem('cos_sovereign_crown')!.rankReq).toBe('S');
  });

  it('prices and levels climb with tier', () => {
    for (const k of WEAPON_KINDS) {
      const tiers = [1, 2, 3, 4, 5].map((t) => getItem(`wpn_${k}_t${t}`)!);
      for (let i = 1; i < 5; i++) {
        expect(tiers[i].price).toBeGreaterThan(tiers[i - 1].price);
        expect(tiers[i].levelReq).toBeGreaterThan(tiers[i - 1].levelReq);
        const pw = (x: typeof tiers[number]) => (x.stats?.atk ?? 0) + (x.stats?.matk ?? 0);
        expect(pw(tiers[i])).toBeGreaterThan(pw(tiers[i - 1]));
      }
    }
  });

  it('every shop sells only real items', () => {
    for (const s of Object.values(SHOPS)) for (const id of s.items) expect(getItem(id), `${s.id}:${id}`).toBeDefined();
  });
});
