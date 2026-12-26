import { describe, expect, it } from 'vitest';
import { MAPS } from '../../server/src/content/maps';
import { AMBIENCES } from '../src/audio/ambience';
import { GROUNDS, groundOf } from '../src/audio/ground';
import { AMB_TRIM, SFX_TRIM, SONG_TRIM, VOICE_TRIM } from '../src/audio/levels';
import { VoicePool } from '../src/audio/mix';
import { RECIPES } from '../src/audio/sfx';
import { SONGS } from '../src/audio/songs';
import { SHAPES } from '../src/audio/voices';

describe('sound coverage', () => {
  it('every map has an ambience and a ground with a step and a landing', () => {
    for (const m of MAPS) {
      expect(AMBIENCES[m.biome], m.biome).toBeTruthy();
      const g = groundOf(m.biome, m.town);
      expect(RECIPES[`step_${g}`] && RECIPES[`land_${g}`], g).toBeTruthy();
    }
    expect(GROUNDS.length).toBeGreaterThan(8);
  });

  it('everything that sounds has a measured level (run scripts/audio-check.mjs --write after adding one)', () => {
    expect(Object.keys(RECIPES).filter((k) => !(k in SFX_TRIM))).toEqual([]);
    expect(Object.keys(AMBIENCES).filter((k) => !(k in AMB_TRIM))).toEqual([]);
    expect(Object.keys(SONGS).filter((k) => !(k in SONG_TRIM))).toEqual([]);
    for (const s of SHAPES) for (const a of ['hurt', 'attack', 'death']) expect(VOICE_TRIM[`${s}:${a}`], `${s}:${a}`).toBeGreaterThan(0);
  });
});

describe('voice pool', () => {
  it('never holds more than its limit, and lets the important through', () => {
    const p = new VoicePool(3);
    expect([p.take(0, 1), p.take(0, 1), p.take(0, 1), p.take(0, 1)]).toEqual([true, true, true, false]);
    expect(p.take(0, 1, 2)).toBe(true);
    expect(p.size).toBe(3);
    expect(p.take(1.5, 1)).toBe(true);
    expect(p.size).toBe(1);
  });
});
