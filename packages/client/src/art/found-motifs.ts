// ---------------------------------------------------------------------------
// Icons for found gear. There are well over a thousand pieces, so they are
// composed: the variant in the icon key (`weapon:sword:3:fire`) picks a palette
// and an emblem, the tier picks the setting it sits in.
// ---------------------------------------------------------------------------
import type { ItemDef } from '@fate/shared';
import type { Brush, Theme } from './icon-motifs';

type Emblem = (b: Brush, x: number, y: number, s: number) => void;
interface Look { main: string; trim: string; dark: string; emblem: Emblem }

const WHITE = '#fff8ec', INK = '#2a2030', GOLD = '#f0c04a';

const flame = (a: string, c: string): Emblem => (b, x, y, s) => {
  b.poly([x, y - s * 1.2, x + s * 0.5, y - s * 0.3, x + s * 0.9, y - s * 0.5, x + s * 0.8, y + s * 0.6, x, y + s, x - s * 0.8, y + s * 0.6, x - s * 0.8, y - s * 0.2, x - s * 0.3, y - s * 0.1], b.glow(a));
  b.el(x, y + s * 0.45, s * 0.38, s * 0.45, b.glow(c), { line: -1 });
};
const drop = (c: string): Emblem => (b, x, y, s) => { const m = b.shiny(c); b.poly([x, y - s * 1.2, x + s * 0.75, y + s * 0.2, x - s * 0.75, y + s * 0.2], m, { g: 700 }); b.el(x, y + s * 0.25, s * 0.78, s * 0.75, m, { g: 700 }); b.hi(x - s * 0.25, y + s * 0.1, s * 0.2, s * 0.25); };
const flake: Emblem = (b, x, y, s) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI + 0.52, dx = Math.cos(a) * s, dy = Math.sin(a) * s; b.ln(x - dx, y - dy, x + dx, y + dy, b.glow('#e8fbff'), s * 0.15, 4); } b.el(x, y, s * 0.3, s * 0.3, b.glow('#9be8ff')); };
const moon = (c: string): Emblem => (b, x, y, s) => { b.arc(x + s * 0.15, y, s * 0.72, s * 0.8, 0.2, 0.8, s * 0.34, b.glow(c), {}, s * 0.34); };
const cross = (c: string): Emblem => (b, x, y, s) => { const m = b.shiny(c); b.rect(x - s * 0.22, y - s, s * 0.44, s * 2, m); b.rect(x - s * 0.7, y - s * 0.5, s * 1.4, s * 0.42, m); };
const crown: Emblem = (b, x, y, s) => { b.poly([x - s, y + s * 0.7, x - s, y - s * 0.6, x - s * 0.45, y, x, y - s, x + s * 0.45, y, x + s, y - s * 0.6, x + s, y + s * 0.7], b.shiny('#f8cc48')); b.dot(x, y + s * 0.3, s * 0.2, b.shiny('#e04068')); };
const note: Emblem = (b, x, y, s) => { b.el(x - s * 0.5, y + s * 0.65, s * 0.42, s * 0.32, INK); b.el(x + s * 0.55, y + s * 0.45, s * 0.42, s * 0.32, INK); b.ln(x - s * 0.15, y + s * 0.6, x - s * 0.15, y - s * 0.8, INK, s * 0.12); b.ln(x + s * 0.9, y + s * 0.4, x + s * 0.9, y - s, INK, s * 0.12); b.ln(x - s * 0.15, y - s * 0.7, x + s * 0.9, y - s * 0.95, INK, s * 0.24); };
const paw = (c: string): Emblem => (b, x, y, s) => { b.el(x, y + s * 0.4, s * 0.62, s * 0.5, c); for (const [dx, dy] of [[-0.75, -0.1], [-0.28, -0.65], [0.28, -0.65], [0.75, -0.1]]) b.el(x + s * dx, y + s * dy, s * 0.24, s * 0.3, c); };
const skull: Emblem = (b, x, y, s) => { b.el(x, y - s * 0.15, s * 0.85, s * 0.8, WHITE); b.rect(x - s * 0.42, y + s * 0.3, s * 0.84, s * 0.6, WHITE); for (const d of [-0.36, 0.36]) b.dot(x + s * d, y - s * 0.05, s * 0.24, INK); };
const heart: Emblem = (b, x, y, s) => { const h = b.shiny('#ff4a7c'); b.el(x - s * 0.42, y - s * 0.3, s * 0.52, s * 0.52, h, { g: 720 }); b.el(x + s * 0.42, y - s * 0.3, s * 0.52, s * 0.52, h, { g: 720 }); b.poly([x - s * 0.9, y - s * 0.1, x + s * 0.9, y - s * 0.1, x, y + s], h, { g: 720 }); b.hi(x - s * 0.5, y - s * 0.45, s * 0.18, s * 0.14); };
const football: Emblem = (b, x, y, s) => { b.el(x, y, s * 0.95, s * 0.95, '#f6f4ee'); b.star(x, y, s * 0.42, s * 0.36, INK, 5, -0.25, { line: -1 }); for (let i = 0; i < 5; i++) { const a = (i / 5 - 0.25) * Math.PI * 2; b.ln(x + Math.cos(a) * s * 0.4, y + Math.sin(a) * s * 0.4, x + Math.cos(a) * s * 0.85, y + Math.sin(a) * s * 0.85, INK, s * 0.08); } };
const anchor: Emblem = (b, x, y, s) => { const m = b.shiny('#dce8f4'); b.arc(x, y - s * 0.75, s * 0.24, s * 0.24, 0, 1, s * 0.12, m); b.cap(x, y - s * 0.5, x, y + s * 0.8, s * 0.14, s * 0.14, m); b.arc(x, y + s * 0.1, s * 0.78, s * 0.75, 0.02, 0.48, s * 0.16, m); b.cap(x - s * 0.45, y - s * 0.25, x + s * 0.45, y - s * 0.25, s * 0.12, s * 0.12, m); };
const shuriken: Emblem = (b, x, y, s) => { b.star(x, y, s * 1.1, s * 0.34, b.shiny('#ccd6e6'), 4, 0.08); b.dot(x, y, s * 0.2, INK); };
const eye = (c: string): Emblem => (b, x, y, s) => { b.poly([x - s, y, x - s * 0.4, y - s * 0.6, x + s * 0.4, y - s * 0.6, x + s, y, x + s * 0.4, y + s * 0.6, x - s * 0.4, y + s * 0.6], WHITE); b.el(x, y, s * 0.42, s * 0.5, b.glow(c)); b.el(x, y, s * 0.12, s * 0.4, INK, { line: -1 }); };
const sword: Emblem = (b, x, y, s) => { b.poly([x - s * 0.18, y + s * 0.4, x - s * 0.18, y - s * 0.75, x, y - s * 1.1, x + s * 0.18, y - s * 0.75, x + s * 0.18, y + s * 0.4], b.shiny('#dfe6f2')); b.cap(x - s * 0.55, y + s * 0.45, x + s * 0.55, y + s * 0.45, s * 0.13, s * 0.13, b.shiny(GOLD)); b.cap(x, y + s * 0.55, x, y + s, s * 0.13, s * 0.13, '#7a4e34'); };
const book: Emblem = (b, x, y, s) => { b.poly([x, y - s * 0.5, x + s, y - s * 0.75, x + s, y + s * 0.6, x, y + s * 0.85], WHITE); b.poly([x, y - s * 0.5, x - s, y - s * 0.75, x - s, y + s * 0.6, x, y + s * 0.85], '#e8dcc0'); for (const k of [-0.2, 0.1, 0.4]) { b.ln(x + s * 0.2, y + s * k - s * 0.1, x + s * 0.8, y + s * k - s * 0.25, INK, s * 0.06, 2); b.ln(x - s * 0.2, y + s * k - s * 0.1, x - s * 0.8, y + s * k - s * 0.25, INK, s * 0.06, 2); } };
const chip: Emblem = (b, x, y, s) => { for (const k of [-0.5, 0, 0.5]) { b.ln(x - s, y + s * k, x + s, y + s * k, GOLD, s * 0.1); b.ln(x + s * k, y - s, x + s * k, y + s, GOLD, s * 0.1); } b.rect(x - s * 0.68, y - s * 0.68, s * 1.36, s * 1.36, '#2f5a58'); b.dot(x, y, s * 0.26, b.glow('#7affc8')); };
const mask: Emblem = (b, x, y, s) => { b.poly([x - s, y - s * 0.55, x, y - s * 0.3, x + s, y - s * 0.55, x + s * 0.75, y + s * 0.4, x + s * 0.2, y + s * 0.15, x - s * 0.2, y + s * 0.15, x - s * 0.75, y + s * 0.4], b.shiny('#e83848')); for (const d of [-0.45, 0.45]) b.el(x + s * d, y - s * 0.08, s * 0.24, s * 0.14, WHITE, { line: -1, level: 4 }); };
const wing: Emblem = (b, x, y, s) => { for (const d of [1, -1]) for (const [k, l] of [[-0.55, 1.15], [-0.1, 0.95], [0.35, 0.7]]) b.leaf(x + d * s * 0.1, y + s * 0.35, x + d * s * l, y + s * k, s * 0.2, WHITE, '#a8c4d8'); };
const cards: Emblem = (b, x, y, s) => { b.poly([x - s * 0.9, y - s * 0.5, x - s * 0.1, y - s * 0.85, x + s * 0.4, y + s * 0.5, x - s * 0.4, y + s * 0.85], '#e8dcf4'); b.poly([x - s * 0.1, y - s * 0.75, x + s * 0.75, y - s * 0.55, x + s * 0.45, y + s * 0.9, x - s * 0.4, y + s * 0.7], WHITE); b.gem(x + s * 0.18, y + s * 0.05, s * 0.28, s * 0.4, b.shiny('#e03850')); };
const pot: Emblem = (b, x, y, s) => { b.el(x, y - s * 0.4, s * 0.55, s * 0.5, WHITE, { g: 740 }); b.el(x - s * 0.5, y - s * 0.2, s * 0.4, s * 0.4, WHITE, { g: 740 }); b.el(x + s * 0.5, y - s * 0.2, s * 0.4, s * 0.4, WHITE, { g: 740 }); b.rect(x - s * 0.55, y, s * 1.1, s * 0.75, '#f0e8dc'); b.ln(x - s * 0.5, y + s * 0.55, x + s * 0.5, y + s * 0.55, '#d06038', s * 0.1); };
const hammer: Emblem = (b, x, y, s) => { b.cap(x - s * 0.6, y + s * 0.8, x + s * 0.2, y - s * 0.2, s * 0.15, s * 0.13, '#9a6a3e'); b.poly([x - s * 0.5, y - s * 0.4, x + s * 0.15, y - s, x + s * 0.95, y - s * 0.1, x + s * 0.3, y + s * 0.5], b.shiny('#c4ccd8')); };
const fist: Emblem = (b, x, y, s) => { b.el(x, y + s * 0.15, s * 0.8, s * 0.7, '#e8b088'); for (let i = 0; i < 4; i++) b.el(x - s * 0.6 + i * s * 0.4, y - s * 0.4, s * 0.24, s * 0.3, '#f0bc94'); b.ln(x - s * 0.7, y + s * 0.6, x + s * 0.7, y + s * 0.6, WHITE, s * 0.2); };
const swirl = (c: string): Emblem => (b, x, y, s) => { b.arc(x, y, s * 0.85, s * 0.8, 0.1, 0.85, s * 0.16, b.glow(c), { line: 0 }, s * 0.05); b.arc(x, y, s * 0.4, s * 0.38, 0.5, 1.3, s * 0.14, b.glow(c), { line: 0 }, s * 0.05); };
const person: Emblem = (b, x, y, s) => { b.el(x, y - s * 0.4, s * 0.42, s * 0.42, '#f0c8a0'); b.el(x, y + s * 0.8, s * 0.8, s * 0.62, '#4a80c0', { keep: (_x, py) => py < y + s * 0.85 }); };
const mountain: Emblem = (b, x, y, s) => { b.poly([x - s, y + s * 0.7, x - s * 0.1, y - s * 0.9, x + s, y + s * 0.7], '#a87848'); b.poly([x - s * 0.4, y - s * 0.32, x - s * 0.1, y - s * 0.9, x + s * 0.28, y - s * 0.3, x, y - s * 0.12], WHITE, { line: -1 }); };
const star = (c: string, n = 5): Emblem => (b, x, y, s) => b.facetStar(x, y, s * 1.1, s * 0.45, b.shiny(c), n);
const gemE = (c: string): Emblem => (b, x, y, s) => b.gem(x, y, s * 0.9, s, b.shiny(c));
const leafE: Emblem = (b, x, y, s) => { b.leaf(x - s * 0.6, y + s * 0.9, x + s * 0.7, y - s * 0.9, s * 0.55, b.m('#5fd068'), '#2f7a3c'); };
const boltE: Emblem = (b, x, y, s) => b.bolt(x, y, s * 1.1, b.glow('#ffe64a'));
const gearE: Emblem = (b, x, y, s) => b.gear(x, y, s, b.shiny('#c8a060'), 8, 0.3);
const flowerE: Emblem = (b, x, y, s) => b.flower(x, y, s * 0.9, '#ff90b8');
const glitchE: Emblem = (b, x, y, s) => { for (const [dx, dy, c] of [[-0.8, -0.8, '#ff3ad0'], [0, -0.8, INK], [-0.8, 0, INK], [0, 0, '#ff3ad0']] as const) b.rect(x + s * dx, y + s * dy, s * 0.8, s * 0.8, b.glow(c), { line: 0 }); };

const L = (main: string, trim: string, dark: string, emblem: Emblem): Look => ({ main, trim, dark, emblem });
/** Every variant an icon key can name: elements, callings, and what charms are about. */
export const FOUND_LOOKS: Record<string, Look> = {
  // elements
  fire: L('#f0562c', '#ffc04a', '#6a2418', flame('#ff6a2a', '#ffe27a')), water: L('#3a8ce8', '#a8e4ff', '#1c3c78', drop('#4ab0ff')),
  earth: L('#a87848', '#e0c088', '#5a3c24', mountain), wind: L('#7fe0b8', '#f0fff4', '#2c7060', swirl('#c8fff0')),
  lightning: L('#e8c838', '#fff8b0', '#4a4090', boltE), ice: L('#a0e4ff', '#f4fdff', '#3c78a8', flake),
  light: L('#fff0b0', '#ffd860', '#c89838', star('#ffe88a', 8)), dark: L('#5c4090', '#b890f0', '#241838', moon('#c8a0ff')),
  nature: L('#58b858', '#d8f090', '#285c30', leafE), void: L('#7a28b8', '#f06aff', '#1c0c34', eye('#e04aff')),
  metal: L('#b8c4d4', '#f4f8ff', '#586478', gearE), spirit: L('#f0a0d8', '#fff0fc', '#7a4888', flame('#ffb0e8', '#ffffff')),
  // callings
  celestial: L('#f8f0d8', '#f0c04a', '#b0905c', star('#ffe070', 8)), mage: L('#4a50c8', '#f0d060', '#282a70', star('#ffe88a')),
  reaper: L('#3c3848', '#a8b8b0', '#1c1824', skull), brawler: L('#d84838', '#f4e4d0', '#742418', fist),
  knight: L('#c4d0e4', '#e0b848', '#3c5490', sword), pirate: L('#8c3038', '#e8c058', '#302028', anchor),
  ninja: L('#3a4260', '#d04858', '#1c2034', shuriken), trickster: L('#a038a8', '#f0d040', '#2c7858', cards),
  beast: L('#a87040', '#f0dcb0', '#54341c', paw('#fff0d8')), summoner: L('#3c8078', '#a8f0d8', '#203c48', eye('#5affc8')),
  monk: L('#e88830', '#f8e0a0', '#8c3c1c', swirl('#fff0b0')), striker: L('#3090e0', '#ffffff', '#1c4080', football),
  sage: L('#5c7ca8', '#f0e4c0', '#2c4058', book), chef: L('#f4f0e8', '#e06848', '#a8a098', pot),
  ranger: L('#4c8848', '#e0c070', '#2c4c30', leafE), warlord: L('#80342c', '#c8a050', '#381818', hammer),
  ordinary: L('#8ca0b8', '#f0c890', '#5c4c40', person), glitch: L('#e040c8', '#40f0e0', '#241830', glitchE),
  artisan: L('#c88848', '#a8c8d0', '#5c3c28', gearE), bard: L('#c84878', '#f8d878', '#582048', note),
  // what charms are about
  sport: L('#3fae5a', '#ffffff', '#1c5c30', football), sea: L('#2f8ad0', '#c8f0f8', '#184878', anchor), music: L('#e070b0', '#fff0c0', '#743060', note),
  royal: L('#c83858', '#f8d060', '#5c1830', crown), sky: L('#4448a8', '#c8d0ff', '#1c1c54', moon('#fff0a8')), beastlike: L('#c08040', '#f8e4c0', '#5c381c', paw('#5c381c')),
  bird: L('#70c8e8', '#ffffff', '#2c6c88', wing), japan: L('#d04858', '#fff4e8', '#5c1c28', shuriken), dragon: L('#e05030', '#f8c040', '#5c1c14', eye('#ffa020')),
  food: L('#f09848', '#fff0d0', '#844018', pot), wisdom: L('#5878c8', '#f0e4c0', '#28386c', book), holy: L('#f4e8a8', '#ffffff', '#a88838', cross('#ffd860')),
  undead: L('#8a58b8', '#d8f0c0', '#38204c', skull), heart: L('#f8a8c0', '#ffffff', '#a83c60', heart), machine: L('#78a0a8', '#d8f4f0', '#2c484c', chip),
  hero: L('#3858c0', '#f8d048', '#182c68', mask), wild: L('#58a848', '#e8f0a0', '#28542c', leafE), treasure: L('#f0c848', '#fffbe0', '#8c641c', gemE('#5ae0ff')),
  swift: L('#48c8b8', '#ffffff', '#1c645c', boltE), magic: L('#a060e0', '#ffd8ff', '#40206c', star('#ff9af0', 4)), luck: L('#40b070', '#ffffff', '#1c5838', cards),
  war: L('#a84838', '#e8d0a0', '#481c18', sword), namesake: L('#d8a878', '#fff4dc', '#78502c', person), love: L('#f06890', '#ffffff', '#802848', flowerE),
};
/** One word is both a calling and a subject. */
const lookKey = (item: ItemDef, v: string) => (item.slot === 'accessory' && v === 'beast' ? 'beastlike' : v);

function lookOf(item: ItemDef): { look: Look; tier: number } | null {
  if (item.kind !== 'equip') return null;
  const [, , tier, v] = item.icon.split(':');
  const look = v ? FOUND_LOOKS[lookKey(item, v)] : undefined;
  return look ? { look, tier: Number(tier) || 1 } : null;
}

/** Palette and emblem for a found weapon or piece of armour. */
export function foundTheme(item: ItemDef): Theme | undefined {
  const f = lookOf(item);
  if (!f || item.slot === 'accessory') return undefined;
  const { look, tier } = f;
  const at = { weapon: null, helmet: [16, 11.4, 2.7], armor: [16, 15.4, 3.1], gloves: [15.4, 15.4, 3], boots: [14, 13.6, 2.5] }[item.slot!] as [number, number, number] | null;
  const kind = item.icon.split(':')[1];
  const spot = at ?? ({ staff: [23, 8, 2.9], book: [15, 16.4, 3.6], ball: [16, 16, 4.4], pan: [18.6, 12.6, 3.9], hammer: [19.8, 10.6, 3.2], shuriken: [16, 16, 2.7], fists: [16, 15.6, 3.2], claws: [15, 23.4, 2.2], sword: [10.6, 21.4, 2.1], bow: [11.6, 11.6, 2.1], scythe: [16.6, 7, 2.2] } as Record<string, [number, number, number]>)[kind];
  return {
    metal: tier >= 3 || item.slot !== 'weapon' ? look.main : undefined, cloth: look.main, gem: look.trim, gold: look.trim, leather: look.dark, wood: look.dark,
    glow: tier === 5 && item.slot === 'weapon',
    mark: (b) => {
      if (spot) look.emblem(b, ...spot);
      if (tier >= 4) for (const [x, y] of tier === 5 ? [[5.4, 6], [26.4, 25], [6, 15]] : [[5.4, 6], [26.4, 25]]) b.star(x, y, 1.7, 0.45, b.glow(look.trim), 4, 0, { line: -1 });
    },
  };
}

/** A whole drawing for a found charm: the subject, set in a finer frame each tier. */
export function foundMotif(item: ItemDef): ((b: Brush) => void) | undefined {
  const f = lookOf(item);
  if (!f || item.slot !== 'accessory') return undefined;
  const { look, tier } = f;
  return (b) => {
    const trim = b.shiny(look.trim), main = b.m(look.main, { spec: true });
    switch (tier) {
      case 1: // a painted disc on a cord
        b.chain(look.dark, 16, 11, 9); b.el(16, 18.6, 7.4, 7.4, '#b08a5c'); b.el(16, 18.6, 5.8, 5.8, main, { line: 0 }); look.emblem(b, 16, 18.6, 4); break;
      case 2: // a ring with a round setting
        b.band(b.shiny('#c4cede'), 1.7, 21, 7, 6); b.el(16, 11.6, 6.8, 6.8, b.shiny('#c4cede')); b.el(16, 11.6, 5.2, 5.2, main, { line: 0 }); look.emblem(b, 16, 11.6, 3.7); break;
      case 3: // a gold amulet with four stones
        b.chain(b.shiny(GOLD), 16, 9, 9); b.el(16, 18.4, 8.6, 8.6, b.shiny(GOLD)); b.el(16, 18.4, 6.4, 6.4, main, { line: 0 });
        for (const [x, y] of [[16, 10.4], [24, 18.4], [16, 26.4], [8, 18.4]]) b.dot(x, y, 1.1, trim); look.emblem(b, 16, 18.4, 4.6); break;
      case 4: // a pointed talisman
        b.star(16, 16.4, 12, 7.6, b.shiny(look.trim), 8, 0.0625); b.el(16, 16.4, 7.4, 7.4, b.shiny(GOLD)); b.el(16, 16.4, 6, 6, main, { line: 0 }); look.emblem(b, 16, 16.4, 4.5); break;
      default: // a burning heartstone
        b.star(16, 16, 13, 6.6, b.glow(look.trim), 12, 0, {}); b.poly([16, 4.6, 24.4, 10.4, 24.4, 21.6, 16, 27.4, 7.6, 21.6, 7.6, 10.4], b.shiny(GOLD));
        b.poly([16, 7, 22.6, 11.4, 22.6, 20.6, 16, 25, 9.4, 20.6, 9.4, 11.4], main, { line: 0 }); look.emblem(b, 16, 16, 5.4); break;
    }
  };
}
