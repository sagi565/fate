// Procedural sound effects. Each recipe layers transient + body + tail so it reads instantly in
// a busy fight, and takes a small random pitch factor `p` so repeats never sound machine-gunned.
import { ACTIONS } from './actions';
import { Synth, midiToHz } from './synth';

export interface SfxOut { dry: AudioNode; wet: AudioNode }
export type SfxRecipe = (s: Synth, o: SfxOut, t: number, p: number) => void;

const N = (m: number) => midiToHz(m);

export const RECIPES: Record<string, SfxRecipe> = {
  ...ACTIONS,
  whoosh(s, o, t, p) {
    // the arm's low push, then the blade of air that passes the ear
    s.burst(o.dry, t, { type: 'bandpass', f: 260 * p, f1: 900 * p, q: 1.1, a: 0.07, d: 0.16, gain: 0.4 });
    s.burst(o.dry, t + 0.015, { type: 'bandpass', f: 700 * p, f1: 3000 * p, q: 1.6, a: 0.08, d: 0.15, gain: 0.34 });
    s.burst(o.wet, t + 0.03, { type: 'bandpass', f: 1100 * p, f1: 500, q: 1.6, a: 0.09, d: 0.22, gain: 0.12 });
  },
  kick(s, o, t, p) {
    // boot meets leather: click + thump + pop, then the ball's air
    s.burst(o.dry, t, { type: 'highpass', f: 2500, q: 0.7, a: 0.001, d: 0.02, gain: 0.35 });
    s.tone(o.dry, t, { type: 'sine', f: 170 * p, f1: 52, glide: 0.09, a: 0.002, d: 0.16, gain: 0.7 });
    s.burst(o.dry, t + 0.004, { type: 'bandpass', f: 1000 * p, q: 3, a: 0.001, d: 0.06, gain: 0.3 });
    s.burst(o.dry, t + 0.05, { type: 'bandpass', f: 700, f1: 2200, q: 1.2, a: 0.05, d: 0.25, gain: 0.12 });
  },
  zap(s, o, t, p) {
    s.tone(o.dry, t, { type: 'sawtooth', f: 1900 * p, f1: 180, glide: 0.14, a: 0.002, d: 0.16, gain: 0.16, lp: 5000 });
    s.tone(o.dry, t, { type: 'square', f: 2400 * p, f1: 260, glide: 0.11, a: 0.002, d: 0.13, gain: 0.08, detune: 30 });
    for (let i = 0; i < 4; i++) s.burst(o.dry, t + i * 0.025 + Math.random() * 0.01, { type: 'highpass', f: 5000, q: 0.8, a: 0.001, d: 0.02, gain: 0.14 });
    s.tone(o.wet, t, { type: 'sine', f: 1200 * p, f1: 400, a: 0.005, d: 0.2, gain: 0.05 });
  },
  boom(s, o, t, p) {
    const g = s.gain(1), sh = s.shaper(6);
    g.connect(sh).connect(o.dry);
    s.burst(g, t, { type: 'lowpass', f: 1400 * p, f1: 70, q: 0.8, a: 0.003, d: 0.9, gain: 0.55 });
    s.tone(g, t, { type: 'sine', f: 90 * p, f1: 32, glide: 0.5, a: 0.003, d: 0.7, gain: 0.7 });
    s.burst(o.wet, t, { type: 'lowpass', f: 800, f1: 120, a: 0.01, d: 1.4, gain: 0.25 });
  },
  slash(s, o, t, p) {
    // cut: bite, body of the swing, then a short ring of steel
    s.burst(o.dry, t, { type: 'highpass', f: 3200, q: 0.7, a: 0.001, d: 0.02, gain: 0.16 });
    s.burst(o.dry, t, { type: 'bandpass', f: 3600 * p, f1: 1100 * p, q: 1.1, a: 0.006, d: 0.14, gain: 0.5 });
    s.burst(o.dry, t + 0.01, { type: 'bandpass', f: 620 * p, q: 1.2, a: 0.004, d: 0.09, gain: 0.34 });
    for (const [f, d, g] of [[1910, 0.2, 0.05], [2860, 0.24, 0.045], [4130, 0.16, 0.025]]) { s.tone(o.dry, t + 0.015, { type: 'sine', f: f * p, a: 0.002, d, gain: g }); s.tone(o.wet, t + 0.015, { type: 'sine', f: f * p, a: 0.002, d: d * 1.6, gain: g * 0.8 }); }
  },
  chime(s, o, t, p) {
    const f = N(88) * p;
    s.fm(o.dry, t, { f, ratio: 3.5, index: 1.2, a: 0.002, d: 1.1, gain: 0.12 });
    s.fm(o.wet, t + 0.07, { f: f * 1.5, ratio: 3.5, index: 1, a: 0.002, d: 1.3, gain: 0.09 });
    s.fm(o.wet, t + 0.14, { f: f * 2, ratio: 2.76, index: 0.6, a: 0.002, d: 1.4, gain: 0.05 });
  },
  thud(s, o, t, p) {
    s.tone(o.dry, t, { type: 'sine', f: 120 * p, f1: 42, glide: 0.12, a: 0.002, d: 0.22, gain: 0.65 });
    s.burst(o.dry, t, { type: 'lowpass', f: 500, q: 0.7, a: 0.002, d: 0.12, gain: 0.4 });
  },
  splash(s, o, t, p) {
    s.burst(o.dry, t, { type: 'bandpass', f: 1300 * p, f1: 600, q: 0.6, a: 0.01, d: 0.4, gain: 0.32 });
    for (let i = 0; i < 6; i++) {
      const f = (1400 + Math.random() * 1800) * p;
      s.tone(o.dry, t + 0.03 + Math.random() * 0.25, { type: 'sine', f, f1: f * 1.6, glide: 0.04, a: 0.002, d: 0.06, gain: 0.07 });
    }
    s.burst(o.wet, t, { type: 'highpass', f: 3000, a: 0.02, d: 0.5, gain: 0.08 });
  },
  grow(s, o, t, p) {
    // a rising, leafy sprout with a little pluck arpeggio
    s.tone(o.dry, t, { type: 'triangle', f: 220 * p, f1: 700 * p, glide: 0.5, a: 0.04, d: 0.5, gain: 0.16, vibrato: [7, 25] });
    s.burst(o.dry, t, { type: 'bandpass', f: 3200, q: 1.5, a: 0.08, d: 0.45, gain: 0.1 });
    [0, 4, 7, 12].forEach((iv, i) => s.tone(o.wet, t + 0.08 + i * 0.07, { type: 'triangle', f: N(72 + iv) * p, a: 0.003, d: 0.25, gain: 0.06 }));
  },
  pop(s, o, t, p) {
    s.tone(o.dry, t, { type: 'sine', f: 380 * p, f1: 1100 * p, glide: 0.04, a: 0.001, d: 0.08, gain: 0.4 });
    s.burst(o.dry, t, { type: 'highpass', f: 3000, a: 0.001, d: 0.015, gain: 0.2 });
  },
  roar(s, o, t, p) {
    const g = s.gain(1), sh = s.shaper(8);
    g.connect(sh).connect(o.dry);
    s.tone(g, t, { type: 'sawtooth', f: 95 * p, f1: 62 * p, glide: 0.9, a: 0.06, d: 0.25, s: 0.8, hold: 0.45, r: 0.35, gain: 0.22, lp: 900, lp1: 300, vibrato: [11, 40] });
    s.tone(g, t, { type: 'sawtooth', f: 142 * p, f1: 90 * p, glide: 0.9, a: 0.08, d: 0.25, s: 0.7, hold: 0.4, r: 0.3, gain: 0.12, lp: 1200, lp1: 400, detune: 12 });
    s.burst(g, t, { type: 'bandpass', f: 380, q: 1.5, a: 0.05, d: 0.3, s: 0.7, hold: 0.4, r: 0.3, gain: 0.25 });
    s.burst(o.wet, t, { type: 'lowpass', f: 600, a: 0.1, d: 1, gain: 0.12 });
  },
  sizzle(s, o, t, p) {
    s.burst(o.dry, t, { type: 'bandpass', f: 4600 * p, f1: 2800, q: 0.7, a: 0.03, d: 0.3, s: 0.6, hold: 0.25, r: 0.2, gain: 0.26 });
    s.burst(o.dry, t, { type: 'bandpass', f: 900 * p, f1: 420, q: 0.8, a: 0.02, d: 0.55, gain: 0.26 }); // the flame under the hiss
    for (let i = 0; i < 9; i++) s.burst(o.dry, t + Math.random() * 0.6, { type: 'bandpass', f: 1500 + Math.random() * 3000, q: 2, a: 0.001, d: 0.012, gain: 0.32 });
    s.tone(o.dry, t, { type: 'sine', f: 120 * p, f1: 60, a: 0.01, d: 0.22, gain: 0.25 });
  },
  jump(s, o, t, p) {
    s.tone(o.dry, t, { type: 'triangle', f: 270 * p, f1: 560 * p, glide: 0.09, a: 0.004, d: 0.12, gain: 0.2 });
    s.tone(o.dry, t, { type: s.pulse(0.25), f: 270 * p, f1: 560 * p, glide: 0.09, a: 0.004, d: 0.09, gain: 0.05, lp: 2200 });
    s.burst(o.dry, t, { type: 'bandpass', f: 600, f1: 1700, q: 0.9, a: 0.02, d: 0.1, gain: 0.16 }); // cloth
  },
  land(s, o, t) {
    s.burst(o.dry, t, { type: 'lowpass', f: 380, q: 0.6, a: 0.002, d: 0.08, gain: 0.3 });
    s.tone(o.dry, t, { type: 'sine', f: 90, f1: 50, a: 0.002, d: 0.07, gain: 0.25 });
  },
  hit(s, o, t, p) {
    s.burst(o.dry, t, { type: 'highpass', f: 5200, a: 0.001, d: 0.012, gain: 0.24 });
    s.burst(o.dry, t, { type: 'bandpass', f: 1600 * p, f1: 900 * p, q: 0.8, a: 0.001, d: 0.07, gain: 0.5 });
    s.burst(o.dry, t + 0.006, { type: 'bandpass', f: 560 * p, q: 1.6, a: 0.001, d: 0.09, gain: 0.45 }); // meat
    s.tone(o.dry, t, { type: 'sine', f: 210 * p, f1: 68, glide: 0.06, a: 0.001, d: 0.12, gain: 0.55 });
    s.burst(o.wet, t, { type: 'bandpass', f: 900, q: 1, a: 0.002, d: 0.08, gain: 0.12 });
  },
  crit(s, o, t, p) {
    RECIPES.hit(s, o, t, p * 0.92);
    const g = s.gain(1), sh = s.shaper(4); g.connect(sh).connect(o.dry);
    s.tone(g, t + 0.005, { type: 'square', f: 1760 * p, a: 0.001, d: 0.18, gain: 0.05, lp: 6000 });
    s.tone(g, t + 0.005, { type: 'square', f: 2637 * p, a: 0.001, d: 0.14, gain: 0.04, lp: 6000 });
    s.tone(o.wet, t, { type: 'sine', f: 1760 * p, a: 0.001, d: 0.5, gain: 0.05 });
    s.tone(o.dry, t, { type: 'sine', f: 120, f1: 40, a: 0.001, d: 0.2, gain: 0.5 });
  },
  pickup(s, o, t, p) {
    [[0, 88], [0.06, 95]].forEach(([at, m], i) => {
      s.tone(o.dry, t + at, { type: 'triangle', f: N(m) * p, a: 0.002, d: i ? 0.2 : 0.07, gain: 0.18 });
      s.tone(o.dry, t + at, { type: 'sine', f: N(m - 12) * p, a: 0.002, d: 0.09, gain: 0.12 });
    });
    s.tone(o.wet, t + 0.06, { type: 'sine', f: N(95) * p, a: 0.002, d: 0.35, gain: 0.07 });
    s.burst(o.dry, t, { type: 'bandpass', f: 1400, f1: 2600, q: 1.2, a: 0.006, d: 0.06, gain: 0.1 }); // into the bag
  },
  coin(s, o, t, p) {
    s.tone(o.dry, t, { type: s.pulse(0.5), f: N(83) * p, a: 0.001, d: 0.07, s: 1, hold: 0.0, r: 0.01, gain: 0.08, lp: 5000 });
    s.tone(o.dry, t + 0.07, { type: s.pulse(0.5), f: N(88) * p, a: 0.001, d: 0.35, gain: 0.08, lp: 5000 });
    s.tone(o.wet, t + 0.07, { type: 'sine', f: N(88) * p, a: 0.002, d: 0.4, gain: 0.04 });
  },
  levelup(s, o, t) {
    // a run up the chord into a held, sparkling major ninth
    [60, 64, 67, 72, 76, 79].forEach((m, i) => {
      s.tone(o.dry, t + i * 0.065, { type: s.pulse(0.25), f: N(m + 12), a: 0.003, d: 0.26, gain: 0.08, lp: 3800 });
      s.tone(o.dry, t + i * 0.065, { type: 'triangle', f: N(m), a: 0.003, d: 0.3, gain: 0.13 });
    });
    const hit = t + 0.42;
    s.tone(o.dry, hit, { type: 'sine', f: 130, f1: 52, a: 0.002, d: 0.4, gain: 0.4 });
    s.burst(o.dry, hit, { type: 'highpass', f: 4500, q: 0.5, a: 0.002, d: 0.8, gain: 0.06 });
    [60, 67, 72, 76, 79, 86].forEach((m, i) => {
      s.tone(o.dry, hit, { type: 'sawtooth', f: N(m), a: 0.012, d: 0.25, s: 0.6, hold: 0.35, r: 0.6, gain: 0.05, lp: 3000, lp1: 1200, detune: i % 2 ? 6 : -6, vibrato: [5.5, 9, 0.2] });
      s.tone(o.wet, hit, { type: 'triangle', f: N(m), a: 0.05, d: 1.2, gain: 0.05 });
    });
    for (let i = 0; i < 6; i++) s.fm(o.wet, hit + i * 0.09, { f: N(96 + [0, 4, 7, 12, 7, 16][i]), ratio: 3.5, index: 0.8, d: 0.6, gain: 0.05 });
  },
  ui_click(s, o, t, p) {
    s.tone(o.dry, t, { type: 'sine', f: 1900 * p, f1: 1400, a: 0.001, d: 0.03, gain: 0.12 });
    s.burst(o.dry, t, { type: 'highpass', f: 4000, a: 0.001, d: 0.01, gain: 0.08 });
  },
  ui_open(s, o, t) {
    s.tone(o.dry, t, { type: 'triangle', f: N(79), a: 0.003, d: 0.09, gain: 0.1 });
    s.tone(o.dry, t + 0.055, { type: 'triangle', f: N(86), a: 0.003, d: 0.16, gain: 0.1 });
    s.burst(o.dry, t, { type: 'bandpass', f: 1500, f1: 4000, q: 1.5, a: 0.02, d: 0.1, gain: 0.05 });
  },
  ui_close(s, o, t) {
    s.tone(o.dry, t, { type: 'triangle', f: N(86), a: 0.003, d: 0.08, gain: 0.09 });
    s.tone(o.dry, t + 0.05, { type: 'triangle', f: N(79), a: 0.003, d: 0.12, gain: 0.09 });
  },
  portal(s, o, t) {
    s.burst(o.dry, t, { type: 'bandpass', f: 300, f1: 3200, q: 3, a: 0.25, d: 0.6, gain: 0.18 });
    [0, 7, 12].forEach((iv, i) => s.tone(o.wet, t + i * 0.04, { type: 'sawtooth', f: N(60 + iv), f1: N(72 + iv), glide: 0.7, a: 0.2, d: 0.7, gain: 0.04, lp: 800, lp1: 4000, detune: (i - 1) * 9 }));
    for (let i = 0; i < 5; i++) s.fm(o.wet, t + 0.3 + i * 0.06, { f: N(91 + [0, 3, 7, 10, 14][i]), ratio: 3.5, index: 0.6, d: 0.5, gain: 0.025 });
  },
  death(s, o, t) {
    [67, 63, 60, 55].forEach((m, i) => s.tone(o.dry, t + i * 0.13, { type: s.pulse(0.5), f: N(m), a: 0.004, d: 0.3, gain: 0.07, lp: 2400 - i * 450 }));
    s.burst(o.wet, t + 0.4, { type: 'lowpass', f: 900, f1: 150, a: 0.05, d: 1, gain: 0.1 });
  },
  rank_reveal(s, o, t) {
    // riser -> impact -> radiant chord
    s.burst(o.dry, t, { type: 'bandpass', f: 200, f1: 5000, q: 2, a: 1.1, d: 0.05, gain: 0.14 });
    s.tone(o.dry, t, { type: 'sawtooth', f: N(36), f1: N(48), glide: 1.15, a: 1, d: 0.15, gain: 0.07, lp: 300, lp1: 2400 });
    const hit = t + 1.15;
    RECIPES.boom(s, o, hit, 0.9);
    [60, 64, 67, 71, 74, 79].forEach((m, i) => {
      s.tone(o.wet, hit + i * 0.02, { type: 'sawtooth', f: N(m), a: 0.02, d: 0.3, s: 0.55, hold: 0.9, r: 1.2, gain: 0.03, lp: 2600, detune: (i % 2 ? 7 : -7) });
      s.fm(o.wet, hit + 0.05 + i * 0.08, { f: N(m + 12), ratio: 3.5, index: 1, d: 1.6, gain: 0.035 });
    });
  },
  error(s, o, t) {
    s.tone(o.dry, t, { type: 'square', f: N(57), a: 0.003, d: 0.09, gain: 0.06, lp: 1600 });
    s.tone(o.dry, t + 0.1, { type: 'square', f: N(53), a: 0.003, d: 0.16, gain: 0.06, lp: 1400 });
  },
};
