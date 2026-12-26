// ---------------------------------------------------------------------------
// Map plan: everything about a map's look that is independent of Phaser
// (theme, seeded prop placement, terrain chunks, light sources). Used by the
// Phaser builder and by the gallery's static preview renderer.
// ---------------------------------------------------------------------------
import type { MapDef } from '@fate/shared';
import { THEMES, Theme, PropKind } from './theme';
import { renderGround, renderPlatform, renderRope, terrainPalette, TerrainPiece } from './terrain';
import { renderProp, propSize, PropArt, PropLight } from './props';
import { rng, hashStr } from '../core/rng';
import { artRes } from '../core/res';
import { WILD_BIG } from './themes-wild';
import { ARCANE_BIG, ARCANE_MAP_THEMES, ARCANE_PROPS } from './themes-arcane';

/** Ground strip chunk width (world units); keeps textures well under 4k texels. */
export const CHUNK_W = 640;
const BIG = new Set<PropKind>(['tree', 'pine', 'snowpine', 'palm', 'house', 'windmill', 'stall', 'statue', 'pillar', 'column', 'spire', 'banner', 'lamp', 'torch', 'brazier', 'well', 'crystal', 'icecrystal', 'snowman', 'sign', 'fence', 'bush', 'cactus', 'vines', ...WILD_BIG, ...ARCANE_BIG]);

export interface PlacedProp { kind: PropKind; x: number; y: number; art: PropArt; front: boolean; variant: string }
export interface WorldLight extends PropLight { wx: number; wy: number }

export interface MapPlan {
  theme: Theme; seed: number; props: PlacedProp[]; lights: WorldLight[];
  /** ground strip chunks, platforms and ropes: each its own anti-aliased piece */
  ground: TerrainPiece[]; platforms: TerrainPiece[]; ropes: TerrainPiece[];
}

const PLAN_CACHE = new Map<string, MapPlan>();

/** Cached per map (maps are revisited often; painting the terrain takes a moment). */
export function planMapCached(map: MapDef): MapPlan {
  const key = `${map.id}|${map.width}x${map.height}|${map.platforms.length}|${artRes()}`;
  let p = PLAN_CACHE.get(key);
  if (!p) {
    p = planMap(map);
    PLAN_CACHE.set(key, p);
    while (PLAN_CACHE.size > 4) PLAN_CACHE.delete(PLAN_CACHE.keys().next().value as string);
  }
  return p;
}

export function planMap(map: MapDef): MapPlan {
  const theme = ARCANE_MAP_THEMES[map.id] ?? THEMES[map.biome] ?? THEMES.meadow;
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
  let lastVariant = '';
  const art = (k: PropKind) => {
    const v = Math.floor(R() * 3); // 3 variants per kind per map
    const key = `${k}:${v}`;
    if (!cache.has(key)) cache.set(key, renderProp(k, theme, rng(seed + hashStr(key))));
    lastVariant = key;
    return cache.get(key)!;
  };
  // the arcane sets have large, distinctive pieces: never place the same one twice in a row
  const recent: string[] = [];
  const choose = (list: PropKind[], keep: number) => {
    let k = R.pick(list);
    if (!(k in ARCANE_PROPS)) return k;
    for (let i = 0; i < 8 && recent.includes(k); i++) k = R.pick(list);
    recent.push(k); if (recent.length > keep) recent.shift();
    return k;
  };
  // ---- ground props
  const pool = theme.props.filter((k) => k !== 'house' || map.town || map.biome === 'city');
  if (map.town && !pool.includes('house')) pool.push('house', 'lamp', 'banner');
  let x = 30 + R() * 40;
  while (x < map.width - 30) {
    let kind = choose(pool, 3);
    const [w, h] = propSize(kind);
    const x0 = x - w / 2, x1 = x + w / 2;
    if (blocked(x0, x1) || clearance(x0, x1, map.groundY) < h || (kind === 'house' && blocked(x0, x1, npcOut))) {
      kind = choose(theme.smallProps, 2);
      const [sw] = propSize(kind);
      if (!blocked(x - sw / 2, x + sw / 2)) { const a = art(kind); props.push({ kind, x, y: map.groundY, art: a, front: true, variant: lastVariant }); }
      x += 24 + R() * 30;
      continue;
    }
    { const a = art(kind); props.push({ kind, x, y: map.groundY, art: a, front: !BIG.has(kind), variant: lastVariant }); }
    x += w * 0.6 + 26 + R() * (map.town ? 40 : 70);
    if (R() < 0.6) {
      const sk = choose(theme.smallProps, 2);
      const sx = x - 10 - R() * 12;
      if (!blocked(sx - 8, sx + 8)) { const a = art(sk); props.push({ kind: sk, x: sx, y: map.groundY, art: a, front: true, variant: lastVariant }); }
    }
  }
  // ---- platform props (small, away from the ends)
  for (const p of map.platforms) {
    const n = Math.floor(p.w / 70);
    for (let i = 0; i < n; i++) {
      if (R() < 0.45) continue;
      const px = p.x + 18 + R() * Math.max(1, p.w - 36);
      if (blocked(px - 8, px + 8)) continue;
      const kind = choose(theme.smallProps, 2);
      { const a = art(kind); props.push({ kind, x: px, y: p.y, art: a, front: true, variant: lastVariant }); }
    }
  }
  const lights: WorldLight[] = [];
  for (const pp of props) for (const l of pp.art.lights) lights.push({ ...l, wx: pp.x + l.x, wy: pp.y + l.y });

  // ---- terrain pieces
  const P = terrainPalette(theme);
  const K = artRes();
  const ground: TerrainPiece[] = [];
  for (let x0 = 0; x0 < map.width; x0 += CHUNK_W) ground.push(renderGround(map, theme, P, x0, Math.min(CHUNK_W, map.width - x0), seed, K));
  const platforms = map.platforms.map((p) => renderPlatform(theme, P, p, seed, K));
  const ropes = map.ropes.map((r) => renderRope(theme, r, K));
  return { theme, seed, props, lights, ground, platforms, ropes };
}
