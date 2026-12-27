// ---------------------------------------------------------------------------
// 32x32 item icons from kind / slot / rarity / tier / name keywords.
// Rarity frame: common slate, uncommon green, rare blue, epic violet,
// legendary gold with an inner glow.
// ---------------------------------------------------------------------------
import type { ItemDef } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from './core/raster';
import { tagRes } from './core/res';

/** Icons are shown in the DOM UI at up to ~64 device px: paint them at 4×. */
const ICON_RES = 4;
import { hexToRgb, mix, ramp, RGB, rgba } from './core/color';
import { hashStr, rng } from './core/rng';
import { Brush, MOTIFS, POTION_TINT, THEMES, themeRgb } from './icon-motifs';
import { foundMotif, foundTheme } from './found-motifs';

const RARITY: Record<string, string> = { common: '#8a93a6', uncommon: '#5ec46a', rare: '#4aa0ff', epic: '#b070ff', legendary: '#ffb030' };
const TIER_METAL: RGB[] = [[150, 120, 90], [176, 186, 204], [150, 200, 230], [240, 196, 80], [210, 120, 255]];

function tierOf(item: ItemDef): number {
  const m = /_t(\d)/.exec(item.id);
  if (m) return Math.max(1, Math.min(5, Number(m[1])));
  return { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 }[item.rarity] ?? 1;
}

const WEAPON_WORDS = ['staff', 'sword', 'fists', 'shuriken', 'bow', 'scythe', 'ball', 'pan', 'claws', 'book', 'hammer'] as const;
type W = typeof WEAPON_WORDS[number];

function weaponOf(item: ItemDef): W {
  const told = item.icon.split(':')[1] as W;
  if (WEAPON_WORDS.includes(told)) return told;
  const s = `${item.id} ${item.name} ${item.icon}`.toLowerCase();
  for (const w of WEAPON_WORDS) if (s.includes(w)) return w;
  if (/blade|katana|saber|dagger/.test(s)) return 'sword';
  if (/wand|rod/.test(s)) return 'staff';
  if (/glove|gauntlet|knuckle/.test(s)) return 'fists';
  if (/tome|grimoire/.test(s)) return 'book';
  return 'sword';
}

export function renderIcon(item: ItemDef): HTMLCanvasElement {
  const S = 32, Q = ICON_RES;
  const r = new Raster(S, S, Q);
  const rar = hexToRgb(RARITY[item.rarity] ?? RARITY.common);
  const tier = tierOf(item);
  const seed = hashStr(item.id + item.name);
  const R = rng(seed);
  const M = (c: RGB | string, o: { spec?: boolean; emissive?: boolean; contrast?: number; alpha?: number } = {}) => r.addMat({ ramp: ramp(c, o.contrast ?? 1), ...o });
  const theme = THEMES[item.id] ?? foundTheme(item) ?? {};
  const metal = M(themeRgb(theme.metal, TIER_METAL[tier - 1]), { spec: true, contrast: 1.25, emissive: theme.glow });
  const m = {
    metal, gold: M(theme.gold ?? '#eab84a', { spec: true }), wood: M(theme.wood ?? '#9a6a3e'), leather: M(theme.leather ?? '#7a4e34'), cloth: M(theme.cloth ?? mix(rar, [120, 100, 120], 0.35)),
    glass: M('#d8ecff', { spec: true, alpha: 0.9 }), white: M('#f2eee4', { contrast: 0.7 }), ink: M('#2a2030'),
    gem: M(theme.gem ?? rar, { spec: true, emissive: tier >= 4 }), red: M('#e04848', { spec: true }), blue: M('#4a7af0', { spec: true }),
    purple: M('#b060f0', { spec: true }), green: M('#5ac060', { spec: true }), paper: M('#ecdcb0'), yellow: M('#f8d040', { spec: true }),
  };
  const s = `${item.id} ${item.name} ${item.icon}`.toLowerCase();
  const raw = { raw: true } as const;

  const motif = MOTIFS[item.id] ?? foundMotif(item);
  if (motif) motif(new Brush(r));
  else if (item.kind === 'consumable') {
    if (/scroll/.test(s)) {
      r.rect(9, 8, 14, 16, m.paper, raw);
      r.capsule(8, 8, 24, 8, 2.2, 2.2, m.paper, raw); r.capsule(8, 24, 24, 24, 2.2, 2.2, m.paper, raw);
      for (let i = 0; i < 3; i++) r.capsule(11.4, 12.6 + i * 3, 20.4 - i * 2, 12.6 + i * 3, 0.42, 0.42, m.ink, { raw: true, line: -1, level: 2 });
      r.ellipse(16, 21, 2, 2, m.red, raw);
    } else {
      const liquid = POTION_TINT[item.id] ? M(POTION_TINT[item.id], { spec: true }) : /mp|mana/.test(s) ? m.blue : /elixir/.test(s) ? m.purple : m.red;
      const big = /_xl$/.test(item.id) ? 1.24 : /_l\b|large|_l$/.test(item.id) ? 1.15 : /_m\b|_m$/.test(item.id) ? 1.0 : 0.88;
      const B = 8 * big, cy = 28 - B;
      r.rect(13, cy - B - 1.6, 6, B * 0.4 + 3.6, m.glass, raw);
      r.ellipse(16, cy, B, B, m.glass, raw);
      // liquid with a meniscus line and a few bubbles
      const ly = cy - B * 0.15;
      r.ellipse(16, cy + 0.4, B - 1.3, B - 1.3, liquid, { raw: true, line: -1, keep: (_x, y) => y > ly });
      r.ellipse(16, ly + 0.3, B - 1.9, 0.9, liquid, { raw: true, line: -1, level: 3.4 });
      r.ellipse(19, cy + B * 0.35, 0.9, 0.9, m.white, { raw: true, line: -1, level: 3, clip: liquid });
      r.ellipse(14.6, cy + B * 0.55, 0.6, 0.6, m.white, { raw: true, line: -1, level: 3, clip: liquid });
      // cork + lip
      r.capsule(12.6, cy - B - 1.2, 19.4, cy - B - 1.2, 1.1, 1.1, m.glass, raw);
      r.rect(13.4, cy - B - 5.2, 5.2, 4, m.wood, raw);
      r.ellipse(16, cy - B - 5.2, 2.6, 0.9, m.wood, { raw: true, line: -1, bias: 0.2 });
      // glass gloss
      r.capsule(16 - B * 0.62, cy - B * 0.1, 16 - B * 0.38, cy - B * 0.58, 0.9, 0.6, m.white, { raw: true, line: -1, level: 4 });
      r.ellipse(16 + B * 0.5, cy + B * 0.45, 0.55, 0.55, m.white, { raw: true, line: -1, level: 4 });
    }
  } else if (item.kind === 'material') {
    if (/ore|ingot|iron|metal/.test(s)) { r.poly([6, 22, 10, 12, 20, 9, 26, 16, 24, 25, 12, 27], m.metal, raw);
      r.poly([10, 12, 20, 9, 17, 17, 8, 19], m.metal, { raw: true, line: -1, clip: m.metal, bias: 0.22 });
      r.poly([26, 16, 24, 25, 12, 27, 17, 17], m.metal, { raw: true, line: -1, clip: m.metal, bias: -0.18 });
      r.poly([17.4, 12.6, 19.4, 6.4, 22.4, 7.4, 21.6, 13.4], m.gem, { raw: true, line: 0 });
      r.poly([21, 14, 24.6, 10.4, 25.6, 12.6, 23, 15.4], m.gem, { raw: true, line: 0 });
      r.capsule(19.6, 8, 20.4, 11, 0.35, 0.3, m.white, { raw: true, line: -1, level: 4 }); }
    else if (/gem|crystal|shard|essence/.test(s)) { r.poly([12, 5, 20, 5, 25.5, 12, 16, 28, 6.5, 12], m.gem, raw);
      r.poly([12, 5, 20, 5, 22, 12, 10, 12], m.gem, { raw: true, line: -1, clip: m.gem, bias: 0.28 });
      r.poly([6.5, 12, 10, 12, 16, 28], m.gem, { raw: true, line: -1, clip: m.gem, bias: 0.1 });
      r.poly([25.5, 12, 22, 12, 16, 28], m.gem, { raw: true, line: -1, clip: m.gem, bias: -0.22 });
      r.capsule(12.4, 7.2, 15, 7.2, 0.6, 0.6, m.white, { raw: true, line: -1, level: 4 }); }
    else if (/wood|log|branch/.test(s)) { r.capsule(6, 22, 24, 10, 4, 4, m.wood, raw); r.ellipse(25, 9.5, 3, 4, m.paper, raw); }
    else if (/leaf|herb|flower|petal/.test(s)) { r.poly([6, 26, 8.4, 16, 14, 8.4, 20, 5, 26, 5.4, 25.4, 12, 22, 20, 14, 25], m.green, raw);
      r.capsule(5, 27, 22, 8.6, 0.5, 0.35, m.green, { raw: true, line: -1, level: 1.2 });
      for (const t of [0.35, 0.55, 0.75]) { const x0 = 5 + 17 * t, y0 = 27 - 18.4 * t; r.capsule(x0, y0, x0 - 3, y0 - 4 + t * 2, 0.3, 0.2, m.green, { raw: true, line: -1, level: 1.4 }); r.capsule(x0, y0, x0 + 4, y0 + 1.6, 0.3, 0.2, m.green, { raw: true, line: -1, level: 1.4 }); } }
    else if (/bone|fang|horn|claw/.test(s)) { r.capsule(8, 24, 24, 8, 2.2, 2.2, m.white, raw); r.ellipse(7, 25, 3, 3, m.white, raw); r.ellipse(25, 7, 3, 3, m.white, raw); }
    else if (/gel|slime|goo/.test(s)) { r.ellipse(16, 20, 10, 7, m.green, raw); r.ellipse(12, 17, 2, 1.4, m.white, { raw: true, level: 4, line: -1 }); }
    else if (/hide|fur|pelt|leather|cloth/.test(s)) { r.poly([5, 10, 12, 6, 22, 7, 27, 12, 24, 24, 15, 27, 7, 22], m.leather, raw); }
    else { r.ellipse(16, 18, 9, 8, m.gem, raw); r.ellipse(13, 15, 2.5, 2, m.white, { raw: true, line: -1, level: 4 }); }
  } else {
    const slot = item.slot ?? (item.kind === 'cosmetic' ? 'helmet' : 'weapon');
    switch (slot) {
      case 'weapon': drawWeaponIcon(r, weaponOf(item), m, R); break;
      case 'armor':
        r.poly([9, 7, 12.6, 5.4, 16, 8, 19.4, 5.4, 23, 7, 24, 15, 23, 27, 9, 27, 8, 15], metal, { raw: true, cx: 16, hw: 8 });
        r.poly([12.6, 5.4, 16, 8, 19.4, 5.4, 18, 10.4, 16, 11, 14, 10.4], m.cloth, { raw: true, line: 0 });
        r.capsule(16, 11.4, 16, 25.6, 0.45, 0.45, metal, { raw: true, line: -1, level: 3.8 });
        r.ellipse(7.6, 9.6, 4.2, 3.6, metal, { raw: true, bias: 0.06 }); r.ellipse(24.4, 9.6, 4.2, 3.6, metal, { raw: true, bias: -0.04 });
        r.capsule(5, 11.6, 10.4, 11.2, 0.5, 0.5, m.gold, { raw: true, line: -1 }); r.capsule(21.6, 11.2, 27, 11.6, 0.5, 0.5, m.gold, { raw: true, line: -1 });
        r.rect(9, 20, 14, 2.4, m.leather, { raw: true, line: 0 }); r.rect(14.6, 19.6, 2.8, 3.2, m.gold, { raw: true, line: 0 });
        r.ellipse(16, 14.4, 1.9, 1.9, m.gem, { raw: true, line: 0 });
        break;
      case 'helmet':
        if (item.kind === 'cosmetic' || /hat|crown|hood/.test(s)) {
          if (/crown/.test(s)) { r.rect(7, 16, 18, 7, m.gold, raw); for (const x of [8, 16, 24]) r.poly([x - 3, 17, x + 3, 17, x, 7], m.gold, raw); r.ellipse(16, 19.5, 2, 2, m.gem, raw); }
          else { r.ellipse(16, 22, 13, 4, m.cloth, raw); r.poly([9, 21, 23, 21, 18, 6, 12, 9], m.cloth, raw); r.rect(9, 18, 14, 2, m.gold, { raw: true, line: -1 }); }
        } else {
          r.capsule(16, 6.4, 9.4, 3.2, 2.2, 1.1, m.red, raw);
          r.capsule(15.4, 6.2, 11, 2.2, 1.3, 0.5, m.red, { raw: true, line: -1, bias: 0.2 });
          r.ellipse(16, 16, 10, 10, metal, { raw: true, keep: (x, y) => y < 22 });
          r.rect(8, 15, 16, 2.5, m.ink, { raw: true, clip: metal, line: -1 });
          r.capsule(16, 7, 16, 14, 0.5, 0.5, metal, { raw: true, line: -1, level: 3.8 });
          r.capsule(6.4, 21.6, 25.6, 21.6, 0.9, 0.9, m.gold, { raw: true, line: -1 });
        }
        break;
      case 'gloves':
        r.ellipse(15, 15, 7, 7, m.leather, raw); r.rect(9, 19, 12, 7, metal, raw);
        for (let i = 0; i < 3; i++) r.capsule(10 + i * 4, 10, 10 + i * 4, 5, 1.6, 1.6, m.leather, raw);
        r.capsule(21, 15, 24, 11, 1.6, 1.6, m.leather, raw);
        break;
      case 'boots':
        r.rect(10, 6, 8, 16, m.leather, raw); r.poly([10, 20, 18, 20, 26, 24, 26, 27, 10, 27], m.leather, raw);
        r.rect(9.4, 5.4, 9.2, 3.4, metal, raw); r.rect(10, 25, 16, 2, m.ink, { raw: true, line: -1 });
        r.ellipse(21, 22.4, 2.4, 1.2, m.leather, { raw: true, line: -1, bias: 0.25 });
        for (let i = 0; i < 3; i++) r.capsule(11, 11.4 + i * 3, 17, 12.4 + i * 3, 0.35, 0.35, m.gold, { raw: true, line: -1 });
        break;
      case 'accessory':
        if (/ring/.test(s) || R() < 0.5) {
          r.ellipse(16, 19, 8, 7.4, m.gold, raw); r.ellipse(16, 19.4, 5.2, 4.6, m.gold, { raw: true, bias: -0.25 }); r.eraseEllipse(16, 19.6, 4.6, 4);
          r.poly([12.6, 11.6, 19.4, 11.6, 18, 14, 14, 14], m.gold, raw);
          r.ellipse(16, 9.4, 3.4, 3.2, m.gem, raw); r.ellipse(15, 8.4, 1.1, 0.8, m.white, { raw: true, line: -1, level: 4 });
        } else {
          for (let i = 0; i <= 8; i++) { const t = i / 8; r.ellipse(7 + t * 9, 3 + t * t * 11, 0.9, 0.9, m.gold, { raw: true, line: -1 }); r.ellipse(25 - t * 9, 3 + t * t * 11, 0.9, 0.9, m.gold, { raw: true, line: -1 }); }
          r.poly([16, 13, 22, 19.4, 16, 28, 10, 19.4], m.gem, raw);
          r.poly([16, 13, 22, 19.4, 16, 20.6, 10, 19.4], m.gem, { raw: true, line: -1, clip: m.gem, bias: 0.25 });
          r.ellipse(16, 13.6, 1.4, 1.2, m.gold, raw);
        }
        break;
    }
  }
  if (!motif) theme.mark?.(new Brush(r));
  const art = r.resolve({ rim: mix(rar, [255, 255, 255], 0.5), rimStrength: 0.35 });
  // rounded gem-cut frame + soft rarity backdrop
  const out = tagRes(makeCanvas(S * Q, S * Q), Q);
  const x = ctx2d(out);
  x.scale(Q, Q);
  const rr = (p: number, rad: number) => { x.beginPath(); x.roundRect(p, p, S - p * 2, S - p * 2, rad); };
  rr(0.5, 5);
  const g = x.createRadialGradient(13, 11, 1, 16, 16, 24);
  g.addColorStop(0, rgba(mix(rar, [40, 32, 54], 0.4), 1)); g.addColorStop(0.65, rgba(mix(rar, [18, 14, 26], 0.78), 1)); g.addColorStop(1, rgba(mix(rar, [10, 8, 16], 0.86), 1));
  x.fillStyle = g; x.fill();
  x.lineWidth = 1; x.strokeStyle = rgba(mix(rar, [10, 8, 14], 0.35), 1); x.stroke();
  rr(1.4, 4.2);
  const sheen = x.createLinearGradient(0, 0, 0, S);
  sheen.addColorStop(0, rgba(mix(rar, [255, 255, 255], 0.45), 0.85)); sheen.addColorStop(0.5, rgba(rar, 0.25)); sheen.addColorStop(1, rgba(mix(rar, [255, 255, 255], 0.2), 0.5));
  x.lineWidth = 0.7; x.strokeStyle = sheen; x.stroke();
  if (item.rarity === 'legendary' || item.rarity === 'epic') {
    const gg = x.createRadialGradient(16, 16, 0, 16, 16, 15);
    gg.addColorStop(0, rgba(rar, 0.5)); gg.addColorStop(1, rgba(rar, 0));
    x.fillStyle = gg; x.fillRect(0, 0, S, S);
  }
  // soft contact shadow under the item
  const sh = x.createRadialGradient(16, 26, 0, 16, 26, 10);
  sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = sh; x.fillRect(4, 20, 24, 12);
  x.drawImage(art, 0, 0, S, S);
  if (item.rarity === 'legendary') {
    // four-point glint
    x.fillStyle = '#fff6d0';
    x.beginPath(); x.moveTo(26, 2.6); x.quadraticCurveTo(26.4, 5.6, 29.4, 6); x.quadraticCurveTo(26.4, 6.4, 26, 9.4); x.quadraticCurveTo(25.6, 6.4, 22.6, 6); x.quadraticCurveTo(25.6, 5.6, 26, 2.6); x.fill();
  }
  return out;
}

function drawWeaponIcon(r: Raster, w: W, m: Record<string, number>, R: () => number) {
  const raw = { raw: true } as const;
  const hi = (x1: number, y1: number, x2: number, y2: number, w0 = 0.5) => r.capsule(x1, y1, x2, y2, w0, w0 * 0.6, m.white, { raw: true, line: -1, level: 4 });
  switch (w) {
    case 'sword': {
      // diagonal blade (tip top-right), fuller, cross-guard with a gem, wrapped grip, pommel
      r.poly([12.4, 21.6, 10.4, 19.6, 23.4, 6.6, 27.6, 4.4, 25.4, 8.6], m.metal, raw);
      r.poly([12.4, 21.6, 25.4, 8.6, 27.6, 4.4, 11.4, 20.6], m.metal, { raw: true, line: -1, clip: m.metal, bias: -0.22 });
      r.capsule(13.4, 18.6, 23.6, 8.4, 0.35, 0.3, m.metal, { raw: true, line: -1, level: 3.9 });
      r.capsule(6.6, 17.4, 14.6, 25.4, 1.5, 1.5, m.gold, raw);
      r.ellipse(10.6, 21.4, 1.6, 1.6, m.gem, { raw: true, line: 0 });
      r.capsule(9.2, 22.8, 5.6, 26.4, 1.25, 1.25, m.leather, raw);
      for (let i = 0; i < 3; i++) r.capsule(8.6 - i * 1.1, 22.4 + i * 1.1 - 0.9, 9.6 - i * 1.1, 23.4 + i * 1.1 - 0.9 + 0.8, 0.25, 0.25, m.ink, { raw: true, line: -1, level: 1.5 });
      r.ellipse(4.6, 27.4, 1.8, 1.8, m.gold, raw);
      break;
    }
    case 'staff':
      r.capsule(6, 27.4, 20.6, 10.6, 1.45, 1.2, m.wood, raw);
      for (const t of [0.3, 0.62]) r.capsule(6 + 14.6 * t - 1.2, 27.4 - 16.8 * t - 1.2, 6 + 14.6 * t + 1.2, 27.4 - 16.8 * t + 1.2, 0.5, 0.5, m.gold, { raw: true, line: -1 });
      r.capsule(18.6, 13, 18.4, 6.4, 0.75, 0.5, m.gold, raw); r.capsule(20.6, 11.4, 27, 9, 0.75, 0.5, m.gold, raw);
      r.ellipse(23, 8, 4.2, 4.2, m.gem, raw);
      r.ellipse(21.8, 6.6, 1.5, 1.1, m.white, { raw: true, line: -1, level: 4 });
      r.capsule(20.6, 11.4, 24, 13.4, 0.7, 0.4, m.gold, raw);
      break;
    case 'bow': {
      // limb arcs from bottom-left to top-right, bulging up-left; straight string
      const P = (t: number): [number, number] => { const a = Math.PI * (1 + t * 0.5); return [25.6 + Math.cos(a) * 20, 25.6 + Math.sin(a) * 20]; };
      const g = r.newGroup();
      for (let i = 0; i < 16; i++) {
        const t0 = i / 16, t1 = (i + 1) / 16;
        const [x0, y0] = P(t0), [x1, y1] = P(t1);
        r.capsule(x0, y0, x1, y1, 0.75 + Math.sin(t0 * Math.PI) * 0.95, 0.75 + Math.sin(t1 * Math.PI) * 0.95, m.wood, { raw: true, g });
      }
      const [ax, ay] = P(0.02), [bx, by] = P(0.98);
      r.capsule(ax, ay, bx, by, 0.32, 0.32, m.white, { raw: true, line: -1, level: 3 });
      const [cx, cy] = P(0.5);
      r.capsule(cx - 1.7, cy + 1.7, cx + 1.7, cy - 1.7, 1.95, 1.95, m.leather, raw);
      r.capsule(cx - 1.8, cy + 1.8, cx - 1.2, cy + 1.2, 0.5, 0.5, m.gold, { raw: true, line: -1 });
      r.capsule(cx + 1.2, cy - 1.2, cx + 1.8, cy - 1.8, 0.5, 0.5, m.gold, { raw: true, line: -1 });
      for (const t of [0, 1]) { const [px, py] = P(t); r.ellipse(px, py, 1.3, 1.3, m.gold, raw); }
      break;
    }
    case 'scythe':
      r.capsule(8, 28, 17, 6.6, 1.3, 1.2, m.wood, raw);
      for (const t of [0.2, 0.75]) r.capsule(8 + 9 * t - 1.2, 28 - 21.4 * t - 0.5, 8 + 9 * t + 1.2, 28 - 21.4 * t + 0.5, 0.5, 0.5, m.leather, { raw: true, line: -1 });
      {
        const pts: number[] = [];
        for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(16 + t * 13, 5.8 - Math.sin(t * Math.PI * 0.9) * 2.8 + t * t * 9); }
        for (let i = 10; i >= 0; i--) { const t = i / 10; pts.push(16 + t * 11.4, 8.6 - Math.sin(t * Math.PI * 0.8) * 1.4 + t * t * 6.4 + t * 2.6); }
        r.poly(pts, m.metal, raw);
        r.capsule(17.4, 5.2, 26, 6.6, 0.35, 0.25, m.white, { raw: true, line: -1, level: 4 });
      }
      r.ellipse(16.6, 6.8, 1.6, 1.6, m.gold, raw);
      break;
    case 'ball':
      r.ellipse(16, 16, 10, 10, m.white, raw);
      {
        const pent = (cx: number, cy: number, s0: number, q: number) => {
          const pts: number[] = [];
          for (let i = 0; i < 5; i++) { const t = q + (i / 5) * Math.PI * 2; pts.push(cx + Math.cos(t) * s0, cy + Math.sin(t) * s0); }
          r.poly(pts, m.ink, { raw: true, line: -1, level: 2, keep: (x, y) => (x - 16) ** 2 + (y - 16) ** 2 < 92 });
        };
        pent(16, 16, 3, -Math.PI / 2);
        for (let i = 0; i < 5; i++) { const q = (i / 5) * Math.PI * 2 + Math.PI / 2; pent(16 + Math.cos(q) * 8.6, 16 + Math.sin(q) * 8.6, 2.8, q); }
      }
      r.ellipse(12, 11.4, 2.6, 1.6, m.white, { raw: true, line: -1, level: 4 });
      break;
    case 'pan':
      r.capsule(5, 27, 12.6, 19.4, 1.5, 1.2, m.wood, raw);
      r.ellipse(19, 13, 9, 9, m.ink, raw); r.ellipse(18.4, 12.4, 6.8, 6.8, m.metal, { raw: true, line: -1, bias: -0.25 });
      r.ellipse(16, 10, 2.4, 1.3, m.metal, { raw: true, line: -1, level: 4 });
      break;
    case 'claws':
      r.rect(6.4, 19.6, 17, 7.6, m.leather, raw);
      r.capsule(6.4, 21.4, 23.4, 21.4, 0.5, 0.5, m.gold, { raw: true, line: -1 });
      for (let i = 0; i < 3; i++) {
        const x0 = 9.4 + i * 5, pts: number[] = [];
        for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(x0 - 1.4 + t * 9 - 1.2 * (1 - t), 20 - t * 16 + t * t * 3 + i * 0.6); }
        for (let k = 6; k >= 0; k--) { const t = k / 6; pts.push(x0 + 1.4 + t * 9 - 1.2 * (1 - t) - t * 0.9, 20 - t * 16 + t * t * 3 + i * 0.6 + t * 0.2); }
        r.poly(pts, m.metal, raw);
      }
      break;
    case 'book':
      r.rect(8.6, 6.6, 16.6, 21.2, m.white, raw);
      r.rect(6.6, 5.4, 16.6, 22, m.cloth, raw);
      r.rect(6.6, 5.4, 2.4, 22, m.gold, { raw: true, line: -1 });
      r.poly([15, 11, 19.6, 16.4, 15, 21.8, 10.4, 16.4], m.gold, { raw: true, line: 0 });
      r.ellipse(15, 16.4, 2.2, 2.2, m.gem, { raw: true, line: 0 });
      r.ellipse(14.3, 15.6, 0.7, 0.6, m.white, { raw: true, line: -1, level: 4 });
      for (const [cx, cy] of [[21.6, 7.6], [21.6, 25.2]]) r.poly([cx - 1.6, cy - 1.6, cx + 1.6, cy - 1.6, cx + 1.6, cy + 1.6], m.gold, { raw: true, line: -1 });
      break;
    case 'hammer':
      r.capsule(6.6, 27.4, 17.6, 13.4, 1.5, 1.3, m.wood, raw);
      r.capsule(6.2, 27.8, 8.6, 25, 1.7, 1.7, m.leather, raw);
      r.poly([11.4, 10.4, 19.6, 2.6, 28.2, 11, 20, 18.8], m.metal, raw);
      r.poly([11.4, 10.4, 19.6, 2.6, 21.2, 4.2, 13, 12], m.metal, { raw: true, line: -1, clip: m.metal, bias: 0.25 });
      r.poly([14.8, 7.2, 16.6, 5.4, 24.8, 14, 23, 15.8], m.gold, { raw: true, line: 0 });
      break;
    case 'shuriken': {
      const pts: number[] = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.3;
        pts.push(16 + Math.cos(a) * 12.4, 16 + Math.sin(a) * 12.4);
        pts.push(16 + Math.cos(a + 0.55) * 4.2, 16 + Math.sin(a + 0.55) * 4.2);
        pts.push(16 + Math.cos(a + Math.PI / 4) * 3.2, 16 + Math.sin(a + Math.PI / 4) * 3.2);
      }
      r.poly(pts, m.metal, raw);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.3;
        r.poly([16 + Math.cos(a) * 12.4, 16 + Math.sin(a) * 12.4, 16 + Math.cos(a + 0.55) * 4.2, 16 + Math.sin(a + 0.55) * 4.2, 16, 16], m.metal, { raw: true, line: -1, clip: m.metal, bias: 0.25 });
      }
      r.ellipse(16, 16, 2.6, 2.6, m.gem, { raw: true, line: 0 }); r.ellipse(16, 16, 1.1, 1.1, m.ink, { raw: true, line: -1, level: 1 });
      break;
    }
    case 'fists':
      r.rect(9, 20, 14, 8, m.cloth, raw);
      r.ellipse(16, 15, 9, 8, m.leather, raw);
      for (let i = 0; i < 4; i++) r.ellipse(10.4 + i * 3.8, 9.6, 2.1, 2.1, m.metal, raw);
      r.capsule(9, 20.4, 23, 20.4, 0.6, 0.6, m.gold, { raw: true, line: -1 });
      r.capsule(22.6, 16, 20, 12.6, 1.8, 1.6, m.leather, raw);
      break;
  }
  void hi; void R;
}
