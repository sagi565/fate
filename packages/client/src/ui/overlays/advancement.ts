// ============================================================================
// Job advancement reveal: the new job (portrait, title, its attacks) → Advancement Review (category bars,
// performance vs thresholds) → the rank up/down moment → new skill cards one by one.
// ============================================================================
import type { ClientState } from '../../contracts';
import type { ReviewCategoryScore } from '@fate/shared';
import { ADVANCEMENT_LEVELS, REVIEW_THRESHOLDS } from '@fate/shared';
import { h, Scope, cx, setVar, replace } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button, rankLetter } from '../core/widgets';
import { RANK_COLORS, RANK_CLASS_NAME, RANK_GLOW } from '../core/format';
import { skillCard } from '../windows/skills';
import { createBackdrop } from '../screens/backdrop';
import { liveSkillIcon } from '../core/skillArt';

const CAT_LABEL: Record<ReviewCategoryScore['key'], string> = { quests: 'Quests', survival: 'Survival', clan: 'Clan', bosses: 'Bosses', pace: 'Pace', economy: 'Economy', pvp: 'PvP' };

export function createAdvancement(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const host = h('div', { class: 'f-adv-host' });
  let scope: Scope | null = null;

  const close = () => { ctx.sfx('ui_close'); ctx.store.set({ advancement: null }); };

  const open = (s: ClientState) => {
    scope?.dispose();
    const sc = (scope = new Scope());
    const adv = s.advancement!;
    const { job, review, newSkills } = adv;
    const prevTitle = s.me?.jobHistory[s.me.jobHistory.length - 1]?.title ?? (s.me?.job.index === job.index ? '' : s.me?.job.title) ?? '';
    const after = review.rankAfter;
    const bd = createBackdrop({ mountains: false, stars: 0.6, motes: 20, sky: ['#05040a', '#100c1e', '#1c1430'], mote: RANK_COLORS[after] });
    sc.add(() => bd.destroy());
    const th = REVIEW_THRESHOLDS[review.rankBefore];

    // ---- page 0: the job itself ----
    const me = s.me;
    const hero = me ? ctx.portrait(ctx.lookOf(me), 96) : '';
    const next0 = button(ctx, 'Continue', () => page1(), { kind: 'gold', key: 'Enter' });
    const page0el = h('div', { class: 'f-adv-p0' },
      h('div', { class: 'f-job-flash' }),
      h('div', { class: 'f-job-kicker' }, 'New job'),
      h('div', { class: 'f-job-hero' }, h('i', { class: 'f-job-rays' }), h('i', { class: 'f-job-ring' }), hero ? h('img', { src: hero, alt: '' }) : null),
      prevTitle ? h('div', { class: 'f-job-from' }, prevTitle) : null,
      h('div', { class: cx('f-job-title', job.title.length > 18 && 'long') }, job.title),
      h('div', { class: 'f-job-flavor' }, job.flavor),
      h('div', { class: 'f-job-gains' },
        h('div', { class: 'f-job-icons' }, newSkills.map((k, i) => { const c = liveSkillIcon('f-job-icon', k).el; c.style.setProperty('--i', String(i)); return c; })),
        h('div', { class: 'f-job-count' }, `+${newSkills.length} new skill${newSkills.length === 1 ? '' : 's'}`,
          h('span', null, `Job ${job.index + 1} of ${ADVANCEMENT_LEVELS.length}`))),
      h('div', { class: 'f-adv-foot' }, next0));

    // ---- page 1: title + review + rank moment ----
    const perfNum = h('div', { class: 'f-rev-num' }, '0');
    const perfFill = h('div', { class: 'f-rev-meter-fill' });
    const cats = review.categories.map((c) => {
      const fill = h('i');
      const pct = Math.round(c.weight <= 1 ? c.weight * 100 : c.weight);
      const row = h('div', { class: cx('f-rev-cat', c.neutral && 'neutral'), title: c.neutral ? 'Untried yet — not counted. It can shield you, never lift you.' : undefined },
        h('span', { class: 'f-rev-cat-k' }, CAT_LABEL[c.key]), h('span', { class: 'f-rev-cat-w' }, `${pct}%`),
        h('div', { class: 'f-rev-cat-bar' }, fill), h('b', { class: 'f-rev-cat-v' }, c.neutral ? '—' : String(Math.round(c.score))));
      return { row, fill, c };
    });
    const moment = h('div', { class: cx('f-rev-moment', `ch-${review.change}`), style: { '--ra': RANK_COLORS[after], '--rb': RANK_COLORS[review.rankBefore], '--rg': RANK_GLOW[after] } },
      h('div', { class: 'f-rev-moment-k' }, review.change === 'up' ? 'Rank up' : review.change === 'down' ? 'Rank down' : 'Rank holds'),
      h('div', { class: 'f-rev-moment-row' },
        rankLetter(review.rankBefore, 'before'),
        review.change !== 'none' ? h('span', { class: 'f-rev-arrow' }, review.change === 'up' ? '▲' : '▼') : null,
        review.change !== 'none' ? rankLetter(after, 'after') : null),
      h('div', { class: 'f-rev-moment-class' }, RANK_CLASS_NAME[after]),
      h('div', { class: 'f-rev-reason' }, review.reason));
    const next1 = button(ctx, 'See your new skills', () => page2(), { kind: 'gold', key: 'Enter', cls: 'f-adv-next' });
    const page1el = h('div', { class: 'f-adv-p1' },
      h('div', { class: 'f-adv-kicker' }, `Job Advancement · Lv ${job.level}`),
      h('div', { class: 'f-adv-titles' }, prevTitle ? h('span', { class: 'f-adv-old' }, prevTitle) : null, prevTitle ? h('span', { class: 'f-adv-to' }, '→') : null,
        h('span', { class: 'f-adv-new' }, ...job.title.split('').map((ch, i) => h('span', { style: { '--i': i } }, ch === ' ' ? '\u00a0' : ch)))),
      h('div', { class: 'f-adv-flavor' }, job.flavor),
      h('div', { class: 'f-adv-row' },
        h('div', { class: 'f-rev f-frame-panel' },
          h('div', { class: 'f-rev-head' }, h('span', null, 'Advancement Review'), perfNum),
          h('div', { class: 'f-rev-meter' }, perfFill,
            th.down !== null ? h('i', { class: 'mk down', style: { left: `${th.down}%` }, title: 'Demotion line' }) : null,
            th.up !== null ? h('i', { class: 'mk up', style: { left: `${th.up}%` }, title: 'Promotion line' }) : null),
          h('div', { class: 'f-rev-legend' }, th.down !== null ? h('span', { class: 'down' }, `▼ below ${th.down}`) : h('span'), th.up !== null ? h('span', { class: 'up' }, `▲ ${th.up}+`) : h('span', { class: 'f-dim' }, 'Summit')),
          h('div', { class: 'f-rev-cats' }, cats.map((c) => c.row))),
        moment),
      h('div', { class: 'f-adv-foot' }, next1));

    // ---- page 2: skills ----
    const cards = h('div', { class: cx('f-adv-cards', `n${newSkills.length}`) });
    const done = button(ctx, 'Continue your journey', close, { kind: 'gold', key: 'Enter' });
    const page2el = h('div', { class: 'f-adv-p2' },
      h('div', { class: 'f-adv-kicker' }, 'Forged from your name'),
      h('div', { class: 'f-adv-p2-title' }, `${newSkills.length} new skill${newSkills.length === 1 ? '' : 's'}`),
      cards, h('div', { class: 'f-adv-foot' }, done));

    const root = h('div', { class: cx('f-adv p0', `ch-${review.change}`), style: { '--ra': RANK_COLORS[after] } }, bd.el, h('div', { class: 'f-rv-vignette' }), page0el, page1el, page2el, h('div', { class: 'f-rv-skip' }, h('span', { class: 'f-key' }, 'Space'), ' skip'));
    replace(host, root);
    host.classList.add('on');

    // ---- timeline ----
    let pageNo = 0;
    ctx.sfx('boom');
    sc.timeout(() => { ctx.sfx('rank_reveal'); bd.burst('#ffe08a', 180, 160, 70, 120); bd.burst(RANK_COLORS[after], 120, 160, 70, 90); }, 450);
    sc.timeout(() => { root.classList.add('s-job'); next0.focus(); }, 1900);
    const steps: { at: number; run: () => void }[] = [];
    let t = 300;
    const at = (dt: number, run: () => void) => { t += dt; steps.push({ at: t, run }); };
    at(0, () => root.classList.add('s-title'));
    at(job.title.length * 45 + 700, () => root.classList.add('s-review'));
    cats.forEach((c, i) => at(i === 0 ? 500 : 260, () => { c.row.classList.add('on'); setVar(c.fill, '--r', c.c.neutral ? '1' : (c.c.score / 100).toFixed(3)); ctx.sfx('ui_click', 0.3); }));
    at(500, () => {
      root.classList.add('s-perf');
      setVar(perfFill, '--r', (review.performance / 100).toFixed(3));
      const start = performance.now();
      sc.raf((now) => { const k = Math.min(1, (now - start) / 900); perfNum.textContent = String(Math.round(review.performance * (1 - Math.pow(1 - k, 3)))); return k < 1; });
    });
    at(1300, () => {
      root.classList.add('s-moment');
      if (review.change === 'up') { ctx.sfx('rank_reveal'); bd.burst(RANK_COLORS[after], 200, 230, 110, 110); bd.burst('#ffffff', 60, 230, 110, 140); }
      else if (review.change === 'down') { ctx.sfx('thud'); bd.burst('#e0435a', 60, 230, 110, 40); }
      else ctx.sfx('chime', 0.6);
    });
    at(900, () => { root.classList.add('s-next'); next1.focus(); });
    let idx = 0; let t0 = 0;
    const page1 = () => {
      if (pageNo !== 0) return;
      pageNo = 1;
      root.classList.remove('p0');
      sc.raf((now) => { if (!t0) t0 = now; while (idx < steps.length && now - t0 >= steps[idx].at) steps[idx++].run(); return idx < steps.length; });
    };
    const skip1 = () => { root.classList.add('instant'); while (idx < steps.length) steps[idx++].run(); perfNum.textContent = String(Math.round(review.performance)); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('instant'))); };

    let cardTimers: number[] = [];
    const page2 = () => {
      if (pageNo === 2) return;
      pageNo = 2;
      skip1();
      root.classList.add('p2');
      ctx.sfx('ui_open');
      replace(cards);
      newSkills.forEach((sk, i) => {
        cardTimers.push(sc.timeout(() => {
          const c = skillCard(ctx, sk);
          c.classList.add('f-adv-card');
          cards.appendChild(c);
          ctx.sfx(sk.kind === 'ultimate' || sk.rarity === 'legendary' || sk.rarity === 'mythic' ? 'boom' : 'chime', 0.7);
        }, 500 + i * 650));
      });
      cardTimers.push(sc.timeout(() => { root.classList.add('s-done'); done.focus(); }, 600 + newSkills.length * 650));
    };
    const skip2 = () => { cardTimers.forEach(clearTimeout); cardTimers = []; replace(cards, ...newSkills.map((sk) => { const c = skillCard(ctx, sk); c.classList.add('f-adv-card', 'nodelay'); return c; })); root.classList.add('s-done'); done.focus(); };

    sc.listen(window, 'keydown', (e) => {
      e.stopPropagation();
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'Escape') { e.preventDefault(); if (pageNo === 0) { if (e.key === ' ') page1(); } else if (pageNo === 1) { if (idx < steps.length) skip1(); } else if (!root.classList.contains('s-done')) skip2(); else if (e.key === 'Escape') close(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (pageNo === 0) page1(); else if (pageNo === 1) { if (idx < steps.length) skip1(); else page2(); } else if (!root.classList.contains('s-done')) skip2(); else close(); }
    }, { capture: true });
  };

  return {
    el: host,
    update(s, prev) {
      if (s.advancement === prev.advancement) return;
      if (s.advancement) open(s);
      else { scope?.dispose(); scope = null; host.classList.remove('on'); replace(host); }
    },
    destroy() { scope?.dispose(); },
  };
}
