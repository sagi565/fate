// Settings & World Map windows.
import type { ClientState } from '../../contracts';
import { h, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { sectionTitle, button } from '../core/widgets';
import { settings, type UiSettings } from '../core/settings';
import { fullscreen } from '../../core/fullscreen';
import { RANK_COLORS } from '../core/format';
import { glyphImg } from '../core/icons';
import type { WinDef } from './manager';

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

const KEYS: [string, string][] = [
  ['← →', 'Move'], ['↑ ↓', 'Climb · ↑ enter portal'], ['Space', 'Jump'], ['Z', 'Basic attack'], ['X', 'Pick up'], ['1 – 0', 'Hotbar'],
  ['I', 'Inventory'], ['K', 'Skills'], ['J', 'Character'], ['L', 'Quests'], ['P', 'Party'], ['G', 'Clan'], ['M', 'World map'], ['O', 'Settings'], ['Enter', 'Chat'], ['Esc', 'Close'], ['F11', 'Fullscreen'],
];

export const settingsWindow: WinDef = {
  id: 'settings', title: 'Settings', glyph: 'gear', key: 'O', width: 236,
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
    body.append(
      sectionTitle('Audio'), slider(ctx, 'Master', 'master'), slider(ctx, 'Music', 'music'), slider(ctx, 'Effects', 'sfx'),
      ...(fullscreen.supported() ? [sectionTitle('Display'), h('div', { class: 'f-set-row' }, fs)] : []),
      sectionTitle('Interface'), h('div', { class: 'f-set-row' }, h('span', null, 'UI scale'), scaleRow), h('div', { class: 'f-set-row' }, fade),
      sectionTitle('Controls'), h('div', { class: 'f-keys' }, KEYS.map(([k, v]) => h('div', { class: 'f-keys-row' }, h('span', { class: 'f-key' }, k), h('span', null, v)))),
      h('div', { class: 'f-row-end' }, button(ctx, 'Reset window positions', () => { Object.keys(localStorage).filter((k) => k.startsWith('fate.ui.win.')).forEach((k) => localStorage.removeItem(k)); ctx.store.toast('info', 'Window positions reset. Reopen windows to apply.'); }, { small: true, kind: 'ghost' })));
    return { update() { /* static */ }, destroy() { offFs(); } };
  },
};

export const mapWindow: WinDef = {
  id: 'map', title: 'World Map', glyph: 'eye', key: 'M', width: 360,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 180), y: Math.round(Math.max(30, vh / 2 - 130)) }),
  build(ctx: Ctx, body) {
    const canvas = h('canvas', { class: 'f-wm-canvas' });
    const info = h('div', { class: 'f-wm-info' });
    const links = h('div', { class: 'f-wm-links' });
    body.append(h('div', { class: 'f-wm-view' }, canvas), info, links);
    const draw = (s: ClientState) => {
      const map = s.map; if (!map) return;
      const W = 340, H = Math.round(Math.max(90, Math.min(150, (W * map.height) / map.width)));
      canvas.width = W; canvas.height = H; canvas.style.width = `${W}rem`; canvas.style.height = `${H}rem`;
      const g = canvas.getContext('2d')!;
      const sx = (W - 8) / map.width, sy = (H - 8) / map.height;
      const X = (x: number) => Math.round(4 + x * sx), Y = (y: number) => Math.round(4 + y * sy);
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1c1838'); sky.addColorStop(1, '#2e2650');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.025)'; for (let x = 0; x < W; x += 8) g.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 8) g.fillRect(0, y, W, 1);
      for (const p of map.platforms) {
        const ground = p.y >= map.groundY - 2; const w = Math.max(3, Math.round(p.w * sx));
        if (ground) { g.fillStyle = '#3a3256'; g.fillRect(X(p.x), Y(p.y), w, H); g.fillStyle = '#7a70a8'; g.fillRect(X(p.x), Y(p.y), w, 2); }
        else { g.fillStyle = '#07060c'; g.fillRect(X(p.x) - 1, Y(p.y) - 1, w + 2, 4); g.fillStyle = '#a89ed0'; g.fillRect(X(p.x), Y(p.y), w, 2); }
      }
      g.fillStyle = '#c0a070'; for (const r of map.ropes) g.fillRect(X(r.x), Y(r.y1), 1, Math.max(1, Y(r.y2) - Y(r.y1)));
      for (const p of map.portals) {
        const c = p.rankReq ? RANK_COLORS[p.rankReq] : '#7fd4ff';
        g.fillStyle = '#07060c'; g.fillRect(X(p.x) - 3, Y(p.y) - 9, 7, 9);
        g.fillStyle = c; g.fillRect(X(p.x) - 2, Y(p.y) - 8, 5, 8);
        g.fillStyle = '#ffffff'; g.fillRect(X(p.x), Y(p.y) - 6, 1, 4);
      }
      for (const n of map.npcs) { g.fillStyle = '#07060c'; g.fillRect(X(n.x) - 2, Y(n.y) - 6, 5, 6); g.fillStyle = '#ffd84a'; g.fillRect(X(n.x) - 1, Y(n.y) - 5, 3, 4); }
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
        h('div', { class: 'f-wm-legend' }, h('i', { class: 'npc' }), 'NPC', h('i', { class: 'portal' }), 'Portal', h('i', { class: 'rope' }), 'Rope'));
    };
    void button;
    return { update(s, prev, force) { if (force || s.map !== prev.map) render(s); } };
  },
};
