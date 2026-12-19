// ============================================================================
// NPC dialog (typewriter) with Shop (buy / sell, rank discount & market tax),
// Quests and Job Advancement entry points.
// ============================================================================
import type { ClientState } from '../../contracts';
import type { NpcDef } from '@fate/shared';
import { RANK_SHOP_DISCOUNT, RANK_MARKET_TAX } from '@fate/shared';
import { h, Scope, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { DEFAULT_APPEARANCE, DEFAULT_PALETTE, safe } from '../core/ctx';
import { button, money, itemSlot, emptyState, rankBelow } from '../core/widgets';
import { RARITY_COLORS, RANK_CLASS_NAME, RANK_COLORS, fmtNum } from '../core/format';
import { sellValue } from '../windows/inventory';
import { QUEST_KIND, objectiveRow, questRewards } from '../windows/quests';
import { glyphImg } from '../core/icons';

type View = 'talk' | 'shop' | 'quests';

export function createDialog(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const el = h('div', { class: 'f-dialog-wrap' });
  let view: View = 'talk';
  let line = 0; let shown = 0; let typing = 0; let shopTab: 'buy' | 'sell' = 'buy';
  const qty = new Map<string, number>();
  let current: ClientState['dialog'] = null;

  const close = () => { ctx.sfx('ui_close'); ctx.store.set({ dialog: null }); };
  ctx.closers.push({ p: 50, fn: () => { if (!ctx.s().dialog) return false; if (view !== 'talk') { view = 'talk'; render(ctx.s()); ctx.sfx('ui_close'); return true; } close(); return true; } });

  const npcOf = (s: ClientState): NpcDef | undefined => s.map?.npcs.find((n) => n.id === s.dialog?.npcId);

  const textEl = h('div', { class: 'f-dlg-text' });
  const more = h('div', { class: 'f-dlg-more' }, '▼');
  const startLine = () => {
    const d = ctx.s().dialog; if (!d) return;
    const str = d.lines[line] ?? '';
    clearInterval(typing); shown = 0; textEl.textContent = ''; more.classList.remove('on');
    // time-based, so a busy frame never slows the reading speed (~45 chars/s)
    const t0 = performance.now();
    typing = window.setInterval(() => {
      const next = Math.min(str.length, Math.max(shown + 1, Math.floor((performance.now() - t0) / 22)));
      if (Math.floor(next / 3) > Math.floor(shown / 3)) ctx.sfx('ui_click', 0.08);
      shown = next; textEl.textContent = str.slice(0, shown);
      if (shown >= str.length) { clearInterval(typing); more.classList.add('on'); renderOptions(); }
    }, 22);
  };
  scope.add(() => clearInterval(typing));
  const advance = () => {
    const d = ctx.s().dialog; if (!d || view !== 'talk') return;
    const str = d.lines[line] ?? '';
    if (shown < str.length) { clearInterval(typing); shown = str.length; textEl.textContent = str; more.classList.add('on'); renderOptions(); return; }
    if (line < d.lines.length - 1) { line++; ctx.sfx('ui_click', 0.3); startLine(); }
  };

  const opts = h('div', { class: 'f-dlg-opts' });
  const renderOptions = () => {
    const d = ctx.s().dialog; if (!d) return;
    const last = line >= d.lines.length - 1 && shown >= (d.lines[line] ?? '').length;
    const list: HTMLElement[] = [];
    let n = 1;
    const opt = (label: string, glyph: string, color: string, fn: () => void, cls = '') => {
      const k = String(n++);
      const b = h('button', { class: cx('f-dlg-opt', cls), type: 'button', dataset: { k }, onclick: () => { ctx.sfx('ui_click'); fn(); } }, h('span', { class: 'f-key' }, k), glyphImg(glyph, color, 'f-glyph-sm'), label);
      list.push(b);
    };
    if (last) {
      if (d.canAdvance) opt('I am ready to advance', 'star', '#ffd84a', () => { ctx.store.send({ t: 'advanceJob' }); ctx.store.set({ dialog: null }); }, 'gold');
      if (d.shop?.length) opt('Show me your wares', 'coin', '#f2c94c', () => { view = 'shop'; render(ctx.s()); });
      if (d.quests?.length) opt(`Any work for me? (${d.quests.length})`, 'scroll', '#d8c08a', () => { view = 'quests'; render(ctx.s()); });
      opt('Goodbye', 'moon', '#a69fb5', close);
    }
    replace(opts, ...list);
  };

  // ---------- shop ----------
  const renderShop = (s: ClientState, body: HTMLElement) => {
    const d = s.dialog!; const me = s.me!;
    const disc = RANK_SHOP_DISCOUNT[me.rank]; const tax = RANK_MARKET_TAX[me.rank];
    const tabs = h('div', { class: 'f-tabs' },
      h('button', { class: cx('f-tab', shopTab === 'buy' && 'on'), type: 'button', onclick: () => { shopTab = 'buy'; render(ctx.s()); } }, 'Buy'),
      h('button', { class: cx('f-tab', shopTab === 'sell' && 'on'), type: 'button', onclick: () => { shopTab = 'sell'; render(ctx.s()); } }, 'Sell'));
    const perk = h('div', { class: 'f-shop-perk', style: { '--rc': RANK_COLORS[me.rank] } },
      shopTab === 'buy'
        ? (disc > 0 ? h('span', null, `${RANK_CLASS_NAME[me.rank]} discount `, h('b', null, `−${Math.round(disc * 100)}%`)) : h('span', { class: 'f-dim' }, 'No rank discount'))
        : h('span', null, `Market tax `, h('b', { class: 'tax' }, `${Math.round(tax * 100)}%`), h('span', { class: 'f-dim' }, ` (${me.rank}-rank)`)));
    let rows: HTMLElement[];
    if (shopTab === 'buy') {
      rows = (d.shop ?? []).map(({ itemId, price }) => {
        const def = ctx.item(itemId);
        const base = def?.price ?? price;
        const q = qty.get(itemId) ?? 1;
        const total = price * q;
        const afford = me.glyph >= total;
        const locked = !!def && (me.level < def.levelReq || (def.rankReq ? rankBelow(me.rank, def.rankReq) : false));
        const step = (dlt: number) => { qty.set(itemId, Math.max(1, Math.min(def?.stack ?? 1, q + dlt))); render(ctx.s()); };
        return h('div', { class: cx('f-shop-row', locked && 'locked') },
          itemSlot(ctx, { itemId, qty: 1, uid: itemId }),
          h('div', { class: 'f-shop-main' },
            h('div', { class: 'f-shop-name', style: { color: def ? RARITY_COLORS[def.rarity] : '' } }, def?.name ?? itemId),
            h('div', { class: 'f-shop-price' }, base > price ? h('s', null, fmtNum(base)) : null, money(price),
              def && def.levelReq > 1 ? h('span', { class: cx('f-shop-req', me.level < def.levelReq && 'bad') }, `Lv ${def.levelReq}`) : null,
              def?.rankReq ? h('span', { class: cx('f-shop-req', rankBelow(me.rank, def.rankReq) && 'bad') }, `${def.rankReq}+`) : null)),
          (def?.stack ?? 1) > 1 ? h('div', { class: 'f-qty-step' }, h('button', { type: 'button', onclick: () => step(-1) }, '−'), h('span', null, String(q)), h('button', { type: 'button', onclick: (e: MouseEvent) => step(e.shiftKey ? 10 : 1) }, '+')) : h('div', { class: 'f-qty-step ph' }),
          button(ctx, 'Buy', () => { ctx.sfx('coin'); ctx.store.send({ t: 'shopBuy', npcId: d.npcId, itemId, qty: q }); }, { small: true, kind: 'gold', disabled: !afford || locked, sfx: null }));
      });
    } else {
      const inv = me.inventory.filter((e) => { const df = ctx.item(e.itemId); return df && !df.bound; });
      rows = inv.length ? inv.map((e) => {
        const def = ctx.item(e.itemId)!;
        const v = sellValue(def.price, tax);
        return h('div', { class: 'f-shop-row' },
          itemSlot(ctx, e),
          h('div', { class: 'f-shop-main' }, h('div', { class: 'f-shop-name', style: { color: RARITY_COLORS[def.rarity] } }, def.name, e.qty > 1 ? h('span', { class: 'f-dim' }, ` ×${e.qty}`) : null),
            h('div', { class: 'f-shop-price' }, money(v), h('span', { class: 'f-dim' }, ' each'))),
          button(ctx, e.qty > 1 ? 'Sell 1' : 'Sell', () => { ctx.sfx('coin'); ctx.store.send({ t: 'shopSell', uid: e.uid, qty: 1 }); }, { small: true, sfx: null }),
          e.qty > 1 ? button(ctx, 'All', () => { ctx.sfx('coin'); ctx.store.send({ t: 'shopSell', uid: e.uid, qty: e.qty }); }, { small: true, sfx: null }) : null);
      }) : [emptyState('bag', 'Nothing to sell')];
    }
    replace(body, h('div', { class: 'f-shop-top' }, tabs, perk), h('div', { class: 'f-shop-list f-scroll' }, ...rows),
      h('div', { class: 'f-shop-foot' }, h('span', { class: 'f-dim' }, 'Your Glyph'), money(me.glyph), button(ctx, 'Back', () => { view = 'talk'; render(ctx.s()); }, { small: true, kind: 'ghost', key: 'Esc' })));
  };

  const renderQuests = (s: ClientState, body: HTMLElement) => {
    const d = s.dialog!;
    replace(body, h('div', { class: 'f-dq-list f-scroll' }, ...(d.quests ?? []).map((q) => {
      const k = QUEST_KIND[q.kind];
      return h('div', { class: 'f-dq', style: { '--qc': k.color } },
        h('div', { class: 'f-dq-head' }, glyphImg(k.glyph, k.color, 'f-glyph-sm'), h('b', null, q.title), h('span', { class: 'f-q-kindtag' }, k.label)),
        h('div', { class: 'f-q-desc' }, q.description),
        ...q.objectives.map(objectiveRow), questRewards(ctx, q),
        h('div', { class: 'f-q-act' },
          q.status === 'available' ? button(ctx, 'Accept', () => ctx.store.send({ t: 'questAccept', questId: q.id }), { kind: 'gold', small: true }) : null,
          q.status === 'complete' ? button(ctx, 'Turn in', () => ctx.store.send({ t: 'questTurnIn', questId: q.id }), { kind: 'gold', small: true }) : null,
          q.status === 'active' ? h('span', { class: 'f-dim' }, 'In progress') : null));
    })), h('div', { class: 'f-shop-foot' }, h('span'), button(ctx, 'Back', () => { view = 'talk'; render(ctx.s()); }, { small: true, kind: 'ghost', key: 'Esc' })));
  };

  const render = (s: ClientState) => {
    const d = s.dialog;
    if (!d) { el.classList.remove('on'); replace(el); return; }
    const npc = npcOf(s);
    const look = { appearance: { ...DEFAULT_APPEARANCE, ...(npc?.look ?? {}) }, palette: { ...DEFAULT_PALETTE, ...(npc?.look.palette ?? {}) }, elements: ['none'], rank: 'C' as const, rankPower: 50 };
    const pic = safe(() => ctx.portrait(look, 64), '');
    const role = npc?.role ? npc.role[0].toUpperCase() + npc.role.slice(1) : '';
    const panelBody = h('div', { class: 'f-dlg-body' });
    if (view === 'talk') panelBody.append(textEl, more, opts);
    else if (view === 'shop') renderShop(s, panelBody);
    else renderQuests(s, panelBody);
    replace(el, h('div', { class: cx('f-dlg f-frame-panel', `v-${view}`) },
      h('div', { class: 'f-dlg-portrait' }, pic ? h('img', { src: pic, alt: '' }) : null),
      h('div', { class: 'f-dlg-main' },
        h('div', { class: 'f-dlg-name' }, d.name, role ? h('span', { class: 'f-dlg-role' }, role) : null, h('button', { class: 'f-x', type: 'button', onclick: close }, 'x')),
        panelBody)));
    el.classList.add('on');
    if (view === 'talk') renderOptions();
  };

  el.addEventListener('click', (e) => { if (view === 'talk' && (e.target as HTMLElement).closest('.f-dlg-body') && !(e.target as HTMLElement).closest('button')) advance(); });
  scope.listen(window, 'keydown', (e) => {
    if (!ctx.s().dialog || e.repeat) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    // stopPropagation: Space must page the dialog, not also make the hero jump
    if (view === 'talk' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); advance(); }
    else if (view === 'talk' && /^[1-9]$/.test(e.key)) {
      const b = opts.querySelector<HTMLButtonElement>(`[data-k="${e.key}"]`);
      if (b) { e.preventDefault(); e.stopPropagation(); b.click(); }
    }
  }, { capture: true });

  return {
    el,
    update(s, prev) {
      if (s.dialog !== prev.dialog) {
        const fresh = !!s.dialog && (!current || current.npcId !== s.dialog.npcId || current.lines !== s.dialog.lines);
        current = s.dialog;
        if (fresh) { view = 'talk'; line = 0; shopTab = 'buy'; render(s); startLine(); ctx.sfx('ui_open'); return; }
        render(s);
        if (s.dialog && view === 'talk') { textEl.textContent = (s.dialog.lines[line] ?? '').slice(0, shown); }
        return;
      }
      if (s.dialog && view !== 'talk' && (s.me?.inventory !== prev.me?.inventory || s.me?.glyph !== prev.me?.glyph)) render(s);
    },
    destroy: () => scope.dispose(),
  };
}
