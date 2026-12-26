import type { BondView, S2C } from '@fate/shared';
import type { GameState, Scene } from '../gallery';
import { MAP } from '../mock/data';

const thor: BondView = {
  partnerId: 'p2', partnerName: 'Thor', partnerRank: 'S', title: 'The Storm Court', theme: 'thunder gods', story: 'Two skies, one thunder. When they meet, the weather takes sides.',
  strikeName: 'Twin Thunder Verdict', strikeText: 'Both skies break at once over one spot. Costs you 94 MP.', inRange: true, readyAt: 0, callUntil: 0,
};
const wide: BondView = { ...thor, partnerId: 'p3', partnerName: 'WWWWWWWWMMMMMMMM', partnerRank: 'A', title: 'The Wondrous Mammoth Covenant', strikeName: 'Wandering Mammoth Downfall' };
const strike: Extract<S2C, { t: 'bondStrike' }> = { t: 'bondStrike', aId: 'me', bId: 'p2', a: 'Zeus', b: 'Thor', title: 'The Storm Court', strikeName: 'Twin Thunder Verdict', colors: ['#f2c94c', '#3f7fd8'], x: 0, y: 0 };

export function bondScenes(game: GameState): Record<string, Scene> {
  const scene = (title: string, bonds: () => BondView[], after?: (emit: (m: S2C) => void) => void): Scene => ({
    title, group: 'Bonds', initial: game('Messi', { map: { ...MAP, town: false } }),
    run(st) { st.set({ bonds: bonds() }); if (after) after((m) => st.emit(m)); },
  });
  const call = (by: string) => ({ callBy: by, callUntil: Date.now() + 4000 });
  return {
    'bond-ready': scene('Bonds: ready, cooling, too far', () => [thor, { ...wide, readyAt: Date.now() + 71_000 }, { ...thor, partnerId: 'p4', partnerName: 'Odin', partnerRank: 'A', title: 'The Raven Pact', inRange: false }]),
    'bond-called': scene('Bonds: the partner calls', () => [{ ...thor, ...call('p2') }]),
    'bond-called-wide': scene('Bonds: a wide name calls', () => [{ ...wide, ...call('p3') }, thor]),
    'bond-calling': scene('Bonds: you call', () => [{ ...thor, ...call('me') }]),
    'bond-strike': scene('Bonds: the strike', () => [{ ...thor, readyAt: Date.now() + 90_000 }], (emit) => setTimeout(() => emit(strike), 100)),
    'bond-strike-wide': scene('Bonds: strike, wide names', () => [wide], (emit) => setTimeout(() => emit({ ...strike, a: 'WWWWWWWWMMMMMMMM', b: 'Il', title: wide.title, strikeName: wide.strikeName, colors: ['#1a1030', '#101010'] }), 100)),
    'bond-strike-seen': scene('Bonds: strike of others', () => [], (emit) => setTimeout(() => emit({ ...strike, aId: 'x1' }), 100)),
  };
}
