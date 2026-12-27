// ============================================================================
// Client store — the single source of truth the DOM UI (T8) and the scenes read.
// Server messages flow in through `receive()` (called by the net client): first
// the reducer folds them into ClientState, then raw listeners (`on`) fire.
// ============================================================================
import type { C2S, S2C } from '@fate/shared';
import type { ClientState, Store, Toast } from '../contracts';
import { reduce } from './reducer';

type RawListener = (msg: S2C) => void;
type Sender = (msg: C2S) => boolean;

export const TOAST_TTL_MS = 5200;
export const TOAST_MAX = 6;

export function initialState(): ClientState {
  return {
    connected: false,
    closed: null,
    namesToday: null,
    screen: 'title',
    roster: null,
    me: null,
    myId: null,
    map: null,
    itemDefs: {},
    party: null,
    clan: null,
    quests: [],
    chat: [],
    toasts: [],
    dialog: null,
    trade: null,
    invites: [],
    reveal: null,
    advancement: null,
    worldEvent: null,
    nameCheck: null,
    targetInfo: null,
    bonds: [],
    rivalry: null,
    court: null,
    stalls: null, myStall: null, plot: null, stallView: null, stallHint: null, market: null,
    ping: 0,
    windows: {
      inventory: false, skills: false, stats: false, quests: false, party: false,
      clan: false, map: false, settings: false, chatFull: false,
      court: false, rivals: false, card: false, keys: false, stall: false, visit: false, market: false,
    },
  };
}

export interface ClientStore extends Store {
  /** Net client entry point: fold a server message into state, then notify raw listeners. */
  receive(msg: S2C): void;
  /** Net client installs the transport. Returns false when the message could not be sent. */
  setSender(send: Sender): void;
}

export function createStore(): ClientStore {
  let state = initialState();
  let sender: Sender = () => false;
  let toastSeq = 0;
  let lastOfflineWarning = 0;

  const subs = new Set<(s: ClientState, prev: ClientState) => void>();
  const raw = new Map<S2C['t'], Set<RawListener>>();
  let notifying = false;
  /** Last state every subscriber has seen; a set() from inside a subscriber is delivered as a follow-up pass. */
  let delivered = state;

  function commit(next: ClientState): void {
    if (next === state) return;
    state = next;
    if (notifying) return;
    notifying = true;
    try {
      while (delivered !== state) {
        const prev = delivered;
        const cur = state;
        delivered = cur;
        for (const fn of [...subs]) {
          try { fn(cur, prev); } catch (err) { console.error('[store] subscriber failed', err); }
        }
      }
    } finally {
      notifying = false;
    }
  }

  function toast(kind: Toast['kind'], text: string): void {
    const id = ++toastSeq;
    const toasts = [...state.toasts, { id, kind, text }].slice(-TOAST_MAX);
    commit({ ...state, toasts });
    setTimeout(() => {
      if (!state.toasts.some((t) => t.id === id)) return;
      commit({ ...state, toasts: state.toasts.filter((t) => t.id !== id) });
    }, kind === 'rank' || kind === 'event' ? TOAST_TTL_MS * 1.6 : TOAST_TTL_MS);
  }

  const store: ClientStore = {
    get: () => state,

    set(patch) {
      commit({ ...state, ...patch });
    },

    subscribe(fn) {
      subs.add(fn);
      return () => { subs.delete(fn); };
    },

    send(msg) {
      const ok = sender(msg);
      if (!ok && msg.t !== 'input' && msg.t !== 'ping') {
        const now = Date.now();
        if (now - lastOfflineWarning > 4000) {
          lastOfflineWarning = now;
          toast('warning', 'Not connected to the realm. Reconnecting…');
        }
      }
    },

    on(t, fn) {
      let set = raw.get(t);
      if (!set) { set = new Set(); raw.set(t, set); }
      const l = fn as unknown as RawListener;
      set.add(l);
      return () => { set!.delete(l); };
    },

    toast,

    receive(msg) {
      const { next, toasts } = reduce(state, msg);
      commit(next);
      for (const t of toasts) toast(t.kind, t.text);
      const set = raw.get(msg.t);
      if (set) {
        for (const fn of [...set]) {
          try { fn(msg); } catch (err) { console.error(`[store] listener for '${msg.t}' failed`, err); }
        }
      }
    },

    setSender(send) { sender = send; },
  };

  return store;
}
