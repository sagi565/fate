// ============================================================================
// UI context shared by every widget: store/art/audio + overlay layers + services.
// ============================================================================
import type { ArtApi, AudioApi, ClientState, Store, CharacterLook } from '../../contracts';
import type { CharacterState, NameGenome, Rank, ItemDef, Appearance, Palette } from '@fate/shared';

export type UiSfx = 'ui_click' | 'ui_open' | 'ui_close' | 'error' | 'coin' | 'rank_reveal' | 'levelup' | 'pickup' | 'chime' | 'pop' | 'boom' | 'whoosh' | 'zap' | 'thud' | 'portal' | 'death';

export interface Layers {
  screen: HTMLElement; hud: HTMLElement; windows: HTMLElement; overlay: HTMLElement;
  modal: HTMLElement; toast: HTMLElement; tooltip: HTMLElement; drag: HTMLElement;
}

export interface Ctx {
  store: Store;
  art: ArtApi;
  audio: AudioApi;
  root: HTMLElement;
  layers: Layers;
  s(): ClientState;
  sfx(name: UiSfx, volume?: number): void;
  /** look helpers */
  lookOf(c: CharacterState): CharacterLook;
  lookFromGenome(g: Pick<NameGenome, 'appearance' | 'palette' | 'elements' | 'flags'>, rank: Rank, rankPower: number): CharacterLook;
  portrait(look: CharacterLook, size?: number): string;
  item(id: string): ItemDef | undefined;
  itemIcon(id: string): string;
  rankBadge(rank: Rank, size?: number): string;
  /** Close the topmost closable surface. Returns true if something closed. */
  closeTop(): boolean;
  /** Esc handlers; highest priority first. Each returns true if it closed something. */
  closers: { p: number; fn: () => boolean }[];
  /** Names of players flagged as verified staff (learned from snapshots). */
  staff: Set<string>;
  /** The UI pixel size in CSS px (integer scale). */
  unit(): number;
}

export const DEFAULT_APPEARANCE: Appearance = {
  bodyType: 'average', hairStyle: 2, eyeStyle: 1, outfit: 'jacket', headwear: 'none', accessory: 'none', weapon: 'none', auraStyle: 'none',
};
export const DEFAULT_PALETTE: Palette = { primary: '#6a5a8a', secondary: '#3a3050', accent: '#e0c070', skin: '#f0c8a0', hair: '#4a3020', glow: '#ffffff' };

export function safe<T>(fn: () => T, fallback: T): T {
  try { return fn(); } catch (e) { console.warn('[ui] art/audio call failed', e); return fallback; }
}
