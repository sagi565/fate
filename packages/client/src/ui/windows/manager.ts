// ============================================================================
// Draggable windows bound to ClientState.windows. Positions persist (localStorage)
// in UI-pixel units so they survive window resizes and scale changes.
// ============================================================================
import type { ClientState } from '../../contracts';
import { h, clamp, Scope } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { closeX } from '../core/widgets';
import { glyphImg } from '../core/icons';
import { keyHint } from '../core/keys';
import type { Bind } from '../../core/keymap';

export type WinId = keyof ClientState['windows'];

export interface WinContent {
  /** Called on open (force=true) and on every store change while open. */
  update(s: ClientState, prev: ClientState, force: boolean): void;
  destroy?(): void;
}
export interface WinDef {
  id: WinId; title: string; glyph: string; width: number;
  /** default top-left in UI px given the viewport size in UI px */
  pos(vw: number, vh: number): { x: number; y: number };
  build(ctx: Ctx, body: HTMLElement, win: WinHandle): WinContent;
}
export interface WinHandle { el: HTMLElement; setTitle(t: string): void; close(): void; front(): void }

const POS_KEY = 'fate.ui.win.';
let zTop = 10;

export function createWindowManager(ctx: Ctx, defs: WinDef[]): { update(s: ClientState, prev: ClientState): void; destroy(): void; anyOpen(): boolean } {
  const scope = new Scope();
  const live = new Map<WinId, { el: HTMLElement; content: WinContent; x: number; y: number; z: number }>();

  const setOpen = (id: WinId, open: boolean) => ctx.store.set({ windows: { ...ctx.s().windows, [id]: open } });

  const vp = () => { const u = ctx.unit(); return { vw: innerWidth / u, vh: innerHeight / u }; };
  const place = (w: { el: HTMLElement; x: number; y: number }) => {
    const { vw, vh } = vp();
    const r = w.el.getBoundingClientRect(); const u = ctx.unit();
    const ww = r.width / u || 120, wh = r.height / u || 60;
    w.x = Math.round(clamp(w.x, -ww + 40, vw - 40));
    w.y = Math.round(clamp(w.y, 0, vh - 24));
    void wh;
    w.el.style.left = `${w.x}rem`; w.el.style.top = `${w.y}rem`;
  };

  const build = (def: WinDef) => {
    const titleEl = h('span', { class: 'f-win-title' }, def.title);
    const head = h('div', { class: 'f-win-head' },
      glyphImg(def.glyph, '#f1d79a', 'f-win-glyph'), titleEl,
      keyHint(scope, `win:${def.id}` as Bind, 'f-key-dim'),
      closeX(ctx, () => setOpen(def.id, false)));
    const body = h('div', { class: 'f-win-body' });
    const el = h('section', { class: 'f-win f-frame-panel', style: { width: `${def.width}rem` }, dataset: { win: def.id } }, head, body);
    const saved = (() => { try { return JSON.parse(localStorage.getItem(POS_KEY + def.id) ?? 'null') as { x: number; y: number } | null; } catch { return null; } })();
    const { vw, vh } = vp();
    const start = saved ?? def.pos(vw, vh);
    const w = { el, content: null as unknown as WinContent, x: start.x, y: start.y, z: ++zTop };
    const handle: WinHandle = {
      el, setTitle: (t) => { titleEl.textContent = t; }, close: () => setOpen(def.id, false),
      front: () => { w.z = ++zTop; el.style.zIndex = String(w.z); },
    };
    el.addEventListener('pointerdown', () => handle.front());
    head.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      const u = ctx.unit(); const ox = e.clientX / u - w.x, oy = e.clientY / u - w.y;
      el.classList.add('dragging');
      const move = (ev: PointerEvent) => { w.x = ev.clientX / u - ox; w.y = ev.clientY / u - oy; place(w); };
      const up = () => {
        el.classList.remove('dragging');
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
        localStorage.setItem(POS_KEY + def.id, JSON.stringify({ x: w.x, y: w.y }));
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
    head.addEventListener('dblclick', () => { localStorage.removeItem(POS_KEY + def.id); const p = def.pos(vp().vw, vp().vh); w.x = p.x; w.y = p.y; place(w); });
    ctx.layers.windows.appendChild(el);
    w.content = def.build(ctx, body, handle);
    live.set(def.id, w);
    place(w);
    return w;
  };

  const byId = new Map(defs.map((d) => [d.id, d] as const));

  ctx.closers.push({
    p: 10,
    fn: () => {
      const open = [...live.entries()].filter(([id]) => ctx.s().windows[id]).sort((a, b) => b[1].z - a[1].z);
      if (!open.length) return false;
      ctx.sfx('ui_close'); setOpen(open[0][0], false); return true;
    },
  });
  scope.listen(window, 'resize', () => live.forEach((w) => place(w)));

  return {
    update(s, prev) {
      for (const def of defs) {
        const open = s.windows[def.id];
        const was = prev.windows?.[def.id] ?? false;
        let w = live.get(def.id);
        if (open && !w) w = build(def);
        if (!w) continue;
        if (open !== was || (open && !w.el.classList.contains('open'))) {
          if (open) {
            w.z = ++zTop; w.el.style.zIndex = String(w.z);
            w.el.classList.remove('closing'); w.el.classList.add('open');
            w.content.update(s, prev, true); place(w);
          } else if (w.el.classList.contains('open')) {
            w.el.classList.remove('open'); w.el.classList.add('closing');
          }
        } else if (open) w.content.update(s, prev, false);
      }
      void byId;
    },
    anyOpen: () => defs.some((d) => ctx.s().windows[d.id]),
    destroy() { scope.dispose(); live.forEach((w) => { w.content.destroy?.(); w.el.remove(); }); live.clear(); },
  };
}
