// Players' shops: my own shop (goods, prices, sales) and the counter of somebody else's.
import './stall.css';
import { STALL_MIN_LEVEL, STALL_TITLE_MAX, itemFits, type InventoryEntry, type ItemDef, type StallGood } from '@fate/shared';
import type { ClientState } from '../../contracts';
import { h, replace, cx, text } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { button, emptyState, itemSlot, money, nameSpan, rankBelow, sectionTitle } from '../core/widgets';
import { RANK_COLORS, RARITY_COLORS, fmtNum } from '../core/format';
import { keymap } from '../../core/keymap';
import type { WinDef } from './manager';

const digits = (v: string): number => Math.min(1_000_000_000, Number(v.replace(/\D/g, '')) || 0);

/** A number field: digits only, no game keys while typing. */
function numberInput(o: { value?: number; placeholder?: string; title: string; onInput?: (n: number) => void; onDone?: (n: number) => void }): HTMLInputElement {
  const el = h('input', { class: 'f-input f-num-in', type: 'text', inputMode: 'numeric', value: o.value ? String(o.value) : '', placeholder: o.placeholder ?? '0', title: o.title, 'aria-label': o.title });
  el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') el.blur(); });
  el.addEventListener('input', () => { const n = digits(el.value); el.value = n ? String(n) : ''; o.onInput?.(n); });
  if (o.onDone) el.addEventListener('blur', () => o.onDone!(digits(el.value)));
  return el;
}

/** Can the player wear it, and does it belong to their name? */
export function fitTag(ctx: Ctx, def: ItemDef): HTMLElement | null {
  const me = ctx.s().me;
  if (!me || def.kind !== 'equip') return null;
  if (!itemFits(def, me.genome)) return h('span', { class: 'f-fit no' }, 'Not your kind');
  if (me.level < def.levelReq) return h('span', { class: 'f-fit wait' }, `Lv ${def.levelReq}`);
  if (def.rankReq && rankBelow(me.rank, def.rankReq)) return h('span', { class: 'f-fit wait' }, `Rank ${def.rankReq}+`);
  return h('span', { class: 'f-fit' }, 'Fits you');
}

/** One good with its price and a Buy button. `amounts` remembers how many the player wants of each. */
export function goodRow(ctx: Ctx, ownerId: string, good: StallGood, amounts: Map<string, number>, redraw: () => void, o: { sub?: Node; blocked?: string } = {}): HTMLElement {
  const def = ctx.item(good.entry.itemId);
  const me = ctx.s().me;
  const left = good.entry.qty;
  const qty = Math.min(left, amounts.get(good.id) ?? 1);
  const total = good.price * qty;
  const step = (d: number) => { amounts.set(good.id, Math.max(1, Math.min(left, qty + d))); ctx.sfx('ui_click', 0.4); redraw(); };
  const own = ownerId === ctx.s().myId;
  const poor = (me?.glyph ?? 0) < total;
  return h('div', { class: 'f-shop-row f-good' },
    itemSlot(ctx, good.entry),
    h('div', { class: 'f-shop-main' },
      h('div', { class: 'f-shop-name', style: { color: def ? RARITY_COLORS[def.rarity] : '' } }, def?.name ?? good.entry.itemId),
      h('div', { class: 'f-shop-price' }, money(total), qty > 1 ? h('span', { class: 'f-dim' }, `${fmtNum(good.price)} each`) : null, def ? fitTag(ctx, def) : null),
      o.sub ?? null),
    left > 1 && !own ? h('div', { class: 'f-qty-step' },
      h('button', { type: 'button', 'aria-label': 'One less', onclick: (e: MouseEvent) => step(e.shiftKey ? -10 : -1) }, '−'), h('span', null, String(qty)),
      h('button', { type: 'button', 'aria-label': 'One more', onclick: (e: MouseEvent) => step(e.shiftKey ? 10 : 1) }, '+')) : null,
    own ? h('span', { class: 'f-dim f-good-own' }, 'Yours')
      : button(ctx, 'Buy', () => ctx.store.send({ t: 'stallBuy', ownerId, goodId: good.id, qty, price: good.price }),
        { small: true, kind: 'gold', disabled: poor || !!o.blocked, title: o.blocked ?? (poor ? 'Not enough Glyph' : '') }));
}

// ---------------------------------------------------------------------------

export const stallWindow: WinDef = {
  id: 'stall', title: 'My Shop', glyph: 'shop', width: 268,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 134), y: Math.round(Math.max(14, vh / 2 - 165)) }),
  build(ctx, body) {
    let tab: 'goods' | 'sales' = 'goods';
    let pick: string | null = null; // uid of the bag item being priced
    let qty = 1, price = 0, touched = false;

    // live across renders, so typing is never interrupted
    const title = h('input', { class: 'f-input', type: 'text', maxLength: STALL_TITLE_MAX, placeholder: 'Name your shop', 'aria-label': 'Shop name' });
    title.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { if (ctx.s().plot) openHere(); else title.blur(); } else if (e.key === 'Escape') title.blur(); });
    title.addEventListener('blur', () => { const m = ctx.s().myStall; if (m?.at && title.value.trim() && title.value.trim() !== m.title) ctx.store.send({ t: 'stallTitle', title: title.value }); });
    const openHere = () => { const plotId = ctx.s().plot; if (plotId) { ctx.store.send({ t: 'stallOpen', plotId, title: title.value }); ctx.store.set({ plot: null }); } };

    const top = h('div', { class: 'f-stall-top' });
    const main = h('div', { class: 'f-stall-main' });
    const list = h('div', { class: 'f-shop-list f-scroll f-stall-list' });
    const pool = h('div', { class: 'f-stall-bag f-scroll' });
    const form = h('div', { class: 'f-stall-form' });
    replace(body, h('div', { class: 'f-stall' }, top, main));

    const gets = h('span', { class: 'f-stall-gets' });
    const hint = h('div', { class: 'f-stall-hint' });
    const priceIn = numberInput({ title: 'Price for one', placeholder: 'Price', onInput: (n) => { price = n; touched = true; sums(); } });
    priceIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') put(); });
    const putBtn = button(ctx, 'Put on sale', () => put(), { small: true, kind: 'gold', sfx: null });
    const sums = () => {
      const tax = ctx.s().myStall?.tax ?? 0;
      const total = price * qty;
      replace(gets, 'You get ', money(total - Math.floor(total * tax)));
      putBtn.disabled = !price;
    };
    const put = () => {
      if (!pick || !price) return;
      ctx.sfx('coin');
      ctx.store.send({ t: 'stallPut', uid: pick, qty, price });
      pick = null; paint(ctx.s());
    };
    const choose = (e: InventoryEntry) => {
      pick = e.uid; qty = e.qty; price = 0; touched = false; priceIn.value = '';
      ctx.sfx('ui_click');
      ctx.store.send({ t: 'stallHint', itemId: e.itemId });
      paint(ctx.s());
      priceIn.focus();
    };

    const paintForm = (s: ClientState) => {
      const e = s.me?.inventory.find((x) => x.uid === pick);
      const d = e && ctx.item(e.itemId);
      if (!e || !d) { pick = null; replace(form, h('div', { class: 'f-inv-hint' }, 'Click something in your bag to sell it')); return; }
      qty = Math.max(1, Math.min(e.qty, qty));
      const known = s.stallHint?.itemId === e.itemId ? s.stallHint : null;
      if (known && !touched) { price = known.price; priceIn.value = String(price); }
      text(hint, !known ? '' : known.sold ? `Usually sells for ${fmtNum(known.price)}${known.lowest ? `, cheapest now ${fmtNum(known.lowest)}` : ''}` : known.lowest ? `Cheapest on sale now: ${fmtNum(known.lowest)}` : 'Nobody sold one yet. Name your price.');
      const step = (n: number) => { qty = Math.max(1, Math.min(e.qty, n)); ctx.sfx('ui_click', 0.4); paintForm(ctx.s()); };
      if (!form.contains(priceIn) || form.dataset.uid !== `${e.uid}:${qty}:${e.qty}`) {
        const focus = document.activeElement === priceIn;
        form.dataset.uid = `${e.uid}:${qty}:${e.qty}`;
        replace(form,
          h('div', { class: 'f-stall-form-row' }, itemSlot(ctx, { ...e, qty }), h('div', { class: 'f-shop-main' }, h('div', { class: 'f-shop-name', style: { color: RARITY_COLORS[d.rarity] } }, d.name), hint),
            e.qty > 1 ? h('div', { class: 'f-qty-step' }, h('button', { type: 'button', 'aria-label': 'One less', onclick: (ev: MouseEvent) => step(qty - (ev.shiftKey ? 10 : 1)) }, '−'), h('span', null, String(qty)), h('button', { type: 'button', 'aria-label': 'One more', onclick: (ev: MouseEvent) => step(qty + (ev.shiftKey ? 10 : 1)) }, '+')) : null),
          h('div', { class: 'f-stall-form-row' }, h('label', { class: 'f-dim' }, e.qty > 1 ? 'Price of one' : 'Price'), priceIn, gets, putBtn));
        if (focus) priceIn.focus();
      }
      sums();
    };

    const paintGoods = (s: ClientState) => {
      const m = s.myStall!;
      const typing = list.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement;
      if (typing) return; // repainted when the field is left
      replace(list, ...(m.goods.length ? m.goods.map((g) => {
        const d = ctx.item(g.entry.itemId);
        return h('div', { class: 'f-shop-row f-good' }, itemSlot(ctx, g.entry),
          h('div', { class: 'f-shop-main' }, h('div', { class: 'f-shop-name', style: { color: d ? RARITY_COLORS[d.rarity] : '' } }, d?.name ?? g.entry.itemId, g.entry.qty > 1 ? h('span', { class: 'f-dim' }, ` ×${g.entry.qty}`) : null)),
          numberInput({ value: g.price, title: 'Price for one', onDone: (n) => { if (n && n !== g.price) { ctx.sfx('coin'); ctx.store.send({ t: 'stallPrice', goodId: g.id, price: n }); } else queueMicrotask(() => paint(ctx.s())); } }),
          button(ctx, 'Take back', () => ctx.store.send({ t: 'stallTake', goodId: g.id }), { small: true, kind: 'ghost' }));
      }) : [emptyState('shop', 'The counter is empty', m.at ? 'Pick something from your bag below.' : undefined)]));
    };

    const paintSales = (s: ClientState) => {
      const m = s.myStall!;
      return h('div', { class: 'f-shop-list f-scroll f-stall-sales' }, ...(m.sales.length ? m.sales.map((x) => {
        const d = ctx.item(x.itemId);
        return h('div', { class: 'f-shop-row' }, itemSlot(ctx, { itemId: x.itemId, qty: x.qty, uid: `s${x.at}` }),
          h('div', { class: 'f-shop-main' }, h('div', { class: 'f-shop-name', style: { color: d ? RARITY_COLORS[d.rarity] : '' } }, d?.name ?? x.itemId), h('div', { class: 'f-dim f-stall-to' }, `to ${x.buyer}, ${ago(Date.now() - x.at)}`)),
          h('span', { class: 'f-stall-plus' }, '+', money(x.got)));
      }) : [emptyState('coin', 'No sales yet', 'Your shop also sells while you hunt or sleep.')]));
    };

    const paint = (s: ClientState) => {
      const m = s.myStall, me = s.me;
      if (!me) return;
      const plot = s.plot && s.map?.plots?.some((p) => p.id === s.plot) ? s.plot : null;
      const { primary, secondary } = me.genome.palette;
      const here = !!m?.at && m.at.mapId === s.map?.id;
      if (document.activeElement !== title && !(plot && title.value)) title.value = m?.title ?? '';
      const pic = safe(() => ctx.portrait(ctx.lookOf(me), 40), '');
      const open = !!m?.at;
      replace(top,
        h('div', { class: cx('f-stall-awning', !open && 'off'), style: { '--a': primary, '--b': secondary } }),
        h('div', { class: 'f-stall-head' }, pic ? h('img', { class: 'f-stall-pic', src: pic, alt: '' }) : null,
          h('div', { class: 'f-stall-who' },
            open || plot ? title : h('b', null, 'You have no plot right now'),
            h('div', { class: 'f-stall-sub' }, open ? [h('i', { class: 'f-online on' }), `Open in ${m!.at!.place}`, h('span', { class: 'f-dim', title: 'The town keeps this much of every sale' }, `tax ${Number(((m?.tax ?? 0) * 100).toFixed(1))}%`)] : plot ? 'This plot is free. It costs nothing.' : 'Goods wait safely in the storeroom.')),
          plot ? button(ctx, open ? 'Move here' : 'Open shop', openHere, { kind: 'gold', small: true, disabled: me.level < STALL_MIN_LEVEL, title: me.level < STALL_MIN_LEVEL ? `From level ${STALL_MIN_LEVEL}` : '' }) : null));

      if (!m || (!open && !m.goods.length && !m.sales.length)) {
        replace(main, plot ? h('div', { class: 'f-stall-note' }, me.level < STALL_MIN_LEVEL ? `Shops open at level ${STALL_MIN_LEVEL}.` : 'Your shop stays here and keeps selling while you hunt, and when you are not playing.')
          : emptyState('shop', 'No shop yet', `Walk to a free plot in a town and press ${keymap.label('up') || 'Up'}, or click it. Gildmarket has the most plots and half the tax.`));
        return;
      }
      const counter = `${m.goods.length} of ${m.slots}`;
      const tabs = h('div', { class: 'f-tabs' }, ...(['goods', 'sales'] as const).map((t) => h('button', { class: cx('f-tab', tab === t && 'on'), type: 'button', onclick: () => { tab = t; ctx.sfx('ui_click'); paint(ctx.s()); } }, t === 'goods' ? `Counter ${counter}` : 'Sold')));
      const foot = h('div', { class: 'f-shop-foot' }, h('span', { class: 'f-dim' }, 'Earned so far'), money(m.earned),
        open ? button(ctx, 'Close shop', () => { ctx.store.send({ t: 'stallClose' }); }, { small: true, kind: 'ghost', title: 'The goods come back to your bag' }) : null);
      if (tab === 'sales') { replace(main, tabs, paintSales(s), foot); return; }
      paintGoods(s);
      const bag = me.inventory.filter((e) => { const d = ctx.item(e.itemId); return d && !d.bound; });
      const at = pool.scrollTop;
      replace(pool, ...bag.map((e) => { const sl = itemSlot(ctx, e, { cls: cx(e.uid === pick && 'sel') }); sl.addEventListener('click', () => choose(e)); sl.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') choose(e); }); return sl; }));
      const parts: (Node | null)[] = [tabs, list,
        here ? sectionTitle('Your bag') : null,
        here ? (bag.length ? pool : h('div', { class: 'f-inv-hint' }, 'Nothing here can be sold')) : open ? h('div', { class: 'f-stall-note' }, `To add goods, go to ${m.at!.place}.`) : null,
        here && bag.length ? form : null, foot];
      // the form keeps its place in the page while typing
      const want = parts.filter((c) => c !== null);
      if (main.children.length !== want.length || want.some((c, i) => c !== main.children[i])) {
        const focus = document.activeElement as HTMLElement | null;
        const inside = !!focus && main.contains(focus);
        replace(main, ...parts);
        if (inside && document.contains(focus)) focus!.focus();
      }
      pool.scrollTop = at;
      if (here && bag.length) paintForm(s);
    };

    return {
      update(s, prev, force) {
        if (force) ctx.store.send({ t: 'stallMine' });
        if (force || s.myStall !== prev.myStall || s.plot !== prev.plot || s.map !== prev.map || s.me?.inventory !== prev.me?.inventory || s.me?.level !== prev.me?.level) paint(s);
        else if (s.stallHint !== prev.stallHint && s.myStall?.at && tab === 'goods') paintForm(s);
        if (prev.windows.stall && !s.windows.stall && s.plot) ctx.store.set({ plot: null });
      },
    };
  },
};

function ago(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
}

// ---------------------------------------------------------------------------

export const visitWindow: WinDef = {
  id: 'visit', title: 'Shop', glyph: 'shop', width: 250,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 125), y: Math.round(Math.max(20, vh / 2 - 130)) }),
  build(ctx, body, win) {
    const amounts = new Map<string, number>();
    const list = h('div', { class: 'f-shop-list f-scroll f-visit-list' });
    const top = h('div', { class: 'f-stall-top' });
    const purse = h('div', { class: 'f-shop-foot' });
    replace(body, h('div', { class: 'f-stall' }, top, list, purse));
    let owner = '';
    const paint = () => {
      const s = ctx.s(), v = s.stallView;
      if (!v) return;
      win.setTitle(v.title);
      if (owner !== v.ownerId) { owner = v.ownerId; amounts.clear(); }
      const pic = safe(() => ctx.portrait({ ...v.look, rank: v.rank }, 40), '');
      replace(top, h('div', { class: 'f-stall-awning', style: { '--a': v.look.palette.primary, '--b': v.look.palette.secondary } }),
        h('div', { class: 'f-stall-head' }, pic ? h('img', { class: 'f-stall-pic', src: pic, alt: '', style: { '--rc': RANK_COLORS[v.rank] } }) : null,
          h('div', { class: 'f-stall-who' }, h('b', null, nameSpan(v.owner, v.rank)), h('div', { class: 'f-stall-sub' }, `${v.goods.length} ${v.goods.length === 1 ? 'good' : 'goods'} on the counter`))));
      const at = list.scrollTop;
      replace(list, ...(v.goods.length ? v.goods.map((g) => goodRow(ctx, v.ownerId, g, amounts, paint)) : [emptyState('shop', 'Sold out', 'Come back later.')]));
      list.scrollTop = at;
      replace(purse, h('span', { class: 'f-dim' }, 'Your Glyph'), money(s.me?.glyph ?? 0));
    };
    return { update(s, prev, force) { if (force || s.stallView !== prev.stallView || s.me?.glyph !== prev.me?.glyph || s.me?.level !== prev.me?.level) paint(); } };
  },
};
