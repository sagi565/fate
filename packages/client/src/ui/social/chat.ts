// ============================================================================
// Chat: channel tabs, slash commands (/w /r /p /c /m /y …), rank-colored names,
// verified staff badge, system lines, Enter to type, idle fade.
// ============================================================================
import type { ClientState, ChatLine } from '../../contracts';
import type { C2S } from '@fate/shared';
import { h, Scope, replace, cx, text } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { nameSpan } from '../core/widgets';
import { settings } from '../core/settings';
import { keymap } from '../../core/keymap';

type Chan = 'all' | 'map' | 'world' | 'party' | 'clan' | 'whisper';
type SendChan = Exclude<Chan, 'all'>;
const TABS: { id: Chan; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'map', label: 'Map' }, { id: 'world', label: 'World' },
  { id: 'party', label: 'Party' }, { id: 'clan', label: 'Clan' }, { id: 'whisper', label: 'Whisper' },
];
export const CHAN_COLORS: Record<string, string> = { map: '#e8e2f4', world: '#ffb86a', party: '#7fe08a', clan: '#7fc8ff', whisper: '#ff9ad8', system: '#f1d79a' };
const CHAN_TAG: Record<string, string> = { map: '', world: 'W', party: 'P', clan: 'C', whisper: '✉', system: '★' };

export const CHAT_PREFILL = 'f-chat-prefill';

export function createChat(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  let tab: Chan = 'all';
  let sendChan: SendChan = 'map';
  let whisperTo = '';
  let lastWhisperFrom = '';
  let stick = true;
  const unread = new Set<Chan>();
  const tabs = h('div', { class: 'f-chat-tabs' });
  const log = h('div', { class: 'f-chat-log' });
  const chanBtn = h('button', { class: 'f-chat-chan', type: 'button', title: 'Change channel (Tab)' });
  const input = h('input', { class: 'f-chat-input', type: 'text', maxLength: 200, spellcheck: false, autocomplete: 'off', placeholder: 'Press Enter to chat' });
  const help = h('div', { class: 'f-chat-help' });
  const el = h('div', { class: 'f-chat' }, tabs, log, help, h('div', { class: 'f-chat-bar' }, chanBtn, input));

  const renderTabs = () => replace(tabs, ...TABS.map((t) => h('button', {
    class: cx('f-chat-tab', t.id === tab && 'on', unread.has(t.id) && 'unread'), type: 'button', style: { '--cc': CHAN_COLORS[t.id] ?? '#e8e2f4' },
    onclick: () => { tab = t.id; unread.delete(t.id); if (t.id !== 'all') sendChan = t.id; ctx.sfx('ui_click'); renderTabs(); renderLog(ctx.s()); renderChan(); },
  }, t.label)));
  const renderChan = () => {
    chanBtn.style.setProperty('--cc', CHAN_COLORS[sendChan]);
    text(chanBtn, sendChan === 'whisper' ? (whisperTo ? `→ ${whisperTo}` : 'Whisper') : sendChan[0].toUpperCase() + sendChan.slice(1));
  };
  const visible = (l: ChatLine) => tab === 'all' || l.channel === tab || (l.system && tab !== 'whisper');

  const line = (l: ChatLine) => {
    const ch = l.system ? 'system' : l.channel;
    const t = new Date(l.time); const hh = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    if (l.staff && !l.system) ctx.staff.add(l.from);
    // whispers: my own echo reads "To Kevin", an incoming one reads "From Kevin"
    const me = ctx.s().me?.genome.display;
    const outgoing = l.channel === 'whisper' && !!l.to && l.from === me && l.to !== me;
    const who = outgoing ? l.to! : l.from;
    const name = l.system ? null : nameSpan(who, outgoing ? undefined : l.fromRank, outgoing ? ctx.staff.has(who) : (l.staff || ctx.staff.has(l.from)));
    if (name) name.addEventListener('click', () => { whisperTo = who; sendChan = 'whisper'; renderChan(); input.focus(); });
    const dir = l.channel === 'whisper' && !l.system ? h('span', { class: 'f-cl-dir' }, outgoing ? 'To ' : 'From ') : null;
    return h('div', { class: cx('f-cl', `ch-${ch}`, l.staff && 'staff'), style: { '--cc': CHAN_COLORS[ch] ?? '#e8e2f4' } },
      h('span', { class: 'f-cl-time' }, hh),
      CHAN_TAG[ch] ? h('span', { class: 'f-cl-tag' }, CHAN_TAG[ch]) : null,
      dir, name, name ? h('span', { class: 'f-cl-colon' }, ': ') : null,
      h('span', { class: 'f-cl-text' }, l.text));
  };
  const renderLog = (s: ClientState) => {
    const lines = s.chat.filter(visible).slice(-80);
    replace(log, ...lines.map(line));
    if (stick) log.scrollTop = log.scrollHeight;
  };
  log.addEventListener('scroll', () => { stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 4; });

  const local = (txt: string) => ctx.store.set({ chat: [...ctx.s().chat, { channel: 'system', from: 'Fate', text: txt, time: Date.now(), system: true }] });

  const submit = () => {
    const raw = input.value.trim();
    input.value = ''; help.classList.remove('on');
    input.blur();
    if (!raw) return;
    if (raw.startsWith('/')) {
      const [cmdRaw, ...rest] = raw.slice(1).split(' ');
      const cmd = cmdRaw.toLowerCase();
      const arg = rest.join(' ').trim();
      const first = rest[0] ?? ''; const tail = rest.slice(1).join(' ').trim();
      const send = (m: C2S) => ctx.store.send(m);
      switch (cmd) {
        case 'w': case 'whisper': case 't': case 'tell':
          if (!first || !tail) return local('Usage: /w Name message');
          whisperTo = first; sendChan = 'whisper'; renderChan();
          return send({ t: 'chat', channel: 'whisper', to: first, text: tail });
        case 'r': case 'reply':
          if (!lastWhisperFrom) return local('Nobody has whispered to you yet.');
          whisperTo = lastWhisperFrom; sendChan = 'whisper'; renderChan();
          return arg ? send({ t: 'chat', channel: 'whisper', to: lastWhisperFrom, text: arg }) : input.focus();
        case 'p': case 'party': sendChan = 'party'; renderChan(); return arg ? send({ t: 'chat', channel: 'party', text: arg }) : input.focus();
        case 'c': case 'clan': case 'g': sendChan = 'clan'; renderChan(); return arg ? send({ t: 'chat', channel: 'clan', text: arg }) : input.focus();
        case 'm': case 'map': case 's': case 'say': sendChan = 'map'; renderChan(); return arg ? send({ t: 'chat', channel: 'map', text: arg }) : input.focus();
        case 'y': case 'world': case 'shout': sendChan = 'world'; renderChan(); return arg ? send({ t: 'chat', channel: 'world', text: arg }) : input.focus();
        case 'invite': case 'inv': return first ? send({ t: 'partyInvite', targetName: first }) : local('Usage: /invite Name');
        case 'cinvite': return first ? send({ t: 'clanInvite', targetName: first }) : local('Usage: /cinvite Name');
        case 'trade': return first ? send({ t: 'tradeRequest', targetName: first }) : local('Usage: /trade Name');
        case 'duel': return first ? send({ t: 'duelRequest', targetName: first }) : local('Usage: /duel Name');
        case 'bounty': { const g = Number(rest[1]); return first && g > 0 ? send({ t: 'placeBounty', targetName: first, glyph: g }) : local('Usage: /bounty Name amount'); }
        case 'leave': return send({ t: 'partyLeave' });
        case 'help': case '?':
          return local('/w Name msg · /r reply · /p party · /c clan · /m map · /y world · /invite · /cinvite · /trade · /duel · /bounty Name amount');
        default: return local(`Unknown command /${cmd}. Try /help`);
      }
    }
    if (sendChan === 'whisper') {
      if (!whisperTo) return local('Whisper to whom? Use /w Name message');
      ctx.store.send({ t: 'chat', channel: 'whisper', to: whisperTo, text: raw });
    } else ctx.store.send({ t: 'chat', channel: sendChan, text: raw });
  };

  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    else if (e.key === 'Escape') { e.preventDefault(); input.value = ''; help.classList.remove('on'); input.blur(); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const order: SendChan[] = ['map', 'world', 'party', 'clan', 'whisper'];
      sendChan = order[(order.indexOf(sendChan) + 1) % order.length]; renderChan();
    }
  });
  input.addEventListener('input', () => {
    const v = input.value;
    if (v === '/') { replace(help, '/w /r /p /c /m /y /invite /trade /duel /help'); help.classList.add('on'); }
    else if (!v.startsWith('/')) help.classList.remove('on');
  });
  input.addEventListener('focus', () => el.classList.add('focus'));
  input.addEventListener('blur', () => { el.classList.remove('focus'); bump(); });
  chanBtn.addEventListener('click', () => {
    const order: SendChan[] = ['map', 'world', 'party', 'clan', 'whisper'];
    sendChan = order[(order.indexOf(sendChan) + 1) % order.length]; renderChan(); ctx.sfx('ui_click');
  });

  // idle fade
  let idleT = 0;
  const bump = () => { el.classList.remove('idle'); clearTimeout(idleT); if (settings.get().chatFade) idleT = window.setTimeout(() => { if (document.activeElement !== input) el.classList.add('idle'); }, 12000); };
  el.addEventListener('pointerenter', bump);
  scope.add(() => clearTimeout(idleT));

  scope.listen(window, 'keydown', (e) => {
    if (ctx.s().screen !== 'game' || e.repeat) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (e.key === 'Enter' && !ctx.s().dialog) { e.preventDefault(); input.focus(); bump(); }
    else if (e.key === '/' && !keymap.hit(e)) { e.preventDefault(); input.focus(); input.value = '/'; input.dispatchEvent(new Event('input')); }
  });
  const onPrefill = (e: Event) => {
    const d = (e as CustomEvent<{ whisper?: string; text?: string }>).detail;
    if (d.whisper) { whisperTo = d.whisper; sendChan = 'whisper'; renderChan(); }
    input.focus(); if (d.text) input.value = d.text;
  };
  ctx.root.addEventListener(CHAT_PREFILL, onPrefill);
  scope.add(() => ctx.root.removeEventListener(CHAT_PREFILL, onPrefill));

  renderTabs(); renderChan(); renderLog(ctx.s()); bump();
  return {
    el,
    update(s, prev) {
      if (s.chat === prev.chat) return;
      const fresh = s.chat.length > prev.chat.length ? s.chat.slice(prev.chat.length) : [];
      for (const l of fresh) {
        if (l.channel === 'whisper' && !l.system && l.from !== s.me?.genome.display) lastWhisperFrom = l.from;
        const ch = (l.system ? null : l.channel) as Chan | null;
        if (ch && ch !== tab && tab !== 'all' && TABS.some((t) => t.id === ch)) unread.add(ch);
      }
      if (fresh.length) { renderTabs(); bump(); }
      renderLog(s);
    },
    destroy: () => scope.dispose(),
  };
}
