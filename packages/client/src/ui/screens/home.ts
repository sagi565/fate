// ============================================================================
// Home — the Hall of Names. Every character on this account stands on its own
// lit pedestal (full-body idle animation, rank light), with the chosen one's
// story below. Enter steps into the world; a dark pedestal claims a new name.
// Reached from the title (Begin) and from anywhere in the world (H / dock).
// ============================================================================
import type { CharacterSummary, Rank } from '@fate/shared';
import { GAME_NAME, RANK_INDEX } from '@fate/shared';
import type { ClientState } from '../../contracts';
import { h, Scope, cx, replace, text, toggle } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { createBackdrop } from './backdrop';
import { button, elementChip, plainChip } from '../core/widgets';
import { glyphImg } from '../core/icons';
import { RANK_COLORS, RANK_CLASS_NAME, RANK_GLOW, RANK_EPITHET, archetypeLabel, fmtNum } from '../core/format';
import { storedToken } from '../../net/client';
import { cardOfSummary, remember } from '../card/data';
import { shareButton } from '../card/window';
import type { ScreenComp } from './title';
import '../../styles/home.css';
import { keymap } from '../../core/keymap';

type Roster = NonNullable<ClientState['roster']>;

/** Leave the world (the server saves the character) and open the home screen. */
export function goHome(ctx: Ctx): void {
  const s = ctx.s();
  if (s.screen !== 'game') return;
  ctx.sfx('ui_close');
  remember(s.me); // its attacks, for the Fate Card in the hall
  ctx.store.send({ t: 'goHome' });
  const windows = Object.fromEntries(Object.keys(s.windows).map((k) => [k, false])) as ClientState['windows'];
  ctx.store.set({
    screen: 'home', me: null, myId: null, map: null, party: null, clan: null, quests: [], chat: [], dialog: null, trade: null,
    invites: [], advancement: null, targetInfo: null, worldEvent: null, reveal: null, windows,
    stalls: null, myStall: null, plot: null, stallView: null, stallHint: null, market: null,
  });
}

const ago = (t: number): string => {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
};

export function homeScreen(ctx: Ctx): ScreenComp {
  const scope = new Scope();
  const bd = createBackdrop({ sky: ['#06050d', '#141030', '#2b1d44'], motes: 30, mote: '#f1d79a', moon: false });
  let roster: Roster | null = null;
  let list: CharacterSummary[] = [];
  let sel = 0; // index into list; list.length = the "new name" pedestal
  let entering = false;
  const cards: HTMLElement[] = [];

  // ---- chrome -------------------------------------------------------------
  const count = h('span', { class: 'f-hm-count' });
  const left = h('span', { class: 'f-hm-left' });
  const top = h('div', { class: 'f-hm-top' },
    h('div', { class: 'f-hm-brand' },
      h('div', { class: 'f-hm-logo' }, GAME_NAME.toUpperCase()),
      h('div', { class: 'f-hm-brand-sep' }),
      h('div', { class: 'f-hm-brand-text' }, h('div', { class: 'f-hm-kicker' }, 'The Hall of Names'), h('div', { class: 'f-hm-sub' }, 'Every name you have claimed. Choose who walks today.'))),
    h('div', { class: 'f-hm-meta' }, count, left));

  const row = h('div', { class: 'f-hm-row' });
  const arrowL = h('button', { class: 'f-hm-arrow l', type: 'button', 'aria-label': 'Previous', onclick: () => move(-1) }, '‹');
  const arrowR = h('button', { class: 'f-hm-arrow r', type: 'button', 'aria-label': 'Next', onclick: () => move(1) }, '›');
  const stage = h('div', { class: 'f-hm-stage' }, h('div', { class: 'f-hm-floor' }), row, arrowL, arrowR);

  const detail = h('div', { class: 'f-hm-detail' });
  const enterBtn = button(ctx, 'Enter the world', () => enter(), { kind: 'gold', key: 'Enter', sfx: null, cls: 'f-hm-enter' });
  const newBtn = button(ctx, 'New name', () => claimNew(), { kind: 'ghost', small: true, key: 'N' });
  const shareBtn = shareButton(ctx, () => (list[sel] && !entering ? cardOfSummary(list[sel]) : null), 'f-btn-sm', 'Share card');
  const actions = h('div', { class: 'f-hm-actions' }, enterBtn, shareBtn, newBtn);
  const panel = h('div', { class: 'f-hm-panel f-frame-panel' }, detail, actions);
  const hint = h('div', { class: 'f-hm-hint' },
    h('span', { class: 'f-key' }, '←'), h('span', { class: 'f-key' }, '→'), ' choose', h('i'),
    h('span', { class: 'f-key' }, 'Enter'), ' play', h('i'),
    h('span', { class: 'f-key' }, 'N'), ' new name', h('i'),
    ...(keymap.label('home') ? ['In the world, press ', h('span', { class: 'f-key' }, keymap.label('home')), ' to come back here'] : []));
  const loading = h('div', { class: 'f-hm-loading' }, h('span', { class: 'f-spinner' }), 'Gathering your names…');

  const el = h('div', { class: 'f-screen f-home' }, bd.el, h('div', { class: 'f-vignette' }), top, stage, panel, hint, loading);

  // ---- figures ------------------------------------------------------------
  const figRes = () => Math.max(4, Math.min(8, Math.ceil(2.6 * ctx.unit() * (window.devicePixelRatio || 1))));
  const figure = (c: CharacterSummary): HTMLElement => {
    const look = { appearance: c.appearance, palette: c.palette, elements: c.elements, rank: c.rank, rankPower: c.rankPower, flags: c.flags };
    const strip = ctx.art.idleStrip ? safe(() => ctx.art.idleStrip!(look, figRes()), null) : null;
    if (strip) {
      const fig = h('div', { class: 'f-hm-fig', role: 'img', 'aria-label': c.name });
      fig.style.backgroundImage = `url("${strip.url}")`;
      fig.style.backgroundSize = `${strip.frames * 100}% 100%`;
      if (strip.frames > 1) {
        const dur = strip.frames / Math.max(1, strip.fps);
        fig.style.animation = `f-hm-idle ${dur.toFixed(2)}s steps(${strip.frames}, jump-none) ${(-Math.random() * dur).toFixed(2)}s infinite`;
      }
      return fig;
    }
    const src = safe(() => ctx.portrait(look, 96), '');
    return h('div', { class: 'f-hm-fig is-portrait' }, src ? h('img', { src, alt: c.name }) : null);
  };

  const motes = (n: number) => h('div', { class: 'f-hm-motes' },
    ...Array.from({ length: n }, (_, i) => h('i', { style: { '--x': `${8 + ((i * 37) % 84)}%`, '--d': `${(i * 0.73) % 4}s`, '--t': `${3.2 + ((i * 1.3) % 2.4)}s` } })));

  const card = (c: CharacterSummary, i: number): HTMLElement => {
    const ri = RANK_INDEX[c.rank];
    return h('button', {
      class: cx('f-hm-card', `rk-${c.rank}`), type: 'button', 'data-rank': c.rank,
      style: { '--rc': RANK_COLORS[c.rank], '--rg': RANK_GLOW[c.rank], '--i': i, '--ri': ri },
      onclick: () => { if (sel === i) enter(); else select(i); },
    },
      h('div', { class: 'f-hm-pillar' }),
      motes(4 + ri * 2),
      h('div', { class: 'f-hm-ped' }, h('div', { class: 'f-hm-ped-top' }), h('div', { class: 'f-hm-ped-ring' })),
      h('div', { class: 'f-hm-shadow' }),
      figure(c),
      c.online ? h('div', { class: 'f-hm-online' }, h('i'), 'In the world') : null,
      h('div', { class: 'f-hm-plate' },
        h('div', { class: 'f-hm-plate-rank' }, h('img', { src: ctx.rankBadge(c.rank, 16), alt: c.rank }), h('span', null, RANK_CLASS_NAME[c.rank])),
        h('div', { class: 'f-hm-name' }, c.name),
        h('div', { class: 'f-hm-line' }, h('b', null, `Lv ${c.level}`), ' · ', c.jobTitle)));
  };

  const newCard = (i: number): HTMLElement => {
    const lim = roster?.creationsLeft;
    const none = lim === 0;
    return h('button', {
      class: cx('f-hm-card f-hm-new', none && 'is-spent'), type: 'button', style: { '--i': i },
      onclick: () => { if (sel === i) claimNew(); else select(i); },
    },
      h('div', { class: 'f-hm-ped' }, h('div', { class: 'f-hm-ped-top' }), h('div', { class: 'f-hm-ped-ring' })),
      h('div', { class: 'f-hm-ghost' }, h('div', { class: 'f-hm-ghost-body' }), h('div', { class: 'f-hm-plus' }, '+')),
      h('div', { class: 'f-hm-plate' },
        h('div', { class: 'f-hm-plate-rank' }, h('span', null, 'Unwritten')),
        h('div', { class: 'f-hm-name' }, 'A new name'),
        h('div', { class: 'f-hm-line' }, lim === null || lim === undefined ? 'The Book of Fate is open' : none ? 'Return tomorrow' : `${lim} left today`)));
  };

  // ---- detail panel -------------------------------------------------------
  const renderDetail = () => {
    const c = list[sel];
    detail.classList.remove('swap'); void detail.offsetWidth; detail.classList.add('swap');
    if (!c) {
      const lim = roster?.creationsLeft;
      replace(detail,
        h('div', { class: 'f-hm-d-rank is-new' }, h('div', { class: 'f-hm-d-letter' }, '?')),
        h('div', { class: 'f-hm-d-body' },
          h('div', { class: 'f-hm-d-kicker' }, 'The Naming'),
          h('div', { class: 'f-hm-d-name' }, 'Claim another name'),
          h('div', { class: 'f-hm-d-concept' }, 'The world reads a name once, and decides everything. Your other names keep their place in this hall.'),
          h('div', { class: 'f-hm-d-meta' },
            h('span', null, glyphImg('scroll', '#a69fb5', 'f-glyph-sm'), lim === null || lim === undefined ? 'No daily limit' : `${lim} of ${roster?.creationsPerDay} left today`))));
      text(enterBtn.querySelector('.f-btn-label') as HTMLElement, 'Speak a new name');
      enterBtn.disabled = lim === 0;
      newBtn.style.visibility = 'hidden';
      shareBtn.style.display = 'none';
      return;
    }
    newBtn.style.visibility = '';
    shareBtn.style.display = '';
    text(enterBtn.querySelector('.f-btn-label') as HTMLElement, c.online ? 'Take it back' : 'Enter the world');
    enterBtn.disabled = entering;
    const rose = RANK_INDEX[c.rank] - RANK_INDEX[c.birthRank];
    replace(detail,
      h('div', { class: 'f-hm-d-rank', style: { '--rc': RANK_COLORS[c.rank], '--rg': RANK_GLOW[c.rank] } },
        h('div', { class: 'f-hm-d-letter' }, c.rank),
        h('div', { class: 'f-hm-d-class' }, RANK_CLASS_NAME[c.rank]),
        h('div', { class: 'f-hm-d-power' }, h('i', { style: { width: `${Math.max(4, Math.min(100, c.rankPower))}%` } })),
        h('div', { class: 'f-hm-d-pw' }, `Power ${Math.round(c.rankPower)}`)),
      h('div', { class: 'f-hm-d-body' },
        h('div', { class: 'f-hm-d-kicker' }, RANK_EPITHET[c.rank], rose > 0 ? h('span', { class: 'f-hm-d-rose' }, `▲ born ${c.birthRank}`) : rose < 0 ? h('span', { class: 'f-hm-d-fell' }, `▼ born ${c.birthRank}`) : null),
        h('div', { class: 'f-hm-d-name', style: { '--rc': RANK_COLORS[c.rank] } }, c.name, c.titles[0] ? h('span', { class: 'f-hm-d-title' }, c.titles[0]) : null),
        c.concept ? h('div', { class: 'f-hm-d-concept' }, `“${c.concept}”`) : null,
        h('div', { class: 'f-hm-d-chips' }, ...c.elements.map((e) => elementChip(e)), plainChip(archetypeLabel(c.archetype), '#d8d0ea')),
        h('div', { class: 'f-hm-d-meta' },
          h('span', null, glyphImg('star', '#f2d04b', 'f-glyph-sm'), h('b', null, `Level ${c.level}`), ` ${c.jobTitle}`),
          h('span', null, glyphImg('eye', '#a69fb5', 'f-glyph-sm'), c.mapName),
          h('span', null, glyphImg('coin', '#f2c94c', 'f-glyph-sm'), fmtNum(c.glyph)),
          h('span', null, glyphImg('hourglass', '#a69fb5', 'f-glyph-sm'), c.online ? 'In the world now' : ago(c.lastPlayed)))));
  };

  // ---- behaviour ----------------------------------------------------------
  const total = () => list.length + 1;
  const select = (i: number, quiet = false) => {
    const n = Math.max(0, Math.min(total() - 1, i));
    if (n === sel && !quiet) return;
    sel = n;
    cards.forEach((c, k) => toggle(c, 'is-sel', k === sel));
    if (!quiet) ctx.sfx('ui_click', 0.5);
    cards[sel]?.scrollIntoView({ behavior: quiet ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    arrowL.disabled = sel === 0; arrowR.disabled = sel === total() - 1;
    renderDetail();
  };
  const move = (d: number) => { if (!entering) select(sel + d); };

  const claimNew = () => {
    if (entering) return;
    if (roster?.creationsLeft === 0) { ctx.sfx('error'); ctx.store.toast('warning', 'No more new names today. Return tomorrow.'); return; }
    ctx.sfx('ui_open');
    ctx.store.set({ screen: 'create', nameCheck: null });
  };

  const enter = () => {
    if (entering) return;
    const c = list[sel];
    if (!c) { claimNew(); return; }
    const token = storedToken();
    if (!token || !ctx.s().connected) { ctx.sfx('error'); ctx.store.toast('warning', 'Reaching for the realm… try again in a moment.'); return; }
    entering = true;
    el.classList.add('is-entering');
    enterBtn.disabled = true;
    ctx.sfx('portal');
    bd.burst(RANK_COLORS[c.rank], 40);
    ctx.store.send({ t: 'login', token, charId: c.id });
    // If the server says no, give the hall back.
    window.setTimeout(() => { if (ctx.s().screen === 'home') { entering = false; el.classList.remove('is-entering'); enterBtn.disabled = false; } }, 4000);
  };

  const build = () => {
    const byRecent = [...(roster?.characters ?? [])];
    list = byRecent;
    cards.length = 0;
    list.forEach((c, i) => cards.push(card(c, i)));
    cards.push(newCard(list.length));
    replace(row, ...cards);
    toggle(el, 'is-few', true);
    requestAnimationFrame(() => toggle(el, 'is-few', row.scrollWidth <= row.clientWidth + 2));
    text(count, `${list.length} ${list.length === 1 ? 'name' : 'names'}`);
    const lim = roster?.creationsLeft;
    text(left, lim === null || lim === undefined ? '' : lim === 0 ? 'No new names today' : `${lim} new ${lim === 1 ? 'name' : 'names'} left today`);
    const lastIdx = list.findIndex((c) => c.id === roster?.lastCharId);
    sel = -1;
    requestAnimationFrame(() => select(lastIdx >= 0 ? lastIdx : 0, true));
    if (lastIdx < 0) select(0, true);
    else select(lastIdx, true);
  };

  const onRoster = (r: Roster | null) => {
    if (!r || r === roster) return;
    roster = r;
    el.classList.add('is-ready');
    if (r.characters.length === 0) { ctx.store.set({ screen: 'create' }); return; }
    const prevId = list[sel]?.id;
    build();
    if (prevId) { const k = list.findIndex((c) => c.id === prevId); if (k >= 0) select(k, true); }
  };

  scope.listen(window, 'keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !roster) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); move(-1); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); move(1); }
    else if (k === 'Home') { e.preventDefault(); move(-999); }
    else if (k === 'End') { e.preventDefault(); move(999); }
    else if (k === 'Enter' && !e.repeat) { e.preventDefault(); enter(); }
    else if ((k === 'n' || k === 'N') && !e.repeat) { e.preventDefault(); claimNew(); }
    else if (k === 'Escape') { e.preventDefault(); ctx.sfx('ui_close'); ctx.store.set({ screen: 'title' }); }
  });
  scope.listen(row, 'wheel', (e) => {
    const w = e as WheelEvent;
    if (Math.abs(w.deltaY) > Math.abs(w.deltaX)) { row.scrollLeft += w.deltaY; e.preventDefault(); }
  });
  scope.add(ctx.store.on('error', () => {
    if (!entering) return;
    entering = false; el.classList.remove('is-entering'); enterBtn.disabled = false;
  }));

  // Always ask for a fresh roster (levels, places and "last played" move on).
  ctx.store.send({ t: 'listCharacters' });
  onRoster(ctx.s().roster);
  const tick = window.setInterval(() => { if (roster && list[sel]) renderDetailQuiet(); }, 30_000);
  const renderDetailQuiet = () => { const sw = detail.classList.contains('swap'); renderDetail(); if (!sw) detail.classList.remove('swap'); };
  scope.add(() => clearInterval(tick));

  return {
    el,
    update(s, prev) {
      if (s.roster !== prev.roster) onRoster(s.roster);
      if (s.connected !== prev.connected && s.connected) ctx.store.send({ t: 'listCharacters' });
    },
    destroy() { scope.dispose(); bd.destroy(); },
  };
}
