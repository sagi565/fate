// Quest log: list + details with objective progress and rewards.
import type { ClientState } from '../../contracts';
import type { QuestState } from '@fate/shared';
import { h, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { emptyState, money, button, sectionTitle } from '../core/widgets';
import { fmtNum, cap } from '../core/format';
import { glyphImg } from '../core/icons';
import type { WinDef } from './manager';

export const QUEST_KIND: Record<QuestState['kind'], { label: string; color: string; glyph: string }> = {
  name: { label: 'Name', color: '#ffd84a', glyph: 'crown' }, destiny: { label: 'Destiny', color: '#d04aff', glyph: 'star' },
  hidden: { label: 'Hidden', color: '#8a8f98', glyph: 'question' }, hunt: { label: 'Hunt', color: '#ff6a3d', glyph: 'skull' },
  bounty: { label: 'Bounty', color: '#e0435a', glyph: 'coin' }, daily: { label: 'Daily', color: '#57a8ff', glyph: 'hourglass' },
  party: { label: 'Party', color: '#6fd466', glyph: 'heart' },
};

export function questRewards(ctx: Ctx, q: QuestState): HTMLElement {
  return h('div', { class: 'f-q-rewards' },
    q.rewards.xp ? h('span', { class: 'f-rw xp' }, `${fmtNum(q.rewards.xp)} EXP`) : null,
    q.rewards.glyph ? h('span', { class: 'f-rw' }, money(q.rewards.glyph)) : null,
    q.rewards.fp ? h('span', { class: 'f-rw fp' }, `+${fmtNum(q.rewards.fp)} FP`) : null,
    ...(q.rewards.itemIds ?? []).map((id) => { const d = ctx.item(id); return h('span', { class: 'f-rw item' }, h('img', { src: ctx.itemIcon(id), alt: '' }), d?.name ?? id); }));
}

export function objectiveRow(o: QuestState['objectives'][number]): HTMLElement {
  const r = Math.min(1, o.have / Math.max(1, o.need));
  return h('div', { class: cx('f-q-obj', r >= 1 && 'done') },
    h('div', { class: 'f-q-obj-top' }, h('span', null, r >= 1 ? '✓ ' : '', o.label), h('b', null, `${o.have}/${o.need}`)),
    h('div', { class: 'f-q-obj-bar' }, h('i', { style: { '--r': r } })));
}

export const questsWindow: WinDef = {
  id: 'quests', title: 'Quests', glyph: 'scroll', key: 'L', width: 300,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 150 + 40), y: Math.round(Math.max(40, vh / 2 - 130)) }),
  build(ctx: Ctx, body) {
    let sel: string | null = null;
    const list = h('div', { class: 'f-q-list f-scroll' });
    const det = h('div', { class: 'f-q-det f-scroll' });
    body.append(h('div', { class: 'f-q' }, list, det));
    const render = (s: ClientState) => {
      const qs = s.quests.filter((q) => q.status !== 'turnedIn');
      if (!qs.length) { replace(list); replace(det, emptyState('scroll', 'No quests', 'Talk to people. Some quests find you.')); return; }
      if (!sel || !qs.some((q) => q.id === sel)) sel = qs[0].id;
      replace(list, ...qs.map((q) => {
        const k = QUEST_KIND[q.kind];
        return h('button', { class: cx('f-q-item', q.id === sel && 'on', `st-${q.status}`), type: 'button', style: { '--qc': k.color }, onclick: () => { sel = q.id; ctx.sfx('ui_click'); render(ctx.s()); } },
          glyphImg(k.glyph, k.color, 'f-glyph-sm'), h('span', { class: 'f-q-item-title' }, q.title), q.status === 'complete' ? h('i', { class: 'f-q-ready' }, '!') : null);
      }));
      const q = qs.find((x) => x.id === sel)!; const k = QUEST_KIND[q.kind];
      replace(det,
        h('div', { class: 'f-q-kind', style: { '--qc': k.color } }, `${k.label} Quest`, h('span', { class: 'f-q-status' }, cap(q.status))),
        h('div', { class: 'f-q-title' }, q.title),
        h('div', { class: 'f-q-desc' }, q.description),
        sectionTitle('Objectives'),
        ...q.objectives.map(objectiveRow),
        sectionTitle('Rewards'),
        questRewards(ctx, q),
        q.status === 'available' ? h('div', { class: 'f-q-act' }, button(ctx, 'Accept', () => ctx.store.send({ t: 'questAccept', questId: q.id }), { kind: 'gold', small: true })) : null,
        q.status === 'complete' && !q.giverNpcId ? h('div', { class: 'f-q-act' }, button(ctx, 'Turn in', () => ctx.store.send({ t: 'questTurnIn', questId: q.id }), { kind: 'gold', small: true })) : null);
    };
    return { update(s, prev, force) { if (force || s.quests !== prev.quests || s.itemDefs !== prev.itemDefs) render(s); } };
  },
};
