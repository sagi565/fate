// Placeholder ArtApi for the UI gallery (the real one is T7's src/art). DOM-only methods
// are implemented with small procedural canvases; Phaser methods are inert.
import type { ArtApi, CharacterLook } from '../../contracts';
import type { ItemDef, Rank } from '@fate/shared';
import { RANK_COLORS } from '@fate/shared';
import { glyphUrl, darken, lighten } from '../core/icons';
import { RARITY_COLORS } from '../core/format';

const FONT: Record<string, string[]> = {
  S: ['111', '100', '111', '001', '111'], A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'],
};

function canvas(w: number, h2: number) { const c = document.createElement('canvas'); c.width = w; c.height = h2; return { c, g: c.getContext('2d')! }; }

export function mockPortrait(look: CharacterLook): string {
  const { c, g } = canvas(32, 32);
  const p = look.palette; const a = look.appearance;
  const px = (x: number, y: number, w: number, hh: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
  // background glow
  const grd = g.createRadialGradient(16, 14, 2, 16, 16, 20); grd.addColorStop(0, lighten(p.glow, 0.1) + '55'); grd.addColorStop(1, '#00000000');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  // shoulders / outfit
  px(5, 25, 22, 7, '#07060c'); px(6, 26, 20, 6, p.primary); px(6, 26, 20, 1, lighten(p.primary, 0.3)); px(14, 26, 4, 6, p.secondary);
  if (a.accessory === 'scarf' || a.accessory === 'cape') px(9, 24, 14, 3, p.accent);
  // neck + head
  px(13, 21, 6, 5, '#07060c'); px(14, 21, 4, 5, darken(p.skin, 0.15));
  px(9, 8, 14, 15, '#07060c'); px(10, 9, 12, 13, p.skin); px(10, 9, 12, 1, lighten(p.skin, 0.2)); px(21, 10, 1, 11, darken(p.skin, 0.15));
  // eyes
  const eyeC = a.eyeStyle >= 4 ? p.glow : '#1a1426';
  px(12, 15, 2, 2 - (a.eyeStyle % 2), eyeC); px(18, 15, 2, 2 - (a.eyeStyle % 2), eyeC);
  px(15, 19, 2, 1, darken(p.skin, 0.3));
  // hair
  const hs = a.hairStyle % 4;
  px(9, 6, 14, 5, '#07060c'); px(10, 7, 12, 4, p.hair); px(10, 7, 12, 1, lighten(p.hair, 0.3));
  if (hs === 1) { px(9, 10, 2, 8, p.hair); px(21, 10, 2, 8, p.hair); }
  if (hs === 2) { px(12, 11, 4, 2, p.hair); }
  if (hs === 3) { px(8, 9, 2, 12, p.hair); px(22, 9, 2, 12, p.hair); px(20, 4, 4, 4, p.hair); }
  // headwear
  if (a.headwear === 'crown') { px(10, 3, 12, 4, '#07060c'); px(11, 4, 10, 3, '#ffd84a'); px(11, 2, 2, 2, '#ffd84a'); px(15, 1, 2, 3, '#ffd84a'); px(19, 2, 2, 2, '#ffd84a'); }
  if (a.headwear === 'hood') { px(7, 5, 18, 3, p.secondary); px(7, 7, 3, 16, p.secondary); px(22, 7, 3, 16, p.secondary); }
  if (a.headwear === 'hat' || a.headwear === 'strawhat') { px(6, 6, 20, 2, a.headwear === 'strawhat' ? '#e8c060' : p.secondary); px(10, 2, 12, 5, a.headwear === 'strawhat' ? '#e8c060' : p.secondary); }
  if (a.headwear === 'ears') { px(9, 3, 3, 4, p.hair); px(20, 3, 3, 4, p.hair); }
  if (a.headwear === 'leaves') { px(10, 4, 3, 3, '#5fd068'); px(17, 3, 4, 3, '#4f8a3a'); px(14, 4, 2, 2, '#a6e08f'); }
  if (a.headwear === 'halo') { px(11, 2, 10, 1, '#fff6c8'); }
  if (a.accessory === 'mask') px(10, 17, 12, 4, '#2a2a34');
  return c.toDataURL();
}

const SLOT_GLYPH: Record<string, string> = { weapon: 'sword', armor: 'armor', helmet: 'helmet', gloves: 'gloves', boots: 'boots', accessory: 'gem' };

export function mockItemIcon(item: ItemDef): string {
  let glyph = item.icon;
  let col = RARITY_COLORS[item.rarity];
  if (item.kind === 'consumable') { glyph = item.icon === 'scroll' ? 'scroll' : 'potion'; col = item.effect?.mp && !item.effect.hp ? '#3f8cff' : item.id === 'elixir' ? '#d04aff' : item.icon === 'scroll' ? '#e8d8b0' : '#e0434f'; }
  else if (item.kind === 'equip' || item.kind === 'cosmetic') glyph = ['ball', 'sword', 'crown'].includes(item.icon) ? item.icon : SLOT_GLYPH[item.slot ?? ''] ?? 'gem';
  else glyph = item.id.includes('slime') ? 'drop' : 'shard';
  if (item.id.includes('slime')) col = '#6fd4a0';
  if (item.icon === 'ball') col = '#f2f2f2';
  return glyphUrl(glyph, { primary: col });
}

export function mockRankBadge(rank: Rank): string {
  const { c, g } = canvas(16, 16);
  const col = RANK_COLORS[rank];
  const shield = [
    '..############..', '.#aaaaaaaaaaaa#.', '#abbbbbbbbbbbba#', '#abbbbbbbbbbbba#', '#abbbbbbbbbbbba#', '#abbbbbbbbbbbba#', '#abbbbbbbbbbbba#', '#abbbbbbbbbbbba#',
    '#abbbbbbbbbbbba#', '.#abbbbbbbbbba#.', '.#abbbbbbbbbba#.', '..#abbbbbbbba#..', '...#abbbbbba#...', '....#abbbba#....', '.....#abba#.....', '......####......',
  ];
  const map: Record<string, string> = { '#': '#07060c', a: lighten(col, 0.45), b: darken(col, 0.15) };
  shield.forEach((row, y) => row.split('').forEach((ch, x) => { if (map[ch]) { g.fillStyle = map[ch]; g.fillRect(x, y, 1, 1); } }));
  const f = FONT[rank];
  f.forEach((row, y) => row.split('').forEach((b, x) => { if (b === '1') { g.fillStyle = '#07060c'; g.fillRect(6 + x + 1, 4 + y + 1, 1, 1); g.fillStyle = rank === 'S' || rank === 'A' ? '#fffbe8' : '#ffffff'; g.fillRect(6 + x, 4 + y, 1, 1); } }));
  return c.toDataURL();
}

export const mockArt: ArtApi = {
  ensureCharacter: () => '', ensureMob: () => '', ensureNpc: () => '', ensureVisual: () => '',
  buildMap: () => ({ destroy() {}, update() {} }),
  itemIcon: mockItemIcon,
  portrait: (look) => mockPortrait(look),
  rankBadge: (rank) => mockRankBadge(rank),
};
