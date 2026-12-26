// Fake SystemContext + fake AI for the T5 tests (events, quests, ai).
import type {
  AiDirector, CharacterState, EventContext, EventDecision, ItemDef, MapDef, MobDef, QuestContext, QuestDraft, Rank, S2C,
  SkillIdea, WorldEventSnap, Element, Archetype,
} from '@fate/shared';
import type { KeyValueStore, OnlinePlayer, SystemContext } from '../src/core/system';

export function memoryStore(): KeyValueStore {
  const cols = new Map<string, Map<string, unknown>>();
  const col = (c: string) => { let m = cols.get(c); if (!m) cols.set(c, (m = new Map())); return m; };
  return {
    get: <T>(c: string, k: string) => structuredClone(col(c).get(k)) as T | undefined,
    set: <T>(c: string, k: string, v: T) => void col(c).set(k, structuredClone(v)),
    delete: (c, k) => void col(c).delete(k),
    all: <T>(c: string) => [...col(c).values()] as T[],
  };
}

const mob = (id: string, name: string, level: number, element: Element, shape: MobDef['look']['shape'], boss = false): MobDef => ({
  id, name, level, hp: 100, atk: 10, def: 5, xp: 20, glyph: [1, 3], speed: 60, element, boss,
  look: { shape, palette: {}, size: 1 }, attacks: [], drops: [],
});

export const MOBS: MobDef[] = [
  mob('slime', 'Puddle Slime', 5, 'water', 'slime'),
  mob('wolf', 'Dusk Wolf', 9, 'earth', 'wolf'),
  mob('imp', 'Ember Imp', 22, 'fire', 'imp'),
  mob('wisp', 'Pale Wisp', 24, 'spirit', 'spirit'),
  mob('king_slime', 'King Slime', 12, 'water', 'slime', true),
  mob('golem_boss', 'Old Golem', 28, 'earth', 'golem', true),
];

const baseMap = (id: string, name: string, extra: Partial<MapDef>): MapDef => ({
  id, name, biome: 'meadow', width: 2400, height: 720, groundY: 600, platforms: [], ropes: [], portals: [], npcs: [],
  spawns: [], pvp: 'none', town: false, music: 'x', levelRange: [1, 10], ...extra,
});

export const MAPS: MapDef[] = [
  baseMap('town', 'Hearthmere', {
    biome: 'city', town: true, levelRange: [1, 200],
    npcs: [
      { id: 'elder', name: 'Elder Wynn', x: 100, y: 0, role: 'quest', lines: ['Welcome.'], look: {} },
      { id: 'board', name: 'The Bounty Board', x: 300, y: 0, role: 'bounty', lines: [], look: {} },
      { id: 'fen', name: 'Old Fen', x: 500, y: 0, role: 'flavor', lines: ['Hm.'], look: {} },
    ],
  }),
  baseMap('meadow', 'Sunpetal Meadow', {
    levelRange: [1, 12],
    spawns: [
      { mobId: 'slime', x: 100, y: 0, w: 800, count: 8, respawnMs: 5000 },
      { mobId: 'wolf', x: 900, y: 0, w: 800, count: 6, respawnMs: 5000 },
      { mobId: 'king_slime', x: 1200, y: 0, w: 100, count: 1, respawnMs: 600000 },
    ],
  }),
  baseMap('wood', 'Whisperbark Wood', {
    biome: 'forest', levelRange: [15, 28],
    spawns: [
      { mobId: 'imp', x: 100, y: 0, w: 800, count: 8, respawnMs: 5000 },
      { mobId: 'wisp', x: 900, y: 0, w: 800, count: 6, respawnMs: 5000 },
      { mobId: 'golem_boss', x: 1200, y: 0, w: 100, count: 1, respawnMs: 600000 },
    ],
  }),
];

export const ITEMS: ItemDef[] = [
  { id: 'mat_spirit_dust', name: 'Spirit Dust', kind: 'material', rarity: 'common', levelReq: 1, price: 10, icon: 'dust', description: '' },
  { id: 'cos_party_hat', name: 'Party Hat', kind: 'cosmetic', rarity: 'common', levelReq: 1, price: 10, icon: 'hat', description: '' },
];

export interface PlayerOpts {
  rank?: Rank; rankPower?: number; level?: number; tags?: string[]; elements?: Element[]; archetype?: Archetype;
  flags?: string[]; x?: number; mapId?: string; partyId?: string; clanId?: string; jobIndex?: number; concept?: string;
  createdAt?: number; hp?: number;
}

export interface FakePlayer extends OnlinePlayer { inbox: S2C[] }

let pid = 0;
export function makePlayer(name: string, o: PlayerOpts = {}): FakePlayer {
  const ledger = {
    kills: 0, bossKills: 0, bossKillsAboveLevel: 0, deaths: 0, questsDone: 0, hardQuestsDone: 0, damageDealt: 0, healingDone: 0,
    partiesJoined: 0, partyTimeSec: 0, tradesDone: 0, itemsCrafted: 0, pvpWins: 0, pvpLosses: 0, mapsVisited: [], playTimeSec: 0,
    nightPlaySec: 0, meleeHits: 0, rangedHits: 0, magicHits: 0, glyphEarned: 0, helpedLowerRank: 0,
  };
  const char = {
    id: `c${++pid}`, level: o.level ?? 10, xp: 0, xpToNext: 100, rank: o.rank ?? 'B', fatePoints: 0, fpToPromote: 1000,
    hp: o.hp ?? 100, mp: 50, glyph: 0, titles: [] as string[], partyId: o.partyId, clanId: o.clanId, mapId: o.mapId ?? 'meadow',
    createdAt: o.createdAt ?? Date.UTC(2026, 0, 1),
    derived: { maxHp: 100, maxMp: 50, atk: 10, matk: 10, def: 5, critChance: 0.05, critMult: 1.5, moveSpeed: 140, jumpPower: 470 },
    job: { index: o.jobIndex ?? 1, title: 'Wanderer', family: 'common', rankAtAdvancement: o.rank ?? 'B', level: 10, skillIds: [], flavor: '', seed: 'x' },
    genome: {
      canonical: name.toLowerCase(), display: name, algoVersion: 't', birthRank: o.rank ?? 'B', rankPower: o.rankPower ?? 50,
      scores: { C: 50, A: 50, P: 50, Q: 50, J: 0, words: 1, fusion: 1, score: 50 }, conceptTier: 5,
      elements: o.elements ?? ['none'], archetype: o.archetype ?? 'ordinary', tags: o.tags ?? [], concept: o.concept ?? name.toLowerCase(),
      temperament: 'noble',
      palette: { primary: '#111111', secondary: '#222222', accent: '#333333', skin: '#444444', hair: '#555555', glow: '#ffee88' },
      appearance: { bodyType: 'average', hairStyle: 0, eyeStyle: 0, outfit: 'robe', headwear: 'none', accessory: 'none', weapon: 'none', auraStyle: 'none' },
      flags: o.flags ?? [], seed: `seed${pid}`,
    },
    ledger: { ...ledger, sinceAdvance: { ...ledger, mapsVisited: 0, levelsGained: 0, clanRankValue: 0 } },
  } as unknown as CharacterState;
  const inbox: S2C[] = [];
  return { id: char.id, name, char, mapId: o.mapId ?? 'meadow', x: o.x ?? 400, y: 600, send: (m) => void inbox.push(m), inbox };
}

export class FakeAi implements AiDirector {
  online = true;
  calls: { method: string; arg: unknown }[] = [];
  event: (ctx: EventContext) => EventDecision | null = () => null;
  quest: (ctx: QuestContext) => QuestDraft | null = () => null;
  line: string | null = null;
  async judgeName() { return null; }
  async ideateSkills(): Promise<SkillIdea[] | null> { return null; }
  async directEvent(ctx: EventContext) { this.calls.push({ method: 'directEvent', arg: ctx }); return this.event(ctx); }
  async writeQuest(ctx: QuestContext) { this.calls.push({ method: 'writeQuest', arg: ctx }); return this.quest(ctx); }
  async npcLine() { return this.line; }
}

export interface FakeCtx extends SystemContext {
  t: number;
  online: FakePlayer[];
  spawned: { id: string; mapId: string; mobId: string; count: number; opts?: { boss?: boolean; tag?: string; scale?: number; nameOverride?: string } }[];
  mapEvents: Map<string, WorldEventSnap | null>;
  broadcasts: { scope: string; msg: S2C }[];
  grants: { kind: 'xp' | 'glyph' | 'fp' | 'item'; playerId: string; amount: number | string; reason?: string }[];
  flags: { id: string; flag: string; on: boolean }[];
  despawned: string[];
  aiFake: FakeAi;
  add(p: FakePlayer): FakePlayer;
}

export function makeCtx(opts: { aiOnline?: boolean; now?: number } = {}): FakeCtx {
  let n = 0;
  const ai = new FakeAi();
  ai.online = !!opts.aiOnline;
  const ctx: FakeCtx = {
    t: opts.now ?? Date.UTC(2026, 11, 19, 12, 0, 0),
    online: [], spawned: [], mapEvents: new Map(), broadcasts: [], grants: [], flags: [], despawned: [], aiFake: ai,
    add(p) { this.online.push(p); return p; },
    players() { return this.online; },
    playerById(id) { return this.online.find((p) => p.id === id); },
    playerByName(name) { return this.online.find((p) => p.name.toLowerCase() === name.toLowerCase()); },
    playersOnMap(mapId) { return this.online.filter((p) => p.mapId === mapId); },
    map: (id) => MAPS.find((m) => m.id === id),
    maps: () => MAPS,
    mobDef: (id) => MOBS.find((m) => m.id === id),
    itemDef: (id) => ITEMS.find((i) => i.id === id),
    itemDefs: () => ITEMS,
    send(id, msg) { this.playerById(id)?.send(msg); },
    broadcastMap(mapId, msg) { this.broadcasts.push({ scope: mapId, msg }); for (const p of this.playersOnMap(mapId)) p.send(msg); },
    broadcastAll(msg) { this.broadcasts.push({ scope: '*', msg }); for (const p of this.online) p.send(msg); },
    grantXp(playerId, amount, reason) { this.grants.push({ kind: 'xp', playerId, amount, reason }); },
    grantGlyph(playerId, amount, reason) { this.grants.push({ kind: 'glyph', playerId, amount, reason }); },
    grantFatePoints(playerId, amount, reason) { this.grants.push({ kind: 'fp', playerId, amount, reason }); },
    giveItem(playerId, itemId) { this.grants.push({ kind: 'item', playerId, amount: itemId }); return true; },
    takeItem: () => true,
    setRank: () => undefined,
    pushSelf: () => undefined,
    setPvpFlag(id, flag, on) { this.flags.push({ id, flag, on }); },
    canAttack: () => true,
    castSkillAs: () => null,
    moveTo(id, mapId, x) { const p = this.playerById(id); if (!p) return false; p.mapId = mapId; if (x !== undefined) p.x = x; return true; },
    spawnMobs(mapId, mobId, count, _x, _w, o) {
      const ids = Array.from({ length: count }, () => `inst${++n}`);
      this.spawned.push({ id: ids.join(','), mapId, mobId, count, opts: o });
      return ids;
    },
    despawnTagged(_mapId, tag) { this.despawned.push(tag); },
    setMapEvent(mapId, ev) { this.mapEvents.set(mapId, ev); },
    now() { return this.t; },
    log: () => undefined,
    ai,
    storage: memoryStore(),
    sSeatAvailable: () => true,
    snapOf: () => undefined,
  };
  return ctx;
}

/** All mob instance ids spawned so far whose spawn options match a predicate. */
export function spawnedIds(ctx: FakeCtx, pred: (s: FakeCtx['spawned'][number]) => boolean = () => true): string[] {
  return ctx.spawned.filter(pred).flatMap((s) => s.id.split(','));
}

export const flush = () => new Promise((r) => setTimeout(r, 0));
