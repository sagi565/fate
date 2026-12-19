// ============================================================================
// In-world loot sprites (12×12). The art module's item icons are framed 32×32
// UI tiles, which read as dark squares on the ground; drops instead get small
// transparent pixel sprites by item kind, tinted by rarity.
// If the art module ever exports `ensureItemSprite(scene, item)` it wins.
// ============================================================================
import type Phaser from 'phaser';
import type { ItemDef } from '@fate/shared';

const RARITY: Record<string, [string, string, string]> = {
  // [dark, base, light]
  common: ['#5a5650', '#bdb6a8', '#f4efe2'],
  uncommon: ['#2f6a34', '#5ac060', '#bff0b0'],
  rare: ['#24467e', '#4f8ff0', '#bcd8ff'],
  epic: ['#4a2478', '#a060f0', '#e2c8ff'],
  legendary: ['#7a4a10', '#f0a030', '#fff0b0'],
};

type Px = (x: number, y: number, w: number, h: number, c: string) => void;

function potion(px: Px, liquid: [string, string, string]): void {
  px(5, 1, 2, 1, '#8a6a3e');           // cork
  px(4, 2, 4, 1, '#d8ecff');           // neck
  px(5, 3, 2, 1, '#d8ecff');
  px(3, 4, 6, 1, '#d8ecff');           // shoulder
  px(2, 5, 8, 6, '#d8ecff');           // glass
  px(3, 11, 6, 1, '#9fb8d0');
  px(3, 6, 6, 5, liquid[1]);           // liquid
  px(3, 10, 6, 1, liquid[0]);
  px(3, 6, 2, 1, liquid[2]);           // glint
  px(3, 5, 1, 1, '#ffffff');
}

function scroll(px: Px): void {
  px(2, 3, 8, 7, '#ecdcb0');
  px(1, 2, 10, 2, '#d8c490'); px(1, 9, 10, 2, '#d8c490');
  px(3, 5, 6, 1, '#7a6a50'); px(3, 7, 4, 1, '#7a6a50');
  px(8, 8, 2, 2, '#e04848');
}

function gem(px: Px, c: [string, string, string]): void {
  px(4, 2, 4, 1, c[2]);
  px(3, 3, 6, 2, c[1]);
  px(2, 5, 8, 2, c[1]);
  px(3, 7, 6, 2, c[0]);
  px(4, 9, 4, 1, c[0]);
  px(5, 10, 2, 1, c[0]);
  px(4, 3, 2, 2, c[2]);
}

function pouch(px: Px, c: [string, string, string]): void {
  px(4, 2, 4, 1, '#5a3a20');           // tie
  px(5, 3, 2, 1, '#c8a040');
  px(3, 4, 6, 1, '#8a5a34');
  px(2, 5, 8, 5, '#a8703e');
  px(3, 10, 6, 1, '#6a4424');
  px(3, 5, 2, 2, '#d0965a');
  px(5, 7, 3, 2, c[1]);                // rarity gem clasp
  px(5, 7, 1, 1, c[2]);
}

export function lootTexture(scene: Phaser.Scene, item: ItemDef | undefined, art?: unknown): string {
  const ext = art as { ensureItemSprite?: (s: Phaser.Scene, i: ItemDef) => string } | undefined;
  if (item && typeof ext?.ensureItemSprite === 'function') {
    try { return ext.ensureItemSprite(scene, item); } catch { /* fall through */ }
  }
  const rarity = item?.rarity ?? 'common';
  const id = item?.id ?? 'unknown';
  const kind = item?.kind ?? 'material';
  const variant = kind === 'consumable'
    ? (/scroll/.test(id) ? 'scroll' : /mp/.test(id) ? 'mp' : /elixir/.test(id) ? 'elixir' : 'hp')
    : kind === 'material' ? 'gem' : 'pouch';
  const key = `loot-${variant}-${rarity}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 12, 12);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return '__DEFAULT';
  const px: Px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const c = RARITY[rarity] ?? RARITY.common!;
  if (variant === 'hp') potion(px, ['#8a1c24', '#e04848', '#ff9a8a']);
  else if (variant === 'mp') potion(px, ['#1c3a8a', '#4a7af0', '#a8c8ff']);
  else if (variant === 'elixir') potion(px, ['#4a1c78', '#b060f0', '#e8c8ff']);
  else if (variant === 'scroll') scroll(px);
  else if (variant === 'gem') gem(px, c);
  else pouch(px, c);
  tex.refresh();
  return key;
}
