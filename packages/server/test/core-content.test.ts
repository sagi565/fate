import { describe, expect, it } from 'vitest';
import { BASE_JUMP, GRAVITY, findLanding, supportAt, type MapDef, type Platform } from '@fate/shared';
import { MAPS, MAP_INDEX } from '../src/content/maps';
import { MOBS, MOB_MAP, BOSS_SCRIPTS } from '../src/content/mobs';
import { FALLBACK_ITEMS } from '../src/core/adapters/fallbackItems';
import { ITEM_MAP } from '../src/content/items';
import { THEMED_DROP_MOBS } from '../src/content/themed-drops';

const JUMP = (BASE_JUMP * BASE_JUMP) / (2 * GRAVITY) - 6; // safe reachable height

function surfaceAt(map: MapDef, x: number, y: number): boolean {
  return !!supportAt(map, x, y);
}

function reachable(map: MapDef): Set<number> {
  // node -1 = ground; others = platform index
  const nodes: (Platform & { i: number })[] = [{ x: 0, y: map.groundY, w: map.width, oneWay: false, i: -1 }, ...map.platforms.map((p, i) => ({ ...p, i }))];
  const seen = new Set<number>([-1]);
  const queue = [nodes[0]];
  while (queue.length) {
    const a = queue.shift()!;
    for (const b of nodes) {
      if (seen.has(b.i)) continue;
      const overlap = (pad: number) => a.x <= b.x + b.w + pad && b.x <= a.x + a.w + pad;
      const up = b.y < a.y && a.y - b.y <= JUMP && overlap(24);
      const down = b.y > a.y && overlap(80);
      const rope = map.ropes.some((r) => {
        const top = Math.abs(r.y1 - Math.min(a.y, b.y)) < 1, bottom = Math.abs(r.y2 - Math.max(a.y, b.y)) < 1;
        const hi = a.y < b.y ? a : b, lo = a.y < b.y ? b : a;
        return top && bottom && r.x >= hi.x && r.x <= hi.x + hi.w && r.x >= lo.x && r.x <= lo.x + lo.w;
      });
      if (up || down || rope) { seen.add(b.i); queue.push(b); }
    }
  }
  return seen;
}

describe('world content', () => {
  it('every map keeps ~100px of ground below groundY so the bottom HUD never hides nameplates', () => {
    for (const m of MAPS) expect(m.height - m.groundY, m.id).toBe(100);
  });

  it('has at least 12 maps with unique ids across biomes, incl. class zones and PvP', () => {
    expect(MAPS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(MAPS.map((m) => m.id)).size).toBe(MAPS.length);
    expect(MAPS.some((m) => m.town)).toBe(true);
    expect(MAP_INDEX.get('upper_spire')?.rankReq).toBe('A');
    expect(MAP_INDEX.get('sovereign_court')?.rankReq).toBe('S');
    expect(MAPS.some((m) => m.pvp === 'contested')).toBe(true);
    expect(MAPS.some((m) => m.pvp === 'arena')).toBe(true);
    expect(new Set(MAPS.map((m) => m.biome)).size).toBeGreaterThanOrEqual(8);
  });

  for (const map of MAPS) {
    describe(map.id, () => {
      it('ropes hang from a platform and reach a surface', () => {
        for (const r of map.ropes) {
          expect(supportAt(map, r.x, r.y1), `rope ${r.x} top`).toBeDefined();
          expect(findLanding(map, r.x, r.y2 - 1, r.y2 + 2), `rope ${r.x} bottom`).not.toBeNull();
        }
      });
      it('every platform is reachable from the ground', () => {
        const seen = reachable(map);
        const missing = map.platforms.map((p, i) => ({ p, i })).filter(({ i }) => !seen.has(i)).map(({ p }) => `${p.x},${p.y}`);
        expect(missing).toEqual([]);
      });
      it('portals stand on surfaces and link both ways', () => {
        for (const p of map.portals) {
          expect(surfaceAt(map, p.x, p.y), `portal ${p.id}`).toBe(true);
          const target = MAP_INDEX.get(p.toMap);
          expect(target, `portal ${p.id} target map`).toBeDefined();
          const back = target!.portals.find((q) => q.id === p.toPortal);
          expect(back, `${p.toMap}.${p.toPortal}`).toBeDefined();
          expect(back!.toMap).toBe(map.id);
        }
      });
      it('NPCs and spawns sit on real surfaces with known mobs', () => {
        for (const n of map.npcs) expect(surfaceAt(map, n.x, n.y), `npc ${n.id}`).toBe(true);
        for (const s of map.spawns) {
          expect(MOB_MAP.has(s.mobId), s.mobId).toBe(true);
          expect(surfaceAt(map, s.x, s.y) && surfaceAt(map, s.x + s.w, s.y), `spawn ${s.mobId} @${s.x}`).toBe(true);
        }
      });
    });
  }

  it('has at least 24 mobs and 4 distinct-looking bosses with phase scripts', () => {
    expect(MOBS.length).toBeGreaterThanOrEqual(24);
    const bosses = MOBS.filter((m) => m.boss);
    expect(bosses.length).toBeGreaterThanOrEqual(4);
    expect(new Set(bosses.map((b) => `${b.look.shape}:${b.look.palette.primary}`)).size).toBe(bosses.length);
    for (const b of bosses) {
      expect(b.attacks.length).toBeGreaterThanOrEqual(4);
      expect(BOSS_SCRIPTS[b.id]).toBeDefined();
      expect(MOB_MAP.has(BOSS_SCRIPTS[b.id].addMobId ?? '')).toBe(true);
    }
    for (const m of MOBS) expect(m.attacks.length).toBeGreaterThan(0);
  });

  it('every boss is placed on some map', () => {
    const spawned = new Set(MAPS.flatMap((m) => m.spawns.map((s) => s.mobId)));
    for (const b of MOBS.filter((m) => m.boss)) expect(spawned.has(b.id), b.id).toBe(true);
  });

  it('shop and drop item ids follow the conventions', () => {
    const ids = new Set(FALLBACK_ITEMS.map((i) => i.id));
    for (const m of MAPS) for (const n of m.npcs) for (const id of n.shopItems ?? []) expect(ids.has(id), id).toBe(true);
    for (const mob of MOBS) for (const d of mob.drops) expect(ITEM_MAP.has(d.itemId), `${mob.id}: ${d.itemId}`).toBe(true);
  });

  it('themed drops name real creatures that are near the level of what they carry', () => {
    for (const id of THEMED_DROP_MOBS) {
      const mob = MOB_MAP.get(id);
      expect(mob, id).toBeDefined();
      for (const d of mob!.drops) {
        const item = ITEM_MAP.get(d.itemId)!;
        if (item.kind === 'equip') expect(item.levelReq - mob!.level, `${id}: ${d.itemId}`).toBeLessThanOrEqual(22);
      }
    }
  });
});
