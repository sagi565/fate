// ---------------------------------------------------------------------------
// Art resolution. Every procedural texture is authored in WORLD units (a
// character frame is 48×64, a terrain cell 16 px) but painted at `artRes()`
// texels per world unit, so the art stays crisp when the camera zooms the
// 640×360 world up to 1080p / 1440p / 4K. Phaser frames are registered at
// their world size (see ../phaser.ts), so sprites, origins and physics never
// see the extra texels.
// ---------------------------------------------------------------------------

let RES = 3;

/** Texels per world unit for newly generated textures (2..4). */
export function artRes(): number { return RES; }

/** Called once by the client from the display zoom (backbuffer px per world px). */
export function setArtRes(r: number): void {
  RES = Math.max(1, Math.min(4, Math.round(r)));
}

const TAG = new WeakMap<HTMLCanvasElement, number>();

/** Marks a canvas as painted at `res` texels per world unit. Returns the canvas. */
export function tagRes<T extends HTMLCanvasElement>(c: T, res: number): T {
  TAG.set(c, res);
  return c;
}

/** Texels per world unit of a canvas (1 if it was never tagged). */
export function resOf(c: HTMLCanvasElement): number {
  return TAG.get(c) ?? 1;
}
