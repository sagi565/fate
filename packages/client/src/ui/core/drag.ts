// Pointer-based drag & drop (skills/items -> hotbar or keyboard, hotbar/keys -> outside to clear).
import type { Bind } from '../../core/keymap';
import { h } from './dom';

export type DragPayload =
  | { kind: 'skill'; ref: string }
  | { kind: 'item'; ref: string; uid: string }
  | { kind: 'hotbar'; ref: string; slot: number }
  /** anything that can sit on a key; `code` is the key it was picked up from */
  | { kind: 'bind'; bind: Bind; code: string | null };

export interface DropEventDetail { payload: DragPayload; target: HTMLElement }

let layer: HTMLElement | null = null;
export function installDrag(l: HTMLElement): void { layer = l; }

/** Call from pointerdown. Starts dragging after a small threshold; returns nothing. */
export function beginDrag(e: PointerEvent, payload: DragPayload, iconUrl: string, onDropNowhere?: () => void): void {
  if (e.button !== 0 || !layer) return;
  const sx = e.clientX, sy = e.clientY;
  let ghost: HTMLElement | null = null;
  let hover: HTMLElement | null = null;
  const move = (ev: PointerEvent) => {
    if (!ghost) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      ghost = h('div', { class: 'f-drag-ghost' }, h('img', { src: iconUrl, alt: '' }));
      layer!.appendChild(ghost);
      document.body.classList.add('f-dragging');
    }
    ghost.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
    const el = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]') ?? null;
    if (el !== hover) { hover?.classList.remove('f-drop-hover'); hover = el; hover?.classList.add('f-drop-hover'); }
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (!ghost) return;
    ghost.remove(); document.body.classList.remove('f-dragging');
    hover?.classList.remove('f-drop-hover');
    if (hover) hover.dispatchEvent(new CustomEvent<DropEventDetail>('f-drop', { detail: { payload, target: hover } }));
    else onDropNowhere?.();
    // swallow the click that follows a drag
    const stop = (ce: Event) => { ce.stopPropagation(); ce.preventDefault(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}
