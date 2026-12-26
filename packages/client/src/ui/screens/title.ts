// Title screen: animated FATE logo over the ambient backdrop, tagline, connection status.
import type { ClientState } from '../../contracts';
import { h, Scope, text, toggle } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { createBackdrop } from './backdrop';
import { button } from '../core/widgets';
import { loginCodeEntry } from './loginCode';
import { openTerms } from './terms';
import { GAME_NAME } from '@fate/shared';
import { lanBridge, type LanInfo } from '../../core/lan';

export interface ScreenComp { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void }

export function titleScreen(ctx: Ctx): ScreenComp {
  const scope = new Scope();
  const bd = createBackdrop();
  const letters = GAME_NAME.toUpperCase().split('').map((c, i) => h('span', { class: 'f-logo-l', style: { '--i': i } }, c));
  const statusDot = h('i', { class: 'f-conn-dot' });
  const statusText = h('span', null, 'Connecting');
  const go = () => {
    if (!ctx.s().connected) { ctx.sfx('error'); return; }
    ctx.sfx('ui_open');
    const roster = ctx.s().roster;
    ctx.store.set({ screen: roster && roster.characters.length > 0 ? 'home' : 'create' });
  };
  const start = button(ctx, 'Begin', go, { kind: 'gold', key: 'Enter', sfx: null, cls: 'f-title-start' });
  const el: HTMLElement = h('div', { class: 'f-screen f-title' },
    bd.el,
    h('div', { class: 'f-vignette' }),
    h('div', { class: 'f-title-center' },
      h('div', { class: 'f-logo', 'aria-label': GAME_NAME }, h('div', { class: 'f-logo-glow' }), h('div', { class: 'f-logo-word' }, letters), h('div', { class: 'f-logo-shine' })),
      h('div', { class: 'f-logo-rule' }, h('i'), h('span', null, '◆'), h('i')),
      h('div', { class: 'f-tagline' }, 'Your name is your destiny'),
      h('div', { class: 'f-title-actions' }, start, loginCodeEntry(ctx, scope)),
      h('div', { class: 'f-title-hint' }, 'Press ', h('span', { class: 'f-key' }, 'Enter'), ' to speak your name')),
    h('div', { class: 'f-title-foot' },
      h('div', { class: 'f-conn' }, statusDot, statusText),
      h('button', { class: 'f-terms-link', type: 'button', onclick: () => openTerms(ctx, el) }, 'By playing you accept the ', h('u', null, 'Terms of Service')),
      h('div', { class: 'f-ver' }, `${GAME_NAME} · Early Access`)),
  );
  const lan = lanPanel(ctx, scope);
  if (lan) el.appendChild(lan);
  scope.listen(window, 'keydown', (e) => {
    if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
    if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); go(); }
  });
  const update = (s: ClientState) => {
    toggle(el, 'is-online', s.connected);
    text(statusText, s.connected ? 'Connected to the realm' : 'Reaching for the realm…');
    start.disabled = !s.connected;
  };
  update(ctx.s());
  return { el, update: (s) => update(s), destroy() { scope.dispose(); bd.destroy(); } };
}

/**
 * "Play together at home" card (desktop app only). Hosting: shows this PC's name and
 * address for the friend, plus a firewall fix. Joining: lists Fate games found on the
 * network and takes a typed address. Joined: a way back to your own world.
 */
function lanPanel(ctx: Ctx, scope: Scope): HTMLElement | null {
  const bridge = lanBridge();
  if (!bridge) return null;
  let info: LanInfo | null = null;
  let joining = false;
  let busy = false;

  const body = h('div', { class: 'f-lan-body' });
  const head = h('div', { class: 'f-lan-head' }, 'Play together at home');
  const el = h('div', { class: 'f-lan' }, head, body);

  const input = h('input', { class: 'f-input f-lan-input', type: 'text', placeholder: 'e.g. 192.168.1.23', spellcheck: false, autocomplete: 'off' });
  const msg = h('div', { class: 'f-lan-msg' });
  const join = async (address: string) => {
    if (busy || !address.trim()) return;
    busy = true;
    text(msg, 'Joining…');
    const r = await bridge.join(address).catch(() => ({ ok: false, error: 'Could not join.' }));
    if (!r.ok) { busy = false; ctx.sfx('error'); text(msg, r.error ?? 'Could not join.'); }
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); void join(input.value); }
    if (e.key === 'Escape') { joining = false; body.replaceChildren(); render(); }
  });
  const gameList = h('div', { class: 'f-lan-games' });

  const render = () => {
    if (!info) return;
    // In the online world everyone is already together: only a door to the characters saved on this PC.
    const ownWorld = info.online && info.hasOwnWorld && bridge.ownWorld;
    el.style.display = info.online && !ownWorld ? 'none' : '';
    text(head, info.online ? 'Characters on this PC' : 'Play together at home');
    if (info.online) {
      if (ownWorld && !body.childElementCount) {
        body.replaceChildren(
          h('div', { class: 'f-lan-hint' }, 'You are in the online world. Names you made earlier on this PC wait in your own world.'),
          h('div', { class: 'f-lan-row' }, button(ctx, 'Open my own world', () => { if (!busy) { busy = true; void bridge.ownWorld!(); } }, { small: true })),
        );
      }
      return;
    }
    if (joining) {
      gameList.replaceChildren(...(info.games.length
        ? info.games.map((g) => button(ctx, `${g.name}  ·  ${g.host}`, () => void join(g.url), { small: true, kind: 'gold', cls: 'f-lan-game' }))
        : [h('div', { class: 'f-lan-hint' }, 'Looking for games on your network…')]));
      if (!body.contains(gameList)) {
        text(msg, '');
        body.replaceChildren(
          gameList,
          h('div', { class: 'f-lan-hint' }, 'Or type your friend\'s address:'),
          h('div', { class: 'f-lan-row' }, input, button(ctx, 'Join', () => void join(input.value), { small: true }),
            button(ctx, 'Cancel', () => { joining = false; body.replaceChildren(); render(); }, { small: true, kind: 'ghost' })),
          msg,
        );
        setTimeout(() => input.focus(), 0);
      }
      return;
    }
    const startJoining = () => { joining = true; render(); };
    if (info.joinedUrl) {
      const url = info.joinedUrl;
      const host = (() => { try { return new URL(url).hostname; } catch { return url; } })();
      const named = info.games.find((g) => g.host === host)?.name;
      body.replaceChildren(
        h('div', null, 'You are in a friend\'s world: ', h('b', null, named ? `${named} (${host})` : host)),
        h('div', { class: 'f-lan-hint' }, ctx.s().connected ? 'Connected.' : `Can't reach it yet? Make sure ${GAME_NAME} is open on your friend's PC.`),
        h('div', { class: 'f-lan-row' },
          button(ctx, info.hasOnline ? 'Back to the online world' : 'Back to my own world', () => { if (!busy) { busy = true; void bridge.leave(); } }, { small: true }),
          button(ctx, 'Join another game', startJoining, { small: true, kind: 'ghost' })),
      );
      return;
    }
    if (body.querySelector('.f-lan-host')) return; // already showing; keeps the firewall message
    const addr = info.addresses[0];
    body.replaceChildren(
      info.hosting && addr
        ? h('div', { class: 'f-lan-host' }, `Your friend opens ${GAME_NAME}, presses `, h('b', null, 'Join a friend\'s game'), ' and picks ', h('b', null, info.pcName),
          ' or types ', h('b', { class: 'f-lan-addr' }, addr))
        : h('div', { class: 'f-lan-host' }, 'Your world is not open to the network.'),
      h('div', { class: 'f-lan-row' },
        button(ctx, 'Join a friend\'s game', startJoining, { small: true, kind: 'gold' }),
        info.hasOnline ? button(ctx, 'Go to the online world', () => { if (!busy) { busy = true; void bridge.leave(); } }, { small: true }) : null,
        info.hosting ? button(ctx, 'Friend can\'t connect?', async () => {
          text(msg, 'Windows will ask for permission…');
          const ok = await bridge.allowFirewall().catch(() => false);
          text(msg, ok ? `${GAME_NAME} is allowed through Windows Firewall. Ask your friend to try again.` : 'Windows Firewall was not changed.');
        }, { small: true, kind: 'ghost', title: `Allow ${GAME_NAME} through Windows Firewall (asks for admin permission)` }) : null),
      msg,
    );
  };

  const poll = async () => {
    try { info = await bridge.info(); render(); } catch { /* bridge gone */ }
  };
  void poll();
  scope.interval(() => void poll(), 1500);
  return el;
}
