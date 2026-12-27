// ============================================================================
// Which gear belongs to which name. One rule for the whole game: the loot
// roller, the market board and the "fits you" mark in the client all ask here.
// It only reads the genome, so it works the same for every name ever typed.
// ============================================================================
import type { Appearance, Archetype, Element, ItemDef, NameGenome } from './types';

export type HeldWeapon = Exclude<Appearance['weapon'], 'none'>;
type FitGenome = Pick<NameGenome, 'archetype' | 'elements' | 'tags' | 'canonical' | 'appearance'>;

/** What a name reaches for when nothing about it says otherwise. */
const ARCHETYPE_WEAPON: Record<Archetype, HeldWeapon> = {
  celestial: 'staff', mage: 'staff', reaper: 'scythe', brawler: 'fists', knight: 'sword', pirate: 'sword', ninja: 'shuriken',
  trickster: 'claws', beast: 'claws', summoner: 'book', monk: 'fists', striker: 'ball', sage: 'book', chef: 'pan',
  ranger: 'bow', warlord: 'hammer', ordinary: 'sword', glitch: 'book', artisan: 'hammer', bard: 'book',
};
export const REAL_ELEMENTS: Element[] = ['fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit'];

/** The weapon this character fights with: the one in their hands, or their calling's own. */
export function weaponOfGenome(g: FitGenome): HeldWeapon {
  const w = g.appearance?.weapon;
  return w && w !== 'none' ? w : ARCHETYPE_WEAPON[g.archetype] ?? 'sword';
}

/** Always at least one real element: a name without any is given a steady one of its own. */
export function elementsOfGenome(g: FitGenome): Element[] {
  const own = (g.elements ?? []).filter((e) => e !== 'none');
  if (own.length) return own;
  let h = 0;
  for (const c of g.canonical ?? '') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [REAL_ELEMENTS[h % REAL_ELEMENTS.length]];
}

/** Weapon kind of an item, read from its icon key (`weapon:sword:3`). */
export function weaponKindOf(def: ItemDef): string | null {
  if (def.slot !== 'weapon') return null;
  return def.icon.split(':')[1] ?? null;
}

/** True when the item belongs to this character. Items without a `fit` are shared by everyone. */
export function itemFits(def: ItemDef, g: FitGenome): boolean {
  if (def.kind !== 'equip') return true;
  const kind = weaponKindOf(def);
  if (kind && kind !== weaponOfGenome(g)) return false;
  const f = def.fit;
  if (!f) return true;
  if (f.archetypes?.includes(g.archetype)) return true;
  if (f.elements && elementsOfGenome(g).some((e) => f.elements!.includes(e))) return true;
  return !!f.tags && (g.tags ?? []).some((t) => f.tags!.includes(t));
}
