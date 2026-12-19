// ---------------------------------------------------------------------------
// Map plan: everything about a map's look that is independent of Phaser
// (theme, seeded prop placement, terrain chunks, light sources). Used by the
// Phaser builder and by the gallery's static preview renderer.
// ---------------------------------------------------------------------------
import type { MapDef } from '@fate/shared';
import { THEMES, Theme, PropKind } from './theme';
import { renderTerrain, drawPlatform, drawRope, terrainPalette } from './terrain';
import { renderProp, propSize, PropArt, PropLight } from './props';
import { PixBuf } from '../core/pixbuf';
import { rng, hashStr } from '../core/rng';

export const CHUNK_W = 1024;
const BIG = new Set<PropKind>(['tree', 'pine', 'snowpine', 'palm', 'house', 'windmill', 'stall', 'statue', 'pillar', 'column', 'spire', 'banner', 'lamp', 'torch', 'brazier', 'well', 'crystal', 'icecrystal', 'snowman', 'sign', 'fence', 'bush', 'cactus', 'vines']);

export interface PlacedProp { kind: PropKind; x: number; y: number; art: PropArt; front: boolean }
export interface WorldLight extends PropLight { wx: number; wy: number }

export interface MapPlan {
  theme: Theme; seed: number; props: PlacedProp[]; lights: WorldLight[];
  chunks: { x0: number; w: number; canvas: HTMLCanvasElement }[];
}

export function planMap(map: MapDef): MapPlan {
  const theme = THEMES[map.biome] ?? THEMES.meadow;
  const seed = hashStr(map.id + ':' + map.biome);
  const R = rng(seed);
  const props: PlacedProp[] = [];
  const keepOut: [number, number][] = [
    ...map.portals.map((p) => [p.x - 34, p.x + 34] as [number, number]),
    ...map.ropes.map((r) => [r.x - 14, r.x + 14] as [number, number]),
  ];
  const npcOut = map.npcs.map((n) => [n.x - 18, n.x + 18] as [number, number]);
  const blocked = (a: number, b: number, list = keepOut) => list.some(([l, r]) => b > l && a < r);
  const clearance = (x0: number, x1: number, y: number) => {
    let c = Infinity;
    for (const p of map.platforms) if (p.x < x1 && p.x + p.w > x0 && p.y < y) c = Math.min(c, y - (p.y + 26));
    return c;
  };
  const cache = new Map<string, PropArt>();
  const art = (k: PropKind) => {
    const v = Math.floor(R() * 3); // 3 variants per kind per map
    const key = `${k}:${v}`;
    if (!cache.has(key)) cache.set(key, renderProp(k, theme, rng(seed + hashStr(key))));
    return cache.get(key)!;
  };
  // ---- ground props
  const pool = theme.props.filter((k) => k !== 'house' || map.town || map.biome === 'city');
  if (map.town && !pool.includes('house')) pool.push('house', 'lamp', 'banner');
  let x = 30 + R() * 40;
  while (x < map.width - 30) {
    let kind = R.pick(pool);
    const [w, h] = propSize(kind);
    const x0 = x - w / 2, x1 = x + w / 2;
    if (blocked(x0, x1) || clearance(x0, x1, map.groundY) < h || (kind === 'house' && blocked(x0, x1, npcOut))) {
      kind = R.pick(theme.smallProps);
      const [sw] = propSize(kind);
      if (!blocked(x - sw / 2, x + sw / 2)) props.push({ kind, x, y: map.groundY, art: art(kind), front: true });
      x += 24 + R() * 30;
      continue;
    }
    props.push({ kind, x, y: map.groundY, art: art(kind), front: !BIG.has(kind) });
    x += w * 0.6 + 26 + R() * (map.town ? 40 : 70);
    if (R() < 0.6) {
      const sk = R.pick(theme.smallProps);
      const sx = x - 10 - R() * 12;
      if (!blocked(sx - 8, sx + 8)) props.push({ kind: sk, x: sx, y: map.groundY, art: art(sk), front: true });
    }
  }
  // ---- platform props (small, away from the ends)
  for (const p of map.platforms) {
    const n = Math.floor(p.w / 70);
    for (let i = 0; i < n; i++) {
      if (R() < 0.45) continue;
      const px = p.x + 18 + R() * Math.max(1, p.w - 36);
      if (blocked(px - 8, px + 8)) continue;
      const kind = R.pick(theme.smallProps);
      props.push({ kind, x: px, y: p.y, art: art(kind), front: true });
    }
  }
  const lights: WorldLight[] = [];
  for (const pp of props) for (const l of pp.art.lights) lights.push({ ...l, wx: pp.x + l.x, wy: pp.y + l.y });

  // ---- terrain chunks
  const P = terrainPalette(theme);
  const chunks: MapPlan['chunks'] = [];
  for (let x0 = 0; x0 < map.width; x0 += CHUNK_W) {
    const w = Math.min(CHUNK_W, map.width - x0);
    const b = new PixBuf(w, map.height);
    const inChunk = (pp: PlacedProp) => pp.x + pp.art.w / 2 > x0 && pp.x - pp.art.w / 2 < x0 + w;
    for (const pp of props) if (!pp.front && inChunk(pp)) b.blit(pp.art.canvas, pp.x - x0 - pp.art.w / 2, pp.y - pp.art.h + 2);
    renderTerrain(map, theme, P, x0, w, seed, b);
    for (const p of map.platforms) if (p.x + p.w > x0 - 4 && p.x < x0 + w + 4) drawPlatform(b, theme, P, p, x0, seed);
    for (const r of map.ropes) if (r.x > x0 - 8 && r.x < x0 + w + 8) drawRope(b, theme, P, r, x0);
    for (const pp of props) if (pp.front && inChunk(pp)) b.blit(pp.art.canvas, pp.x - x0 - pp.art.w / 2, pp.y - pp.art.h + 2);
    chunks.push({ x0, w, canvas: b.toCanvas() });
  }
  return { theme, seed, props, lights, chunks };
}
