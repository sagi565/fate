// Global tooltip: any element with a `tip` provider (see dom.h) shows a framed tooltip on hover.
import { h, replace, type TipHost } from './dom';

export function installTooltip(root: HTMLElement, layer: HTMLElement): () => void {
  const box = h('div', { class: 'f-tip f-frame-tooltip' });
  layer.appendChild(box);
  let host: TipHost | null = null;
  let timer = 0;
  let watch = 0;
  let mx = 0, my = 0;

  const place = () => {
    const pad = 14;
    const r = box.getBoundingClientRect();
    let x = mx + pad, y = my + pad;
    if (x + r.width > innerWidth - 4) x = mx - r.width - pad;
    if (y + r.height > innerHeight - 4) y = Math.max(4, innerHeight - r.height - 4);
    box.style.transform = `translate(${Math.round(Math.max(4, x))}px, ${Math.round(y)}px)`;
  };
  const show = () => {
    if (!host?.__tip || !host.isConnected) return;
    const content = host.__tip();
    if (content === null || content === '') return;
    replace(box, content);
    box.classList.add('on');
    place();
    // a used item re-renders its grid and a window can close by key: no mouse event says the host is gone
    clearInterval(watch);
    watch = window.setInterval(() => { if (!host || host.getClientRects().length === 0) hide(); }, 200);
  };
  const hide = () => { clearTimeout(timer); clearInterval(watch); host = null; box.classList.remove('on'); };

  const over = (e: MouseEvent) => {
    let t = e.target as HTMLElement | null;
    while (t && t !== root && !(t as TipHost).__tip) t = t.parentElement;
    const next = t && t !== root ? (t as TipHost) : null;
    if (next === host) return;
    hide();
    if (next) { host = next; timer = window.setTimeout(show, 140); }
  };
  const move = (e: MouseEvent) => { mx = e.clientX; my = e.clientY; if (box.classList.contains('on')) place(); };
  root.addEventListener('mouseover', over);
  window.addEventListener('mousemove', move, { passive: true });
  window.addEventListener('pointerdown', hide, true);
  window.addEventListener('wheel', hide, { passive: true });
  return () => { root.removeEventListener('mouseover', over); window.removeEventListener('mousemove', move); window.removeEventListener('pointerdown', hide, true); box.remove(); };
}

/** Refresh the tooltip if its host re-rendered (call after a list rebuild). */
export function refreshTip(): void { /* hosts re-query their provider lazily on next hover */ }
