// Composed background music. Every theme is a real, written tune: a memorable melody in clear
// 8-bar phrases (A / B song form), chord changes under it, and a rhythmic accompaniment style
// (bounce, waltz, march, gallop...). Nothing here is improvised or droning: the same song plays
// the same way every time, like a classic game soundtrack.
//
// Notation
//   mel:    space-separated tokens, `|` marks bar lines (ignored, but checked by tests).
//           `E5:4` = note E in octave 5 held 4 sixteenths. `r:4` = rest. `C#6`, `Bb4` work.
//   chords: one entry per bar separated by `|`. Several chords in a bar split it evenly.
//           Symbols: C Cm C7 Cm7 Cmaj7 Cdim Csus4 Csus2 C6 Cadd9, optional slash bass (D/F#).
import type { Inst } from './music';

export type Comp = 'bounce' | 'waltz' | 'march' | 'gallop' | 'pulse8' | 'block' | 'alberti' | 'arp8';
export type BassType = 'tri' | 'pulse' | 'sub' | 'saw' | 'pick';
export type DrumKit = 'bounce' | 'waltz' | 'march' | 'gallop' | 'desert' | 'block' | 'deep' | 'court';

export interface SongPart {
  chords: string;
  mel: string;
  /** 0 = no drums, 1 = light (kick + hats), 2 = full kit. Default 2 (or 0 for the intro). */
  drums?: 0 | 1 | 2;
  /** Play the melody an octave higher on top (for climaxes). */
  octave?: boolean;
}

export interface Song {
  name: string;
  bpm: number;
  meter: 3 | 4;
  swing?: number;           // 0..0.3, delays the off-beat eighth
  transpose?: number;       // semitones applied to everything
  lead: Inst[];             // layered melody instruments
  leadGain: number;
  comp: Comp;
  compInst: Inst;
  compGain: number;
  bass: BassType;
  bassGain: number;
  kit: DrumKit | null;
  drumGain: number;
  reverb: number;           // send 0..1 (kept low: clear, not washy)
  parts: Record<string, SongPart>;
  /** Played once at the start (a part key), then `form` loops forever. */
  intro?: string;
  form: string[];
}

const rests = (bars: number, meter: 3 | 4) => Array.from({ length: bars }, () => `r:${meter * 4}`).join(' | ');

export const SONGS: Record<string, Song> = {
  // ------------------------------------------------------------------ title / menu
  title: {
    name: 'Fate', bpm: 88, meter: 4, lead: ['strings', 'piano'], leadGain: 0.085,
    comp: 'alberti', compInst: 'piano', compGain: 0.045, bass: 'sub', bassGain: 0.13,
    kit: 'block', drumGain: 0.35, reverb: 0.3,
    intro: 'I',
    parts: {
      I: { chords: 'D | A/C# | Bm | G A', mel: rests(4, 4), drums: 0 },
      A: {
        chords: 'D | A | Bm | G | D | A | G A | D', drums: 1,
        mel: 'A4:4 D5:4 F#5:6 E5:2 | E5:4 C#5:4 A4:8 | B4:4 D5:4 F#5:4 B5:4 | A5:6 G5:2 F#5:4 E5:4 | ' +
             'F#5:4 A5:4 D6:6 C#6:2 | B5:4 A5:4 E5:8 | G5:4 F#5:2 E5:2 E5:4 C#5:4 | D5:12 r:4',
      },
      B: {
        chords: 'Bm | F#m | G | D | Em | Bm | G | A', drums: 2,
        mel: 'F#5:6 E5:2 D5:4 F#5:4 | C#5:12 A4:4 | B4:4 D5:4 G5:6 F#5:2 | F#5:8 r:4 A4:4 | ' +
             'G5:6 F#5:2 E5:4 B4:4 | D5:6 C#5:2 B4:8 | B4:4 D5:4 G5:4 B5:4 | A5:12 r:4',
      },
    },
    form: ['A', 'B', 'A'],
  },

  // ------------------------------------------------------------------ town (Hearthmere)
  town: {
    name: 'Hearth', bpm: 112, meter: 4, swing: 0.14, lead: ['flute', 'glock'], leadGain: 0.08,
    comp: 'bounce', compInst: 'piano', compGain: 0.06, bass: 'pick', bassGain: 0.15,
    kit: 'bounce', drumGain: 0.45, reverb: 0.2,
    intro: 'I',
    parts: {
      I: { chords: 'F | C | Bb | C7', mel: rests(4, 4), drums: 1 },
      A: {
        chords: 'F | C | Dm | Bb C | F | C | Bb C | F',
        mel: 'C5:2 F5:2 A5:4 G5:2 F5:2 C5:4 | E5:2 G5:2 C6:4 Bb5:2 A5:2 G5:4 | A5:4 F5:2 D5:2 F5:4 A5:4 | D6:4 C6:2 Bb5:2 G5:4 E5:4 | ' +
             'C5:2 F5:2 A5:4 G5:2 F5:2 C5:4 | E5:2 G5:2 C6:4 D6:2 C6:2 Bb5:4 | A5:2 Bb5:2 D6:4 C6:2 Bb5:2 G5:4 | F5:4 C5:4 F5:4 r:4',
      },
      B: {
        chords: 'Bb | F | Gm | C | Bb | F | G7 | C7',
        mel: 'D5:4 F5:4 Bb5:6 A5:2 | A5:4 F5:4 C5:8 | Bb4:4 D5:4 G5:6 A5:2 | Bb5:4 G5:4 E5:4 C5:4 | ' +
             'D5:2 F5:2 Bb5:4 C6:2 Bb5:2 A5:4 | A5:2 C6:2 F6:4 E6:2 D6:2 C6:4 | B5:4 D6:4 F6:4 D6:4 | C6:4 Bb5:4 G5:4 E5:4',
      },
    },
    form: ['A', 'B', 'A', 'B'],
  },

  // ------------------------------------------------------------------ fields
  meadow: {
    name: 'Green Lowlands', bpm: 120, meter: 4, swing: 0.08, lead: ['flute', 'pizz'], leadGain: 0.08,
    comp: 'bounce', compInst: 'pizz', compGain: 0.07, bass: 'tri', bassGain: 0.15,
    kit: 'bounce', drumGain: 0.4, reverb: 0.2,
    parts: {
      A: {
        chords: 'G | D | Em | C | G | D | C D | G',
        mel: 'D5:4 G5:4 B5:4 A5:2 G5:2 | A5:6 F#5:2 D5:8 | E5:2 G5:2 B5:4 E6:4 D6:2 B5:2 | C6:6 B5:2 A5:4 G5:4 | ' +
             'B5:4 G5:2 B5:2 D6:4 B5:4 | A5:4 F#5:2 A5:2 D6:8 | E6:2 D6:2 C6:2 E6:2 D6:2 C6:2 A5:2 F#5:2 | G5:12 r:4',
      },
      B: {
        chords: 'Em | C | G | D | Em | C | Am | D7',
        mel: 'B5:6 A5:2 G5:4 E5:4 | G5:6 F#5:2 E5:4 C5:4 | D5:4 G5:4 B5:4 D6:4 | C6:4 B5:2 A5:2 F#5:8 | ' +
             'B5:4 E6:4 D6:2 B5:2 G5:4 | E5:4 G5:4 C6:6 B5:2 | A5:4 C6:4 E6:4 C6:4 | D6:8 C6:4 A5:4',
      },
    },
    form: ['A', 'B', 'A', 'B'],
  },

  forest: {
    name: 'Whisperwood', bpm: 138, meter: 3, lead: ['oboe'], leadGain: 0.085,
    comp: 'waltz', compInst: 'harp', compGain: 0.065, bass: 'tri', bassGain: 0.15,
    kit: 'waltz', drumGain: 0.35, reverb: 0.25,
    parts: {
      A: {
        chords: 'Dm | C | Dm | Am | G | C | Dm | A',
        mel: 'D5:4 F5:4 A5:4 | G5:6 F5:2 E5:4 | F5:4 A5:4 D6:4 | C6:8 A5:4 | B5:4 A5:4 G5:4 | E5:4 G5:4 C6:4 | A5:6 G5:2 F5:4 | E5:12',
      },
      A2: {
        chords: 'Dm | C | Dm | Am | G | C | Dm A | Dm',
        mel: 'D5:4 F5:4 A5:4 | G5:6 F5:2 E5:4 | F5:4 A5:4 D6:4 | C6:8 A5:4 | B5:4 A5:4 G5:4 | E5:4 G5:4 C6:4 | F5:4 E5:2 C#5:6 | D5:12',
      },
      B: {
        chords: 'F | C | G | Dm | F | C | Bb | A',
        mel: 'C6:8 A5:4 | G5:8 E5:4 | D5:4 G5:4 B5:4 | A5:12 | C6:8 A5:4 | G5:4 E6:8 | D6:4 C6:4 Bb5:4 | A5:8 C#6:4',
      },
    },
    form: ['A', 'A2', 'B', 'A2'],
  },

  desert: {
    name: 'Sunscour', bpm: 100, meter: 4, lead: ['oboe', 'pluck'], leadGain: 0.08,
    comp: 'pulse8', compInst: 'pluck', compGain: 0.06, bass: 'pick', bassGain: 0.14,
    kit: 'desert', drumGain: 0.45, reverb: 0.2,
    parts: {
      A: {
        chords: 'E | E | F | E | Am | G F | E | E',
        mel: 'E5:4 F5:2 G#5:2 A5:4 G#5:4 | F5:2 G#5:2 F5:2 E5:2 E5:8 | A5:4 C6:4 B5:2 A5:2 G#5:2 F5:2 | G#5:8 r:4 E5:4 | ' +
             'C6:4 B5:2 A5:2 E5:4 A5:4 | B5:2 A5:2 G5:4 A5:2 G5:2 F5:4 | G#5:4 F5:2 E5:2 F5:4 D5:4 | E5:12 r:4',
      },
      B: {
        chords: 'Am | G | F | E | Am | G | F | E',
        mel: 'E6:6 D6:2 C6:4 A5:4 | D6:6 C6:2 B5:4 G5:4 | C6:6 B5:2 A5:4 F5:4 | B5:4 G#5:4 E5:8 | ' +
             'A5:2 B5:2 C6:2 D6:2 E6:8 | D6:2 C6:2 B5:2 C6:2 D6:8 | C6:2 B5:2 A5:2 B5:2 C6:4 A5:4 | G#5:4 F5:4 E5:8',
      },
    },
    form: ['A', 'B', 'A', 'B'],
  },

  snow: {
    name: 'Hushfall', bpm: 138, meter: 3, lead: ['musicbox'], leadGain: 0.1,
    comp: 'waltz', compInst: 'pizz', compGain: 0.06, bass: 'sub', bassGain: 0.13,
    kit: null, drumGain: 0, reverb: 0.35,
    parts: {
      A: {
        chords: 'E | B | C#m | A | E | B | A B | E',
        mel: 'B4:4 E5:4 G#5:4 | F#5:6 E5:2 D#5:4 | E5:4 G#5:4 C#6:4 | B5:8 A5:4 | G#5:4 B5:4 E6:4 | D#6:6 C#6:2 B5:4 | C#6:4 A5:2 B5:4 F#5:2 | E5:12',
      },
      B: {
        chords: 'A | E | F#m | B | A | E/G# | F#m | B7',
        mel: 'C#6:6 B5:2 A5:4 | G#5:6 F#5:2 E5:4 | A5:4 C#6:4 F#6:4 | D#6:8 B5:4 | C#6:4 E6:4 C#6:4 | B5:8 G#5:4 | A5:4 F#5:4 C#6:4 | B5:4 A5:4 F#5:4',
      },
    },
    form: ['A', 'B', 'A', 'B'],
  },

  volcano: {
    name: 'Cinder Deep', bpm: 140, meter: 4, lead: ['brass'], leadGain: 0.075,
    comp: 'gallop', compInst: 'pluck', compGain: 0.05, bass: 'saw', bassGain: 0.12,
    kit: 'gallop', drumGain: 0.5, reverb: 0.15,
    parts: {
      A: {
        chords: 'Am | Am | F | E | Am | Dm | E | E',
        mel: 'A4:2 A4:2 C5:2 E5:4 A5:4 G#5:2 | A5:4 E5:4 C5:4 A4:4 | F5:2 F5:2 A5:2 C6:4 B5:2 A5:2 G#5:2 | G#5:8 E5:4 B4:4 | ' +
             'A4:2 A4:2 C5:2 E5:4 A5:4 B5:2 | C6:4 D6:4 A5:4 F5:4 | E5:2 F5:2 G#5:2 B5:4 D6:4 C6:2 | B5:8 G#5:8',
      },
      B: {
        chords: 'Dm | Am | Dm | E | F | G | Am | E',
        mel: 'D6:6 C6:2 A5:8 | C6:6 B5:2 A5:8 | F5:4 A5:4 D6:4 F6:4 | E6:12 r:4 | C6:4 A5:2 C6:2 F6:8 | D6:4 B5:2 D6:2 G6:8 | E6:4 C6:4 A5:4 E5:4 | G#5:4 B5:4 E6:8',
      },
    },
    form: ['A', 'A', 'B', 'A'],
  },

  ruins: {
    name: 'Old Stones', bpm: 92, meter: 4, lead: ['piano', 'strings'], leadGain: 0.08,
    comp: 'block', compInst: 'piano', compGain: 0.045, bass: 'tri', bassGain: 0.14,
    kit: 'block', drumGain: 0.35, reverb: 0.3,
    parts: {
      A: {
        chords: 'Dm | Bb | F | C | Dm | Bb | Gm A | Dm', drums: 1,
        mel: 'A5:6 G5:2 F5:4 D5:4 | F5:6 E5:2 D5:8 | C5:4 F5:4 A5:4 C6:4 | Bb5:6 A5:2 G5:8 | ' +
             'A5:6 G5:2 F5:4 A5:4 | D6:6 C6:2 Bb5:4 F5:4 | G5:4 Bb5:4 A5:4 C#6:4 | D6:12 r:4',
      },
      B: {
        chords: 'Bb | C | Am | Dm | Gm | C | F A | Dm',
        mel: 'D6:4 F6:4 D6:4 Bb5:4 | C6:4 G5:4 E5:8 | A5:4 C6:4 E6:8 | D6:6 C6:2 A5:8 | Bb5:4 D6:4 G6:8 | E6:4 C6:4 G5:8 | A5:4 F5:4 E5:4 C#5:4 | D5:12 r:4',
      },
    },
    form: ['A', 'B', 'A', 'B'],
  },

  abyss: {
    name: 'Underdark', bpm: 84, meter: 4, lead: ['oboe', 'bell'], leadGain: 0.07,
    comp: 'pulse8', compInst: 'marimba', compGain: 0.05, bass: 'sub', bassGain: 0.16,
    kit: 'deep', drumGain: 0.45, reverb: 0.35,
    parts: {
      A: {
        chords: 'Bm | C | Bm | F# | Em | C | F#7 | Bm',
        mel: 'F#5:4 D5:4 B4:8 | C5:4 E5:4 G5:6 F#5:2 | F#5:4 B5:4 A5:2 G5:2 F#5:4 | A#5:8 F#5:8 | ' +
             'G5:4 B5:4 E6:6 D6:2 | C6:4 B5:2 A5:2 G5:4 E5:4 | F#5:4 A#5:4 C#6:4 E6:4 | D6:4 C#6:2 A#5:2 B5:8',
      },
      B: {
        chords: 'G | F# | Em | F# | G | A | Bm | F#',
        mel: 'B5:12 r:4 | A#5:12 r:4 | G5:4 B5:4 E6:8 | C#6:12 r:4 | D6:4 B5:4 G5:8 | C#6:4 A5:4 E5:8 | F#5:4 B5:4 D6:8 | C#6:8 A#5:8',
      },
    },
    form: ['A', 'B'],
  },

  sky: {
    name: 'Skyreach', bpm: 126, meter: 4, swing: 0.06, lead: ['flute', 'glock'], leadGain: 0.08,
    comp: 'bounce', compInst: 'ep', compGain: 0.06, bass: 'pick', bassGain: 0.14,
    kit: 'bounce', drumGain: 0.42, reverb: 0.22,
    parts: {
      A: {
        chords: 'A | E | F#m | D | A | E | D E | A',
        mel: 'E5:2 A5:2 C#6:2 E6:6 D6:2 C#6:2 | B5:4 G#5:4 E5:8 | F#5:2 A5:2 C#6:2 F#6:6 E6:2 C#6:2 | D6:8 A5:4 F#5:4 | ' +
             'E5:2 A5:2 C#6:2 E6:6 F#6:2 E6:2 | D6:4 B5:4 G#5:4 B5:4 | A5:4 F#5:4 G#5:4 B5:4 | A5:12 r:4',
      },
      B: {
        chords: 'D | E | C#m | F#m | D | E | Bm7 | E7',
        mel: 'F#6:6 E6:2 D6:4 A5:4 | G#5:6 A5:2 B5:8 | C#6:6 B5:2 G#5:8 | A5:4 C#6:4 F#6:8 | ' +
             'F#6:4 E6:2 D6:2 A5:4 D6:4 | E6:4 D6:2 C#6:2 B5:8 | D6:4 C#6:4 B5:4 A5:4 | G#5:4 B5:4 D6:4 E6:4',
      },
    },
    form: ['A', 'B', 'A', 'B'],
  },

  // ------------------------------------------------------------------ combat
  boss: {
    name: 'The Warden Wakes', bpm: 152, meter: 4, lead: ['brass', 'strings'], leadGain: 0.075,
    comp: 'gallop', compInst: 'pluck', compGain: 0.05, bass: 'saw', bassGain: 0.12,
    kit: 'gallop', drumGain: 0.55, reverb: 0.15,
    parts: {
      A: {
        chords: 'Em | C | D | B | Em | C | Am B | Em',
        mel: 'E5:2 E5:2 G5:2 B5:2 E6:4 D6:2 B5:2 | C6:4 B5:2 G5:2 E5:8 | D5:2 F#5:2 A5:2 D6:2 F#6:4 E6:2 D6:2 | D#6:8 B5:4 F#5:4 | ' +
             'E5:2 E5:2 G5:2 B5:2 E6:4 F#6:2 G6:2 | G6:4 E6:4 C6:4 E6:4 | A5:2 C6:2 E6:4 F#5:2 A5:2 B5:2 D#6:2 | E6:12 r:4',
      },
      B: {
        chords: 'C | D | Bm | Em | C | D | B | B7',
        mel: 'G5:4 C6:4 E6:8 | F#6:4 E6:4 D6:8 | D6:4 B5:4 F#5:8 | G5:4 B5:4 E6:8 | E6:4 G6:4 E6:4 C6:4 | D6:4 F#6:4 A6:8 | F#6:4 D#6:4 B5:8 | A5:4 B5:4 D#6:4 F#6:4',
      },
    },
    form: ['A', 'A', 'B', 'A'],
  },

  battle: {
    name: 'Contest', bpm: 144, meter: 4, lead: ['brass'], leadGain: 0.075,
    comp: 'gallop', compInst: 'pluck', compGain: 0.05, bass: 'pulse', bassGain: 0.1,
    kit: 'gallop', drumGain: 0.5, reverb: 0.15,
    parts: {
      A: {
        chords: 'Bm | G | A | F# | Bm | G | Em F# | Bm',
        mel: 'B4:2 D5:2 F#5:2 B5:4 A5:2 F#5:2 D5:2 | G5:4 B5:4 D6:4 B5:4 | A5:2 C#6:2 E6:4 C#6:2 A5:2 E5:4 | F#5:4 A#5:4 C#6:8 | ' +
             'B5:2 B5:2 D6:2 F#6:4 E6:2 D6:2 B5:2 | D6:4 B5:2 G5:2 B5:4 D6:4 | E6:4 G6:4 F#6:4 E6:2 C#6:2 | B5:12 r:4',
      },
      A2: {
        chords: 'Bm | G | A | F# | Bm | G | Em F# | Bm', octave: true,
        mel: 'B4:2 D5:2 F#5:2 B5:4 A5:2 F#5:2 D5:2 | G5:4 B5:4 D6:4 B5:4 | A5:2 C#6:2 E6:4 C#6:2 A5:2 E5:4 | F#5:4 A#5:4 C#6:8 | ' +
             'B5:2 B5:2 D6:2 F#6:4 E6:2 D6:2 B5:2 | D6:4 B5:2 G5:2 B5:4 D6:4 | E6:4 G6:4 F#6:4 E6:2 C#6:2 | B5:12 r:4',
      },
    },
    form: ['A', 'A2'],
  },

  event: {
    name: 'Omen', bpm: 124, meter: 4, lead: ['strings', 'pluck'], leadGain: 0.08,
    comp: 'pulse8', compInst: 'pluck', compGain: 0.05, bass: 'pulse', bassGain: 0.1,
    kit: 'gallop', drumGain: 0.45, reverb: 0.2,
    parts: {
      A: {
        chords: 'Dm | Dm | C | C | Bb | C | Dm | A7',
        mel: 'D5:4 A5:4 G5:2 F5:2 E5:2 F5:2 | D5:12 r:4 | C5:4 G5:4 F5:2 E5:2 D5:2 E5:2 | C5:12 r:4 | ' +
             'D5:4 F5:4 Bb5:4 A5:2 G5:2 | G5:4 E5:4 C6:4 Bb5:2 G5:2 | A5:4 F5:4 D5:4 F5:4 | E5:4 G5:4 C#6:8',
      },
      B: {
        chords: 'Gm | Dm | Gm | A | Gm | Dm | Bb | A',
        mel: 'Bb5:6 A5:2 G5:8 | A5:6 G5:2 F5:8 | G5:4 Bb5:4 D6:8 | C#6:8 E6:8 | D6:4 Bb5:4 G5:8 | F5:4 A5:4 D6:8 | D6:4 C6:4 Bb5:4 A5:4 | A5:4 C#6:4 E6:8',
      },
    },
    form: ['A', 'B'],
  },

  // ------------------------------------------------------------------ high zones
  sovereign: {
    name: 'Sovereign Court', bpm: 96, meter: 4, lead: ['brass', 'strings'], leadGain: 0.075,
    comp: 'march', compInst: 'strings', compGain: 0.04, bass: 'tri', bassGain: 0.14,
    kit: 'court', drumGain: 0.5, reverb: 0.3,
    parts: {
      A: {
        chords: 'D | G | D | A | Bm | G | Em A | D',
        mel: 'D5:6 D5:2 F#5:4 A5:4 | B5:6 A5:2 G5:4 D5:4 | F#5:6 G5:2 A5:4 D6:4 | C#6:6 B5:2 A5:8 | ' +
             'B5:6 C#6:2 D6:4 B5:4 | G5:6 A5:2 B5:4 D6:4 | E6:4 D6:2 B5:2 A5:4 C#6:4 | D6:12 r:4',
      },
      B: {
        chords: 'G | D/F# | Em | A | G | D | Em7 | A7',
        mel: 'B5:4 D6:4 G6:8 | F#6:6 E6:2 D6:8 | E6:4 B5:4 G5:8 | A5:6 B5:2 C#6:8 | D6:4 B5:4 G5:4 B5:4 | A5:4 F#5:4 D6:8 | D6:4 B5:4 G5:4 E5:4 | E5:4 A5:4 C#6:4 E6:4',
      },
    },
    form: ['A', 'B'],
  },
};

// Derived themes: same tune, its own colour.
SONGS.city = { ...SONGS.town, name: 'Lantern Streets', bpm: 104, transpose: -2, lead: ['ep', 'glock'], compInst: 'pizz', swing: 0.18 };
SONGS.spire = { ...SONGS.sovereign, name: 'Upper Spire', bpm: 108, transpose: 2, comp: 'bounce', compInst: 'harp', kit: 'bounce', lead: ['flute', 'glock'], leadGain: 0.08 };
