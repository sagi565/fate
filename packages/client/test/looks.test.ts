import { describe, expect, it } from 'vitest';
import type { NameGenome, S2C } from '@fate/shared';
import { trackLooks, withLiveLooks } from '../src/core/looks';

type LooksMsg = Extract<S2C, { t: 'playerLooks' }>;
const born = { display: 'Moss', appearance: { headwear: 'none' }, palette: { accent: '#111111' } } as unknown as NameGenome;

describe('live looks', () => {
  it('a genome handed out earlier follows later outfit changes, name by name', () => {
    let push: (m: LooksMsg) => void = () => {};
    trackLooks({ on: (_t, fn) => { push = fn; return () => {}; } });
    const analyze = withLiveLooks((display) => ({ ...born, display }));
    const moss = analyze('Moss'), fern = analyze('Fern');
    expect(moss.appearance.headwear).toBe('none');
    push({ t: 'playerLooks', looks: [{ name: 'MOSS', appearance: { ...born.appearance, headwear: 'halo' }, palette: { ...born.palette, accent: '#ff0000' } }] });
    expect(moss.appearance.headwear).toBe('halo');
    expect(moss.palette.accent).toBe('#ff0000');
    expect(fern.appearance.headwear).toBe('none');
    push({ t: 'playerLooks', looks: [{ name: 'Moss', appearance: born.appearance, palette: born.palette }] });
    expect(moss.appearance.headwear).toBe('none');
  });
});
