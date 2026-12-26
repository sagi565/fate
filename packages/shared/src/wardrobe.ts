// ============================================================================
// Wardrobe: cosmetics worn over a character's born look.
// Pure and shared. The genome stays frozen; the server dresses a COPY of its
// appearance whenever it sends a look, so taking a cosmetic off always restores
// exactly what the name decided. Cosmetics never carry stats.
// ============================================================================
import type { Appearance, AppearanceStyle, CosmeticLook, Palette, WardrobeSlot } from './types';

/** Layer order: later slots win where two cosmetics touch the same trait (a dye recolours a scarf). */
export const WARDROBE_SLOTS: WardrobeSlot[] = ['head', 'adorn', 'aura', 'dye'];
/** `unequip` slot names of the wardrobe, kept apart from the equipment slots. */
export const wardrobeSlotRef = (slot: WardrobeSlot): string => `wardrobe:${slot}`;
export function parseWardrobeSlot(ref: string): WardrobeSlot | undefined {
  return WARDROBE_SLOTS.find((s) => wardrobeSlotRef(s) === ref);
}

export interface VisibleLook { appearance: Appearance; palette: Palette }

/** The look with every cosmetic applied. Returns the inputs untouched when nothing is worn. */
export function dressLook(base: VisibleLook, worn: readonly CosmeticLook[]): VisibleLook {
  if (worn.length === 0) return { appearance: base.appearance, palette: base.palette };
  const appearance: Appearance = { ...base.appearance };
  let palette = base.palette;
  const style: Partial<AppearanceStyle> = { ...base.appearance.style };
  for (const look of [...worn].sort((a, b) => WARDROBE_SLOTS.indexOf(a.slot) - WARDROBE_SLOTS.indexOf(b.slot))) {
    if (look.headwear) {
      appearance.headwear = look.headwear;
      // never leave the born variant on a different kind of headwear
      if (look.headVariant) style.headVariant = look.headVariant; else delete style.headVariant;
      delete style.hatTint;
    }
    if (look.accessory) appearance.accessory = look.accessory;
    if (look.auraStyle) appearance.auraStyle = look.auraStyle;
    if (look.collar) style.collar = look.collar;
    if (look.emblem) style.emblem = look.emblem;
    if (look.palette) palette = { ...palette, ...look.palette };
    if (look.palette?.accent) style.trim = look.palette.accent;
  }
  // The renderer completes a partial style with its own stable defaults (art/character/style.ts).
  appearance.style = style as AppearanceStyle;
  return { appearance, palette };
}
