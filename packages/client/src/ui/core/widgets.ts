// ============================================================================
// Shared building blocks: buttons, bars, chips, slots and rich tooltips.
// ============================================================================
import { GAME_NAME, itemFits, weaponKindOf } from '@fate/shared';
import type { ItemDef, InventoryEntry, Rank, SkillDef, Element, CharacterState } from '@fate/shared';
import { h, cx, setVar, text, type Child } from './dom';
import type { Ctx, UiSfx } from './ctx';
import {
  RANK_COLORS, RANK_CLASS_NAME, RARITY_COLORS, ELEMENT_COLORS, SLOT_LABEL, WARDROBE_LABEL, cap, componentLine, fmtNum, fmtSecs, elementLabel, archetypeLabel,
} from './format';
import { elementIcon, glyphImg } from './icons';
import { skillIcon } from './skillArt';

export interface BtnOpts { kind?: 'default' | 'gold' | 'danger' | 'ghost'; small?: boolean; key?: string; sfx?: UiSfx | null; disabled?: boolean; title?: string; cls?: string }

export function button(ctx: Ctx | null, label: Child, onClick: () => void, o: BtnOpts = {}): HTMLButtonElement {
  const b = h('button', {
    class: cx('f-btn', o.kind && o.kind !== 'default' && `f-btn-${o.kind}`, o.small && 'f-btn-sm', o.cls),
    type: 'button', disabled: !!o.disabled, title: o.title ?? '',
    onclick: () => { if (o.sfx !== null) ctx?.sfx(o.sfx ?? 'ui_click'); onClick(); },
  }, h('span', { class: 'f-btn-label' }, label), o.key ? h('span', { class: 'f-key' }, o.key) : null);
  return b;
}

export function closeX(ctx: Ctx, onClose: () => void): HTMLButtonElement {
  return h('button', { class: 'f-x', type: 'button', title: 'Close (Esc)', onclick: () => { ctx.sfx('ui_close'); onClose(); } }, 'x');
}

/** Resource bar with fill + delayed ghost layer. update(value,max) animates with transforms only. */
export interface Bar { el: HTMLElement; set(v: number, max: number, label?: string): void }
export function bar(kind: 'hp' | 'mp' | 'xp' | 'fp' | 'cast' | 'power' | 'neutral', o: { label?: boolean; tall?: boolean; cls?: string } = {}): Bar {
  const fill = h('div', { class: 'f-bar-fill' });
  const ghost = h('div', { class: 'f-bar-ghost' });
  const lbl = o.label === false ? null : h('div', { class: 'f-bar-text' });
  const el = h('div', { class: cx('f-bar', `f-bar-${kind}`, o.tall && 'f-bar-tall', o.cls) }, h('div', { class: 'f-bar-track' }, ghost, fill, h('div', { class: 'f-bar-shine' })), lbl);
  let last = -1;
  return {
    el,
    set(v, max, label) {
      const r = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
      if (r !== last) {
        const dropping = r < last;
        setVar(fill, '--r', r.toFixed(4));
        if (dropping) { ghost.classList.add('lag'); setVar(ghost, '--r', r.toFixed(4)); }
        else { ghost.classList.remove('lag'); setVar(ghost, '--r', r.toFixed(4)); }
        el.classList.toggle('low', kind === 'hp' && r < 0.25);
        last = r;
      }
      if (lbl) text(lbl, label ?? `${fmtNum(v)} / ${fmtNum(max)}`);
    },
  };
}

export function rankLetter(rank: Rank, cls = ''): HTMLElement {
  return h('span', { class: cx('f-rank-letter', `rk-${rank}`, cls) }, rank);
}

export function rankChip(rank: Rank, withName = true): HTMLElement {
  return h('span', { class: cx('f-chip', 'f-rank-chip', `rk-${rank}`), style: { '--rc': RANK_COLORS[rank] } }, h('b', null, rank), withName ? RANK_CLASS_NAME[rank] : null);
}

export function elementChip(e: Element | string): HTMLElement {
  return h('span', { class: 'f-chip f-el-chip', style: { '--ec': ELEMENT_COLORS[e as Element] ?? '#b8b2c4' } }, h('img', { class: 'f-glyph-sm', src: elementIcon(e), alt: '' }), elementLabel(e));
}

export function plainChip(label: Child, color?: string, cls?: string): HTMLElement {
  return h('span', { class: cx('f-chip', cls), style: color ? { '--cc': color } : undefined }, label);
}

export function nameSpan(name: string, rank?: Rank, staff?: boolean): HTMLElement {
  return h('span', { class: cx('f-name', rank && `rk-${rank}`), style: rank ? { '--rc': RANK_COLORS[rank] } : undefined },
    staff ? h('span', { class: 'f-staff', title: `Verified ${GAME_NAME} staff` }, '✓') : null, name);
}

export function glyphCoin(): HTMLElement { return glyphImg('coin', '#f2c94c', 'f-glyph-sm f-coin'); }
export function money(n: number): HTMLElement { return h('span', { class: 'f-money' }, glyphCoin(), fmtNum(n)); }

/** Item slot (inventory / equipment / shop / trade). */
export function itemSlot(ctx: Ctx, entry: InventoryEntry | null, o: { placeholder?: string; cls?: string; showQty?: boolean } = {}): HTMLElement {
  const def = entry ? ctx.item(entry.itemId) : undefined;
  const slot = h('div', { class: cx('f-slot', def && `rar-${def.rarity}`, o.cls), tabIndex: 0 });
  if (entry && def) {
    slot.appendChild(h('img', { class: 'f-slot-icon', src: ctx.itemIcon(entry.itemId), alt: def.name, draggable: false }));
    if (entry.qty > 1 && o.showQty !== false) slot.appendChild(h('span', { class: 'f-qty' }, String(entry.qty)));
    if (entry.enhance) slot.appendChild(h('span', { class: 'f-enh' }, `+${entry.enhance}`));
    (slot as HTMLElement & { __tip?: () => Node }).__tip = () => itemTip(ctx, def, entry);
  } else if (entry && !def) {
    slot.appendChild(h('span', { class: 'f-slot-unknown' }, '?'));
  } else if (o.placeholder) {
    slot.appendChild(glyphImg(o.placeholder, '#3d3753', 'f-slot-ph'));
  }
  return slot;
}

export function statLines(stats: ItemDef['stats']): HTMLElement[] {
  if (!stats) return [];
  const names: Record<string, string> = { pow: 'POW', agi: 'AGI', mnd: 'MND', vit: 'VIT', fte: 'FTE', atk: 'ATK', matk: 'M.ATK', def: 'DEF', hp: 'Max HP', mp: 'Max MP' };
  return Object.entries(stats).filter(([, v]) => v).map(([k, v]) => h('div', { class: 'f-tip-stat' }, h('span', null, names[k] ?? k.toUpperCase()), h('b', null, `${(v as number) > 0 ? '+' : ''}${v}`)));
}

export function itemTip(ctx: Ctx, def: ItemDef, entry?: InventoryEntry, extra?: Child): HTMLElement {
  const me = ctx.s().me;
  const lvlBad = me ? me.level < def.levelReq : false;
  const rankBad = me && def.rankReq ? rankBelow(me.rank, def.rankReq) : false;
  const kindLine = def.kind === 'equip' ? SLOT_LABEL[def.slot ?? ''] ?? 'Equipment' : def.look ? `Cosmetic, ${WARDROBE_LABEL[def.look.slot].toLowerCase()}` : cap(def.kind);
  return h('div', { class: 'f-tipc', style: { '--rar': RARITY_COLORS[def.rarity] } },
    h('div', { class: 'f-tip-head' },
      h('img', { class: 'f-tip-icon', src: ctx.itemIcon(def.id), alt: '' }),
      h('div', null,
        h('div', { class: 'f-tip-title' }, def.name, entry?.enhance ? h('span', { class: 'f-enh-t' }, ` +${entry.enhance}`) : null),
        h('div', { class: 'f-tip-sub' }, h('span', { class: 'f-rar-word' }, cap(def.rarity)), ` · ${kindLine}`))),
    h('div', { class: 'f-tip-rule' }),
    def.levelReq > 1 || def.rankReq ? h('div', { class: 'f-tip-req' },
      def.levelReq > 1 ? h('span', { class: cx(lvlBad && 'bad') }, `Lv ${def.levelReq}`) : null,
      def.rankReq ? h('span', { class: cx(rankBad && 'bad') }, ` Rank ${def.rankReq}+`) : null) : null,
    ...statLines(def.stats),
    def.effect?.hp ? h('div', { class: 'f-tip-stat' }, h('span', null, 'Restores HP'), h('b', null, `+${fmtNum(def.effect.hp)}`)) : null,
    def.effect?.mp ? h('div', { class: 'f-tip-stat' }, h('span', null, 'Restores MP'), h('b', null, `+${fmtNum(def.effect.mp)}`)) : null,
    def.effect?.buff ? h('div', { class: 'f-tip-stat' }, h('span', null, `+${def.effect.buff.pct}% ${def.effect.buff.stat}`), h('b', null, fmtSecs(def.effect.buff.durationMs))) : null,
    me && def.kind === 'equip' && (def.fit || weaponKindOf(def)) ? h('div', { class: cx('f-tip-fit', !itemFits(def, me.genome) && 'no') }, itemFits(def, me.genome) ? 'Made for a name like yours' : 'Made for another kind of name') : null,
    h('div', { class: 'f-tip-desc' }, def.description),
    h('div', { class: 'f-tip-foot' }, h('span', null, def.bound ? 'Soulbound' : entry && entry.qty > 1 ? `x${entry.qty}` : ''), money(def.price)),
    extra ?? null,
  );
}

export function rankBelow(a: Rank, b: Rank): boolean { return 'EDCBAS'.indexOf(a) < 'EDCBAS'.indexOf(b); }

export function skillTip(s: SkillDef, mpNow?: number): HTMLElement {
  return h('div', { class: 'f-tipc f-tip-skill', style: { '--rar': RARITY_COLORS[s.rarity] } },
    h('div', { class: 'f-tip-head' },
      h('img', { class: 'f-tip-icon', src: skillIcon(s), alt: '' }),
      h('div', null,
        h('div', { class: 'f-tip-title' }, s.name, h('span', { class: 'f-tip-lv' }, ` Lv ${s.level}`)),
        h('div', { class: 'f-tip-sub' }, h('span', { class: 'f-rar-word' }, cap(s.rarity)), ` · ${cap(s.kind)} · ${cap(s.tier)}`))),
    h('div', { class: 'f-tip-rule' }),
    h('div', { class: 'f-tip-desc' }, s.description),
    h('div', { class: 'f-tip-comps' }, s.components.map((c) => h('div', { class: 'f-tip-comp' }, h('i', { style: { '--ec': s.visual.primary } }), componentLine(c)))),
    s.kind !== 'passive' ? h('div', { class: 'f-tip-costs' },
      s.mpCost ? h('span', { class: cx('mp', mpNow !== undefined && mpNow < s.mpCost && 'bad') }, `${s.mpCost} MP`) : null,
      s.cooldownMs ? h('span', null, `CD ${fmtSecs(s.cooldownMs)}`) : h('span', { class: 'free' }, 'No cooldown'),
      s.castMs ? h('span', null, `Cast ${fmtSecs(s.castMs)}`) : null) : null,
    h('div', { class: 'f-tip-fantasy' }, `“${s.fantasy}”`),
  );
}

export function identityChips(c: Pick<CharacterState, 'genome'>): HTMLElement {
  return h('div', { class: 'f-chips' }, ...c.genome.elements.map((e) => elementChip(e)), plainChip(archetypeLabel(c.genome.archetype), '#d8d0ea', 'f-arch-chip'));
}

export function emptyState(glyph: string, title: string, sub?: string): HTMLElement {
  return h('div', { class: 'f-empty' }, glyphImg(glyph, '#4a4362', 'f-empty-glyph'), h('div', { class: 'f-empty-title' }, title), sub ? h('div', { class: 'f-empty-sub' }, sub) : null);
}

export function sectionTitle(label: Child, right?: Child): HTMLElement {
  return h('div', { class: 'f-sec' }, h('span', { class: 'f-sec-label' }, label), h('span', { class: 'f-sec-line' }), right ?? null);
}
