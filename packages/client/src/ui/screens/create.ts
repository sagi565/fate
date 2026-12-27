// ============================================================================
// Character creation: the name is the only choice. Letters only, 3–16.
// Availability is checked live (debounced) and shows ONLY an omen — never a rank.
// ============================================================================
import type { ClientState } from '../../contracts';
import { h, Scope, text, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { createBackdrop } from './backdrop';
import { button } from '../core/widgets';
import { glyphImg } from '../core/icons';
import type { ScreenComp } from './title';

type Phase = 'empty' | 'short' | 'checking' | 'ok' | 'taken' | 'invalid' | 'sealing';

export function createScreen(ctx: Ctx): ScreenComp {
  const scope = new Scope();
  const bd = createBackdrop({ motes: 18, sky: ['#08070f', '#171230', '#2a1f40'] });
  let phase: Phase = 'empty';
  let name = '';
  let debounce = 0;
  let modal: HTMLElement | null = null;

  const input = h('input', {
    class: 'f-name-input', type: 'text', maxLength: 16, spellcheck: false, autocomplete: 'off', placeholder: 'Your name',
    'aria-label': 'Character name',
  });
  const counter = h('span', { class: 'f-name-count' }, '0/16');
  const statusIcon = h('span', { class: 'f-name-status-ico' });
  const statusText = h('span', { class: 'f-name-status-text' });
  const omen = h('div', { class: 'f-omen' });
  const today = h('div', { class: 'f-names-today' });
  const out = () => ctx.s().namesToday?.left === 0;
  const confirm = button(ctx, 'Claim this name', () => openConfirm(), { kind: 'gold', key: 'Enter', disabled: true, cls: 'f-claim' });
  const backTo = () => ctx.store.set({ screen: (ctx.s().roster?.characters.length ?? 0) > 0 ? 'home' : 'title' });
  const back = button(ctx, 'Back', backTo, { kind: 'ghost', small: true, key: 'Esc' });

  const rules = h('ul', { class: 'f-name-rules' },
    h('li', null, glyphImg('scroll', '#a69fb5', 'f-glyph-sm'), 'Letters A–Z only, 3 to 16'),
    h('li', null, glyphImg('lock', '#a69fb5', 'f-glyph-sm'), 'Permanent. It can never be changed'),
    h('li', null, glyphImg('crown', '#a69fb5', 'f-glyph-sm'), 'Any name is possible — first come, first served'),
    h('li', null, glyphImg('eye', '#a69fb5', 'f-glyph-sm'), 'Your rank is revealed only after you commit'));

  const panel = h('div', { class: 'f-create f-frame-panel' },
    h('div', { class: 'f-create-kicker' }, 'The Naming'),
    h('h1', { class: 'f-create-title' }, 'What is your name?'),
    h('p', { class: 'f-create-sub' }, 'The world reads it once, and decides everything.'),
    h('div', { class: 'f-name-field' }, input, counter),
    h('div', { class: 'f-name-status' }, statusIcon, statusText),
    omen, today,
    h('div', { class: 'f-create-actions' }, back, confirm),
    h('div', { class: 'f-sep' }),
    rules,
  );
  const el = h('div', { class: 'f-screen f-createscreen' }, bd.el, h('div', { class: 'f-vignette' }), panel);

  const render = () => {
    panel.dataset.phase = phase;
    text(counter, `${name.length}/16`);
    const st: Record<Phase, [string, string]> = {
      empty: ['', 'Type a name to listen for its echo.'],
      short: ['', 'At least 3 letters.'],
      checking: ['checking', 'Listening to the threads'],
      ok: ['ok', 'This name is unclaimed.'],
      taken: ['bad', 'Already claimed by another soul.'],
      invalid: ['bad', 'This name cannot be spoken here.'],
      sealing: ['checking', 'Sealing your fate'],
    };
    statusIcon.className = cx('f-name-status-ico', st[phase][0]);
    text(statusText, st[phase][1]);
    const nt = ctx.s().namesToday;
    const back = nt ? new Date(nt.until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    text(today, !nt ? '' : nt.left > 0 ? `${nt.left} of ${nt.limit} new names left today` : `Today's ${nt.limit} new names are taken. Come back at ${back}.`);
    today.classList.toggle('out', out());
    confirm.disabled = phase !== 'ok' || out();
    input.disabled = phase === 'sealing';
  };

  const check = () => {
    clearTimeout(debounce);
    if (!name) { phase = 'empty'; omen.classList.remove('on'); render(); return; }
    if (name.length < 3) { phase = 'short'; omen.classList.remove('on'); render(); return; }
    phase = 'checking'; omen.classList.remove('on'); render();
    debounce = window.setTimeout(() => ctx.store.send({ t: 'checkName', name }), 380);
  };
  scope.add(() => clearTimeout(debounce));

  input.addEventListener('input', () => {
    const caret = input.selectionStart ?? input.value.length;
    const raw = input.value;
    const clean = raw.replace(/[^A-Za-z]/g, '').slice(0, 16);
    if (clean !== raw) {
      const removedBefore = raw.slice(0, caret).replace(/[A-Za-z]/g, '').length;
      input.value = clean;
      const pos = Math.max(0, caret - removedBefore);
      input.setSelectionRange(pos, pos);
      input.classList.remove('reject'); void input.offsetWidth; input.classList.add('reject');
    }
    if (clean !== name) { name = clean; check(); }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (phase === 'ok') openConfirm(); else ctx.sfx('error'); }
    if (e.key === 'Escape') { e.preventDefault(); input.blur(); }
  });

  const closeConfirm = () => { modal?.remove(); modal = null; if (phase !== 'sealing') input.focus(); };
  const seal = () => {
    phase = 'sealing'; render();
    ctx.sfx('chime');
    if (modal) {
      modal.classList.add('sealing');
      const body = modal.querySelector('.f-seal-actions');
      if (body) replace(body, h('div', { class: 'f-sealing' }, h('span', { class: 'f-spinner' }), 'Fate is writing your attacks. This can take up to a minute…'));
    }
    ctx.store.send({ t: 'createCharacter', name });
  };
  const openConfirm = () => {
    if (phase !== 'ok' || modal || out()) return;
    ctx.sfx('ui_open');
    const yes = button(ctx, 'Seal my fate', seal, { kind: 'gold', key: 'Enter', sfx: null });
    const no = button(ctx, 'Not yet', closeConfirm, { kind: 'ghost', key: 'Esc' });
    modal = h('div', { class: 'f-modal-back' },
      h('div', { class: 'f-modal f-frame-panel f-seal', role: 'dialog', 'aria-modal': 'true' },
        glyphImg('lock', '#f1d79a', 'f-seal-glyph'),
        h('div', { class: 'f-seal-name' }, ...name.split('').map((c, i) => h('span', { style: { '--i': i } }, c))),
        h('p', { class: 'f-seal-line' }, 'Your name is permanent.'),
        h('p', { class: 'f-seal-line2' }, 'Your fate will be sealed.'),
        h('div', { class: 'f-seal-actions' }, no, yes)));
    ctx.layers.modal.appendChild(modal);
    yes.focus();
  };
  scope.add(() => modal?.remove());

  scope.listen(window, 'keydown', (e) => {
    if (!modal) { if (e.key === 'Escape' && document.activeElement !== input) backTo(); return; }
    if (phase === 'sealing') return;
    if (e.key === 'Escape') { e.preventDefault(); ctx.sfx('ui_close'); closeConfirm(); }
    else if (e.key === 'Enter') { e.preventDefault(); seal(); }
  });
  scope.add(ctx.store.on('error', (m) => {
    if (phase !== 'sealing') return;
    phase = m.code === 'name_taken' ? 'taken' : m.code === 'ai_busy' || m.code === 'names_out' ? 'ok' : 'invalid'; // ai_busy: the name is still free, press again
    closeConfirm(); render();
    text(statusText, m.message);
    ctx.sfx('error');
  }));

  const onCheck = (s: ClientState) => {
    const nc = s.nameCheck;
    if (!nc || phase !== 'checking' || nc.name.toLowerCase() !== name.toLowerCase()) return;
    if (nc.available) {
      phase = 'ok';
      replace(omen, h('span', { class: 'f-omen-mark' }, '❝'), nc.omen ?? 'The threads stir, but say nothing yet.');
      omen.classList.add('on');
      ctx.sfx('chime', 0.4);
    } else {
      phase = nc.reason === 'taken' || !nc.reason ? 'taken' : 'invalid';
      omen.classList.remove('on');
    }
    render();
    if (!nc.available && nc.reason && nc.reason !== 'taken') text(statusText, nc.reason);
  };

  render();
  requestAnimationFrame(() => input.focus());
  return {
    el,
    update(s, prev) {
      if (s.nameCheck !== prev.nameCheck) onCheck(s);
      if (s.namesToday !== prev.namesToday) render();
      if (phase === 'sealing' && (s.closed || !s.connected)) { phase = 'ok'; closeConfirm(); render(); }
    },
    destroy() { scope.dispose(); bd.destroy(); },
  };
}
