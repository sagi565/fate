// Thin bridge: canvases -> Phaser textures/anims (cached by key).
//
// Canvases are painted at `resOf(canvas)` texels per world unit (see
// core/res.ts). The texture source is registered at its WORLD size, so every
// frame, sprite, origin and hit-box keeps world units while the GPU samples
// the full-resolution painting with smooth (linear) filtering.
import type Phaser from 'phaser';
import { makeCanvas, ctx2d } from './core/raster';
import { artRes, resOf, tagRes } from './core/res';

const LINEAR = 0 as Phaser.Textures.FilterMode;

/** Adds a canvas as a texture whose source reports world units. */
export function addCanvasTexture(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): Phaser.Textures.Texture | null {
  const tm = scene.textures;
  if (tm.exists(key)) return tm.get(key);
  // A plain (non-CanvasTexture) texture: no CPU read-back of big canvases.
  const tex = tm.addImage(key, canvas as unknown as HTMLImageElement);
  if (!tex) return null;
  const k = resOf(canvas);
  if (k !== 1) {
    const src = tex.source[0];
    src.width = canvas.width / k;
    src.height = canvas.height / k;
    tex.get('__BASE').setSize(src.width, src.height);
  }
  tex.setFilter(LINEAR);
  return tex;
}

/** Re-uploads a texture's canvas after it was painted further (progressive sheets). */
export function refreshTexture(scene: Phaser.Scene, key: string): void {
  if (!scene.textures.exists(key)) return;
  scene.textures.get(key).source[0]?.update();
}

/**
 * Uploads one region of a texture's canvas (texels, top-left origin) from `src`, instead of
 * re-sending the whole sheet. Returns false when there is no WebGL texture to patch.
 */
export function patchTexture(scene: Phaser.Scene, key: string, src: HTMLCanvasElement, x: number, y: number): boolean {
  if (!scene.textures.exists(key)) return false;
  const ts = scene.textures.get(key).source[0];
  const gl = (ts?.renderer as Phaser.Renderer.WebGL.WebGLRenderer | null)?.gl;
  const wrap = ts?.glTexture as unknown as { webGLTexture: WebGLTexture | null; flipY: boolean; pma: boolean; height: number } | null;
  if (!gl || gl.isContextLost() || !wrap?.webGLTexture) return false;
  gl.activeTexture(gl.TEXTURE0);
  const bound = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
  gl.bindTexture(gl.TEXTURE_2D, wrap.webGLTexture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, wrap.pma);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, wrap.flipY);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x, wrap.flipY ? (ts.image as HTMLCanvasElement).height - y - src.height : y, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.bindTexture(gl.TEXTURE_2D, bound);
  return true;
}

/** fw/fh are WORLD units (e.g. 48×64); the canvas may be painted at any resolution. */
export function addSheet(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement, fw: number, fh: number, count?: number): void {
  if (scene.textures.exists(key)) return;
  const tex = addCanvasTexture(scene, key, canvas);
  if (!tex) return;
  const k = resOf(canvas);
  const cols = Math.floor(canvas.width / k / fw + 1e-6), rows = Math.floor(canvas.height / k / fh + 1e-6);
  const n = count ?? cols * rows;
  for (let i = 0; i < n; i++) tex.add(i, 0, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh);
}

export function addImage(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement, _smooth = true): void {
  if (scene.textures.exists(key)) return;
  addCanvasTexture(scene, key, canvas);
}

export function addAnim(scene: Phaser.Scene, key: string, texKey: string, start: number, count: number, fps: number, loop: boolean): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({
    key,
    frames: Array.from({ length: count }, (_, i) => ({ key: texKey, frame: start + i })),
    frameRate: fps,
    repeat: loop ? -1 : 0,
  });
}

/** Shared soft radial light (white) used for lamps, crystals, portals; tint it. */
export function softLight(scene: Phaser.Scene): string {
  const key = 'fate_soft_light';
  if (scene.textures.exists(key)) return key;
  const k = Math.max(2, artRes());
  const s = 64 * k;
  const c = makeCanvas(s, s);
  const x = ctx2d(c);
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.2, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.06)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  addCanvasTexture(scene, key, tagRes(c, k));
  return key;
}
