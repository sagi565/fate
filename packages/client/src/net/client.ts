// ============================================================================
// WebSocket client: connects to /ws (Vite proxies to :2567 in dev), logs in
// with the stored token, auto-reconnects with backoff, measures ping and keeps
// a server-clock estimate for snapshot interpolation.
// ============================================================================
import type { C2S, S2C } from '@fate/shared';
import { SnapshotUnpacker, decode, encode, type PackedSnapshot } from '@fate/shared';
import type { ClientStore } from '../state/store';

export const TOKEN_KEY = 'fate.token';
const CLIENT_ID = 'fate-web/0.1';
const PING_EVERY_MS = 2000;
const BACKOFF_MIN_MS = 500;
const BACKOFF_MAX_MS = 8000;
/** Outside the world, a page nobody touches for this long lets go of the server, so the server can sleep. */
const REST_AFTER_MS = 10 * 60_000;

export interface NetClient {
  connect(): void;
  close(): void;
  /** Estimated current server time (ms, server clock). */
  serverNow(): number;
  /** Smoothed round-trip time in ms. */
  readonly rtt: number;
  readonly connected: boolean;
  token(): string | null;
  forgetToken(): void;
}

/** Compressed frames need DecompressionStream (every current browser); without it the server sends plain JSON. */
const CAN_UNPACK = typeof DecompressionStream === 'function';

function inflate(data: ArrayBuffer): Promise<string> {
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).text();
}

export function storedToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function saveToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private mode: session-only login */ }
}

function socketUrl(): string {
  const override = new URLSearchParams(location.search).get('server');
  if (override) return override;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}

/** Errors that mean "the stored token is useless": forget it and go to the title screen. */
const AUTH_ERROR = /^(bad_token|no_character|unknown_account|invalid_token|auth_failed)$/i;
/** Close code the server uses when the same character logs in elsewhere. */
const CLOSE_REPLACED = 4000;

export function createNet(store: ClientStore): NetClient {
  let ws: WebSocket | null = null;
  let open = false;
  let closedByUs = false;
  let replaced = false;
  let resting = false;
  let lastTouch = Date.now();
  let backoff = BACKOFF_MIN_MS;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let pingTimer: ReturnType<typeof setInterval> | undefined;
  let rtt = 0;
  /** serverTime - performance.now(), from the lowest-RTT sample in a sliding window. */
  let clockOffset: number | null = null;
  const clockSamples: { offset: number; rtt: number }[] = [];
  let token = storedToken();
  let build: string | undefined;
  let unpacker = new SnapshotUnpacker();

  function sendRaw(msg: C2S): boolean {
    if (!ws || !open || ws.readyState !== WebSocket.OPEN) return false;
    try { ws.send(encode(msg)); return true; } catch { return false; }
  }

  store.setSender(sendRaw);

  /** Into the world with the same character, or fetch the roster for the screens outside it. */
  function comeBack(): void {
    if (!token) return;
    const st = store.get();
    if ((st.screen === 'game' || st.screen === 'reveal') && st.me) sendRaw({ t: 'login', token, charId: st.me.id });
    else sendRaw({ t: 'listCharacters' });
  }

  function onMessage(raw: string): void {
    let msg: S2C;
    try {
      const wire = decode<S2C | PackedSnapshot>(raw);
      if (wire?.t === 'snap') {
        const snap = unpacker.unpack(wire);
        if (!snap) return;
        msg = snap;
      } else msg = wire;
    } catch (err) {
      console.warn('[net] bad message', err);
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;

    switch (msg.t) {
      case 'welcome':
        if (clockOffset === null) clockOffset = msg.serverTime - performance.now();
        // The server came back with a newer game: load it. (Only where this page came from that server.)
        if (build && msg.build && msg.build !== build) { location.reload(); return; }
        build = msg.build ?? build;
        // hello only identifies the account. In the world (a reconnect), login puts the same
        // character back; anywhere else, fetch the roster for the home screen.
        comeBack();
        break;
      case 'gate':
        if (msg.open) comeBack();
        break;
      case 'pong': {
        const now = performance.now();
        const sample = Math.max(0, now - msg.ts);
        rtt = rtt === 0 ? sample : rtt * 0.8 + sample * 0.2;
        sampleClock(msg.serverTime, sample, now);
        store.set({ ping: Math.round(rtt) });
        break;
      }
      case 'snapshot':
        // Snapshots keep the clock honest between pings (one-way delay folds into the interp buffer).
        if (clockOffset === null) clockOffset = msg.time - performance.now();
        break;
      case 'account':
      case 'characterCreated':
        token = msg.token;
        saveToken(token);
        break;
      case 'error':
        if (AUTH_ERROR.test(msg.code) && token) {
          token = null;
          saveToken(null);
          const sc = store.get().screen;
          store.set({ roster: null, ...(sc === 'game' || sc === 'home' ? { screen: 'title' as const, me: null, myId: null, map: null } : {}) });
        }
        break;
    }
    store.receive(msg);
  }

  /** Keep the offset from the lowest-RTT sample among the recent ones (NTP-style). */
  function sampleClock(serverTime: number, sampleRtt: number, now: number): void {
    clockSamples.push({ offset: serverTime + sampleRtt / 2 - now, rtt: sampleRtt });
    if (clockSamples.length > 10) clockSamples.shift();
    let best = clockSamples[0]!;
    for (const c of clockSamples) if (c.rtt < best.rtt) best = c;
    clockOffset = best.offset;
  }

  function connect(): void {
    closedByUs = false;
    resting = false;
    clearTimeout(retryTimer);
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    let socket: WebSocket;
    try { socket = new WebSocket(socketUrl()); } catch (err) {
      console.warn('[net] cannot open socket', err);
      scheduleRetry();
      return;
    }
    ws = socket;
    socket.binaryType = 'arraybuffer';
    unpacker = new SnapshotUnpacker();
    // Inflating is asynchronous; one chain keeps every message in the order it was sent.
    let queue: Promise<void> | null = null;
    const receive = (data: string | ArrayBuffer): void => {
      if (typeof data === 'string' && !queue) { onMessage(data); return; }
      const text = typeof data === 'string' ? data : inflate(data);
      const job: Promise<void> = (queue ?? Promise.resolve())
        .then(() => text)
        .then((raw) => { if (ws === socket) onMessage(raw); })
        .catch((err: unknown) => console.warn('[net] bad frame', err))
        .then(() => { if (queue === job) queue = null; });
      queue = job;
    };
    socket.onopen = () => {
      if (ws !== socket) return;
      open = true;
      backoff = BACKOFF_MIN_MS;
      sendRaw({ t: 'hello', token: token ?? undefined, client: CLIENT_ID, packed: CAN_UNPACK });
      clearInterval(pingTimer);
      ping();
      pingTimer = setInterval(ping, PING_EVERY_MS);
    };
    socket.onmessage = (ev) => { if (ws === socket) receive(ev.data as string | ArrayBuffer); };
    socket.onerror = () => { /* onclose follows; the retry lives there */ };
    socket.onclose = (ev) => {
      if (ws !== socket) return;
      const wasOpen = open;
      open = false;
      ws = null;
      clearInterval(pingTimer);
      if (store.get().connected || wasOpen) store.set({ connected: false });
      if (ev.code === CLOSE_REPLACED) {
        // Logged in from another tab/device: don't fight over the character.
        replaced = true;
        store.toast('warning', 'This character is now playing elsewhere. Reload to take it back.');
        return;
      }
      if (!closedByUs && !resting) scheduleRetry();
    };
  }

  function ping(): void { sendRaw({ t: 'ping', ts: performance.now() }); }

  function scheduleRetry(): void {
    clearTimeout(retryTimer);
    const delay = backoff * (0.75 + Math.random() * 0.5);
    backoff = Math.min(BACKOFF_MAX_MS, backoff * 1.7);
    retryTimer = setTimeout(connect, delay);
  }

  function letGo(): void {
    const { screen } = store.get();
    if (resting || closedByUs || replaced || screen === 'game' || screen === 'reveal' || Date.now() - lastTouch < REST_AFTER_MS) return;
    resting = true;
    clearTimeout(retryTimer);
    ws?.close();
  }
  setInterval(letGo, 30_000);
  const touched = () => { lastTouch = Date.now(); if (resting) { backoff = BACKOFF_MIN_MS; connect(); } };
  for (const type of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(type, touched, { passive: true, capture: true });

  // Reconnect immediately when the tab comes back / network returns.
  const kick = () => { if (!open && !resting && !closedByUs && !replaced) { backoff = BACKOFF_MIN_MS; connect(); } };
  window.addEventListener('online', kick);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { touched(); kick(); } });

  return {
    connect,
    close() {
      closedByUs = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      ws?.close();
    },
    serverNow: () => performance.now() + (clockOffset ?? 0),
    get rtt() { return rtt; },
    get connected() { return open; },
    token: () => token,
    forgetToken() { token = null; saveToken(null); },
  };
}
