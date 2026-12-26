// ============================================================================
// Keyboard input (ARCHITECTURE keys). Plain DOM listeners instead of Phaser's
// keyboard plugin so the DOM UI keeps full control of text fields: while
// `isTyping()` is true nothing is captured and held keys are released.
//   arrows move/climb · Space jump · Z attack · X pickup · Up on portal = enter
//   1..0 hotbar · I K J L P G M windows · B strike with a bonded name
// ============================================================================

export type Action =
  | { kind: 'attack' }
  | { kind: 'pickup' }
  | { kind: 'up' }
  | { kind: 'bond' }
  | { kind: 'hotbar'; slot: number }
  | { kind: 'window'; window: 'inventory' | 'skills' | 'stats' | 'quests' | 'party' | 'clan' | 'map' };

const GAME_CODES = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyZ', 'KeyX',
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0',
]);

const WINDOW_KEYS: Record<string, Extract<Action, { kind: 'window' }>['window']> = {
  KeyI: 'inventory', KeyK: 'skills', KeyJ: 'stats', KeyL: 'quests', KeyP: 'party', KeyG: 'clan', KeyM: 'map',
};

function isTextTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
}

export class Keyboard {
  private held = new Set<string>();
  private queue: Action[] = [];
  enabled = true;
  /** Whether core should toggle store.windows for I/K/J/... (off when the UI handles them itself). */
  handleWindows = true;

  constructor(private isTyping: () => boolean) {
    window.addEventListener('keydown', this.onDown);
    window.addEventListener('keyup', this.onUp);
    window.addEventListener('blur', this.releaseAll);
    document.addEventListener('visibilitychange', this.releaseAll);
  }

  private blocked(e: KeyboardEvent): boolean {
    return !this.enabled || this.isTyping() || isTextTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey;
  }

  private onDown = (e: KeyboardEvent): void => {
    if (this.blocked(e)) { if (this.held.size) this.releaseAll(); return; }
    const code = e.code;
    if (GAME_CODES.has(code)) e.preventDefault();
    if (e.repeat) return;
    this.held.add(code);
    if (code === 'KeyZ') this.queue.push({ kind: 'attack' });
    else if (code === 'KeyX') this.queue.push({ kind: 'pickup' });
    else if (code === 'KeyB') this.queue.push({ kind: 'bond' });
    else if (code === 'ArrowUp') this.queue.push({ kind: 'up' });
    else if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      this.queue.push({ kind: 'hotbar', slot: n === 0 ? 9 : n - 1 });
    } else if (this.handleWindows && WINDOW_KEYS[code]) {
      this.queue.push({ kind: 'window', window: WINDOW_KEYS[code]! });
    }
  };

  private onUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  private releaseAll = (): void => { this.held.clear(); };

  isDown(code: string): boolean { return this.held.has(code); }

  get left(): boolean { return this.held.has('ArrowLeft'); }
  get right(): boolean { return this.held.has('ArrowRight'); }
  get up(): boolean { return this.held.has('ArrowUp'); }
  get down(): boolean { return this.held.has('ArrowDown'); }
  get jump(): boolean { return this.held.has('Space'); }

  /** The hotbar slot whose key is held (the last one pressed), or -1. */
  get heldSlot(): number {
    let slot = -1;
    for (const c of this.held) if (c.startsWith('Digit')) slot = c === 'Digit0' ? 9 : Number(c.slice(5)) - 1;
    return slot;
  }

  /** Edge-triggered actions since the last call. */
  drain(): Action[] {
    if (!this.queue.length) return [];
    const q = this.queue;
    this.queue = [];
    return this.enabled ? q : [];
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onDown);
    window.removeEventListener('keyup', this.onUp);
    window.removeEventListener('blur', this.releaseAll);
    document.removeEventListener('visibilitychange', this.releaseAll);
  }
}
