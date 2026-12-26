// ============================================================================
// "A new job is ready": a golden call that stays above the HP bar from the moment
// a hero qualifies until the job is claimed. One key or click claims it anywhere;
// Archivist Oren in town still grants it too.
// ============================================================================
import type { ClientState } from '../../contracts';
import { h, Scope, toggle, text } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { jobReady, nextJobLevel } from '../core/jobs';
import { glyphImg } from '../core/icons';

export const JOB_KEY = 'f';
/** The forge answers within a few seconds; after this the call can be pressed again. */
const ANSWER_MS = 12_000;

export function createJobCall(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const title = h('b', null, 'New job ready');
  const sub = h('span', null);
  const btn = h('button', { class: 'f-jobcall', type: 'button', onclick: () => claim() },
    h('i', { class: 'f-jobcall-rays' }), glyphImg('crown', '#ffe08a', 'f-jobcall-glyph'),
    h('span', { class: 'f-jobcall-text' }, title, sub),
    h('span', { class: 'f-jobcall-go' }, 'Claim it', h('span', { class: 'f-key' }, JOB_KEY.toUpperCase())));
  const el = h('div', { class: 'f-jobcall-wrap' }, btn);
  let waiting = 0; let shown = false;

  const settle = () => { clearTimeout(waiting); waiting = 0; render(ctx.s()); };
  const claim = () => {
    const s = ctx.s();
    if (waiting || s.advancement || !jobReady(s.me)) return;
    if (s.me!.hp <= 0) { ctx.sfx('error'); return; }
    ctx.sfx('chime');
    ctx.store.send({ t: 'advanceJob' });
    if (s.dialog) ctx.store.set({ dialog: null });
    waiting = scope.timeout(settle, ANSWER_MS);
    render(ctx.s());
  };

  const render = (s: ClientState) => {
    const on = jobReady(s.me) && !s.advancement;
    toggle(el, 'on', on);
    toggle(btn, 'busy', !!waiting);
    if (on && !shown) ctx.sfx('rank_reveal', 0.6);
    shown = on;
    if (!on) return;
    text(title, waiting ? 'Writing your new job' : 'New job ready');
    text(sub, waiting ? 'Forging attacks from your name…' : `Level ${nextJobLevel(s.me!)} reached. New attacks await.`);
  };

  scope.add(ctx.store.on('advancement', settle));
  scope.add(ctx.store.on('error', (m) => { if (waiting && m.code.startsWith('advance')) settle(); }));
  scope.listen(window, 'keydown', (e) => {
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== JOB_KEY) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (ctx.s().screen !== 'game' || !jobReady(ctx.s().me)) return;
    e.preventDefault(); claim();
  });
  render(ctx.s());
  return {
    el,
    update(s, prev) { if (s.me !== prev.me || s.advancement !== prev.advancement) render(s); },
    destroy: () => scope.dispose(),
  };
}
