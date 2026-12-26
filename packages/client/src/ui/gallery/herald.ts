import type { S2C } from '@fate/shared';
import type { GameState, Scene } from '../gallery';
import { EVENT, PERSONAS } from '../mock/data';
import type { MockStore } from '../mock/store';

type HeraldMsg = Extract<S2C, { t: 'herald' }>;

function born(persona: string, o: Partial<HeraldMsg> = {}): HeraldMsg {
  const p = PERSONAS[persona]!;
  return {
    t: 'herald', name: p.name, rank: 'S', rankPower: p.rankPower, concept: p.concept,
    look: { palette: p.palette, appearance: p.appearance, elements: p.elements, flags: p.flags ?? [] }, ordinal: 7, at: Date.now(), ...o,
  };
}

export function heraldScenes(game: GameState): Record<string, Scene> {
  const scene = (title: string, run: (st: MockStore) => void, extra?: Parameters<GameState>[1]): Scene => ({ title, group: 'Herald', initial: game('Banana', extra), run });
  return {
    herald: scene('S name born', (st) => st.emit(born('Messi', { name: 'Zeus', concept: 'the king of storms on his mountain throne' }))),
    'herald-long': scene('16 wide letters, long concept', (st) => st.emit(born('Tree', {
      name: 'WWWWMMMMWWWWMMMM', ordinal: 1212, concept: 'the one who carried every mountain across the frozen sea and came back for the last one before the winter',
    }))),
    'herald-first': scene('Short name, the first, no concept', (st) => st.emit(born('Banana', { name: 'Io', ordinal: 1, concept: '' }))),
    'herald-own': scene('Your own, after the reveal', (st) => st.emit(born('Banana'))),
    'herald-queue': scene('Three births at once', (st) => { for (const [i, n] of ['Zeus', 'Thor', 'Odin'].entries()) st.emit(born(['Messi', 'Tree', 'Banana'][i]!, { name: n, ordinal: 7 + i })); }),
    'herald-busy': scene('With event and level up', (st) => {
      st.emit(born('Messi'));
      setTimeout(() => { st.emit({ t: 'worldEvent', event: EVENT, phase: 'start' }); st.emit({ t: 'levelUp', level: 30, canAdvance: true }); }, 2000);
    }, { worldEvent: EVENT }),
  };
}
