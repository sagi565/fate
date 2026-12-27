// ============================================================================
// Keyboard input. Plain DOM listeners instead of Phaser's keyboard plugin so the
// DOM UI keeps full control of text fields: while `isTyping()` is true nothing is
// captured and held keys are released. Which key does what: core/keymap.ts.
// ============================================================================
import { codeOf, keymap, refOf, slotOf, type Action as Move, type Bind, type WindowId } from '../keymap';

export type Action =
  | { kind: 'attack' }
  | { kind: 'pickup' }
  | { kind: 'up' }
  | { kind: 'bond' }
  /** a hotbar slot, or a skill or item that sits straight on a key */
  | { kind: 'use'; bind: Bind }
  | { kind: 'window'; window: WindowId };

/** Jobs, windows, home and invites belong to the DOM UI, which listens for its own keys. */
const forUi = (b: Bind): boolean => b === 'job' || b === 'home' || b === 'accept' || b === 'decline' || b.startsWith('win:');
const usable = (b: Bind): boolean => slotOf(b) >= 0 || refOf(b) !== null;

function isTextTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
}

export class Keyboard {
  /** Keys held down, with what each one meant when it was pressed. */
  private held = new Map<string, Bind>();
  private queue: Action[] = [];
  private readonly offKeymap: () => void;
  enabled = true;
  /** Whether core should toggle store.windows for the window keys (off when the UI handles them itself). */
  handleWindows = true;

  constructor(private isTyping: () => boolean) {
    window.addEventListener('keydown', this.onDown);
    window.addEventListener('keyup', this.onUp);
    window.addEventListener('blur', this.releaseAll);
    window.addEventListener('fate:perform', this.onPerform);
    document.addEventListener('visibilitychange', this.releaseAll);
    this.offKeymap = keymap.subscribe(this.releaseAll);
  }

  private onDown = (e: KeyboardEvent): void => {
    const bind = !this.enabled || this.isTyping() || isTextTarget(e.target) ? null : keymap.hit(e);
    if (!bind) { if (this.held.size && (this.isTyping() || isTextTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey)) this.releaseAll(); return; }
    if (forUi(bind) && !(this.handleWindows && bind.startsWith('win:'))) return;
    e.preventDefault();
    if (e.repeat) return;
    const code = codeOf(e);
    this.held.delete(code); this.held.set(code, bind); // the last one pressed comes last
    this.push(bind);
  };

  private push(bind: Bind): void {
    if (bind === 'attack' || bind === 'pickup' || bind === 'bond' || bind === 'up') this.queue.push({ kind: bind });
    else if (usable(bind)) this.queue.push({ kind: 'use', bind });
    else if (this.handleWindows && bind.startsWith('win:')) this.queue.push({ kind: 'window', window: bind.slice(4) as WindowId });
  }

  private onPerform = (e: Event): void => { if (this.enabled) this.push((e as CustomEvent<Bind>).detail); };

  private onUp = (e: KeyboardEvent): void => {
    const code = codeOf(e);
    if (code === 'Alt' && this.held.has(code)) e.preventDefault(); // Windows would move the focus to the browser menu
    this.held.delete(code);
  };

  private releaseAll = (): void => { this.held.clear(); };

  isDown(a: Move): boolean { for (const b of this.held.values()) if (b === a) return true; return false; }

  get left(): boolean { return this.isDown('left'); }
  get right(): boolean { return this.isDown('right'); }
  get up(): boolean { return this.isDown('up'); }
  get down(): boolean { return this.isDown('down'); }
  get jump(): boolean { return this.isDown('jump'); }

  /** The slot, skill or item whose key is held (the last one pressed), or null. */
  get heldUse(): Bind | null {
    let last: Bind | null = null;
    for (const b of this.held.values()) if (usable(b)) last = b;
    return last;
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
    window.removeEventListener('fate:perform', this.onPerform);
    document.removeEventListener('visibilitychange', this.releaseAll);
    this.offKeymap();
  }
}
