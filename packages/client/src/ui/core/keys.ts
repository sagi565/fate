// Key hints: small key caps that always name the key the player chose.
import { keymap, SLOTS, type Action, type Bind } from '../../core/keymap';
import type { DragPayload } from './drag';
import { cx, h, text, toggle, type Scope } from './dom';

/** A key cap for a bind. It follows changes, and hides while the bind has no key. */
export function keyHint(scope: Scope, b: Bind, cls = ''): HTMLElement {
  const el = h('span', { class: cx('f-key', cls) });
  const paint = () => { const k = keymap.label(b); text(el, k); toggle(el, 'f-key-none', !k); };
  scope.add(keymap.subscribe(paint)); paint();
  return el;
}

/** "Press V" when there is a key for it, otherwise what to do instead. */
export function pressOr(b: Bind, otherwise: string): string {
  const k = keymap.label(b);
  return k ? `Press ${k}` : otherwise;
}

export interface ActionInfo { label: string; short: string; /** picture on the key: a glyph, or a plain mark */ glyph?: string; mark?: string; color: string }
const info = (label: string, short: string, art: string, color: string): ActionInfo => (art.length === 1 ? { label, short, mark: art, color } : { label, short, glyph: art, color });
const MOVE = '#9be8ff', ACT = '#ffb27a', WIN = '#d8d0ea', YES = '#a8f0a0';
export const ACTION_INFO: Record<Action, ActionInfo> = {
  left: info('Move left', 'Left', '←', MOVE), right: info('Move right', 'Right', '→', MOVE),
  up: info('Climb up · enter a portal', 'Up', '↑', MOVE), down: info('Climb down', 'Down', '↓', MOVE), jump: info('Jump', 'Jump', 'boots', MOVE),
  attack: info('Basic attack', 'Attack', 'slash', ACT), pickup: info('Pick up', 'Pick up', 'gloves', ACT), bond: info('Bond strike', 'Bond', 'ring', ACT),
  job: info('Claim a new job', 'New job', 'star', '#ffe08a'), home: info('Home · all your names', 'Home', 'home', '#f1d79a'),
  accept: info('Accept an invitation', 'Accept', '✓', YES), decline: info('Decline an invitation', 'Decline', '✕', '#ff9aa6'),
  'win:stats': info('Character', 'Hero', 'shield', WIN), 'win:inventory': info('Inventory', 'Bag', 'bag', WIN), 'win:skills': info('Skills', 'Skills', 'book', WIN),
  'win:quests': info('Quests', 'Quests', 'scroll', WIN), 'win:party': info('Party', 'Party', 'heart', WIN), 'win:clan': info('Clan', 'Clan', 'crown', WIN),
  'win:court': info('Court', 'Court', 'helmet', WIN), 'win:rivals': info('Fated Rivals', 'Rivals', 'sword', WIN), 'win:card': info('Fate Card', 'Card', 'card', WIN),
  'win:market': info('Market', 'Market', 'coin', WIN), 'win:stall': info('My Shop', 'Shop', 'shop', WIN),
  'win:map': info('World Map', 'Map', 'eye', WIN), 'win:keys': info('Key settings', 'Keys', 'keyboard', WIN), 'win:settings': info('Settings', 'Settings', 'gear', WIN),
  ...Object.fromEntries(Array.from({ length: SLOTS }, (_, i) => [`slot:${i}`, info(`Hotbar slot ${i + 1}`, `Slot ${i + 1}`, '+', '#8d86a3')])),
};
export function tint(a: Action): string { return ACTION_INFO[a].color; }

/** What a dragged thing becomes on a key. */
export function payloadBind(p: DragPayload): Bind {
  return p.kind === 'bind' ? p.bind : p.kind === 'hotbar' ? `slot:${p.slot}` : `${p.kind}:${p.ref}`;
}
