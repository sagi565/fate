import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIONS, BOARD, codeOf, DEFAULTS, Keymap, restore, SIDE } from '../src/core/keymap';

const press = (code: string, mods: Partial<KeyboardEvent> = {}) => ({ code, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, ...mods }) as KeyboardEvent;

describe('keymap', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
  });

  it('every action has a usual key that is on the drawn keyboard', () => {
    const drawn = new Set([...BOARD.flat().map(([c]) => c), ...SIDE.flat()]);
    for (const c of Object.keys(DEFAULTS)) expect(drawn.has(c), c).toBe(true);
    expect(new Set(ACTIONS).size).toBe(ACTIONS.length);
  });

  it('moves an action, frees its old key and leaves the replaced one without a key', () => {
    const k = new Keymap();
    k.put('KeyI', 'attack');
    expect(k.keyOf('attack')).toBe('KeyI'); expect(k.at('KeyZ')).toBeNull();
    expect(k.loose()).toEqual(['win:inventory']);
  });

  it('swaps two keys when dragged from one to the other', () => {
    const k = new Keymap();
    k.put('KeyX', 'attack', true);
    expect(k.at('KeyX')).toBe('attack'); expect(k.at('KeyZ')).toBe('pickup'); expect(k.loose()).toEqual([]);
  });

  it('remembers each character, and a new one starts from the last actions without foreign skills', () => {
    const k = new Keymap();
    k.use('a'); k.put('KeyQ', 'skill:a:s1'); k.put('KeyW', 'jump');
    k.use('b'); expect(k.at('KeyQ')).toBeNull(); expect(k.at('KeyW')).toBe('jump');
    k.put('KeyE', 'jump');
    const again = new Keymap(); again.use('a');
    expect(again.at('KeyQ')).toBe('skill:a:s1'); expect(again.at('KeyW')).toBe('jump');
    expect(again.extras()).toEqual([{ code: 'KeyQ', ref: 'a:s1' }]);
  });

  it('survives damaged storage, and gives an action added later its usual key', () => {
    localStorage.setItem('fate.keys', '{oops'); expect(new Keymap().at('KeyZ')).toBe('attack');
    expect(restore({ keys: 5 })).toEqual(DEFAULTS);
    const old = restore({ keys: { KeyQ: 'attack', KeyW: 'attack', KeyE: 'nonsense', F11: 'jump', KeyR: 7 }, known: ACTIONS.filter((a) => a !== 'win:keys') });
    expect(old).toEqual({ KeyQ: 'attack', Backslash: 'win:keys' });
  });

  it('leaves Ctrl shortcuts alone until Ctrl is a game key, and joins left and right', () => {
    const k = new Keymap();
    expect(k.hit(press('KeyC', { ctrlKey: true }))).toBeNull();
    k.put('Control', 'attack');
    expect(k.hit(press('ControlRight', { ctrlKey: true }))).toBe('attack');
    expect(k.hit(press('KeyC', { ctrlKey: true }))).toBe('win:card');
    expect(codeOf(press('ShiftLeft'))).toBe('Shift');
  });
});
