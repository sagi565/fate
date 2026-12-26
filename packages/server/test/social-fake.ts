// A small in-memory SystemContext for exercising the social system without the core.
import { FP_GAIN_MULT, FP_LOSS_MULT } from '@fate/shared';
import type { CharacterState, InventoryEntry, MapDef, NpcDef, PlayerSnap, Rank, S2C, AiDirector } from '@fate/shared';
import type { KeyValueStore, OnlinePlayer, SystemContext } from '../src/core/system';
import { ITEMS, getItem } from '../src/content/items';
import { createSocial } from '../src/systems/social';

const npc = (id: string, name: string, role: NpcDef['role'], x: number, extra: Partial<NpcDef> = {}): NpcDef =>
  ({ id, name, role, x, y: 0, lines: [], look: {}, ...extra });

const baseMap = (id: string, o: Partial<MapDef>): MapDef => ({
  id, name: id, biome: 'meadow', width: 2000, height: 600, groundY: 500, platforms: [], ropes: [], portals: [],
  npcs: [], spawns: [], pvp: 'none', town: false, music: 'x', levelRange: [1, 200], ...o,
});

export const MAPS: MapDef[] = [
  baseMap('town', { town: true, npcs: [
    npc('npc_general', 'Mira', 'shop', 100),
    npc('npc_weaponsmith', 'Brann', 'shop', 300),
    npc('npc_bounty', 'Warden Vale', 'bounty', 500, { lines: ['Names with prices on them.'] }),
  ] }),
  baseMap('field', { pvp: 'contested' }),
  baseMap('meadow', { pvp: 'none' }),
  baseMap('court', { rankReq: 'S', npcs: [npc('npc_court', 'Treasurer', 'shop', 100)] }),
];

export interface FakePlayer extends OnlinePlayer { inbox: S2C[] }

export function makeWorld() {
  let clock = 1_000_000;
  let uid = 0;
  const players = new Map<string, FakePlayer>();
  const flags = new Map<string, Record<string, { on: boolean; meta?: Record<string, unknown> }>>();
  const staff = new Set<string>();
  const data = new Map<string, Map<string, unknown>>();
  const fpLog: { id: string; amount: number; reason: string }[] = [];

  const storage: KeyValueStore = {
    get: <T,>(c: string, k: string) => data.get(c)?.get(k) as T | undefined,
    set: <T,>(c: string, k: string, v: T) => { if (!data.has(c)) data.set(c, new Map()); data.get(c)!.set(k, structuredClone(v)); },
    delete: (c, k) => { data.get(c)?.delete(k); },
    all: <T,>(c: string) => [...(data.get(c)?.values() ?? [])].map((v) => structuredClone(v)) as T[],
  };

  const ctx: SystemContext = {
    players: () => players.values(),
    playerById: (id) => players.get(id),
    playerByName: (name) => [...players.values()].find((p) => p.name.toLowerCase() === name.toLowerCase()),
    playersOnMap: (m) => [...players.values()].filter((p) => p.mapId === m),
    map: (id) => MAPS.find((m) => m.id === id),
    maps: () => MAPS,
    mobDef: () => undefined,
    itemDef: (id) => getItem(id),
    itemDefs: () => ITEMS,
    send: (id, msg) => { players.get(id)?.inbox.push(msg); },
    broadcastMap: (m, msg) => { for (const p of players.values()) if (p.mapId === m) p.inbox.push(msg); },
    broadcastAll: (msg) => { for (const p of players.values()) p.inbox.push(msg); },
    grantXp: (id, n) => { const p = players.get(id); if (p) p.char.xp += n; },
    grantGlyph: (id, n) => { const p = players.get(id); if (p) p.char.glyph += n; },
    grantFatePoints: (id, n, reason) => {
      const p = players.get(id); if (!p) return;
      const amt = n >= 0 ? n * FP_GAIN_MULT[p.char.rank] : n * FP_LOSS_MULT[p.char.rank];
      p.char.fatePoints += amt;
      fpLog.push({ id, amount: amt, reason });
    },
    giveItem: (id, itemId, qty) => {
      const p = players.get(id); if (!p) return false;
      if (p.char.inventory.length >= 40) return false;
      p.char.inventory.push({ itemId, qty, uid: `u${++uid}` });
      return true;
    },
    takeItem: (id, u, qty) => {
      const p = players.get(id); if (!p) return false;
      const i = p.char.inventory.findIndex((e) => e.uid === u);
      if (i < 0 || p.char.inventory[i].qty < qty) return false;
      p.char.inventory[i].qty -= qty;
      if (p.char.inventory[i].qty === 0) p.char.inventory.splice(i, 1);
      return true;
    },
    setRank: (id, rank) => { const p = players.get(id); if (p) p.char.rank = rank; },
    pushSelf: () => {},
    setPvpFlag: (id, flag, on, meta) => { const f = flags.get(id) ?? {}; f[flag] = { on, meta }; flags.set(id, f); },
    canAttack: () => true,
    spawnMobs: () => [],
    castSkillAs: () => null,
    moveTo: (id, mapId, x) => { const p = players.get(id); if (!p) return false; p.mapId = mapId; if (x !== undefined) p.x = x; return true; },
    despawnTagged: () => {},
    setMapEvent: () => {},
    now: () => clock,
    log: () => {},
    ai: {} as AiDirector,
    storage,
    sSeatAvailable: () => false,
    snapOf: (id) => (players.has(id) ? ({ staff: staff.has(id) } as PlayerSnap) : undefined),
  };

  const social = createSocial(ctx);

  function add(name: string, o: { rank?: Rank; level?: number; glyph?: number; mapId?: string; x?: number; inventory?: InventoryEntry[]; fp?: number } = {}): FakePlayer {
    const id = `id_${name.toLowerCase()}`;
    const char = {
      id, level: o.level ?? 10, xp: 0, rank: o.rank ?? 'C', fatePoints: o.fp ?? 0, glyph: o.glyph ?? 0,
      hp: 500, mp: 100, derived: { maxHp: 500 }, inventory: o.inventory ?? [], equipment: {},
      ledger: { tradesDone: 0, pvpWins: 0, pvpLosses: 0, partiesJoined: 0, partyTimeSec: 0, helpedLowerRank: 0,
        sinceAdvance: { tradesDone: 0, pvpWins: 0, pvpLosses: 0, partiesJoined: 0, partyTimeSec: 0, helpedLowerRank: 0, clanRankValue: 0 } },
    } as unknown as CharacterState;
    const p: FakePlayer = { id, name, char, mapId: o.mapId ?? 'town', x: o.x ?? 100, y: 0, inbox: [], send: (m) => p.inbox.push(m) };
    players.set(id, p);
    social.onPlayerJoin?.(p);
    return p;
  }

  return {
    ctx, social, players, flags, staff, storage, fpLog,
    add,
    remove(p: FakePlayer) { social.onPlayerLeave?.(p); players.delete(p.id); },
    advance(ms: number) { clock += ms; social.onTick?.(ms); },
    tick() { social.onTick?.(33); },
    msg(p: FakePlayer, m: Parameters<NonNullable<typeof social.onMessage>>[1]) { social.onMessage?.(p, m); },
    say(p: FakePlayer, text: string, channel: 'map' | 'world' | 'party' | 'clan' | 'whisper' = 'map', to?: string) {
      social.onMessage?.(p, { t: 'chat', channel, text, ...(to ? { to } : {}) });
    },
    last<T extends S2C['t']>(p: FakePlayer, t: T): Extract<S2C, { t: T }> | undefined {
      for (let i = p.inbox.length - 1; i >= 0; i--) if (p.inbox[i].t === t) return p.inbox[i] as Extract<S2C, { t: T }>;
      return undefined;
    },
    all<T extends S2C['t']>(p: FakePlayer, t: T): Extract<S2C, { t: T }>[] {
      return p.inbox.filter((m) => m.t === t) as Extract<S2C, { t: T }>[];
    },
    errors(p: FakePlayer) { return p.inbox.filter((m) => m.t === 'error').map((m) => (m as { code: string }).code); },
  };
}

export type World = ReturnType<typeof makeWorld>;
