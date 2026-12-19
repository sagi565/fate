// Animated portal: a glowing vortex of counter-rotating light ribbons, orbiting
// runes and rising motes over a soft column of light (additive, high-res).
import { makeCanvas, ctx2d } from '../core/raster';
import { hexToRgb, mix, rgba } from '../core/color';
import { artRes, tagRes } from '../core/res';

export const PORTAL_W = 44, PORTAL_H = 72, PORTAL_FRAMES = 12;

export function renderPortalSheet(color: string): HTMLCanvasElement {
  const c = hexToRgb(color);
  const K = artRes();
  const sheet = tagRes(makeCanvas(PORTAL_W * PORTAL_FRAMES * K, PORTAL_H * K), K);
  const sx = ctx2d(sheet);
  const white = mix(c, [255, 255, 255], 0.75);
  for (let f = 0; f < PORTAL_FRAMES; f++) {
    const ph = (f / PORTAL_FRAMES) * Math.PI * 2;
    sx.save();
    sx.scale(K, K);
    sx.translate(f * PORTAL_W, 0);
    sx.beginPath(); sx.rect(0, 0, PORTAL_W, PORTAL_H); sx.clip();
    const x = sx;
    const cx = PORTAL_W / 2, cy = PORTAL_H - 30;
    // soft column of light
    const g = x.createRadialGradient(cx, cy, 2, cx, cy, 26);
    g.addColorStop(0, rgba(mix(c, [255, 255, 255], 0.6), 0.8));
    g.addColorStop(0.45, rgba(c, 0.4));
    g.addColorStop(1, rgba(c, 0));
    x.save(); x.translate(cx, cy); x.scale(0.62, 1.05); x.translate(-cx, -cy);
    x.fillStyle = g; x.fillRect(0, 0, PORTAL_W, PORTAL_H); x.restore();
    // ground glow
    const gg = x.createRadialGradient(cx, PORTAL_H - 3, 1, cx, PORTAL_H - 3, 20);
    gg.addColorStop(0, rgba(c, 0.6)); gg.addColorStop(1, rgba(c, 0));
    x.save(); x.translate(cx, PORTAL_H - 3); x.scale(1, 0.25); x.translate(-cx, -(PORTAL_H - 3));
    x.fillStyle = gg; x.fillRect(0, 0, PORTAL_W, PORTAL_H); x.restore();
    // vortex ribbons: arcs of varying brightness, alternating spin
    const rx = 12, ry = 22;
    x.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const rr = 1 - k * 0.22, dir = k % 2 ? -1 : 1;
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2 + ph * dir + k;
        const len = 0.55 + 0.25 * Math.sin(i * 1.7 + k);
        const bright = (Math.sin(i * 2.3 + ph * 2 + k) + 1) / 2;
        x.strokeStyle = rgba(mix(c, [255, 255, 255], 0.25 + bright * 0.6), 0.35 + bright * 0.55);
        x.lineWidth = 1.6 - k * 0.35;
        x.beginPath(); x.ellipse(cx, cy, rx * rr, ry * rr, 0, a0, a0 + len); x.stroke();
      }
    }
    // inner bright core
    const core = x.createRadialGradient(cx, cy, 0, cx, cy, 9);
    core.addColorStop(0, rgba([255, 255, 255], 0.75)); core.addColorStop(0.5, rgba(white, 0.35)); core.addColorStop(1, rgba(c, 0));
    x.save(); x.translate(cx, cy); x.scale(0.7, 1.3); x.translate(-cx, -cy);
    x.fillStyle = core; x.fillRect(cx - 9, cy - 9, 18, 18); x.restore();
    // orbiting runes (four-point sparkles)
    for (let i = 0; i < 5; i++) {
      const a = ph + (i / 5) * Math.PI * 2;
      const px = cx + Math.cos(a) * (rx + 4), py = cy + Math.sin(a) * (ry + 3);
      const s = 1.3 + 0.4 * Math.sin(ph * 2 + i);
      const sg = x.createRadialGradient(px, py, 0, px, py, s * 2.5);
      sg.addColorStop(0, rgba(white, 0.7)); sg.addColorStop(1, rgba(c, 0));
      x.fillStyle = sg; x.fillRect(px - s * 2.5, py - s * 2.5, s * 5, s * 5);
      x.fillStyle = rgba([255, 255, 255], 0.95);
      x.beginPath(); x.moveTo(px, py - s); x.quadraticCurveTo(px + 0.15, py - 0.15, px + s, py); x.quadraticCurveTo(px + 0.15, py + 0.15, px, py + s);
      x.quadraticCurveTo(px - 0.15, py + 0.15, px - s, py); x.quadraticCurveTo(px - 0.15, py - 0.15, px, py - s); x.fill();
    }
    // rising motes
    for (let i = 0; i < 7; i++) {
      const t = ((f / PORTAL_FRAMES) + i / 7) % 1;
      const px = cx - 8 + ((i * 37) % 17), py = PORTAL_H - 6 - t * 50;
      const mg = x.createRadialGradient(px, py, 0, px, py, 1.6);
      mg.addColorStop(0, rgba(white, 1 - t)); mg.addColorStop(1, rgba(c, 0));
      x.fillStyle = mg; x.fillRect(px - 1.6, py - 1.6, 3.2, 3.2);
    }
    sx.restore();
  }
  return sheet;
}
