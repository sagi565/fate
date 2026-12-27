// ============================================================================
// The fated duel on the game screen. Nothing here takes input except two small
// buttons (Watch / Leave the stands).
//   poster   the two names against each other: once when the week's pair is
//            known to this player, again when the stands open
//   strip    while it is on: an invitation for everybody else, the scoreboard
//            for the rivals and the stands
//   finale   the winner's moment, for those who were there
// ============================================================================
import type { ClientState } from '../../contracts';
import type { PlayerSnap, RivalryState } from '@fate/shared';
import { cx, h, replace, Scope, setVar, text, toggle } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button } from '../core/widgets';
import { pressOr } from '../core/keys';
import { followServerClock, FIGHT_MS, half, isLive, roleOf, serverNow, sideColors, untilText } from './rivalry-kit';

const POSTER_MS = 4200;
const FINALE_MS = 5200;
const OUT_MS = 420;
/** let the world appear before the news of the week */
const NEWS_WAIT_MS = 2600;
const SEEN_KEY = 'fate.rivals.seen';

export function createRivalry(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const stage = h('div', { class: 'f-rival-stage' });
  const strip = h('div', { class: 'f-rival-strip' });
  const el = h('div', { class: 'f-rivalry' }, stage);
  // it stays up for minutes, so it belongs to the HUD: an open window lies above it, never under
  const hudEl = h('div', { class: 'f-rivalry' }, strip);
  ctx.layers.hud.appendChild(hudEl);
  scope.add(followServerClock(ctx.store));

  // ---- posters ----------------------------------------------------------------
  let clear: number | undefined;
  const show = (node: HTMLElement, ms: number) => {
    clearTimeout(clear);
    replace(stage, node);
    clear = scope.timeout(() => { node.classList.add('out'); clear = scope.timeout(() => node.remove(), OUT_MS); }, ms);
  };
  const poster = (r: RivalryState, kicker: string, line: string) => {
    if (ctx.s().windows.rivals) return; // they are reading it already
    ctx.sfx('boom', 0.6);
    show(h('div', { class: 'f-rival-poster' },
      h('div', { class: 'f-rival-kicker' }, kicker),
      h('div', { class: 'f-rival-clash' }, half(ctx, r.a, false), half(ctx, r.b, true), h('div', { class: 'f-rival-vs' }, 'VS')),
      h('div', { class: 'f-rival-title' }, r.title),
      h('div', { class: 'f-rival-line' }, line)), POSTER_MS);
  };
  const finale = (r: RivalryState) => {
    const win = r.winnerId === r.a.id ? r.a : r.b;
    ctx.sfx('rank_reveal');
    show(h('div', { class: 'f-rival-poster f-rival-finale', style: sideColors(win) },
      h('div', { class: 'f-rival-kicker' }, r.title),
      h('div', { class: 'f-rival-clash' }, half(ctx, win, false, 'win')),
      h('div', { class: 'f-rival-title' }, 'Victorious'),
      h('div', { class: 'f-rival-line' }, r.result ?? '')), FINALE_MS);
  };

  let newsTimer: number | undefined;
  const news = (r: RivalryState) => {
    const id = `${r.week}:${r.a.id}:${r.b.id}`;
    let seen: string | null = null;
    try { seen = localStorage.getItem(SEEN_KEY); } catch { /* private window: shown each time */ }
    if (seen === id || newsTimer !== undefined) return;
    newsTimer = scope.timeout(() => {
      newsTimer = undefined;
      const now = ctx.s().rivalry;
      if (!now || now.phase !== 'announced' || ctx.s().advancement) return;
      try { localStorage.setItem(SEEN_KEY, id); } catch { /* fine */ }
      const me = roleOf(now, ctx.s().myId);
      poster(now, 'Fated duel of the week', `${me ? 'Fate calls you. ' : ''}${pressOr('win:rivals', 'Open Fated Rivals')} for the hour.`);
    }, NEWS_WAIT_MS);
  };

  // ---- the strip ------------------------------------------------------------------
  const hp = new Map<string, PlayerSnap>();
  let parts: { clock: HTMLElement; crowd: HTMLElement | null; bars: { id: string; el: HTMLElement; fill: HTMLElement }[] } | null = null;
  let mode = '';
  let hidden = ''; // the invitation this player waved away

  const buildStrip = (s: ClientState, r: RivalryState | null, next: string) => {
    parts = null;
    if (!r || !next) { replace(strip); return; }
    const clock = h('div', { class: 'f-rival-clock' });
    if (next.startsWith('invite')) {
      parts = { clock, crowd: null, bars: [] };
      replace(strip, h('div', { class: 'f-rival-invite' },
        h('span', { class: 'f-rival-n', style: sideColors(r.a) }, r.a.name), h('i', null, 'vs'), h('span', { class: 'f-rival-n', style: sideColors(r.b) }, r.b.name),
        clock,
        button(ctx, 'Watch', () => ctx.store.send({ t: 'rivalWatch' }), { kind: 'gold', small: true }),
        button(ctx, 'Not now', () => { hidden = r.week; ctx.store.set({}); }, { kind: 'ghost', small: true })));
      return;
    }
    const side = (x: RivalryState['a'], right: boolean) => {
      const fill = h('div', { class: 'f-rival-fill' });
      return { id: x.id, fill, el: h('div', { class: cx('f-rival-hp', right && 'right'), style: sideColors(x) }, h('div', { class: 'f-rival-n' }, x.name), h('div', { class: 'f-rival-track' }, fill)) };
    };
    const a = side(r.a, false), b = side(r.b, true);
    const crowd = h('span');
    parts = { clock, crowd, bars: [a, b] };
    replace(strip, h('div', { class: 'f-rival-board' }, a.el, clock, b.el),
      h('div', { class: 'f-rival-foot' }, crowd, roleOf(r, s.myId) ? null : button(ctx, 'Leave the stands', () => ctx.store.send({ t: 'rivalLeave' }), { small: true })));
  };

  const paint = () => {
    const r = ctx.s().rivalry;
    if (!parts || !r) return;
    const left = r.phase === 'fight' ? r.at + FIGHT_MS - serverNow() : r.at - serverNow();
    text(parts.clock, r.phase === 'done' ? 'END' : mode.startsWith('invite') && r.phase !== 'gathering' ? 'LIVE' : untilText(left));
    toggle(parts.clock, 'live', r.phase === 'fight');
    if (parts.crowd) text(parts.crowd, r.spectators === 0 ? 'The stands are empty' : r.spectators === 1 ? '1 in the stands' : `${r.spectators} in the stands`);
    for (const b of parts.bars) {
      const p = hp.get(b.id);
      const share = p ? Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp))) : 1;
      setVar(b.fill, '--r', share.toFixed(3));
      toggle(b.fill, 'low', share < 0.25);
      toggle(b.el, 'lose', r.phase === 'done' && !!r.winnerId && r.winnerId !== b.id);
    }
  };
  scope.add(ctx.store.on('snapshot', (m) => {
    // after the bell both are healed: keep the bars as the fight left them
    if (!parts?.bars.length || ctx.s().rivalry?.phase === 'done') return;
    for (const p of m.players) hp.set(p.id, p);
    paint();
  }));
  scope.interval(paint, 250);

  return {
    el,
    update(s, prev) {
      const r = s.rivalry, was = prev.rivalry;
      const inside = !!s.map?.stage;
      const next = !r ? '' : inside ? `board:${r.week}` : isLive(r) && !roleOf(r, s.myId) && hidden !== r.week ? `invite:${r.week}` : '';
      if (next !== mode) { mode = next; hp.clear(); buildStrip(s, r, next); }
      toggle(strip, 'on', !!next);
      toggle(strip, 'low', !!s.worldEvent); // the world event tracker sits at the very top
      paint();
      if (s.windows.rivals && !prev.windows.rivals) { clearTimeout(clear); replace(stage); }
      if (r && r !== was) {
        if (r.phase === 'announced') news(r);
        if (r.phase === 'gathering' && was && !isLive(was)) {
          poster(r, 'The stands are open', roleOf(r, s.myId) ? 'Into the ring. Wait for the bell.' : 'Press Watch above to take a seat.');
        }
        if (r.phase === 'done' && isLive(was) && r.winnerId && inside) finale(r);
      }
    },
    destroy: () => { hudEl.remove(); scope.dispose(); },
  };
}
