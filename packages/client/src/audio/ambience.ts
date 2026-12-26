// Looping ambience per biome: a bed of filtered noise that breathes on two slow, unrelated
// cycles (so it never audibly repeats), plus sparse one-off details: a bird, a drip, a gull.
// Nothing here holds a pitch, so it cannot argue with the music. A bed costs at most three
// looping buffers; the noise itself is generated once per session.
import type { Biome } from '@fate/shared';
import type { Synth } from './synth';

interface Bed {
  noise: 'pink' | 'brown' | 'white'; type?: BiquadFilterType; f: number; q?: number; gain: number;
  /** Slow swell: [seconds per cycle, depth 0..1, filter sweep in cents]. */
  swell?: readonly [number, number, number?]; pan?: number;
}
interface Out { d: AudioNode; w: AudioNode }
interface Detail { every: readonly [number, number]; play: (s: Synth, o: Out, t: number) => void }
interface Ambience { beds: readonly Bed[]; details: readonly Detail[] }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Places one detail somewhere in the stereo field, mostly in the distance. */
const far = (s: Synth, o: Out, dry = 0.5): Out => {
  const p = s.ac.createStereoPanner(); p.pan.value = rnd(-0.8, 0.8);
  const w = s.gain(1), d = s.gain(dry);
  d.connect(p).connect(o.d); w.connect(o.w);
  return { d, w };
};
const both = (o: Out, fn: (n: AudioNode, g: number) => void) => { fn(o.d, 1); fn(o.w, 0.7); };

// ---------------------------------------------------------------- details
const songbird: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0), f = rnd(3000, 4300), n = Math.floor(rnd(2, 6)), up = Math.random() < 0.5 ? 1.22 : 0.82;
  for (let i = 0; i < n; i++) both(o, (d, g) => s.tone(d, t + i * rnd(0.1, 0.14), { type: 'sine', f: f * rnd(0.96, 1.05), f1: f * up, a: 0.01, d: 0.075, gain: 0.05 * g }));
};
const trill: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0), f = rnd(3600, 4800);
  both(o, (d, g) => s.tone(d, t, { type: 'sine', f, f1: f * 0.88, a: 0.04, d: 0.12, s: 0.8, hold: 0.25, r: 0.15, gain: 0.034 * g, vibrato: [24, 160, 0] }));
};
const crow: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.35), n = Math.floor(rnd(2, 4)), bp = s.filter('bandpass', 1300, 2.2);
  bp.connect(o.d); bp.connect(o.w);
  for (let i = 0; i < n; i++) s.tone(bp, t + i * 0.34, { type: 'sawtooth', f: 520, f1: 400, a: 0.03, d: 0.2, gain: 0.13, vibrato: [41, 130, 0] });
};
const gull: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.4), n = Math.floor(rnd(1, 4)), bp = s.filter('bandpass', 1900, 1.8);
  bp.connect(o.d); bp.connect(o.w);
  for (let i = 0; i < n; i++) s.tone(bp, t + i * 0.42, { type: 'sawtooth', f: rnd(1150, 1300), f1: 780, a: 0.05, d: 0.3, gain: 0.09, vibrato: [7, 60, 0] });
};
const owl: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.3);
  for (const [at, d] of [[0, 0.16], [0.32, 0.12], [0.5, 0.42]]) both(o, (n, g) => s.tone(n, t + at, { type: 'sine', f: 410, f1: 365, a: 0.05, d: 0.1, s: 0.8, hold: d, r: 0.12, gain: 0.08 * g }));
};
const crickets: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.8), f = rnd(4300, 4900);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) s.tone(o.d, t + i * 0.42 + j * 0.034, { type: 'sine', f, a: 0.005, d: 0.024, gain: 0.03 });
};
const drip: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.35), f = rnd(900, 1700);
  both(o, (d, g) => { s.tone(d, t, { type: 'sine', f, f1: f * 1.7, glide: 0.03, a: 0.001, d: 0.06, gain: 0.13 * g }); });
  if (Math.random() < 0.4) s.tone(o.w, t + rnd(0.16, 0.3), { type: 'sine', f: f * 1.2, f1: f * 1.9, glide: 0.03, a: 0.001, d: 0.05, gain: 0.06 });
};
const bubbles: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.8), n = Math.floor(rnd(4, 10));
  let at = t;
  for (let i = 0; i < n; i++) { const f = rnd(330, 900); s.tone(o.d, at, { type: 'sine', f, f1: f * rnd(1.4, 1.9), a: 0.004, d: 0.06, gain: 0.075 }); at += rnd(0.03, 0.12); }
};
const thunder: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.9), near = Math.random();
  if (near > 0.5) s.burst(o.d, t, { type: 'bandpass', f: 1800, f1: 300, q: 0.5, a: 0.003, d: 0.35, gain: 0.22 * near });
  for (const [at, g] of [[0.05, 1], [0.5, 0.7], [1.2, 0.5]]) s.burst(o.d, t + at, { type: 'lowpass', f: 420, f1: 90, q: 0.6, a: 0.12, d: rnd(1.1, 1.9), gain: 0.75 * g });
};
const creaking: Detail['play'] = (s, o0, t) => {
  const o = far(s, o0, 0.7), bp = s.filter('bandpass', rnd(420, 640), 8);
  bp.connect(o.d); bp.connect(o.w);
  s.tone(bp, t, { type: s.pulse(0.125), f: rnd(28, 40), f1: rnd(50, 75), a: 0.2, d: 0.45, gain: 0.7 });
};
const rustle: Detail['play'] = (s, o0, t) => { const o = far(s, o0, 0.9); for (let i = 0; i < 9; i++) s.burst(o.d, t + rnd(0, 0.7), { type: 'bandpass', f: rnd(2600, 5600), q: 2, a: 0.004, d: 0.03, gain: 0.09 }); };
const pebbles: Detail['play'] = (s, o0, t) => { const o = far(s, o0, 0.4); let at = t, gap = 0.16; for (let i = 0; i < 5; i++) { both(o, (d, g) => s.burst(d, at, { type: 'bandpass', f: rnd(1100, 2100), q: 5, a: 0.001, d: 0.03, gain: 0.2 * g })); at += gap; gap *= 0.72; } };
const crackle: Detail['play'] = (s, o0, t) => { const o = far(s, o0, 0.9); for (let i = 0; i < 7; i++) s.burst(o.d, t + rnd(0, 0.8), { type: 'bandpass', f: rnd(1300, 4200), q: 2, a: 0.001, d: 0.012, gain: 0.2 }); };
const lava: Detail['play'] = (s, o0, t) => { const o = far(s, o0, 0.9); for (let i = 0; i < 3; i++) { const f = rnd(75, 130); s.tone(o.d, t + i * rnd(0.12, 0.25), { type: 'sine', f, f1: f * 1.9, a: 0.02, d: 0.13, gain: 0.24 }); } };
const glints: Detail['play'] = (s, o0, t) => { const o = far(s, o0, 0.2); for (let i = 0; i < 3; i++) s.tone(o.w, t + i * rnd(0.08, 0.2), { type: 'sine', f: rnd(5200, 7800), a: 0.002, d: 0.3, gain: 0.03 }); };
const hammer: Detail['play'] = (s, o0, t) => { const o = far(s, o0, 0.3); for (let i = 0; i < 3; i++) both(o, (d, g) => { s.burst(d, t + i * 0.46, { type: 'bandpass', f: 2700, q: 5, a: 0.001, d: 0.035, gain: 0.14 * g }); }); };
/** Two bars of the foundry: piston, exhaust, ratchet. Scheduled back to back, so it runs like a machine. */
const foundry: Detail['play'] = (s, o, t) => {
  for (const at of [0, 1.2]) {
    s.burst(o.d, t + at, { type: 'lowpass', f: 260, a: 0.01, d: 0.22, gain: 0.5 });
    s.burst(o.d, t + at + 0.3, { type: 'highpass', f: 2800, a: 0.05, d: 0.3, gain: 0.055 });
    s.burst(o.d, t + at + 0.72, { type: 'bandpass', f: 1250, q: 4, a: 0.001, d: 0.05, gain: 0.2 });
    for (let i = 0; i < 4; i++) s.burst(o.d, t + at + 0.84 + i * 0.075, { type: 'bandpass', f: 3100, q: 7, a: 0.001, d: 0.014, gain: 0.13 });
  }
};

// ---------------------------------------------------------------- biomes
const wind = (f: number, gain: number, q = 0.6, period = 13, pan = 0): Bed => ({ noise: 'pink', type: 'bandpass', f, q, gain, swell: [period, 0.55, 700], pan });
const surf = (gain: number): Bed[] => [
  { noise: 'pink', type: 'lowpass', f: 900, gain: gain, swell: [9.5, 0.75, 900], pan: -0.3 },
  { noise: 'pink', type: 'bandpass', f: 2600, q: 0.5, gain: gain * 0.35, swell: [7.3, 0.85, 500], pan: 0.35 },
];

export const AMBIENCES: Record<Biome | 'port', Ambience> = {
  meadow: { beds: [wind(700, 0.3)], details: [{ every: [2.5, 7], play: songbird }, { every: [6, 14], play: trill }, { every: [9, 20], play: rustle }] },
  forest: { beds: [wind(1500, 0.22, 0.5, 11, -0.3), wind(480, 0.25, 0.6, 17, 0.3)], details: [{ every: [3, 8], play: songbird }, { every: [5, 12], play: trill }, { every: [12, 26], play: creaking }] },
  city: { beds: [wind(520, 0.26)], details: [{ every: [7, 16], play: hammer }, { every: [5, 13], play: songbird }] },
  desert: { beds: [wind(560, 0.32, 0.8, 12), { noise: 'white', type: 'highpass', f: 5200, gain: 0.018, swell: [8.7, 0.9] }], details: [] },
  snow: { beds: [wind(820, 0.24, 2.2, 14, -0.25), wind(1250, 0.12, 3, 9.7, 0.35)], details: [] },
  volcano: { beds: [{ noise: 'brown', type: 'lowpass', f: 220, gain: 0.4, swell: [10, 0.4, 300] }], details: [{ every: [1.2, 3.5], play: lava }, { every: [1, 3], play: crackle }] },
  ruins: { beds: [wind(420, 0.3, 1.1, 15)], details: [{ every: [4, 10], play: drip }, { every: [9, 22], play: pebbles }] },
  sky: { beds: [wind(1050, 0.24, 0.6, 12, -0.3), wind(620, 0.22, 0.8, 18, 0.3)], details: [{ every: [9, 20], play: trill }] },
  abyss: { beds: [{ noise: 'brown', type: 'lowpass', f: 180, gain: 0.42, swell: [16, 0.5, 400] }, wind(330, 0.16, 1.8, 19)], details: [{ every: [2.5, 7], play: drip }, { every: [14, 30], play: pebbles }] },
  palace: { beds: [{ noise: 'white', type: 'bandpass', f: 2300, q: 0.7, gain: 0.05, swell: [5.3, 0.25, 200], pan: 0.3 }], details: [{ every: [0.5, 1.4], play: drip }] },
  autumn: { beds: [wind(620, 0.26, 0.6, 12, -0.2), { noise: 'pink', type: 'bandpass', f: 3600, q: 0.6, gain: 0.1, swell: [8.3, 0.85, 400], pan: 0.3 }], details: [{ every: [2.5, 7], play: rustle }, { every: [11, 25], play: crow }] },
  coast: { beds: [...surf(0.34), wind(800, 0.1)], details: [{ every: [5, 13], play: gull }] },
  port: { beds: surf(0.24), details: [{ every: [6, 15], play: gull }, { every: [6, 14], play: creaking }, { every: [14, 30], play: hammer }] },
  coral: { beds: [{ noise: 'brown', type: 'lowpass', f: 420, gain: 0.36, swell: [11, 0.4, 700] }], details: [{ every: [1.2, 4], play: bubbles }] },
  storm: { beds: [wind(700, 0.34, 0.8, 9, -0.3), wind(1500, 0.16, 1.4, 6.7, 0.3), { noise: 'white', type: 'bandpass', f: 3800, q: 0.4, gain: 0.03 }], details: [{ every: [7, 17], play: thunder }] },
  haunted: { beds: [wind(470, 0.24, 2.4, 14), wind(760, 0.1, 4, 9)], details: [{ every: [1.8, 4], play: crickets }, { every: [12, 26], play: owl }, { every: [14, 30], play: creaking }] },
  crystal: { beds: [{ noise: 'brown', type: 'lowpass', f: 260, gain: 0.26, swell: [14, 0.4, 300] }], details: [{ every: [1.4, 4.5], play: drip }, { every: [5, 12], play: glints }] },
  clockwork: { beds: [{ noise: 'brown', type: 'lowpass', f: 300, gain: 0.26, swell: [6.1, 0.25, 200] }], details: [{ every: [2.4, 2.4], play: foundry }] },
  astral: { beds: [wind(2300, 0.07, 1.2, 15, -0.4), wind(380, 0.22, 1, 21, 0.3)], details: [{ every: [3, 8], play: glints }] },
};

export class AmbiencePlayer {
  readonly out: GainNode;
  readonly wetOut: GainNode;
  private stops: AudioScheduledSourceNode[] = [];
  private due: number[];
  private amb: Ambience;
  private alive = true;
  private details: Out;

  constructor(private s: Synth, readonly key: Biome | 'port', bus: AudioNode, wetBus: AudioNode, trim = 1) {
    const ac = s.ac, t = ac.currentTime;
    this.amb = AMBIENCES[key];
    this.out = s.gain(0); this.wetOut = s.gain(0);
    const level = s.gain(trim), wetLevel = s.gain(trim);
    level.connect(this.out).connect(bus);
    wetLevel.connect(this.wetOut).connect(wetBus);
    this.details = { d: level, w: wetLevel };
    for (const b of this.amb.beds) {
      const src = ac.createBufferSource();
      src.buffer = b.noise === 'white' ? s.noise : s[b.noise]; src.loop = true;
      const f = s.filter(b.type ?? 'lowpass', b.f, b.q ?? 0.6), g = s.gain(b.gain), pan = ac.createStereoPanner();
      pan.pan.value = b.pan ?? 0;
      src.connect(f).connect(g).connect(pan).connect(level);
      src.start(t, Math.random() * (src.buffer.duration - 0.1));
      this.stops.push(src);
      if (b.swell) {
        const [period, depth, cents = 0] = b.swell;
        g.gain.value = b.gain * (1 - depth / 2);
        for (const [mul, share] of [[1, 0.65], [1.618, 0.35]]) {
          const lfo = ac.createOscillator(); lfo.frequency.value = 1 / (period * mul);
          lfo.connect(s.gain((b.gain * depth * share) / 2)).connect(g.gain);
          if (cents) lfo.connect(s.gain(cents * share)).connect(f.detune);
          lfo.start(t); this.stops.push(lfo);
        }
      }
    }
    this.due = this.amb.details.map((d) => t + (d.every[0] === d.every[1] ? 0.1 : rnd(0.3, d.every[1] * 0.6)));
  }

  get running(): boolean { return this.alive; }

  schedule(until: number): void {
    if (!this.alive) return;
    const now = this.s.ac.currentTime;
    this.amb.details.forEach((d, i) => {
      if (this.due[i] < now - 0.25) this.due[i] = now + rnd(0.05, 0.5); // the tab slept
      while (this.due[i] < until) { d.play(this.s, this.details, this.due[i]); this.due[i] += rnd(d.every[0], d.every[1]); }
    });
  }

  fadeTo(v: number, seconds: number): void {
    const t = this.s.ac.currentTime;
    for (const g of [this.out.gain, this.wetOut.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + seconds); }
  }

  stop(seconds: number): void {
    if (!this.alive) return;
    this.alive = false;
    this.fadeTo(0, seconds);
    const end = this.s.ac.currentTime + seconds + 0.1;
    for (const n of this.stops) n.stop(end);
    this.stops[0].onended = () => { this.out.disconnect(); this.wetOut.disconnect(); };
  }
}
