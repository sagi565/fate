// The Fate Card in the game: a preview with its buttons, as a window (C) and as a sheet over any screen.
import type { CharacterState } from '@fate/shared';
import type { WinDef } from '../windows/manager';
import type { Ctx } from '../core/ctx';
import { h, replace, toggle } from '../core/dom';
import { button, closeX } from '../core/widgets';
import { glyphImg } from '../core/icons';
import { cardOf, remember, shareText, type CardData } from './data';
import { renderCard } from './render';
import { canCopyPicture, canSharePicture, copyPicture, copyText, pngOf, savePicture, sharePicture } from './export';
import './card.css';

interface Panel { el: HTMLElement; show(d: CardData): void }

function cardPanel(ctx: Ctx): Panel {
  let data: CardData | null = null, key = '', busy = false, quiet = 0;
  const stage = h('div', { class: 'f-fcard-stage' });
  const say = h('div', { class: 'f-fcard-say', role: 'status', 'aria-live': 'polite' });
  const words = h('div', { class: 'f-fcard-words' });
  const tell = (t: string, bad = false) => { say.textContent = t; toggle(say, 'bad', bad); toggle(say, 'on', !!t); clearTimeout(quiet); if (t) quiet = window.setTimeout(() => toggle(say, 'on', false), 6000); };

  const act = (run: (d: CardData) => Promise<string>, failed: string) => async () => {
    if (!data || busy) return;
    busy = true; toggle(el, 'is-busy', true);
    try { const t = await run(data); tell(t); if (t) ctx.sfx('chime', 0.6); } catch (e) { console.warn('[card]', e); ctx.sfx('error'); tell(failed, true); } finally { busy = false; toggle(el, 'is-busy', false); }
  };
  const share = canSharePicture(), copy = canCopyPicture();
  const text = !!navigator.clipboard?.writeText;
  const save = button(ctx, 'Save picture', act(async (d) => { await savePicture(d); return 'Picture ready. Now go and post it.'; }, 'The picture could not be saved.'), { kind: share ? 'default' : 'gold' });
  const buttons = h('div', { class: 'f-fcard-btns' },
    share ? button(ctx, 'Share', act(async (d) => ((await sharePicture(d)) === 'shared' ? 'Sent. Now we wait.' : ''), 'Sharing did not work. Save the picture instead.'), { kind: 'gold' }) : null,
    save,
    copy ? button(ctx, 'Copy picture', act(async (d) => { await copyPicture(d); return 'Picture copied. Paste it in any chat.'; }, 'Copying is blocked here. Save the picture instead.')) : null,
    text ? button(ctx, 'Copy text and link', act(async (d) => { await copyText(d); return 'Text and link copied.'; }, 'Copying is blocked here.'), { kind: 'ghost', small: true }) : null);
  const el = h('div', { class: 'f-fcard' }, stage, h('div', { class: 'f-fcard-side' }, h('div', { class: 'f-fcard-h' }, 'Show them who you are'), words, buttons, say));

  return {
    el,
    show(d) {
      const k = JSON.stringify(d);
      if (k === key) return;
      key = k; data = d; tell('');
      words.textContent = `“${shareText(d)}”`;
      buttons.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      replace(stage, h('div', { class: 'f-fcard-wait' }, h('span', { class: 'f-spinner' }), 'Painting your card…'));
      renderCard(d).then((c) => {
        if (key !== k) return;
        // the preview is a copy, so the same card can hang in two places
        const view = h('canvas', { class: 'f-fcard-pic', role: 'img', 'aria-label': `Fate Card: ${d.name}, rank ${d.rank}` });
        view.width = c.width; view.height = c.height; view.getContext('2d')!.drawImage(c, 0, 0);
        replace(stage, view);
        buttons.querySelectorAll('button').forEach((b) => { b.disabled = false; });
        void pngOf(d).catch(() => { /* reported on the click */ });
      }).catch((e) => {
        if (key !== k) return;
        console.warn('[card]', e); key = '';
        replace(stage, h('div', { class: 'f-fcard-wait' }, 'The card would not paint. Close it and try again.'));
      });
    },
  };
}

/** The card over any screen (the reveal, the hall of names). Keys stay with the sheet while it is open. */
export function openCard(ctx: Ctx, d: CardData): () => void {
  const back = document.activeElement as HTMLElement | null;
  const panel = cardPanel(ctx);
  const sheet = h('div', { class: 'f-modal-back f-fcard-back', onclick: (e: MouseEvent) => { if (e.target === sheet) close(); } },
    h('div', { class: 'f-modal f-frame-panel f-fcard-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Fate Card' }, closeX(ctx, () => close()), panel.el));
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); ctx.sfx('ui_close'); close(); }
    else if (e.key === 'Tab') { // keep the focus in the sheet
      const all = Array.from(sheet.querySelectorAll<HTMLElement>('button:not(:disabled)')), i = all.indexOf(document.activeElement as HTMLElement);
      e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
    }
  };
  // before the screens' own window listeners: Enter here must not walk into the world
  document.addEventListener('keydown', onKey, true);
  let open = true;
  function close(): void {
    if (!open) return; open = false;
    document.removeEventListener('keydown', onKey, true); sheet.remove(); back?.focus?.();
  }
  ctx.layers.modal.appendChild(sheet);
  sheet.querySelector<HTMLElement>('.f-x')?.focus();
  panel.show(d);
  return close;
}

export function shareButton(ctx: Ctx, make: () => CardData | null, cls: string, label = 'Share'): HTMLButtonElement {
  return h('button', { class: `f-btn ${cls}`, type: 'button', title: 'Your Fate Card, ready to post', onclick: () => { const d = make(); if (d) { ctx.sfx('ui_open'); openCard(ctx, d); } } },
    glyphImg('card', '#f1d79a', 'f-glyph-sm'), h('span', { class: 'f-btn-label' }, label));
}

/** The reveal's own way in: once the rank has landed, the finished card itself peeks out of the button. */
export function revealShare(ctx: Ctx, me: CharacterState): { el: HTMLElement; paint(): void } {
  const d = cardOf(me);
  const peek = h('span', { class: 'f-fcard-peek' });
  const el = shareButton(ctx, () => d, 'f-fcard-open', `Share my ${d.rank}`);
  el.prepend(peek);
  return {
    el,
    paint() {
      remember(me);
      renderCard(d).then((c) => {
        const t = h('canvas'); t.width = 216; t.height = 384;
        const g = t.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height);
        peek.append(t); el.classList.add('has-peek');
        void pngOf(d).catch(() => { /* reported on the click */ });
      }).catch((e) => console.warn('[card]', e));
    },
  };
}

export const cardWindow: WinDef = {
  id: 'card', title: 'Fate Card', glyph: 'card', key: 'C', width: 292,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 146), y: Math.round(Math.max(24, vh / 2 - 150)) }),
  build(ctx, body) {
    const panel = cardPanel(ctx);
    body.append(panel.el);
    return {
      update(s, prev, force) {
        const me = s.me;
        if (!me || (!force && me.genome === prev.me?.genome && me.rank === prev.me?.rank && me.skills === prev.me?.skills && me.job === prev.me?.job)) return;
        remember(me);
        panel.show(cardOf(me));
      },
    };
  },
};
