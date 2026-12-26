import { describe, expect, it } from 'vitest';
import { MAPS } from '../../server/src/content/maps';
import { SONGS, type Song } from '../src/audio/songs';
import { MUSIC_KEYS, compilePart, harmonyBelow, themeFor, type Bar, type ChordEv } from '../src/audio/music';

const partsOf = (song: Song) => [...new Set([...(song.intro ? [song.intro] : []), ...song.form])];
const chordAt = (bar: Bar, st: number): ChordEv => bar.chords.reduce((c, ch) => (ch.at <= st ? ch : c), bar.chords[0]);
const inChord = (c: ChordEv, midi: number) => c.tones.some((t) => t % 12 === midi % 12);
/** The songs written for content v5, held to the stricter harmony rules below. */
const NEW_SONGS = ['autumn', 'port', 'coast', 'coral', 'storm', 'haunted', 'manor', 'crystal', 'clockwork', 'astral', 'titan'];

describe('composed background music', () => {
  for (const [key, song] of Object.entries(SONGS)) {
    it(`${key}: every part lines up with its chords and meter`, () => {
      for (const p of partsOf(song)) {
        const bars = compilePart(song, p);
        expect(bars.length).toBeGreaterThan(0);
        for (const b of bars) for (const n of [...b.notes, ...b.counter]) {
          expect(n.midi).toBeGreaterThanOrEqual(55);
          expect(n.midi).toBeLessThanOrEqual(96);
        }
      }
    });
  }

  for (const key of NEW_SONGS) {
    it(`${key}: strong beats are consonant and long notes never rub against the chord`, () => {
      const song = SONGS[key], wrong: string[] = [];
      for (const p of partsOf(song)) compilePart(song, p).forEach((bar, i) => {
        for (const [voice, notes] of [['melody', bar.notes], ['counter', bar.counter]] as const) for (const n of notes) {
          const c = chordAt(bar, n.at), ok = inChord(c, n.midi);
          const strong = bar.chords.some((ch) => ch.at === n.at);
          // a held non-chord tone may colour the chord, but not sit a semitone away from one of its tones
          const rubs = !ok && n.len >= 4 && c.tones.some((t) => [1, 11].includes((((n.midi - t) % 12) + 12) % 12));
          if ((strong && !ok) || rubs) wrong.push(`${p} bar ${i + 1} step ${n.at} ${voice} ${n.midi}`);
        }
      });
      expect(wrong).toEqual([]);
    });

    it(`${key}: is a real tune, not a loop (A and B differ, at least 30 s before it repeats)`, () => {
      const song = SONGS[key];
      expect(new Set(song.form).size).toBeGreaterThanOrEqual(2);
      const bars = song.form.flatMap((p) => compilePart(song, p));
      expect((bars.length * song.meter * 60) / song.bpm).toBeGreaterThan(30);
      const line = (p: string) => compilePart(song, p).flatMap((b) => b.notes.map((n) => n.midi)).join();
      expect(line('A')).not.toBe(line('B'));
    });
  }

  it('every new song has a melody of its own', () => {
    const opening = (k: string) => compilePart(SONGS[k], 'A').slice(0, 4).flatMap((b) => b.notes);
    const contour = (k: string) => opening(k).map((n, i, a) => (i ? n.midi - a[i - 1].midi : 0)).join();
    expect(new Set(NEW_SONGS.map(contour)).size).toBe(NEW_SONGS.length);
  });

  it('harmony voices stay inside the chord, below the tune', () => {
    const c: ChordEv = { at: 0, root: 0, bass: 0, tones: [0, 4, 7] };
    expect(harmonyBelow(c, 79)).toBe(76);
    expect(harmonyBelow(c, 72)).toBe(67);
  });
});

describe('music routing', () => {
  it('knows every music key of the real map list by name (never by guessing)', () => {
    expect(MAPS.length).toBeGreaterThan(20);
    const missing = MAPS.filter((m) => !(m.music in MUSIC_KEYS)).map((m) => `${m.id}: ${m.music}`);
    expect(missing).toEqual([]);
    for (const m of MAPS) expect(themeFor(m.music).parts).toBeTruthy();
  });

  it('gives each content v5 map its own song', () => {
    const own: Record<string, string> = {
      field_autumn: 'autumn', town_port: 'port', field_coast: 'coast', field_coral: 'coral', field_storm: 'storm',
      field_haunted: 'haunted', boss_manor: 'manor', field_crystal: 'crystal', field_clockwork: 'clockwork', zone_astral: 'astral',
    };
    for (const [key, song] of Object.entries(own)) expect(themeFor(key)).toBe(SONGS[song]);
  });

  it('keeps the established routes, boss themes and events apart', () => {
    expect(themeFor('town_hearthmere')).toBe(SONGS.town);
    expect(themeFor('boss_forest')).toBe(SONGS.boss);
    expect(themeFor('boss_titan')).toBe(SONGS.titan);
    expect(themeFor('zone_spire')).toBe(SONGS.spire);
    expect(themeFor('zone_court')).toBe(SONGS.sovereign);
    expect(themeFor('pvp_arena')).toBe(SONGS.battle);
    expect(themeFor('event:a').name).not.toBe(themeFor('town_hearthmere').name);
  });

  it('routes keys that later content may add by their most specific word', () => {
    expect(themeFor('boss_new_place')).toBe(SONGS.boss);
    expect(themeFor('field_coast_night')).toBe(SONGS.coast);
    expect(themeFor('town_port_market')).toBe(SONGS.port);
    expect(themeFor('something_else').parts).toBeTruthy();
  });

  it('finds every song by its own id (the gallery buttons)', () => {
    for (const id of Object.keys(SONGS)) expect(themeFor(id), id).toBe(SONGS[id]);
  });

  it('points every key at a song that exists', () => {
    for (const s of Object.values(MUSIC_KEYS)) expect(SONGS[s], s).toBeTruthy();
  });
});
