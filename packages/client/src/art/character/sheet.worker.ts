/// <reference lib="webworker" />
// Paints character and monster frames off the main thread (see ../paintPool.ts).
import type { MobDef } from '@fate/shared';
import { planCharacterSheet, renderPose, type LookInput } from './sheet';
import { planMobSheet } from '../mobs';

export type PaintSource = { look: LookInput } | { mob: MobDef };
export interface PaintRequest { key: string; src: PaintSource; K: number; frames: number[] }
export interface PaintReply { key: string; frames: number[]; bitmaps: ImageBitmap[] }

type Painter = (i: number) => HTMLCanvasElement;
const painters = new Map<string, Painter>();

function plan({ src, K }: PaintRequest): Painter {
  if ('mob' in src) return planMobSheet(src.mob, K).paint;
  const p = planCharacterSheet(src.look);
  return (i) => renderPose(p.kit, src.look, p.poses[i].pose, p.seed, K);
}

function painterOf(q: PaintRequest): Painter {
  let p = painters.get(q.key);
  if (!p) {
    if (painters.size >= 40) painters.delete(painters.keys().next().value!);
    p = plan(q);
    painters.set(q.key, p);
  }
  return p;
}

self.onmessage = (e: MessageEvent<PaintRequest>) => {
  const q = e.data, paint = painterOf(q);
  // makeCanvas returns an OffscreenCanvas in a worker
  const bitmaps = q.frames.map((i) => (paint(i) as unknown as OffscreenCanvas).transferToImageBitmap());
  const reply: PaintReply = { key: q.key, frames: q.frames, bitmaps };
  self.postMessage(reply, bitmaps);
};
