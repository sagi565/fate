// ============================================================================
// Placeholder ArtApi — used only when src/art (T7) is missing or throws.
// Deliberately simple but tidy: chibi silhouettes from palette colors, flat
// biome-tinted maps. Same texture/anim key contract as the real art module.
// ============================================================================
import Phaser from 'phaser';
import type { Biome, ItemDef, MapDef, MobDef, NpcDef, Palette, Rank, VisualBase } from '@fate/shared';
import { RANK_COLORS, SPRITE_H, SPRITE_W } from '@fate/shared';
import type { ArtApi, CharacterLook } from '../../contracts';
import { screenAnchor } from '../world/camera';

const CHAR_ANIMS: Record<string, { frames: number[]; rate: number; repeat: number }> = {
  idle: { frames: [0, 0, 1, 1], rate: 4, repeat: -1 },
  walk: { frames: [2, 3, 4, 5], rate: 10, repeat: -1 },
  jump: { frames: [6], rate: 1, repeat: 0 },
  fall: { frames: [7], rate: 1, repeat: 0 },
  climb: { frames: [8, 9], rate: 6, repeat: -1 },
  attack: { frames: [10, 10, 2], rate: 14, repeat: 0 },
  cast: { frames: [11], rate: 1, repeat: 0 },
  hit: { frames: [12], rate: 1, repeat: 0 },
  dead: { frames: [13], rate: 1, repeat: 0 },
  dash: { frames: [14], rate: 1, repeat: 0 },
};
const CHAR_FRAMES = 15;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function shade(hex: string, amt: number): string {
  const c = Phaser.Display.Color.HexStringToColor(hex || '#888888');
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return Phaser.Display.Color.RGBToString(f(c.red), f(c.green), f(c.blue), 255, '#');
}

const DEFAULT_PALETTE: Palette = { primary: '#5b6ee1', secondary: '#2b2f4a', accent: '#ffd84a', skin: '#f2c9a0', hair: '#3a2a22', glow: '#9fd6ff' };

/** Draws one 48x64 chibi frame. (ox) = frame left. Feet rest on the bottom row. */
function drawChibi(ctx: CanvasRenderingContext2D, ox: number, p: Palette, frame: number, broad: boolean): void {
  const px = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(ox + x, y, w, h); };
  if (frame === 13) { // dead: lying down
    px(8, 56, 30, 7, p.primary); px(36, 54, 10, 9, p.skin); px(36, 52, 10, 4, p.hair); px(6, 62, 34, 1, shade(p.primary, -0.5));
    return;
  }
  const bob = frame === 1 ? 1 : 0;
  const lean = frame === 14 ? 3 : frame === 10 ? 2 : 0;
  const bw = broad ? 16 : 14;
  const bx = 24 - bw / 2 + lean;
  const top = 22 + bob + (frame === 6 ? -2 : 0);
  // legs
  const stride = [0, 0, -3, 0, 3, 0, -2, 2, 0, 0, 2, 0, 0, 0, 4][frame] ?? 0;
  const legC = shade(p.secondary, -0.15);
  px(bx + 2 + stride, 50, 4, 13, legC);
  px(bx + bw - 6 - stride, 50, 4, 13, legC);
  px(bx + 1 + stride, 61, 6, 3, shade(p.secondary, -0.45));
  px(bx + bw - 7 - stride, 61, 6, 3, shade(p.secondary, -0.45));
  // body
  px(bx, top + 14, bw, 16, p.primary);
  px(bx, top + 14, bw, 2, shade(p.primary, 0.25));
  px(bx, top + 26, bw, 2, p.accent);
  px(bx + bw - 3, top + 16, 3, 12, shade(p.primary, -0.25));
  // arms
  const armUp = frame === 11 || frame === 8 || frame === 9;
  const armY = armUp ? top + 8 + (frame === 9 ? 2 : 0) : top + 16;
  const reach = frame === 10 ? 8 : 0;
  px(bx - 3, armY, 3, 10, p.skin);
  px(bx + bw + reach, armY, 3, 10, p.skin);
  // head
  const hx = 24 - 9 + lean;
  const hy = top - 2;
  px(hx, hy, 18, 16, p.skin);
  px(hx + 1, hy + 15, 16, 1, shade(p.skin, -0.2));
  px(hx - 1, hy - 3, 20, 7, p.hair);
  px(hx - 1, hy + 4, 3, 8, p.hair);
  px(hx + 16, hy + 4, 3, 5, p.hair);
  px(hx + 1, hy - 3, 16, 1, shade(p.hair, 0.2));
  // eyes
  if (frame === 12) { px(hx + 10, hy + 8, 3, 1, '#1a1420'); px(hx + 5, hy + 8, 3, 1, '#1a1420'); }
  else { px(hx + 11, hy + 7, 2, 3, '#1a1420'); px(hx + 6, hy + 7, 2, 3, '#1a1420'); px(hx + 11, hy + 7, 1, 1, '#ffffff'); }
  if (frame === 11) { px(bx + bw + 1, top + 2, 4, 4, p.glow); px(bx + bw + 2, top + 1, 2, 6, shade(p.glow, 0.4)); }
}

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number): CanvasRenderingContext2D | null {
  if (scene.textures.exists(key)) return null;
  const tex = scene.textures.createCanvas(key, w, h);
  return tex ? tex.getContext() : null;
}

function addFrames(scene: Phaser.Scene, key: string, count: number, fw: number, fh: number): void {
  const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  for (let i = 0; i < count; i++) tex.add(i, 0, i * fw, 0, fw, fh);
  tex.refresh();
}

function makeAnims(scene: Phaser.Scene, key: string, defs: Record<string, { frames: number[]; rate: number; repeat: number }>): void {
  for (const [name, d] of Object.entries(defs)) {
    const animKey = `${key}:${name}`;
    if (scene.anims.exists(animKey)) continue;
    scene.anims.create({ key: animKey, frames: d.frames.map((f) => ({ key, frame: f })), frameRate: d.rate, repeat: d.repeat });
  }
}

const BIOME_SKY: Record<Biome, [string, string, string]> = {
  meadow: ['#7ec8f0', '#d8f0ff', '#5aa04a'], forest: ['#3f7a6a', '#a8d8b0', '#2f6a3a'],
  city: ['#8aa0d8', '#f0d8c8', '#7a6a6a'], desert: ['#f0b070', '#fff0c8', '#d0a050'],
  snow: ['#a8c8e8', '#f4f8ff', '#e8f0f8'], volcano: ['#401818', '#c05030', '#3a2a2a'],
  ruins: ['#6a6a8a', '#c8c0b0', '#6a6a5a'], sky: ['#5aa8f0', '#ffffff', '#f0f4ff'],
  abyss: ['#0a0818', '#3a2858', '#2a2038'], palace: ['#2a1a48', '#d8a8f0', '#b08ad0'],
  autumn: ['#e8a860', '#fff0c8', '#a86a30'], coast: ['#5ab8e8', '#e8f8f0', '#e8d098'],
  coral: ['#0a3a6a', '#4ab8c8', '#d88a90'], storm: ['#2a3048', '#8a90b0', '#6a7080'],
  haunted: ['#1a1a30', '#6a6a8a', '#4a5048'], crystal: ['#1a1440', '#8a6ad8', '#5a5a9a'],
  clockwork: ['#3a2418', '#c89058', '#7a5a3a'], astral: ['#0a0a30', '#5a4aa0', '#4a4a80'],
};

export const fallbackArt: ArtApi = {
  ensureCharacter(scene, look: CharacterLook) {
    const p = { ...DEFAULT_PALETTE, ...look.palette };
    const broad = look.appearance?.bodyType === 'broad';
    const key = `fb-char-${hash(JSON.stringify([p, broad]))}`;
    const ctx = canvasTexture(scene, key, SPRITE_W * CHAR_FRAMES, SPRITE_H);
    if (ctx) {
      ctx.translate(0, -3); // feet 3px above the frame bottom, like the real art
      for (let f = 0; f < CHAR_FRAMES; f++) drawChibi(ctx, f * SPRITE_W, p, f, broad);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      addFrames(scene, key, CHAR_FRAMES, SPRITE_W, SPRITE_H);
    }
    makeAnims(scene, key, CHAR_ANIMS);
    return key;
  },

  ensureMob(scene, mob: MobDef) {
    const size = Math.round(Math.max(24, Math.min(96, 32 * (mob.look.size || 1))));
    const p = { ...DEFAULT_PALETTE, primary: '#7ac060', ...mob.look.palette };
    const key = `fb-mob-${mob.id}`;
    const ctx = canvasTexture(scene, key, size * 4, size + 3);
    if (ctx) {
      for (let f = 0; f < 4; f++) {
        const ox = f * size;
        const squash = f === 1 ? 2 : f === 2 ? -1 : 0;
        const h = Math.round(size * 0.62) - squash;
        const y = size - h;
        ctx.fillStyle = shade(p.primary, -0.45); ctx.fillRect(ox + 3, size - 2, size - 6, 2);
        ctx.fillStyle = f === 3 ? '#ffffff' : p.primary; ctx.fillRect(ox + 2, y + 3, size - 4, h - 4);
        ctx.fillRect(ox + 5, y, size - 10, 3);
        ctx.fillStyle = shade(p.primary, 0.3); ctx.fillRect(ox + 6, y + 3, size / 3, 2);
        ctx.fillStyle = '#1a1420';
        ctx.fillRect(ox + size * 0.58, y + h * 0.35, 2, 3); ctx.fillRect(ox + size * 0.76, y + h * 0.35, 2, 3);
      }
      addFrames(scene, key, 4, size, size + 3);
    }
    makeAnims(scene, key, {
      idle: { frames: [0, 0, 1, 0], rate: 4, repeat: -1 }, walk: { frames: [0, 1, 2, 1], rate: 8, repeat: -1 },
      attack: { frames: [2, 1, 0], rate: 10, repeat: 0 }, hit: { frames: [3, 0], rate: 12, repeat: 0 }, dead: { frames: [1], rate: 1, repeat: 0 },
    });
    return key;
  },

  ensureNpc(scene, npc: NpcDef) {
    const key = this.ensureCharacter(scene, {
      appearance: { bodyType: 'average', hairStyle: 0, eyeStyle: 0, outfit: 'robe', headwear: 'none', accessory: 'none', weapon: 'none', auraStyle: 'none', ...npc.look },
      palette: { ...DEFAULT_PALETTE, primary: '#8a6a4a', ...npc.look.palette },
      elements: [], rank: 'C', rankPower: 50,
    });
    return key;
  },

  buildMap(scene, map: MapDef) {
    const [skyTop, skyBottom, groundC] = BIOME_SKY[map.biome] ?? BIOME_SKY.meadow;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const sky = scene.add.graphics().setScrollFactor(0).setDepth(-100);
    const top = Phaser.Display.Color.HexStringToColor(skyTop).color;
    const bot = Phaser.Display.Color.HexStringToColor(skyBottom).color;
    sky.fillGradientStyle(top, top, bot, bot, 1);
    sky.fillRect(0, 0, 640, 360);
    objs.push(sky);

    const hills = scene.add.graphics().setScrollFactor(0.3, 0.6).setDepth(-90);
    hills.fillStyle(Phaser.Display.Color.HexStringToColor(shade(groundC, 0.35)).color, 0.65);
    for (let x = -64; x < map.width * 0.3 + 700; x += 96) {
      const h = 40 + (hash(`${map.id}${x}`) % 60);
      hills.fillTriangle(x, map.groundY * 0.6 + 120, x + 80, map.groundY * 0.6 + 120 - h, x + 160, map.groundY * 0.6 + 120);
    }
    objs.push(hills);

    const g = scene.add.graphics().setDepth(-10);
    const ground = Phaser.Display.Color.HexStringToColor(groundC).color;
    const dark = Phaser.Display.Color.HexStringToColor(shade(groundC, -0.45)).color;
    const lip = Phaser.Display.Color.HexStringToColor(shade(groundC, 0.25)).color;
    g.fillStyle(dark, 1).fillRect(0, map.groundY, map.width, map.height - map.groundY + 64);
    g.fillStyle(ground, 1).fillRect(0, map.groundY, map.width, 6);
    g.fillStyle(lip, 1).fillRect(0, map.groundY, map.width, 2);
    for (const pl of map.platforms) {
      if (Math.abs(pl.y - map.groundY) < 1 && pl.w >= map.width - 1) continue;
      g.fillStyle(dark, 1).fillRect(pl.x, pl.y, pl.w, pl.oneWay ? 8 : 16);
      g.fillStyle(ground, 1).fillRect(pl.x, pl.y, pl.w, 4);
      g.fillStyle(lip, 1).fillRect(pl.x, pl.y, pl.w, 1);
    }
    for (const r of map.ropes) {
      g.fillStyle(0x8a6a3a, 1).fillRect(r.x - 1, r.y1, 3, r.y2 - r.y1);
      for (let y = r.y1; y < r.y2; y += 6) g.fillStyle(0x5a4020, 1).fillRect(r.x - 1, y, 3, 1);
    }
    objs.push(g);

    const portals = map.portals.map((pt) => {
      const pg = scene.add.graphics().setDepth(-5);
      objs.push(pg);
      return { pt, pg };
    });

    return {
      update(_camX, _camY, time) {
        const cam = scene.cameras.main;
        const a = screenAnchor(cam);
        sky.setPosition(a.x, a.y).setScale(a.scale);
        for (const { pt, pg } of portals) {
          pg.clear();
          const pulse = 0.5 + 0.5 * Math.sin(time / 300 + pt.x);
          pg.fillStyle(0x9fd6ff, 0.18 + pulse * 0.12).fillEllipse(pt.x, pt.y - 24, 30, 52);
          pg.fillStyle(0xd8f4ff, 0.5).fillEllipse(pt.x, pt.y - 24, 14 + pulse * 4, 36);
          pg.fillStyle(0xffffff, 0.8).fillEllipse(pt.x, pt.y - 24, 4, 18);
        }
      },
      destroy() { for (const o of objs) o.destroy(); },
    };
  },

  ensureVisual(scene, visual: VisualBase, color: string, secondary?: string) {
    const key = `fb-vis-${visual}-${color}-${secondary ?? ''}`;
    const ctx = canvasTexture(scene, key, 16, 16);
    if (ctx) {
      ctx.fillStyle = secondary ?? shade(color, -0.3); ctx.beginPath(); ctx.arc(8, 8, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(8, 8, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(5, 5, 2, 2);
      (scene.textures.get(key) as Phaser.Textures.CanvasTexture).refresh();
    }
    return key;
  },

  itemIcon(item: ItemDef) {
    return iconDataUrl(32, (ctx) => {
      const c = { common: '#c8c8c8', uncommon: '#6fd06f', rare: '#4fa0f0', epic: '#b070f0', legendary: '#ffb040' }[item.rarity] ?? '#c8c8c8';
      ctx.fillStyle = shade(c, -0.5); ctx.fillRect(6, 6, 20, 20);
      ctx.fillStyle = c; ctx.fillRect(8, 8, 16, 16);
      ctx.fillStyle = '#fff'; ctx.fillRect(10, 10, 4, 2);
    });
  },

  portrait(look: CharacterLook, size = 48) {
    const p = { ...DEFAULT_PALETTE, ...look.palette };
    return iconDataUrl(size, (ctx) => {
      ctx.imageSmoothingEnabled = false;
      const s = size / 48;
      ctx.scale(s, s);
      ctx.fillStyle = shade(p.primary, -0.6); ctx.fillRect(0, 0, 48, 48);
      ctx.translate(0, -14);
      drawChibi(ctx, 0, p, 0, false);
    });
  },

  rankBadge(rank: Rank, size = 16) {
    return iconDataUrl(size, (ctx) => {
      const c = RANK_COLORS[rank];
      ctx.fillStyle = shade(c, -0.5); ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = c; ctx.fillRect(1, 1, size - 2, size - 2);
      ctx.fillStyle = '#100c18'; ctx.font = `${Math.round(size * 0.75)}px monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(rank, size / 2, size / 2 + 1);
    });
  },
};

function iconDataUrl(size: number, draw: (ctx: CanvasRenderingContext2D) => void): string {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  draw(ctx);
  return c.toDataURL();
}
