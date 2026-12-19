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
  const metal = M(TIER_METAL[tier - 1], { spec: true, contrast: 1.25 });
  const m = {
    metal, gold: M('#eab84a', { spec: true }), wood: M('#9a6a3e'), leather: M('#7a4e34'), cloth: M(mix(rar, [120, 100, 120], 0.35)),
    glass: M('#d8ecff', { spec: true, alpha: 0.9 }), white: M('#f2eee4', { contrast: 0.7 }), ink: M('#2a2030'),
    gem: M(rar, { spec: true, emissive: tier >= 4 }), red: M('#e04848', { spec: true }), blue: M('#4a7af0', { spec: true }),
    purple: M('#b060f0', { spec: true }), green: M('#5ac060', { spec: true }), paper: M('#ecdcb0'), yellow: M('#f8d040', { spec: true }),
  };
  const s = `${item.id} ${item.name} ${item.icon}`.toLowerCase();
  const raw = { raw: true } as const;

  if (item.kind === 'consumable') {
    if (/scroll/.test(s)) {
      r.rect(9, 8, 14, 16, m.paper, raw);
      r.capsule(8, 8, 24, 8, 2.2, 2.2, m.paper, raw); r.capsule(8, 24, 24, 24, 2.2, 2.2, m.paper, raw);
      for (let i = 0; i < 3; i++) r.line(11, 12 + i * 3, 21 - i * 2, 12 + i * 3, m.ink, 1, raw);
      r.ellipse(16, 21, 2, 2, m.red, raw);
    } else {
      const liquid = /mp|mana/.test(s) ? m.blue : /elixir/.test(s) ? m.purple : m.red;
      const big = /_l\b|large|_l$/.test(item.id) ? 1.15 : /_m\b|_m$/.test(item.id) ? 1.0 : 0.88;
      r.ellipse(16, 20, 8 * big, 8 * big, m.glass, raw);
      r.ellipse(16, 21.5, 6.6 * big, 5.6 * big, liquid, { raw: true, line: -1 });
      r.rect(13, 7, 6, 7, m.glass, raw);
      r.rect(12, 5, 8, 3, m.wood, raw);
      r.px(12, 17, m.white, 4, raw); r.px(12, 18, m.white, 3, raw);
    }
  } else if (item.kind === 'material') {
    if (/ore|ingot|iron|metal/.test(s)) { r.poly([6, 22, 10, 12, 20, 9, 26, 16, 24, 25, 12, 27], m.metal, raw); r.px(14, 14, m.white, 4, raw); }
    else if (/gem|crystal|shard|essence/.test(s)) { r.poly([16, 4, 25, 14, 16, 28, 7, 14], m.gem, raw); r.line(16, 4, 16, 28, m.gem, 3, raw); r.line(7, 14, 25, 14, m.gem, 2, raw); }
    else if (/wood|log|branch/.test(s)) { r.capsule(6, 22, 24, 10, 4, 4, m.wood, raw); r.ellipse(25, 9.5, 3, 4, m.paper, raw); }
    else if (/leaf|herb|flower|petal/.test(s)) { r.poly([6, 26, 10, 12, 20, 5, 26, 8, 22, 20, 12, 25], m.green, raw); r.line(7, 25, 22, 9, m.green, 1, raw); }
    else if (/bone|fang|horn|claw/.test(s)) { r.capsule(8, 24, 24, 8, 2.2, 2.2, m.white, raw); r.ellipse(7, 25, 3, 3, m.white, raw); r.ellipse(25, 7, 3, 3, m.white, raw); }
    else if (/gel|slime|goo/.test(s)) { r.ellipse(16, 20, 10, 7, m.green, raw); r.ellipse(12, 17, 2, 1.4, m.white, { raw: true, level: 4, line: -1 }); }
    else if (/hide|fur|pelt|leather|cloth/.test(s)) { r.poly([5, 10, 12, 6, 22, 7, 27, 12, 24, 24, 15, 27, 7, 22], m.leather, raw); }
    else { r.ellipse(16, 18, 9, 8, m.gem, raw); r.ellipse(13, 15, 2.5, 2, m.white, { raw: true, line: -1, level: 4 }); }
  } else {
    const slot = item.slot ?? (item.kind === 'cosmetic' ? 'helmet' : 'weapon');
    switch (slot) {
      case 'weapon': drawWeaponIcon(r, weaponOf(item), m, R); break;
      case 'armor':
        r.poly([7, 7, 12, 5, 16, 8, 20, 5, 25, 7, 26, 14, 23, 15, 23, 27, 9, 27, 9, 15, 6, 14], metal, raw);
        r.line(16, 9, 16, 26, metal, 4, raw); r.rect(9, 20, 14, 2, m.leather, { raw: true, line: 0 });
        r.ellipse(16, 13, 1.8, 1.8, m.gem, raw);
        break;
      case 'helmet':
        if (item.kind === 'cosmetic' || /hat|crown|hood/.test(s)) {
          if (/crown/.test(s)) { r.rect(7, 16, 18, 7, m.gold, raw); for (const x of [8, 16, 24]) r.poly([x - 3, 17, x + 3, 17, x, 7], m.gold, raw); r.ellipse(16, 19.5, 2, 2, m.gem, raw); }
          else { r.ellipse(16, 22, 13, 4, m.cloth, raw); r.poly([9, 21, 23, 21, 18, 6, 12, 9], m.cloth, raw); r.rect(9, 18, 14, 2, m.gold, { raw: true, line: -1 }); }
        } else {
          r.ellipse(16, 16, 10, 10, metal, { raw: true, keep: (x, y) => y < 22 });
          r.rect(8, 15, 16, 2.5, m.ink, { raw: true, clip: metal, line: -1 });
          r.capsule(16, 6, 9, 3, 2, 1, m.red, raw);
        }
        break;
      case 'gloves':
        r.ellipse(15, 15, 7, 7, m.leather, raw); r.rect(9, 19, 12, 7, metal, raw);
        for (let i = 0; i < 3; i++) r.capsule(10 + i * 4, 10, 10 + i * 4, 5, 1.6, 1.6, m.leather, raw);
        r.capsule(21, 15, 24, 11, 1.6, 1.6, m.leather, raw);
        break;
      case 'boots':
        r.rect(10, 6, 8, 16, m.leather, raw); r.poly([10, 20, 18, 20, 26, 24, 26, 27, 10, 27], m.leather, raw);
        r.rect(10, 6, 8, 3, metal, raw); r.rect(10, 25, 16, 2, m.ink, { raw: true, line: -1 });
        break;
      case 'accessory':
        if (/ring/.test(s) || R() < 0.5) { r.ellipse(16, 18, 8, 8, m.gold, raw); r.ellipse(16, 18, 5, 5, m.gold, { raw: true }); r.eraseEllipse(16, 18, 4.5, 4.5); r.ellipse(16, 10, 3.2, 3.2, m.gem, raw); }
        else { r.line(8, 4, 16, 16, m.gold, 3, raw); r.line(24, 4, 16, 16, m.gold, 3, raw); r.poly([16, 14, 22, 20, 16, 28, 10, 20], m.gem, raw); }
        break;
    }
  }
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
  switch (w) {
    case 'sword':
      r.poly([22, 5, 27, 5, 27, 10, 12, 23, 9, 20], m.metal, raw); r.line(24, 8, 11, 21, m.metal, 4, raw);
      r.capsule(6, 17, 14, 25, 1.6, 1.6, m.gold, raw); r.capsule(9, 22, 5, 26, 1.3, 1.3, m.leather, raw); r.ellipse(4.5, 27, 1.6, 1.6, m.gold, raw);
      break;
    case 'staff':
      r.capsule(6, 27, 21, 10, 1.4, 1.4, m.wood, raw); r.ellipse(23, 8, 4, 4, m.gem, raw); r.ellipse(22, 7, 1.4, 1.4, m.white, { raw: true, line: -1, level: 4 });
      r.capsule(19, 12, 26, 5, 0.8, 0.8, m.gold, raw);
      break;
    case 'bow':
      for (let i = 0; i <= 10; i++) { const t = i / 10, a = -Math.PI * 0.8 + t * Math.PI * 0.6; r.ellipse(26 + Math.cos(a) * 20, 26 + Math.sin(a) * 20, 1.6, 1.6, m.wood, raw); }
      r.line(7, 18, 18, 7, m.white, 3, raw);
      break;
    case 'scythe':
      r.capsule(8, 28, 18, 6, 1.3, 1.3, m.wood, raw);
      r.poly([18, 5, 26, 6, 29, 12, 27, 13, 24, 9, 17, 8], m.metal, raw);
      break;
    case 'ball':
      r.ellipse(16, 16, 10, 10, m.white, raw);
      for (const [a, b] of [[16, 16], [10, 11], [22, 11], [11, 22], [21, 22]]) r.ellipse(a, b, 2.2, 2.2, m.ink, { raw: true, line: -1 });
      break;
    case 'pan':
      r.capsule(5, 27, 13, 19, 1.4, 1.2, m.ink, raw); r.ellipse(19, 13, 9, 9, m.ink, raw); r.ellipse(18, 12, 6.5, 6.5, m.metal, { raw: true, line: -1, bias: -0.2 });
      break;
    case 'claws':
      for (let i = 0; i < 3; i++) r.capsule(10 + i * 4, 22, 18 + i * 4, 4 + i, 1.1, 0.4, m.metal, raw);
      r.rect(7, 20, 16, 7, m.leather, raw);
      break;
    case 'book':
      r.rect(7, 6, 18, 22, m.cloth, raw); r.rect(22, 7, 3, 20, m.white, { raw: true, line: -1 }); r.ellipse(15, 16, 4, 4, m.gem, raw);
      r.rect(7, 6, 2, 22, m.gold, { raw: true, line: -1 });
      break;
    case 'hammer':
      r.capsule(7, 27, 18, 13, 1.5, 1.5, m.wood, raw);
      r.poly([13, 9, 21, 3, 28, 10, 20, 17], m.metal, raw);
      break;
    case 'shuriken': {
      const pts: number[] = [];
      for (let i = 0; i < 8; i++) { const rr = i % 2 ? 3.5 : 12; const a = (i / 8) * Math.PI * 2 + 0.3; pts.push(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr); }
      r.poly(pts, m.metal, raw); r.ellipse(16, 16, 2, 2, m.ink, { raw: true, line: -1 });
      break;
    }
    case 'fists':
      r.ellipse(16, 15, 9, 8, m.leather, raw); r.rect(9, 20, 14, 8, m.cloth, raw);
      for (let i = 0; i < 4; i++) r.ellipse(10 + i * 4, 10, 2, 2, m.metal, raw);
      break;
  }
  void R;
}
