// Minimal headless Fate client for tests and bots.
import WebSocket from 'ws';
import type { C2S, S2C, MapDef, PlayerSnap, CharacterState } from '@fate/shared';

type Snapshot = Extract<S2C, { t: 'snapshot' }>;

export class TestClient {
  readonly ws: WebSocket;
  readonly received: S2C[] = [];
  readonly errors: Extract<S2C, { t: 'error' }>[] = [];
  readonly counts = new Map<string, number>();
  character: CharacterState | null = null;
  token: string | null = null;
  youId: string | null = null;
  map: MapDef | null = null;
  snap: Snapshot | null = null;
  seq = 0;
  private waiters: { pred: (m: S2C) => boolean; resolve: (m: S2C) => void }[] = [];
  readonly opened: Promise<void>;

  constructor(url: string, readonly label = 'bot') {
    this.ws = new WebSocket(url);
    this.opened = new Promise((res, rej) => { this.ws.once('open', () => res()); this.ws.once('error', rej); });
    this.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString()) as S2C;
      this.counts.set(msg.t, (this.counts.get(msg.t) ?? 0) + 1);
      if (msg.t !== 'snapshot') { this.received.push(msg); if (this.received.length > 2000) this.received.splice(0, 1000); }
      switch (msg.t) {
        case 'snapshot': this.snap = msg; break;
        case 'characterCreated': this.character = msg.character; this.token = msg.token; break;
        case 'loggedIn': this.character = msg.character; break;
        case 'self': this.character = msg.character; break;
        case 'selfPatch': if (this.character) Object.assign(this.character, msg.patch); break;
        case 'mapEnter': this.map = msg.map; this.youId = msg.youId; this.snap = null; break;
        case 'error': this.errors.push(msg); break;
        default: break;
      }
      for (const w of [...this.waiters]) if (w.pred(msg)) { this.waiters.splice(this.waiters.indexOf(w), 1); w.resolve(msg); }
    });
  }

  send(msg: C2S): void { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg)); }

  waitFor<T extends S2C['t']>(t: T, pred: (m: Extract<S2C, { t: T }>) => boolean = () => true, timeoutMs = 5000): Promise<Extract<S2C, { t: T }>> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.resolve !== done);
        reject(new Error(`${this.label}: timed out waiting for '${t}'`));
      }, timeoutMs);
      const done = (m: S2C) => { clearTimeout(timer); resolve(m as Extract<S2C, { t: T }>); };
      this.waiters.push({ pred: (m) => m.t === t && pred(m as Extract<S2C, { t: T }>), resolve: done });
    });
  }

  me(): PlayerSnap | undefined { return this.snap?.players.find((p) => p.id === this.youId); }

  input(i: Partial<{ left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean }>, dtMs = 50): void {
    this.send({ t: 'input', input: { seq: ++this.seq, left: !!i.left, right: !!i.right, up: !!i.up, down: !!i.down, jump: !!i.jump, dtMs } });
  }

  async create(name: string): Promise<Extract<S2C, { t: 'characterCreated' }>> {
    await this.opened;
    this.send({ t: 'hello', client: `test:${this.label}` });
    await this.waitFor('welcome');
    const created = this.waitFor('characterCreated', () => true, 10_000);
    const entered = this.waitFor('mapEnter', () => true, 10_000);
    this.send({ t: 'createCharacter', name });
    const c = await created;
    await entered;
    return c;
  }

  close(): void { try { this.ws.close(); } catch { /* ignore */ } }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
