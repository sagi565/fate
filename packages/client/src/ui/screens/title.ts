// Title screen: animated FATE logo over the ambient backdrop, tagline, connection status.
import type { ClientState } from '../../contracts';
import { h, Scope, text, toggle } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { createBackdrop } from './backdrop';
import { button } from '../core/widgets';

export interface ScreenComp { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void }

export function titleScreen(ctx: Ctx): ScreenComp {
  const scope = new Scope();
  const bd = createBackdrop();
  const letters = 'FATE'.split('').map((c, i) => h('span', { class: 'f-logo-l', style: { '--i': i } }, c));
  const statusDot = h('i', { class: 'f-conn-dot' });
  const statusText = h('span', null, 'Connecting');
  const go = () => {
    if (!ctx.s().connected) { ctx.sfx('error'); return; }
    ctx.sfx('ui_open');
    const roster = ctx.s().roster;
    ctx.store.set({ screen: roster && roster.characters.length > 0 ? 'home' : 'create' });
  };
  const start = button(ctx, 'Begin', go, { kind: 'gold', key: 'Enter', sfx: null, cls: 'f-title-start' });
  const el = h('div', { class: 'f-screen f-title' },
    bd.el,
    h('div', { class: 'f-vignette' }),
    h('div', { class: 'f-title-center' },
      h('div', { class: 'f-logo', 'aria-label': 'Fate' }, h('div', { class: 'f-logo-glow' }), h('div', { class: 'f-logo-word' }, letters), h('div', { class: 'f-logo-shine' })),
      h('div', { class: 'f-logo-rule' }, h('i'), h('span', null, '◆'), h('i')),
      h('div', { class: 'f-tagline' }, 'Your name is your destiny'),
      h('div', { class: 'f-title-actions' }, start),
      h('div', { class: 'f-title-hint' }, 'Press ', h('span', { class: 'f-key' }, 'Enter'), ' to speak your name')),
    h('div', { class: 'f-title-foot' },
      h('div', { class: 'f-conn' }, statusDot, statusText),
      h('div', { class: 'f-ver' }, 'Fate · Early Access')),
  );
  scope.listen(window, 'keydown', (e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); go(); } });
  const update = (s: ClientState) => {
    toggle(el, 'is-online', s.connected);
    text(statusText, s.connected ? 'Connected to the realm' : 'Reaching for the realm…');
    start.disabled = !s.connected;
  };
  update(ctx.s());
  return { el, update: (s) => update(s), destroy() { scope.dispose(); bd.destroy(); } };
}
