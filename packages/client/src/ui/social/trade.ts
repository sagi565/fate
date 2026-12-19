// Trade window: two-step lock → confirm, own offer built from inventory.
import type { ClientState } from '../../contracts';
import type { InventoryEntry } from '@fate/shared';
import { h, Scope, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button, itemSlot, money, nameSpan } from '../core/widgets';
import { glyphImg } from '../core/icons';

const SLOTS = 9;

export function createTrade(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const el = h('div', { class: 'f-trade-wrap' });
  let offer: { uid: string; qty: number }[] = [];
  let glyph = 0;
  let tradeId = '';
  let sendT = 0;

  const tr = () => ctx.s().trade;
  const push = () => { clearTimeout(sendT); sendT = window.setTimeout(() => { sendT = 0; const t = tr(); if (t && !t.you.locked) ctx.store.send({ t: 'tradeOffer', tradeId: t.tradeId, items: offer, glyph }); }, 120); };
  scope.add(() => clearTimeout(sendT));
  const cancel = () => { const t = tr(); if (t) ctx.store.send({ t: 'tradeCancel', tradeId: t.tradeId }); ctx.sfx('ui_close'); ctx.store.set({ trade: null }); };
  ctx.closers.push({ p: 40, fn: () => { if (!tr() || tr()!.status !== 'open') return false; cancel(); return true; } });

  const side = (title: HTMLElement, items: InventoryEntry[], g: number, locked: boolean, confirmed: boolean, mine: boolean) => {
    const cells = Array.from({ length: SLOTS }, (_, i) => {
      const e = items[i] ?? null;
      const slot = itemSlot(ctx, e);
      if (mine && e && !locked) slot.addEventListener('click', () => { offer = offer.filter((o) => o.uid !== e.uid); ctx.sfx('ui_click'); push(); render(ctx.s()); });
      return slot;
    });
    const state = confirmed ? 'Confirmed' : locked ? 'Locked' : 'Choosing…';
    let glyphNode: HTMLElement;
    if (mine && !locked) {
      const inp = h('input', { class: 'f-input f-glyph-in', type: 'text', inputMode: 'numeric', value: glyph ? String(glyph) : '', placeholder: '0' });
      inp.addEventListener('keydown', (e) => e.stopPropagation());
      inp.addEventListener('input', () => { const v = Math.min(ctx.s().me?.glyph ?? 0, Number(inp.value.replace(/\D/g, '')) || 0); glyph = v; inp.value = v ? String(v) : ''; push(); });
      glyphNode = h('div', { class: 'f-trade-glyph' }, glyphImg('coin', '#f2c94c', 'f-glyph-sm'), inp);
    } else glyphNode = h('div', { class: 'f-trade-glyph' }, money(g));
    return h('div', { class: cx('f-trade-side', locked && 'locked', confirmed && 'confirmed') },
      h('div', { class: 'f-trade-head' }, title, h('span', { class: 'f-trade-state' }, state)),
      h('div', { class: 'f-trade-grid' }, ...cells), glyphNode,
      locked ? h('div', { class: 'f-trade-seal' }, glyphImg(confirmed ? 'star' : 'lock', confirmed ? '#6fd466' : '#f1d79a', 'f-glyph-md')) : null);
  };

  const render = (s: ClientState) => {
    const t = s.trade;
    if (!t) { el.classList.remove('on'); replace(el); return; }
    const me = s.me!;
    const offered = new Set(offer.map((o) => o.uid));
    const yourItems = t.you.locked ? t.you.items : offer.map((o) => me.inventory.find((e) => e.uid === o.uid)).filter((e): e is InventoryEntry => !!e);
    const pool = me.inventory.filter((e) => !offered.has(e.uid) && !ctx.item(e.itemId)?.bound);
    const bothLocked = t.you.locked && t.them.locked;
    let footer: HTMLElement;
    if (t.status === 'done') footer = h('div', { class: 'f-trade-result ok' }, '✓ Trade complete');
    else if (t.status === 'cancelled') footer = h('div', { class: 'f-trade-result bad' }, 'Trade cancelled');
    else footer = h('div', { class: 'f-trade-actions' },
      h('div', { class: 'f-trade-steps' }, h('span', { class: cx(t.you.locked && 'on') }, '1 Lock'), h('i'), h('span', { class: cx(t.you.confirmed && 'on') }, '2 Confirm')),
      button(ctx, 'Cancel', cancel, { small: true, kind: 'ghost', sfx: null }),
      !t.you.locked ? button(ctx, 'Lock offer', () => { ctx.store.send({ t: 'tradeLock', tradeId: t.tradeId }); ctx.sfx('thud'); }, { small: true, sfx: null })
        : button(ctx, t.you.confirmed ? 'Waiting…' : 'Confirm', () => { ctx.store.send({ t: 'tradeConfirm', tradeId: t.tradeId }); ctx.sfx('chime'); }, { small: true, kind: 'gold', disabled: !bothLocked || t.you.confirmed, sfx: null }));
    replace(el, h('div', { class: 'f-trade f-frame-panel' },
      h('div', { class: 'f-win-head' }, glyphImg('coin', '#f1d79a', 'f-win-glyph'), h('span', { class: 'f-win-title' }, 'Trade'), h('button', { class: 'f-x', type: 'button', onclick: cancel }, 'x')),
      h('div', { class: 'f-trade-sides' },
        side(h('span', null, 'Your offer'), yourItems, t.you.glyph, t.you.locked, t.you.confirmed, true),
        h('div', { class: 'f-trade-mid' }, glyphImg('swirl', '#6b6490', 'f-glyph-md')),
        side(nameSpan(t.them.name), t.them.items, t.them.glyph, t.them.locked, t.them.confirmed, false)),
      !t.you.locked && t.status === 'open' ? h('div', { class: 'f-trade-pool' }, h('div', { class: 'f-trade-pool-label' }, 'Click items to offer'),
        h('div', { class: 'f-trade-pool-grid' }, ...pool.slice(0, 18).map((e) => {
          const sl = itemSlot(ctx, e);
          sl.addEventListener('click', () => { if (offer.length >= SLOTS) { ctx.sfx('error'); return; } offer = [...offer, { uid: e.uid, qty: e.qty }]; ctx.sfx('ui_click'); push(); render(ctx.s()); });
          return sl;
        }))) : null,
      footer));
    el.classList.add('on');
  };

  return {
    el,
    update(s, prev) {
      if (s.trade === prev.trade && s.me?.inventory === prev.me?.inventory) return;
      if (s.trade && s.trade.tradeId !== tradeId) { tradeId = s.trade.tradeId; offer = []; glyph = 0; ctx.sfx('ui_open'); }
      // adopt the server's view of our offer unless a local edit is still in flight
      if (s.trade && s.trade.you !== prev.trade?.you && !sendT) { offer = s.trade.you.items.map((e) => ({ uid: e.uid, qty: e.qty })); glyph = s.trade.you.glyph; }
      if (s.trade && s.trade.status !== 'open' && prev.trade?.status === 'open') {
        ctx.sfx(s.trade.status === 'done' ? 'coin' : 'error');
        scope.timeout(() => { if (ctx.s().trade?.tradeId === tradeId && ctx.s().trade?.status !== 'open') ctx.store.set({ trade: null }); }, 1600);
      }
      render(s);
    },
    destroy: () => scope.dispose(),
  };
}
