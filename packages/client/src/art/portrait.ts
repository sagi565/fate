// Head-and-shoulders portrait (data URL) from the idle frame, with an
// element-tinted backdrop and vignette, painted at the output resolution.
import { makeCanvas, ctx2d } from './core/raster';
import { hexToRgb, mix, rgba, ELEMENT_HEX } from './core/color';
import { LookInput, renderPose, lookSeed } from './character/sheet';
import { makeKit } from './character/kit';
import { buildAnims } from './character/pose';
import { hashStr } from './core/rng';

export function renderPortrait(look: LookInput, size = 64): HTMLCanvasElement {
  const seedStr = lookSeed(look);
  const seed = hashStr(seedStr);
  const kit = makeKit(look.appearance, look.palette, look.elements, seedStr);
  const pose = { ...buildAnims(look.appearance, seed % 3).idle.frames[0], eyes: 'open' as const, mouth: 'smile' as const };
  // crop: head + shoulders (31×31 world-unit window centred on the face)
  const crop = 31;
  const Q = Math.max(2, Math.min(8, Math.ceil(size / crop)));
  const frame = renderPose(kit, look, pose, seed, Q);
  const cx = 25.5, cy = 16.5;
  const out = makeCanvas(size, size);
  const x = ctx2d(out);
  const el = hexToRgb(ELEMENT_HEX[look.elements[0] ?? 'none'] ?? '#8890a0');
  const glow = hexToRgb(look.palette.glow || '#ffffff');
  const g = x.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.5, size * 0.75);
  g.addColorStop(0, rgba(mix(glow, [255, 255, 255], 0.3), 1));
  g.addColorStop(0.5, rgba(mix(el, [40, 30, 60], 0.45), 1));
  g.addColorStop(1, rgba(mix(el, [12, 8, 20], 0.85), 1));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  // soft rim light behind the head
  const rg = x.createRadialGradient(size * 0.52, size * 0.45, 0, size * 0.52, size * 0.45, size * 0.5);
  rg.addColorStop(0, rgba(mix(glow, [255, 255, 255], 0.5), 0.35)); rg.addColorStop(1, rgba(glow, 0));
  x.fillStyle = rg; x.fillRect(0, 0, size, size);
  x.drawImage(frame, (cx - crop / 2) * Q, (cy - 1) * Q, crop * Q, crop * Q, 0, 0, size, size);
  // vignette
  const vg = x.createRadialGradient(size / 2, size / 2, size * 0.35, size / 2, size / 2, size * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(6,4,12,0.45)');
  x.fillStyle = vg; x.fillRect(0, 0, size, size);
  return out;
}
