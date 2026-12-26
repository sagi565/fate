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
import { SONG_TRIM } from './levels';
import type { DrumHit, Inst, Pad } from './music';

export type Comp = 'bounce' | 'waltz' | 'march' | 'gallop' | 'pulse8' | 'block' | 'alberti' | 'arp8'
  | 'folk' | 'jig' | 'island' | 'drive' | 'clock' | 'masque' | 'arp16';
export type BassType = 'tri' | 'pulse' | 'sub' | 'saw' | 'pick';
export type DrumKit = 'bounce' | 'waltz' | 'march' | 'gallop' | 'desert' | 'block' | 'deep' | 'court'
  | 'folk' | 'shanty' | 'island' | 'tide' | 'thunder' | 'spooky' | 'masque' | 'prism' | 'clock' | 'cosmos' | 'titan';

export interface SongPart {
  chords: string;
  mel: string;
  /** 0 = no drums, 1 = light (kick + hats), 2 = full kit. Default 2 (or 0 for the intro). */
  drums?: 0 | 1 | 2;
  /** Play the melody an octave higher on top (for climaxes). */
  octave?: boolean;
  /** Orchestration of this part, when it differs from the song's. */
  lead?: Inst[];
  comp?: Comp;
  /** Instrument for an automatic second voice: the chord tone a third to a sixth below long notes. */
  harmony?: Inst;
  /** A second written line under the melody (same notation as `mel`). */
  counter?: string;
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
  /** Soft sustained chords behind everything. */
  pad?: Pad;
  padGain?: number;
  counterInst?: Inst;
  /** Sixteenths per felt beat: 4 = quarters (default), 6 = the two big beats of 6/8. */
  pulse?: 4 | 6;
  /** Cymbal on the first beat of each 8-bar phrase, and the drum used for phrase-end fills. */
  crash?: boolean;
  fill?: DrumHit;
  /** Loudness trim measured by scripts/audio-check.mjs, so every song plays equally loud. */
  trim?: number;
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
    comp: 'pulse8', compInst: 'pluck', compGain: 0.06, bass: 'pick', bassGain: 0.11,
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
    comp: 'pulse8', compInst: 'marimba', compGain: 0.05, bass: 'sub', bassGain: 0.11,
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


  // ------------------------------------------------------------------ content v5: the wild coast and sky
  /** Falling-leaf figure (a dotted step down the scale) over finger-picked guitar. */
  autumn: {
    name: 'Amberleaf Road', bpm: 98, meter: 4, swing: 0.1, lead: ['clarinet', 'guitar'], leadGain: 0.085,
    comp: 'folk', compInst: 'guitar', compGain: 0.055, bass: 'tri', bassGain: 0.1,
    kit: 'folk', drumGain: 0.38, reverb: 0.24, pad: 'warm', padGain: 0.009, fill: 'frame',
    intro: 'I',
    parts: {
      I: { chords: 'Am | F', mel: rests(2, 4), drums: 0 },
      A: {
        chords: 'Am | Em | F | C | Dm | Am | F G | E7', drums: 1,
        mel: 'E5:6 D5:2 C5:4 A4:4 | B4:6 C5:2 B4:4 G4:4 | A4:4 C5:4 F5:6 E5:2 | E5:12 E5:2 F5:2 | ' +
             'A5:6 G5:2 F5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | A4:4 C5:4 B4:4 D5:4 | E5:8 G#4:4 B4:4',
      },
      A2: {
        chords: 'Am | Em | F | C | Dm | Am | Dm E7 | Am', harmony: 'guitar',
        mel: 'E5:6 D5:2 C5:4 A4:4 | B4:6 C5:2 B4:4 G4:4 | A4:4 C5:4 F5:6 E5:2 | E5:12 E5:2 F5:2 | ' +
             'A5:6 G5:2 F5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | F5:4 D5:4 B4:4 G#4:4 | A4:12 r:4',
      },
      B: {
        chords: 'F | G | C | Am | F | C/E | Dm | E7', lead: ['fiddle'], harmony: 'clarinet',
        mel: 'C5:2 F5:2 A5:8 G5:2 F5:2 | B4:2 D5:2 G5:8 F5:2 D5:2 | C5:2 E5:2 G5:4 C6:6 B5:2 | A5:10 r:2 G5:2 A5:2 | ' +
             'C6:6 A5:2 F5:4 A5:4 | G5:6 E5:2 C5:4 E5:4 | F5:6 E5:2 D5:4 F5:4 | E5:8 D5:4 B4:4',
      },
    },
    form: ['A', 'A2', 'B', 'A2'],
  },

  /** A 6/8 shanty: verse, then a held "heave-ho" chorus that comes home with the verse's own tail. */
  port: {
    name: 'Brineholm Shanty', bpm: 150, meter: 3, pulse: 6, lead: ['accordion'], leadGain: 0.075,
    comp: 'jig', compInst: 'guitar', compGain: 0.055, bass: 'pick', bassGain: 0.13,
    kit: 'shanty', drumGain: 0.42, reverb: 0.18, fill: 'frame',
    intro: 'I',
    parts: {
      I: { chords: 'D | G | A | D', mel: rests(4, 3), drums: 1 },
      A: {
        chords: 'D | D | G | D | Bm | G | A | A | D | D | G | D | G | D | A | D',
        mel: 'A4:4 D5:2 D5:4 E5:2 | F#5:4 E5:2 D5:4 A4:2 | B4:4 D5:2 G5:4 F#5:2 | F#5:6 D5:6 | ' +
             'F#5:4 F#5:2 F#5:4 G5:2 | B5:4 A5:2 G5:4 D5:2 | E5:4 F#5:2 E5:4 C#5:2 | E5:6 A4:6 | ' +
             'A4:4 D5:2 D5:4 E5:2 | F#5:4 E5:2 D5:4 A4:2 | B4:4 D5:2 G5:4 A5:2 | A5:6 F#5:6 | ' +
             'B5:4 B5:2 A5:4 G5:2 | F#5:4 G5:2 F#5:4 D5:2 | E5:4 D5:2 C#5:4 E5:2 | D5:10 r:2',
      },
      B: {
        chords: 'G | D | G | A | Bm | F#m | G | A | G | D | G | D | G | D | A | D',
        lead: ['fiddle', 'whistle'], harmony: 'accordion',
        mel: 'D6:6 B5:6 | A5:4 F#5:2 D5:6 | B5:4 A5:2 G5:4 B5:2 | A5:10 r:2 | ' +
             'D6:6 B5:6 | A5:4 F#5:2 C#5:6 | G5:4 A5:2 B5:4 G5:2 | E5:6 A5:6 | ' +
             'D6:6 B5:6 | A5:4 F#5:2 D5:6 | B5:4 C#6:2 D6:4 B5:2 | A5:10 r:2 | ' +
             'B5:4 B5:2 A5:4 G5:2 | F#5:4 G5:2 F#5:4 D5:2 | E5:4 D5:2 C#5:4 E5:2 | D5:10 r:2',
      },
    },
    form: ['A', 'B'],
  },

  /** Sun on open water: a 3-3-2 steel pan tune that keeps leaning over the beat. */
  coast: {
    name: 'Saltwind Run', bpm: 116, meter: 4, lead: ['steel', 'marimba'], leadGain: 0.09,
    comp: 'island', compInst: 'guitar', compGain: 0.045, bass: 'pick', bassGain: 0.1,
    kit: 'island', drumGain: 0.42, reverb: 0.2,
    parts: {
      A: {
        chords: 'F | Bb | C | F | Dm | Bb | C | C7',
        mel: 'C5:6 F5:6 A5:4 | D5:6 F5:6 Bb5:4 | G5:6 E5:6 C5:4 | F5:6 G5:2 A5:8 | ' +
             'A5:6 D6:6 C6:4 | Bb5:6 F5:6 D5:4 | E5:4 G5:4 Bb5:4 A5:2 G5:2 | G5:12 r:4',
      },
      A2: {
        chords: 'F | Bb | C | F | Dm | Bb | Bb C | F', harmony: 'marimba',
        mel: 'C5:6 F5:6 A5:4 | D5:6 F5:6 Bb5:4 | G5:6 E5:6 C5:4 | F5:6 G5:2 A5:8 | ' +
             'A5:6 D6:6 C6:4 | Bb5:6 F5:6 D5:4 | D5:4 F5:4 E5:4 G5:4 | F5:12 r:4',
      },
      B: {
        chords: 'Bb | C | Am | Dm | Bb | C | F | C7', lead: ['flute', 'steel'],
        mel: 'D6:8 Bb5:4 F5:4 | C6:6 Bb5:2 G5:8 | A5:4 C6:4 E6:6 D6:2 | D6:6 A5:2 F5:8 | ' +
             'Bb5:2 C6:2 D6:6 C6:2 Bb5:4 | C6:2 Bb5:2 C6:6 E6:6 | F6:4 C6:4 A5:4 F5:4 | G5:8 Bb5:4 E5:4',
      },
    },
    form: ['A', 'A2', 'B', 'A2'],
  },

  /** Light through deep water: slow vibraphone phrases over rippling celesta sixteenths. */
  coral: {
    name: 'The Drowned Sanctum', bpm: 82, meter: 4, lead: ['vibes'], leadGain: 0.1,
    comp: 'arp16', compInst: 'celesta', compGain: 0.026, bass: 'sub', bassGain: 0.085,
    kit: 'tide', drumGain: 0.32, reverb: 0.42, pad: 'glass', padGain: 0.013,
    parts: {
      A: {
        chords: 'Emaj7 | A | C#m7 | B | Emaj7 | G#m | Amaj7 | B', drums: 0,
        mel: 'B5:6 G#5:2 E5:8 | C#5:4 E5:4 A5:6 G#5:2 | G#5:6 E5:2 C#5:8 | F#5:4 D#5:4 B4:8 | ' +
             'B5:6 G#5:2 E5:4 G#5:4 | D#6:6 B5:2 G#5:8 | C#6:4 E6:4 C#6:4 A5:4 | B5:12 r:4',
      },
      A2: {
        chords: 'Emaj7 | A | C#m7 | B | Emaj7 | G#m | A B | E', harmony: 'flute', drums: 1,
        mel: 'B5:6 G#5:2 E5:8 | C#5:4 E5:4 A5:6 G#5:2 | G#5:6 E5:2 C#5:8 | F#5:4 D#5:4 B4:8 | ' +
             'B5:6 G#5:2 E5:4 G#5:4 | D#6:6 B5:2 G#5:8 | C#6:4 A5:4 F#5:4 D#5:4 | E5:12 r:4',
      },
      B: {
        chords: 'Amaj7 | B | G#m | C#m | F#m | B | E | B7', lead: ['flute', 'vibes'], drums: 2,
        mel: 'E6:8 C#6:4 A5:4 | D#6:8 B5:4 F#5:4 | G#5:4 B5:4 D#6:8 | E6:6 D#6:2 C#6:8 | ' +
             'A5:4 C#6:4 F#6:8 | D#6:4 C#6:4 B5:8 | G#5:4 B5:4 E6:8 | D#6:4 B5:4 A5:4 F#5:4',
      },
    },
    form: ['A', 'B', 'A2'],
  },

  /** Horn calls leaping a fifth into the wind, over a string ostinato and taiko. */
  storm: {
    name: 'Thunderroost', bpm: 146, meter: 4, lead: ['horn', 'brass'], leadGain: 0.08,
    comp: 'drive', compInst: 'spicc', compGain: 0.075, bass: 'saw', bassGain: 0.075,
    kit: 'thunder', drumGain: 0.42, reverb: 0.2, counterInst: 'strings', crash: true, fill: 'taiko',
    parts: {
      A: {
        chords: 'Gm | Eb | Bb | F | Gm | Eb | F | D',
        mel: 'G4:4 D5:8 Eb5:2 D5:2 | Bb4:4 G5:8 F5:2 Eb5:2 | F5:6 D5:2 Bb4:4 D5:4 | C5:12 r:4 | ' +
             'G4:4 D5:8 G5:2 A5:2 | Bb5:8 G5:4 Eb5:4 | A5:6 G5:2 F5:4 A5:4 | F#5:8 A5:4 D5:4',
      },
      A2: {
        chords: 'Gm | Eb | Bb | F | Gm | Eb | Cm D | Gm', harmony: 'horn',
        mel: 'G4:4 D5:8 Eb5:2 D5:2 | Bb4:4 G5:8 F5:2 Eb5:2 | F5:6 D5:2 Bb4:4 D5:4 | C5:12 r:4 | ' +
             'G4:4 D5:8 G5:2 A5:2 | Bb5:8 G5:4 Eb5:4 | C5:2 Eb5:2 G5:4 F#5:4 A5:4 | G5:12 r:4',
      },
      B: {
        chords: 'Eb | F | Gm | Bb | Eb | F | D | D7', lead: ['strings', 'horn'],
        mel: 'G5:4 Bb5:4 Eb6:8 | C6:6 Bb5:2 A5:4 F5:4 | Bb5:6 A5:2 G5:4 D5:4 | F5:4 Bb5:4 D6:8 | ' +
             'Eb6:6 D6:2 C6:4 Bb5:4 | C6:4 A5:4 F5:4 C6:4 | D6:6 C6:2 A5:4 F#5:4 | A5:4 C6:4 D6:8',
        counter: 'Bb4:8 G4:8 | A4:8 C5:8 | D5:8 Bb4:8 | D5:8 F5:8 | G4:8 Bb4:8 | A4:8 F4:8 | F#4:8 A4:8 | C5:8 F#4:8',
      },
    },
    form: ['A', 'A2', 'B', 'A2'],
  },

  // ------------------------------------------------------------------ content v5: the arcane depths
  /** Tiptoeing waltz with a theremin trio, then a creeping chromatic bass. More grin than fright. */
  haunted: {
    name: "Gravedigger's Waltz", bpm: 146, meter: 3, swing: 0.08, lead: ['pizz', 'celesta'], leadGain: 0.105,
    comp: 'waltz', compInst: 'pizz', compGain: 0.06, bass: 'tri', bassGain: 0.15,
    kit: 'spooky', drumGain: 0.42, reverb: 0.28, fill: 'wood',
    parts: {
      A: {
        chords: 'Am | Am | E7 | Am | Dm | Am | B7 | E7', drums: 1,
        mel: 'A5:4 E5:2 r:2 C5:2 r:2 | A5:4 E5:2 r:2 C5:2 r:2 | G#5:2 A5:2 B5:4 D5:4 | C5:8 r:4 | ' +
             'D6:4 A5:2 r:2 F5:2 r:2 | C6:4 A5:2 r:2 E5:2 r:2 | D#5:2 F#5:2 A5:4 B5:4 | G#5:8 r:4',
      },
      A2: {
        chords: 'Am | Am | E7 | Am | Dm | Am | E7 | Am', lead: ['clarinet', 'pizz'],
        mel: 'A5:4 E5:2 r:2 C5:2 r:2 | A5:4 E5:2 r:2 C5:2 r:2 | G#5:2 A5:2 B5:4 D5:4 | C5:8 r:4 | ' +
             'D6:4 A5:2 r:2 F5:2 r:2 | C6:4 A5:2 r:2 E5:2 r:2 | B4:2 D5:2 G#5:4 B5:4 | A5:8 r:4',
      },
      B: {
        chords: 'F | C | Dm | Am | F | C | B7 | E7', lead: ['theremin'],
        mel: 'A5:8 C6:4 | G5:8 E5:4 | F5:4 A5:4 D6:4 | C6:8 A5:4 | A5:8 F5:4 | E5:4 G5:4 C6:4 | B5:4 A5:4 F#5:4 | G#5:8 B5:4',
      },
      C: {
        chords: 'Am | E/G# | C/G | D/F# | F | Am/E | Dm | E7', lead: ['celesta', 'pizz'], drums: 1,
        mel: 'E5:2 r:2 A5:2 r:2 C6:2 r:2 | B5:2 r:2 G#5:2 r:2 E5:2 r:2 | E5:2 r:2 G5:2 r:2 C6:2 r:2 | A5:2 r:2 F#5:2 r:2 D5:2 r:2 | ' +
             'C6:4 A5:4 F5:4 | E5:4 A5:4 C6:4 | D6:4 F5:4 A5:4 | G#5:4 B5:4 E6:4',
      },
    },
    form: ['A', 'A2', 'B', 'A2', 'C', 'A2'],
  },

  /** Lady Ravenmoor's ball, danced with knives: harpsichord, strings and a house organ. */
  manor: {
    name: 'Masque of Ravenmoor', bpm: 164, meter: 3, lead: ['harpsi', 'strings'], leadGain: 0.085,
    comp: 'masque', compInst: 'harpsi', compGain: 0.034, bass: 'saw', bassGain: 0.075,
    kit: 'masque', drumGain: 0.42, reverb: 0.26, counterInst: 'harpsi', crash: true, fill: 'snare',
    parts: {
      A: {
        chords: 'Dm | A7 | Dm | D7 | Gm | Dm | E7 | A7',
        mel: 'D5:2 F5:2 A5:4 D6:4 | C#6:6 A5:2 E5:4 | F5:2 A5:2 D6:4 F6:4 | F#5:4 A5:4 C6:4 | ' +
             'Bb5:6 A5:2 G5:4 | F5:4 A5:4 D5:4 | E5:4 G#5:4 B5:4 | A5:4 G5:4 E5:4',
      },
      A2: {
        chords: 'Dm | A7 | Dm | D7 | Gm | Dm | A7 | Dm', harmony: 'strings',
        mel: 'D5:2 F5:2 A5:4 D6:4 | C#6:6 A5:2 E5:4 | F5:2 A5:2 D6:4 F6:4 | F#5:4 A5:4 C6:4 | ' +
             'Bb5:6 A5:2 G5:4 | F5:4 D5:4 A5:4 | C#5:4 E5:4 G5:4 | D5:12',
      },
      B: {
        chords: 'Bb | C | F | Dm | Gm | A7 | Bb | A7', lead: ['strings', 'brass'],
        mel: 'D6:8 F6:4 | E6:8 C6:4 | C6:6 Bb5:2 A5:4 | A5:4 D6:8 | Bb5:4 D6:4 G6:4 | E6:8 C#6:4 | D6:4 Bb5:4 F5:4 | E5:4 A5:4 C#6:4',
        counter: 'Bb4:2 D5:2 F5:2 D5:2 Bb4:2 D5:2 | C5:2 E5:2 G5:2 E5:2 C5:2 E5:2 | A4:2 C5:2 F5:2 C5:2 A4:2 C5:2 | D5:2 F5:2 A5:2 F5:2 D5:2 F5:2 | ' +
                 'Bb4:2 D5:2 G5:2 D5:2 Bb4:2 D5:2 | C#5:2 E5:2 A5:2 E5:2 C#5:2 E5:2 | Bb4:2 D5:2 F5:2 D5:2 Bb4:2 D5:2 | C#5:2 E5:2 A5:2 E5:2 C#5:2 E5:2',
      },
      C: {
        chords: 'Dm | Eb | Dm | A7 | Gm | Dm/A | Eb | A7', lead: ['organ', 'harpsi'],
        mel: 'A5:4 F5:4 D5:4 | Bb5:4 G5:4 Eb5:4 | A5:4 F5:4 D5:4 | G5:4 E5:4 C#5:4 | ' +
             'D5:4 G5:4 Bb5:4 | A5:4 D6:4 F6:4 | Eb6:4 Bb5:4 G5:4 | A5:4 C#6:4 E6:4',
      },
    },
    form: ['A', 'A2', 'B', 'A2', 'C', 'B', 'A2'],
  },

  /** Facets: a quick falling glint, answered by a long held light. */
  crystal: {
    name: 'Prism Light', bpm: 106, meter: 4, lead: ['glock', 'ep'], leadGain: 0.085,
    comp: 'arp8', compInst: 'harp', compGain: 0.042, bass: 'sub', bassGain: 0.085,
    kit: 'prism', drumGain: 0.36, reverb: 0.36, pad: 'glass', padGain: 0.012,
    parts: {
      A: {
        chords: 'G | A | F#m | Bm | G | A | D | D', drums: 1,
        mel: 'D6:2 B5:2 G5:4 B5:6 A5:2 | C#6:2 A5:2 E5:4 A5:8 | A5:2 C#6:2 F#6:4 E6:4 C#6:4 | D6:12 r:4 | ' +
             'D6:2 B5:2 G5:4 B5:6 D6:2 | E6:2 C#6:2 A5:4 E6:8 | F#6:6 E6:2 D6:4 A5:4 | D6:12 r:4',
      },
      B: {
        chords: 'Em | Bm | G | D | Em | F#m | G | A', lead: ['flute', 'celesta'], harmony: 'ep',
        mel: 'G5:8 B5:4 E6:4 | D6:6 C#6:2 B5:8 | B5:4 D6:4 G6:6 F#6:2 | F#6:4 D6:4 A5:8 | ' +
             'E6:6 F#6:2 G6:4 E6:4 | C#6:6 A5:2 F#5:8 | G5:4 B5:4 D6:4 G6:4 | E6:8 C#6:4 A5:4',
      },
    },
    form: ['A', 'B', 'A', 'B'],
  },

  /** Interlocking gears: staccato clarinet wheel, ticking escapement, a warm tune in the middle. */
  clockwork: {
    name: 'The Grand Escapement', bpm: 122, meter: 4, lead: ['clarinet', 'glock'], leadGain: 0.08,
    comp: 'clock', compInst: 'marimba', compGain: 0.055, bass: 'pick', bassGain: 0.09,
    kit: 'clock', drumGain: 0.5, reverb: 0.16, fill: 'clank',
    intro: 'I',
    parts: {
      I: { chords: 'Em | Em', mel: rests(2, 4), drums: 1 },
      A: {
        chords: 'Em | Em | A | Em | C | D | B7 | B7',
        mel: 'E5:2 r:2 E5:2 G5:2 B5:2 r:2 G5:2 E5:2 | B5:2 r:2 B5:2 A5:2 G5:2 r:2 E5:2 r:2 | C#5:2 r:2 E5:2 A5:2 C#6:2 r:2 A5:2 E5:2 | G5:4 F#5:2 E5:2 B4:4 r:4 | ' +
             'E5:2 r:2 G5:2 C6:2 E6:2 r:2 C6:2 G5:2 | F#5:2 r:2 A5:2 D6:2 F#6:2 r:2 D6:2 A5:2 | D#6:4 B5:4 F#5:4 A5:4 | B5:8 r:4 B4:2 D#5:2',
      },
      A2: {
        chords: 'Em | Em | A | Em | C | D | C B7 | Em', lead: ['pulse', 'glock'],
        mel: 'E5:2 r:2 E5:2 G5:2 B5:2 r:2 G5:2 E5:2 | B5:2 r:2 B5:2 A5:2 G5:2 r:2 E5:2 r:2 | C#5:2 r:2 E5:2 A5:2 C#6:2 r:2 A5:2 E5:2 | G5:4 F#5:2 E5:2 B4:4 r:4 | ' +
             'E5:2 r:2 G5:2 C6:2 E6:2 r:2 C6:2 G5:2 | F#5:2 r:2 A5:2 D6:2 F#6:2 r:2 D6:2 A5:2 | G5:4 E5:4 D#5:4 F#5:4 | E5:12 r:4',
      },
      B: {
        chords: 'G | D | Am | Em | G | D | C | B7', lead: ['strings', 'clarinet'], harmony: 'clarinet',
        mel: 'D6:6 B5:2 G5:8 | A5:6 F#5:2 D5:8 | C6:6 B5:2 A5:4 E5:4 | G5:4 B5:4 E6:8 | ' +
             'D6:6 E6:2 D6:4 B5:4 | A5:4 D6:4 F#6:8 | E6:4 C6:4 G5:4 C6:4 | B5:4 A5:4 F#5:4 D#5:4',
      },
    },
    form: ['A', 'A2', 'B', 'A2'],
  },

  /** The whole sky at once: a rising horn hymn that borrows bVI and bVII to come home. */
  astral: {
    name: 'The Ninth Sky', bpm: 78, meter: 4, lead: ['horn', 'strings'], leadGain: 0.085,
    comp: 'arp8', compInst: 'celesta', compGain: 0.032, bass: 'sub', bassGain: 0.08,
    kit: 'cosmos', drumGain: 0.45, reverb: 0.42, pad: 'choir', padGain: 0.02, counterInst: 'strings', crash: true, fill: 'timp',
    intro: 'I',
    parts: {
      I: { chords: 'C | Ab', mel: rests(2, 4), drums: 0 },
      A: {
        chords: 'C | Em | F | Fm | C/G | Ab | Bb | C', drums: 1,
        mel: 'G4:4 C5:4 G5:8 | E5:4 G5:4 B5:8 | A5:6 G5:2 F5:4 C6:4 | C6:8 Ab5:4 F5:4 | ' +
             'E5:4 G5:4 C6:8 | Eb6:6 D6:2 C6:4 Ab5:4 | D6:6 C6:2 Bb5:4 F5:4 | C6:12 r:4',
        counter: 'E4:8 G4:8 | B3:8 D4:8 | C4:8 A3:8 | C4:8 Ab3:8 | G3:8 C4:8 | C4:8 Eb4:8 | D4:8 F4:8 | E4:12 r:4',
      },
      B: {
        chords: 'F | G | Em | Am | Ab | Bb | Gsus4 | G', lead: ['voices', 'horn'], harmony: 'strings',
        mel: 'A5:4 C6:4 F6:8 | D6:6 C6:2 B5:8 | B5:4 G5:4 E5:4 G5:4 | C6:4 A5:4 E6:8 | ' +
             'Eb6:8 C6:4 Ab5:4 | F6:8 D6:4 Bb5:4 | G5:4 C6:4 D6:8 | D6:6 B5:2 G5:8',
      },
    },
    form: ['A', 'B'],
  },

  // ------------------------------------------------------------------ combat
  /** Late bosses (level 75 and up): brass and choir over sixteenths, with the Neapolitan chord as the threat. */
  titan: {
    name: 'What Fate Unmade', bpm: 158, meter: 4, lead: ['brass', 'horn'], leadGain: 0.075,
    comp: 'drive', compInst: 'spicc', compGain: 0.075, bass: 'saw', bassGain: 0.08,
    kit: 'titan', drumGain: 0.38, reverb: 0.2, pad: 'choir', padGain: 0.016, counterInst: 'strings', crash: true, fill: 'taiko',
    parts: {
      A: {
        chords: 'Cm | Cm | Ab | G | Cm | Fm | Db | G',
        mel: 'C5:4 C5:2 D5:2 Eb5:4 G5:4 | C6:6 Bb5:2 G5:8 | Ab5:4 Ab5:2 Bb5:2 C6:4 Eb6:4 | D6:8 B5:4 G5:4 | ' +
             'C5:4 C5:2 D5:2 Eb5:4 G5:4 | Ab5:4 C6:4 F6:6 Eb6:2 | Db6:6 C6:2 Ab5:4 F5:4 | G5:4 B5:4 D6:8',
      },
      A2: {
        chords: 'Cm | Cm | Ab | G | Cm | Fm | Fm G | Cm', harmony: 'brass',
        mel: 'C5:4 C5:2 D5:2 Eb5:4 G5:4 | C6:6 Bb5:2 G5:8 | Ab5:4 Ab5:2 Bb5:2 C6:4 Eb6:4 | D6:8 B5:4 G5:4 | ' +
             'C5:4 C5:2 D5:2 Eb5:4 G5:4 | Ab5:4 C6:4 F6:6 Eb6:2 | C6:4 Ab5:4 G5:4 B5:4 | C6:12 r:4',
      },
      B: {
        chords: 'Ab | Bb | Cm | Gm | Ab | Bb | G | G7', lead: ['voices', 'brass'],
        mel: 'Eb6:8 C6:4 Ab5:4 | F6:8 D6:4 Bb5:4 | G6:6 F6:2 Eb6:4 C6:4 | D6:4 Bb5:4 G5:8 | ' +
             'C6:4 Eb6:4 Ab6:8 | F6:4 D6:4 Bb5:4 D6:4 | G5:4 B5:4 D6:4 G6:4 | F6:8 D6:4 B5:4',
        counter: 'C5:8 Eb5:8 | D5:8 F5:8 | Eb5:8 C5:8 | D5:8 Bb4:8 | Eb5:8 C5:8 | D5:8 Bb4:8 | B4:8 D5:8 | D5:8 B4:8',
      },
    },
    form: ['A', 'A2', 'B', 'A2'],
  },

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

for (const [key, song] of Object.entries(SONGS)) song.trim = SONG_TRIM[key] ?? 1;
