// ---------------------------------------------------------------------------
// Fate procedural art — public ArtApi (see src/contracts.ts).
//
// Extras beyond the contract (safe to ignore):
//  - characterAuraKey(key): companion aura texture for ranks B/A/S, anim `${key}:aura`.
//    Draw it behind the character sprite, same x/y, origin (0.5, 1), blendMode ADD.
//    Character frames are 48x64 with feet at (24, 61) -> use origin (0.5, 61/64).
//  - mobFeetOffset: mob frames have feet 3px above the bottom edge.
//  - buildMap(...) result also exposes `ambient` and `setAmbient(on)`.
// ---------------------------------------------------------------------------
import type Phaser from 'phaser';
import type { ItemDef, MapDef, MobDef, NpcDef, Rank, VisualBase } from '@fate/shared';
import type { ArtApi, CharacterLook } from '../contracts';
import { buildCharacterSheet, lookSeed, ANIM_ORDER, renderPose, LookInput } from './character/sheet';
import { makeKit } from './character/kit';
import { buildAnims } from './character/pose';
import { FRAME_W, FRAME_H } from './character/draw';
import { buildMobSheet, MOB_ANIMS } from './mobs';
import { npcLook } from './npc';
import { buildMap as buildMapImpl } from './map/build';
import { buildVisualSheet } from './visuals';
import { renderIcon } from './icons';
import { renderPortrait } from './portrait';
import { renderBadge } from './badge';
import { renderAuraSheet, AURA_W, AURA_H, AURA_FRAMES } from './aura';
import { addSheet, addAnim } from './phaser';
import { hashStr } from './core/rng';
import { makeCanvas, ctx2d } from './core/raster';

export const CHARACTER_FEET_Y = 61;
export const mobFeetOffset = 3;

const auraKeys = new Map<string, string | null>();
export function characterAuraKey(key: string): string | null { return auraKeys.get(key) ?? null; }

function toLook(look: CharacterLook): LookInput {
  return { appearance: look.appearance, palette: look.palette, elements: look.elements, rank: look.rank, rankPower: look.rankPower, flags: look.flags };
}

function ensureCharacter(scene: Phaser.Scene, look: CharacterLook): string {
  const L = toLook(look);
  const key = `ch_${hashStr(lookSeed(L)).toString(36)}`;
  if (!scene.textures.exists(key)) {
    const sheet = buildCharacterSheet(L);
    addSheet(scene, key, sheet.canvas, sheet.frameW, sheet.frameH);
    for (const a of ANIM_ORDER) {
      const s = sheet.anims[a];
      addAnim(scene, `${key}:${a}`, key, s.start, s.count, s.fps, s.loop);
    }
    const aura = renderAuraSheet(L.appearance.auraStyle, L.palette.glow, L.elements[0] ?? 'none', L.rank, L.rankPower);
    if (aura) {
      const ak = `${key}__aura`;
      addSheet(scene, ak, aura, AURA_W, AURA_H, AURA_FRAMES);
      addAnim(scene, `${key}:aura`, ak, 0, AURA_FRAMES, L.rank === 'S' ? 10 : 7, true);
      auraKeys.set(key, ak);
    } else auraKeys.set(key, null);
  }
  return key;
}

function ensureMob(scene: Phaser.Scene, mob: MobDef): string {
  const key = `mob_${mob.id}_${hashStr(JSON.stringify(mob.look) + mob.element + mob.boss).toString(36)}`;
  if (!scene.textures.exists(key)) {
    const sh = buildMobSheet(mob);
    addSheet(scene, key, sh.canvas, sh.frameW, sh.frameH);
    for (const a of MOB_ANIMS) { const s = sh.anims[a]; addAnim(scene, `${key}:${a}`, key, s.start, s.count, s.fps, s.loop); }
  }
  return key;
}

function ensureNpc(scene: Phaser.Scene, npc: NpcDef): string {
  const L = npcLook(npc);
  const key = `npc_${hashStr(lookSeed(L) + npc.id).toString(36)}`;
  if (!scene.textures.exists(key)) {
    const seedStr = lookSeed(L);
    const seed = hashStr(seedStr);
    const kit = makeKit(L.appearance, L.palette, L.elements, seedStr);
    const idle = buildAnims(L.appearance, seed % 3).idle;
    const cv = makeCanvas(FRAME_W * idle.frames.length, FRAME_H);
    const x = ctx2d(cv);
    idle.frames.forEach((p, i) => x.drawImage(renderPose(kit, L, p, seed), i * FRAME_W, 0));
    addSheet(scene, key, cv, FRAME_W, FRAME_H, idle.frames.length);
    addAnim(scene, `${key}:idle`, key, 0, idle.frames.length, 6, true);
  }
  return key;
}

function ensureVisual(scene: Phaser.Scene, visual: VisualBase, color: string, secondary?: string): string {
  const key = `vfx_${visual}_${(color || '').replace('#', '')}_${(secondary || '').replace('#', '')}`;
  if (!scene.textures.exists(key)) {
    const v = buildVisualSheet(visual, color, secondary);
    addSheet(scene, key, v.canvas, v.frameW, v.frameH, v.frames);
    if (v.frames > 1) addAnim(scene, `${key}:loop`, key, 0, v.frames, v.fps, true);
  }
  return key;
}

const iconCache = new Map<string, string>();
const portraitCache = new Map<string, string>();
const badgeCache = new Map<string, string>();

export const art: ArtApi = {
  ensureCharacter,
  ensureMob,
  ensureNpc,
  buildMap: (scene: Phaser.Scene, map: MapDef) => buildMapImpl(scene, map),
  ensureVisual,
  itemIcon(item: ItemDef): string {
    const k = `${item.id}|${item.rarity}|${item.icon}|${item.name}`;
    let v = iconCache.get(k);
    if (!v) { v = renderIcon(item).toDataURL(); iconCache.set(k, v); }
    return v;
  },
  portrait(look: CharacterLook, size = 64): string {
    const L = toLook(look);
    const k = `${lookSeed(L)}|${size}`;
    let v = portraitCache.get(k);
    if (!v) { v = renderPortrait(L, size).toDataURL(); portraitCache.set(k, v); }
    return v;
  },
  rankBadge(rank: Rank, size = 32): string {
    const k = `${rank}|${size}`;
    let v = badgeCache.get(k);
    if (!v) { v = renderBadge(rank, size).toDataURL(); badgeCache.set(k, v); }
    return v;
  },
};

export default art;
export { FRAME_W, FRAME_H };
