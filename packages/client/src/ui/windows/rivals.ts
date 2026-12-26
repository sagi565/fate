// Fated Rivals: who meets whom this week, when, and what each player can do about it.
import type { RivalryState } from '@fate/shared';
import type { ClientState } from '../../contracts';
import type { WinDef } from './manager';
import { cx, h, replace, Scope, text } from '../core/dom';
import { button, emptyState, sectionTitle } from '../core/widgets';
import { half, isLive, localHour, roleOf, serverNow, untilText } from '../overlays/rivalry-kit';

export const rivalsWindow: WinDef = {
  id: 'rivals', title: 'Fated Rivals', glyph: 'sword', key: 'V', width: 260,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 130), y: Math.round(Math.max(20, vh / 2 - 140)) }),
  build(ctx, body) {
    const scope = new Scope();
    let count: HTMLElement | null = null;

    const tick = () => {
      const r = ctx.s().rivalry;
      if (count && r) text(count, r.phase === 'announced' || r.phase === 'gathering' ? untilText(r.at - serverNow()) : '');
    };
    scope.interval(tick, 500);

    const when = (r: RivalryState): HTMLElement => {
      if (r.phase === 'done') return h('div', { class: 'f-rival-when' }, h('div', { class: 'f-rival-result' }, r.result ?? 'It is over.'));
      if (r.phase !== 'announced') {
        count = h('b', { class: 'f-rival-count' });
        return h('div', { class: 'f-rival-when live' }, h('span', { class: 'f-rival-live' }, r.phase === 'gathering' ? 'Stands open' : 'Live'), count,
          h('span', null, r.spectators === 1 ? '1 watching' : `${r.spectators} watching`));
      }
      count = h('b', { class: 'f-rival-count' });
      return h('div', { class: 'f-rival-when' }, h('span', null, `${localHour(r.at)}, your time`), count);
    };

    const actions = (s: ClientState, r: RivalryState): HTMLElement | null => {
      const role = roleOf(r, s.myId);
      const note = (t: string) => h('div', { class: 'f-rival-note' }, t);
      if (r.phase === 'done') return null;
      if (s.map?.stage) {
        return h('div', { class: 'f-rival-act' }, role ? note('You are in the ring. Wait for the bell.') : button(ctx, 'Leave the stands', () => ctx.store.send({ t: 'rivalLeave' })));
      }
      if (role) {
        const me = r[role], other = r[role === 'a' ? 'b' : 'a'];
        if (r.phase !== 'announced') return note('The ring is open.');
        return h('div', { class: 'f-rival-act' },
          button(ctx, me.ready ? 'Not ready' : 'Ready', () => ctx.store.send({ t: 'rivalReady', ready: !me.ready }), { kind: me.ready ? 'default' : 'gold' }),
          note(me.ready
            ? `Waiting for ${other.name}${other.online ? ' to answer.' : ' to come online.'}`
            : other.ready ? `${other.name} is ready. Answer and it starts in a minute.`
              : `Both ready? It starts in a minute, any day. If not, you are called at the hour above.`));
      }
      return h('div', { class: 'f-rival-act' },
        button(ctx, 'Watch', () => ctx.store.send({ t: 'rivalWatch' }), { kind: 'gold', disabled: !isLive(r) }),
        isLive(r) ? null : note('The stands open one minute before the duel. Everybody is told.'));
    };

    const past = (r: RivalryState): HTMLElement | null => (r.past.length === 0 ? null : h('div', null, sectionTitle('Settled'),
      h('div', { class: 'f-rival-past' }, ...r.past.map((p) => h('div', { class: 'f-rival-row' },
        h('span', { class: 'f-rival-t' }, p.title), h('span', { class: 'f-rival-w' }, h('b', null, p.winner), ' over ', p.loser))))));

    const render = (s: ClientState) => {
      const r = s.rivalry;
      count = null;
      if (!r) { replace(body, emptyState('sword', 'No rivals this week yet', 'When two names of this world are true opposites, fate sets them against each other and everybody may watch.')); return; }
      const won = (id: string) => (r.phase === 'done' && r.winnerId ? (r.winnerId === id ? 'win' : 'lose') : '');
      const on = (x: RivalryState['a']) => cx(won(x.id), x.online && 'online', x.ready && 'ready');
      replace(body, h('div', { class: 'f-rivals' },
        h('div', { class: 'f-rival-clash' }, half(ctx, r.a, false, on(r.a)), half(ctx, r.b, true, on(r.b)), h('div', { class: 'f-rival-vs' }, 'VS')),
        h('div', { class: 'f-rival-title' }, r.title),
        h('div', { class: 'f-rival-story' }, r.story),
        when(r), actions(s, r),
        r.phase === 'done' ? null : h('div', { class: 'f-rival-prize' }, 'For honour: the victor carries the title on their name. Both get a purse for their own rank. Ranks do not change.'),
        past(r)));
      tick();
    };

    return {
      update(s, prev, force) {
        if (force) ctx.store.send({ t: 'rivalInfo' });
        if (force || s.rivalry !== prev.rivalry || s.map !== prev.map) render(s);
      },
      destroy: () => scope.dispose(),
    };
  },
};
