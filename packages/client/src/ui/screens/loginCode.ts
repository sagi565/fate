// Login code: how a player reaches the same characters from another computer.
// Settings makes a code (server `makeLoginCode`), the title screen takes one (`useLoginCode`).
import { h, Scope, text } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button } from '../core/widgets';

/** Settings row: make a code and show it, ready to copy. */
export function loginCodeMaker(ctx: Ctx, scope: Scope): HTMLElement {
  const code = h('b', { class: 'f-code' });
  const hint = h('div', { class: 'f-code-hint' }, 'Play these characters on another computer. Keep the code private: whoever has it owns your names.');
  const make = button(ctx, 'Get a login code', () => { ctx.store.send({ t: 'makeLoginCode' }); }, { small: true });
  scope.add(ctx.store.on('loginCode', (m) => {
    text(code, m.code);
    text(hint, 'Write it down. On the other computer choose "I have a login code". A new code replaces this one.');
    void navigator.clipboard?.writeText(m.code).then(() => ctx.store.toast('info', 'Login code copied.'), () => { /* it is on screen */ });
  }));
  return h('div', { class: 'f-code-box' }, h('div', { class: 'f-set-row' }, make, code), hint);
}

/** Title screen: "I have a login code" → input. Success arrives as a roster and opens the home screen. */
export function loginCodeEntry(ctx: Ctx, scope: Scope): HTMLElement {
  const el = h('div', { class: 'f-code-entry' });
  const input = h('input', { class: 'f-input f-code-input', type: 'text', placeholder: 'XXXX-XXXX-XXXX-XXXX', maxLength: 24, spellcheck: false, autocomplete: 'off' });
  let asked = false;
  const closed = () => el.replaceChildren(button(ctx, 'I have a login code', () => {
    el.replaceChildren(input, button(ctx, 'Enter', use, { small: true, kind: 'gold' }), button(ctx, 'Cancel', closed, { small: true, kind: 'ghost' }));
    input.focus();
  }, { small: true, kind: 'ghost' }));
  const use = () => {
    if (!input.value.trim() || !ctx.s().connected) { ctx.sfx('error'); return; }
    asked = true;
    ctx.store.send({ t: 'useLoginCode', code: input.value });
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); use(); }
    if (e.key === 'Escape') closed();
  });
  scope.add(ctx.store.on('roster', (m) => {
    if (!asked) return;
    asked = false;
    ctx.sfx('ui_open');
    ctx.store.set({ screen: m.characters.length ? 'home' : 'create' });
  }));
  scope.add(ctx.store.on('error', (m) => { if (m.code === 'login_code') { asked = false; ctx.sfx('error'); } }));
  closed();
  return el;
}
