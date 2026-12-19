// Inventory: tabbed grid with rarity borders, tooltips, equip/use/sell, drag to hotbar.
import type { ClientState } from '../../contracts';
import type { InventoryEntry } from '@fate/shared';
import { RANK_MARKET_TAX } from '@fate/shared';
import { h, replace, cx, text } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button, itemSlot, money, emptyState } from '../core/widgets';
import { itemCategory, RARITY_COLORS, fmtNum } from '../core/format';
import { beginDrag } from '../core/drag';
import type { WinDef } from './manager';

const COLS = 6, ROWS = 6;
type Tab = 'all' | 'equip' | 'use' | 'etc';

export function sellValue(price: number, rankTax: number): number { return Math.max(1, Math.floor(price * 0.5 * (1 - rankTax))); }

/** Roving-focus arrow navigation over a grid of focusable children. */
export function gridNav(grid: HTMLElement, cols: number, onEnter?: (i: number) => void): void {
  grid.addEventListener('keydown', (e) => {
    const items = Array.from(grid.children) as HTMLElement[];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const d: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
    if (e.key in d) { e.preventDefault(); e.stopPropagation(); items[Math.max(0, Math.min(items.length - 1, i + d[e.key]))]?.focus(); }
    else if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(i); }
  });
}

export const inventoryWindow: WinDef = {
  id: 'inventory', title: 'Inventory', glyph: 'bag', key: 'I', width: 172,
  pos: (vw, vh) => ({ x: Math.round(vw - 172 - 16), y: Math.round(Math.max(60, vh / 2 - 130)) }),
  build(ctx: Ctx, body) {
    let tab: Tab = 'all';
    let selected: string | null = null;
    const tabs = h('div', { class: 'f-tabs' });
    const grid = h('div', { class: 'f-inv-grid', style: { '--cols': COLS } });
    const detail = h('div', { class: 'f-inv-detail' });
    const glyph = h('div', { class: 'f-inv-money' });
    const used = h('div', { class: 'f-inv-used' });
    body.append(tabs, grid, detail, h('div', { class: 'f-inv-foot' }, glyph, used));

    const entries = (s: ClientState) => (s.me?.inventory ?? []).filter((e) => {
      if (tab === 'all') return true;
      const d = ctx.item(e.itemId); return d ? itemCategory(d) === tab : tab === 'etc';
    });
    const primary = (e: InventoryEntry) => {
      const d = ctx.item(e.itemId); if (!d) return;
      if (d.kind === 'equip' || d.kind === 'cosmetic') { ctx.sfx('ui_click'); ctx.store.send({ t: 'equip', uid: e.uid }); }
      else if (d.kind === 'consumable') { ctx.sfx('pickup'); ctx.store.send({ t: 'useItem', uid: e.uid }); }
    };
    const sell = (e: InventoryEntry) => { ctx.sfx('coin'); ctx.store.send({ t: 'shopSell', uid: e.uid, qty: e.qty }); selected = null; };

    const renderTabs = () => replace(tabs, ...(['all', 'equip', 'use', 'etc'] as Tab[]).map((t) =>
      h('button', { class: cx('f-tab', t === tab && 'on'), type: 'button', onclick: () => { tab = t; ctx.sfx('ui_click'); render(ctx.s()); } }, t === 'all' ? 'All' : t === 'equip' ? 'Equip' : t === 'use' ? 'Use' : 'Etc')));

    const renderDetail = (s: ClientState) => {
      const e = s.me?.inventory.find((x) => x.uid === selected);
      const d = e && ctx.item(e.itemId);
      if (!e || !d) { replace(detail, h('div', { class: 'f-inv-hint' }, 'Double-click to use or equip · drag to hotbar')); return; }
      const shopOpen = !!s.dialog?.shop;
      const tax = RANK_MARKET_TAX[s.me!.rank];
      replace(detail,
        h('div', { class: 'f-inv-sel', style: { '--rar': RARITY_COLORS[d.rarity] } }, h('b', null, d.name), e.qty > 1 ? h('span', { class: 'f-dim' }, ` ×${e.qty}`) : null),
        h('div', { class: 'f-inv-actions' },
          d.kind === 'equip' || d.kind === 'cosmetic' ? button(ctx, 'Equip', () => primary(e), { small: true, sfx: null, key: 'Enter' }) : null,
          d.kind === 'consumable' ? button(ctx, 'Use', () => primary(e), { small: true, sfx: null, key: 'Enter' }) : null,
          shopOpen && !d.bound ? button(ctx, h('span', null, 'Sell ', money(sellValue(d.price, tax) * e.qty)), () => sell(e), { small: true, sfx: null }) : null));
    };

    const render = (s: ClientState) => {
      renderTabs();
      const list = entries(s);
      const total = Math.max(COLS * ROWS, Math.ceil(list.length / COLS) * COLS);
      replace(grid, ...Array.from({ length: total }, (_, i) => {
        const e = list[i] ?? null;
        const slot = itemSlot(ctx, e, { cls: cx(e && e.uid === selected && 'sel') });
        if (e) {
          slot.addEventListener('click', () => { selected = e.uid; ctx.sfx('ui_click'); render(ctx.s()); (grid.children[i] as HTMLElement)?.focus(); });
          slot.addEventListener('dblclick', () => primary(e));
          slot.addEventListener('contextmenu', (ev) => { ev.preventDefault(); primary(e); });
          slot.addEventListener('pointerdown', (ev) => {
            const d = ctx.item(e.itemId);
            if (d?.kind === 'consumable') beginDrag(ev, { kind: 'item', ref: e.itemId, uid: e.uid }, ctx.itemIcon(e.itemId));
          });
          slot.addEventListener('focus', () => { if (selected !== e.uid) { selected = e.uid; renderDetail(ctx.s()); grid.querySelectorAll('.sel').forEach((n) => n.classList.remove('sel')); slot.classList.add('sel'); } });
        }
        return slot;
      }));
      if (!list.length && tab !== 'all') grid.appendChild(h('div', { class: 'f-inv-empty' }, emptyState('bag', 'Nothing here yet')));
      renderDetail(s);
      replace(glyph, money(s.me?.glyph ?? 0));
      text(used, `${s.me?.inventory.length ?? 0} items`);
    };
    gridNav(grid, COLS, (i) => { const e = entries(ctx.s())[i]; if (e) primary(e); });
    void fmtNum;
    return {
      update(s, prev, force) { if (force || s.me?.inventory !== prev.me?.inventory || s.me?.glyph !== prev.me?.glyph || !!s.dialog?.shop !== !!prev.dialog?.shop || s.itemDefs !== prev.itemDefs) render(s); },
    };
  },
};
