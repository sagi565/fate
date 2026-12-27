// ============================================================================
// In-game HUD: player frame (rank, job, Fate Points), buffs, minimap + ping,
// HP/MP/XP bars with ghost drain, 10-slot hotbar (plus the keys that hold a skill or item) with cooldown sweeps, menu dock.
// ============================================================================
import type { ClientState } from '../../contracts';
import type { PlayerSnap, SkillDef, ItemDef, StatusId, Rank } from '@fate/shared';
import { FP_DEMOTE_DEBT, RANKS } from '@fate/shared';
import { h, Scope, text, toggle, setVar, pulse, cx, keyedList, replace } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { bar, skillTip, itemTip } from '../core/widgets';
import { RANK_COLORS, RANK_CLASS_NAME, STATUS_META, fmtNum, fmtSecs, pct } from '../core/format';
import { goHome } from '../screens/home';
import { glyphImg, glyphUrl } from '../core/icons';
import { liveSkillIcon, skillIcon } from '../core/skillArt';
import { jobReady, nextJobLevel } from '../core/jobs';
import { beginDrag, type DropEventDetail } from '../core/drag';
import { ACTION_INFO, payloadBind, tint } from '../core/keys';
import { keymap, perform, refOf as keyRef, slotOf, SLOTS, type Action, type Bind } from '../../core/keymap';
import type { WinId } from '../windows/manager';

/** Skills and items that sit straight on a key get a slot of their own above the hotbar, up to this many. */
const EXTRA_SLOTS = 10;

interface Buff { id: string; label: string; color: string; glyph: string; until: number; total: number; debuff: boolean }

export function createHud(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  let players: PlayerSnap[] = [];
  const cdEnd = new Map<string, { end: number; total: number }>();
  const timed = new Map<string, Buff>();
  /** Attacks from the latest job that have not been used yet: their slots stay marked. */
  const fresh = new Set<string>();

  // ---------------- player frame ----------------
  const pfPortrait = h('img', { class: 'f-pf-portrait', alt: '' });
  const pfBadge = h('img', { class: 'f-pf-badge', alt: '' });
  const pfName = h('div', { class: 'f-pf-name' });
  const pfClass = h('div', { class: 'f-pf-class' });
  const pfJob = h('div', { class: 'f-pf-job' });
  const pfNext = h('span', { class: 'f-pf-next' });
  const fpBar = bar('fp', { label: false });
  const fpText = h('div', { class: 'f-pf-fp-text' });
  const fpNext = h('span', { class: 'f-pf-fp-next' });
  const pf = h('div', { class: 'f-pf f-frame-steel' },
    h('div', { class: 'f-pf-pic' }, pfPortrait, pfBadge),
    h('div', { class: 'f-pf-info' }, pfName, h('div', { class: 'f-pf-line' }, pfClass, h('span', { class: 'f-dot-sep' }, '·'), pfJob),
      h('div', { class: 'f-pf-fp', tip: () => fpTip() }, h('span', { class: 'f-pf-fp-label' }, 'FATE'), fpBar.el, fpNext), h('div', { class: 'f-pf-foot' }, fpText, pfNext)));
  const debtTip = (me: { rank: Rank; fatePoints: number }) => (me.fatePoints >= 0 ? null
    : h('div', { class: 'f-tip-desc' }, `You are in Fate debt. Below -${fmtNum(FP_DEMOTE_DEBT[me.rank])} you fall one rank.`));
  const fpTip = () => {
    const me = ctx.s().me; if (!me) return null;
    if (me.rank === 'S') return h('div', { class: 'f-tipc' }, h('div', { class: 'f-tip-title' }, 'Fate Points'), h('div', { class: 'f-tip-desc' }, 'You stand at the summit. Fate Points defend your Sovereign seat.'), h('div', { class: 'f-tip-stat' }, h('span', null, 'Fate Points'), h('b', null, fmtNum(me.fatePoints))), debtTip(me));
    const next = RANKS[RANKS.indexOf(me.rank) + 1];
    return h('div', { class: 'f-tipc' }, h('div', { class: 'f-tip-title' }, 'Fate Points'),
      h('div', { class: 'f-tip-desc' }, `Earned by deeds: quests, bosses, clan, survival. Fill the bar and your next Advancement Review can raise you to ${RANK_CLASS_NAME[next]} (${next}).`),
      h('div', { class: 'f-tip-stat' }, h('span', null, 'Progress'), h('b', null, `${fmtNum(me.fatePoints)} / ${fmtNum(me.fpToPromote)}`)), debtTip(me));
  };
  const buffs = h('div', { class: 'f-buffs' });

  // ---------------- minimap ----------------
  const mmCanvas = h('canvas', { class: 'f-mm-canvas' });
  const mmName = h('div', { class: 'f-mm-name' });
  const mmLv = h('div', { class: 'f-mm-lv' });
  const pingDot = h('i', { class: 'f-ping-dot' });
  const pingText = h('span');
  const mm = h('div', { class: 'f-mm f-frame-steel' },
    h('div', { class: 'f-mm-head' }, mmName, mmLv),
    h('div', { class: 'f-mm-view' }, mmCanvas),
    h('div', { class: 'f-mm-foot' }, h('span', { class: 'f-mm-legend' }, h('i', { class: 'me' }), 'You', h('i', { class: 'pt' }), 'Party', h('i', { class: 'ot' }), 'Others'), h('span', { class: 'f-ping' }, pingDot, pingText)));
  let mmDirty = true; let mmLast = 0;

  // ---------------- status bars ----------------
  const hp = bar('hp', { tall: true });
  const mp = bar('mp', { tall: true });
  const lvNum = h('div', { class: 'f-lv-num' });
  const lvBox = h('div', { class: 'f-lv' }, h('div', { class: 'f-lv-label' }, 'LV'), lvNum);
  const status = h('div', { class: 'f-status f-frame-steel' }, lvBox, h('div', { class: 'f-status-bars' },
    h('div', { class: 'f-status-row' }, h('span', { class: 'f-bar-tag hp' }, 'HP'), hp.el),
    h('div', { class: 'f-status-row' }, h('span', { class: 'f-bar-tag mp' }, 'MP'), mp.el)));
  const xp = bar('xp', { label: true });
  const xpWrap = h('div', { class: 'f-xp' }, xp.el);

  // ---------------- hotbar ----------------
  let extras = keymap.extras();
  const bindAt = (i: number): Bind | null => (i < SLOTS ? `slot:${i}` : extras[i - SLOTS] ? keymap.at(extras[i - SLOTS].code) : null);
  const refAt = (s: ClientState, i: number): string | null => (i < SLOTS ? s.me?.hotbar[i] : extras[i - SLOTS]?.ref) ?? null;
  const slots = Array.from({ length: SLOTS + EXTRA_SLOTS }, (_, i) => {
    const keyEl = h('span', { class: 'f-hb-key' });
    const icon = h('img', { class: 'f-hb-icon', alt: '', draggable: false });
    const art = liveSkillIcon('f-hb-icon f-hb-art');
    const cd = h('div', { class: 'f-hb-cd' });
    const cdText = h('div', { class: 'f-hb-cdtext' });
    const qty = h('div', { class: 'f-hb-qty' });
    const el = h('div', { class: 'f-hb-slot', dataset: { drop: i < SLOTS ? 'hotbar' : 'key', slot: String(i) }, tabIndex: -1 },
      icon, art.el, cd, cdText, qty, keyEl, h('span', { class: 'f-hb-new' }, 'New'));
    el.addEventListener('f-drop', (ev) => onDrop(i, (ev as CustomEvent<DropEventDetail>).detail));
    el.addEventListener('pointerdown', (e) => {
      const ref = refAt(ctx.s(), i);
      const { skill, item } = refOf(ctx.s(), ref);
      const src = skill ? skillIcon(skill) : item ? ctx.itemIcon(item.id) : '';
      if (!ref || !src) return;
      if (i >= SLOTS) { const { code } = extras[i - SLOTS]; beginDrag(e, { kind: 'bind', bind: keymap.at(code)!, code }, src, () => { ctx.sfx('ui_close'); keymap.clear(code); }); return; }
      beginDrag(e, { kind: 'hotbar', ref, slot: i }, src, () => { ctx.sfx('ui_close'); ctx.store.send({ t: 'setHotbar', slot: i, ref: null }); });
    });
    el.addEventListener('click', () => activate(i));
    return { el, keyEl, icon, art, cd, cdText, qty, ref: null as string | null, artKey: '', cdKey: '' };
  });
  const hotbar = h('div', { class: 'f-hotbar f-frame-steel' }, slots.slice(0, SLOTS).map((s) => s.el));
  const extraBar = h('div', { class: 'f-hotbar f-hotbar-extra f-frame-steel' }, slots.slice(SLOTS).map((s) => s.el));
  const renderKeys = () => {
    extras = keymap.extras().filter((x) => { const f = refOf(ctx.s(), x.ref); return f.skill || f.item; }).slice(0, EXTRA_SLOTS);
    slots.forEach((sl, i) => { const b = bindAt(i); text(sl.keyEl, b ? keymap.label(b) : ''); toggle(sl.el, 'off', !b); });
    toggle(extraBar, 'on', extras.length > 0);
  };
  const freshNote = h('div', { class: 'f-fresh' });

  const activate = (i: number) => {
    pulse(slots[i].el, 'press');
    const b = bindAt(i); if (b) perform(b);
  };
  const onDrop = (slot: number, d: DropEventDetail) => {
    const me = ctx.s().me; if (!me) return;
    const bind = payloadBind(d.payload);
    const ref = keyRef(bind); const from = slotOf(bind);
    if (slot >= SLOTS) { // onto a skill or item that sits on its own key: take over that key
      const code = extras[slot - SLOTS]?.code;
      if (!code || (!ref && from < 0)) return;
      ctx.sfx('ui_click'); keymap.put(code, bind, d.payload.kind === 'bind' || from >= 0); return;
    }
    if (from === slot || (from < 0 && !ref)) return;
    ctx.sfx('ui_click');
    if (from >= 0) {
      const other = me.hotbar[slot] ?? null;
      ctx.store.send({ t: 'setHotbar', slot, ref: me.hotbar[from] ?? null });
      ctx.store.send({ t: 'setHotbar', slot: from, ref: other });
    } else {
      ctx.store.send({ t: 'setHotbar', slot, ref });
      if (d.payload.kind === 'bind' && d.payload.code) keymap.clear(d.payload.code); // it moved here from its own key
    }
    pulse(slots[slot].el, 'dropped');
  };

  // ---------------- menu dock ----------------
  const DOCK = ['stats', 'inventory', 'skills', 'quests', 'party', 'clan', 'court', 'rivals', 'card', 'stall', 'market', 'map', 'keys', 'settings'] as const;
  const dockTip = (label: string, a: Action) => h('div', { class: 'f-tipc f-tip-mini' }, label, keymap.label(a) ? h('span', { class: 'f-key' }, keymap.label(a)) : null);
  const dockBtns = new Map<WinId, HTMLElement>();
  const dock = h('div', { class: 'f-dock' }, DOCK.map((id) => {
    const d: Action = `win:${id}`;
    const b = h('button', {
      class: 'f-dock-btn', type: 'button', tip: () => dockTip(ACTION_INFO[d].label, d),
      onclick: () => { const w = ctx.s().windows; ctx.sfx(w[id] ? 'ui_close' : 'ui_open'); ctx.store.set({ windows: { ...w, [id]: !w[id] } }); },
    }, glyphImg(ACTION_INFO[d].glyph!, '#d8d0ea', 'f-dock-glyph'), h('i', { class: 'f-dock-badge' }));
    dockBtns.set(id, b);
    return b;
  }));

  const homeBtn = h('button', {
    class: 'f-dock-btn f-dock-home', type: 'button', 'aria-label': 'Home',
    tip: () => dockTip('Home · all your names', 'home'),
    onclick: () => goHome(ctx),
  }, glyphImg('home', tint('home'), 'f-dock-glyph'));
  dock.prepend(homeBtn);

  const el = h('div', { class: 'f-hud' },
    h('div', { class: 'f-hud-tl' }, pf, buffs),
    h('div', { class: 'f-hud-tr' }, mm),
    h('div', { class: 'f-hud-bottom' }, status, h('div', { class: 'f-hud-br' }, freshNote, dock, extraBar, hotbar)),
    xpWrap);

  // ---------------- server events ----------------
  scope.add(ctx.store.on('snapshot', (m) => {
    players = m.players;
    for (const p of m.players) if (p.staff) ctx.staff.add(p.name);
    mmDirty = true;
    renderBuffs();
  }));
  scope.add(ctx.store.on('skillFx', (m) => {
    if (m.casterId !== ctx.s().myId) return;
    const me = ctx.s().me; const sk = me?.skills.find((s) => s.id === m.skillId);
    if (sk) for (const sl of slots) if (sl.ref === sk.id) sl.art.fire();
    if (sk && fresh.delete(sk.id)) renderFresh(ctx.s());
    if (sk && sk.cooldownMs > 0) cdEnd.set(sk.id, { end: performance.now() + sk.cooldownMs, total: sk.cooldownMs });
    for (const c of m.skill.components) {
      if (c.type === 'buff') timed.set(`${m.skillId}:${c.stat}`, { id: `${m.skillId}:${c.stat}`, label: `${m.skill.name}: +${c.pct}% ${c.stat}`, color: m.skill.visual.primary, glyph: 'star', until: Date.now() + c.durationMs, total: c.durationMs, debuff: false });
      if (c.type === 'transform') timed.set(`${m.skillId}:tf`, { id: `${m.skillId}:tf`, label: `${m.skill.name}`, color: m.skill.visual.primary, glyph: c.visual, until: Date.now() + c.durationMs, total: c.durationMs, debuff: false });
    }
    renderHotbar(ctx.s(), true); renderBuffs();
  }));
  scope.add(ctx.store.on('levelUp', () => pulse(lvBox, 'up')));
  scope.add(ctx.store.on('advancement', (m) => {
    fresh.clear();
    for (const sk of m.newSkills) if (sk.kind !== 'passive') fresh.add(sk.id);
  }));

  // ---------------- renderers ----------------
  /** Point at the new attacks and the keys that play them, until each was used once. */
  const renderFresh = (s: ClientState) => {
    const me = s.me!;
    slots.forEach((sl, i) => toggle(sl.el, 'fresh', !!refAt(s, i) && fresh.has(refAt(s, i)!)));
    const mine = [...fresh].filter((id) => me.skills.some((k) => k.id === id));
    toggle(freshNote, 'on', mine.length > 0 && !s.advancement);
    if (!mine.length) return;
    const keyOf = (id: string) => slots.flatMap((_, i) => { const b = bindAt(i); return b && refAt(s, i) === id ? [keymap.label(b)] : []; }).find(Boolean);
    const keys = mine.map(keyOf).filter((k): k is string => !!k);
    const loose = mine.length - keys.length; const book = keymap.label('win:skills');
    replace(freshNote, h('b', null, mine.length === 1 ? 'New skill' : `${mine.length} new skills`),
      keys.length ? h('span', null, 'Press ', keys.map((k) => h('span', { class: 'f-key' }, k))) : null,
      loose > 0 ? h('span', null, book ? h('span', { class: 'f-key' }, book) : 'Open Skills', ` to place ${keys.length ? `${loose} more` : 'them'}`) : null);
  };

  const renderFrame = (s: ClientState) => {
    const me = s.me!; const rank = me.rank;
    pf.style.setProperty('--rc', RANK_COLORS[rank]);
    const look = ctx.lookOf(me);
    const src = safe(() => ctx.portrait(look, 48), '');
    if (pfPortrait.getAttribute('src') !== src) pfPortrait.src = src;
    const badge = ctx.rankBadge(rank, 16);
    if (pfBadge.getAttribute('src') !== badge) pfBadge.src = badge;
    text(pfName, me.genome.display);
    text(pfClass, RANK_CLASS_NAME[rank]);
    const nextLv = nextJobLevel(me);
    text(pfJob, me.job.title);
    text(pfNext, jobReady(me) ? 'New job ready' : nextLv ? `Next job at Lv ${nextLv}` : 'Final job');
    toggle(pfNext, 'ready', jobReady(me));
    if (rank === 'S') { fpBar.set(1, 1); fpNext.className = 'f-pf-fp-next star'; text(fpNext, '★'); text(fpText, `${fmtNum(me.fatePoints)} FP · Sovereign seat`); }
    else {
      const next = RANKS[RANKS.indexOf(rank) + 1] as Rank;
      fpBar.set(me.fatePoints, me.fpToPromote);
      fpNext.className = `f-pf-fp-next f-rank-letter sm rk-${next}`; text(fpNext, next);
      text(fpText, `${fmtNum(me.fatePoints)} / ${fmtNum(me.fpToPromote)} FP`);
    }
  };

  const renderBars = (s: ClientState) => {
    const me = s.me!;
    hp.set(me.hp, me.derived.maxHp);
    mp.set(me.mp, me.derived.maxMp);
    text(lvNum, me.level);
    xp.set(me.xp, me.xpToNext, `EXP ${fmtNum(me.xp)} / ${fmtNum(me.xpToNext)}  ·  ${(Math.floor((me.xp / Math.max(1, me.xpToNext)) * 10000) / 100).toFixed(2)}%`);
    toggle(dockBtns.get('stats')!, 'badge', me.freeStatPoints > 0);
    for (const [id, b] of dockBtns) toggle(b, 'on', !!s.windows[id]);
  };

  const refOf = (s: ClientState, ref: string | null): { skill?: SkillDef; item?: ItemDef } => {
    if (!ref || !s.me) return {};
    const skill = s.me.skills.find((k) => k.id === ref);
    if (skill) return { skill };
    const item = ctx.item(ref);
    return item ? { item } : {};
  };

  const renderHotbar = (s: ClientState, force = false) => {
    const me = s.me!;
    slots.forEach((sl, i) => {
      const ref = refAt(s, i);
      const { skill, item } = refOf(s, ref);
      if (sl.ref !== ref || force) {
        sl.ref = ref;
        const src = item && !skill ? ctx.itemIcon(item.id) : '';
        const artKey = skill ? `${skill.id}|${skill.rarity}|${skill.components.length}|${JSON.stringify(skill.visual)}` : '';
        if (sl.artKey !== artKey) { sl.artKey = artKey; sl.art.set(skill ?? null); }
        toggle(sl.art.el, 'on', !!skill);
        if (src) { if (sl.icon.getAttribute('src') !== src) sl.icon.src = src; sl.icon.style.visibility = ''; }
        else { sl.icon.removeAttribute('src'); sl.icon.style.visibility = 'hidden'; }
        (sl.el as HTMLElement & { __tip?: () => Node | null }).__tip = skill ? () => skillTip(skill, ctx.s().me?.mp) : item ? () => itemTip(ctx, item) : undefined;
        toggle(sl.el, 'empty', !ref);
        toggle(sl.el, 'passive', skill?.kind === 'passive');
        toggle(sl.el, 'ult', skill?.kind === 'ultimate');
        toggle(sl.el, 'rare', !!skill && skill.kind !== 'ultimate' && (skill.rarity === 'epic' || skill.rarity === 'legendary' || skill.rarity === 'mythic'));
      }
      toggle(sl.el, 'nomp', !!skill && me.mp < skill.mpCost);
      if (item) {
        const n = me.inventory.filter((e) => e.itemId === item.id).reduce((a, e) => a + e.qty, 0);
        text(sl.qty, n ? String(n) : '0'); toggle(sl.el, 'none', n === 0);
      } else { text(sl.qty, ''); toggle(sl.el, 'none', false); }
      const cd = skill ? cdEnd.get(skill.id) : undefined;
      sl.art.rest(!!cd || (!!skill && me.mp < skill.mpCost));
      const key = cd ? `${skill!.id}:${cd.end}` : '';
      if (key !== sl.cdKey) {
        sl.cdKey = key;
        if (cd) {
          const left = cd.end - performance.now();
          setVar(sl.cd, '--dur', `${cd.total}ms`); setVar(sl.cd, '--delay', `${-(cd.total - left)}ms`);
          sl.el.classList.remove('ready'); pulse(sl.el, 'cooling');
        } else sl.el.classList.remove('cooling');
      }
    });
  };

  // cooldown countdown text (only while something is cooling)
  scope.interval(() => {
    if (!cdEnd.size) return;
    const now = performance.now();
    slots.forEach((sl) => {
      const cd = sl.ref ? cdEnd.get(sl.ref) : undefined;
      if (!cd) { text(sl.cdText, ''); return; }
      const left = cd.end - now;
      if (left <= 0) { cdEnd.delete(sl.ref!); sl.cdKey = ''; text(sl.cdText, ''); sl.el.classList.remove('cooling'); sl.art.rest(false); pulse(sl.el, 'ready'); }
      else text(sl.cdText, left >= 10000 ? String(Math.ceil(left / 1000)) : (left / 1000).toFixed(1));
    });
  }, 100);

  const renderBuffs = () => {
    const now = Date.now();
    const myId = ctx.s().myId;
    const meSnap = players.find((p) => p.id === myId);
    for (const [k, b] of timed) if (b.until <= now) timed.delete(k);
    const list: Buff[] = [...timed.values()];
    for (const st of meSnap?.statuses ?? []) {
      const m = STATUS_META[st as StatusId];
      list.push({ id: `st:${st}`, label: m?.label ?? st, color: m?.color ?? '#fff', glyph: 'bang', until: 0, total: 0, debuff: true });
    }
    keyedList(buffs, list, (b) => b.id, (b) => {
      const e = h('div', { class: cx('f-buff', b.debuff && 'debuff'), style: { '--bc': b.color }, tip: () => h('div', { class: 'f-tipc f-tip-mini' }, b.label, b.until ? h('span', { class: 'f-dim' }, ` ${fmtSecs(Math.max(0, b.until - Date.now()))}`) : null) },
        h('img', { src: glyphUrl(b.glyph, { primary: b.color }), alt: '' }), h('div', { class: 'f-buff-time' }));
      return e;
    }, (e, b) => {
      const t = e.querySelector('.f-buff-time') as HTMLElement;
      if (b.until) { const left = b.until - now; text(t, left > 60000 ? `${Math.ceil(left / 60000)}m` : `${Math.ceil(left / 1000)}`); toggle(e, 'ending', left < 5000); }
    });
  };
  scope.interval(renderBuffs, 500);

  const drawMinimap = (s: ClientState) => {
    const map = s.map; if (!map) return;
    const u = ctx.unit();
    const W = 116; const H = Math.round(Math.max(36, Math.min(64, (W * map.height) / map.width)));
    // texels per UI unit = device pixels per rem, so the vector map is 1:1 with the screen at any scale / DPR
    const R = Math.max(2, Math.min(8, Math.ceil(u * (window.devicePixelRatio || 1))));
    if (mmCanvas.width !== W * R || mmCanvas.height !== H * R) { mmCanvas.width = W * R; mmCanvas.height = H * R; mmCanvas.style.width = `${W}rem`; mmCanvas.style.height = `${H}rem`; }
    const g = mmCanvas.getContext('2d')!;
    g.setTransform(R, 0, 0, R, 0, 0);
    const sx = (W - 4) / map.width, sy = (H - 4) / map.height;
    const X = (x: number) => 2 + x * sx, Y = (y: number) => 2 + y * sy;
    const pill = (x: number, y: number, w: number, h: number) => { g.beginPath(); g.roundRect(x, y, w, h, Math.min(w, h) / 2); g.fill(); };
    const dot = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(52,44,84,0.55)'); bg.addColorStop(1, 'rgba(26,22,42,0.6)');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const p of map.platforms) {
      const ground = p.y >= map.groundY - 2;
      const w = Math.max(2, p.w * sx);
      if (ground) { g.fillStyle = '#2a2440'; g.fillRect(X(p.x), Y(p.y) + 1, w, H); }
      g.fillStyle = ground ? '#7a70a4' : '#a89ed0';
      pill(X(p.x), Y(p.y) - 0.5, w, ground ? 1.8 : 1.3);
    }
    g.strokeStyle = '#c0a070'; g.lineWidth = 0.8; g.lineCap = 'round';
    for (const r of map.ropes) { g.beginPath(); g.moveTo(X(r.x), Y(r.y1)); g.lineTo(X(r.x), Math.max(Y(r.y1) + 1, Y(r.y2))); g.stroke(); }
    for (const p of map.portals) {
      const c = p.rankReq ? RANK_COLORS[p.rankReq] : '#7fd4ff';
      g.fillStyle = c; g.globalAlpha = 0.35; dot(X(p.x), Y(p.y) - 2.2, 3); g.globalAlpha = 1;
      g.beginPath(); g.ellipse(X(p.x), Y(p.y) - 2.2, 1.4, 2.1, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; dot(X(p.x), Y(p.y) - 2.4, 0.6);
    }
    g.fillStyle = '#ffd84a';
    for (const n of map.npcs) dot(X(n.x), Y(n.y) - 2, 1.15);
    g.fillStyle = '#ff9f6a';
    for (const p of map.plots ?? []) if (s.stalls?.signs.some((q) => q.plotId === p.id)) g.fillRect(X(p.x) - 1.4, Y(p.y) - 3, 2.8, 2.4);
    const partyIds = new Set(s.party?.members.map((m) => m.id) ?? []);
    for (const p of players) {
      if (p.id === s.myId) continue;
      g.fillStyle = partyIds.has(p.id) ? '#6fd466' : 'rgba(255,255,255,0.85)';
      dot(X(p.x), Y(p.y) - 2, 1.3);
    }
    const me = players.find((p) => p.id === s.myId);
    if (me) {
      const t = (performance.now() / 400) % 2 < 1;
      g.fillStyle = 'rgba(255,214,90,0.3)'; dot(X(me.x), Y(me.y) - 2.5, t ? 4 : 3.2);
      g.fillStyle = '#07060c'; dot(X(me.x), Y(me.y) - 2.5, 2.4);
      g.fillStyle = t ? '#ffe68a' : '#ffc23a'; dot(X(me.x), Y(me.y) - 2.5, 1.7);
    }
  };
  scope.raf((now) => {
    if (now - mmLast < 100) return;
    mmLast = now;
    const s = ctx.s();
    if (s.screen === 'game' && (mmDirty || players.length)) { drawMinimap(s); mmDirty = false; }
  });

  // key-press flash on hotbar (casting itself is handled by the game core)
  scope.listen(window, 'keydown', (e) => {
    const hit = e.repeat || ctx.s().screen !== 'game' ? null : keymap.hit(e);
    if (!hit) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const i = slots.findIndex((_, n) => bindAt(n) === hit);
    if (i >= 0) pulse(slots[i].el, 'press');
  });

  const renderMapInfo = (s: ClientState) => {
    if (!s.map) return;
    text(mmName, s.map.name);
    text(mmLv, s.map.town ? 'Town' : `Lv ${s.map.levelRange[0]}–${s.map.levelRange[1]}`);
    mmDirty = true;
  };
  const renderPing = (s: ClientState) => {
    text(pingText, `${Math.round(s.ping)}ms`);
    pingDot.className = cx('f-ping-dot', s.ping < 90 ? 'good' : s.ping < 180 ? 'ok' : 'bad');
  };

  const update = (s: ClientState, prev: ClientState, force = false) => {
    if (!s.me) return;
    if (force || s.me.skills !== prev.me?.skills || s.itemDefs !== prev.itemDefs) renderKeys(); // a direct key shows only while its skill or item exists
    if (force || s.me !== prev.me) { renderFrame(s); renderBars(s); renderHotbar(s, force || s.me.skills !== prev.me?.skills); renderFresh(s); }
    else if (s.windows !== prev.windows) renderBars(s);
    if (s.advancement !== prev.advancement) renderFresh(s);
    if (force || s.map !== prev.map) renderMapInfo(s);
    if (force || s.ping !== prev.ping) renderPing(s);
    if (force || s.party !== prev.party) mmDirty = true;
  };
  update(ctx.s(), ctx.s(), true);
  scope.add(keymap.subscribe(() => { const s = ctx.s(); if (!s.me) return; renderKeys(); renderHotbar(s, true); renderFresh(s); }));
  renderBuffs();
  void pct;
  return { el, update: (s, prev) => update(s, prev), destroy: () => scope.dispose() };
}
