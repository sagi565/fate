// ---------------------------------------------------------------------------
// Progressive sprite sheets. High-resolution sheets take a few hundred ms to
// paint, so a new character must never freeze the game: the first frame is
// painted at once and copied into every slot (the sprite is visible and
// correctly framed immediately), then the remaining frames are painted in
// small slices between animation frames, re-uploading the texture as they
// land. Each animation's first painted frame also stands in for its other
// frames until they are ready.
// ---------------------------------------------------------------------------
import type Phaser from 'phaser';
import { makeCanvas, ctx2d } from './core/raster';
import { tagRes } from './core/res';
import { addSheet, patchTexture, refreshTexture } from './phaser';
import { paintInWorkers, pendingWorkerFrames } from './paintPool';
import type { PaintSource } from './character/sheet.worker';

export interface SheetPlan {
  /** frame size in world units */
  fw: number; fh: number;
  /** texels per world unit */
  K: number;
  cols: number;
  total: number;
  /** paints frame i (a fw×fh world-unit canvas at K) */
  paint(i: number): HTMLCanvasElement;
  /** first frame index of the animation each frame belongs to */
  groupStart(i: number): number;
  /** paint order (defaults to 0..total-1) */
  order?: number[];
  /** lets workers paint the frames; the first `core` of `order` come first */
  worker?: { src: PaintSource; core: number };
}

interface Job {
  scene: Phaser.Scene; key: string; plan: SheetPlan;
  ctx: CanvasRenderingContext2D; queue: number[]; painted: Set<number>; dirty: number;
}

const jobs: Job[] = [];
let scheduled = false;
const BUDGET_MS = 7;
/** Frames painted between texture re-uploads (each one sends the whole sheet to the GPU). */
const UPLOAD_EVERY = 12;

function slot(p: SheetPlan, i: number): [number, number] {
  return [(i % p.cols) * p.fw * p.K, Math.floor(i / p.cols) * p.fh * p.K];
}

/** `put` runs for every slot the frame was copied into. */
function paintInto(job: Job, i: number, f: CanvasImageSource = job.plan.paint(i), put?: (x: number, y: number) => void): void {
  const p = job.plan;
  const [x, y] = slot(p, i);
  const W = p.fw * p.K, H = p.fh * p.K;
  job.ctx.clearRect(x, y, W, H);
  job.ctx.drawImage(f, x, y);
  put?.(x, y);
  job.painted.add(i);
  // stand-in for not-yet-painted frames of the same animation
  const g = p.groupStart(i);
  for (let k = g; k < p.total && p.groupStart(k) === g; k++) {
    if (job.painted.has(k)) continue;
    const [tx, ty] = slot(p, k);
    job.ctx.clearRect(tx, ty, W, H);
    job.ctx.drawImage(f, tx, ty);
    put?.(tx, ty);
  }
}

let scratch: CanvasRenderingContext2D | null = null;

/** Paints the job's queue in workers and patches each finished frame into the texture. */
function offload(job: Job, w: NonNullable<SheetPlan['worker']>): boolean {
  const { scene, key, plan } = job;
  const done = new Set(job.painted);
  return paintInWorkers({
    key, src: w.src, K: plan.K, frames: job.queue, core: (plan.order ?? Array.from({ length: plan.total }, (_, i) => i)).slice(0, w.core).filter((i) => !done.has(i)).length,
    alive: () => !!scene.sys && !!scene.textures?.exists(key),
    onFrame: (i, bmp) => {
      scratch ??= ctx2d(makeCanvas(bmp.width, bmp.height));
      const c = scratch.canvas;
      if (c.width !== bmp.width || c.height !== bmp.height) { c.width = bmp.width; c.height = bmp.height; }
      scratch.clearRect(0, 0, c.width, c.height);
      scratch.drawImage(bmp, 0, 0);
      let patched = true;
      paintInto(job, i, bmp, (x, y) => { patched = patched && patchTexture(scene, key, c, x, y); });
      if (!patched) refreshTexture(scene, key);
    },
    onFail: (frames) => { job.queue = frames; jobs.push(job); schedule(); },
  });
}

function pump(): void {
  scheduled = false;
  const t0 = performance.now();
  while (jobs.length && performance.now() - t0 < BUDGET_MS) {
    const job = jobs[0];
    if (!job.scene.sys || !job.scene.textures || !job.scene.textures.exists(job.key)) { jobs.shift(); continue; }
    const i = job.queue.shift();
    if (i !== undefined && !job.painted.has(i)) { paintInto(job, i); job.dirty++; }
    if (!job.queue.length || job.dirty >= UPLOAD_EVERY) { refreshTexture(job.scene, job.key); job.dirty = 0; }
    if (!job.queue.length) jobs.shift();
  }
  if (jobs.length) schedule();
}

function schedule(): void {
  if (scheduled) return;
  scheduled = true;
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(pump, 0));
  else setTimeout(pump, 16);
}

/**
 * Registers `key` as a sprite sheet that paints itself progressively.
 * `eager` frames are painted synchronously before the texture is created.
 */
export function addProgressiveSheet(scene: Phaser.Scene, key: string, plan: SheetPlan, eager: number[] = [0]): void {
  if (scene.textures.exists(key)) return;
  const rows = Math.ceil(plan.total / plan.cols);
  const canvas = tagRes(makeCanvas(plan.cols * plan.fw * plan.K, rows * plan.fh * plan.K), plan.K);
  const ctx = ctx2d(canvas);
  const job: Job = { scene, key, plan, ctx, queue: [], painted: new Set(), dirty: 0 };
  for (const i of eager) paintInto(job, i);
  // anything still blank borrows the very first frame
  const first = eager[0] ?? 0;
  const [fx, fy] = slot(plan, first);
  const W = plan.fw * plan.K, H = plan.fh * plan.K;
  for (let k = 0; k < plan.total; k++) {
    if (job.painted.has(k) || plan.groupStart(k) === plan.groupStart(first)) continue;
    const [tx, ty] = slot(plan, k);
    ctx.drawImage(canvas, fx, fy, W, H, tx, ty, W, H);
  }
  addSheet(scene, key, canvas, plan.fw, plan.fh, plan.total);
  job.queue = (plan.order ?? Array.from({ length: plan.total }, (_, i) => i)).filter((i) => !job.painted.has(i));
  if (!job.queue.length || (plan.worker && offload(job, plan.worker))) return;
  jobs.push(job);
  schedule();
}

/** Frames still waiting to be painted (QA / tests). */
export function pendingFrames(): number {
  return jobs.reduce((n, j) => n + j.queue.length, pendingWorkerFrames());
}
