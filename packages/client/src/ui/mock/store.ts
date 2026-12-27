// Mock Store for the UI gallery: in-memory state + a tiny fake server for interactions.
import type { Store, ClientState, Toast } from '../../contracts';
import { parseWardrobeSlot } from '@fate/shared';
import type { S2C, C2S, Rank } from '@fate/shared';
import { characterFor, ITEM_DEFS, PERSONAS } from './data';

type Listener = (s: ClientState, prev: ClientState) => void;

export function baseState(): ClientState {
  return {
    connected: true, closed: null, namesToday: null, screen: 'title', roster: null, me: null, myId: 'me', map: null, itemDefs: ITEM_DEFS, party: null, clan: null, quests: [], chat: [], toasts: [],
    dialog: null, trade: null, invites: [], reveal: null, advancement: null, worldEvent: null, nameCheck: null, targetInfo: null, bonds: [], rivalry: null, court: null, stalls: null, myStall: null, plot: null, stallView: null, stallHint: null, market: null, ping: 42,
    windows: { inventory: false, skills: false, stats: false, quests: false, party: false, clan: false, map: false, settings: false, chatFull: false, court: false, rivals: false, card: false, keys: false, stall: false, visit: false, market: false },
  };
}

export interface MockStore extends Store { emit(msg: S2C): void }

export function createMockStore(initial: Partial<ClientState> = {}): MockStore {
  let state: ClientState = { ...baseState(), ...initial };
  const subs = new Set<Listener>();
  const handlers = new Map<string, Set<(m: never) => void>>();
  let toastId = 1;
  const store: MockStore = {
    get: () => state,
    set(patch) { const prev = state; state = { ...state, ...patch }; subs.forEach((f) => f(state, prev)); },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    on(t, fn) { let s = handlers.get(t); if (!s) handlers.set(t, (s = new Set())); s.add(fn as (m: never) => void); return () => s!.delete(fn as (m: never) => void); },
    emit(msg) { handlers.get(msg.t)?.forEach((f) => (f as (m: S2C) => void)(msg)); },
    toast(kind: Toast['kind'], text: string) { store.set({ toasts: [...state.toasts, { id: toastId++, kind, text }] }); },
    send(msg: C2S) { fakeServer(store, msg); },
  };
  return store;
}

function fakeServer(store: MockStore, msg: C2S): void {
  const s = store.get();
  const me = s.me;
  switch (msg.t) {
    case 'checkName': {
      const taken = ['light', 'god', 'naruto', 'luffy'].includes(msg.name.toLowerCase());
      const p = PERSONAS[msg.name];
      setTimeout(() => store.set({ nameCheck: { t: 'nameCheck', name: msg.name, available: !taken, reason: taken ? 'taken' : undefined, omen: taken ? undefined : p?.omen ?? 'A quiet wind turns to listen as you speak it.' } }), 260);
      break;
    }
    case 'createCharacter': {
      const p = PERSONAS[msg.name] ?? { ...PERSONAS.Kevin, name: msg.name };
      const ch = characterFor(PERSONAS[msg.name] ? msg.name : 'Kevin', 1);
      ch.genome.display = msg.name; ch.genome.canonical = msg.name.toLowerCase();
      setTimeout(() => store.set({ me: ch, reveal: { rank: p.rank as Rank, rankPower: p.rankPower, concept: p.concept, omen: p.omen }, screen: 'reveal' }), 1400);
      break;
    }
    case 'setHotbar': if (me) { const hb = [...me.hotbar]; hb[msg.slot] = msg.ref; store.set({ me: { ...me, hotbar: hb } }); } break;
    case 'allocateStat': if (me && me.freeStatPoints > 0) { const n = Math.min(msg.amount, me.freeStatPoints); store.set({ me: { ...me, stats: { ...me.stats, [msg.stat]: me.stats[msg.stat] + n }, freeStatPoints: me.freeStatPoints - n } }); } break;
    case 'equip': if (me) {
      const e = me.inventory.find((x) => x.uid === msg.uid); const d = e && s.itemDefs[e.itemId];
      if (e && d?.look) {
        const old = me.wardrobe?.[d.look.slot];
        store.set({ me: { ...me, wardrobe: { ...me.wardrobe, [d.look.slot]: e }, inventory: [...me.inventory.filter((x) => x.uid !== e.uid), ...(old ? [old] : [])] } });
      } else if (e && d?.slot) { const old = me.equipment[d.slot]; store.set({ me: { ...me, equipment: { ...me.equipment, [d.slot]: e }, inventory: [...me.inventory.filter((x) => x.uid !== e.uid), ...(old ? [old] : [])] } }); }
    } break;
    case 'unequip': if (me) {
      const worn = parseWardrobeSlot(msg.slot), old = worn && me.wardrobe?.[worn];
      if (worn) { if (old) store.set({ me: { ...me, wardrobe: { ...me.wardrobe, [worn]: undefined }, inventory: [...me.inventory, old] } }); break; }
    }
    if (me) { const k = msg.slot as keyof typeof me.equipment; const old = me.equipment[k]; if (old) { const eq = { ...me.equipment }; delete eq[k]; store.set({ me: { ...me, equipment: eq, inventory: [...me.inventory, old] } }); } } break;
    case 'useItem': if (me) {
      const e = me.inventory.find((x) => x.uid === msg.uid); const d = e && s.itemDefs[e.itemId];
      if (e && d) store.set({ me: { ...me, hp: Math.min(me.derived.maxHp, me.hp + (d.effect?.hp ?? 0)), mp: Math.min(me.derived.maxMp, me.mp + (d.effect?.mp ?? 0)), inventory: me.inventory.map((x) => (x.uid === e.uid ? { ...x, qty: x.qty - 1 } : x)).filter((x) => x.qty > 0) } });
    } break;
    case 'shopBuy': if (me) {
      const p = s.dialog?.shop?.find((x) => x.itemId === msg.itemId); if (!p) break;
      store.set({ me: { ...me, glyph: me.glyph - p.price * msg.qty, inventory: [...me.inventory, { itemId: msg.itemId, qty: msg.qty, uid: 'b' + Math.random().toString(36).slice(2) }] } });
      store.toast('loot', `Bought ${s.itemDefs[msg.itemId]?.name ?? msg.itemId} ×${msg.qty}`);
    } break;
    case 'shopSell': if (me) {
      const e = me.inventory.find((x) => x.uid === msg.uid); const d = e && s.itemDefs[e.itemId]; if (!e || !d) break;
      store.set({ me: { ...me, glyph: me.glyph + Math.floor(d.price * 0.5) * msg.qty, inventory: me.inventory.map((x) => (x.uid === e.uid ? { ...x, qty: x.qty - msg.qty } : x)).filter((x) => x.qty > 0) } });
    } break;
    case 'chat': store.set({ chat: [...s.chat, { channel: msg.channel, from: me?.genome.display ?? 'You', fromRank: me?.rank, text: msg.to ? `→ ${msg.to}: ${msg.text}` : msg.text, time: Date.now() }] }); break;
    case 'tradeLock': if (s.trade) store.set({ trade: { ...s.trade, you: { ...s.trade.you, locked: true }, them: { ...s.trade.them, locked: true } } }); break;
    case 'tradeConfirm': if (s.trade) { store.set({ trade: { ...s.trade, you: { ...s.trade.you, confirmed: true } } }); setTimeout(() => { const t = store.get().trade; if (t) store.set({ trade: { ...t, them: { ...t.them, confirmed: true }, status: 'done' } }); }, 900); } break;
    case 'tradeOffer': if (s.trade && me) store.set({ trade: { ...s.trade, you: { ...s.trade.you, items: msg.items.map((i) => me.inventory.find((e) => e.uid === i.uid)!).filter(Boolean), glyph: msg.glyph } } }); break;
    case 'respawn': if (me) setTimeout(() => store.set({ me: { ...me, hp: me.derived.maxHp } }), 300); break;
    default: break;
  }
}
