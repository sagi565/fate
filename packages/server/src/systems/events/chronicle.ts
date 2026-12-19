// ============================================================================
// World Memory. The server remembers: a chronicle of every notable event,
// landmarks named after the players who made them (max 12 per map, the oldest
// crumble into ruins and then vanish), decrees, map scars, anti-farming
// counters and novelty. Everything persists through the core KeyValueStore.
// ============================================================================
import type { KeyValueStore } from '../../core/system';

export interface ChronicleEntry {
  id: string;
  at: number;
  templateId: string;
  title: string;
  tier: 'local' | 'regional' | 'global' | 'mythic';
  mapId: string;
  mapName: string;
  protagonists: string[];
  success: boolean;
  text: string;
}

export interface Landmark {
  name: string;
  kind: 'statue' | 'crater' | 'tree' | 'sign' | 'scar' | 'shrine' | 'ruin';
  by: string[];
  at: number;
}

export interface Decree {
  by: string;
  text: string;
  xpMult: number;
  until: number;
}

const COL = 'fate_world';
const MAX_CHRONICLE = 300;
const MAX_LANDMARKS = 12;
const DAY = 86_400_000;

export class Chronicle {
  constructor(private readonly store: KeyValueStore) {}

  private get<T>(key: string, fallback: T): T {
    return this.store.get<T>(COL, key) ?? fallback;
  }
  private set<T>(key: string, v: T): void {
    this.store.set(COL, key, v);
  }

  // ---- chronicle -------------------------------------------------------------
  record(e: ChronicleEntry): void {
    const list = this.get<ChronicleEntry[]>('chronicle', []);
    list.push(e);
    if (list.length > MAX_CHRONICLE) list.splice(0, list.length - MAX_CHRONICLE);
    this.set('chronicle', list);
  }

  recent(n = 20, mapId?: string): ChronicleEntry[] {
    const list = this.get<ChronicleEntry[]>('chronicle', []);
    return (mapId ? list.filter((e) => e.mapId === mapId) : list).slice(-n).reverse();
  }

  // ---- landmarks ---------------------------------------------------------------
  landmarks(mapId: string): Landmark[] {
    return this.get<Landmark[]>(`landmarks:${mapId}`, []);
  }

  /**
   * Raise a landmark. Landmarks age: after 30 days they crumble into ruins, after
   * 60 they vanish. When a map is full, the oldest ruin (or else the oldest
   * landmark) makes room, and the next-oldest landmark starts to crumble.
   */
  addLandmark(mapId: string, lm: Landmark): void {
    const age = (l: Landmark) => lm.at - l.at;
    let list = this.landmarks(mapId)
      .filter((l) => l.name !== lm.name && age(l) < 60 * DAY)
      .map((l) => (l.kind !== 'ruin' && age(l) > 30 * DAY ? ruin(l) : l));
    list.push(lm);
    if (list.length > MAX_LANDMARKS) {
      const r = list.findIndex((l) => l.kind === 'ruin');
      list.splice(r >= 0 ? r : 0, 1);
      const s = list.findIndex((l) => l.kind !== 'ruin' && l !== lm);
      if (s >= 0) list[s] = ruin(list[s]);
    }
    list = list.slice(-MAX_LANDMARKS);
    this.set(`landmarks:${mapId}`, list);
  }

  // ---- decrees & scars -------------------------------------------------------------
  decree(mapId: string, now: number): Decree | undefined {
    const d = this.store.get<Decree>(COL, `decree:${mapId}`);
    return d && d.until > now ? d : undefined;
  }
  setDecree(mapId: string, d: Decree): void { this.set(`decree:${mapId}`, d); }

  scars(mapId: string): number { return this.get<number>(`scars:${mapId}`, 0); }
  addScar(mapId: string): number { const n = this.scars(mapId) + 1; this.set(`scars:${mapId}`, n); return n; }

  // ---- anti-farming / novelty ------------------------------------------------------
  /** How many times this exact set of protagonists has triggered events this week. */
  pairCount(key: string, now: number): number {
    return this.get<number>(`pairs:${Math.floor(now / (7 * DAY))}:${key}`, 0);
  }
  bumpPair(key: string, now: number): void {
    const k = `pairs:${Math.floor(now / (7 * DAY))}:${key}`;
    this.set(k, this.get<number>(k, 0) + 1);
  }

  /** Last time a tag combination was seen (for the novelty bonus). */
  comboSeen(key: string): number | undefined { return this.store.get<number>(COL, `combo:${key}`); }
  markCombo(key: string, now: number): void { this.set(`combo:${key}`, now); }

  /** Generic persisted timestamps (cooldowns, caps, once-ever flags). */
  stamp(key: string): number | undefined { return this.store.get<number>(COL, `t:${key}`); }
  setStamp(key: string, at: number): void { this.set(`t:${key}`, at); }

  stamps(key: string): number[] { return this.get<number[]>(`ts:${key}`, []); }
  pushStamp(key: string, at: number, keepMs: number): void {
    const list = this.stamps(key).filter((t) => at - t < keepMs);
    list.push(at);
    this.set(`ts:${key}`, list);
  }

  /** First-kill records (legendary hunts). Returns true if this was the first. */
  claimFirst(key: string, by: string, at: number): boolean {
    const k = `first:${key}`;
    if (this.store.get(COL, k)) return false;
    this.set(k, { by, at });
    return true;
  }
}

function ruin(l: Landmark): Landmark {
  return l.kind === 'ruin' ? l : { ...l, kind: 'ruin', name: `Ruins of ${l.name}` };
}

/** Diminishing returns for repeated protagonists in one week: 100% / 50% / 20% / 0%. */
export function diminishing(count: number): number {
  return [1, 0.5, 0.2][count] ?? 0;
}
