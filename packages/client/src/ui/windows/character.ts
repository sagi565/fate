// Character window: equipment paper-doll, identity, stat allocation and derived stats.
import type { ClientState } from '../../contracts';
import type { ItemSlot, Stats } from '@fate/shared';
import { RANK_STAT_BASE, RANK_DAMAGE_BASE } from '@fate/shared';
import { h, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { itemSlot, rankChip, identityChips, sectionTitle, itemTip, button } from '../core/widgets';
import { RANK_COLORS, SLOT_LABEL, fmtNum, pct } from '../core/format';
import { cardOf } from '../card/data';
import { shareButton } from '../card/window';
import type { WinDef } from './manager';

const STAT_INFO: Record<keyof Stats, { label: string; hint: string }> = {
  pow: { label: 'POW', hint: 'Physical attack and knockback.' },
  agi: { label: 'AGI', hint: 'Speed, crit chance and evasion.' },
  mnd: { label: 'MND', hint: 'Magic attack and max MP.' },
  vit: { label: 'VIT', hint: 'Max HP and defense.' },
  fte: { label: 'FTE', hint: 'Fate: luck, crit damage and drop fortune.' },
};
const SLOT_GLYPH: Record<ItemSlot, string> = { weapon: 'sword', armor: 'armor', helmet: 'helmet', gloves: 'gloves', boots: 'boots', accessory: 'gem' };

export const characterWindow: WinDef = {
  id: 'stats', title: 'Character', glyph: 'shield', key: 'J', width: 272,
  pos: (_vw, vh) => ({ x: 16, y: Math.round(Math.max(64, vh / 2 - 120)) }),
  build(ctx: Ctx, body) {
    const doll = h('div', { class: 'f-doll' });
    const right = h('div', { class: 'f-char-right' });
    body.append(h('div', { class: 'f-char' }, doll, right));

    const renderDoll = (s: ClientState) => {
      const me = s.me!;
      const pic = safe(() => ctx.portrait(ctx.lookOf(me), 64), '');
      const slot = (k: ItemSlot) => {
        const e = me.equipment[k] ?? null;
        const el = itemSlot(ctx, e, { placeholder: SLOT_GLYPH[k], cls: `f-doll-${k}` });
        if (e) {
          const d = ctx.item(e.itemId);
          if (d) (el as HTMLElement & { __tip?: () => Node }).__tip = () => itemTip(ctx, d, e, h('div', { class: 'f-tip-hint' }, 'Double-click to unequip'));
          el.addEventListener('dblclick', () => { ctx.sfx('ui_click'); ctx.store.send({ t: 'unequip', slot: k }); });
        } else (el as HTMLElement & { __tip?: () => Node }).__tip = () => h('div', { class: 'f-tipc f-tip-mini' }, `${SLOT_LABEL[k]} — empty`);
        return el;
      };
      replace(doll,
        h('div', { class: 'f-doll-col' }, slot('helmet'), slot('armor'), slot('gloves')),
        h('div', { class: 'f-doll-pic', style: { '--rc': RANK_COLORS[me.rank] } }, pic ? h('img', { src: pic, alt: '' }) : null, h('div', { class: 'f-doll-glow' })),
        h('div', { class: 'f-doll-col' }, slot('weapon'), slot('accessory'), slot('boots')),
        h('div', { class: 'f-doll-name', style: { '--rc': RANK_COLORS[me.rank] } }, me.genome.display),
        h('div', { class: 'f-doll-job' }, `Lv ${me.level} · ${me.job.title}`),
        h('div', { class: 'f-doll-chips' }, rankChip(me.rank), identityChips(me)),
        h('div', { class: 'f-doll-concept' }, `“${me.genome.concept}”`),
        shareButton(ctx, () => { const now = ctx.s().me; return now ? cardOf(now) : null; }, 'f-btn-sm f-fcard-open', 'Share'));
    };

    const renderRight = (s: ClientState) => {
      const me = s.me!; const d = me.derived;
      const rp = me.genome.rankPower / 100;
      const statRow = (k: keyof Stats) => h('div', { class: 'f-stat-row', tip: () => h('div', { class: 'f-tipc f-tip-mini' }, STAT_INFO[k].hint) },
        h('span', { class: 'f-stat-k' }, STAT_INFO[k].label), h('b', { class: 'f-stat-v' }, String(me.stats[k])),
        me.freeStatPoints > 0 ? h('button', {
          class: 'f-plus', type: 'button', title: `+1 ${STAT_INFO[k].label} (Shift: +5)`,
          onclick: (e: MouseEvent) => { ctx.sfx('ui_click'); ctx.store.send({ t: 'allocateStat', stat: k, amount: e.shiftKey ? Math.min(5, me.freeStatPoints) : 1 }); },
        }, '+') : h('span', { class: 'f-plus-ph' }));
      const dRow = (k: string, v: string, hi = false) => h('div', { class: cx('f-drv-row', hi && 'hi') }, h('span', null, k), h('b', null, v));
      replace(right,
        sectionTitle('Attributes', me.freeStatPoints > 0 ? h('span', { class: 'f-free-pts' }, `${me.freeStatPoints} free`) : null),
        h('div', { class: 'f-stats' }, (['pow', 'agi', 'mnd', 'vit', 'fte'] as (keyof Stats)[]).map(statRow)),
        me.freeStatPoints >= 5 ? h('div', { class: 'f-auto' }, button(ctx, 'Auto-assign', () => {
          const pick: keyof Stats = me.stats.pow >= me.stats.mnd ? (me.stats.agi > me.stats.pow ? 'agi' : 'pow') : 'mnd';
          ctx.store.send({ t: 'allocateStat', stat: pick, amount: me.freeStatPoints });
        }, { small: true })) : null,
        sectionTitle('Derived'),
        h('div', { class: 'f-drv' },
          dRow('Max HP', fmtNum(d.maxHp)), dRow('Max MP', fmtNum(d.maxMp)), dRow('ATK', fmtNum(d.atk), true), dRow('M.ATK', fmtNum(d.matk), true),
          dRow('DEF', fmtNum(d.def)), dRow('Crit', pct(d.critChance)), dRow('Crit DMG', `×${d.critMult.toFixed(2)}`), dRow('Speed', String(Math.round(d.moveSpeed))),
          dRow('Jump', String(Math.round(d.jumpPower))), dRow('Glyph', fmtNum(me.glyph))),
        sectionTitle('Rank'),
        h('div', { class: 'f-drv' },
          dRow('Stat mult', `×${(RANK_STAT_BASE[me.rank] + 0.2 * rp).toFixed(2)}`, true), dRow('Damage mult', `×${(RANK_DAMAGE_BASE[me.rank] + 0.05 * rp).toFixed(2)}`, true),
          dRow('Rank power', String(Math.round(me.genome.rankPower))), dRow('Born', `${me.genome.birthRank}-rank`)));
    };

    return {
      update(s, prev, force) {
        if (!s.me) return;
        if (force || s.me.equipment !== prev.me?.equipment || s.me.genome !== prev.me?.genome || s.me.rank !== prev.me?.rank || s.me.level !== prev.me?.level || s.me.job !== prev.me?.job) renderDoll(s);
        if (force || s.me.stats !== prev.me?.stats || s.me.derived !== prev.me?.derived || s.me.freeStatPoints !== prev.me?.freeStatPoints || s.me.glyph !== prev.me?.glyph || s.me.rank !== prev.me?.rank) renderRight(s);
      },
    };
  },
};
