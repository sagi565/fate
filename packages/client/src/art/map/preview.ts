// Static map preview (no Phaser) — used by the art gallery for visual QA.
import type { MapDef } from '@fate/shared';
import { planMap, MapPlan } from './plan';
import { renderSky, renderClouds, renderLayer } from './background';
import { renderPortalSheet, PORTAL_W, PORTAL_H } from './portal';
import { makeCanvas, ctx2d } from '../core/raster';
import { RANK_HEX, hexToRgb, rgba } from '../core/color';

export function renderMapPreview(map: MapDef, camX: number, camY: number, vw = 640, vh = 360, plan: MapPlan = planMap(map), time = 0): { canvas: HTMLCanvasElement; plan: MapPlan } {
  const t = plan.theme;
  const out = makeCanvas(vw, vh);
  const x = ctx2d(out);
  x.drawImage(renderSky(t, plan.seed, vw, vh), 0, 0);
  const groundV = map.groundY - camY;
  const tile = (cv: HTMLCanvasElement, f: number, yTop: number, drift = 0) => {
    const off = ((camX * f + drift) % cv.width + cv.width) % cv.width;
    for (let dx = -off; dx < vw; dx += cv.width) x.drawImage(cv, Math.round(dx), Math.round(yTop));
  };
  const clouds = renderClouds(t, plan.seed);
  if (clouds) tile(clouds, 0.05, 0, time * 0.004);
  t.layers.forEach((L, i) => {
    const cv = renderLayer(t, i, plan.seed);
    const f = L.factor;
    const bottomV = f * groundV + (1 - f) * vh * 0.8;
    tile(cv, f, bottomV - 360);
  });
  for (const c of plan.chunks) x.drawImage(c.canvas, Math.round(c.x0 - camX), Math.round(-camY));
  // lights
  x.globalCompositeOperation = 'lighter';
  for (const l of plan.lights) {
    const lx = l.wx - camX, ly = l.wy - camY, r = l.r * 1.2;
    const g = x.createRadialGradient(lx, ly, 0, lx, ly, r);
    g.addColorStop(0, rgba(hexToRgb(l.color), 0.45)); g.addColorStop(0.35, rgba(hexToRgb(l.color), 0.16)); g.addColorStop(1, rgba(hexToRgb(l.color), 0));
    x.fillStyle = g; x.fillRect(lx - r, ly - r, r * 2, r * 2);
  }
  for (const p of map.portals) {
    const color = p.rankReq ? RANK_HEX[p.rankReq] : '#7ad8ff';
    const sheet = renderPortalSheet(color);
    x.drawImage(sheet, 0, 0, PORTAL_W, PORTAL_H, Math.round(p.x - camX - PORTAL_W / 2), Math.round(p.y - camY - PORTAL_H + 2), PORTAL_W, PORTAL_H);
  }
  x.globalCompositeOperation = 'source-over';
  return { canvas: out, plan };
}
