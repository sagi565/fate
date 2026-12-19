// Static map preview (no Phaser) — used by the art gallery for visual QA.
// The output is painted at `scale` px per world unit (default: art resolution).
import type { MapDef } from '@fate/shared';
import { planMap, MapPlan } from './plan';
import { renderSky, renderClouds, renderLayer, renderRays } from './background';
import { renderPortalSheet, PORTAL_W, PORTAL_H } from './portal';
import { makeCanvas, ctx2d } from '../core/raster';
import { RANK_HEX, hexToRgb, rgba } from '../core/color';
import { artRes, resOf, tagRes } from '../core/res';

export function renderMapPreview(map: MapDef, camX: number, camY: number, vw = 640, vh = 360, plan: MapPlan = planMap(map), time = 0, scale = artRes()): { canvas: HTMLCanvasElement; plan: MapPlan } {
  const t = plan.theme;
  const out = tagRes(makeCanvas(vw * scale, vh * scale), scale);
  const x = ctx2d(out);
  x.scale(scale, scale);
  const draw = (cv: HTMLCanvasElement, dx: number, dy: number) => {
    const k = resOf(cv);
    x.drawImage(cv, dx, dy, cv.width / k, cv.height / k);
  };
  draw(renderSky(t, plan.seed, vw, vh), 0, 0);
  const groundV = map.groundY - camY;
  const tile = (cv: HTMLCanvasElement, f: number, yTop: number, drift = 0) => {
    const w = cv.width / resOf(cv);
    const off = ((camX * f + drift) % w + w) % w;
    for (let dx = -off; dx < vw; dx += w) draw(cv, dx, yTop);
  };
  const clouds = renderClouds(t, plan.seed);
  if (clouds) tile(clouds, 0.05, 0, time * 0.004);
  t.layers.forEach((L, i) => {
    const cv = renderLayer(t, i, plan.seed);
    const f = L.factor;
    const bottomV = f * groundV + (1 - f) * vh * 0.8;
    tile(cv, f, bottomV - 360);
  });
  const rays = renderRays(t, plan.seed, vw, vh);
  if (rays) { x.globalCompositeOperation = 'lighter'; draw(rays, 0, 0); x.globalCompositeOperation = 'source-over'; }
  for (const pp of plan.props) if (!pp.front) draw(pp.art.canvas, pp.x - camX - pp.art.w / 2, pp.y + 2 - pp.art.h - camY);
  for (const g of [...plan.ground, ...plan.platforms, ...plan.ropes]) draw(g.canvas, g.x - camX, g.y - camY);
  for (const pp of plan.props) if (pp.front) draw(pp.art.canvas, pp.x - camX - pp.art.w / 2, pp.y + 2 - pp.art.h - camY);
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
    const k = resOf(sheet);
    x.drawImage(sheet, 0, 0, PORTAL_W * k, PORTAL_H * k, p.x - camX - PORTAL_W / 2, p.y - camY - PORTAL_H + 2, PORTAL_W, PORTAL_H);
  }
  x.globalCompositeOperation = 'source-over';
  return { canvas: out, plan };
}
