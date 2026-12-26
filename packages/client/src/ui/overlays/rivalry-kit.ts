// What the rivals window and the rivalry overlay share: the server's clock, the two sides, the wording.
import './rivalry.css';
import type { RivalSide, RivalryState } from '@fate/shared';
import type { Store } from '../../contracts';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { cx, h } from '../core/dom';
import { RANK_COLORS } from '../core/format';

/** a fated duel is decided after this long (server: DUEL_TIME_LIMIT) */
export const FIGHT_MS = 180_000;

/** The player's clock may be wrong; the countdown must not be. Every snapshot carries the server's time. */
let offset = 0;
export function followServerClock(store: Store): () => void {
  return store.on('snapshot', (m) => { offset = m.time - Date.now(); });
}
export const serverNow = (): number => Date.now() + offset;

/** "Saturday 20:00" in the viewer's own time zone. */
export function localHour(at: number): string {
  const d = new Date(at - offset);
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

/** "2 days 4 h", "3 h 12 min", "4:05" */
export function untilText(ms: number): string {
  const min = Math.floor(Math.max(0, ms) / 60_000), hours = Math.floor(min / 60), days = Math.floor(hours / 24);
  if (days) return `${days} day${days > 1 ? 's' : ''} ${hours % 24} h`;
  if (hours) return `${hours} h ${min % 60} min`;
  return `${min}:${String(Math.floor(Math.max(0, ms) / 1000) % 60).padStart(2, '0')}`;
}

export const isLive = (r: RivalryState | null): boolean => !!r && (r.phase === 'gathering' || r.phase === 'countdown' || r.phase === 'fight');
export const roleOf = (r: RivalryState, myId: string | null): 'a' | 'b' | null => (r.a.id === myId ? 'a' : r.b.id === myId ? 'b' : null);

export function sideColors(s: RivalSide): Record<string, string> {
  return { '--rc': RANK_COLORS[s.rank], '--pc': s.look.palette.primary, '--gc': s.look.palette.glow };
}
/** One half of the poster: portrait and name. The right one looks to the left. */
export function half(ctx: Ctx, s: RivalSide, right: boolean, cls = ''): HTMLElement {
  const src = safe(() => ctx.portrait(ctx.lookFromGenome(s.look, s.rank, s.rankPower), 96), '');
  return h('div', { class: cx('f-rival-half', right && 'right', cls), style: sideColors(s) },
    h('div', { class: 'f-rival-glow' }),
    src ? h('img', { class: 'f-rival-pic', src, alt: '' }) : null,
    h('div', { class: 'f-rival-id' },
      h('div', { class: cx('f-rival-name', s.name.length > 12 ? 'longest' : s.name.length > 9 && 'long') }, s.name),
      h('div', { class: 'f-rival-sub' }, h('b', null, s.rank), ` Lv ${s.level}`)));
}
