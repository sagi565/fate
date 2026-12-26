// What the world is made of underfoot: the ground each biome is walked on, and how that ground
// sounds. One recipe serves footsteps (weight 0.35) and landings (weight 1).
import type { Biome } from '@fate/shared';
import type { SfxOut } from './sfx';
import type { Synth } from './synth';

export const GROUNDS = ['grass', 'leaves', 'dirt', 'sand', 'snow', 'stone', 'gravel', 'wood', 'metal', 'crystal', 'water', 'cloud'] as const;
export type Ground = typeof GROUNDS[number];

const BIOME_GROUND: Record<Biome, Ground> = {
  meadow: 'grass', forest: 'grass', city: 'stone', desert: 'sand', snow: 'snow', volcano: 'gravel', ruins: 'stone', sky: 'cloud', abyss: 'gravel', palace: 'stone',
  autumn: 'leaves', coast: 'sand', coral: 'water', storm: 'stone', haunted: 'dirt', crystal: 'crystal', clockwork: 'metal', astral: 'crystal',
};
/** The port is a coast town, and its streets are planks. */
export const groundOf = (biome: Biome, town = false): Ground => (town && biome === 'coast' ? 'wood' : BIOME_GROUND[biome] ?? 'dirt');

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function footfall(s: Synth, o: SfxOut, t: number, p: number, ground: Ground, w: number): void {
  const land = w >= 0.8, d = o.dry, len = land ? 1.5 : 1;
  // the body's own weight, the same on every ground
  s.tone(d, t, { type: 'sine', f: 105 * p, f1: 52, a: 0.002, d: 0.05 * len, gain: 0.34 * w });
  /** loose material: a short spray of grains */
  const grains = (n: number, f0: number, f1: number, g: number, span: number, q = 1.6) => {
    const m = land ? Math.ceil(n * 1.7) : n;
    for (let i = 0; i < m; i++) s.burst(d, t + rnd(0, span * len), { type: 'bandpass', f: rnd(f0, f1) * p, q, a: 0.001, d: rnd(0.008, 0.024), gain: g * w * rnd(0.5, 1) });
  };
  switch (ground) {
    case 'grass':
      s.burst(d, t, { type: 'bandpass', f: 1500 * p, f1: 900, q: 0.7, a: 0.008, d: 0.075 * len, gain: 0.34 * w }); grains(2, 2400, 4200, 0.25, 0.05); break;
    case 'leaves':
      s.burst(d, t, { type: 'bandpass', f: 2700 * p, q: 0.7, a: 0.006, d: 0.08 * len, gain: 0.24 * w }); grains(6, 2200, 5600, 0.55, 0.1, 2.4); break;
    case 'dirt':
      s.burst(d, t, { type: 'lowpass', f: 900 * p, a: 0.003, d: 0.075 * len, gain: 0.5 * w }); grains(2, 1100, 2100, 0.28, 0.04); break;
    case 'sand':
      s.burst(d, t, { type: 'bandpass', f: 2100 * p, f1: 1300, q: 0.55, a: 0.018, d: 0.12 * len, gain: 0.36 * w }); break;
    case 'snow':
      // the squeak of packed snow is many tiny grains under a soft crunch
      s.burst(d, t, { type: 'bandpass', f: 1250 * p, q: 0.9, a: 0.012, d: 0.1 * len, gain: 0.4 * w }); grains(6, 1500, 2700, 0.42, 0.09, 4); break;
    case 'stone':
      s.burst(d, t, { type: 'bandpass', f: 1650 * p, q: 1.6, a: 0.001, d: 0.028 * len, gain: 0.62 * w }); s.tone(d, t, { type: 'triangle', f: 420 * p, f1: 300, a: 0.001, d: 0.035, gain: 0.2 * w }); break;
    case 'gravel':
      s.burst(d, t, { type: 'lowpass', f: 1400 * p, a: 0.002, d: 0.06 * len, gain: 0.34 * w }); grains(5, 900, 2900, 0.6, 0.08, 2.5); break;
    case 'wood':
      s.tone(d, t, { type: 'sine', f: 235 * p, f1: 180, a: 0.001, d: 0.085 * len, gain: 0.55 * w }); s.tone(d, t, { type: 'sine', f: 540 * p, a: 0.001, d: 0.04, gain: 0.2 * w });
      s.burst(d, t, { type: 'bandpass', f: 1100 * p, q: 1.5, a: 0.001, d: 0.02, gain: 0.4 * w }); break;
    case 'metal':
      for (const [f, g] of [[610, 0.24], [977, 0.17], [1530, 0.1]]) s.tone(d, t, { type: 'triangle', f: f * p, a: 0.001, d: 0.1 * len, gain: g * w });
      s.burst(d, t, { type: 'bandpass', f: 2500 * p, q: 2, a: 0.001, d: 0.016, gain: 0.45 * w }); break;
    case 'crystal':
      s.burst(d, t, { type: 'bandpass', f: 2300 * p, q: 1.6, a: 0.001, d: 0.02, gain: 0.45 * w });
      for (const [f, g] of [[2093, 0.13], [3390, 0.07]]) s.tone(d, t, { type: 'sine', f: f * p, a: 0.001, d: 0.13 * len, gain: g * w });
      s.tone(o.wet, t, { type: 'sine', f: 2093 * p, a: 0.002, d: 0.2, gain: 0.08 * w }); break;
    case 'water': {
      s.burst(d, t, { type: 'bandpass', f: 950 * p, f1: 500, q: 0.8, a: 0.012, d: 0.12 * len, gain: 0.42 * w });
      for (let i = 0; i < (land ? 4 : 2); i++) { const f = rnd(620, 1250) * p; s.tone(d, t + rnd(0.02, 0.1), { type: 'sine', f, f1: f * 1.7, a: 0.002, d: 0.05, gain: 0.17 * w }); }
      break;
    }
    case 'cloud':
      s.burst(d, t, { type: 'lowpass', f: 1100 * p, f1: 500, a: 0.02, d: 0.12 * len, gain: 0.5 * w }); s.burst(o.wet, t, { type: 'bandpass', f: 2600, q: 1, a: 0.03, d: 0.12, gain: 0.14 * w }); break;
  }
}
