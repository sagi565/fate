// Player info card (from playerInfo): portrait, rank, job, identity + social actions.
import type { ClientState } from '../../contracts';
import { h, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { button, elementChip, plainChip, nameSpan } from '../core/widgets';
import { RANK_COLORS, RANK_CLASS_NAME, archetypeLabel } from '../core/format';
import { glyphImg } from '../core/icons';
import { CHAT_PREFILL } from './chat';

export function createPlayerCard(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const el = h('div', { class: 'f-pcard-wrap' });
  const close = () => { ctx.sfx('ui_close'); ctx.store.set({ targetInfo: null }); };
  ctx.closers.push({ p: 30, fn: () => { if (!ctx.s().targetInfo) return false; close(); return true; } });
  const render = (s: ClientState) => {
    const t = s.targetInfo;
    if (!t) { el.classList.remove('on'); replace(el); return; }
    const look = ctx.lookFromGenome(t.genome, t.rank, t.rankPower);
    const pic = safe(() => ctx.portrait(look, 96), '');
    const act = (label: string, glyph: string, fn: () => void, cls = '') => h('button', { class: cx('f-pcard-act', cls), type: 'button', onclick: () => { ctx.sfx('ui_click'); fn(); } }, glyphImg(glyph, '#d8d0ea', 'f-glyph-sm'), label);
    const name = t.name;
    // only a Sovereign holds court, for lower ranks who are not in it yet
    const callable = s.me?.rank === 'S' && t.rank !== 'S' && !s.court?.members.some((m) => m.id === t.id);
    replace(el, h('div', { class: cx('f-pcard f-frame-rank', `rk-${t.rank}`), style: { '--rc': RANK_COLORS[t.rank], '--frame': `var(--fr-rank-${t.rank})` } },
      h('button', { class: 'f-x f-pcard-x', type: 'button', onclick: close }, 'x'),
      h('div', { class: 'f-pcard-top' },
        h('div', { class: 'f-pcard-pic' }, pic ? h('img', { src: pic, alt: '' }) : null),
        h('div', { class: 'f-pcard-id' },
          h('div', { class: 'f-pcard-name' }, nameSpan(t.genome.display || name, t.rank, ctx.staff.has(name))),
          h('div', { class: 'f-pcard-rank' }, h('img', { class: 'f-pcard-badge', src: ctx.rankBadge(t.rank, 16), alt: '' }), h('b', null, RANK_CLASS_NAME[t.rank]), h('span', { class: 'f-dim' }, ` · power ${Math.round(t.rankPower)}`)),
          h('div', { class: 'f-pcard-job' }, `Lv ${t.level} · ${t.jobTitle}`),
          t.clan ? h('div', { class: 'f-pcard-clan' }, glyphImg('shield', '#7fc8ff', 'f-glyph-sm'), t.clan) : null)),
      h('div', { class: 'f-chips' }, ...t.genome.elements.map((e) => elementChip(e)), plainChip(archetypeLabel(t.genome.archetype), '#d8d0ea', 'f-arch-chip')),
      h('div', { class: 'f-pcard-acts' },
        act('Whisper', 'scroll', () => { ctx.root.dispatchEvent(new CustomEvent(CHAT_PREFILL, { detail: { whisper: name } })); ctx.store.set({ targetInfo: null }); }),
        act('Party', 'heart', () => ctx.store.send({ t: 'partyInvite', targetName: name })),
        act('Trade', 'coin', () => ctx.store.send({ t: 'tradeRequest', targetName: name })),
        act('Duel', 'sword', () => ctx.store.send({ t: 'duelRequest', targetName: name })),
        s.clan ? act('Clan', 'crown', () => ctx.store.send({ t: 'clanInvite', targetName: name })) : null,
        callable ? act('Call to court', 'helmet', () => ctx.store.send({ t: 'courtInvite', targetName: name }), 'f-court-call') : null)));
    el.classList.add('on');
    void button;
  };
  return { el, update(s, prev) { if (s.targetInfo !== prev.targetInfo || (s.targetInfo && (s.court !== prev.court || s.me?.rank !== prev.me?.rank))) render(s); }, destroy() { /* none */ } };
}
