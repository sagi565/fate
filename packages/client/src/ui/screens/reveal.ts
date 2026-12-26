// ============================================================================
// Rank reveal ceremony — the moment the world reads your name.
// darkness → letters ignite → rank burns in (S blinding gold … E grey ash) →
// class name, power, element/archetype, concept, portrait, birthright → Enter.
// Fully skippable (any key / click), then Enter steps into the world.
// ============================================================================
import type { ClientState } from '../../contracts';
import type { Rank } from '@fate/shared';
import {
  RANK_STAT_BASE, RANK_DAMAGE_BASE, RANK_BUDGET, RANK_ACTIVE_SLOTS, RANK_ULTIMATES, RANK_SHOP_DISCOUNT, RANK_MARKET_TAX, RANK_INDEX,
} from '@fate/shared';
import { h, Scope, cx, setVar } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { createBackdrop } from './backdrop';
import { button, elementChip, plainChip } from '../core/widgets';
import { RANK_COLORS, RANK_CLASS_NAME, RANK_GLOW, RANK_EPITHET, archetypeLabel } from '../core/format';
import { revealShare } from '../card/window';
import type { ScreenComp } from './title';

interface Step { at: number; run: () => void }

export function revealScreen(ctx: Ctx): ScreenComp {
  const scope = new Scope();
  const s0 = ctx.s();
  const me = s0.me;
  const rv = s0.reveal ?? (me ? { rank: me.rank, rankPower: me.genome.rankPower, concept: me.genome.concept, omen: '' } : { rank: 'E' as Rank, rankPower: 0, concept: '', omen: '' });
  const rank = rv.rank;
  const ri = RANK_INDEX[rank];
  const color = RANK_COLORS[rank];
  const glow = RANK_GLOW[rank];
  const name = me?.genome.display ?? 'Unknown';
  const p = rv.rankPower / 100;

  const bd = createBackdrop({ mountains: false, stars: 0, motes: 0, sky: ['#000000', '#050409', '#0b0814'], mote: color, dark: 0 });

  // ---- elements -------------------------------------------------------------
  const nameEl = h('div', { class: 'f-rv-name' }, ...name.split('').map((c, i) => h('span', { class: 'f-rv-ch', style: { '--i': i } }, c)));
  const big = h('div', { class: 'f-rv-rank' },
    h('div', { class: 'f-rv-rays' }), h('div', { class: 'f-rv-halo' }),
    h('div', { class: 'f-rv-letter' }, rank), h('div', { class: 'f-rv-letter hot' }, rank));
  const cls = h('div', { class: 'f-rv-class' }, RANK_CLASS_NAME[rank]);
  const epi = h('div', { class: 'f-rv-epithet' }, RANK_EPITHET[rank]);
  const powerFill = h('div', { class: 'f-rv-power-fill' });
  const power = h('div', { class: 'f-rv-power' },
    h('div', { class: 'f-rv-power-head' }, h('span', null, 'Power within rank'), h('b', null, String(Math.round(rv.rankPower)))),
    h('div', { class: 'f-rv-power-track' }, powerFill, ...[25, 50, 75].map((t) => h('i', { style: { left: `${t}%` } }))));
  const chips = h('div', { class: 'f-rv-chips' },
    ...(me?.genome.elements ?? []).map((e) => elementChip(e)),
    me ? plainChip(archetypeLabel(me.genome.archetype), '#d8d0ea', 'f-arch-chip') : null);
  const concept = h('div', { class: 'f-rv-concept' });
  const omen = h('div', { class: 'f-rv-omen' }, rv.omen ? `“${rv.omen}”` : '');

  const portraitSrc = me ? safe(() => ctx.portrait(ctx.lookOf(me), 96), '') : '';
  const portrait = h('div', { class: 'f-rv-portrait', style: { '--frame': `var(--fr-rank-${rank})` } },
    portraitSrc ? h('img', { src: portraitSrc, alt: name }) : null,
    h('div', { class: 'f-rv-portrait-name' }, name));

  const stat = RANK_STAT_BASE[rank] + 0.2 * p;
  const dmg = RANK_DAMAGE_BASE[rank] + 0.05 * p;
  const bud = RANK_BUDGET[rank] + 0.1 * p;
  const row = (k: string, v: string, tier: number) => h('div', { class: 'f-br-row' }, h('span', null, k), h('b', { class: `t${tier}` }, v));
  const birthright = h('div', { class: 'f-rv-birthright' },
    h('div', { class: 'f-br-title' }, 'Birthright'),
    row('Stats', `×${stat.toFixed(2)}`, ri), row('Damage', `×${dmg.toFixed(2)}`, ri), row('Skill power', `×${bud.toFixed(2)}`, ri),
    row('Skill slots', String(RANK_ACTIVE_SLOTS[rank]), ri), row('Ultimates', String(RANK_ULTIMATES[rank]), ri),
    row('Shop discount', `${Math.round(RANK_SHOP_DISCOUNT[rank] * 100)}%`, ri), row('Market tax', `${Math.round(RANK_MARKET_TAX[rank] * 100)}%`, ri));

  const enterBtn = button(ctx, 'Enter the world', () => enter(), { kind: 'gold', key: 'Enter', sfx: null, cls: 'f-rv-enter' });
  const share = me ? revealShare(ctx, me) : null;
  const skipHint = h('div', { class: 'f-rv-skip' }, h('span', { class: 'f-key' }, 'Space'), ' skip');
  const flash = h('div', { class: 'f-rv-flash' });

  const el = h('div', { class: cx('f-screen', 'f-reveal', `rk-${rank}`), style: { '--rc': color, '--rg': glow, '--ri': ri } },
    bd.el, h('div', { class: 'f-rv-vignette' }),
    h('div', { class: 'f-rv-kicker' }, 'The world has read your name'),
    h('div', { class: 'f-rv-stage' },
      portrait,
      h('div', { class: 'f-rv-center' }, nameEl, big, cls, epi, power, chips, concept, omen),
      birthright),
    h('div', { class: 'f-rv-foot' }, share?.el, enterBtn), skipHint, flash);

  // ---- timeline ---------------------------------------------------------------
  const slow = rank === 'S' ? 1.25 : rank === 'A' ? 1.1 : 1;
  const steps: Step[] = [];
  let t = 500;
  const at = (dt: number, run: () => void) => { t += dt * slow; steps.push({ at: t, run }); };
  at(0, () => el.classList.add('s-kicker'));
  const perLetter = rank === 'S' ? 150 : 110;
  name.split('').forEach((_, i) => at(i === 0 ? 600 : perLetter, () => {
    nameEl.children[i]?.classList.add('lit');
    ctx.sfx('ui_click', 0.25 + 0.05 * i);
  }));
  at(500, () => { el.classList.add('s-charge'); ctx.sfx('rank_reveal'); });
  at(ri >= 4 ? 1300 : 900, () => {
    el.classList.add('s-burn');
    flash.classList.add('go');
    const cx0 = 160, cy0 = 84;
    if (rank === 'S') { bd.burst('#ffffff', 120, cx0, cy0, 160); bd.burst(color, 260, cx0, cy0, 120); bd.burst(glow, 120, cx0, cy0, 70); }
    else if (rank === 'A') { bd.burst(color, 180, cx0, cy0, 100); bd.burst(glow, 60, cx0, cy0, 60); }
    else if (rank === 'B' || rank === 'C') bd.burst(color, 90 + ri * 20, cx0, cy0, 70);
    else if (rank === 'D') bd.burst(color, 40, cx0, cy0, 40);
    else bd.burst('#8a8f98', 24, cx0, cy0, 18);
    bd.setMood({ motes: [8, 14, 22, 30, 44, 70][ri], mote: rank === 'E' ? '#6d6680' : color, stars: ri >= 3 ? 0.4 : 0 });
    ctx.sfx(ri >= 4 ? 'boom' : ri >= 2 ? 'chime' : 'thud', ri >= 4 ? 1 : 0.6);
  });
  at(900, () => el.classList.add('s-class'));
  at(500, () => el.classList.add('s-epithet'));
  at(500, () => { el.classList.add('s-power'); setVar(powerFill, '--r', p.toFixed(3)); });
  at(700, () => el.classList.add('s-chips'));
  at(500, () => { el.classList.add('s-concept'); typewrite(concept, rv.concept); });
  at(900, () => { el.classList.add('s-side'); if (me) safe(() => ctx.audio.leitmotif(me.genome), undefined); });
  at(700, () => el.classList.add('s-omen'));
  at(700, () => { el.classList.add('s-done'); enterBtn.focus(); share?.paint(); });

  let idx = 0; let start = 0; let done = false;
  let typing: number | undefined;
  const typewrite = (node: HTMLElement, str: string, instant = false) => {
    clearInterval(typing);
    if (instant) { node.textContent = str; return; }
    let i = 0; node.textContent = '';
    typing = window.setInterval(() => { i++; node.textContent = str.slice(0, i); if (i >= str.length) clearInterval(typing); }, 28);
  };
  scope.add(() => clearInterval(typing));
  scope.raf((now) => {
    if (!start) start = now;
    while (idx < steps.length && now - start >= steps[idx].at) steps[idx++].run();
    if (idx >= steps.length) { done = true; return false; }
  });
  const skip = () => {
    if (done) return;
    el.classList.add('instant');
    while (idx < steps.length) steps[idx++].run();
    typewrite(concept, rv.concept, true);
    done = true;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('instant')));
  };
  let entered = false;
  const enter = () => {
    if (entered) return; entered = true;
    ctx.sfx('portal');
    el.classList.add('leaving');
    scope.timeout(() => ctx.store.set({ screen: 'game' }), 650);
  };
  scope.listen(window, 'keydown', (e) => {
    if (e.repeat) return;
    if (!done) { if ([' ', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); skip(); } return; }
    if (e.key === 'Enter') { e.preventDefault(); enter(); }
  });
  scope.listen(el, 'pointerdown', (e) => { if (!done && !(e.target as HTMLElement).closest('button')) skip(); });

  return { el, update(_s: ClientState) { /* static ceremony */ }, destroy() { scope.dispose(); bd.destroy(); } };
}
