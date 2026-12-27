// The market board: every good of every players' shop, with search and filters.
import { MARKET_PAGE, type MarketQuery, type MarketSlot, type MarketSort } from '@fate/shared';
import { h, replace, cx, Scope } from '../core/dom';
import { button, emptyState, money, nameSpan } from '../core/widgets';
import { goodRow } from './stall';
import type { WinDef } from './manager';

const SLOTS: [MarketSlot | null, string][] = [[null, 'All'], ['weapon', 'Weapons'], ['helmet', 'Helmets'], ['armor', 'Armor'], ['gloves', 'Gloves'], ['boots', 'Boots'], ['accessory', 'Accessories'], ['look', 'Looks'], ['use', 'Potions'], ['etc', 'Other']];
const SORTS: [MarketSort, string][] = [['new', 'Newest'], ['cheap', 'Cheapest'], ['dear', 'Priciest'], ['level', 'Highest level']];

export const marketWindow: WinDef = {
  id: 'market', title: 'Market', glyph: 'coin', width: 400,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 200), y: Math.round(Math.max(14, vh / 2 - 160)) }),
  build(ctx, body) {
    const scope = new Scope();
    const amounts = new Map<string, number>();
    const q: MarketQuery = { slot: null, mine: false, sort: 'new', page: 0, text: '' };
    const ask = () => ctx.store.send({ t: 'market', query: { ...q } });
    const change = (p: Partial<MarketQuery>) => { Object.assign(q, { page: 0 }, p); ctx.sfx('ui_click'); filters(); ask(); };

    let wait = 0;
    const search = h('input', { class: 'f-input f-market-search', type: 'text', maxLength: 40, placeholder: 'Search an item or a shopkeeper', 'aria-label': 'Search the market' });
    search.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter') search.blur(); });
    search.addEventListener('input', () => { clearTimeout(wait); wait = window.setTimeout(() => { q.text = search.value; q.page = 0; ask(); }, 220); });
    scope.add(() => clearTimeout(wait));

    const slots = h('div', { class: 'f-tabs f-market-slots' });
    const tools = h('div', { class: 'f-market-tools' });
    const list = h('div', { class: 'f-market-list f-scroll' });
    const foot = h('div', { class: 'f-shop-foot f-market-foot' });
    const note = h('div', { class: 'f-stall-note' }, 'You can look from anywhere. To buy, go to the shop itself, or to Gildmarket and buy from here.');
    const mineBox = h('button', { type: 'button', class: 'f-market-mine', 'aria-pressed': 'false', onclick: () => change({ mine: !q.mine }) }, h('i'), 'Fits me now');
    const sorts = h('div', { class: 'f-tabs' });
    replace(tools, search, mineBox, sorts);
    replace(body, h('div', { class: 'f-stall' }, tools, slots, note, list, foot));

    const filters = () => {
      replace(slots, ...SLOTS.map(([id, label]) => h('button', { class: cx('f-tab', q.slot === id && 'on'), type: 'button', onclick: () => change({ slot: id }) }, label)));
      replace(sorts, ...SORTS.map(([id, label]) => h('button', { class: cx('f-tab', q.sort === id && 'on'), type: 'button', onclick: () => change({ sort: id }) }, label)));
      mineBox.classList.toggle('on', !!q.mine); mineBox.setAttribute('aria-pressed', String(!!q.mine));
    };
    const paint = () => {
      const s = ctx.s(), m = s.market;
      const here = m?.here ?? true;
      note.style.display = here ? 'none' : '';
      const at = list.scrollTop;
      if (!m) replace(list, h('div', { class: 'f-inv-hint' }, 'Opening the ledger…'));
      else if (!m.rows.length) replace(list, m.shops === 0 ? emptyState('shop', 'No shop is open right now', 'Be the first: stand on a free plot in any town.') : emptyState('question', 'Nothing like that on sale', q.mine ? 'Nobody sells something for your name right now.' : 'Try another word or shelf.'));
      else replace(list, ...m.rows.map((r) => goodRow(ctx, r.ownerId, r.good, amounts, paint, {
        sub: h('div', { class: 'f-market-at' }, nameSpan(r.owner, r.rank), ` in ${r.place}`),
        ...(here ? {} : { blocked: `Buy it at ${r.owner}'s shop in ${r.place}, or in Gildmarket` }),
      })));
      list.scrollTop = at;
      const pages = Math.max(1, Math.ceil((m?.total ?? 0) / MARKET_PAGE)), page = m?.query.page ?? 0;
      const turn = (d: number) => { q.page = page + d; ctx.sfx('ui_click'); list.scrollTop = 0; ask(); };
      replace(foot, h('span', { class: 'f-dim' }, 'Your Glyph'), money(s.me?.glyph ?? 0),
        pages > 1 ? h('div', { class: 'f-market-pages' }, button(ctx, 'Back', () => turn(-1), { small: true, kind: 'ghost', disabled: page <= 0, sfx: null }), h('span', null, `${page + 1} of ${pages}`), button(ctx, 'Next', () => turn(1), { small: true, kind: 'ghost', disabled: page >= pages - 1, sfx: null }))
          : h('span', { class: 'f-dim' }, m ? `${m.total} on sale in ${m.shops} ${m.shops === 1 ? 'shop' : 'shops'}` : ''));
    };
    filters();
    return {
      update(s, prev, force) {
        if (force || s.map !== prev.map) ask();
        if (force || s.market !== prev.market || s.me?.glyph !== prev.me?.glyph || s.me?.level !== prev.me?.level) paint();
      },
      destroy: () => scope.dispose(),
    };
  },
};
