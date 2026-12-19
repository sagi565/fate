// Thin bridge: canvases -> Phaser textures/anims (cached by key).
import type Phaser from 'phaser';
import { makeCanvas, ctx2d } from './core/raster';

export function addSheet(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement, fw: number, fh: number, count?: number): void {
  const tm = scene.textures;
  if (tm.exists(key)) return;
  const tex = tm.addCanvas(key, canvas);
  if (!tex) return;
  const cols = Math.floor(canvas.width / fw), rows = Math.floor(canvas.height / fh);
  const n = count ?? cols * rows;
  for (let i = 0; i < n; i++) tex.add(i, 0, (i % cols) * fw, Math.floor(i / cols) * fh, fw, fh);
  tex.setFilter(1 as Phaser.Textures.FilterMode); // NEAREST
}

export function addImage(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement, smooth = false): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.addCanvas(key, canvas);
  if (tex && !smooth) tex.setFilter(1 as Phaser.Textures.FilterMode);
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
  const s = 64;
  const c = makeCanvas(s, s);
  const x = ctx2d(c);
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  scene.textures.addCanvas(key, c);
  return key;
}
