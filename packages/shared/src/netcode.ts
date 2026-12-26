// ============================================================================
// Compact snapshots for the internet. A full snapshot repeats every entity's
// name, rank, job title… 20 times a second; here each entity is split into what
// moves (sent every time) and its card `s` (sent only when it changed, or in a
// `full` snapshot after somebody joined the map). One packed snapshot is shared
// by every player on the map; the websocket is ordered, so nobody misses a card.
// Clients opt in with `hello.packed`; everyone else keeps getting `snapshot`.
// ============================================================================
import type { S2C } from './protocol';

export type Snapshot = Extract<S2C, { t: 'snapshot' }>;
type Group = 'players' | 'mobs' | 'projectiles' | 'summons' | 'zones' | 'drops';
type Entity = { id: string } & Record<string, unknown>;
type PackedEntity = Record<string, unknown> & { id: string; s?: Record<string, unknown> };

export type PackedSnapshot = { t: 'snap'; tick: number; time: number; full?: true } & Partial<Record<Group, PackedEntity[]>>;

/** Fields sent in every snapshot; everything else belongs to the card. */
const MOVING: Record<Group, readonly string[]> = {
  players: ['x', 'y', 'vx', 'vy', 'facing', 'anim', 'hp', 'mp', 'statuses', 'lastInputSeq', 'castSkillId'],
  mobs: ['x', 'y', 'vx', 'facing', 'anim', 'hp', 'statuses'],
  projectiles: ['x', 'y', 'vx', 'vy', 'rot'],
  summons: ['x', 'y', 'facing', 'hp', 'anim'],
  zones: ['x', 'y'],
  drops: ['x', 'y'],
};
const GROUPS = Object.keys(MOVING) as Group[];
const MOVING_SET = Object.fromEntries(GROUPS.map((g) => [g, new Set(['id', ...MOVING[g]])])) as Record<Group, Set<string>>;
const HAS_STATUSES: ReadonlySet<Group> = new Set<Group>(['players', 'mobs']);

/** Server side, one per map. */
export class SnapshotPacker {
  private cards: Record<Group, Map<string, string>> = emptyCards<string>();

  pack(snap: Snapshot, full: boolean): PackedSnapshot {
    const out: PackedSnapshot = { t: 'snap', tick: snap.tick, time: snap.time };
    if (full) out.full = true;
    const next = emptyCards<string>();
    for (const g of GROUPS) {
      const list = snap[g] as unknown as Entity[];
      if (!list.length) continue;
      out[g] = list.map((e) => {
        const p: PackedEntity = { id: e.id };
        const card: Record<string, unknown> = {};
        for (const k in e) {
          const v = e[k];
          if (!MOVING_SET[g].has(k)) card[k] = v;
          else if (k !== 'statuses' || (v as unknown[]).length) p[k] = v;
        }
        const sig = JSON.stringify(card);
        next[g].set(e.id, sig);
        if (full || this.cards[g].get(e.id) !== sig) p.s = card;
        return p;
      });
    }
    this.cards = next;
    return out;
  }
}

/** Client side: turns packed snapshots back into ordinary ones. */
export class SnapshotUnpacker {
  private cards: Record<Group, Map<string, Record<string, unknown>>> = emptyCards();
  private ready = false;

  /** Null until the first full snapshot of the connection. */
  unpack(msg: PackedSnapshot): Snapshot | null {
    if (msg.full) this.ready = true;
    if (!this.ready) return null;
    const next: typeof this.cards = emptyCards();
    const out = { t: 'snapshot', tick: msg.tick, time: msg.time } as unknown as Record<Group, unknown[]>;
    for (const g of GROUPS) {
      out[g] = [];
      for (const { s, ...moving } of msg[g] ?? []) {
        const card = s ?? this.cards[g].get(moving.id);
        if (!card) continue;
        next[g].set(moving.id, card);
        out[g].push({ ...(HAS_STATUSES.has(g) ? { statuses: [] } : {}), ...card, ...moving });
      }
    }
    this.cards = next;
    return out as unknown as Snapshot;
  }
}

function emptyCards<T>(): Record<Group, Map<string, T>> {
  return Object.fromEntries(GROUPS.map((g) => [g, new Map<string, T>()])) as Record<Group, Map<string, T>>;
}
