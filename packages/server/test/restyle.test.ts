import { describe, expect, it } from 'vitest';
import { analyzeName, LOOK_VERSION } from '@fate/name-engine';
import type { CharacterState, NameGenome } from '@fate/shared';
import { Game } from '../src/core/game';
import { loadAdapters } from '../src/core/adapters/index';
import { JsonStore } from '../src/persist/store';

/** A genome as stored before design v2: no style, no lookVersion, the old ninja-plate headband. */
function legacyGenome(name: string): NameGenome {
  const g = analyzeName(name);
  const { style: _style, ...old } = g.appearance;
  const out: NameGenome = { ...g, appearance: { ...old, headwear: 'headband', hairStyle: 5 } };
  delete out.lookVersion;
  return out;
}

describe('stored characters are restyled on load', () => {
  it('re-dresses old genomes once, keeping rank and meaning', async () => {
    const store = new JsonStore({ dir: '/nonexistent', persist: false });
    const goku = legacyGenome('Goku');
    store.set('characters', 'c_goku', { id: 'c_goku', genome: goku, rank: goku.birthRank } as unknown as CharacterState);
    const fresh = analyzeName('Naruto');
    store.set('characters', 'c_naruto', { id: 'c_naruto', genome: fresh, rank: fresh.birthRank } as unknown as CharacterState);

    const adapters = await loadAdapters(() => {});
    new Game({ store, adapters, log: () => {} });

    const g = store.get<CharacterState>('characters', 'c_goku')!.genome;
    expect(g.lookVersion).toBe(LOOK_VERSION);
    expect(g.appearance.style).toBeDefined();
    expect(g.appearance.headwear).toBe('none');
    expect(g.appearance.style?.headVariant).not.toBe('plate-band');
    for (const k of ['birthRank', 'rankPower', 'scores', 'elements', 'archetype', 'tags', 'palette', 'seed', 'flags'] as const) expect(g[k]).toEqual(goku[k]);
    // current genomes are left exactly as they were
    expect(store.get<CharacterState>('characters', 'c_naruto')!.genome).toBe(fresh);
  });
});
