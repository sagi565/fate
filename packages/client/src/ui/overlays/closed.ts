// ============================================================================
// The world is closed: there is no game while the AI is away. Covers everything,
// says when it returns if the server knows, and leaves by itself.
// ============================================================================
import type { ClientState } from '../../contracts';
import { h, Scope, text, toggle } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { glyphImg } from '../core/icons';
import './closed.css';

export function createClosed(ctx: Ctx): { el: HTMLElement; update(s: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const when = h('p', { class: 'f-closed-when' });
  const el = h('div', { class: 'f-closed', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'The world is closed' },
    h('div', { class: 'f-modal f-frame-panel f-closed-panel' },
      glyphImg('lock', '#f1d79a', 'f-seal-glyph'),
      h('h2', { class: 'f-closed-title' }, 'The world is closed'),
      h('p', null, 'An AI writes the attacks of every name here, and right now it is not available. Without it there is no game.'),
      h('p', null, 'Your characters are saved. You will be let back in automatically.'),
      when));
  const update = (s: ClientState) => {
    toggle(el, 'on', !!s.closed);
    const until = s.closed?.until;
    text(when, until ? `Expected back around ${new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : 'Asking again every few minutes.');
  };
  // nothing underneath may be played with the keyboard meanwhile
  scope.listen(window, 'keydown', (e) => { if (ctx.s().closed) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
  update(ctx.s());
  return { el, update, destroy() { scope.dispose(); el.remove(); } };
}
