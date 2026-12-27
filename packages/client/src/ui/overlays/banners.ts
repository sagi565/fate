// ============================================================================
// Transient center-stage moments: world-event banner (omen → start → end) and
// tracker, level up, rank change, duel countdown, death/respawn overlay.
// ============================================================================
import type { ClientState } from '../../contracts';
import type { WorldEventSnap, Rank } from '@fate/shared';
import { h, Scope, replace, cx, text } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button, rankLetter } from '../core/widgets';
import { RANK_COLORS, RANK_CLASS_NAME, fmtClock } from '../core/format';
import { glyphImg } from '../core/icons';
import { keymap } from '../../core/keymap';

export const TIER_META: Record<WorldEventSnap['tier'], { label: string; color: string }> = {
  local: { label: 'Local Event', color: '#9be8ff' }, regional: { label: 'Regional Event', color: '#ffae3a' },
  global: { label: 'Global Event', color: '#ff5a7a' }, mythic: { label: 'Mythic Event', color: '#d04aff' },
};

export function createBanners(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const center = h('div', { class: 'f-center-stage' });
  const evBanner = h('div', { class: 'f-evb-wrap' });
  const tracker = h('div', { class: 'f-evt' });
  const death = h('div', { class: 'f-death' });
  const el = h('div', { class: 'f-banners' }, tracker, evBanner, center, death);

  // ---------- center moments (queue so they never overlap) ----------
  const queue: { node: HTMLElement; ms: number }[] = [];
  let busy = false;
  const next = () => {
    const it = queue.shift();
    if (!it) { busy = false; return; }
    busy = true;
    replace(center, it.node);
    scope.timeout(() => { it.node.classList.add('out'); scope.timeout(() => { it.node.remove(); next(); }, 420); }, it.ms);
  };
  const moment = (node: HTMLElement, ms: number) => { queue.push({ node, ms }); if (!busy) next(); };

  // Several levels at once (a big quest turn-in, /level in dev) coalesce into ONE moment that
  // counts up to the newest level instead of queueing a banner per level.
  let lvShown: { node: HTMLElement; num: HTMLElement; sub: HTMLElement } | null = null;
  scope.add(ctx.store.on('levelUp', (m) => {
    const subFor = (adv: boolean) => adv
      ? h('div', { class: 'f-lvup-adv' }, glyphImg('star', '#ffd84a', 'f-glyph-sm'), 'New job unlocked! ', ...(keymap.label('job') ? ['Press ', h('span', { class: 'f-key' }, keymap.label('job')), ' to claim it'] : ['Click below to claim it']), ' and its new attacks')
      : h('div', { class: 'f-lvup-sub' }, '+5 attribute points');
    if (lvShown && (lvShown.node.isConnected || queue.some((q) => q.node === lvShown!.node)) && !lvShown.node.classList.contains('out')) {
      text(lvShown.num, String(m.level));
      lvShown.num.classList.remove('bump'); void lvShown.num.offsetWidth; lvShown.num.classList.add('bump');
      if (m.canAdvance) { const sub = subFor(true); lvShown.sub.replaceWith(sub); lvShown.sub = sub; }
      return;
    }
    ctx.sfx('levelup');
    const num = h('div', { class: 'f-lvup-num' }, String(m.level));
    const sub = subFor(m.canAdvance);
    const node = h('div', { class: 'f-lvup' }, h('div', { class: 'f-lvup-rays' }), h('div', { class: 'f-lvup-kicker' }, 'Level Up'), num, sub);
    lvShown = { node, num, sub };
    moment(node, m.canAdvance ? 3600 : 2400);
  }));

  scope.add(ctx.store.on('rankChange', (m) => {
    const up = 'EDCBAS'.indexOf(m.to) > 'EDCBAS'.indexOf(m.from);
    ctx.sfx(up ? 'rank_reveal' : 'thud');
    moment(h('div', { class: cx('f-rkc', up ? 'up' : 'down'), style: { '--rc': RANK_COLORS[m.to], '--rf': RANK_COLORS[m.from] } },
      h('div', { class: 'f-rkc-kicker' }, up ? 'Your fate rises' : 'Your fate falters'),
      h('div', { class: 'f-rkc-row' }, rankLetter(m.from, 'from'), h('span', { class: 'f-rkc-arrow' }, up ? '▲' : '▼'), rankLetter(m.to, 'to')),
      h('div', { class: 'f-rkc-class' }, RANK_CLASS_NAME[m.to]),
      h('div', { class: 'f-rkc-reason' }, m.reason)), 4200);
  }));

  scope.add(ctx.store.on('duel', (m) => {
    const me = ctx.s().me?.genome.display;
    if (m.status === 'countdown') {
      [3, 2, 1].forEach((n, i) => scope.timeout(() => { ctx.sfx('ui_click'); moment(h('div', { class: 'f-duel-n' }, h('div', { class: 'f-duel-vs' }, `${m.a}  vs  ${m.b}`), h('div', { class: 'f-duel-num' }, String(n))), 700); }, i * 1000));
    } else if (m.status === 'fight') { ctx.sfx('boom'); moment(h('div', { class: 'f-duel-n fight' }, h('div', { class: 'f-duel-num' }, 'FIGHT')), 900); }
    else if (m.status === 'done') {
      const won = m.winner === me;
      ctx.sfx(won ? 'levelup' : 'thud');
      moment(h('div', { class: cx('f-duel-end', won ? 'won' : 'lost') }, h('div', { class: 'f-duel-kicker' }, 'Duel'), h('div', { class: 'f-duel-res' }, won ? 'Victory' : `${m.winner ?? 'Nobody'} wins`)), 2600);
    }
  }));

  // ---------- world events ----------
  scope.add(ctx.store.on('worldEvent', (m) => {
    const t = TIER_META[m.event.tier];
    const node = h('div', { class: cx('f-evb', `ph-${m.phase}`, `tier-${m.event.tier}`), style: { '--tc': t.color } },
      h('div', { class: 'f-evb-kicker' }, m.phase === 'omen' ? 'An omen stirs' : m.phase === 'start' ? t.label : 'The event concludes'),
      h('div', { class: 'f-evb-title' }, m.event.title),
      h('div', { class: 'f-evb-desc' }, m.phase === 'end' ? (m.result ?? 'The world settles.') : m.event.description),
      m.phase === 'start' ? h('div', { class: 'f-evb-time' }, glyphImg('hourglass', t.color, 'f-glyph-sm'), fmtClock(m.event.endsAt - Date.now())) : null);
    ctx.sfx(m.phase === 'omen' ? 'whoosh' : m.phase === 'start' ? 'boom' : 'chime', m.phase === 'omen' ? 0.6 : 1);
    replace(evBanner, node);
    scope.timeout(() => { node.classList.add('out'); scope.timeout(() => node.remove(), 600); }, m.phase === 'start' ? 5200 : 6400);
  }));
  const renderTracker = () => {
    const ev = ctx.s().worldEvent;
    const left = ev ? ev.endsAt - Date.now() : 0;
    if (!ev || left <= 0 || Date.now() < ev.startsAt) { tracker.classList.remove('on'); return; }
    const t = TIER_META[ev.tier];
    tracker.style.setProperty('--tc', t.color);
    if (tracker.dataset.id !== ev.id) {
      tracker.dataset.id = ev.id;
      replace(tracker, glyphImg('swirl', t.color, 'f-glyph-sm f-evt-spin'), h('span', { class: 'f-evt-title' }, ev.title), h('span', { class: 'f-evt-time' }),
        h('div', { class: 'f-evt-bar' }, h('i')));
    }
    text(tracker.querySelector('.f-evt-time') as HTMLElement, fmtClock(left));
    (tracker.querySelector('.f-evt-bar i') as HTMLElement).style.setProperty('--r', String(Math.max(0, left / Math.max(1, ev.endsAt - ev.startsAt))));
    tracker.classList.add('on');
  };
  scope.interval(renderTracker, 500);

  // ---------- death ----------
  const names = new Map<string, string>();
  const mobNames = new Map<string, string>();
  scope.add(ctx.store.on('mapEnter', (m) => { for (const d of m.mobDefs) mobNames.set(d.id, d.name); dead = false; awaiting = false; death.classList.remove('on'); }));
  scope.add(ctx.store.on('snapshot', (m) => { for (const p of m.players) names.set(p.id, p.name); for (const mb of m.mobs) names.set(mb.id, mobNames.get(mb.mobId) ?? 'a monster'); }));
  let dead = false; let awaiting = false;
  const showDeath = (killer?: string) => {
    dead = true;
    ctx.sfx('death');
    const respawn = button(ctx, 'Return to town', () => { ctx.store.send({ t: 'respawn' }); respawn.disabled = true; awaiting = true; }, { kind: 'gold', key: 'Enter' });
    replace(death,
      h('div', { class: 'f-death-veil' }),
      h('div', { class: 'f-death-box' },
        glyphImg('skull', '#e0435a', 'f-death-glyph'),
        h('div', { class: 'f-death-title' }, 'You have fallen'),
        killer ? h('div', { class: 'f-death-by' }, 'Slain by ', h('b', null, killer)) : null,
        h('div', { class: 'f-death-note' }, 'Every fall is remembered at your next Advancement Review.'),
        respawn));
    death.classList.add('on');
    scope.timeout(() => respawn.focus(), 1200);
  };
  scope.add(ctx.store.on('death', (m) => { if (m.entityId === ctx.s().myId) showDeath(m.killerId ? names.get(m.killerId) : undefined); }));
  scope.listen(window, 'keydown', (e) => { if (dead && e.key === 'Enter' && death.classList.contains('on')) { e.preventDefault(); (death.querySelector('button') as HTMLButtonElement | null)?.click(); } });

  return {
    el,
    update(s, prev) {
      if (dead && awaiting && s.me && s.me.hp > 0 && s.me !== prev.me) { dead = false; awaiting = false; death.classList.remove('on'); }
      if (s.worldEvent !== prev.worldEvent) renderTracker();
    },
    destroy: () => scope.dispose(),
  };
}

export type { Rank };
