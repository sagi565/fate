import { describe, expect, it } from 'vitest';
import { FOUND_GEAR, ITEMS } from '../../server/src/content/items';
import { foundMotif, foundTheme } from '../src/art/found-motifs';
import { MOTIFS, THEMES } from '../src/art/icon-motifs';

const found = new Set(FOUND_GEAR);

describe('item icons', () => {
  it('every found piece has a palette and an emblem, or a drawing', () => {
    expect(FOUND_GEAR.filter((i) => !(i.slot === 'accessory' ? foundMotif(i) : foundTheme(i))).map((i) => i.icon)).toEqual([]);
  });
  it('every accessory, material, cosmetic, food and scroll has its own drawing', () => {
    const own = ITEMS.filter((i) => !found.has(i)).filter((i) => i.slot === 'accessory' || i.kind === 'material' || i.kind === 'cosmetic' || /^(food|scroll)_/.test(i.id));
    expect(own.filter((i) => !MOTIFS[i.id]).map((i) => i.id)).toEqual([]);
    expect(new Set(own.map((i) => MOTIFS[i.id])).size).toBe(own.length);
  });
  it('every other named piece of gear has a drawing or its own palette', () => {
    const named = ITEMS.filter((i) => !found.has(i) && i.kind === 'equip' && !/_t[1-5]$/.test(i.id) && i.id !== 'wpn_sword_regalia');
    expect(named.filter((i) => !MOTIFS[i.id] && !THEMES[i.id]).map((i) => i.id)).toEqual([]);
  });
  it('no drawing belongs to an item that does not exist', () => {
    const ids = new Set(ITEMS.map((i) => i.id));
    expect([...Object.keys(MOTIFS), ...Object.keys(THEMES)].filter((id) => !ids.has(id))).toEqual([]);
  });
});
