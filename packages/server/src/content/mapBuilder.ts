// Map authoring kit shared by every maps*.ts file: a 64px tier grid with a fluent builder.
import type { Biome, MapDef, NpcDef, Platform, PlotDef, Portal, Rank, Rope, SpawnDef } from '@fate/shared';

export const TIER = 64;
/** Visible ground depth under groundY (map.height − groundY). */
export const FLOOR_DEPTH = 100;

export class MapBuilder {
  readonly platforms: Platform[] = [];
  readonly ropes: Rope[] = [];
  readonly portals: Portal[] = [];
  readonly npcs: NpcDef[] = [];
  readonly spawns: SpawnDef[] = [];
  readonly plots: PlotDef[] = [];
  constructor(readonly groundY: number) {}
  // NOTE: every map keeps FLOOR_DEPTH (100px) of ground below groundY so the bottom HUD never covers
  // the player's nameplate when the camera is clamped to the map's bottom edge.

  y(tier: number): number { return this.groundY - tier * TIER; }

  /** One row of one-way platforms on a tier: [x, w] pairs. */
  row(tier: number, ...segs: [number, number][]): this {
    for (const [x, w] of segs) this.platforms.push({ x, y: this.y(tier), w, oneWay: true });
    return this;
  }
  /** A solid platform (cannot be dropped through). */
  solid(tier: number, x: number, w: number): this {
    this.platforms.push({ x, y: this.y(tier), w, oneWay: false });
    return this;
  }
  rope(x: number, fromTier: number, toTier: number): this {
    this.ropes.push({ x, y1: this.y(toTier), y2: this.y(fromTier) });
    return this;
  }
  spawn(mobId: string, tier: number, x: number, w: number, count: number, respawnMs = 7000): this {
    this.spawns.push({ mobId, x, y: this.y(tier), w, count, respawnMs });
    return this;
  }
  portal(id: string, x: number, tier: number, toMap: string, toPortal: string, label: string, rankReq?: Rank): this {
    this.portals.push({ id, x, y: this.y(tier), toMap, toPortal, label, ...(rankReq ? { rankReq } : {}) });
    return this;
  }
  npc(n: Omit<NpcDef, 'y'> & { tier?: number }): this {
    const { tier = 0, ...rest } = n;
    this.npcs.push({ ...rest, y: this.y(tier) });
    return this;
  }
  /** Places for players' shops on a tier. Ids come from the spot, so adding plots never moves a standing shop. */
  plot(tier: number, ...xs: number[]): this {
    for (const x of xs) this.plots.push({ id: `${tier}:${x}`, x, y: this.y(tier) });
    return this;
  }
  build(meta: { id: string; name: string; biome: Biome; width: number; height: number; levelRange: [number, number]; music: string; pvp?: MapDef['pvp']; town?: boolean; stage?: boolean; rankReq?: Rank }): MapDef {
    return {
      id: meta.id, name: meta.name, biome: meta.biome, width: meta.width, height: meta.height, groundY: this.groundY,
      platforms: this.platforms, ropes: this.ropes, portals: this.portals, npcs: this.npcs, spawns: this.spawns,
      pvp: meta.pvp ?? 'none', town: meta.town ?? false, music: meta.music, levelRange: meta.levelRange,
      ...(this.plots.length ? { plots: this.plots } : {}),
      ...(meta.stage ? { stage: true } : {}),
      ...(meta.rankReq ? { rankReq: meta.rankReq } : {}),
    };
  }
}
