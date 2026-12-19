// ============================================================================
// Fate — the world. Fifteen original maps around the hub city of Hearthmere.
// Layouts are built on a 64px tier grid: any tier is reachable by jumping from
// the tier directly below (jump apex ≈ 79px), ropes bridge taller gaps. The
// test suite verifies every platform, rope, portal, spawn and NPC is reachable
// and attached to a real surface.
// ============================================================================
import type { Biome, MapDef, NpcDef, Platform, Portal, Rank, Rope, SpawnDef } from '@fate/shared';

export const TIER = 64;
/** Visible ground depth under groundY (map.height − groundY). */
export const FLOOR_DEPTH = 100;

class MapBuilder {
  readonly platforms: Platform[] = [];
  readonly ropes: Rope[] = [];
  readonly portals: Portal[] = [];
  readonly npcs: NpcDef[] = [];
  readonly spawns: SpawnDef[] = [];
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
  build(meta: { id: string; name: string; biome: Biome; width: number; height: number; levelRange: [number, number]; music: string; pvp?: MapDef['pvp']; town?: boolean; rankReq?: Rank }): MapDef {
    return {
      id: meta.id, name: meta.name, biome: meta.biome, width: meta.width, height: meta.height, groundY: this.groundY,
      platforms: this.platforms, ropes: this.ropes, portals: this.portals, npcs: this.npcs, spawns: this.spawns,
      pvp: meta.pvp ?? 'none', town: meta.town ?? false, music: meta.music, levelRange: meta.levelRange,
      ...(meta.rankReq ? { rankReq: meta.rankReq } : {}),
    };
  }
}

const POTIONS = ['potion_hp_s', 'potion_hp_m', 'potion_hp_l', 'potion_mp_s', 'potion_mp_m', 'potion_mp_l', 'elixir', 'scroll_return'];
const WEAPON_KINDS = ['sword', 'staff', 'fists', 'shuriken', 'bow', 'scythe', 'ball', 'pan', 'claws', 'book', 'hammer'];
const ARMOR_SLOTS = ['armor', 'helmet', 'gloves', 'boots', 'accessory'];
const weapons = (...t: number[]) => WEAPON_KINDS.flatMap((k) => t.map((n) => `wpn_${k}_t${n}`));
const armors = (...t: number[]) => ARMOR_SLOTS.flatMap((s) => t.map((n) => `arm_${s}_t${n}`));

// ---------------------------------------------------------------------------
// Hearthmere — the hub city
// ---------------------------------------------------------------------------
const hearthmere = new MapBuilder(672)
  .row(1, [260, 200], [900, 180], [1500, 220], [2100, 200])
  .row(2, [320, 140], [1560, 160])
  .row(3, [1180, 240])
  .row(4, [1240, 120])
  .rope(1300, 0, 3)
  .portal('p_lowlands', 80, 0, 'lowlands_mudfield', 'p_town', 'The Lowlands')
  .portal('p_meadow', 2520, 0, 'sunpetal_meadow', 'p_town', 'Sunpetal Meadow')
  .portal('p_forest', 990, 1, 'whisperbark_wood', 'p_town', 'Whisperbark Wood')
  .portal('p_desert', 2200, 1, 'glasswind_dunes', 'p_town', 'Glasswind Dunes')
  .portal('p_snow', 1600, 2, 'frostveil_ridge', 'p_town', 'Frostveil Ridge')
  .portal('p_arena', 1700, 0, 'crucible_arena', 'p_town', 'The Crucible')
  .portal('p_contested', 2000, 0, 'shattered_march', 'p_town', 'The Shattered March')
  .portal('p_spire', 1300, 4, 'upper_spire', 'p_town', 'Upper Spire', 'A')
  .npc({ id: 'npc_apothecary', name: 'Mira the Apothecary', x: 340, role: 'shop', shopItems: POTIONS,
    lines: ['Red for the body, blue for the mind. Gold for when you are about to do something foolish.'],
    look: { outfit: 'apron', headwear: 'hat', hairStyle: 4, palette: { primary: '#7a4a8a', secondary: '#e8d8c0', hair: '#c46a3a' } } })
  .npc({ id: 'npc_weaponsmith', name: 'Brannoc the Weaponsmith', x: 540, role: 'shop', shopItems: weapons(1, 2, 3),
    lines: ['A name is a promise. A blade is how you keep it.'],
    look: { outfit: 'apron', bodyType: 'broad', weapon: 'hammer', palette: { primary: '#6a3a1e', secondary: '#3a3a3a', hair: '#2a1a10' } } })
  .npc({ id: 'npc_armorer', name: 'Hilde the Armorer', x: 740, role: 'shop', shopItems: armors(1, 2, 3),
    lines: ['Every scar you do not get is a story you still get to tell.'],
    look: { outfit: 'armor', headwear: 'helmet', palette: { primary: '#7a8a9a', secondary: '#3a4a5a', hair: '#d8c070' } } })
  .npc({ id: 'npc_job', name: 'Archivist Oren', x: 1100, role: 'job',
    lines: ['Every name is a first draft. Come back when your deeds are ready to be written into it.'],
    look: { outfit: 'robe', headwear: 'hood', accessory: 'necklace', weapon: 'book', palette: { primary: '#3a3a6a', secondary: '#d8b84a', glow: '#ffe08a' } } })
  .npc({ id: 'npc_storage', name: 'Vault Keeper Lio', x: 1480, role: 'storage',
    lines: ['What the Vault keeps, the Vault keeps safe. Mostly from you.'],
    look: { outfit: 'vest', headwear: 'hat', palette: { primary: '#4a6a4a', secondary: '#c8a860' } } })
  .npc({ id: 'npc_bounty', name: 'The Bounty Board', x: 1860, role: 'bounty',
    lines: ['Names nailed to wood. Glyph promised in ink. Bring proof.'],
    look: { outfit: 'cloak', palette: { primary: '#6a4a2a', secondary: '#3a2a1a' } } })
  .npc({ id: 'npc_clan', name: 'Registrar Quill', x: 2240, role: 'clan',
    lines: ['A clan is a name many people agree to share. Choose it carefully.'],
    look: { outfit: 'robe', headwear: 'hat', accessory: 'scarf', palette: { primary: '#8a2a3a', secondary: '#e8d8a8' } } })
  .npc({ id: 'npc_elder', name: 'Elder Wynn', x: 2400, role: 'quest',
    lines: ['The Book of Fate has been restless lately. Strange names, strange weather.'],
    look: { outfit: 'robe', accessory: 'cape', hairStyle: 9, palette: { primary: '#4a6a8a', secondary: '#e8e8e8', hair: '#e8e8e8' } } })
  .npc({ id: 'npc_namewatcher', name: 'Old Fen the Namewatcher', x: 1680, tier: 2, role: 'flavor',
    lines: ['I have read every name that ever walked through that gate. Yours made the ink tremble.', 'Up the tower lies the road to the Spire. The gate only opens for Nobles and Sovereigns.'],
    look: { outfit: 'cloak', headwear: 'hood', palette: { primary: '#5a5a6a', secondary: '#2a2a3a' } } })
  .npc({ id: 'npc_bellkeeper', name: 'Bellkeeper Ama', x: 1340, tier: 4, role: 'flavor',
    lines: ['From up here you can see the Spire glinting. Only the highest names may climb it.'],
    look: { outfit: 'dress', headwear: 'headband', palette: { primary: '#d88a4a', secondary: '#f8e8c8' } } });

// ---------------------------------------------------------------------------
// The Lowlands — where the Unwritten and the Commoners begin
// ---------------------------------------------------------------------------
const mudfield = new MapBuilder(672)
  .row(1, [180, 280], [640, 300], [1120, 240], [1520, 300], [1920, 200])
  .row(2, [280, 200], [760, 240], [1580, 240])
  .row(3, [380, 200], [1640, 200])
  .row(4, [1180, 260])
  .rope(1260, 1, 4).rope(840, 0, 2)
  .spawn('puddle_slime', 0, 300, 700, 6).spawn('sproutcap', 0, 1200, 800, 5)
  .spawn('puddle_slime', 1, 640, 300, 3).spawn('sproutcap', 2, 760, 240, 2)
  .spawn('puddle_slime', 1, 1520, 300, 3).spawn('sproutcap', 4, 1180, 260, 3)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_lowlands', 'Hearthmere')
  .portal('p_reed', 2120, 0, 'lowlands_reedmarsh', 'p_mud', 'Reedmarsh')
  .npc({ id: 'npc_sergeant_pell', name: 'Sergeant Pell', x: 220, role: 'quest',
    lines: ['Unwritten, eh? Good. Nobody expects anything of you yet. Prove them wrong.'],
    look: { outfit: 'armor', headwear: 'helmet', weapon: 'sword', palette: { primary: '#6a7a4a', secondary: '#3a3a2a' } } });

const reedmarsh = new MapBuilder(732)
  .row(1, [200, 260], [600, 220], [1000, 300], [1500, 260])
  .row(2, [260, 180], [1060, 200], [1560, 200])
  .row(3, [700, 260])
  .row(4, [780, 140])
  .rope(760, 1, 3)
  .spawn('reed_wisp', 1, 200, 260, 2).spawn('mudhopper', 0, 300, 1200, 6).spawn('reed_wisp', 2, 1060, 200, 2)
  .spawn('mudhopper', 1, 1000, 300, 3).spawn('reed_wisp', 3, 700, 260, 3)
  .spawn('mire_monarch', 0, 2000, 400, 1, 180_000)
  .portal('p_mud', 80, 0, 'lowlands_mudfield', 'p_reed', 'Mudfield')
  .portal('p_meadow', 2520, 0, 'sunpetal_meadow', 'p_reed', 'Sunpetal Meadow');

// ---------------------------------------------------------------------------
// Field maps
// ---------------------------------------------------------------------------
const meadow = new MapBuilder(672)
  .row(1, [160, 300], [620, 260], [1040, 340], [1560, 280], [2040, 320])
  .row(2, [220, 220], [700, 200], [1120, 220], [2120, 220])
  .row(3, [300, 180], [1180, 260], [1580, 200], [2200, 180])
  .row(4, [1260, 180])
  .row(5, [1320, 120])
  .rope(1680, 1, 3)
  .spawn('petal_imp', 0, 300, 1100, 5).spawn('thistle_wolf', 0, 1500, 1100, 4).spawn('pollen_bat', 2, 1120, 220, 2)
  .spawn('petal_imp', 1, 1040, 340, 3).spawn('thistle_wolf', 1, 2040, 320, 3).spawn('pollen_bat', 3, 1180, 260, 2)
  .spawn('pollen_bat', 3, 1580, 200, 2)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_meadow', 'Hearthmere')
  .portal('p_reed', 2720, 0, 'lowlands_reedmarsh', 'p_meadow', 'Reedmarsh')
  .portal('p_forest', 1380, 5, 'whisperbark_wood', 'p_meadow', 'Whisperbark Wood');

const wood = new MapBuilder(852)
  .row(1, [200, 300], [700, 260], [1200, 300], [1800, 280], [2400, 300])
  .row(2, [260, 200], [1260, 220], [2460, 200])
  .row(3, [320, 160], [760, 240], [1320, 200], [1860, 220])
  .row(4, [380, 200], [1380, 200], [2520, 200])
  .row(5, [840, 280])
  .row(6, [1440, 160])
  .rope(800, 1, 3).rope(1940, 1, 3).rope(2580, 2, 4).rope(900, 3, 5).rope(1500, 4, 6)
  .spawn('barkling', 0, 300, 1000, 4).spawn('thornvine_creeper', 0, 1500, 1200, 4).spawn('mossback_wolf', 1, 1200, 300, 3)
  .spawn('barkling', 1, 2400, 300, 3).spawn('thornvine_creeper', 3, 760, 240, 2).spawn('mossback_wolf', 3, 1860, 220, 2)
  .spawn('hollow_wisp', 4, 1380, 200, 2).spawn('hollow_wisp', 5, 840, 280, 3)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_forest', 'Hearthmere')
  .portal('p_meadow', 2920, 0, 'sunpetal_meadow', 'p_forest', 'Sunpetal Meadow')
  .portal('p_hollow', 1520, 6, 'mossheart_hollow', 'p_wood', 'Mossheart Hollow')
  .npc({ id: 'npc_woodwarden', name: 'Warden Sefa', x: 220, role: 'quest',
    lines: ['Something in the Hollow is eating the light. The trees whisper a name: Bramblemaw.'],
    look: { outfit: 'cloak', headwear: 'leaves', weapon: 'bow', palette: { primary: '#3a6a3a', secondary: '#6a4a2a' } } });

const hollow = new MapBuilder(672)
  .row(1, [300, 220], [1480, 220])
  .row(2, [380, 140], [1520, 160])
  .row(3, [860, 280])
  .rope(1000, 0, 3)
  .spawn('hollow_wisp', 1, 300, 220, 2).spawn('hollow_wisp', 1, 1480, 220, 2).spawn('mossback_wolf', 0, 200, 300, 2)
  .spawn('bramblemaw', 0, 900, 300, 1, 240_000)
  .portal('p_wood', 80, 0, 'whisperbark_wood', 'p_hollow', 'Whisperbark Wood');

const dunes = new MapBuilder(672)
  .row(1, [240, 320], [800, 260], [1300, 360], [1900, 300], [2500, 280])
  .row(2, [320, 200], [1380, 240], [2560, 200])
  .row(3, [380, 200], [980, 180], [1440, 200])
  .row(4, [1500, 160])
  .rope(1000, 1, 3)
  .spawn('glassback_slime', 0, 300, 1200, 5).spawn('cinder_djinnling', 1, 1300, 360, 3).spawn('dune_colossus', 0, 1700, 1100, 3)
  .spawn('cinder_djinnling', 2, 2560, 200, 2).spawn('glassback_slime', 1, 800, 260, 2).spawn('cinder_djinnling', 3, 980, 180, 2)
  .spawn('glassback_slime', 1, 1900, 300, 3)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_desert', 'Hearthmere')
  .portal('p_volcano', 2920, 0, 'cinderforge_caldera', 'p_dunes', 'Cinderforge Caldera')
  .portal('p_ruins', 1580, 4, 'hollow_crown_ruins', 'p_dunes', 'Hollow Crown Ruins');

const ridge = new MapBuilder(852)
  .row(1, [300, 400], [900, 300], [2200, 300])
  .row(2, [500, 300], [1000, 300], [2300, 200])
  .row(3, [700, 300], [1150, 280])
  .row(4, [1300, 300])
  .row(5, [1500, 300])
  .row(6, [1700, 300])
  .rope(2380, 0, 2)
  .spawn('rimefang', 0, 300, 2200, 6).spawn('snowveil_wraith', 2, 500, 300, 2).spawn('snowveil_wraith', 4, 1300, 300, 2)
  .spawn('glacier_sentinel', 3, 700, 300, 2).spawn('glacier_sentinel', 5, 1500, 300, 2).spawn('rimefang', 1, 2200, 300, 3)
  .spawn('snowveil_wraith', 6, 1700, 300, 2)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_snow', 'Hearthmere')
  .portal('p_ruins', 1960, 6, 'hollow_crown_ruins', 'p_ridge', 'Hollow Crown Ruins');

const caldera = new MapBuilder(672)
  .row(1, [200, 280], [700, 240], [1700, 240], [2100, 280])
  .row(2, [260, 200], [760, 180], [1760, 180], [2160, 200])
  .row(3, [1060, 480])
  .rope(1300, 0, 3)
  .spawn('magma_slime', 0, 200, 800, 5).spawn('ember_imp', 1, 700, 240, 2).spawn('obsidian_golem', 0, 1700, 700, 3)
  .spawn('ember_imp', 2, 260, 200, 2).spawn('magma_slime', 1, 2100, 280, 3).spawn('ember_imp', 2, 1760, 180, 2)
  .spawn('emberwyrm_kaal', 3, 1100, 400, 1, 300_000)
  .portal('p_dunes', 80, 0, 'glasswind_dunes', 'p_volcano', 'Glasswind Dunes');

const ruins = new MapBuilder(852)
  .row(1, [200, 300], [700, 300], [1300, 400], [2000, 300], [2500, 300])
  .row(2, [260, 200], [1360, 280], [2060, 200])
  .row(3, [320, 160], [780, 260], [1420, 160], [2560, 220])
  .row(4, [840, 200], [2620, 160])
  .row(5, [900, 200])
  .solid(1, 1750, 120)
  .rope(860, 1, 3).rope(2640, 1, 3)
  .spawn('hollow_crown_knight', 0, 300, 1200, 4).spawn('relic_bat', 1, 700, 300, 2).spawn('runebound_golem', 0, 1900, 900, 3)
  .spawn('relic_bat', 3, 780, 260, 2).spawn('hollow_crown_knight', 1, 1300, 400, 3).spawn('relic_bat', 4, 2620, 160, 2)
  .spawn('runebound_golem', 2, 1360, 280, 2)
  .portal('p_dunes', 80, 0, 'glasswind_dunes', 'p_ruins', 'Glasswind Dunes')
  .portal('p_ridge', 2920, 0, 'frostveil_ridge', 'p_ruins', 'Frostveil Ridge')
  .portal('p_abyss', 1000, 5, 'the_underdeep', 'p_ruins', 'The Underdeep')
  .portal('p_contested', 2700, 4, 'shattered_march', 'p_ruins', 'The Shattered March');

const underdeep = new MapBuilder(852)
  .row(1, [200, 280], [640, 260], [1600, 260], [2000, 240])
  .row(2, [260, 200], [1660, 200])
  .row(3, [700, 260], [1100, 320])
  .rope(780, 1, 3).rope(1260, 0, 3)
  .spawn('voidling', 1, 200, 280, 2).spawn('drowned_knight', 0, 200, 800, 4).spawn('voidling', 3, 700, 260, 2)
  .spawn('drowned_knight', 0, 1500, 800, 3).spawn('voidling', 2, 1660, 200, 2)
  .spawn('drowned_choir', 0, 1100, 300, 1, 300_000)
  .portal('p_ruins', 80, 0, 'hollow_crown_ruins', 'p_abyss', 'Hollow Crown Ruins');

// ---------------------------------------------------------------------------
// The class zones
// ---------------------------------------------------------------------------
const spire = new MapBuilder(952)
  .row(1, [200, 300], [900, 300], [1700, 300])
  .row(2, [300, 200], [1000, 200], [1800, 200])
  .row(3, [400, 240], [1100, 200], [1900, 200])
  .row(4, [500, 240], [1200, 240])
  .row(5, [600, 240], [1300, 240])
  .row(6, [700, 500])
  .row(7, [900, 200])
  .rope(2000, 0, 3)
  .spawn('gilded_imp', 0, 200, 2000, 5).spawn('skyscale_drake', 2, 1000, 200, 2).spawn('gilded_imp', 3, 1900, 200, 2)
  .spawn('skyscale_drake', 5, 1300, 240, 2).spawn('warden_aurelion', 6, 900, 200, 1, 300_000)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_spire', 'Hearthmere')
  .portal('p_court', 1000, 7, 'sovereign_court', 'p_spire', 'Sovereign Court', 'S')
  .npc({ id: 'npc_spire_quartermaster', name: 'Spire Quartermaster', x: 260, role: 'shop',
    lines: ['Nobles only. The Spire provides for those who were named to stand above.'],
    look: { outfit: 'armor', headwear: 'crown', palette: { primary: '#e8d8a8', secondary: '#8a6a2a' } } });

const court = new MapBuilder(672)
  .row(1, [300, 300], [1800, 300])
  .row(2, [380, 160], [1880, 160])
  .row(3, [700, 1000])
  .row(4, [1000, 400])
  .rope(760, 0, 3).rope(1640, 0, 3)
  .spawn('throne_guard', 0, 300, 700, 3).spawn('throne_guard', 0, 1400, 800, 3).spawn('crowned_specter', 3, 700, 1000, 4)
  .spawn('crowned_specter', 1, 300, 300, 2).spawn('last_regent', 4, 1050, 300, 1, 600_000)
  .portal('p_spire', 80, 0, 'upper_spire', 'p_court', 'Upper Spire')
  .npc({ id: 'npc_court_treasurer', name: 'Treasurer Vael', x: 200, role: 'shop',
    lines: ['The Court does not haggle. The Court does not need to.'],
    look: { outfit: 'robe', headwear: 'crown', accessory: 'cape', palette: { primary: '#2a1a3a', secondary: '#ffd84a' } } });

// ---------------------------------------------------------------------------
// PvP
// ---------------------------------------------------------------------------
const march = new MapBuilder(672)
  .row(1, [200, 300], [800, 300], [1400, 300], [2000, 300])
  .row(2, [260, 200], [1460, 200])
  .row(3, [880, 200], [2080, 200])
  .rope(960, 1, 3).rope(2160, 1, 3)
  .spawn('hollow_crown_knight', 0, 300, 1000, 3).spawn('ember_imp', 1, 800, 300, 2).spawn('runebound_golem', 0, 1500, 1100, 2)
  .spawn('relic_bat', 3, 880, 200, 2).spawn('obsidian_golem', 1, 2000, 300, 2).spawn('cinder_djinnling', 2, 1460, 200, 2)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_contested', 'Hearthmere')
  .portal('p_ruins', 2720, 0, 'hollow_crown_ruins', 'p_contested', 'Hollow Crown Ruins');

const arena = new MapBuilder(672)
  .row(1, [300, 200], [1100, 200])
  .row(2, [650, 300])
  .rope(800, 0, 2)
  .portal('p_town', 80, 0, 'town_hearthmere', 'p_arena', 'Hearthmere')
  .npc({ id: 'npc_arena_master', name: 'Arena Master Toke', x: 200, role: 'flavor',
    lines: ['In the Crucible every name may strike every other. The strong still win. That is the point.'],
    look: { outfit: 'vest', bodyType: 'broad', weapon: 'fists', palette: { primary: '#8a2a2a', secondary: '#2a2a2a' } } });

export const MAPS: MapDef[] = [
  hearthmere.build({ id: 'town_hearthmere', name: 'Hearthmere', biome: 'city', width: 2600, height: 772, levelRange: [1, 200], music: 'town_hearthmere', town: true }),
  mudfield.build({ id: 'lowlands_mudfield', name: 'The Lowlands: Mudfield', biome: 'meadow', width: 2200, height: 772, levelRange: [1, 8], music: 'field_lowlands' }),
  reedmarsh.build({ id: 'lowlands_reedmarsh', name: 'The Lowlands: Reedmarsh', biome: 'meadow', width: 2600, height: 832, levelRange: [5, 12], music: 'field_lowlands' }),
  meadow.build({ id: 'sunpetal_meadow', name: 'Sunpetal Meadow', biome: 'meadow', width: 2800, height: 772, levelRange: [8, 18], music: 'field_meadow' }),
  wood.build({ id: 'whisperbark_wood', name: 'Whisperbark Wood', biome: 'forest', width: 3000, height: 952, levelRange: [15, 28], music: 'field_forest' }),
  hollow.build({ id: 'mossheart_hollow', name: 'Mossheart Hollow', biome: 'forest', width: 2000, height: 772, levelRange: [25, 35], music: 'boss_forest' }),
  dunes.build({ id: 'glasswind_dunes', name: 'Glasswind Dunes', biome: 'desert', width: 3000, height: 772, levelRange: [30, 45], music: 'field_desert' }),
  ridge.build({ id: 'frostveil_ridge', name: 'Frostveil Ridge', biome: 'snow', width: 2800, height: 952, levelRange: [40, 55], music: 'field_snow' }),
  caldera.build({ id: 'cinderforge_caldera', name: 'Cinderforge Caldera', biome: 'volcano', width: 2600, height: 772, levelRange: [50, 72], music: 'field_volcano' }),
  ruins.build({ id: 'hollow_crown_ruins', name: 'Hollow Crown Ruins', biome: 'ruins', width: 3000, height: 952, levelRange: [60, 85], music: 'field_ruins' }),
  underdeep.build({ id: 'the_underdeep', name: 'The Underdeep', biome: 'abyss', width: 2400, height: 952, levelRange: [80, 110], music: 'field_abyss' }),
  spire.build({ id: 'upper_spire', name: 'Upper Spire', biome: 'sky', width: 2400, height: 1052, levelRange: [90, 130], music: 'zone_spire', rankReq: 'A' }),
  court.build({ id: 'sovereign_court', name: 'Sovereign Court', biome: 'palace', width: 2400, height: 772, levelRange: [120, 200], music: 'zone_court', rankReq: 'S' }),
  march.build({ id: 'shattered_march', name: 'The Shattered March', biome: 'ruins', width: 2800, height: 772, levelRange: [30, 90], music: 'pvp_contested', pvp: 'contested' }),
  arena.build({ id: 'crucible_arena', name: 'The Crucible', biome: 'city', width: 1600, height: 772, levelRange: [1, 200], music: 'pvp_arena', pvp: 'arena' }),
];

export const MAP_INDEX: ReadonlyMap<string, MapDef> = new Map(MAPS.map((m) => [m.id, m]));
export const TOWN_MAP_ID = 'town_hearthmere';
/** Where new characters wake up: the Unwritten and Commoners start in the Lowlands. */
export function startMapFor(rank: Rank): string {
  return rank === 'E' || rank === 'D' ? 'lowlands_mudfield' : TOWN_MAP_ID;
}
