// Creature voices. One small recipe per body shape and action (hurt / attack / death), all built
// from the same few organs: a throat (oscillator through vowel formants), clicks, creaks, struck
// metal and wet blobs. Size sets the pitch and the length; bosses add weight and a longer tail.
import type { MobDef } from '@fate/shared';
import type { SfxOut } from './sfx';
import type { Synth } from './synth';

export type Shape = MobDef['look']['shape'];
export type CreatureAct = 'hurt' | 'attack' | 'death' | 'roar';

interface V { s: Synth; d: AudioNode; w: AudioNode; t: number; /** pitch */ k: number; /** length */ L: number }
type Formant = readonly [freq: number, q: number, gain: number];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- organs
/** A voiced sound: pitch glides through `f`, shaped by formants; `rough` adds a growl, `breath` air. */
function throat(v: V, o: {
  at?: number; f: number[]; dur: number; forms: readonly Formant[]; gain: number;
  type?: OscillatorType; rough?: number; breath?: number; a?: number; wet?: number;
}): void {
  const { s } = v, t = v.t + (o.at ?? 0) * v.L, dur = o.dur * v.L, end = t + dur;
  const env = s.gain(0);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(o.gain, t + Math.min(dur * 0.3, o.a ?? 0.015));
  env.gain.setValueAtTime(o.gain, t + dur * 0.5);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  env.connect(v.d);
  if (o.wet) env.connect(s.gain(o.wet)).connect(v.w);
  const src = s.gain(1), fs = Math.pow(v.k, 0.6);
  for (const [f, q, g] of o.forms) src.connect(s.filter('bandpass', Math.min(9000, f * fs), q)).connect(s.gain(g)).connect(env);
  const osc = s.osc(o.type ?? 'sawtooth', o.f[0] * v.k, t, end);
  o.f.slice(1).forEach((f, i) => osc.frequency.exponentialRampToValueAtTime(f * v.k, t + (dur * (i + 1)) / (o.f.length - 1)));
  if (o.rough) {
    const am = s.gain(0.6), lfo = s.osc('sawtooth', o.rough * Math.sqrt(v.k) * rnd(0.92, 1.08), t, end);
    lfo.connect(s.gain(0.4)).connect(am.gain);
    osc.connect(am).connect(src);
  } else osc.connect(src);
  if (o.breath) s.noiseSrc(t, end).connect(s.gain(o.breath)).connect(src);
}

/** A run of dry clicks (claws, bone, chitin, escapements). `slow` > 1 spreads the run out. */
function clicks(v: V, o: { at?: number; n: number; gap: number; slow?: number; f: number; q?: number; d?: number; gain: number; spread?: number }): void {
  let t = v.t + (o.at ?? 0) * v.L, gap = o.gap;
  for (let i = 0; i < o.n; i++) {
    v.s.burst(v.d, t, { type: 'bandpass', f: o.f * v.k * rnd(1 - (o.spread ?? 0.15), 1 + (o.spread ?? 0.15)), q: o.q ?? 5, a: 0.001, d: o.d ?? 0.02, gain: o.gain * rnd(0.65, 1) });
    t += gap * rnd(0.8, 1.2); gap *= o.slow ?? 1;
  }
}

/** Struck resonator: inharmonic partials for metal, shell, bone and glass. */
function strike(v: V, o: { at?: number; f: number; ratios: readonly number[]; d: number; gain: number; wet?: boolean; type?: OscillatorType }): void {
  const t = v.t + (o.at ?? 0) * v.L;
  o.ratios.forEach((r, i) => v.s.tone(i && o.wet ? v.w : v.d, t, { type: o.type ?? 'sine', f: Math.min(11000, o.f * v.k * r), a: 0.001, d: (o.d * v.L) / (1 + i * 0.6), gain: o.gain / (1 + i * 0.7) }));
}
const METAL = [1, 1.51, 2.37, 3.13] as const, SHELL = [1, 2.1, 3.4] as const, GLASS = [1, 2.76, 5.4] as const;

function thump(v: V, o: { at?: number; f: number; d: number; gain: number }): void {
  const t = v.t + (o.at ?? 0) * v.L;
  v.s.tone(v.d, t, { type: 'sine', f: o.f * v.k * 1.9, f1: o.f * v.k * 0.75, glide: o.d * 0.5, a: 0.002, d: o.d * v.L, gain: o.gain });
  v.s.burst(v.d, t, { type: 'lowpass', f: 700 * v.k, a: 0.001, d: o.d * 0.5, gain: o.gain * 0.5 });
}

/** Air: puffs, hisses, wing beats, leaves. */
function air(v: V, o: { at?: number; f: number; f1?: number; q?: number; a?: number; d: number; gain: number; type?: BiquadFilterType; wet?: boolean }): void {
  v.s.burst(o.wet ? v.w : v.d, v.t + (o.at ?? 0) * v.L, { type: o.type ?? 'bandpass', f: Math.min(10000, o.f * Math.sqrt(v.k)), f1: o.f1 && o.f1 * Math.sqrt(v.k), q: o.q ?? 1, a: o.a ?? 0.01, d: o.d * v.L, gain: o.gain });
}

/** A wet blob: a resonant glide. */
function blob(v: V, o: { at?: number; f: number; f1: number; d: number; gain: number }): void {
  v.s.tone(v.d, v.t + (o.at ?? 0) * v.L, { type: 'sine', f: o.f * v.k, f1: o.f1 * v.k, glide: o.d * v.L * 0.7, a: 0.006, d: o.d * v.L, gain: o.gain });
}

/** Stick-slip wood: a slow pulse train ringing two hollow resonances. */
function creak(v: V, o: { at?: number; r0: number; r1: number; dur: number; f: number; gain: number }): void {
  const { s } = v, t = v.t + (o.at ?? 0) * v.L, dur = o.dur * v.L, end = t + dur;
  const g = s.gain(0);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + dur * 0.25);
  g.gain.setValueAtTime(o.gain, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, end);
  const osc = s.osc(s.pulse(0.125), o.r0 * v.k, t, end);
  osc.frequency.exponentialRampToValueAtTime(o.r1 * v.k, end);
  for (const [f, q] of [[o.f, 9], [o.f * 2.3, 7]]) osc.connect(s.filter('bandpass', f * v.k, q)).connect(g);
  g.connect(v.d);
}

// ---------------------------------------------------------------- vowels
const DOG: Formant[] = [[850, 3, 1], [1700, 4, 0.7], [2900, 4, 0.25]];
const GROWL: Formant[] = [[380, 2.5, 1], [950, 3, 0.6], [2100, 3, 0.25]];
const SQUAWK: Formant[] = [[1450, 4, 1], [2700, 4, 0.7], [4200, 5, 0.25]];
const GHOST: Formant[] = [[420, 4, 1], [820, 5, 0.6], [2500, 5, 0.12]];
const GRUNT: Formant[] = [[620, 3, 1], [1050, 4, 0.6], [2400, 4, 0.15]];
const IMP: Formant[] = [[1050, 4, 1], [2150, 5, 0.6], [3300, 5, 0.2]];

type Recipe = Record<'hurt' | 'attack' | 'death', (v: V) => void>;

export const VOICES: Record<Shape, Recipe> = {
  slime: {
    hurt(v) { blob(v, { f: 420, f1: 150, d: 0.16, gain: 0.5 }); blob(v, { at: 0.07, f: 170, f1: 330, d: 0.12, gain: 0.3 }); air(v, { type: 'lowpass', f: 1300, f1: 300, d: 0.1, gain: 0.3 }); },
    attack(v) { blob(v, { f: 130, f1: 460, d: 0.24, gain: 0.5 }); air(v, { at: 0.05, f: 500, f1: 1500, q: 3, a: 0.08, d: 0.14, gain: 0.3 }); blob(v, { at: 0.22, f: 520, f1: 200, d: 0.12, gain: 0.35 }); },
    death(v) { air(v, { type: 'lowpass', f: 2200, f1: 200, d: 0.28, gain: 0.45 }); blob(v, { f: 380, f1: 80, d: 0.3, gain: 0.55 }); for (let i = 0; i < 4; i++) blob(v, { at: 0.16 + i * 0.08, f: rnd(260, 420), f1: rnd(500, 760), d: 0.06, gain: 0.22 }); },
  },
  mushroom: {
    hurt(v) { throat(v, { f: [520, 700, 430], dur: 0.17, forms: [[700, 3, 1], [1500, 4, 0.4]], type: 'triangle', gain: 0.9 }); air(v, { f: 900, f1: 400, d: 0.12, gain: 0.25 }); },
    attack(v) { throat(v, { f: [260, 330, 420], dur: 0.2, forms: [[500, 3, 1], [1200, 4, 0.4]], type: 'triangle', gain: 0.8 }); air(v, { at: 0.14, f: 700, f1: 2600, q: 0.8, a: 0.03, d: 0.3, gain: 0.4 }); },
    death(v) { throat(v, { f: [640, 480, 210], dur: 0.42, forms: [[650, 3, 1], [1400, 4, 0.4]], type: 'triangle', gain: 0.8, rough: 17 }); air(v, { at: 0.1, f: 2400, f1: 350, q: 0.8, d: 0.45, gain: 0.35 }); },
  },
  wolf: {
    hurt(v) { throat(v, { f: [560, 940, 600], dur: 0.17, forms: DOG, gain: 1, breath: 0.15 }); },
    attack(v) { throat(v, { f: [120, 150, 110], dur: 0.34, forms: GROWL, gain: 1.1, rough: 31, breath: 0.5 }); throat(v, { at: 0.24, f: [260, 380, 190], dur: 0.17, forms: DOG, gain: 1.1, breath: 0.3 }); },
    death(v) { throat(v, { f: [700, 820, 500, 330], dur: 0.55, forms: DOG, gain: 0.85, breath: 0.2, wet: 0.2 }); },
  },
  fox: {
    hurt(v) { throat(v, { f: [900, 1450, 980], dur: 0.12, forms: [[1300, 3, 1], [2500, 4, 0.6]], gain: 0.9, breath: 0.1 }); },
    attack(v) { for (const [at, f] of [[0, 620], [0.1, 760], [0.2, 900]]) throat(v, { at, f: [f, f * 1.35, f * 0.8], dur: 0.09, forms: [[1100, 3, 1], [2300, 4, 0.7]], gain: 0.9, rough: 55, breath: 0.25 }); },
    death(v) { throat(v, { f: [1300, 1500, 900, 620], dur: 0.45, forms: [[1250, 3, 1], [2400, 4, 0.5]], gain: 0.75, breath: 0.15, wet: 0.2 }); },
  },
  golem: {
    hurt(v) { thump(v, { f: 85, d: 0.14, gain: 0.5 }); clicks(v, { n: 4, gap: 0.022, f: 1100, q: 2.5, d: 0.035, gain: 0.8, spread: 0.4 }); },
    attack(v) { throat(v, { f: [58, 74, 52], dur: 0.42, forms: [[260, 2, 1], [640, 2.5, 0.8], [1500, 2, 0.3]], gain: 1.2, rough: 19, breath: 0.9, a: 0.08 }); thump(v, { at: 0.34, f: 70, d: 0.22, gain: 0.7 }); clicks(v, { at: 0.34, n: 3, gap: 0.02, f: 900, q: 2, d: 0.04, gain: 0.5, spread: 0.4 }); },
    death(v) { throat(v, { f: [80, 60, 38], dur: 0.5, forms: [[240, 2, 1], [600, 2.5, 0.7]], gain: 1, rough: 15, breath: 0.8 }); for (let i = 0; i < 6; i++) thump(v, { at: 0.12 + i * 0.085 + rnd(0, 0.03), f: rnd(70, 120), d: 0.12, gain: 0.45 - i * 0.04 }); clicks(v, { at: 0.12, n: 11, gap: 0.035, slow: 1.09, f: 950, q: 2, d: 0.04, gain: 0.55, spread: 0.5 }); },
  },
  bat: {
    hurt(v) { throat(v, { f: [2300, 3300, 2100], dur: 0.1, forms: [[2600, 3, 1], [4400, 4, 0.5]], gain: 0.7 }); air(v, { f: 700, d: 0.05, gain: 0.25 }); },
    attack(v) { for (const at of [0, 0.08, 0.15]) throat(v, { at, f: [2000, 3100, 2500], dur: 0.075, forms: [[2700, 3, 1], [4600, 4, 0.5]], gain: 0.65, rough: 70 }); for (const at of [0, 0.09, 0.18]) air(v, { at, f: 480, d: 0.05, gain: 0.3 }); },
    death(v) { throat(v, { f: [3000, 2300, 1100], dur: 0.34, forms: [[2400, 2, 1], [4000, 3, 0.4]], gain: 0.65 }); for (let i = 0; i < 5; i++) air(v, { at: 0.06 + i * 0.075, f: 520 - i * 50, d: 0.045, gain: 0.28 }); },
  },
  bird: {
    hurt(v) { throat(v, { f: [880, 1250, 760], dur: 0.15, forms: SQUAWK, gain: 1, rough: 62, breath: 0.2 }); },
    attack(v) { throat(v, { f: [980, 1380, 1080], dur: 0.17, forms: SQUAWK, gain: 1, rough: 48, breath: 0.25 }); throat(v, { at: 0.2, f: [1080, 1560, 900], dur: 0.26, forms: SQUAWK, gain: 1.1, rough: 44, breath: 0.3, wet: 0.15 }); air(v, { at: 0.05, f: 420, f1: 900, a: 0.06, d: 0.16, gain: 0.25 }); },
    death(v) { throat(v, { f: [1300, 1000, 520], dur: 0.4, forms: SQUAWK, gain: 0.95, rough: 38, breath: 0.25, wet: 0.2 }); for (let i = 0; i < 6; i++) air(v, { at: 0.12 + i * 0.07, f: rnd(500, 900), d: 0.05, gain: 0.22 }); },
  },
  crab: {
    hurt(v) { strike(v, { f: 620, ratios: SHELL, d: 0.07, gain: 0.5, type: 'triangle' }); clicks(v, { n: 3, gap: 0.03, f: 2300, d: 0.018, gain: 0.8 }); },
    attack(v) { for (const at of [0, 0.15]) { clicks(v, { at, n: 2, gap: 0.028, f: 1700, q: 3, d: 0.03, gain: 1.1 }); strike(v, { at: at + 0.03, f: 820, ratios: SHELL, d: 0.06, gain: 0.45, type: 'triangle' }); } air(v, { f: 2600, q: 3, d: 0.16, gain: 0.12 }); },
    death(v) { clicks(v, { n: 7, gap: 0.03, slow: 1.14, f: 1700, q: 3, d: 0.025, gain: 0.9 }); strike(v, { f: 480, ratios: SHELL, d: 0.14, gain: 0.5, type: 'triangle' }); for (let i = 0; i < 5; i++) blob(v, { at: 0.14 + i * 0.07, f: rnd(420, 760), f1: rnd(900, 1300), d: 0.05, gain: 0.25 }); },
  },
  jelly: {
    hurt(v) { v.s.tone(v.d, v.t, { type: 'sine', f: 620 * v.k, f1: 380 * v.k, a: 0.005, d: 0.2 * v.L, gain: 0.4, vibrato: [19, 160, 0] }); clicks(v, { n: 3, gap: 0.02, f: 5200, q: 2, d: 0.012, gain: 0.35 }); },
    attack(v) { v.s.tone(v.d, v.t, { type: 'sine', f: 300 * v.k, f1: 760 * v.k, a: 0.04, d: 0.3 * v.L, gain: 0.34, vibrato: [23, 190, 0] }); clicks(v, { at: 0.16, n: 9, gap: 0.016, f: 4300, q: 1.5, d: 0.014, gain: 0.6, spread: 0.4 }); v.s.tone(v.d, v.t + 0.16 * v.L, { type: 'sawtooth', f: 118, a: 0.01, d: 0.17, gain: 0.14, lp: 2600 }); },
    death(v) { v.s.tone(v.d, v.t, { type: 'sine', f: 680 * v.k, f1: 170 * v.k, a: 0.01, d: 0.46 * v.L, gain: 0.4, vibrato: [13, 230, 0] }); air(v, { at: 0.34, type: 'lowpass', f: 2400, f1: 300, d: 0.18, gain: 0.35 }); blob(v, { at: 0.36, f: 340, f1: 820, d: 0.07, gain: 0.35 }); },
  },
  serpent: {
    hurt(v) { air(v, { type: 'highpass', f: 3200, q: 0.8, d: 0.17, gain: 0.32 }); throat(v, { f: [230, 300, 180], dur: 0.17, forms: GROWL, gain: 0.8, rough: 42, breath: 0.4 }); },
    attack(v) { air(v, { f: 4300, f1: 6400, q: 0.9, a: 0.16, d: 0.2, gain: 0.5 }); clicks(v, { n: 12, gap: 0.021, f: 3400, q: 3, d: 0.012, gain: 0.35 }); throat(v, { at: 0.24, f: [160, 260, 120], dur: 0.2, forms: GROWL, gain: 1.1, rough: 36, breath: 0.7 }); },
    death(v) { throat(v, { f: [260, 190, 85], dur: 0.6, forms: GROWL, gain: 0.95, rough: 23, breath: 0.6, wet: 0.25 }); air(v, { at: 0.1, f: 5600, f1: 1500, q: 0.8, a: 0.05, d: 0.6, gain: 0.3 }); },
  },
  treant: {
    hurt(v) { clicks(v, { n: 2, gap: 0.025, f: 780, q: 2.2, d: 0.05, gain: 1.1 }); creak(v, { r0: 62, r1: 96, dur: 0.18, f: 520, gain: 1.1 }); },
    attack(v) { creak(v, { r0: 34, r1: 92, dur: 0.42, f: 430, gain: 1.5 }); air(v, { at: 0.18, f: 1600, f1: 4200, q: 0.7, a: 0.12, d: 0.26, gain: 0.3 }); thump(v, { at: 0.42, f: 80, d: 0.16, gain: 0.45 }); },
    death(v) { creak(v, { r0: 78, r1: 25, dur: 0.5, f: 400, gain: 1.5 }); clicks(v, { at: 0.4, n: 4, gap: 0.03, f: 800, q: 2, d: 0.05, gain: 1, spread: 0.4 }); thump(v, { at: 0.58, f: 62, d: 0.3, gain: 0.75 }); air(v, { at: 0.55, f: 3400, f1: 1200, q: 0.7, a: 0.03, d: 0.5, gain: 0.3 }); },
  },
  skeleton: {
    hurt(v) { clicks(v, { n: 3, gap: 0.035, f: 1500, q: 7, d: 0.045, gain: 1.6, spread: 0.3 }); strike(v, { f: 700, ratios: [1, 2.6], d: 0.05, gain: 0.35, type: 'triangle' }); },
    attack(v) { clicks(v, { n: 7, gap: 0.034, slow: 0.92, f: 1300, q: 7, d: 0.04, gain: 1.4, spread: 0.35 }); throat(v, { at: 0.1, f: [170, 210, 130], dur: 0.32, forms: GHOST, gain: 0.7, breath: 1.4, rough: 27 }); },
    death(v) { clicks(v, { n: 13, gap: 0.028, slow: 1.13, f: 1250, q: 6, d: 0.05, gain: 1.5, spread: 0.45 }); throat(v, { f: [220, 160, 90], dur: 0.45, forms: GHOST, gain: 0.6, breath: 1.2, wet: 0.3 }); thump(v, { at: 0.35, f: 110, d: 0.1, gain: 0.3 }); },
  },
  spider: {
    hurt(v) { throat(v, { f: [1500, 2100, 1200], dur: 0.13, forms: [[1900, 3, 1], [3600, 4, 0.6]], gain: 0.75, rough: 95 }); clicks(v, { n: 4, gap: 0.017, f: 3100, d: 0.012, gain: 0.6 }); },
    attack(v) { clicks(v, { n: 16, gap: 0.017, f: 2600, q: 6, d: 0.014, gain: 1.1 }); air(v, { at: 0.12, type: 'highpass', f: 4200, a: 0.09, d: 0.17, gain: 0.26 }); throat(v, { at: 0.16, f: [900, 1300, 700], dur: 0.16, forms: [[1700, 3, 1], [3300, 4, 0.5]], gain: 0.55, rough: 80 }); },
    death(v) { throat(v, { f: [2000, 1300, 520], dur: 0.4, forms: [[1700, 2.5, 1], [3300, 4, 0.5]], gain: 0.7, rough: 60 }); clicks(v, { at: 0.12, n: 13, gap: 0.018, slow: 1.17, f: 2300, q: 6, d: 0.016, gain: 0.95 }); },
  },
  beetle: {
    hurt(v) { strike(v, { f: 540, ratios: SHELL, d: 0.08, gain: 0.5, type: 'triangle' }); throat(v, { at: 0.02, f: [210, 260, 170], dur: 0.12, forms: [[1100, 2, 1], [2600, 3, 0.5]], gain: 0.7, rough: 85 }); },
    attack(v) { throat(v, { f: [120, 210, 250], dur: 0.4, forms: [[700, 1.6, 1], [1900, 2, 0.7], [3600, 3, 0.3]], gain: 0.9, rough: 46, a: 0.12 }); strike(v, { at: 0.38, f: 430, ratios: SHELL, d: 0.1, gain: 0.5, type: 'triangle' }); },
    death(v) { throat(v, { f: [240, 170, 60], dur: 0.48, forms: [[800, 1.6, 1], [2100, 2, 0.6]], gain: 0.85, rough: 24 }); clicks(v, { at: 0.26, n: 5, gap: 0.03, slow: 1.2, f: 1500, q: 3, d: 0.03, gain: 0.9 }); strike(v, { at: 0.26, f: 400, ratios: SHELL, d: 0.12, gain: 0.5, type: 'triangle' }); },
  },
  automaton: {
    hurt(v) { strike(v, { f: 560, ratios: METAL, d: 0.28, gain: 0.42, type: 'triangle', wet: true }); clicks(v, { n: 2, gap: 0.02, f: 3000, q: 2, d: 0.02, gain: 0.7 }); },
    attack(v) { v.s.tone(v.d, v.t, { type: 'sawtooth', f: 95 * v.k, f1: 430 * v.k, glide: 0.28 * v.L, a: 0.03, d: 0.32 * v.L, gain: 0.2, lp: 2200 }); clicks(v, { n: 8, gap: 0.032, slow: 0.9, f: 2500, q: 6, d: 0.012, gain: 0.8 }); air(v, { at: 0.26, type: 'highpass', f: 2600, a: 0.01, d: 0.3, gain: 0.35 }); strike(v, { at: 0.28, f: 390, ratios: METAL, d: 0.25, gain: 0.4, type: 'triangle' }); },
    death(v) { v.s.tone(v.d, v.t, { type: 'sawtooth', f: 420 * v.k, f1: 45 * v.k, glide: 0.65 * v.L, a: 0.01, d: 0.7 * v.L, gain: 0.2, lp: 2200, lp1: 400 }); clicks(v, { n: 10, gap: 0.03, slow: 1.2, f: 2300, q: 6, d: 0.014, gain: 0.8 }); [0.2, 0.36, 0.55].forEach((at, i) => strike(v, { at, f: [620, 480, 330][i], ratios: METAL, d: 0.3, gain: 0.34, type: 'triangle', wet: true })); air(v, { at: 0.4, type: 'highpass', f: 2200, a: 0.02, d: 0.45, gain: 0.25 }); },
  },
  watcher: {
    hurt(v) { v.s.fm(v.d, v.t, { f: 620 * v.k, ratio: 1.41, index: 1.3, indexDecay: 0.12, d: 0.24 * v.L, gain: 0.34 }); blob(v, { f: 900, f1: 1350, d: 0.09, gain: 0.24 }); },
    attack(v) { for (const m of [1, 1.06]) v.s.tone(v.d, v.t, { type: 'triangle', f: 240 * v.k * m, f1: 980 * v.k * m, glide: 0.36 * v.L, a: 0.22 * v.L, d: 0.2 * v.L, gain: 0.26, vibrato: [15, 60, 0] }); strike(v, { at: 0.36, f: 1250, ratios: GLASS, d: 0.3, gain: 0.26, wet: true }); },
    death(v) { for (const m of [1, 1.09]) v.s.tone(v.d, v.t, { type: 'triangle', f: 940 * v.k * m, f1: 95 * v.k, glide: 0.5 * v.L, a: 0.01, d: 0.55 * v.L, gain: 0.26, vibrato: [11, 110, 0] }); [0, 0.07, 0.15, 0.25].forEach((o, i) => strike(v, { at: 0.36 + o, f: [1500, 1900, 1200, 2300][i], ratios: GLASS, d: 0.24, gain: 0.2, wet: true })); },
  },
  mimic: {
    hurt(v) { clicks(v, { n: 2, gap: 0.05, f: 620, q: 2, d: 0.05, gain: 1.1 }); throat(v, { at: 0.03, f: [190, 270, 150], dur: 0.17, forms: GRUNT, gain: 0.9, rough: 38 }); },
    attack(v) { creak(v, { r0: 45, r1: 130, dur: 0.24, f: 620, gain: 1.3 }); throat(v, { at: 0.1, f: [120, 190, 140], dur: 0.24, forms: GRUNT, gain: 0.9, rough: 29, breath: 0.6 }); thump(v, { at: 0.32, f: 130, d: 0.09, gain: 0.55 }); clicks(v, { at: 0.32, n: 2, gap: 0.02, f: 900, q: 2, d: 0.04, gain: 1.2 }); },
    death(v) { throat(v, { f: [240, 180, 80], dur: 0.36, forms: GRUNT, gain: 0.9, rough: 25, breath: 0.5 }); clicks(v, { at: 0.2, n: 6, gap: 0.03, f: 700, q: 2, d: 0.05, gain: 1, spread: 0.4 }); for (let i = 0; i < 6; i++) strike(v, { at: 0.32 + i * 0.055, f: rnd(2300, 3400) / v.k, ratios: [1, 2.4], d: 0.12, gain: 0.13 }); },
  },
  spirit: {
    hurt(v) { throat(v, { f: [520, 690, 430], dur: 0.22, forms: GHOST, type: 'triangle', gain: 1.4, breath: 0.6, wet: 0.5 }); },
    attack(v) { throat(v, { f: [300, 430, 640], dur: 0.42, forms: GHOST, type: 'triangle', gain: 1.4, breath: 0.8, a: 0.16, wet: 0.5 }); air(v, { at: 0.2, f: 900, f1: 2600, q: 2, a: 0.1, d: 0.2, gain: 0.22 }); },
    death(v) { throat(v, { f: [620, 520, 250], dur: 0.75, forms: GHOST, type: 'triangle', gain: 1.3, breath: 0.9, wet: 0.8 }); air(v, { at: 0.15, f: 2600, f1: 500, q: 1.5, a: 0.1, d: 0.7, gain: 0.2, wet: true }); },
  },
  knight: {
    hurt(v) { strike(v, { f: 880, ratios: METAL, d: 0.16, gain: 0.32, type: 'triangle' }); throat(v, { at: 0.01, f: [150, 195, 125], dur: 0.17, forms: GRUNT, gain: 0.9, breath: 0.3 }); },
    attack(v) { throat(v, { f: [140, 235, 165], dur: 0.25, forms: GRUNT, gain: 1.1, breath: 0.4 }); air(v, { at: 0.12, f: 2600, f1: 6000, q: 1.6, a: 0.05, d: 0.13, gain: 0.32 }); strike(v, { at: 0.2, f: 1900, ratios: METAL, d: 0.18, gain: 0.14 }); },
    death(v) { throat(v, { f: [190, 150, 82], dur: 0.45, forms: GRUNT, gain: 0.95, breath: 0.5 }); [0.18, 0.27, 0.4, 0.49].forEach((at, i) => strike(v, { at, f: [820, 610, 700, 430][i], ratios: METAL, d: 0.2, gain: 0.3, type: 'triangle' })); thump(v, { at: 0.36, f: 90, d: 0.18, gain: 0.45 }); },
  },
  dragon: {
    hurt(v) { throat(v, { f: [130, 170, 100], dur: 0.26, forms: GROWL, gain: 1.2, rough: 27, breath: 0.6 }); },
    attack(v) { throat(v, { f: [80, 135, 92], dur: 0.65, forms: GROWL, gain: 1.3, rough: 22, breath: 0.8, a: 0.08, wet: 0.25 }); air(v, { at: 0.3, f: 700, f1: 2400, q: 0.7, a: 0.12, d: 0.4, gain: 0.35 }); },
    death(v) { throat(v, { f: [150, 125, 48], dur: 1.0, forms: GROWL, gain: 1.2, rough: 17, breath: 0.7, wet: 0.4 }); thump(v, { at: 0.85, f: 50, d: 0.35, gain: 0.7 }); },
  },
  plant: {
    hurt(v) { clicks(v, { n: 2, gap: 0.03, f: 1900, q: 2, d: 0.03, gain: 0.8 }); throat(v, { f: [420, 610, 380], dur: 0.14, forms: [[900, 3, 1], [1900, 4, 0.4]], type: 'triangle', gain: 0.8 }); },
    attack(v) { air(v, { f: 2200, f1: 5200, q: 1, a: 0.1, d: 0.14, gain: 0.3 }); creak(v, { r0: 90, r1: 190, dur: 0.18, f: 800, gain: 0.8 }); clicks(v, { at: 0.2, n: 1, gap: 0.02, f: 2100, q: 1.2, d: 0.04, gain: 1.2 }); },
    death(v) { throat(v, { f: [560, 420, 160], dur: 0.45, forms: [[850, 3, 1], [1800, 4, 0.4]], type: 'triangle', gain: 0.8, rough: 14 }); clicks(v, { n: 9, gap: 0.03, slow: 1.12, f: 3200, q: 1.5, d: 0.025, gain: 0.5, spread: 0.4 }); },
  },
  imp: {
    hurt(v) { throat(v, { f: [520, 860, 560], dur: 0.14, forms: IMP, gain: 0.95, breath: 0.15 }); },
    attack(v) { [0, 0.085, 0.17, 0.25].forEach((at, i) => throat(v, { at, f: [470 + i * 45, 560 + i * 45, 380 + i * 45], dur: 0.075, forms: IMP, gain: 0.95, breath: 0.35 })); },
    death(v) { [0, 0.1, 0.21, 0.34].forEach((at, i) => throat(v, { at, f: [640 - i * 95, 690 - i * 100, 400 - i * 70], dur: 0.12 + i * 0.03, forms: IMP, gain: 0.9 - i * 0.1, breath: 0.3, wet: 0.2 })); },
  },
};

export const SHAPES = Object.keys(VOICES) as Shape[];

/** How long a voice rings, for the voice pool and node cleanup (seconds). */
export const voiceSeconds = (act: CreatureAct, boss: boolean): number => (act === 'roar' ? 3 : act === 'hurt' ? 0.35 : act === 'attack' ? 0.6 : 0.9) * (boss ? 1.6 : 1);

/** Plays one creature sound. `size` is MobDef.look.size (1 = normal, bosses 2.4 to 3). */
export function playVoice(s: Synth, o: SfxOut, t: number, shape: Shape, act: CreatureAct, size = 1, boss = false): void {
  const recipe = VOICES[shape] ?? VOICES.slime;
  const v: V = {
    s, d: o.dry, w: o.wet, t,
    k: Math.max(0.42, Math.min(1.35, Math.pow(size, -0.62))) * rnd(0.95, 1.05),
    L: (boss ? 1.35 : 1) * Math.pow(Math.max(0.7, Math.min(2, size)), 0.2),
  };
  if (act !== 'roar') {
    recipe[act](v);
    if (boss) {
      if (act !== 'hurt') thump({ ...v, k: 1 }, { at: act === 'attack' ? 0.2 : 0, f: 46, d: act === 'death' ? 0.7 : 0.35, gain: 0.5 });
      if (act === 'death') s.burst(o.wet, t + 0.1, { type: 'lowpass', f: 900, f1: 90, a: 0.02, d: 1.5, gain: 0.35 });
    }
    return;
  }
  // Arrival: the creature's own cry, stretched, over a drum hit and a low brass cluster.
  recipe.attack({ ...v, t: t + 0.12, L: v.L * 1.7, k: v.k * 0.92 });
  thump({ ...v, k: 1, L: 1 }, { f: 44, d: 0.9, gain: 0.8 });
  s.burst(o.wet, t, { type: 'lowpass', f: 1100, f1: 110, a: 0.01, d: 1.8, gain: 0.4 });
  for (const [m, g] of [[41.2, 0.22], [61.74, 0.16], [87.31, 0.12], [130.81, 0.07]]) {
    s.tone(o.dry, t + 0.04, { type: 'sawtooth', f: m, a: 0.09, d: 0.4, s: 0.7, hold: 0.7, r: 1.1, gain: g, lp: 300, lp1: 1100, detune: rnd(-8, 8) });
  }
}
