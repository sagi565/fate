// A short personal motif (3-4 s) derived deterministically from the name genome:
// scale from element, tempo/instrument/contour from temperament, the notes from the seed.
import type { Element, NameGenome } from '@fate/shared';
import { Rng } from '@fate/shared';
import { Band } from './music';
import { Synth } from './synth';

const SCALE: Record<Element, number[]> = {
  fire: [0, 2, 3, 5, 7, 8, 11],        // harmonic minor
  light: [0, 2, 4, 6, 7, 9, 11],       // lydian
  dark: [0, 1, 3, 5, 7, 8, 10],        // phrygian
  water: [0, 2, 3, 5, 7, 9, 10],       // dorian
  ice: [0, 2, 4, 6, 7, 9, 11],         // lydian, played high
  nature: [0, 2, 4, 7, 9, 12, 14],     // major pentatonic
  lightning: [0, 2, 4, 5, 7, 9, 10],   // mixolydian
  earth: [0, 2, 3, 5, 7, 8, 10],       // aeolian
  wind: [0, 2, 4, 5, 7, 9, 11],        // ionian
  void: [0, 1, 3, 5, 6, 8, 10],        // locrian
  metal: [0, 2, 3, 5, 7, 9, 10],       // dorian
  spirit: [0, 2, 4, 6, 8, 10, 12],     // whole-tone
  none: [0, 2, 4, 5, 7, 9, 11],
};

type Temperament = NameGenome['temperament'];
const TEMPER: Record<Temperament, { bpm: number; inst: 'bell' | 'ep' | 'pulse' | 'saw' | 'flute' | 'kalimba' | 'pluck'; pad: 'glass' | 'warm' | 'organ' | 'choir'; leaps: number; rhythm: number[][]; octave: number }> = {
  serene:     { bpm: 76, inst: 'ep', pad: 'glass', leaps: 0.15, rhythm: [[2, 2, 4, 8], [4, 2, 2, 8], [2, 2, 2, 2, 8]], octave: 0 },
  wrathful:   { bpm: 132, inst: 'saw', pad: 'warm', leaps: 0.45, rhythm: [[1, 1, 2, 4, 8], [2, 1, 1, 2, 2, 8], [3, 1, 4, 8]], octave: -1 },
  playful:    { bpm: 120, inst: 'kalimba', pad: 'glass', leaps: 0.55, rhythm: [[1, 1, 2, 1, 1, 2, 8], [2, 1, 1, 2, 2, 8], [1, 2, 1, 4, 8]], octave: 1 },
  cold:       { bpm: 88, inst: 'bell', pad: 'glass', leaps: 0.35, rhythm: [[4, 4, 4, 8], [2, 6, 4, 8], [4, 2, 2, 8]], octave: 1 },
  noble:      { bpm: 92, inst: 'saw', pad: 'organ', leaps: 0.5, rhythm: [[3, 1, 4, 8], [2, 2, 4, 8], [3, 1, 2, 2, 8]], octave: 0 },
  wild:       { bpm: 138, inst: 'pluck', pad: 'warm', leaps: 0.6, rhythm: [[1, 2, 1, 2, 2, 8], [1, 1, 1, 1, 4, 8], [2, 1, 1, 4, 8]], octave: 0 },
  mysterious: { bpm: 72, inst: 'flute', pad: 'choir', leaps: 0.3, rhythm: [[4, 2, 2, 8], [6, 2, 8], [2, 2, 4, 8]], octave: 0 },
};

export function playLeitmotif(s: Synth, dest: AudioNode, wet: AudioNode, g: Pick<NameGenome, 'seed' | 'temperament' | 'elements'>): number {
  const rng = new Rng(g.seed || 'fate');
  const el = (g.elements?.[0] ?? 'none') as Element;
  const scale = SCALE[el] ?? SCALE.none;
  const tp = TEMPER[g.temperament] ?? TEMPER.serene;
  const band = new Band(s);
  const root = 55 + rng.int(0, 7) + tp.octave * 12 + (el === 'ice' ? 12 : 0);
  const sd = 60 / tp.bpm / 4;
  const rhythm = rng.pick(tp.rhythm);
  const t0 = s.ac.currentTime + 0.06;
  const note = (i: number) => root + scale[((i % scale.length) + scale.length) % scale.length] + 12 * Math.floor(i / scale.length);

  // contour: start on a chord tone, wander with temperament-sized leaps, resolve home
  let idx = rng.pick([0, 2, 4]);
  let t = t0;
  const out = s.gain(1); out.connect(dest); out.connect(wet);
  rhythm.forEach((len, k) => {
    const last = k === rhythm.length - 1;
    if (last) idx = rng.chance(0.6) ? 7 : 0;
    else if (k > 0) idx += rng.chance(tp.leaps) ? rng.pick([3, 4, -3, 5, -2]) : rng.pick([1, -1, 2, -1]);
    idx = Math.max(-2, Math.min(10, idx));
    band.note(tp.inst, out, t, note(idx), sd * len * (last ? 1.4 : 0.9), last ? 0.11 : 0.09);
    if (el === 'light' || el === 'ice' || el === 'spirit') band.note('bell', wet, t, note(idx) + 12, sd * len, 0.025);
    t += sd * len;
  });
  // harmonic bed under the motif, plus a second element colour if the name has one
  band.pad(tp.pad, out, t0, [root - 12, root - 12 + scale[2], root - 12 + scale[4]], t - t0 + 0.6, 0.035, 1500);
  band.bass('sub', out, t0, root - 24, t - t0, 0.12);
  const el2 = g.elements?.[1];
  if (el2) band.note('bell', wet, t - sd * 4, note(idx) + 7, sd * 8, 0.04);
  return t - t0 + 1.2;
}
