// Toasts and invitations (party / clan / trade / duel).
import type { ClientState, Toast } from '../../contracts';
import { h, Scope, keyedList, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button, nameSpan } from '../core/widgets';
import { glyphImg } from '../core/icons';
import { keymap } from '../../core/keymap';

const TOAST_META: Record<Toast['kind'], { glyph: string; color: string; ms: number }> = {
  info: { glyph: 'eye', color: '#b4add2', ms: 4200 }, success: { glyph: 'star', color: '#6fd466', ms: 4200 },
  warning: { glyph: 'bang', color: '#ffb84a', ms: 5200 }, loot: { glyph: 'bag', color: '#57a8ff', ms: 3600 },
  event: { glyph: 'swirl', color: '#d04aff', ms: 6000 }, rank: { glyph: 'crown', color: '#ffd84a', ms: 7000 },
};

export function createToasts(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const el = h('div', { class: 'f-toasts' });
  const timers = new Map<number, number>();
  const remove = (id: number) => {
    const node = el.querySelector<HTMLElement>(`[data-key="${id}"]`);
    const finish = () => ctx.store.set({ toasts: ctx.s().toasts.filter((t) => t.id !== id) });
    if (node) { node.classList.add('out'); scope.timeout(finish, 260); } else finish();
  };
  const render = (s: ClientState) => {
    const list = s.toasts.slice(-5);
    keyedList(el, list, (t) => String(t.id), (t) => {
      const m = TOAST_META[t.kind];
      if (!timers.has(t.id)) timers.set(t.id, scope.timeout(() => { timers.delete(t.id); remove(t.id); }, m.ms));
      return h('div', { class: cx('f-toast', `k-${t.kind}`), style: { '--tc': m.color, '--ms': `${m.ms}ms` }, onclick: () => remove(t.id) },
        glyphImg(m.glyph, m.color, 'f-toast-glyph'), h('span', { class: 'f-toast-text' }, t.text), h('i', { class: 'f-toast-timer' }));
    });
  };
  render(ctx.s());
  return { el, update(s, prev) { if (s.toasts !== prev.toasts) render(s); }, destroy: () => scope.dispose() };
}

type Invite = ClientState['invites'][number];
const INVITE_META: Record<Invite['kind'], { glyph: string; color: string; verb: string }> = {
  party: { glyph: 'heart', color: '#6fd466', verb: 'invites you to a party' },
  clan: { glyph: 'crown', color: '#7fc8ff', verb: 'invites you to join' },
  trade: { glyph: 'coin', color: '#f2c94c', verb: 'wants to trade' },
  duel: { glyph: 'sword', color: '#ff6a5a', verb: 'challenges you to a duel' },
  court: { glyph: 'crown', color: '#ffd84a', verb: 'calls you to serve at court' },
};
const INVITE_MS = 30000;

export function createInvites(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const el = h('div', { class: 'f-invites' });
  const timers = new Map<string, number>();
  const drop = (inv: Invite) => ctx.store.set({ invites: ctx.s().invites.filter((i) => !(i.kind === inv.kind && i.id === inv.id)) });
  const accept = (inv: Invite) => {
    ctx.sfx('ui_open');
    if (inv.kind === 'party') ctx.store.send({ t: 'partyAccept', partyId: inv.id });
    else if (inv.kind === 'clan') ctx.store.send({ t: 'clanAccept', clanId: inv.id });
    else if (inv.kind === 'trade') ctx.store.send({ t: 'tradeAccept', tradeId: inv.id });
    else if (inv.kind === 'court') ctx.store.send({ t: 'courtAccept', courtId: inv.id });
    else ctx.store.send({ t: 'duelAccept', duelId: inv.id });
    drop(inv);
  };
  const decline = (inv: Invite) => { ctx.sfx('ui_close'); if (inv.kind === 'court') ctx.store.send({ t: 'courtDecline', courtId: inv.id }); drop(inv); };
  const key = (i: Invite) => `${i.kind}:${i.id}`;
  const render = (s: ClientState) => {
    keyedList(el, s.invites.slice(-4), key, (inv) => {
      const m = INVITE_META[inv.kind];
      if (!timers.has(key(inv))) timers.set(key(inv), scope.timeout(() => drop(inv), INVITE_MS));
      ctx.sfx('chime', 0.5);
      return h('div', { class: cx('f-invite f-frame-card', `k-${inv.kind}`), style: { '--ic': m.color, '--ms': `${INVITE_MS}ms` } },
        h('div', { class: 'f-invite-glyph' }, glyphImg(m.glyph, m.color, 'f-glyph-md')),
        h('div', { class: 'f-invite-body' },
          h('div', { class: 'f-invite-kind' }, inv.kind === 'duel' ? 'Duel' : inv.kind[0].toUpperCase() + inv.kind.slice(1)),
          h('div', { class: 'f-invite-text' }, nameSpan(inv.from), ` ${m.verb}`, inv.kind === 'clan' ? h('b', null, ` ${inv.name}`) : null),
          h('div', { class: 'f-invite-actions' }, button(ctx, 'Accept', () => accept(inv), { kind: 'gold', small: true, key: keymap.label('accept'), sfx: null }), button(ctx, 'Decline', () => decline(inv), { small: true, key: keymap.label('decline'), sfx: null }))),
        h('i', { class: 'f-invite-timer' }));
    });
  };
  scope.listen(window, 'keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const inv = ctx.s().invites[ctx.s().invites.length - 1];
    if (!inv || ctx.s().screen !== 'game') return;
    const b = e.repeat ? null : keymap.hit(e);
    if (b === 'accept') accept(inv); else if (b === 'decline') decline(inv);
  });
  render(ctx.s());
  return { el, update(s, prev) { if (s.invites !== prev.invites) render(s); }, destroy: () => scope.dispose() };
}
