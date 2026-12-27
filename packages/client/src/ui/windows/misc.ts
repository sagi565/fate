// Settings & World Map windows.
import type { ClientState } from '../../contracts';
import { h, replace, cx, Scope } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { sectionTitle, button } from '../core/widgets';
import { settings, type UiSettings } from '../core/settings';
import { fullscreen } from '../../core/fullscreen';
import { RANK_COLORS } from '../core/format';
import { glyphImg } from '../core/icons';
import { keymap, type Action } from '../../core/keymap';
import type { WinDef } from './manager';
import { loginCodeMaker } from '../screens/loginCode';

function slider(ctx: Ctx, label: string, key: 'master' | 'music' | 'sfx'): HTMLElement {
  const val = h('b', { class: 'f-sl-val' });
  const input = h('input', { class: 'f-range', type: 'range', min: '0', max: '100', step: '5' });
  const sync = () => { const v = Math.round(settings.get()[key] * 100); input.value = String(v); val.textContent = `${v}%`; input.style.setProperty('--r', String(v / 100)); };
  input.addEventListener('input', () => { settings.set({ [key]: Number(input.value) / 100 } as Partial<UiSettings>); sync(); });
  input.addEventListener('change', () => ctx.sfx('ui_click'));
  input.addEventListener('keydown', (e) => e.stopPropagation());
  sync();
  return h('label', { class: 'f-sl' }, h('span', { class: 'f-sl-label' }, label), input, val);
}

/** The controls list: always the keys in use right now. */
function controls(): HTMLElement[] {
  const k = (...b: Action[]) => b.map((x) => keymap.label(x)).filter(Boolean).join(' ');
  const rows: [string, string][] = [
    [k('left', 'right'), 'Move'], [k('up', 'down'), 'Climb · up enters a portal'], [k('jump'), 'Jump'], [k('attack'), 'Basic attack'], [k('pickup'), 'Pick up (automatic when near)'], [k('job'), 'Claim a new job'],
    ['Enter', 'Chat'], ['Esc', 'Close'], ['F11', 'Fullscreen'],
  ];
  return rows.filter(([key]) => key).map(([key, v]) => h('div', { class: 'f-keys-row' }, h('span', { class: 'f-key' }, key), h('span', null, v)));
}

export const settingsWindow: WinDef = {
  id: 'settings', title: 'Settings', glyph: 'gear', width: 236,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 118), y: Math.round(Math.max(40, vh / 2 - 140)) }),
  build(ctx: Ctx, body) {
    const scaleRow = h('div', { class: 'f-seg' });
    const renderScale = () => replace(scaleRow, ...([0, 1, 2, 3, 4] as UiSettings['scale'][]).map((v) =>
      h('button', { class: cx('f-seg-b', settings.get().scale === v && 'on'), type: 'button', onclick: () => { ctx.sfx('ui_click'); settings.set({ scale: v }); renderScale(); } }, v === 0 ? 'Auto' : `${v}×`)));
    renderScale();
    const fade = h('button', { class: 'f-check', type: 'button', onclick: () => { settings.set({ chatFade: !settings.get().chatFade }); ctx.sfx('ui_click'); fade.classList.toggle('on', settings.get().chatFade); } }, h('i'), 'Fade idle chat');
    fade.classList.toggle('on', settings.get().chatFade);
    const fs = h('button', { class: 'f-check', type: 'button', onclick: () => { ctx.sfx('ui_click'); void fullscreen.toggle(); } }, h('i'), 'Fullscreen (F11)');
    const syncFs = (on: boolean) => fs.classList.toggle('on', on);
    syncFs(fullscreen.get());
    const offFs = fullscreen.subscribe(syncFs);
    const scope = new Scope();
    const keyList = h('div', { class: 'f-keys' }, controls());
    scope.add(keymap.subscribe(() => replace(keyList, controls())));
    body.append(
      sectionTitle('Audio'), slider(ctx, 'Master', 'master'), slider(ctx, 'Music', 'music'), slider(ctx, 'Effects', 'sfx'),
      ...(fullscreen.supported() ? [sectionTitle('Display'), h('div', { class: 'f-set-row' }, fs)] : []),
      sectionTitle('Interface'), h('div', { class: 'f-set-row' }, h('span', null, 'UI scale'), scaleRow), h('div', { class: 'f-set-row' }, fade),
      sectionTitle('Account'), loginCodeMaker(ctx, scope),
      sectionTitle('Controls'), h('div', { class: 'f-set-row' }, button(ctx, 'Change keys', () => ctx.store.set({ windows: { ...ctx.s().windows, keys: true } }), { small: true }), h('span', { class: 'f-dim' }, 'Move any action, attack or item to any key')), keyList,
      h('div', { class: 'f-row-end' }, button(ctx, 'Reset window positions', () => { Object.keys(localStorage).filter((k) => k.startsWith('fate.ui.win.')).forEach((k) => localStorage.removeItem(k)); ctx.store.toast('info', 'Window positions reset. Reopen windows to apply.'); }, { small: true, kind: 'ghost' })));
    return { update() { /* static */ }, destroy() { offFs(); scope.dispose(); } };
  },
};

export const mapWindow: WinDef = {
  id: 'map', title: 'World Map', glyph: 'eye', width: 360,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 180), y: Math.round(Math.max(30, vh / 2 - 130)) }),
  build(ctx: Ctx, body) {
    const canvas = h('canvas', { class: 'f-wm-canvas' });
    const info = h('div', { class: 'f-wm-info' });
    const links = h('div', { class: 'f-wm-links' });
    body.append(h('div', { class: 'f-wm-view' }, canvas), info, links);
    const draw = (s: ClientState) => {
      const map = s.map; if (!map) return;
      const W = 340, H = Math.round(Math.max(90, Math.min(150, (W * map.height) / map.width)));
      // painted as vector shapes at device resolution (R texels per UI unit), never pixel-scaled
      const R = Math.max(2, Math.min(8, Math.ceil(ctx.unit() * (window.devicePixelRatio || 1))));
      canvas.width = W * R; canvas.height = H * R; canvas.style.width = `${W}rem`; canvas.style.height = `${H}rem`;
      const g = canvas.getContext('2d')!;
      g.setTransform(R, 0, 0, R, 0, 0);
      const sx = (W - 12) / map.width, sy = (H - 14) / map.height;
      const X = (x: number) => 6 + x * sx, Y = (y: number) => 8 + y * sy;
      const pill = (x: number, y: number, w: number, hh: number) => { g.beginPath(); g.roundRect(x, y, w, hh, Math.min(w, hh) / 2); g.fill(); };
      const dot = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1a1634'); sky.addColorStop(0.6, '#2a2349'); sky.addColorStop(1, '#3a2f58');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      const glow = g.createRadialGradient(W / 2, H * 0.15, 0, W / 2, H * 0.15, W * 0.6);
      glow.addColorStop(0, 'rgba(241,215,154,0.10)'); glow.addColorStop(1, 'rgba(241,215,154,0)');
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 0.5;
      g.beginPath(); for (let x = 10; x < W; x += 10) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 10; y < H; y += 10) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
      for (const p of map.platforms) {
        const ground = p.y >= map.groundY - 2; const w = Math.max(3, p.w * sx);
        if (ground) {
          const gr = g.createLinearGradient(0, Y(p.y), 0, H); gr.addColorStop(0, '#463c68'); gr.addColorStop(1, '#231d3a');
          g.fillStyle = gr; g.fillRect(X(p.x), Y(p.y), w, H);
          g.fillStyle = '#8a80b8'; pill(X(p.x), Y(p.y) - 0.6, w, 2);
        } else {
          g.fillStyle = 'rgba(7,6,12,0.55)'; pill(X(p.x) - 0.6, Y(p.y) - 0.4, w + 1.2, 3.4);
          g.fillStyle = '#b4aadc'; pill(X(p.x), Y(p.y) - 0.6, w, 2.2);
        }
      }
      g.strokeStyle = '#c8a878'; g.lineWidth = 1; g.lineCap = 'round';
      for (const r of map.ropes) { g.beginPath(); g.moveTo(X(r.x), Y(r.y1)); g.lineTo(X(r.x), Math.max(Y(r.y1) + 1, Y(r.y2))); g.stroke(); }
      for (const p of map.portals) {
        const c = p.rankReq ? RANK_COLORS[p.rankReq] : '#7fd4ff';
        const px = X(p.x), py = Y(p.y) - 5;
        const halo = g.createRadialGradient(px, py, 0, px, py, 9); halo.addColorStop(0, c + '88'); halo.addColorStop(1, c + '00');
        g.fillStyle = halo; dot(px, py, 9);
        g.fillStyle = 'rgba(7,6,12,0.7)'; g.beginPath(); g.ellipse(px, py, 3.6, 5.2, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = c; g.beginPath(); g.ellipse(px, py, 2.8, 4.4, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(px - 0.6, py - 0.8, 1, 2, 0, 0, Math.PI * 2); g.fill();
      }
      for (const n of map.npcs) {
        const nx = X(n.x), ny = Y(n.y) - 3.5;
        g.fillStyle = 'rgba(255,216,74,0.25)'; dot(nx, ny, 4.5);
        g.fillStyle = 'rgba(7,6,12,0.8)'; dot(nx, ny, 2.6);
        g.fillStyle = '#ffd84a'; dot(nx, ny, 2);
      }
      for (const p of map.plots ?? []) {
        const taken = s.stalls?.signs.some((q) => q.plotId === p.id);
        g.fillStyle = 'rgba(7,6,12,0.8)'; g.fillRect(X(p.x) - 2.6, Y(p.y) - 5, 5.2, 4.6);
        g.fillStyle = taken ? '#ff9f6a' : '#6d6680'; g.fillRect(X(p.x) - 2, Y(p.y) - 4.4, 4, 3.4);
      }
    };
    const render = (s: ClientState) => {
      const map = s.map; if (!map) return;
      draw(s);
      replace(info, h('div', { class: 'f-wm-name' }, map.name), h('div', { class: 'f-wm-meta' },
        h('span', null, map.town ? 'Town' : `Lv ${map.levelRange[0]}–${map.levelRange[1]}`), h('span', null, map.biome),
        map.pvp !== 'none' ? h('span', { class: 'f-wm-pvp' }, map.pvp === 'arena' ? 'Arena' : 'Contested · PvP') : h('span', null, 'Peaceful'),
        map.rankReq ? h('span', { style: { color: RANK_COLORS[map.rankReq] } }, `${map.rankReq}-rank+`) : null));
      replace(links, ...map.portals.map((p) => h('div', { class: cx('f-wm-link', p.rankReq && 'locked') },
        glyphImg(p.rankReq ? 'lock' : 'swirl', p.rankReq ? RANK_COLORS[p.rankReq] : '#7fd4ff', 'f-glyph-sm'),
        h('span', null, p.label), p.rankReq ? h('b', { style: { color: RANK_COLORS[p.rankReq] } }, `${p.rankReq}+`) : null)),
        h('div', { class: 'f-wm-legend' }, h('i', { class: 'npc' }), 'NPC', h('i', { class: 'portal' }), 'Portal', h('i', { class: 'rope' }), 'Rope', map.plots ? [h('i', { style: { background: '#ff9f6a' } }), 'Shop'] : null));
    };
    void button;
    return { update(s, prev, force) { if (force || s.map !== prev.map || s.stalls !== prev.stalls) render(s); } };
  },
};
