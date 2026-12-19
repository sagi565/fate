// Head-and-shoulders portrait (data URL) from the idle frame, with an
// element-tinted backdrop and vignette. Nearest-neighbour scaling only.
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
  const frame = renderPose(kit, look, pose, seed);
  // crop: head + shoulders (32x32 window centred on the face)
  const crop = 32;
  const cx = 25, cy = 19;
  const out = makeCanvas(size, size);
  const x = ctx2d(out);
  const el = hexToRgb(ELEMENT_HEX[look.elements[0] ?? 'none'] ?? '#8890a0');
  const glow = hexToRgb(look.palette.glow || '#ffffff');
  const g = x.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.5, size * 0.75);
  g.addColorStop(0, rgba(mix(glow, [255, 255, 255], 0.3), 1));
  g.addColorStop(0.5, rgba(mix(el, [40, 30, 60], 0.45), 1));
  g.addColorStop(1, rgba(mix(el, [12, 8, 20], 0.85), 1));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const scale = Math.max(1, Math.floor(size / crop));
  const dw = crop * scale;
  const off = Math.round((size - dw) / 2);
  x.imageSmoothingEnabled = false;
  x.drawImage(frame, cx - crop / 2, cy, crop, crop, off, size - dw, dw, dw);
  return out;
}
