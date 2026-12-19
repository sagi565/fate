// Animated portal: a pixel vortex ring of orbiting runes over a soft HD glow.
import { PixBuf } from '../core/pixbuf';
import { makeCanvas, ctx2d } from '../core/raster';
import { hexToRgb, mix, rgba, RGB } from '../core/color';

export const PORTAL_W = 44, PORTAL_H = 72, PORTAL_FRAMES = 8;

export function renderPortalSheet(color: string): HTMLCanvasElement {
  const c = hexToRgb(color);
  const sheet = makeCanvas(PORTAL_W * PORTAL_FRAMES, PORTAL_H);
  const sx = ctx2d(sheet);
  for (let f = 0; f < PORTAL_FRAMES; f++) {
    const ph = (f / PORTAL_FRAMES) * Math.PI * 2;
    const cv = makeCanvas(PORTAL_W, PORTAL_H);
    const x = ctx2d(cv);
    const cx = PORTAL_W / 2, cy = PORTAL_H - 30;
    // soft column of light
    const g = x.createRadialGradient(cx, cy, 2, cx, cy, 26);
    g.addColorStop(0, rgba(mix(c, [255, 255, 255], 0.6), 0.85));
    g.addColorStop(0.45, rgba(c, 0.45));
    g.addColorStop(1, rgba(c, 0));
    x.save(); x.translate(cx, cy); x.scale(0.62, 1.05); x.translate(-cx, -cy);
    x.fillStyle = g; x.fillRect(0, 0, PORTAL_W, PORTAL_H); x.restore();
    // ground glow
    const gg = x.createRadialGradient(cx, PORTAL_H - 3, 1, cx, PORTAL_H - 3, 20);
    gg.addColorStop(0, rgba(c, 0.6)); gg.addColorStop(1, rgba(c, 0));
    x.save(); x.translate(cx, PORTAL_H - 3); x.scale(1, 0.25); x.translate(-cx, -(PORTAL_H - 3));
    x.fillStyle = gg; x.fillRect(0, 0, PORTAL_W, PORTAL_H); x.restore();
    // pixel swirl
    const b = new PixBuf(PORTAL_W, PORTAL_H);
    const rx = 12, ry = 22;
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const rr = 1 - k * 0.22;
        const px = cx + Math.cos(a + ph * (k % 2 ? -1 : 1)) * rx * rr;
        const py = cy + Math.sin(a + ph * (k % 2 ? -1 : 1)) * ry * rr;
        const bright = (Math.sin(a * 3 + ph * 2 + k) + 1) / 2;
        const col: RGB = mix(c, [255, 255, 255], bright * 0.7);
        if (bright > 0.25 - k * 0.1) b.set(px, py, col, 0.5 + bright * 0.5);
      }
    }
    // orbiting runes
    for (let i = 0; i < 5; i++) {
      const a = ph + (i / 5) * Math.PI * 2;
      const px = cx + Math.cos(a) * (rx + 4), py = cy + Math.sin(a) * (ry + 3);
      const col = mix(c, [255, 255, 255], 0.8);
      b.set(px, py, col); b.set(px + 1, py, col, 0.6); b.set(px, py - 1, col, 0.6);
    }
    // rising motes
    for (let i = 0; i < 6; i++) {
      const t = ((f / PORTAL_FRAMES) + i / 6) % 1;
      const px = cx - 8 + ((i * 37) % 17), py = PORTAL_H - 6 - t * 50;
      b.set(px, py, mix(c, [255, 255, 255], 0.7), 1 - t);
    }
    x.drawImage(b.toCanvas(), 0, 0);
    sx.drawImage(cv, f * PORTAL_W, 0);
  }
  return sheet;
}
