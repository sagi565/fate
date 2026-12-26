// Terms of Service, opened from the title screen. Keep it true to what the game does:
// what goes to the AI provider is decided in packages/server/src/ai.
import { GAME_NAME } from '@fate/shared';
import { h } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { closeX } from '../core/widgets';

export const TERMS_UPDATED = '26 December 2026';

export const TERMS: readonly (readonly [string, string])[] = [
  ['Who may play', `You must be 18 or older to play ${GAME_NAME}. If you are younger, please do not play. By playing, you confirm that you are 18 or older and accept these terms.`],
  ['Written by AI', `Some of what you see in ${GAME_NAME} is made by artificial intelligence (Google Gemini): the reading of a name, powers, looks, quests, events, and what some characters say. It can be wrong or strange. It is part of a story and not advice.`],
  ['What is sent to Google', `The names players type are sent to Google Gemini, together with facts about the character and what happens to it in the game. Google may use this to improve its products, and people at Google may read it. Do not use your full real name, or any other personal detail, as a character name. For players in the European Union, Iceland, Liechtenstein, Norway, the United Kingdom and Switzerland the AI is turned off, and their names are not sent.`],
  ['Names', 'A name belongs to the first player who claims it and can never be changed. Other players see your name, your rank and what you do in the world.'],
  ['The game', `${GAME_NAME} is free and still being built. It may change, stop, or lose saved progress, and it comes without any guarantee.`],
];

export function openTerms(ctx: Ctx, host: HTMLElement): void {
  if (host.querySelector('.f-terms-veil')) return;
  const before = document.activeElement as HTMLElement | null;
  const close = () => { window.removeEventListener('keydown', onKey, true); veil.remove(); before?.focus?.(); };
  const x = closeX(ctx, close);
  const text = h('div', { class: 'f-terms-text', tabIndex: 0 },
    TERMS.map(([title, body]) => [h('h3', null, title), h('p', null, body)]),
    h('p', { class: 'f-terms-date' }, `Last updated: ${TERMS_UPDATED}`));
  const veil = h('div', { class: 'f-terms-veil', onclick: (e: MouseEvent) => { if (e.target === veil) close(); } },
    h('div', { class: 'f-terms f-frame-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Terms of Service' },
      h('div', { class: 'f-terms-head' }, h('h2', null, 'Terms of Service'), x), text));
  // Ahead of the title's own keys: Enter must not start the game behind the page.
  const onKey = (e: KeyboardEvent) => {
    if (!veil.isConnected) { window.removeEventListener('keydown', onKey, true); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Enter') { e.stopPropagation(); if (document.activeElement !== x) e.preventDefault(); }
  };
  window.addEventListener('keydown', onKey, true);
  host.appendChild(veil);
  ctx.sfx('ui_open');
  text.focus();
}
