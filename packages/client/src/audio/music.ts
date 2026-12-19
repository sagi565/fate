// Procedural, generative background music. Each theme is a small "band": pad, bass, arpeggio,
// a lead that improvises phrases from the chord (seeded, so phrases recur and become memorable),
// and soft drums. Songs move through sections (intro / groove / melody / breakdown) so they
// breathe instead of looping. Themes crossfade when the map changes.
import { Synth, midiToHz } from './synth';
import { hash32, Rng } from '@fate/shared';

type Inst = 'pluck' | 'bell' | 'marimba' | 'ep' | 'pulse' | 'flute' | 'saw' | 'kalimba';
type Pad = 'warm' | 'glass' | 'organ' | 'choir' | 'none';

export interface Theme {
  name: string;
  bpm: number;
  root: number;             // MIDI note of the tonic (around C3..A3)
  mode: number[];           // 7 scale intervals
  prog: number[];           // scale degrees per bar (0-based)
  sevenths: boolean;
  swing: number;            // 0..0.3
  pad: { type: Pad; cutoff: number; gain: number };
  bass: { pattern: string; type: 'tri' | 'pulse' | 'sub' | 'saw'; gain: number } | null;
  arp: { pattern: number[]; rate: 8 | 16; inst: Inst; octave: number; gain: number } | null;
  lead: { inst: Inst; octave: number; density: number; gain: number } | null;
  drums: { kick: string; snare: string; hat: string; perc?: string; gain: number } | null;
  crackle?: boolean;
  reverb: number;           // send 0..1
  form?: Section[];
}
type Section = 'intro' | 'groove' | 'melody' | 'break' | 'full';

const MODES = {
  ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], locrian: [0, 1, 3, 5, 6, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygianDom: [0, 1, 4, 5, 7, 8, 10],
};

const DEFAULT_FORM: Section[] = ['intro', 'groove', 'melody', 'melody', 'break', 'groove', 'full', 'melody'];

export const THEMES: Record<string, Theme> = {
  town: {
    name: 'Hearth', bpm: 84, root: 53, mode: MODES.ionian, prog: [0, 5, 3, 4, 0, 5, 1, 4], sevenths: true, swing: 0.16,
    pad: { type: 'warm', cutoff: 1100, gain: 0.05 },
    bass: { pattern: 'R..R..5.R...O.5.', type: 'tri', gain: 0.16 },
    arp: { pattern: [0, -1, 2, -1, 1, -1, 3, 2], rate: 8, inst: 'ep', octave: 1, gain: 0.07 },
    lead: { inst: 'kalimba', octave: 2, density: 0.45, gain: 0.08 },
    drums: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x...x...x...xx', gain: 0.55 },
    crackle: true, reverb: 0.35,
  },
  meadow: {
    name: 'Green Lowlands', bpm: 104, root: 55, mode: MODES.ionian, prog: [0, 4, 5, 3], sevenths: false, swing: 0.08,
    pad: { type: 'glass', cutoff: 1800, gain: 0.04 },
    bass: { pattern: 'R...5...R...5.O.', type: 'tri', gain: 0.15 },
    arp: { pattern: [0, 1, 2, 3, 2, 1, 0, 1], rate: 8, inst: 'pluck', octave: 1, gain: 0.06 },
    lead: { inst: 'flute', octave: 2, density: 0.55, gain: 0.07 },
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', perc: '......x.......x.', gain: 0.45 },
    reverb: 0.3,
  },
  forest: {
    name: 'Whisperwood', bpm: 92, root: 50, mode: MODES.dorian, prog: [0, 3, 0, 6, 0, 3, 4, 6], sevenths: true, swing: 0.1,
    pad: { type: 'choir', cutoff: 1200, gain: 0.045 },
    bass: { pattern: 'R.....R.5.......', type: 'tri', gain: 0.15 },
    arp: { pattern: [0, 2, 1, 3, 0, 2, 4, 3], rate: 16, inst: 'marimba', octave: 1, gain: 0.05 },
    lead: { inst: 'flute', octave: 2, density: 0.35, gain: 0.06 },
    drums: { kick: 'x.........x.....', snare: '........x.......', hat: '..x...x...x...x.', perc: 'x..x..x...x..x..', gain: 0.35 },
    reverb: 0.45,
  },
  desert: {
    name: 'Sunscour', bpm: 96, root: 52, mode: MODES.phrygianDom, prog: [0, 1, 0, 6], sevenths: false, swing: 0.12,
    pad: { type: 'warm', cutoff: 900, gain: 0.04 },
    bass: { pattern: 'R..R..R.R...R.5.', type: 'tri', gain: 0.15 },
    arp: { pattern: [0, -1, 1, 0, 2, -1, 1, 0], rate: 16, inst: 'pluck', octave: 1, gain: 0.06 },
    lead: { inst: 'pulse', octave: 2, density: 0.4, gain: 0.05 },
    drums: { kick: 'x.....x.x.......', snare: '....x.......x..x', hat: '', perc: 'x.xx..x.x.xx..x.', gain: 0.45 },
    reverb: 0.3,
  },
  snow: {
    name: 'Hushfall', bpm: 72, root: 57, mode: MODES.lydian, prog: [0, 1, 0, 4, 5, 1, 3, 4], sevenths: true, swing: 0,
    pad: { type: 'glass', cutoff: 2200, gain: 0.05 },
    bass: { pattern: 'R...............', type: 'sub', gain: 0.13 },
    arp: { pattern: [0, 2, 4, 3, 1, 3, 2, 4], rate: 8, inst: 'bell', octave: 2, gain: 0.045 },
    lead: { inst: 'bell', octave: 2, density: 0.25, gain: 0.05 },
    drums: null, reverb: 0.6,
  },
  volcano: {
    name: 'Cinder Deep', bpm: 124, root: 45, mode: MODES.harmonic, prog: [0, 0, 5, 4], sevenths: false, swing: 0,
    pad: { type: 'warm', cutoff: 700, gain: 0.04 },
    bass: { pattern: 'RR.RR.RR.RR.R.5.', type: 'saw', gain: 0.12 },
    arp: { pattern: [0, 1, 2, 1, 0, 1, 2, 3], rate: 16, inst: 'pluck', octave: 1, gain: 0.05 },
    lead: { inst: 'saw', octave: 2, density: 0.45, gain: 0.05 },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx', perc: '..............xx', gain: 0.55 },
    reverb: 0.25,
  },
  ruins: {
    name: 'Old Stones', bpm: 80, root: 50, mode: MODES.aeolian, prog: [0, 5, 2, 6, 0, 5, 3, 4], sevenths: true, swing: 0.06,
    pad: { type: 'choir', cutoff: 1000, gain: 0.05 },
    bass: { pattern: 'R.......5.......', type: 'tri', gain: 0.14 },
    arp: { pattern: [0, -1, 2, -1, 3, -1, 2, -1], rate: 8, inst: 'ep', octave: 1, gain: 0.06 },
    lead: { inst: 'bell', octave: 2, density: 0.3, gain: 0.05 },
    drums: { kick: 'x.........x.....', snare: '....x.......x...', hat: '....x.......x...', gain: 0.3 },
    reverb: 0.55,
  },
  abyss: {
    name: 'Underdark', bpm: 66, root: 45, mode: MODES.phrygian, prog: [0, 1, 0, 6], sevenths: false, swing: 0,
    pad: { type: 'choir', cutoff: 650, gain: 0.06 },
    bass: { pattern: 'R...............', type: 'sub', gain: 0.16 },
    arp: { pattern: [0, -1, -1, 2, -1, -1, 1, -1], rate: 8, inst: 'bell', octave: 1, gain: 0.04 },
    lead: null,
    drums: { kick: 'x...............', snare: '', hat: '', perc: '..........x.....', gain: 0.35 },
    reverb: 0.7,
  },
  sky: {
    name: 'Skyreach', bpm: 108, root: 55, mode: MODES.mixolydian, prog: [0, 6, 3, 0], sevenths: false, swing: 0.06,
    pad: { type: 'glass', cutoff: 2400, gain: 0.045 },
    bass: { pattern: 'R...R.5.R...R.O.', type: 'tri', gain: 0.14 },
    arp: { pattern: [0, 2, 4, 2, 1, 3, 4, 3], rate: 16, inst: 'kalimba', octave: 1, gain: 0.05 },
    lead: { inst: 'flute', octave: 2, density: 0.5, gain: 0.065 },
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', gain: 0.4 },
    reverb: 0.45,
  },
  city: {
    name: 'Lantern Streets', bpm: 90, root: 50, mode: MODES.dorian, prog: [0, 3, 6, 2], sevenths: true, swing: 0.18,
    pad: { type: 'warm', cutoff: 1000, gain: 0.05 },
    bass: { pattern: 'R..R....5..R.O..', type: 'tri', gain: 0.16 },
    arp: { pattern: [0, -1, 1, -1, 2, -1, 1, -1], rate: 8, inst: 'ep', octave: 1, gain: 0.07 },
    lead: { inst: 'pulse', octave: 2, density: 0.4, gain: 0.05 },
    drums: { kick: 'x......xx.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', gain: 0.5 },
    crackle: true, reverb: 0.3,
  },
  boss: {
    name: 'The Warden Wakes', bpm: 140, root: 45, mode: MODES.harmonic, prog: [0, 5, 3, 4], sevenths: false, swing: 0,
    pad: { type: 'organ', cutoff: 1400, gain: 0.035 },
    bass: { pattern: 'RRORRROR5R5ORR5O', type: 'saw', gain: 0.11 },
    arp: { pattern: [0, 1, 2, 3, 2, 1, 0, 1], rate: 16, inst: 'pluck', octave: 2, gain: 0.04 },
    lead: { inst: 'saw', octave: 2, density: 0.6, gain: 0.055 },
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', perc: '............xxxx', gain: 0.6 },
    reverb: 0.25, form: ['groove', 'full', 'full', 'melody', 'full', 'break', 'full', 'full'],
  },
  event: {
    name: 'Omen', bpm: 118, root: 48, mode: MODES.dorian, prog: [0, 6, 5, 6], sevenths: false, swing: 0.04,
    pad: { type: 'choir', cutoff: 1100, gain: 0.05 },
    bass: { pattern: 'R.R.R.R.R.R.5.5.', type: 'pulse', gain: 0.08 },
    arp: { pattern: [0, 2, 1, 3, 0, 2, 1, 4], rate: 16, inst: 'bell', octave: 1, gain: 0.04 },
    lead: { inst: 'pulse', octave: 2, density: 0.45, gain: 0.05 },
    drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.', perc: 'x...x...x...x.xx', gain: 0.5 },
    reverb: 0.4, form: ['groove', 'melody', 'full', 'melody', 'break', 'full'],
  },
  sovereign: {
    name: 'Sovereign Court', bpm: 76, root: 50, mode: MODES.lydian, prog: [0, 1, 4, 3, 0, 1, 5, 4], sevenths: true, swing: 0,
    pad: { type: 'organ', cutoff: 2000, gain: 0.05 },
    bass: { pattern: 'R.......5.......', type: 'sub', gain: 0.16 },
    arp: { pattern: [0, 2, 4, 2, 0, 2, 4, 3], rate: 8, inst: 'bell', octave: 2, gain: 0.045 },
    lead: { inst: 'saw', octave: 1, density: 0.35, gain: 0.05 },
    drums: { kick: 'x...............', snare: '', hat: '', perc: '........x.......', gain: 0.5 },
    reverb: 0.6,
  },
  battle: {
    name: 'Contest', bpm: 132, root: 47, mode: MODES.aeolian, prog: [0, 5, 6, 4], sevenths: false, swing: 0,
    pad: { type: 'warm', cutoff: 1200, gain: 0.035 },
    bass: { pattern: 'R.RR.RR.R.RR5.O.', type: 'pulse', gain: 0.08 },
    arp: { pattern: [0, 1, 2, 1, 3, 1, 2, 1], rate: 16, inst: 'pluck', octave: 2, gain: 0.04 },
    lead: { inst: 'pulse', octave: 2, density: 0.6, gain: 0.05 },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx', gain: 0.55 },
    reverb: 0.2,
  },
  title: {
    name: 'Fate', bpm: 70, root: 50, mode: MODES.lydian, prog: [0, 4, 5, 3], sevenths: true, swing: 0,
    pad: { type: 'glass', cutoff: 1600, gain: 0.055 },
    bass: { pattern: 'R...............', type: 'sub', gain: 0.12 },
    arp: { pattern: [0, 2, 4, 3, 2, 4, 1, 3], rate: 8, inst: 'bell', octave: 2, gain: 0.045 },
    lead: { inst: 'ep', octave: 2, density: 0.25, gain: 0.06 },
    drums: null, reverb: 0.65,
  },
};

export function themeFor(key: string): Theme {
  const k = key.toLowerCase();
  if (k === 'title' || k === 'menu') return THEMES.title;
  if (k.startsWith('event:')) {
    // every event template gets its own key & mode flavour, deterministically
    const h = hash32(k);
    const modes = [MODES.dorian, MODES.phrygian, MODES.harmonic, MODES.aeolian];
    return { ...THEMES.event, name: `Event ${k.slice(6)}`, root: 45 + (h % 7), mode: modes[(h >>> 4) % modes.length], bpm: 108 + ((h >>> 8) % 20) };
  }
  if (k.includes('boss')) return THEMES.boss;
  if (k.includes('court') || k.includes('sovereign') || k.includes('throne')) return THEMES.sovereign;
  if (k.includes('spire')) return { ...THEMES.sovereign, name: 'Upper Spire', bpm: 88, mode: MODES.mixolydian, root: 52, drums: THEMES.sky.drums };
  if (k.includes('pvp') || k.includes('arena') || k.includes('war')) return THEMES.battle;
  if (k.startsWith('town')) return THEMES.town;
  for (const b of ['meadow', 'lowlands', 'forest', 'desert', 'snow', 'volcano', 'ruins', 'abyss', 'sky', 'city'] as const) {
    if (k.includes(b)) return b === 'lowlands' ? THEMES.meadow : THEMES[b];
  }
  const list = [THEMES.meadow, THEMES.forest, THEMES.sky, THEMES.ruins];
  return list[hash32(k) % list.length];
}

// ============================================================================ instruments
export class Band {
  constructor(private s: Synth) {}

  note(inst: Inst, dest: AudioNode, t: number, midi: number, dur: number, gain: number): void {
    const s = this.s, f = midiToHz(midi), dt = (Math.random() - 0.5) * 8;
    switch (inst) {
      case 'pluck':
        s.tone(dest, t, { type: 'triangle', f, a: 0.003, d: Math.min(0.5, dur * 1.4 + 0.12), gain: gain * 0.9, lp: 3800, lp1: 700, detune: dt });
        s.tone(dest, t, { type: s.pulse(0.25), f, a: 0.003, d: 0.12, gain: gain * 0.35, lp: 2600, lp1: 600, detune: -dt });
        break;
      case 'kalimba':
        s.fm(dest, t, { f, ratio: 5.4, index: 0.35, indexDecay: 0.05, d: 0.7, gain: gain, detune: dt });
        s.tone(dest, t, { type: 'sine', f, a: 0.002, d: 0.8, gain: gain * 0.6 });
        break;
      case 'bell':
        s.fm(dest, t, { f, ratio: 3.5, index: 0.9, indexDecay: 0.4, d: 1.6, gain: gain * 0.9, detune: dt });
        break;
      case 'marimba':
        s.fm(dest, t, { f, ratio: 4, index: 0.45, indexDecay: 0.06, d: 0.45, gain: gain * 1.1, detune: dt });
        break;
      case 'ep':
        s.fm(dest, t, { f, ratio: 1, index: 1.1, indexDecay: 0.5, a: 0.004, d: 0.4, s: 0.45, hold: Math.max(0, dur - 0.3), r: 0.5, gain: gain, detune: dt });
        s.fm(dest, t, { f: f * 2, ratio: 1, index: 0.3, d: 0.6, gain: gain * 0.25, detune: -dt });
        break;
      case 'pulse':
        s.tone(dest, t, { type: s.pulse(0.25), f, a: 0.01, d: 0.12, s: 0.7, hold: Math.max(0, dur - 0.12), r: 0.12, gain, lp: 3200, vibrato: [5.5, 14, 0.18], detune: dt });
        break;
      case 'flute':
        s.tone(dest, t, { type: 'sine', f, a: 0.05, d: 0.15, s: 0.8, hold: Math.max(0, dur - 0.15), r: 0.15, gain, vibrato: [5, 16, 0.2], detune: dt });
        s.tone(dest, t, { type: 'triangle', f: f * 2, a: 0.06, d: 0.15, s: 0.6, hold: Math.max(0, dur - 0.15), r: 0.1, gain: gain * 0.12 });
        s.burst(dest, t, { type: 'bandpass', f: f * 2, q: 4, a: 0.03, d: 0.1, gain: gain * 0.25 });
        break;
      case 'saw':
        for (const d of [-9, 9]) s.tone(dest, t, { type: 'sawtooth', f, a: 0.02, d: 0.2, s: 0.65, hold: Math.max(0, dur - 0.2), r: 0.18, gain: gain * 0.55, lp: 2200, lp1: 1200, detune: d + dt, vibrato: [5.5, 10, 0.25] });
        break;
    }
  }

  pad(type: Pad, dest: AudioNode, t: number, midis: number[], dur: number, gain: number, cutoff: number): void {
    if (type === 'none') return;
    const s = this.s;
    for (const m of midis) {
      const f = midiToHz(m);
      const env = { a: Math.min(0.8, dur * 0.3), d: 0.3, s: 0.85, hold: Math.max(0, dur - 0.9), r: 1.1 };
      switch (type) {
        case 'warm':
          for (const d of [-7, 7]) s.tone(dest, t, { type: 'sawtooth', f, ...env, gain: gain * 0.5, lp: cutoff, detune: d });
          break;
        case 'glass':
          s.tone(dest, t, { type: 'triangle', f, ...env, gain: gain * 0.8, detune: 4 });
          s.tone(dest, t, { type: 'sine', f: f * 2, ...env, gain: gain * 0.3, detune: -4 });
          break;
        case 'organ':
          [1, 2, 3, 4].forEach((h, i) => s.tone(dest, t, { type: 'sine', f: f * h, ...env, a: 0.12, gain: gain * [0.7, 0.4, 0.25, 0.12][i] }));
          break;
        case 'choir': {
          const g = s.gain(1), f1 = s.filter('bandpass', 750, 3), f2 = s.filter('bandpass', 1150, 4);
          g.connect(f1).connect(dest); g.connect(f2).connect(dest);
          for (const d of [-10, 0, 10]) s.tone(g, t, { type: 'sawtooth', f, ...env, gain: gain * 0.9, detune: d, vibrato: [4.5, 8] });
          break;
        }
      }
    }
  }

  bass(type: 'tri' | 'pulse' | 'sub' | 'saw', dest: AudioNode, t: number, midi: number, dur: number, gain: number): void {
    const s = this.s, f = midiToHz(midi);
    const e = { a: 0.006, d: 0.12, s: 0.75, hold: Math.max(0, dur - 0.14), r: 0.08 };
    switch (type) {
      case 'tri': s.tone(dest, t, { type: 'triangle', f, ...e, gain }); s.tone(dest, t, { type: 'sine', f: f / 2, ...e, gain: gain * 0.5 }); break;
      case 'pulse': s.tone(dest, t, { type: s.pulse(0.5), f, ...e, gain: gain * 0.8, lp: 900 }); break;
      case 'sub': s.tone(dest, t, { type: 'sine', f, ...e, a: 0.04, gain: gain * 1.2 }); break;
      case 'saw': s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.7, lp: 700, lp1: 300, q: 4 }); s.tone(dest, t, { type: 'sine', f: f / 2, ...e, gain: gain * 0.6 }); break;
    }
  }

  drum(kind: 'kick' | 'snare' | 'hat' | 'open' | 'perc' | 'tom', dest: AudioNode, t: number, gain: number): void {
    const s = this.s;
    switch (kind) {
      case 'kick': s.tone(dest, t, { type: 'sine', f: 140, f1: 44, glide: 0.11, a: 0.002, d: 0.22, gain: gain * 0.9 }); s.burst(dest, t, { type: 'lowpass', f: 1200, a: 0.001, d: 0.02, gain: gain * 0.2 }); break;
      case 'snare': s.burst(dest, t, { type: 'bandpass', f: 1900, q: 0.7, a: 0.001, d: 0.14, gain: gain * 0.4 }); s.tone(dest, t, { type: 'triangle', f: 200, f1: 150, a: 0.001, d: 0.07, gain: gain * 0.3 }); break;
      case 'hat': s.burst(dest, t, { type: 'highpass', f: 7500, q: 0.6, a: 0.001, d: 0.028, gain: gain * 0.16 }); break;
      case 'open': s.burst(dest, t, { type: 'highpass', f: 7000, q: 0.6, a: 0.001, d: 0.14, gain: gain * 0.12 }); break;
      case 'perc': s.burst(dest, t, { type: 'bandpass', f: 4200, q: 1.8, a: 0.001, d: 0.05, gain: gain * 0.18 }); break;
      case 'tom': s.tone(dest, t, { type: 'sine', f: 170, f1: 95, a: 0.002, d: 0.24, gain: gain * 0.5 }); break;
    }
  }
}

// ============================================================================ player
const RHYTHMS = [
  'x..x..x.x.......', 'x.x.x...x..x....', 'x...x...x.x.x...', 'x.......x...x.x.', '..x.x...x..x.x..', 'x..x..x...x.x...', 'x.....x.x.x.....', 'x...x.x...x.....',
];

export class ThemePlayer {
  readonly out: GainNode;
  private step = 0;
  private bar = 0;
  next = 0;
  private lastLead = 0;
  private phrase: { step: number; midi: number; len: number }[] = [];
  private seed: number;
  private alive = true;
  private sendGain: GainNode;

  constructor(private s: Synth, private band: Band, readonly theme: Theme, bus: AudioNode, reverb: AudioNode, readonly key: string) {
    this.out = s.gain(0);
    this.out.connect(bus);
    this.sendGain = s.gain(theme.reverb);
    this.out.connect(this.sendGain).connect(reverb);
    this.seed = hash32(key);
    this.next = s.ac.currentTime + 0.12;
  }

  get stepDur(): number { return 60 / this.theme.bpm / 4; }

  fadeTo(v: number, seconds: number): void {
    const g = this.out.gain, t = this.s.ac.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + seconds);
  }

  stop(seconds: number): void {
    this.fadeTo(0, seconds);
    setTimeout(() => { this.alive = false; this.out.disconnect(); this.sendGain.disconnect(); }, seconds * 1000 + 300);
  }

  get running(): boolean { return this.alive; }

  private section(): Section {
    const form = this.theme.form ?? DEFAULT_FORM;
    const block = Math.floor(this.bar / 4);
    return form[block % form.length];
  }

  private chord(bar: number): number[] {
    const th = this.theme, deg = th.prog[bar % th.prog.length];
    const tones = [0, 2, 4].concat(th.sevenths ? [6] : []);
    return tones.map((o) => {
      const d = deg + o;
      return th.root + th.mode[d % 7] + 12 * Math.floor(d / 7);
    });
  }

  private scaleNote(idx: number): number {
    const th = this.theme, o = Math.floor(idx / 7), i = ((idx % 7) + 7) % 7;
    return th.root + th.mode[i] + 12 * o;
  }

  /** Improvise a 2-bar phrase. A/A'/B structure: phrases 0,1,3 of each 4 reuse seeds. */
  private makePhrase(): void {
    const th = this.theme;
    if (!th.lead) { this.phrase = []; return; }
    const cycle = Math.floor(this.bar / 8);
    const slot = Math.floor(this.bar / 2) % 4;
    const seed = this.seed + (slot === 2 ? 1000 + cycle * 7 : slot === 3 ? 31 : 17) + (slot === 3 ? cycle % 2 : 0);
    const rng = new Rng(seed);
    const notes: { step: number; midi: number; len: number }[] = [];
    let idx = 7 * th.lead.octave + rng.int(0, 4);
    for (let b = 0; b < 2; b++) {
      const rhythm = RHYTHMS[rng.int(0, RHYTHMS.length - 1)];
      const ch = this.chord(this.bar + b).map((m) => ((m - th.root) % 12 + 12) % 12);
      const onsets = [...rhythm].map((c, i) => (c === 'x' && rng.chance(0.35 + th.lead!.density * 0.65) ? i : -1)).filter((i) => i >= 0);
      onsets.forEach((st, k) => {
        const strong = st % 8 === 0;
        let move = rng.weighted([{ item: 0, w: 1 }, { item: 1, w: 4 }, { item: -1, w: 4 }, { item: 2, w: 2 }, { item: -2, w: 2 }, { item: 4, w: 0.6 }, { item: -3, w: 0.6 }]);
        let cand = idx + move;
        if (strong) {
          // snap to a chord tone near the candidate
          for (let r = 0; r < 4; r++) {
            const up = cand + r, dn = cand - r;
            if (ch.includes((((th.mode[((up % 7) + 7) % 7]) % 12) + 12) % 12)) { cand = up; break; }
            if (ch.includes((((th.mode[((dn % 7) + 7) % 7]) % 12) + 12) % 12)) { cand = dn; break; }
          }
        }
        const lo = 7 * th.lead!.octave - 2, hi = 7 * th.lead!.octave + 9;
        if (cand < lo) cand += 3; if (cand > hi) cand -= 4;
        idx = cand; move = 0;
        const nextSt = onsets[k + 1] ?? 16;
        notes.push({ step: b * 16 + st, midi: this.scaleNote(idx) + 12, len: Math.max(1, Math.min(6, nextSt - st)) });
      });
    }
    // cadence: the phrase's last note lands long on a chord tone
    if (notes.length) { const last = notes[notes.length - 1]; last.len = Math.max(last.len, 4); }
    this.phrase = notes;
  }

  /** Schedule everything up to `until` (AudioContext time). */
  schedule(until: number): void {
    const th = this.theme, band = this.band, out = this.out;
    while (this.next < until && this.alive) {
      const t = this.next, st = this.step % 16, sd = this.stepDur;
      const sec = this.section();
      const groove = sec !== 'intro' && sec !== 'break';
      if (st === 0) {
        if (this.bar % 2 === 0) this.makePhrase();
        const ch = this.chord(this.bar);
        band.pad(th.pad.type, out, t, ch.map((m) => m + 12), sd * 16, th.pad.gain * (sec === 'break' ? 1.3 : 1), th.pad.cutoff);
        if (th.crackle) for (let i = 0; i < 6; i++) this.s.burst(out, t + Math.random() * sd * 16, { type: 'highpass', f: 2500, a: 0.001, d: 0.004, gain: 0.03 + Math.random() * 0.03 });
      }
      const ch = this.chord(this.bar);
      // bass
      if (th.bass && groove) {
        const c = th.bass.pattern[st];
        if (c && c !== '.') {
          let n = ch[0] - 12;
          if (c === '5') n = ch[2] - 12; else if (c === 'O') n = ch[0];
          let len = 1; while (st + len < 16 && th.bass.pattern[st + len] === '.' && len < 4) len++;
          band.bass(th.bass.type, out, t, n, sd * len * 0.92, th.bass.gain);
        }
      }
      // arpeggio
      if (th.arp && (sec !== 'break' || st % 4 === 0)) {
        const every = th.arp.rate === 16 ? 1 : 2;
        if (st % every === 0) {
          const pi = (st / every) % th.arp.pattern.length, idx = th.arp.pattern[pi];
          if (idx >= 0) {
            const tones = [...ch, ch[0] + 12, ch[1] + 12];
            band.note(th.arp.inst, out, t, tones[idx % tones.length] + 12 * th.arp.octave, sd * every, th.arp.gain * (sec === 'intro' ? 0.8 : 1) * (st % 4 === 0 ? 1 : 0.8));
          }
        }
      }
      // lead
      if (th.lead && (sec === 'melody' || sec === 'full' || (sec === 'break' && this.bar % 4 >= 2))) {
        const local = (this.bar % 2) * 16 + st;
        for (const n of this.phrase) if (n.step === local) { band.note(th.lead.inst, out, t, n.midi + 12 * (th.lead.octave - 1), sd * n.len * 0.95, th.lead.gain); this.lastLead = t; }
      }
      // drums
      if (th.drums && groove) {
        const d = th.drums, g = d.gain * (sec === 'groove' ? 0.85 : 1);
        if (d.kick[st] === 'x') band.drum('kick', out, t, g);
        if (d.snare[st] === 'x') band.drum('snare', out, t, g);
        if (d.hat[st] === 'x') band.drum(st === 14 && this.bar % 4 === 3 ? 'open' : 'hat', out, t + (Math.random() - 0.5) * 0.006, g * (st % 4 === 0 ? 1 : 0.7));
        if (d.perc && d.perc[st] === 'x') band.drum(th.bpm > 120 ? 'tom' : 'perc', out, t, g);
        // fill on the last bar of each 4
        if (this.bar % 8 === 7 && st >= 12 && sec === 'full') band.drum('tom', out, t, g * 0.6);
      }
      // advance with swing on off-16ths
      const swing = th.swing * sd;
      this.next += st % 2 === 0 ? sd + swing : sd - swing;
      this.step++;
      if (this.step % 16 === 0) this.bar++;
    }
    void this.lastLead;
  }
}
