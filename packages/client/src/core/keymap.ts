// ============================================================================
// Which key does what. Every key the game listens to goes through here, so the
// player can move anything to any key (the Keys window) and every hint on screen
// can name the key that is really in use.
//
//   a key (KeyboardEvent.code) holds one bind:
//     an action            'jump', 'attack', 'win:inventory', 'slot:0' …
//     a skill or an item   'skill:<id>', 'item:<id>' (straight on a key, no slot)
//
// Codes are physical keys, so a Hebrew (or any other) keyboard language works.
// A layout belongs to a character and is kept on this computer; a new character
// starts from the last layout used, without the other hero's skills.
// ============================================================================
import type { ClientState } from '../contracts';

export const SLOTS = 10;
export type WindowId = Exclude<keyof ClientState['windows'], 'chatFull' | 'visit'>;
export type Action =
  | 'left' | 'right' | 'up' | 'down' | 'jump' | 'attack' | 'pickup' | 'bond' | 'job' | 'home' | 'accept' | 'decline'
  | `slot:${number}` | `win:${WindowId}`;
export type Bind = Action | `skill:${string}` | `item:${string}`;
export type Layout = Record<string, Bind>;

export const DEFAULTS: Readonly<Layout> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Space: 'jump', KeyZ: 'attack', KeyX: 'pickup', KeyB: 'bond', KeyF: 'job', KeyH: 'home', KeyY: 'accept', KeyN: 'decline',
  Digit1: 'slot:0', Digit2: 'slot:1', Digit3: 'slot:2', Digit4: 'slot:3', Digit5: 'slot:4',
  Digit6: 'slot:5', Digit7: 'slot:6', Digit8: 'slot:7', Digit9: 'slot:8', Digit0: 'slot:9',
  KeyI: 'win:inventory', KeyK: 'win:skills', KeyJ: 'win:stats', KeyL: 'win:quests', KeyP: 'win:party', KeyG: 'win:clan',
  KeyM: 'win:map', KeyO: 'win:settings', KeyU: 'win:court', KeyV: 'win:rivals', KeyC: 'win:card', KeyE: 'win:market', KeyT: 'win:stall', Backslash: 'win:keys',
};
export const ACTIONS: readonly Action[] = Object.values(DEFAULTS) as Action[];
const ACTION_SET = new Set<string>(ACTIONS);

/** The keyboard as drawn in the Keys window: rows of [code, width in key units]. Only these keys can hold a bind. */
export const BOARD: readonly (readonly (readonly [string, number])[])[] = [
  [['Escape', 1.5], ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1], ['F10', 1]],
  [['Backquote', 1], ['Digit1', 1], ['Digit2', 1], ['Digit3', 1], ['Digit4', 1], ['Digit5', 1], ['Digit6', 1], ['Digit7', 1], ['Digit8', 1], ['Digit9', 1], ['Digit0', 1], ['Minus', 1], ['Equal', 1], ['Backspace', 1.5]],
  [['Tab', 1.5], ['KeyQ', 1], ['KeyW', 1], ['KeyE', 1], ['KeyR', 1], ['KeyT', 1], ['KeyY', 1], ['KeyU', 1], ['KeyI', 1], ['KeyO', 1], ['KeyP', 1], ['BracketLeft', 1], ['BracketRight', 1], ['Backslash', 1]],
  [['CapsLock', 1.75], ['KeyA', 1], ['KeyS', 1], ['KeyD', 1], ['KeyF', 1], ['KeyG', 1], ['KeyH', 1], ['KeyJ', 1], ['KeyK', 1], ['KeyL', 1], ['Semicolon', 1], ['Quote', 1], ['Enter', 1.75]],
  [['Shift', 2.25], ['KeyZ', 1], ['KeyX', 1], ['KeyC', 1], ['KeyV', 1], ['KeyB', 1], ['KeyN', 1], ['KeyM', 1], ['Comma', 1], ['Period', 1], ['Slash', 1], ['Shift', 2.25]],
  [['Control', 1.75], ['Alt', 1.75], ['Space', 7.5], ['Alt', 1.75], ['Control', 1.75]],
];
/** The block to the right of the letters. Empty string: a gap. */
export const SIDE: readonly (readonly string[])[] = [
  ['Insert', 'Home', 'PageUp'], ['Delete', 'End', 'PageDown'], ['', '', ''], ['', 'ArrowUp', ''], ['ArrowLeft', 'ArrowDown', 'ArrowRight'],
];
/** Keys drawn on the board that never change, and what they do. */
export const FIXED: Readonly<Record<string, string>> = { Escape: 'Close', Enter: 'Chat', CapsLock: '', Backspace: '' };
const BINDABLE = new Set<string>([...BOARD.flat().map(([c]) => c), ...SIDE.flat()].filter((c) => c && !(c in FIXED)));
export function bindable(code: string): boolean { return BINDABLE.has(code); }

/** Left and right Shift, Ctrl and Alt are one key each. */
export function codeOf(e: { code: string }): string {
  return e.code.replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1');
}

const NAMES: Record<string, string> = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Control: 'Ctrl', CapsLock: 'Caps',
  Insert: 'Ins', Delete: 'Del', PageUp: 'PgUp', PageDown: 'PgDn', Escape: 'Esc', Backspace: 'Back',
};
/** What is printed on the key. */
export function keyName(code: string): string {
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '');
}

export function isAction(b: string): b is Action { return ACTION_SET.has(b); }
/** The skill or item id of a bind that sits straight on a key. */
export function refOf(b: Bind | null): string | null {
  return b && /^(skill|item):/.test(b) ? b.slice(b.indexOf(':') + 1) : null;
}
export function slotOf(b: Bind | null): number { return b?.startsWith('slot:') ? Number(b.slice(5)) : -1; }

interface Saved { keys: Layout; /** actions this save knows about: one added to the game later still gets its usual key */ known: string[] }
const STORE = 'fate.keys';
const LAST = '*';

/** A layout from storage, checked key by key: broken or outdated entries are dropped, never fatal. */
export function restore(raw: unknown): Layout {
  const s = raw as Partial<Saved> | null | undefined;
  if (!s || typeof s !== 'object' || !s.keys || typeof s.keys !== 'object') return { ...DEFAULTS };
  const out: Layout = {}; const used = new Set<string>();
  for (const [code, b] of Object.entries(s.keys)) {
    if (!BINDABLE.has(code) || typeof b !== 'string' || used.has(b) || !(isAction(b) || refOf(b))) continue;
    out[code] = b; used.add(b);
  }
  const known = new Set(Array.isArray(s.known) ? s.known : ACTIONS);
  for (const [code, b] of Object.entries(DEFAULTS)) if (!known.has(b) && !used.has(b) && !out[code]) out[code] = b;
  return out;
}

export class Keymap {
  private keys: Layout = { ...DEFAULTS };
  private owner = LAST;
  private subs = new Set<() => void>();

  constructor() { this.keys = restore(this.read()[LAST]); }

  private read(): Record<string, unknown> {
    try { const m = JSON.parse(localStorage.getItem(STORE) ?? '{}') as unknown; return m && typeof m === 'object' && !Array.isArray(m) ? m as Record<string, unknown> : {}; } catch { return {}; }
  }
  private save(): void {
    const mine: Saved = { keys: this.keys, known: [...ACTIONS] };
    const shared: Saved = { keys: Object.fromEntries(Object.entries(this.keys).filter(([, b]) => isAction(b))), known: [...ACTIONS] };
    try { localStorage.setItem(STORE, JSON.stringify({ ...this.read(), [LAST]: shared, [this.owner]: this.owner === LAST ? shared : mine })); } catch { /* private window: kept until the page closes */ }
  }
  private changed(): void { this.save(); this.subs.forEach((f) => f()); }

  /** Switch to a character's own layout. */
  use(characterId: string): void {
    if (characterId === this.owner) return;
    this.owner = characterId;
    const all = this.read();
    this.keys = restore(all[characterId] ?? all[LAST]);
    this.subs.forEach((f) => f());
  }

  subscribe(f: () => void): () => void { this.subs.add(f); return () => { this.subs.delete(f); }; }

  at(code: string): Bind | null { return this.keys[code] ?? null; }
  keyOf(b: Bind): string | null { return Object.keys(this.keys).find((c) => this.keys[c] === b) ?? null; }
  /** The name of the key a bind sits on, or '' when it has none. */
  label(b: Bind): string { const c = this.keyOf(b); return c ? keyName(c) : ''; }
  /** Skills and items that sit straight on a key, in keyboard order. */
  extras(): { code: string; ref: string }[] {
    return [...BINDABLE].flatMap((code) => { const ref = refOf(this.at(code)); return ref ? [{ code, ref }] : []; });
  }
  /** Actions that lost their key. */
  loose(): Action[] { const on = new Set<string>(Object.values(this.keys)); return ACTIONS.filter((a) => !on.has(a)); }

  /** Put a bind on a key. It leaves its old key; whatever was on the new key is taken off (or swaps places when `swap`). */
  put(code: string, b: Bind, swap = false): void {
    if (!BINDABLE.has(code) || this.keys[code] === b) return;
    const from = this.keyOf(b); const was = this.keys[code];
    const next = { ...this.keys };
    if (from) { delete next[from]; if (swap && was) next[from] = was; }
    next[code] = b;
    this.keys = next; this.changed();
  }
  clear(code: string): void {
    if (!this.keys[code]) return;
    const next = { ...this.keys }; delete next[code];
    this.keys = next; this.changed();
  }
  reset(): void { this.keys = { ...DEFAULTS }; this.changed(); }

  /** Keys that browsers and Windows take first when held together with others: only a problem when bound. */
  private held(e: KeyboardEvent): boolean {
    return (e.ctrlKey && !this.at('Control')) || (e.altKey && !this.at('Alt')) || e.metaKey;
  }
  /** What this key press means in the game, or null. Shortcuts such as Ctrl+C stay shortcuts unless Ctrl itself is a game key. */
  hit(e: KeyboardEvent): Bind | null { return this.held(e) ? null : this.at(codeOf(e)); }
}

export const keymap = new Keymap();

/** Do an action as if its key was pressed, for buttons on screen. */
export function perform(b: Bind): void { window.dispatchEvent(new CustomEvent<Bind>('fate:perform', { detail: b })); }
