// Skills window: forged skill cards per job, with fantasy text, rarity, kind and effect summary.
import type { ClientState } from '../../contracts';
import type { SkillDef } from '@fate/shared';
import { RANK_ACTIVE_SLOTS, RANK_ULTIMATES } from '@fate/shared';
import { h, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { elementChip, plainChip, emptyState, skillTip } from '../core/widgets';
import { RARITY_COLORS, cap, componentLine, COMPONENT_LABEL, fmtSecs } from '../core/format';
import { liveSkillIcon, skillIcon } from '../core/skillArt';
import { beginDrag } from '../core/drag';
import type { WinDef } from './manager';

export function skillCard(ctx: Ctx | null, s: SkillDef, o: { draggable?: boolean; compact?: boolean } = {}): HTMLElement {
  const icon = liveSkillIcon('f-sk-icon', s).el;
  const card = h('div', { class: cx('f-sk', `rar-${s.rarity}`, `kind-${s.kind}`, o.compact && 'compact'), style: { '--rar': RARITY_COLORS[s.rarity], '--sc': s.visual.primary, '--sg': s.visual.glow } },
    h('div', { class: 'f-sk-top' },
      h('div', { class: 'f-sk-iconwrap', tip: () => skillTip(s, ctx?.s().me?.mp) }, icon, s.kind === 'ultimate' ? h('span', { class: 'f-sk-ult' }, 'ULT') : null),
      h('div', { class: 'f-sk-head' },
        h('div', { class: 'f-sk-name' }, s.name),
        h('div', { class: 'f-sk-tags' }, h('span', { class: 'f-sk-rar' }, cap(s.rarity)), h('span', { class: 'f-sk-kind' }, cap(s.kind)), h('span', { class: 'f-sk-lv' }, `Lv ${s.level}`)))),
    h('div', { class: 'f-sk-desc' }, s.description),
    h('div', { class: 'f-sk-comps' }, s.components.map((c) => h('div', { class: 'f-sk-comp' }, h('b', null, COMPONENT_LABEL[c.type]), h('span', null, componentLine(c))))),
    h('div', { class: 'f-sk-foot' },
      elementChip(s.element),
      s.kind === 'passive' ? plainChip('Always on', '#9be8ff') : s.mpCost ? h('span', { class: 'f-sk-cost' }, h('i', { class: 'mp' }), `${s.mpCost}`) : null,
      s.kind !== 'passive' && !s.cooldownMs ? plainChip('No cooldown', '#a8f0a0') : s.kind !== 'passive' ? h('span', { class: 'f-sk-cost' }, h('i', { class: 'cd' }), fmtSecs(s.cooldownMs)) : null),
    o.compact ? null : h('div', { class: 'f-sk-fantasy' }, `“${s.fantasy}”`),
  );
  if (o.draggable && ctx && s.kind !== 'passive') {
    card.classList.add('draggable');
    icon.parentElement!.addEventListener('pointerdown', (e) => beginDrag(e, { kind: 'skill', ref: s.id }, skillIcon(s)));
  }
  return card;
}

export const skillsWindow: WinDef = {
  id: 'skills', title: 'Skills', glyph: 'book', key: 'K', width: 312,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 156), y: Math.round(Math.max(40, vh / 2 - 150)) }),
  build(ctx: Ctx, body) {
    let job = -1;
    const tabs = h('div', { class: 'f-tabs' });
    const meta = h('div', { class: 'f-sk-meta' });
    const list = h('div', { class: 'f-sk-list f-scroll' });
    body.append(tabs, meta, list);
    const render = (s: ClientState) => {
      const me = s.me; if (!me) return;
      const jobs = [...me.jobHistory, me.job].filter((j, i, a) => a.findIndex((x) => x.index === j.index) === i).sort((a, b) => a.index - b.index);
      if (job < 0 || !jobs.some((j) => j.index === job)) job = me.job.index;
      replace(tabs, ...jobs.map((j) => h('button', { class: cx('f-tab', j.index === job && 'on'), type: 'button', title: j.title, onclick: () => { job = j.index; ctx.sfx('ui_click'); render(ctx.s()); } }, j.index === 0 ? 'Novice' : `Job ${j.index}`)));
      const cur = jobs.find((j) => j.index === job);
      const skills = me.skills.filter((k) => k.jobIndex === job);
      const actives = me.skills.filter((k) => k.kind !== 'passive').length;
      const ults = me.skills.filter((k) => k.kind === 'ultimate').length;
      replace(meta,
        h('div', { class: 'f-sk-job' }, h('b', null, cur?.title ?? ''), cur?.flavor ? h('span', null, cur.flavor) : null),
        h('div', { class: 'f-sk-slots' }, h('span', null, `Active ${actives}/${RANK_ACTIVE_SLOTS[me.rank]}`), h('span', null, `Ultimate ${ults}/${RANK_ULTIMATES[me.rank]}`)));
      replace(list, skills.length ? skills.map((k) => skillCard(ctx, k, { draggable: true })) : emptyState('book', 'No skills forged yet', 'Your next job advancement will forge them from your name.'));
    };
    return { update(s, prev, force) { if (force || s.me?.skills !== prev.me?.skills || s.me?.job !== prev.me?.job) render(s); } };
  },
};
