/// <reference lib="webworker" />
// Paints character frames off the main thread (see ../paintPool.ts).
import { planCharacterSheet, renderPose, type LookInput } from './sheet';

export interface PaintRequest { key: string; look: LookInput; K: number; frames: number[] }
export interface PaintReply { key: string; frames: number[]; bitmaps: ImageBitmap[] }

const plans = new Map<string, ReturnType<typeof planCharacterSheet>>();

function planOf(q: PaintRequest): ReturnType<typeof planCharacterSheet> {
  let p = plans.get(q.key);
  if (!p) {
    if (plans.size >= 40) plans.delete(plans.keys().next().value!);
    p = planCharacterSheet(q.look);
    plans.set(q.key, p);
  }
  return p;
}

self.onmessage = (e: MessageEvent<PaintRequest>) => {
  const q = e.data, p = planOf(q);
  // makeCanvas returns an OffscreenCanvas in a worker
  const bitmaps = q.frames.map((i) => (renderPose(p.kit, q.look, p.poses[i].pose, p.seed, q.K) as unknown as OffscreenCanvas).transferToImageBitmap());
  const reply: PaintReply = { key: q.key, frames: q.frames, bitmaps };
  self.postMessage(reply, bitmaps);
};
