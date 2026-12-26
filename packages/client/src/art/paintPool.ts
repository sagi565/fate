// ---------------------------------------------------------------------------
// Worker pool for character sheets. A crowd entering the map needs thousands
// of painted frames; doing that on the main thread stalls the game for
// minutes. Frames are requested in small chunks, the core animations of every
// waiting character before anyone's skill poses. If workers are unavailable
// or fail, the caller gets its frames back and paints them itself.
// ---------------------------------------------------------------------------
import type { LookInput } from './character/sheet';
import type { PaintReply, PaintRequest } from './character/sheet.worker';

export interface PaintJob {
  key: string; look: LookInput; K: number;
  /** frame indices in paint order; the first `core` of them go before any other job's remainder */
  frames: number[]; core: number;
  onFrame(i: number, bmp: ImageBitmap): void;
  /** frames the pool could not paint */
  onFail(frames: number[]): void;
  alive(): boolean;
}

interface Chunk { job: PaintJob; frames: number[] }
interface Slot { worker: Worker; busy: Chunk | null }

const CHUNK = 4;
const queues: [Chunk[], Chunk[]] = [[], []];
let slots: Slot[] | null = null;
let broken = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined';

function start(): Slot[] {
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2));
  return Array.from({ length: n }, () => {
    const slot: Slot = { worker: new Worker(new URL('./character/sheet.worker.ts', import.meta.url), { type: 'module' }), busy: null };
    slot.worker.onmessage = (e: MessageEvent<PaintReply>) => {
      const c = slot.busy;
      slot.busy = null;
      if (c) e.data.frames.forEach((i, k) => { if (c.job.alive()) c.job.onFrame(i, e.data.bitmaps[k]); e.data.bitmaps[k].close(); });
      feed(slot);
    };
    slot.worker.onerror = (e) => { e.preventDefault(); fail(e.message); };
    return slot;
  });
}

/** Workers cannot run here: hand everything back to the main thread. */
function fail(why: string): void {
  if (broken) return;
  broken = true;
  console.warn(`[art] sheet workers unavailable (${why}), painting on the main thread`);
  const left = new Map<PaintJob, number[]>();
  const add = (c: Chunk | null) => { if (c) left.set(c.job, [...(left.get(c.job) ?? []), ...c.frames]); };
  for (const s of slots ?? []) { add(s.busy); s.worker.terminate(); }
  for (const q of queues) { q.forEach(add); q.length = 0; }
  slots = null;
  for (const [job, frames] of left) if (job.alive()) job.onFail(frames);
}

function feed(slot: Slot): void {
  if (broken || slot.busy) return;
  for (const q of queues) {
    while (q.length) {
      const c = q.shift()!;
      if (!c.job.alive()) continue;
      slot.busy = c;
      const req: PaintRequest = { key: c.job.key, look: c.job.look, K: c.job.K, frames: c.frames };
      slot.worker.postMessage(req);
      return;
    }
  }
}

/** Returns false when workers are not available (the caller must paint). */
export function paintInWorkers(job: PaintJob): boolean {
  if (broken) return false;
  try { slots ??= start(); } catch (e) { fail(String(e)); return false; }
  const core = job.frames.slice(0, job.core), rest = job.frames.slice(job.core);
  for (let i = 0; i < core.length; i += CHUNK) queues[0].push({ job, frames: core.slice(i, i + CHUNK) });
  for (let i = 0; i < rest.length; i += CHUNK) queues[1].push({ job, frames: rest.slice(i, i + CHUNK) });
  slots.forEach(feed);
  return true;
}

/** Frames still being painted by workers. */
export function pendingWorkerFrames(): number {
  const n = (cs: Chunk[]) => cs.reduce((a, c) => a + (c.job.alive() ? c.frames.length : 0), 0);
  return n(queues[0]) + n(queues[1]) + n((slots ?? []).flatMap((s) => (s.busy ? [s.busy] : [])));
}
