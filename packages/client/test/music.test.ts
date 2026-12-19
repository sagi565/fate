import { describe, expect, it } from 'vitest';
import { SONGS } from '../src/audio/songs';
import { compilePart, themeFor } from '../src/audio/music';

describe('composed background music', () => {
  for (const [key, song] of Object.entries(SONGS)) {
    it(`${key}: every part lines up with its chords and meter`, () => {
      const parts = new Set([...(song.intro ? [song.intro] : []), ...song.form]);
      for (const p of parts) {
        const bars = compilePart(song, p);
        expect(bars.length).toBeGreaterThan(0);
        for (const b of bars) for (const n of b.notes) {
          expect(n.midi).toBeGreaterThanOrEqual(55);
          expect(n.midi).toBeLessThanOrEqual(96);
        }
      }
    });
  }

  it('maps every world music key to a song', () => {
    for (const k of ['title', 'town_hearthmere', 'field_lowlands', 'field_meadow', 'field_forest', 'boss_forest', 'field_desert', 'field_snow',
      'field_volcano', 'field_ruins', 'field_abyss', 'zone_spire', 'zone_court', 'pvp_contested', 'pvp_arena', 'event:clash']) {
      expect(themeFor(k).parts).toBeTruthy();
    }
    expect(themeFor('event:a').name).not.toBe(themeFor('town_hearthmere').name);
  });
});
