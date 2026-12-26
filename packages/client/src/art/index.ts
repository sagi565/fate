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
import { lookSeed, ANIM_ORDER, renderPose, LookInput, planCharacterSheet, SHEET_COLS } from './character/sheet';
import { makeKit } from './character/kit';
import { buildAnims } from './character/pose';
import { FRAME_W, FRAME_H } from './character/draw';
import { planMobSheet, mobBodySize, MOB_ANIMS } from './mobs';
import { npcLook } from './npc';
import { buildMap as buildMapImpl } from './map/build';
import { buildVisualSheet } from './visuals';
import { renderIcon } from './icons';
import { renderPortrait } from './portrait';
import { renderBadge } from './badge';
import { renderAuraSheet, AURA_W, AURA_H, AURA_FRAMES } from './aura';
import { addSheet, addAnim } from './phaser';
import { hashStr } from './core/rng';
import { artRes } from './core/res';
import { addProgressiveSheet } from './progressive';
import type { AnimName } from './character/pose';

export const CHARACTER_FEET_Y = 61;
export const mobFeetOffset = 3;

const auraKeys = new Map<string, string | null>();
export function characterAuraKey(key: string): string | null { return auraKeys.get(key) ?? null; }

function toLook(look: CharacterLook): LookInput {
  return { appearance: look.appearance, palette: look.palette, elements: look.elements, rank: look.rank, rankPower: look.rankPower, flags: look.flags };
}

/** Paint priority: what a player sees first. */
const CHAR_PRIORITY: AnimName[] = ['idle', 'walk', 'jump', 'fall', 'attack', 'cast', 'hit', 'dash', 'climb', 'dead'];
/** Everything else on the sheet (the skill-pose anims `pose:<id>`) paints after the core set. */
const CHAR_ORDER: AnimName[] = [...CHAR_PRIORITY, ...ANIM_ORDER.filter((a) => !CHAR_PRIORITY.includes(a))];

function ensureCharacter(scene: Phaser.Scene, look: CharacterLook): string {
  const L = toLook(look);
  const key = `ch_${hashStr(lookSeed(L)).toString(36)}`;
  if (!scene.textures.exists(key)) {
    const P = planCharacterSheet(L);
    const K = artRes();
    const starts = P.poses.map((p) => P.anims[p.anim].start);
    addProgressiveSheet(scene, key, {
      fw: FRAME_W, fh: FRAME_H, K, cols: SHEET_COLS, total: P.total,
      paint: (i) => renderPose(P.kit, L, P.poses[i].pose, P.seed, K),
      groupStart: (i) => starts[i],
      worker: { src: { look: L }, core: CHAR_PRIORITY.reduce((n, a) => n + P.anims[a].count, 0) },
      order: CHAR_ORDER.flatMap((a) => Array.from({ length: P.anims[a].count }, (_, k) => P.anims[a].start + k)),
    }, [P.anims.idle.start]);
    for (const a of ANIM_ORDER) {
      const s = P.anims[a];
      addAnim(scene, `${key}:${a}`, key, s.start, s.count, s.fps, s.loop);
    }
    const aura = renderAuraSheet(L.appearance.auraStyle, L.palette.glow, L.elements[0] ?? 'none', L.rank, L.rankPower);
    if (aura) {
      const ak = `${key}__aura`;
      addSheet(scene, ak, aura, AURA_W, AURA_H, AURA_FRAMES);
      addAnim(scene, `${key}:aura`, ak, 0, AURA_FRAMES, L.rank === 'S' ? 14 : 10, true);
      auraKeys.set(key, ak);
    } else auraKeys.set(key, null);
  }
  return key;
}

function ensureMob(scene: Phaser.Scene, mob: MobDef): string {
  const key = `mob_${mob.id}_${hashStr(JSON.stringify(mob.look) + mob.element + mob.boss).toString(36)}`;
  if (!scene.textures.exists(key)) {
    const P = planMobSheet(mob);
    const starts: number[] = [];
    for (const a of MOB_ANIMS) for (let k = 0; k < P.anims[a].count; k++) starts.push(P.anims[a].start);
    addProgressiveSheet(scene, key, {
      fw: P.fw, fh: P.fh, K: P.K, cols: P.cols, total: P.total, paint: P.paint, groupStart: (i) => starts[i],
      worker: { src: { mob }, core: P.anims.idle.count + P.anims.walk.count },
    });
    // frames carry an animation margin: actors size bars, shadows and hit effects by the body instead
    scene.textures.get(key).customData = { body: mobBodySize(mob) };
    for (const a of MOB_ANIMS) { const s = P.anims[a]; addAnim(scene, `${key}:${a}`, key, s.start, s.count, s.fps, s.loop); }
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
    const K = artRes();
    addProgressiveSheet(scene, key, {
      fw: FRAME_W, fh: FRAME_H, K, cols: idle.frames.length, total: idle.frames.length,
      paint: (i) => renderPose(kit, L, idle.frames[i], seed, K),
      groupStart: () => 0,
    }, [0]);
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
/** DOM images are shown at up to ~2.5× their nominal size (UI scale × device pixels): paint them big. */
function domScale(): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.max(2, Math.min(4, Math.ceil(dpr * 2)));
}
const portraitCache = new Map<string, string>();
const badgeCache = new Map<string, string>();

const stripCache = new Map<string, IdleStrip>();
export interface IdleStrip { url: string; frames: number; fps: number; frameW: number; frameH: number }
/** Full-body idle animation for the DOM (home screen): one horizontal strip of frames, painted at `res` texels per unit. */
function idleStrip(look: CharacterLook, res = 6): IdleStrip {
  const L = toLook(look);
  const k = `${lookSeed(L)}|${res}`;
  let v = stripCache.get(k);
  if (v) return v;
  const P = planCharacterSheet(L);
  const a = P.anims.idle;
  const poses = P.poses.filter((p) => p.anim === 'idle');
  const c = document.createElement('canvas');
  c.width = FRAME_W * res * poses.length; c.height = FRAME_H * res;
  const g = c.getContext('2d')!;
  poses.forEach((p, i) => g.drawImage(renderPose(P.kit, L, p.pose, P.seed, res), i * FRAME_W * res, 0));
  v = { url: c.toDataURL(), frames: poses.length, fps: a.fps, frameW: FRAME_W, frameH: FRAME_H };
  stripCache.set(k, v);
  return v;
}

export const art: ArtApi = {
  idleStrip,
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
    if (!v) { v = renderPortrait(L, Math.round(size * domScale())).toDataURL(); portraitCache.set(k, v); }
    return v;
  },
  rankBadge(rank: Rank, size = 32): string {
    const k = `${rank}|${size}`;
    let v = badgeCache.get(k);
    if (!v) { v = renderBadge(rank, Math.round(size * domScale())).toDataURL(); badgeCache.set(k, v); }
    return v;
  },
};

export default art;
export { FRAME_W, FRAME_H };
