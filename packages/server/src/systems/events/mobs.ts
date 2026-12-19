// ============================================================================
// Choosing which real mob definitions an event or quest spawns. Systems never
// invent MobDefs: they reuse the core's catalogue (every mob any map spawns)
// and dress it up with a name override, a scale and a boss flag.
// ============================================================================
import type { Element, MapDef, MobDef } from '@fate/shared';
import type { SystemContext } from '../../core/system';

export interface MobQuery {
  /** prefer mobs of these elements */
  elements?: Element[];
  /** prefer these body shapes */
  shapes?: MobDef['look']['shape'][];
  /** look for a real boss definition */
  boss?: boolean;
  /** pick from the map's own spawns first (level appropriate) */
  local?: boolean;
}

/** Every mob definition reachable through some map's spawn table. */
export function mobCatalogue(ctx: SystemContext): MobDef[] {
  const seen = new Map<string, MobDef>();
  for (const m of ctx.maps()) {
    for (const s of m.spawns) {
      if (seen.has(s.mobId)) continue;
      const def = ctx.mobDef(s.mobId);
      if (def) seen.set(s.mobId, def);
    }
  }
  return [...seen.values()];
}

export function localMobs(ctx: SystemContext, map: MapDef): MobDef[] {
  const out: MobDef[] = [];
  for (const s of map.spawns) {
    const d = ctx.mobDef(s.mobId);
    if (d && !out.includes(d)) out.push(d);
  }
  return out;
}

/** The map's characteristic level: mid of its range, or its mobs' average. */
export function mapLevel(ctx: SystemContext, map: MapDef): number {
  const [lo, hi] = map.levelRange ?? [1, 10];
  if (hi > 0) return Math.round((lo + hi) / 2);
  const mobs = localMobs(ctx, map);
  return mobs.length ? Math.round(mobs.reduce((a, m) => a + m.level, 0) / mobs.length) : 1;
}

/**
 * Best mob for a query, scored by element/shape match and level fit.
 * `pickIndex` lets callers rotate between several good candidates.
 */
export function pickMob(ctx: SystemContext, map: MapDef, q: MobQuery, pickIndex = 0): MobDef | undefined {
  const level = mapLevel(ctx, map);
  const local = localMobs(ctx, map).filter((m) => !m.boss);
  const all = mobCatalogue(ctx);
  const pool = q.boss
    ? all.filter((m) => m.boss)
    : q.local !== false && local.length
      ? local
      : all.filter((m) => !m.boss);
  const candidates = pool.length ? pool : local.length ? local : all;
  if (!candidates.length) return undefined;
  const scored = candidates
    .map((m) => {
      let s = 0;
      if (q.elements?.includes(m.element)) s += 40;
      if (q.shapes?.includes(m.look.shape)) s += 30;
      s -= Math.abs(m.level - level) * (q.boss ? 1.5 : 3);
      return { m, s };
    })
    .sort((a, b) => b.s - a.s || a.m.id.localeCompare(b.m.id));
  return scored[Math.min(pickIndex % 3, scored.length - 1)].m;
}

const ELEMENT_WORDS: [RegExp, Element][] = [
  [/fire|flame|ember|magma|lava|blaze|inferno|ash|cinder|burn/, 'fire'],
  [/ice|frost|snow|glacier|cold|winter|blizzard/, 'ice'],
  [/water|tide|sea|drown|wave|ocean|rain|steam|mist/, 'water'],
  [/storm|wind|gale|sky|cloud|tempest/, 'wind'],
  [/thunder|lightning|bolt|volt|spark/, 'lightning'],
  [/stone|rock|earth|golem|quake|sand|dust/, 'earth'],
  [/iron|steel|metal|clockwork|blade/, 'metal'],
  [/light|holy|sun|radiant|angel|divine|avatar/, 'light'],
  [/shadow|dark|night|eclipse|umbra|lunar|moon|blood/, 'dark'],
  [/void|abyss|null|rift/, 'void'],
  [/tree|vine|root|leaf|bloom|thorn|plant|moss|forest/, 'nature'],
  [/ghost|spirit|soul|wraith|risen|undead|phantom|echo|mirror|reflection/, 'spirit'],
];
const SHAPE_WORDS: [RegExp, MobDef['look']['shape']][] = [
  [/slime|ooze|blob|jelly/, 'slime'], [/mushroom|shroom|spore/, 'mushroom'], [/wolf|hound|alpha|beast|fang|pack/, 'wolf'],
  [/golem|statue|construct|colossus|guardian/, 'golem'], [/bat|wing/, 'bat'], [/spirit|ghost|wraith|soul|echo|elemental/, 'spirit'],
  [/knight|warden|soldier|guard|captain|raider|challenger|crew|bandit/, 'knight'], [/dragon|wyrm|drake/, 'dragon'],
  [/plant|vine|thorn|tree|flower/, 'plant'], [/imp|devil|goblin|gremlin/, 'imp'],
];

/** Interpret a free-text monster concept ("Drowned Pirate Crew") as a mob query. */
export function queryFromConcept(concept: string, boss = false): MobQuery {
  const c = concept.toLowerCase();
  return {
    elements: ELEMENT_WORDS.filter(([re]) => re.test(c)).map(([, e]) => e),
    shapes: SHAPE_WORDS.filter(([re]) => re.test(c)).map(([, s]) => s),
    boss,
  };
}
