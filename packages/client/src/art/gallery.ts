// Visual QA gallery for the procedural art (open /art-gallery.html).
import type { Appearance, Palette } from '@fate/shared';
import type { MobDef } from '@fate/shared';
import { buildCharacterSheet, frameRect, LookInput, ANIM_ORDER } from './character/sheet';
import { buildMobSheet, MOB_ANIMS, MobShape } from './mobs';
import type { Biome, MapDef } from '@fate/shared';
import { renderMapPreview } from './map/preview';
import type { ItemDef, Rank, VisualBase } from '@fate/shared';
import { buildVisualSheet, VISUAL_BASES } from './visuals';
import { renderIcon } from './icons';
import { renderBadge } from './badge';
import { renderPortrait } from './portrait';
import { renderAuraSheet, AURA_W, AURA_H } from './aura';
import { art } from './index';
import { npcLook } from './npc';
import Phaser from 'phaser';
import { resOf } from './core/res';

const root = document.getElementById('root')!;

function section(title: string): HTMLDivElement {
  const h = document.createElement('h2'); h.textContent = title; root.appendChild(h);
  const row = document.createElement('div'); row.className = 'row'; root.appendChild(row);
  return row;
}
function card(row: HTMLElement, el: HTMLElement, label: string) {
  const c = document.createElement('div'); c.className = 'card';
  c.appendChild(el);
  const l = document.createElement('div'); l.className = 'lbl'; l.textContent = label; c.appendChild(l);
  row.appendChild(c);
}
function scaled(src: HTMLCanvasElement, s: number, cls = ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const k = resOf(src);
  c.width = Math.round(src.width / k * s); c.height = Math.round(src.height / k * s); c.className = cls;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

const A = (o: Partial<Appearance>): Appearance => ({
  bodyType: 'average', hairStyle: 0, eyeStyle: 0, outfit: 'jacket', headwear: 'none', accessory: 'none', weapon: 'none', auraStyle: 'none', ...o,
});
const PAL = (o: Partial<Palette>): Palette => ({ primary: '#3a5a9a', secondary: '#2a2a3a', accent: '#e0a030', skin: '#f2c9a0', hair: '#3a2a20', glow: '#80d0ff', ...o });

export const SAMPLES: { name: string; look: LookInput }[] = [
  { name: 'Naruko — wind ninja (S)', look: { appearance: A({ bodyType: 'slim', hairStyle: 1, eyeStyle: 1, outfit: 'jacket', headwear: 'headband', accessory: 'scarf', weapon: 'shuriken', auraStyle: 'electric' }), palette: PAL({ primary: '#f07820', secondary: '#283048', accent: '#3050a0', hair: '#f8d040', glow: '#6fe0b0', skin: '#f6d0a8' }), elements: ['wind'], rank: 'S', rankPower: 80 } },
  { name: 'Luffo — straw-hat pirate (A)', look: { appearance: A({ hairStyle: 5, eyeStyle: 0, outfit: 'vest', headwear: 'strawhat', accessory: 'none', weapon: 'fists' }), palette: PAL({ primary: '#d02a30', secondary: '#3060b0', accent: '#f0c040', hair: '#1e1a22', skin: '#f0c090', glow: '#ff9a40' }), elements: ['fire'], rank: 'A', rankPower: 60 } },
  { name: 'Messo — football striker (S)', look: { appearance: A({ bodyType: 'small', hairStyle: 10, eyeStyle: 3, outfit: 'jersey', weapon: 'ball', auraStyle: 'sparks' }), palette: PAL({ primary: '#6ab0ff', secondary: '#f4f4f8', accent: '#1e2a60', hair: '#4a3020', skin: '#e8b890', glow: '#ffe060' }), elements: ['wind'], rank: 'S', rankPower: 90 } },
  { name: 'Tree — nature druid (A)', look: { appearance: A({ hairStyle: 2, eyeStyle: 2, outfit: 'robe', headwear: 'leaves', accessory: 'necklace', weapon: 'staff', auraStyle: 'leaves' }), palette: PAL({ primary: '#3f7a3a', secondary: '#7a5a3a', accent: '#c0e070', hair: '#6a4a2a', skin: '#e0b890', glow: '#9af070' }), elements: ['nature'], rank: 'A', rankPower: 40 } },
  { name: 'Chef — pan master (B)', look: { appearance: A({ bodyType: 'broad', hairStyle: 0, eyeStyle: 0, outfit: 'apron', headwear: 'none', weapon: 'pan' }), palette: PAL({ primary: '#4a5a70', secondary: '#e8e0d0', accent: '#d04040', hair: '#2a2020', skin: '#f0c8a0', glow: '#ffb060' }), elements: ['fire'], rank: 'B', rankPower: 50 } },
  { name: 'God — celestial (S)', look: { appearance: A({ hairStyle: 2, eyeStyle: 5, outfit: 'robe', headwear: 'halo', accessory: 'wings', weapon: 'book', auraStyle: 'halo' }), palette: PAL({ primary: '#f4f0e6', secondary: '#d8c8a0', accent: '#f0c040', hair: '#f8f0d0', skin: '#f6dcc0', glow: '#fff0a0' }), elements: ['light'], rank: 'S', rankPower: 100, flags: ['celestial'] } },
  { name: 'Banana — trickster (A)', look: { appearance: A({ bodyType: 'small', hairStyle: 6, eyeStyle: 3, outfit: 'vest', headwear: 'none', accessory: 'tail', weapon: 'claws' }), palette: PAL({ primary: '#f8d830', secondary: '#4a3a2a', accent: '#70c040', hair: '#f0c820', skin: '#f0c8a0', glow: '#fff070' }), elements: ['nature'], rank: 'A', rankPower: 30 } },
  { name: 'Kevin — ordinary (E)', look: { appearance: A({ hairStyle: 8, eyeStyle: 2, outfit: 'jacket', weapon: 'none' }), palette: PAL({ primary: '#6a7080', secondary: '#4a4a50', accent: '#9a9aa0', hair: '#5a4a3a', skin: '#ecc8a8', glow: '#c0c8d0' }), elements: ['none'], rank: 'E', rankPower: 20 } },
  { name: 'BlackBear — brute (B)', look: { appearance: A({ bodyType: 'broad', hairStyle: 9, eyeStyle: 4, outfit: 'fur', headwear: 'ears', accessory: 'belt', weapon: 'hammer' }), palette: PAL({ primary: '#3a2a24', secondary: '#5a4030', accent: '#e0a040', hair: '#2a1e1a', skin: '#d8a878', glow: '#ffb040' }), elements: ['earth'], rank: 'B', rankPower: 70 } },
  { name: 'Reaper — dark (A)', look: { appearance: A({ bodyType: 'slim', hairStyle: 10, eyeStyle: 5, outfit: 'cloak', headwear: 'hood', accessory: 'cape', weapon: 'scythe' }), palette: PAL({ primary: '#2a2440', secondary: '#4a3a6a', accent: '#a060ff', hair: '#e0e0f0', skin: '#d8ccd8', glow: '#b070ff' }), elements: ['dark'], rank: 'A', rankPower: 70 } },
  { name: 'Valkyr — knight (B)', look: { appearance: A({ hairStyle: 3, eyeStyle: 1, outfit: 'armor', headwear: 'helmet', accessory: 'cape', weapon: 'sword' }), palette: PAL({ primary: '#a0b0c8', secondary: '#3a4a7a', accent: '#d04040', hair: '#e8c070', glow: '#90c0ff' }), elements: ['metal'], rank: 'B', rankPower: 50 } },
  { name: 'Sakura — ranger (C)', look: { appearance: A({ bodyType: 'slim', hairStyle: 7, eyeStyle: 3, outfit: 'dress', headwear: 'ears', weapon: 'bow' }), palette: PAL({ primary: '#e888a8', secondary: '#f8e8f0', accent: '#70a060', hair: '#f4a8c0', glow: '#ff90b0' }), elements: ['wind'], rank: 'C', rankPower: 50 } },
  { name: 'Oni — brawler (C)', look: { appearance: A({ bodyType: 'broad', hairStyle: 6, eyeStyle: 4, outfit: 'gi', headwear: 'horns', weapon: 'fists' }), palette: PAL({ primary: '#f0ece0', secondary: '#2a2a2a', accent: '#202020', hair: '#c02a2a', skin: '#e8b090', glow: '#ff5030' }), elements: ['fire'], rank: 'C', rankPower: 50 } },
  { name: 'Merlin — mage (B)', look: { appearance: A({ hairStyle: 11, eyeStyle: 0, outfit: 'robe', headwear: 'hat', accessory: 'belt', weapon: 'staff' }), palette: PAL({ primary: '#3a3a9a', secondary: '#d0c090', accent: '#f0d060', hair: '#c0c0d0', glow: '#80a0ff' }), elements: ['water'], rank: 'B', rankPower: 50 } },
  { name: 'Regina — queen (S)', look: { appearance: A({ bodyType: 'slim', hairStyle: 4, eyeStyle: 3, outfit: 'dress', headwear: 'crown', accessory: 'necklace', weapon: 'sword' }), palette: PAL({ primary: '#8a2040', secondary: '#f0d0a0', accent: '#f0c040', hair: '#2a1a30', glow: '#ff70a0' }), elements: ['light'], rank: 'S', rankPower: 60 } },
  { name: 'Mask — shadow (D)', look: { appearance: A({ hairStyle: 3, eyeStyle: 1, outfit: 'gi', accessory: 'mask', weapon: 'sword' }), palette: PAL({ primary: '#2a2a3a', secondary: '#1a1a24', accent: '#8a3040', hair: '#1a1a22', glow: '#ff4060' }), elements: ['dark'], rank: 'D', rankPower: 50 } },
];

function charactersSection() {
  const row = section('Characters — idle (x4)');
  for (const s of SAMPLES) {
    const sheet = buildCharacterSheet(s.look);
    const c = document.createElement('canvas');
    c.width = 48 * 4; c.height = 64 * 4; c.className = 'stage';
    const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
    const [sx, sy, w, h] = frameRect(sheet.anims.idle.start);
    x.drawImage(sheet.canvas, (sx) * resOf(sheet.canvas), (sy) * resOf(sheet.canvas), (w) * resOf(sheet.canvas), (h) * resOf(sheet.canvas), 0, 0, w * 4, h * 4);
    card(row, c, s.name);
  }
  const rowN = section('NPCs from partial looks (x4, idle)');
  const roles = ['shop', 'job', 'quest', 'storage', 'clan', 'bounty', 'flavor'] as const;
  roles.forEach((role, i) => {
    const look = npcLook({ id: `npc_${role}`, name: `Npc${i}`, x: 0, y: 0, role, lines: [], look: i === 6 ? { headwear: 'strawhat', palette: { primary: '#2a8a6a' } } : {} });
    const sheet = buildCharacterSheet(look);
    const c = document.createElement('canvas'); c.width = 48 * 4; c.height = 64 * 4; c.className = 'stage';
    const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
    const [sx, sy, w, h] = frameRect(sheet.anims.idle.start);
    x.drawImage(sheet.canvas, (sx) * resOf(sheet.canvas), (sy) * resOf(sheet.canvas), (w) * resOf(sheet.canvas), (h) * resOf(sheet.canvas), 0, 0, w * 4, h * 4);
    card(rowN, c, role);
  });
  const row2 = section('Spritesheets — all animations (x2)');
  for (const s of SAMPLES.slice(0, 16)) {
    const sheet = buildCharacterSheet(s.look);
    card(row2, scaled(sheet.canvas, 2, 'sheet'), `${s.name} — ${ANIM_ORDER.map((a) => `${a}:${sheet.anims[a].count}`).join(' ')}`);
  }
}

function animInspector() {
  const pick = (new URLSearchParams(location.search).get('who') ?? '0,2,5').split(',').map(Number);
  for (const i of pick) {
    const s = SAMPLES[i];
    if (!s) continue;
    const sheet = buildCharacterSheet(s.look);
    const row = section(`Animations — ${s.name} (x4)`);
    for (const a of ANIM_ORDER) {
      const an = sheet.anims[a];
      const c = document.createElement('canvas');
      c.width = an.count * 48 * 4; c.height = 64 * 4; c.className = 'sheet';
      const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
      for (let k = 0; k < an.count; k++) {
        const [sx, sy, w, h] = frameRect(an.start + k);
        x.drawImage(sheet.canvas, (sx) * resOf(sheet.canvas), (sy) * resOf(sheet.canvas), (w) * resOf(sheet.canvas), (h) * resOf(sheet.canvas), k * w * 4, 0, w * 4, h * 4);
      }
      card(row, c, `${a} (${an.count}f @${an.fps}fps)`);
    }
  }
}

function heroSection() {
  const pick = (new URLSearchParams(location.search).get('hero') ?? '0,1,2,3,4,5,6,7').split(',').map(Number);
  const row = section('Hero view (x8, idle frame 0 + attack frame 2)');
  const mod = JSON.parse(new URLSearchParams(location.search).get('mod') ?? '{}') as Partial<Appearance>;
  for (const i of pick) {
    const s0 = SAMPLES[i]; if (!s0) continue;
    const s = { ...s0, look: { ...s0.look, appearance: { ...s0.look.appearance, ...mod } } };
    const sheet = buildCharacterSheet(s.look);
    for (const [a, k] of [['idle', 0], ['attack', 2]] as const) {
      const c = document.createElement('canvas');
      c.width = 48 * 8; c.height = 64 * 8; c.className = 'stage';
      const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
      const [sx, sy, w, h] = frameRect(sheet.anims[a].start + k);
      x.drawImage(sheet.canvas, (sx) * resOf(sheet.canvas), (sy) * resOf(sheet.canvas), (w) * resOf(sheet.canvas), (h) * resOf(sheet.canvas), 0, 0, w * 8, h * 8);
      card(row, c, `${s.name} ${a}`);
    }
  }
}

const MOB_SHAPES: MobShape[] = (new URLSearchParams(location.search).get('shapes')?.split(',') as MobShape[] | undefined) ?? ['fox', 'crab', 'bird', 'jelly', 'serpent', 'treant', 'skeleton', 'spider', 'beetle', 'automaton', 'watcher', 'mimic', 'slime', 'mushroom', 'wolf', 'golem', 'bat', 'spirit', 'knight', 'dragon', 'plant', 'imp'];
export function sampleMob(shape: MobShape, i: number, boss = false, element = 'none', palette: MobDef['look']['palette'] = {}): MobDef {
  return {
    id: `${shape}_${i}${boss ? '_boss' : ''}`, name: shape, level: 1, hp: 10, atk: 1, def: 1, xp: 1, glyph: [1, 2], speed: 60,
    element: element as MobDef['element'], boss, look: { shape, palette, size: boss ? 2.2 : 1 }, attacks: [], drops: [],
  };
}

function mobsSection() {
  const z = 3;
  const row = section('Mobs — every shape, all animations (x3)');
  const variants: [string, MobDef['look']['palette']][] = [['none', {}], ['fire', {}], ['ice', { primary: '#7ab8e8' }]];
  for (const shape of MOB_SHAPES) {
    for (const [vi, [el, pal]] of variants.slice(0, 1).entries()) {
      const mob = sampleMob(shape, vi, false, el, pal);
      const sh = buildMobSheet(mob);
      const c = document.createElement('canvas');
      const picks: [string, number][] = [['idle', 0], ['walk', 1], ['walk', 4], ['attack', 1], ['attack', 2], ['hit', 0], ['dead', 2]];
      c.width = picks.length * sh.frameW * z; c.height = sh.frameH * z; c.className = 'stage';
      const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
      picks.forEach(([a, k], pi) => {
        const i = sh.anims[a as 'idle'].start + k;
        x.drawImage(sh.canvas, ((i % 6) * sh.frameW) * resOf(sh.canvas), (Math.floor(i / 6) * sh.frameH) * resOf(sh.canvas), (sh.frameW) * resOf(sh.canvas), (sh.frameH) * resOf(sh.canvas), pi * sh.frameW * z, 0, sh.frameW * z, sh.frameH * z);
      });
      card(row, c, `${shape} (${el})`);
    }
  }
  const row2 = section('Mob variants (element / palette) + bosses (x3)');
  for (const shape of MOB_SHAPES) {
    for (const [vi, [el, pal]] of variants.entries()) {
      if (vi === 0) continue;
      const sh = buildMobSheet(sampleMob(shape, vi, false, el, pal));
      const c = document.createElement('canvas'); c.width = sh.frameW * z; c.height = sh.frameH * z; c.className = 'stage';
      const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
      x.drawImage(sh.canvas, (0) * resOf(sh.canvas), (0) * resOf(sh.canvas), (sh.frameW) * resOf(sh.canvas), (sh.frameH) * resOf(sh.canvas), 0, 0, sh.frameW * z, sh.frameH * z);
      card(row2, c, `${shape} ${el}`);
    }
    const sh = buildMobSheet(sampleMob(shape, 9, true, 'dark', {}));
    const c = document.createElement('canvas'); c.width = sh.frameW * 2; c.height = sh.frameH * 2; c.className = 'stage';
    const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
    x.drawImage(sh.canvas, (0) * resOf(sh.canvas), (0) * resOf(sh.canvas), (sh.frameW) * resOf(sh.canvas), (sh.frameH) * resOf(sh.canvas), 0, 0, sh.frameW * 2, sh.frameH * 2);
    card(row2, c, `${shape} BOSS (x2)`);
  }
}

const BIOMES: Biome[] = ['meadow', 'forest', 'city', 'desert', 'snow', 'volcano', 'ruins', 'sky', 'abyss', 'palace', 'autumn', 'coast', 'coral', 'storm', 'haunted', 'crystal', 'clockwork', 'astral'];
const BIOME_MOB: Record<Biome, MobShape> = { meadow: 'slime', forest: 'mushroom', city: 'imp', desert: 'golem', snow: 'wolf', volcano: 'dragon', ruins: 'knight', sky: 'bat', abyss: 'spirit', palace: 'knight',
  autumn: 'fox', coast: 'crab', coral: 'jelly', storm: 'bird', haunted: 'skeleton', crystal: 'beetle', clockwork: 'automaton', astral: 'watcher' };
export function sampleMap(biome: Biome): MapDef {
  const town = biome === 'city' || biome === 'palace';
  return {
    id: `gallery_${biome}`, name: biome, biome, width: 1800, height: 720, groundY: 600,
    platforms: [
      { x: 260, y: 520, w: 180, oneWay: true }, { x: 520, y: 450, w: 220, oneWay: true },
      { x: 820, y: 520, w: 140, oneWay: false }, { x: 1100, y: 470, w: 260, oneWay: true },
    ],
    ropes: [{ x: 600, y1: 452, y2: 590 }, { x: 1200, y1: 472, y2: 590 }],
    portals: [{ id: 'a', x: 120, y: 600, toMap: 'x', toPortal: 'b', label: 'West' }, { id: 'b', x: 980, y: 600, toMap: 'x', toPortal: 'a', label: 'Spire', rankReq: biome === 'palace' ? 'S' : biome === 'sky' ? 'A' : undefined }],
    npcs: [{ id: 'n1', name: 'Mira', x: 400, y: 600, role: 'shop', lines: [], look: {} }],
    spawns: [], pvp: 'none', town, music: biome, levelRange: [1, 10],
  };
}

function mapsSection() {
  const pick = (new URLSearchParams(location.search).get('biomes') ?? BIOMES.join(',')).split(',') as Biome[];
  const z = Number(new URLSearchParams(location.search).get('mz') ?? 2);
  const row = section(`Biomes — parallax preview 640x360 (x${z}), camera at the ground`);
  const heroes = SAMPLES.slice(0, 4).map((s) => buildCharacterSheet(s.look));
  for (const b of pick) {
    const map = sampleMap(b);
    const camX = 230, camY = map.groundY - 360 * 0.78;
    const { canvas } = renderMapPreview(map, camX, camY);
    const x = canvas.getContext('2d')!;
    // stage some actors for cohesion checks
    heroes.forEach((h, i) => {
      const [sx, sy, w, hh] = frameRect(h.anims[i % 2 ? 'walk' : 'idle'].start + i);
      x.drawImage(h.canvas, (sx) * resOf(h.canvas), (sy) * resOf(h.canvas), (w) * resOf(h.canvas), (hh) * resOf(h.canvas), 300 + i * 56 - camX + 24 - 24, map.groundY - camY - 61, w, hh);
    });
    const mob = buildMobSheet(sampleMob(BIOME_MOB[b], 0, false, 'none'));
    x.drawImage(mob.canvas, (0) * resOf(mob.canvas), (0) * resOf(mob.canvas), (mob.frameW) * resOf(mob.canvas), (mob.frameH) * resOf(mob.canvas), 700 - camX, map.groundY - camY - mob.frameH + 3, mob.frameW, mob.frameH);
    const mob2 = buildMobSheet(sampleMob(BIOME_MOB[b], 1, false, 'none'));
    x.drawImage(mob2.canvas, (mob2.frameW) * resOf(mob2.canvas), (0) * resOf(mob2.canvas), (mob2.frameW) * resOf(mob2.canvas), (mob2.frameH) * resOf(mob2.canvas), 560 - camX, 450 - camY - mob2.frameH + 3, mob2.frameW, mob2.frameH);
    card(row, scaled(canvas, z), b);
  }
}

function visualsSection() {
  const row = section('Skill visuals — every VisualBase, all frames (x3), tinted');
  const colors = ['#ff7a30', '#50c8ff', '#9af070', '#c070ff', '#ffd040'];
  VISUAL_BASES.forEach((v: VisualBase, i) => {
    const sh = buildVisualSheet(v, colors[i % colors.length]);
    card(row, scaled(sh.canvas, 3, 'sheet'), `${v} (${sh.frames}f)`);
  });
}

function iconsSection() {
  const row = section('Item icons (x2) — by kind / slot / tier / rarity / keywords');
  const rar = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
  const items: ItemDef[] = [];
  const mk = (id: string, name: string, kind: ItemDef['kind'], rarity: ItemDef['rarity'], slot?: ItemDef['slot']): ItemDef => ({ id, name, kind, rarity, slot, levelReq: 1, price: 1, icon: id, description: '' });
  ['sword', 'staff', 'bow', 'scythe', 'ball', 'pan', 'claws', 'book', 'hammer', 'shuriken', 'fists'].forEach((w, i) => items.push(mk(`wpn_${w}_t${(i % 5) + 1}`, w, 'equip', rar[i % 5], 'weapon')));
  (['armor', 'helmet', 'gloves', 'boots', 'accessory'] as const).forEach((sl, i) => { for (let t = 1; t <= 3; t++) items.push(mk(`arm_${sl}_t${t + i % 2}`, sl, 'equip', rar[(t + i) % 5], sl)); });
  ['potion_hp_s', 'potion_hp_m', 'potion_hp_l', 'potion_mp_s', 'potion_mp_m', 'potion_mp_l', 'elixir', 'scroll_return'].forEach((id, i) => items.push(mk(id, id, 'consumable', i === 6 ? 'epic' : 'common')));
  ['mat_iron_ore', 'mat_ruby_gem', 'mat_oak_wood', 'mat_moon_leaf', 'mat_wolf_fang', 'mat_slime_gel', 'mat_bear_hide', 'mat_star_essence'].forEach((id, i) => items.push(mk(id, id, 'material', rar[i % 5])));
  ['cos_crown', 'cos_wizard_hat'].forEach((id) => items.push(mk(id, id, 'cosmetic', 'legendary', 'helmet')));
  for (const it of items) card(row, scaled(renderIcon(it), 2), it.id);
}

function badgesSection() {
  const row = section('Rank badges (32 and x3)');
  for (const r of ['E', 'D', 'C', 'B', 'A', 'S'] as Rank[]) {
    const c = document.createElement('div');
    c.appendChild(renderBadge(r, 32)); c.appendChild(scaled(renderBadge(r, 32), 3));
    card(row, c, r);
  }
  const row2 = section('Portraits (64 / 96) + rank auras (x3)');
  for (const s of SAMPLES.slice(0, 10)) {
    const c = document.createElement('div');
    c.appendChild(renderPortrait(s.look, 64)); c.appendChild(renderPortrait(s.look, 96));
    card(row2, c, s.name);
  }
  for (const s of SAMPLES.filter((x) => ['S', 'A', 'B'].includes(x.look.rank)).slice(0, 8)) {
    const a = renderAuraSheet(s.look.appearance.auraStyle, s.look.palette.glow, s.look.elements[0], s.look.rank, s.look.rankPower);
    if (!a) continue;
    const sheet = buildCharacterSheet(s.look);
    const c = document.createElement('canvas'); c.width = AURA_W * 4 * 3; c.height = AURA_H * 3; c.style.background = '#0c0a14';
    const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
    for (let f = 0; f < 4; f++) {
      x.globalCompositeOperation = 'lighter';
      x.drawImage(a, (f * 2 * AURA_W) * resOf(a), (0) * resOf(a), (AURA_W) * resOf(a), (AURA_H) * resOf(a), f * AURA_W * 3, 0, AURA_W * 3, AURA_H * 3);
      x.globalCompositeOperation = 'source-over';
      const [sx, sy, w, h] = frameRect(sheet.anims.idle.start + f);
      x.drawImage(sheet.canvas, (sx) * resOf(sheet.canvas), (sy) * resOf(sheet.canvas), (w) * resOf(sheet.canvas), (h) * resOf(sheet.canvas), f * AURA_W * 3 + 8 * 3, 16 * 3, w * 3, h * 3);
    }
    card(row2, c, `${s.name} aura`);
  }
}

function phaserSection() {
  const row = section('Live Phaser scene — ArtApi.buildMap + ensureCharacter/ensureMob/ensureNpc/ensureVisual');
  const host = document.createElement('div'); host.style.width = '1280px'; host.style.height = '720px';
  card(row, host, 'live (arrow-free demo, camera pans)');
  const biome = (new URLSearchParams(location.search).get('live') ?? 'meadow') as Biome;
  class Demo extends Phaser.Scene {
    built?: ReturnType<typeof art.buildMap>;
    create() {
      const map = sampleMap(biome);
      this.cameras.main.setZoom(2).setOrigin(0, 0);
      this.cameras.main.setBounds(0, 0, map.width, map.height);
      this.built = art.buildMap(this, map);
      SAMPLES.slice(0, 6).forEach((s, i) => {
        const key = art.ensureCharacter(this, { ...s.look, rank: s.look.rank as Rank, flags: s.look.flags ?? [] });
        const anims = ['idle', 'walk', 'attack', 'cast', 'dash', 'idle'];
        const auraK = key + '__aura';
        if (this.textures.exists(auraK)) this.add.sprite(300 + i * 50, map.groundY, auraK).setOrigin(0.5, 77 / 80).setBlendMode(1).setDepth(9).play(`${key}:aura`);
        this.add.sprite(300 + i * 50, map.groundY, key).setOrigin(0.5, 61 / 64).setDepth(10).play(`${key}:${anims[i]}`).anims.repeat = -1;
      });
      const mk = art.ensureMob(this, sampleMob(BIOME_MOB[biome], 0));
      this.add.sprite(720, map.groundY + 3, mk).setOrigin(0.5, 1).setDepth(10).play(`${mk}:walk`);
      const nk = art.ensureNpc(this, map.npcs[0]);
      this.add.sprite(map.npcs[0].x, map.groundY, nk).setOrigin(0.5, 61 / 64).setDepth(10).play(`${nk}:idle`);
      const vk = art.ensureVisual(this, 'shuriken', '#9af0ff');
      this.add.sprite(560, map.groundY - 40, vk).setDepth(20).play(`${vk}:loop`);
      const fk = art.ensureVisual(this, 'fireball', '#ff7a30');
      this.add.sprite(620, map.groundY - 30, fk).setDepth(20).play(`${fk}:loop`);
      this.cameras.main.scrollX = 200; this.cameras.main.scrollY = map.groundY - 360 * 0.78;
    }
    update(time: number) {
      const cam = this.cameras.main;
      cam.scrollX = 200 + Math.sin(time * 0.0004) * 120;
      this.built?.update(cam.scrollX, cam.scrollY, time);
    }
  }
  new Phaser.Game({ type: Phaser.WEBGL, parent: host, width: 1280, height: 720, pixelArt: false, antialias: true, backgroundColor: '#000000', scene: Demo,
    callbacks: { postBoot: () => setTimeout(() => ((window as unknown as { __phaserReady: boolean }).__phaserReady = true), 1500) } });
}

// Real game content (server catalogues), so layouts and palettes are judged exactly as shipped.
const CONTENT = import.meta.glob<Record<string, unknown>>('../../../server/src/content/{maps,mobs,items}.ts');
async function content<T>(file: string, key: string): Promise<T[]> { return (await CONTENT[`../../../server/src/content/${file}.ts`]())[key] as T[]; }
const ids = () => new URLSearchParams(location.search).get('ids')?.split(',');

/** ?only=bestiary&ids=a,b&z=3 — real MobDefs: one frame of every animation. */
async function bestiarySection() {
  const row = section('Bestiary (real MobDefs: idle, walk, attack ×2, hit, dead)');
  const z = Number(new URLSearchParams(location.search).get('z') ?? 3);
  for (const mob of (await content<MobDef>('mobs', 'MOBS')).filter((m) => !ids() || ids()!.includes(m.id))) {
    const sh = buildMobSheet(mob), K = resOf(sh.canvas);
    const picks = [sh.anims.idle.start, sh.anims.walk.start + 2, sh.anims.attack.start + 1, sh.anims.attack.start + 2, sh.anims.hit.start + 1, sh.anims.dead.start + 1];
    const c = document.createElement('canvas'); c.width = sh.frameW * z * picks.length; c.height = sh.frameH * z; c.className = 'stage';
    const x = c.getContext('2d')!;
    picks.forEach((f, i) => x.drawImage(sh.canvas, (f % sh.cols) * sh.frameW * K, Math.floor(f / sh.cols) * sh.frameH * K, sh.frameW * K, sh.frameH * K, i * sh.frameW * z, 0, sh.frameW * z, sh.frameH * z));
    card(row, c, `${mob.name} — Lv ${mob.level} ${mob.element} ${mob.look.shape}`);
  }
}

/** ?only=world&ids=saltwind_coast&cx=400&z=2 — real maps with their mobs and NPCs standing on them. */
async function worldSection() {
  const q = new URLSearchParams(location.search);
  const z = Number(q.get('z') ?? 2);
  const row = section('World (real maps)');
  const mobs = new Map((await content<MobDef>('mobs', 'MOBS')).map((m) => [m.id, m]));
  for (const map of (await content<MapDef>('maps', 'MAPS')).filter((m) => !ids() || ids()!.includes(m.id))) {
    for (const cx of (q.get('cx') ?? '300').split(',').map(Number)) {
      const camY = Number(q.get('cy') ?? map.groundY - 360 * 0.78);
      const { canvas } = renderMapPreview(map, cx, camY);
      const x = canvas.getContext('2d')!;
      const put = (src: HTMLCanvasElement, sx: number, sy: number, w: number, h: number, wx: number, wy: number) => { const K = resOf(src); x.drawImage(src, sx * K, sy * K, w * K, h * K, wx - cx - w / 2, wy - camY - h, w, h); };
      for (const s of map.spawns) { const m = mobs.get(s.mobId)!; const sh = buildMobSheet(m); for (let i = 0; i < s.count; i++) put(sh.canvas, sh.frameW * (i % 4), 0, sh.frameW, sh.frameH, s.x + (s.w * (i + 0.5)) / s.count, s.y + 3); }
      for (const n of map.npcs) { const sh = buildCharacterSheet(npcLook(n)); const [sx, sy, w, h] = frameRect(sh.anims.idle.start); put(sh.canvas, sx, sy, w, h, n.x, n.y + 3); }
      card(row, scaled(canvas, z), `${map.name} @${cx}`);
    }
  }
}

/** ?only=catalogue&ids=... — every real item icon with its name. */
async function catalogueSection() {
  const row = section('Item catalogue (real ItemDefs)');
  for (const it of (await content<ItemDef>('items', 'ITEMS')).filter((i) => !ids() || ids()!.some((p) => i.id.startsWith(p)))) card(row, scaled(renderIcon(it), 3), it.name);
}

function perfSection() {
  const row = section('Perf');
  const t0 = performance.now();
  for (const s of SAMPLES.slice(0, 8)) buildCharacterSheet(s.look);
  const t1 = performance.now();
  for (const b of ['meadow', 'city', 'abyss'] as Biome[]) renderMapPreview(sampleMap(b), 0, 300);
  const t2 = performance.now();
  for (const sh of MOB_SHAPES) buildMobSheet(sampleMob(sh, 0));
  const t3 = performance.now();
  const d = document.createElement('div');
  d.textContent = `character sheet avg ${((t1 - t0) / 8).toFixed(1)}ms | map preview avg ${((t2 - t1) / 3).toFixed(1)}ms | mob sheet avg ${((t3 - t2) / 10).toFixed(1)}ms`;
  card(row, d, 'timings');
  console.log(d.textContent);
}

const only = new URLSearchParams(location.search).get('only');
const SECTIONS: Record<string, () => void | Promise<void>> = { chars: charactersSection, hero: heroSection, anims: animInspector, mobs: mobsSection, maps: mapsSection, visuals: visualsSection, icons: iconsSection, badges: badgesSection, live: phaserSection, perf: perfSection, bestiary: bestiarySection, world: worldSection, catalogue: catalogueSection };
const ON_DEMAND = new Set(['bestiary', 'world', 'catalogue']);
for (const [k, fn] of Object.entries(SECTIONS)) if (only ? only.split(',').includes(k) : !ON_DEMAND.has(k)) await fn();
(window as unknown as { __galleryReady: boolean }).__galleryReady = true;
