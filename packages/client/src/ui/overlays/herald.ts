// ============================================================================
// Herald: an S name was born and the whole world sees it. A short banner across
// the upper middle that never takes input. Births wait their turn, also behind
// the reveal ceremony (the newborn sees their own once they step into the world).
// ============================================================================
import './herald.css';
import type { S2C } from '@fate/shared';
import type { ClientState, Store } from '../../contracts';
import { h, Scope, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';

type HeraldMsg = Extract<S2C, { t: 'herald' }>;
interface Inbox { waiting: { msg: HeraldMsg; since: number }[]; wake: () => void }

const SHOW_MS = 5600;
const BUSY_MS = 3800;           // several are waiting: keep each one short
const OUT_MS = 500;
const MAP_TITLE_MS = 3500;      // the map's own title stands in the same place after every arrival
const YIELD_MS = 8000;          // longest we wait for another banner to finish
const STALE_MS = 180_000;       // old news is no news
const MAX_WAITING = 8;

const inboxes = new WeakMap<Store, Inbox>();

/** Collects heralds for as long as the UI lives: the overlay itself only exists on the game screen. */
export function holdHeralds(store: Store): () => void {
  const box: Inbox = { waiting: [], wake: () => {} };
  inboxes.set(store, box);
  const off = store.on('herald', (msg) => {
    box.waiting.push({ msg, since: performance.now() });
    if (box.waiting.length > MAX_WAITING) {
      const own = store.get().me?.genome.display;
      const i = box.waiting.findIndex((w) => w.msg.name !== own);
      box.waiting.splice(Math.max(0, i), 1);
    }
    box.wake();
  });
  return () => { off(); inboxes.delete(store); };
}

export function ordinalText(n: number): string {
  if (n === 1) return 'The first S name in this world';
  const t = n % 100;
  const end = t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${end} S name in this world`;
}

const SVG = 'http://www.w3.org/2000/svg';
/** One jagged bolt from the top edge down to the banner. */
function bolt(cls: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 60 100');
  svg.setAttribute('class', `f-herald-bolt ${cls}`);
  let x = 30, y = 0, d = 'M30 0';
  while (y < 100) {
    y = Math.min(100, y + 7 + Math.random() * 9);
    x = Math.max(6, Math.min(54, x + (Math.random() - 0.5) * 26));
    d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    if (Math.random() < 0.3) d += `l${((Math.random() - 0.5) * 30).toFixed(1)} 12M${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  for (const c of ['glow', 'core']) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d); p.setAttribute('class', c);
    svg.appendChild(p);
  }
  return svg;
}

export function createHerald(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const el = h('div', { class: 'f-herald' });
  const box = inboxes.get(ctx.store);
  let openAt = performance.now() + MAP_TITLE_MS;
  let showing = false;
  let timer = 0;
  let yieldUntil = 0;

  const later = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(pump, ms); };
  const otherBanner = () => !!ctx.layers.overlay.querySelector('.f-evb:not(.out), .f-center-stage > :not(.out)');

  function pump(): void {
    if (!box || showing) return;
    const now = performance.now();
    box.waiting = box.waiting.filter((w) => now - w.since < STALE_MS || w.msg.name === ctx.s().me?.genome.display);
    if (!box.waiting.length) { yieldUntil = 0; return; }
    if (now < openAt) { later(openAt - now); return; }
    if (ctx.s().advancement) { later(600); return; } // a ceremony of their own covers the screen
    if (otherBanner()) {
      yieldUntil ||= now + YIELD_MS;
      if (now < yieldUntil) { later(300); return; }
    }
    yieldUntil = 0;
    show(box.waiting.shift()!.msg, box.waiting.length > 1 ? BUSY_MS : SHOW_MS);
  }

  function show(m: HeraldMsg, ms: number): void {
    showing = true;
    const own = m.name === ctx.s().me?.genome.display;
    const src = ctx.portrait(ctx.lookFromGenome(m.look, m.rank, m.rankPower), 72);
    const label = h('span', null, m.name);
    const name = h('div', { class: 'f-herald-name' }, label);
    const { primary, accent, glow } = m.look.palette;
    const node = h('div', { class: cx('f-herald-card', own && 'own'), style: { '--p': primary, '--a': accent, '--g': glow } },
      h('div', { class: 'f-herald-sky' }),
      h('div', { class: 'f-herald-burst' }, h('i')),
      bolt('l'), bolt('r'),
      h('div', { class: 'f-herald-band' }),
      h('div', { class: 'f-herald-row' },
        h('div', { class: 'f-herald-face' }, src ? h('img', { src, alt: '' }) : null),
        h('div', { class: 'f-herald-text' },
          h('div', { class: 'f-herald-kicker' }, own ? 'The whole world hears your name' : 'A Sovereign is born'),
          name,
          m.concept ? h('div', { class: 'f-herald-concept' }, m.concept) : null,
          h('div', { class: 'f-herald-nth' }, ordinalText(m.ordinal)))),
      h('div', { class: 'f-herald-sparks' }, ...Array.from({ length: 22 }, () => h('i', {
        style: { left: `${4 + Math.random() * 92}%`, '--d': `${(0.3 + Math.random() * 2.6).toFixed(2)}s`, '--x': `${((Math.random() - 0.5) * 40).toFixed(0)}rem`, '--s': (0.5 + Math.random()).toFixed(2) },
      }))),
      h('div', { class: 'f-herald-flash' }));

    // The UI unit is a whole number of pixels; grow the banner to the same share of any screen.
    const fit = Math.min(innerWidth / 640, innerHeight / 360) / Math.max(0.1, ctx.unit());
    node.style.setProperty('zoom', String(Math.max(1, Math.min(1.9, fit))));
    el.replaceChildren(node);
    const fitName = () => {
      name.style.setProperty('--fit', '1');
      const w = label.offsetWidth, room = name.clientWidth;
      if (w > room && w > 0) name.style.setProperty('--fit', String(Math.max(0.3, (room / w) * 0.985)));
    };
    fitName();
    void document.fonts?.ready.then(() => { if (node.isConnected) fitName(); });
    el.classList.add('on');

    ctx.sfx('whoosh', 0.6);
    scope.timeout(() => ctx.sfx('boom', 0.9), 260);
    scope.timeout(() => ctx.sfx('rank_reveal', 0.7), 620);
    scope.timeout(() => {
      node.classList.add('out');
      el.classList.remove('on');
      scope.timeout(() => { node.remove(); showing = false; pump(); }, OUT_MS);
    }, ms);
  }

  scope.add(ctx.store.on('mapEnter', () => { openAt = performance.now() + MAP_TITLE_MS; }));
  if (box) box.wake = pump;
  pump();
  return {
    el,
    update() { /* driven by the inbox */ },
    destroy() { clearTimeout(timer); if (box?.wake === pump) box.wake = () => {}; scope.dispose(); },
  };
}
