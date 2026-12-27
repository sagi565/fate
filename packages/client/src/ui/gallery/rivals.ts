import type { PlayerSnap, RivalryState, RivalSide } from '@fate/shared';
import type { ClientState } from '../../contracts';
import type { GameState, Scene } from '../gallery';
import type { MockStore } from '../mock/store';
import { MAP, PERSONAS, characterFor } from '../mock/data';

const side = (persona: string, name: string, id: string, extra: Partial<RivalSide> = {}): RivalSide => {
  const p = PERSONAS[persona]!;
  return { id, name, rank: p.rank as RivalSide['rank'], rankPower: p.rankPower, level: 41, online: true, look: { palette: p.palette, appearance: p.appearance, elements: p.elements, flags: [] }, ...extra };
};
const base = (extra: Partial<RivalryState> = {}): RivalryState => ({
  week: '2026-W52', title: 'The Long Thaw', story: 'Messi and Banana were written on opposite pages of the same book.',
  a: side('Messi', 'Messi', 'x1', { online: false }), b: side('Banana', 'Banana', 'x2'), phase: 'announced', at: Date.now() + 28 * 3600_000 + 125_000,
  spectators: 0, watching: false,
  past: [{ week: '2026-W51', title: 'Sun Against Moon', winner: 'Sun', loser: 'Moon' }, { week: '2026-W50', title: 'Nine Lives', winner: 'Mouse', loser: 'Cat' }], ...extra,
});
const wide = (extra: Partial<RivalryState> = {}) => base({ title: 'The Unending Argument of Kings', a: side('Messi', 'WWWWWWWWWWWWWWWW', 'x1'), b: side('Banana', 'Maximilianusssss', 'x2'), story: 'WWWWWWWWWWWWWWWW and Maximilianusssss have disagreed about everything since the first page was written, and neither will turn it.', ...extra });

export function rivalScenes(game: GameState): Record<string, Scene> {
  const g = 'Rivals';
  const windows = { ...Object.fromEntries(['inventory', 'skills', 'stats', 'quests', 'party', 'clan', 'map', 'settings', 'chatFull', 'court', 'card', 'keys', 'stall', 'visit', 'market'].map((k) => [k, false])), rivals: true } as ClientState['windows'];
  const ring = { ...MAP, id: 'fated_ring', name: 'The Fated Ring', stage: true, portals: [], npcs: [] };
  const seen = (r: RivalryState) => localStorage.setItem('fate.rivals.seen', `${r.week}:${r.a.id}:${r.b.id}`);
  const win = (title: string, rivalry: RivalryState | null, extra: Partial<ClientState> = {}): Scene =>
    ({ title, group: g, initial: game('Messi', { windows, rivalry, ...extra }), run() { if (rivalry) seen(rivalry); } });
  const hp = (st: MockStore, a: number, b: number) => {
    const mk = (id: string, v: number) => ({ id, name: id, x: 500, y: 500, vx: 0, vy: 0, facing: 1, anim: 'idle', hp: v, maxHp: 100, mp: 1, maxMp: 1, level: 30, rank: 'A', rankPower: 50, jobTitle: '', statuses: [], lastInputSeq: 0 } as PlayerSnap);
    st.emit({ t: 'snapshot', tick: 1, time: Date.now(), projectiles: [], summons: [], zones: [], drops: [], mobs: [], players: [mk('x1', a), mk('x2', b)] });
  };
  const board = (title: string, r: RivalryState): Scene => ({ title, group: g, initial: game('Tree', { map: ring, rivalry: r }), run(st) { setTimeout(() => hp(st, 64, 22), 100); } });
  const live = { phase: 'fight' as const, at: Date.now() - 42_000, spectators: 7 };
  return {
    rivals: win('Window: announced', base()),
    'rivals-you': win('Window: you are called', base({ a: side('Messi', 'Messi', 'me') , b: side('Banana', 'Banana', 'x2', { ready: true }) })),
    'rivals-live': win('Window: live', base(live)),
    'rivals-done': win('Window: decided', base({ phase: 'done', winnerId: 'x2', result: 'Banana brought Messi down.' })),
    'rivals-empty': win('Window: nobody yet', null),
    'rivals-long': win('Window: long names', wide()),
    'rivals-poster': { title: 'Poster: announced', group: g, initial: game('Tree'), run(st) { localStorage.removeItem('fate.rivals.seen'); setTimeout(() => st.set({ rivalry: base() }), 50); } },
    'rivals-gather': { title: 'Poster: stands open', group: g, initial: game('Tree', { rivalry: wide() }), run(st) { seen(wide()); setTimeout(() => st.set({ rivalry: wide({ phase: 'gathering', at: Date.now() + 58_000 }) }), 100); } },
    'rivals-invite': { title: 'Strip: invitation', group: g, initial: game('Tree', { rivalry: base(live) }), run() { /* as is */ } },
    'rivals-board': board('Strip: scoreboard', base({ ...live, watching: true })),
    'rivals-board-long': board('Strip: scoreboard, long names', wide({ ...live, watching: true })),
    'rivals-finale': { title: 'The winner', group: g, initial: game('Tree', { map: ring, me: characterFor('Tree'), rivalry: base({ ...live, watching: true }) }), run(st) { setTimeout(() => {
      st.emit({ t: 'duel', duelId: 'd', a: 'Messi', b: 'Banana', status: 'done', winner: 'Banana' });
      st.set({ rivalry: base({ phase: 'done', watching: true, spectators: 7, winnerId: 'x2', result: 'Banana brought Messi down.' }) });
    }, 100); } },
  };
}
