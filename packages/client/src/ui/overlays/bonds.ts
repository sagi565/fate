// ============================================================================
// Name bonds on screen: one small chip per bonded name under the player frame,
// a big prompt when a partner calls, and the flourish of a joint strike.
// Pressing the bond key (B at first) or clicking goes through the game's own key handling, so the aim
// is the same either way.
// ============================================================================
import './bonds.css';
import type { ClientState } from '../../contracts';
import type { BondView, S2C } from '@fate/shared';
import { cx, h, keyedList, pulse, replace, Scope, setVar, text, toggle } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { keymap, perform } from '../../core/keymap';
import { rankLetter } from '../core/widgets';
import { RANK_COLORS } from '../core/format';

const MAX_CHIPS = 3;
const SHOW_MS = 2600;
const CALL_MS = 4000;
type Mode = 'called' | 'calling' | 'cooling' | 'town' | 'far' | 'ready';

/** Two linked rings, one in the colour of each name. */
function rings(a: string, b: string, cls: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 16');
  svg.setAttribute('class', cls);
  const arc = (d: string, color: string) => {
    for (const [w, c] of [[4, '#0b0814'], [2.4, color]] as const) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke-width', String(w)); p.style.stroke = c;
      svg.appendChild(p);
    }
  };
  arc('M9 3a5 5 0 1 0 0 10a5 5 0 1 0 0-10', a);
  arc('M15 3a5 5 0 1 0 0 10a5 5 0 1 0 0-10', b);
  arc('M12 4a5 5 0 0 1 2 4', a); // the first ring passes over the second once: linked, not stacked
  return svg;
}

export function createBonds(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const list = h('div', { class: 'f-bond-list' });
  const prompt = h('button', { class: 'f-bond-call', type: 'button', tabIndex: -1, onclick: () => press() });
  const stage = h('div', { class: 'f-bond-stage' });
  const el = h('div', { class: 'f-bonds' }, prompt, stage);
  // the chips live in the HUD's own top-left column, so they never sit on the frame or the buffs
  const host = ctx.layers.hud.querySelector('.f-hud-tl');
  (host ?? el).appendChild(list);
  scope.add(() => list.remove());

  // server times arrive in the server's clock
  let offset = 0;
  scope.add(ctx.store.on('snapshot', (m) => { offset = m.time - Date.now(); }));
  const now = () => Date.now() + offset;

  const press = () => perform('bond');
  const bondKey = () => keymap.label('bond');
  const modeOf = (b: BondView): Mode => {
    const t = now();
    if (b.callUntil > t) return b.callBy === b.partnerId ? 'called' : 'calling';
    if (b.readyAt > t) return 'cooling';
    if (ctx.s().map?.town) return 'town';
    return b.inRange ? 'ready' : 'far';
  };

  // ---------------- chips ----------------
  const bondOf = (id: string) => ctx.s().bonds.find((b) => b.partnerId === id);
  const tip = (id: string) => {
    const b = bondOf(id);
    if (!b) return null;
    return h('div', { class: 'f-tipc f-bond-tip' },
      h('div', { class: 'f-tip-title' }, b.title),
      h('div', { class: 'f-tip-sub' }, `You and ${b.partnerName}, ${b.theme}`),
      h('div', { class: 'f-tip-desc' }, b.story),
      h('div', { class: 'f-tip-rule' }),
      h('div', { class: 'f-bond-tip-strike' }, b.strikeName),
      h('div', { class: 'f-tip-desc' }, b.strikeText),
      h('div', { class: 'f-dim' }, bondKey() ? `Stand close. One of you presses ${bondKey()}, the other answers with their own bond key.` : 'Stand close and click here; the other answers the call.'));
  };
  const chip = (b: BondView): HTMLElement => h('button', {
    class: 'f-bond-chip', type: 'button', tabIndex: -1, style: { '--rc': RANK_COLORS[b.partnerRank] }, tip: () => tip(b.partnerId),
    onmousedown: (e: MouseEvent) => e.preventDefault(), onclick: () => press(),
  },
  h('span', { class: 'f-bond-mark' }, rings('#fff3d6', 'var(--rc)', 'f-bond-rings')),
  h('span', { class: 'f-bond-body' },
    h('span', { class: 'f-bond-who' }, h('span', { class: 'f-bond-name' }), h('span', { class: 'f-bond-rank' })),
    h('span', { class: 'f-bond-title' }),
    h('span', { class: 'f-bond-strike' })),
  h('span', { class: 'f-bond-state' }),
  h('i', { class: 'f-bond-time' }));

  const paint = (e: HTMLElement, b: BondView) => {
    const $ = (c: string) => e.querySelector(`.f-bond-${c}`) as HTMLElement;
    text($('name'), b.partnerName); text($('title'), b.title); text($('strike'), b.strikeName);
    if ($('rank').textContent !== b.partnerRank) { replace($('rank'), rankLetter(b.partnerRank, 'sm')); setVar(e, '--rc', RANK_COLORS[b.partnerRank]); }
    const mode = modeOf(b), state = $('state');
    if (e.dataset.mode !== mode) {
      e.dataset.mode = mode;
      replace(state, (mode === 'ready' || mode === 'called') && bondKey() ? h('span', { class: 'f-key' }, bondKey()) : null);
      if (mode === 'ready') pulse(e, 'lit');
      if (mode === 'calling') shrink($('time'), b.callUntil);
    }
    if (mode === 'cooling') { const s = Math.ceil((b.readyAt - now()) / 1000); text(state, s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`); }
    else if (mode === 'far') text(state, 'Too far');
    else if (mode === 'town') text(state, 'Not in town');
    else if (mode === 'calling') text(state, 'Calling');
  };
  /** Let a bar run out exactly when the call does. */
  const shrink = (bar: HTMLElement, until: number) => {
    setVar(bar, '--dur', `${CALL_MS}ms`); setVar(bar, '--delay', `${Math.min(0, until - now() - CALL_MS)}ms`);
    pulse(bar, 'run');
  };

  // ---------------- the call ----------------
  let calling = '';
  const renderCall = (s: ClientState) => {
    const b = s.bonds.find((x) => modeOf(x) === 'called');
    const key = b ? `${b.partnerId}:${b.callUntil}` : '';
    if (key === calling) return;
    calling = key;
    toggle(prompt, 'on', !!b);
    if (!b) return;
    ctx.sfx('chime');
    setVar(prompt, '--rc', RANK_COLORS[b.partnerRank]);
    const time = h('i', { class: 'f-bond-call-time' });
    replace(prompt,
      h('span', { class: 'f-bond-call-text' }, h('span', { class: 'f-bond-call-who' }, h('b', null, b.partnerName), ' calls!'), h('span', { class: 'f-bond-call-strike' }, b.strikeName)),
      h('span', { class: 'f-bond-call-key' }, h('small', null, bondKey() ? 'Press' : 'Click'), bondKey() ? h('kbd', { class: cx(bondKey().length > 1 && 'long') }, bondKey()) : null),
      h('span', { class: 'f-bond-call-bar' }, time));
    shrink(time, b.callUntil);
    pulse(prompt, 'in');
  };

  const render = (s: ClientState) => {
    // whoever calls comes first, then whoever is near
    const rank: Record<Mode, number> = { called: 0, calling: 1, ready: 2, cooling: 3, far: 4, town: 4 };
    const rows = s.bonds.map((b, i) => ({ b, k: rank[modeOf(b)] * 10 + i })).sort((x, y) => x.k - y.k).slice(0, MAX_CHIPS).map((r) => r.b);
    keyedList(list, rows, (b) => b.partnerId, (b) => { const e = chip(b); paint(e, b); return e; }, paint);
    renderCall(s);
  };
  scope.add(keymap.subscribe(() => { calling = ''; list.replaceChildren(); render(ctx.s()); }));
  scope.interval(() => { if (ctx.s().bonds.length || calling) render(ctx.s()); }, 200);

  // ---------------- the strike, for everybody on the map ----------------
  const flourish = (m: Extract<S2C, { t: 'bondStrike' }>) => {
    const mine = [m.aId, m.bId].includes(ctx.s().myId ?? '');
    const fit = (s: string, room: number) => Math.min(1, room / Math.max(1, s.length)).toFixed(3);
    const node = h('div', { class: cx('f-bond-show', mine && 'mine'), style: { '--a': m.colors[0], '--b': m.colors[1] } },
      h('i', { class: 'f-bond-wash l' }), h('i', { class: 'f-bond-wash r' }), h('i', { class: 'f-bond-flash' }),
      h('div', { class: 'f-bond-band' },
        h('div', { class: 'f-bond-names', style: { '--fit': fit(m.a.length > m.b.length ? m.a : m.b, 10) } },
          h('span', { class: 'l' }, m.a), rings('color-mix(in srgb, var(--a), #fff 30%)', 'color-mix(in srgb, var(--b), #fff 30%)', 'f-bond-rings'), h('span', { class: 'r' }, m.b)),
        h('div', { class: 'f-bond-cry', style: { '--fit': fit(m.strikeName, 20) } }, m.strikeName),
        h('div', { class: 'f-bond-sub' }, m.title)));
    replace(stage, node);
    ctx.sfx('boom', mine ? 1 : 0.6);
    scope.timeout(() => { node.classList.add('out'); scope.timeout(() => node.remove(), 450); }, SHOW_MS);
  };
  scope.add(ctx.store.on('bondStrike', flourish));

  return {
    el,
    update(s, prev) { if (s.bonds !== prev.bonds || s.map !== prev.map) render(s); },
    destroy: () => scope.dispose(),
  };
}
