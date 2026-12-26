// Builds a full character spritesheet (all animations, 48x64 frames) on a canvas.
import type { Appearance, Palette } from '@fate/shared';
import { Raster, makeCanvas, ctx2d } from '../core/raster';
import { artRes, tagRes } from '../core/res';
import { rgba, mix } from '../core/color';
import { hashStr } from '../core/rng';
import { makeKit, Kit } from './kit';
import { buildAnims, AnimName, Pose, BASE_ANIMS, POSE_ANIMS } from './pose';
import { drawCharacter, FRAME_W, FRAME_H, ANCHOR_X, ANCHOR_Y } from './draw';

/** Sheet order: the ten base animations, then one caster animation per skill pose (`pose:<SkillPose>`). */
export const ANIM_ORDER: AnimName[] = [...BASE_ANIMS, ...POSE_ANIMS];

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
    l.elements.join('+'), l.rank, (l.flags ?? []).join('+'), ...(a.style ? [styleKey(a.style)] : [])].join('|');
}

/** Stable key of the design-v2 detail layer (sorted keys, so field order never changes the texture key). */
function styleKey(s: NonNullable<Appearance['style']>): string {
  return Object.keys(s).sort().map((k) => `${k}=${(s as unknown as Record<string, unknown>)[k] ?? ''}`).join(',');
}

/** Renders one pose: a FRAME_W×FRAME_H (world units) canvas painted at `res`. */
export function renderPose(kit: Kit, look: LookInput, pose: Pose, seed: number, res = artRes()): HTMLCanvasElement {
  const r = new Raster(FRAME_W, FRAME_H, res);
  const K = r.K;
  const flags = [...(look.flags ?? []), ...look.elements.map((e) => `elem:${e}`)];
  drawCharacter(r, kit, look.appearance, pose, { rank: look.rank, flags, seed, rankPower: look.rankPower });
  let cv = r.resolve({ rim: kit.rim, rimStrength: 0.16, glowAlpha: 0.7, cel: 1, ink: 0.45, outlineWidth: 0.7 });
  const fresh = () => { const c = makeCanvas(FRAME_W * K, FRAME_H * K); const x = ctx2d(c); x.scale(K, K); return { c, x }; };
  if (pose.rot) {
    const { c, x } = fresh();
    // pivot at the torso so the body lands lying on the ground line
    // (chibi body: the big head's back rests on the ground line)
    // (mid-fall the torso rides over the heels, so nothing sinks below the ground)
    const a = (Math.abs(pose.rot) * Math.PI) / 180, s = Math.sin(a);
    x.translate(ANCHOR_X + 4 * s, ANCHOR_Y - 15 * Math.cos(a) - 4 * s - 7.5 * s ** 4);
    x.rotate((pose.rot * Math.PI) / 180);
    x.drawImage(cv, -ANCHOR_X, -(ANCHOR_Y - 15), FRAME_W, FRAME_H);
    cv = c;
  }
  if (pose.after) {
    // afterimage streak (dash): tinted silhouettes trailing behind
    const { c, x } = fresh();
    const sil = makeCanvas(FRAME_W * K, FRAME_H * K);
    const sx = ctx2d(sil);
    sx.drawImage(cv, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = rgba(mix(kit.glow, [255, 255, 255], 0.3), 1);
    sx.fillRect(0, 0, sil.width, sil.height);
    for (const [dx, al] of [[-11, 0.12], [-8, 0.2], [-5, 0.34]] as const) {
      x.globalAlpha = al * pose.after;
      x.drawImage(sil, dx, 0, FRAME_W, FRAME_H);
    }
    x.globalAlpha = 1;
    x.drawImage(cv, 0, 0, FRAME_W, FRAME_H);
    cv = c;
  }
  if (pose.alpha !== undefined && pose.alpha < 1) {
    const { c, x } = fresh();
    x.globalAlpha = pose.alpha;
    x.drawImage(cv, 0, 0, FRAME_W, FRAME_H);
    cv = c;
  }
  return tagRes(cv, K);
}

/** Keeps a sheet of up to ~220 frames under 4096 texels a side at res 4 (a frame is 192×256 there). */
export const SHEET_COLS = 14;

/** Frame layout of a character sheet (no painting). */
export function planCharacterSheet(look: LookInput) {
  const seedStr = lookSeed(look);
  const seed = hashStr(seedStr);
  const kit = makeKit(look.appearance, look.palette, look.elements, seedStr);
  const specs = buildAnims(look.appearance, seed % 3);
  const anims = {} as CharacterSheet['anims'];
  const poses: { idx: number; anim: AnimName; pose: Pose }[] = [];
  let idx = 0;
  for (const name of ANIM_ORDER) {
    const s = specs[name];
    anims[name] = { start: idx, count: s.frames.length, fps: s.fps, loop: s.loop };
    for (const p of s.frames) poses.push({ idx: idx++, anim: name, pose: p });
  }
  return { seed, kit, anims, poses, total: idx };
}

export function buildCharacterSheet(look: LookInput, res = artRes()): CharacterSheet {
  const P = planCharacterSheet(look);
  const cols = SHEET_COLS;
  const rows = Math.ceil(P.total / cols);
  const canvas = tagRes(makeCanvas(cols * FRAME_W * res, rows * FRAME_H * res), res);
  const ctx = ctx2d(canvas);
  for (const { idx, pose } of P.poses) {
    const f = renderPose(P.kit, look, pose, P.seed, res);
    ctx.drawImage(f, (idx % cols) * FRAME_W * res, Math.floor(idx / cols) * FRAME_H * res);
  }
  return { canvas, frameW: FRAME_W, frameH: FRAME_H, anims: P.anims, kit: P.kit };
}

export function frameRect(i: number, cols = SHEET_COLS): [number, number, number, number] {
  return [(i % cols) * FRAME_W, Math.floor(i / cols) * FRAME_H, FRAME_W, FRAME_H];
}
