// Builds a full character spritesheet (all animations, 48x64 frames) on a canvas.
import type { Appearance, Palette } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from '../core/raster';
import { rgba, mix } from '../core/color';
import { hashStr } from '../core/rng';
import { makeKit, Kit } from './kit';
import { buildAnims, AnimName, Pose } from './pose';
import { drawCharacter, FRAME_W, FRAME_H, ANCHOR_X, ANCHOR_Y } from './draw';

export const ANIM_ORDER: AnimName[] = ['idle', 'walk', 'jump', 'fall', 'climb', 'cast', 'attack', 'hit', 'dead', 'dash'];

export interface LookInput { appearance: Appearance; palette: Palette; elements: string[]; rank: string; rankPower: number; flags?: string[] }

export interface CharacterSheet {
  canvas: HTMLCanvasElement;
  frameW: number; frameH: number;
  anims: Record<AnimName, { start: number; count: number; fps: number; loop: boolean }>;
  kit: Kit;
}

export function lookSeed(l: LookInput): string {
  const a = l.appearance;
  return [a.bodyType, a.hairStyle, a.eyeStyle, a.outfit, a.headwear, a.accessory, a.weapon, a.auraStyle,
    l.palette.primary, l.palette.secondary, l.palette.accent, l.palette.skin, l.palette.hair, l.palette.glow,
    l.elements.join('+'), l.rank, (l.flags ?? []).join('+')].join('|');
}

export function renderPose(kit: Kit, look: LookInput, pose: Pose, seed: number): HTMLCanvasElement {
  const r = new Raster(FRAME_W, FRAME_H);
  const flags = [...(look.flags ?? []), ...look.elements.map((e) => `elem:${e}`)];
  drawCharacter(r, kit, look.appearance, pose, { rank: look.rank, flags, seed });
  let cv = r.resolve({ rim: kit.rim, rimStrength: 0.28, glowAlpha: 0.7 });
  if (pose.rot) {
    const out = makeCanvas(FRAME_W, FRAME_H);
    const x = ctx2d(out);
    // pivot at the torso so the body lands lying on the ground line
    x.translate(ANCHOR_X + 3, ANCHOR_Y - 7);
    x.rotate((pose.rot * Math.PI) / 180);
    x.drawImage(cv, -ANCHOR_X, -(ANCHOR_Y - 17));
    cv = out;
  }
  if (pose.after) {
    // afterimage streak (dash): tinted silhouettes trailing behind
    const out = makeCanvas(FRAME_W, FRAME_H);
    const x = ctx2d(out);
    const sil = makeCanvas(FRAME_W, FRAME_H);
    const sx = ctx2d(sil);
    sx.drawImage(cv, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = rgba(mix(kit.glow, [255, 255, 255], 0.3), 1);
    sx.fillRect(0, 0, FRAME_W, FRAME_H);
    for (const [dx, al] of [[-9, 0.18], [-5, 0.35]] as const) {
      x.globalAlpha = al * pose.after;
      x.drawImage(sil, dx, 0);
    }
    x.globalAlpha = 1;
    x.drawImage(cv, 0, 0);
    cv = out;
  }
  if (pose.alpha !== undefined && pose.alpha < 1) {
    const out = makeCanvas(FRAME_W, FRAME_H);
    const x = ctx2d(out);
    x.globalAlpha = pose.alpha;
    x.drawImage(cv, 0, 0);
    cv = out;
  }
  return cv;
}

export function buildCharacterSheet(look: LookInput): CharacterSheet {
  const seedStr = lookSeed(look);
  const seed = hashStr(seedStr);
  const kit = makeKit(look.appearance, look.palette, look.elements, seedStr);
  const specs = buildAnims(look.appearance, seed % 3);
  const total = ANIM_ORDER.reduce((n, k) => n + specs[k].frames.length, 0);
  const cols = 10;
  const rows = Math.ceil(total / cols);
  const canvas = makeCanvas(cols * FRAME_W, rows * FRAME_H);
  const ctx = ctx2d(canvas);
  const anims = {} as CharacterSheet['anims'];
  let idx = 0;
  for (const name of ANIM_ORDER) {
    const s = specs[name];
    anims[name] = { start: idx, count: s.frames.length, fps: s.fps, loop: s.loop };
    for (const p of s.frames) {
      const f = renderPose(kit, look, p, seed);
      ctx.drawImage(f, (idx % cols) * FRAME_W, Math.floor(idx / cols) * FRAME_H);
      idx++;
    }
  }
  return { canvas, frameW: FRAME_W, frameH: FRAME_H, anims, kit };
}

export function frameRect(i: number, cols = 10): [number, number, number, number] {
  return [(i % cols) * FRAME_W, Math.floor(i / cols) * FRAME_H, FRAME_W, FRAME_H];
}
