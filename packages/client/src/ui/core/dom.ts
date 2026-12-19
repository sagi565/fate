// ============================================================================
// Tiny DOM toolkit for the Fate overlay: hyperscript, list helpers, timers.
// No framework — every widget is a function returning a component {el,update,destroy}.
// ============================================================================

export type Child = Node | string | number | null | undefined | false | Child[];
type Handler = (ev: never) => void;

export interface Props {
  class?: string | (string | false | null | undefined)[];
  style?: string | Record<string, string | number>;
  /** Tooltip provider: called when the pointer rests on the element. */
  tip?: () => Node | string | null;
  dataset?: Record<string, string>;
  [key: string]: unknown;
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) applyProps(el, props);
  append(el, children);
  return el;
}

export function applyProps(el: HTMLElement, props: Props): void {
  for (const key in props) {
    const v = props[key];
    if (v === undefined || v === null) continue;
    // `false` is meaningful for DOM properties (draggable, disabled…) but means "omit" for attributes/classes
    if (v === false && (!(key in el) || key === 'class' || key === 'style')) continue;
    if (key === 'class') el.className = Array.isArray(v) ? cx(...(v as string[])) : String(v);
    else if (key === 'style') {
      if (typeof v === 'string') el.style.cssText = v;
      else for (const [k, val] of Object.entries(v as Record<string, string | number>)) {
        if (k.startsWith('--')) el.style.setProperty(k, String(val));
        else (el.style as unknown as Record<string, string>)[k] = String(val);
      }
    } else if (key === 'tip') (el as TipHost).__tip = v as TipHost['__tip'];
    else if (key === 'dataset') Object.assign(el.dataset, v);
    else if (key.startsWith('on') && typeof v === 'function') el.addEventListener(key.slice(2).toLowerCase(), v as Handler as EventListener);
    else if (key in el && key !== 'list') (el as unknown as Record<string, unknown>)[key] = v;
    else el.setAttribute(key, v === true ? '' : String(v));
  }
}

export function append(el: Node, children: Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
}

export function replace(el: Node, ...children: Child[]): void {
  while (el.firstChild) el.removeChild(el.firstChild);
  append(el, children);
}

export interface TipHost extends HTMLElement { __tip?: () => Node | string | null }

export function text(el: HTMLElement, value: string | number): void {
  const s = String(value);
  if (el.textContent !== s) el.textContent = s;
}

/** Set a CSS custom property only when it changed (avoids style recalcs). */
export function setVar(el: HTMLElement, name: string, value: string | number): void {
  const s = String(value);
  if (el.style.getPropertyValue(name) !== s) el.style.setProperty(name, s);
}

export function toggle(el: Element, cls: string, on: boolean): void {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}

/** Restart a CSS animation class (e.g. flash) by forcing a reflow. */
export function pulse(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A scope that collects disposers so a component can tear everything down at once. */
export class Scope {
  private fns: (() => void)[] = [];
  add(fn: () => void): void { this.fns.push(fn); }
  listen<K extends keyof WindowEventMap>(target: Window, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions): void;
  listen<K extends keyof DocumentEventMap>(target: Document, type: K, fn: (e: DocumentEventMap[K]) => void, opts?: AddEventListenerOptions): void;
  listen<K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions): void;
  listen(target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions): void {
    target.addEventListener(type, fn as EventListener, opts);
    this.fns.push(() => target.removeEventListener(type, fn as EventListener, opts));
  }
  timeout(fn: () => void, ms: number): number {
    const id = window.setTimeout(fn, ms);
    this.fns.push(() => clearTimeout(id));
    return id;
  }
  interval(fn: () => void, ms: number): number {
    const id = window.setInterval(fn, ms);
    this.fns.push(() => clearInterval(id));
    return id;
  }
  raf(fn: (t: number) => boolean | void): void {
    let id = 0; let alive = true;
    const loop = (t: number) => { if (!alive) return; if (fn(t) === false) return; id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    this.fns.push(() => { alive = false; cancelAnimationFrame(id); });
  }
  dispose(): void { const f = this.fns; this.fns = []; for (let i = f.length - 1; i >= 0; i--) f[i](); }
}

/** Keyed list reconciliation: reuses nodes by key, creates/removes as needed, keeps order. */
export function keyedList<T>(parent: HTMLElement, items: T[], key: (t: T) => string, create: (t: T) => HTMLElement, update?: (el: HTMLElement, t: T) => void): void {
  const existing = new Map<string, HTMLElement>();
  for (const child of Array.from(parent.children) as HTMLElement[]) if (child.dataset.key) existing.set(child.dataset.key, child);
  let prev: HTMLElement | null = null;
  for (const it of items) {
    const k = key(it);
    let el = existing.get(k);
    if (el) { existing.delete(k); update?.(el, it); }
    else { el = create(it); el.dataset.key = k; }
    const want: ChildNode | null = prev ? prev.nextSibling : parent.firstChild;
    if (want !== el) parent.insertBefore(el, want);
    prev = el;
  }
  for (const el of existing.values()) el.remove();
}
