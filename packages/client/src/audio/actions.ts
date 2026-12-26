// Sounds for the things a player does: drink, read, wear, trade, finish quests, find treasure,
// climb, talk, and the boss-defeated fanfare. Tonal ones ignore the random pitch, so they always
// ring true; the fanfares borrow the instruments of the music band.
import { Band, type Inst } from './music';
import { footfall, GROUNDS } from './ground';
import { midiToHz, type Synth } from './synth';
import type { SfxOut, SfxRecipe } from './sfx';

const N = midiToHz;
const bands = new WeakMap<Synth, Band>();
const band = (s: Synth): Band => { let b = bands.get(s); if (!b) bands.set(s, (b = new Band(s))); return b; };
type Note = readonly [at: number, midi: number, len: number, gain?: number];
/** A written phrase; `beat` seconds per unit, a share of it sent to the reverb. */
const phrase = (s: Synth, o: SfxOut, t: number, inst: Inst, beat: number, gain: number, notes: readonly Note[], wet = 0.3) => {
  for (const [at, m, len, g = 1] of notes) {
    band(s).note(inst, o.dry, t + at * beat, m, len * beat, gain * g);
    if (wet) band(s).note(inst, o.wet, t + at * beat, m, len * beat, gain * g * wet);
  }
};
const chime = (s: Synth, o: SfxOut, t: number, m: number, g: number, d = 0.7) => {
  s.tone(o.dry, t, { type: 'sine', f: N(m), a: 0.002, d, gain: g });
  s.tone(o.dry, t, { type: 'sine', f: N(m) * 2.76, a: 0.001, d: d * 0.25, gain: g * 0.25 });
  s.tone(o.wet, t, { type: 'sine', f: N(m), a: 0.003, d: d * 1.4, gain: g * 0.6 });
};
const jingle = (s: Synth, o: SfxOut, t: number, n: number, span: number, g: number) => {
  for (let i = 0; i < n; i++) {
    const f = 2600 + Math.random() * 1900, at = t + (span * i) / n + Math.random() * 0.02;
    s.tone(o.dry, at, { type: 'sine', f, a: 0.001, d: 0.14, gain: g }); s.tone(o.dry, at, { type: 'sine', f: f * 1.53, a: 0.001, d: 0.09, gain: g * 0.6 });
  }
};
const glug = (s: Synth, o: SfxOut, t: number, p: number) => {
  s.burst(o.dry, t, { type: 'bandpass', f: 2200, q: 1, a: 0.001, d: 0.02, gain: 0.3 });
  s.tone(o.dry, t, { type: 'sine', f: 300 * p, f1: 620 * p, glide: 0.03, a: 0.001, d: 0.05, gain: 0.35 }); // cork
  [0.09, 0.2, 0.31].forEach((at, i) => {
    s.tone(o.dry, t + at, { type: 'sine', f: (250 + i * 45) * p, f1: (430 + i * 70) * p, glide: 0.07, a: 0.008, d: 0.095, gain: 0.42 });
    s.burst(o.dry, t + at, { type: 'lowpass', f: 700, a: 0.01, d: 0.06, gain: 0.16 });
  });
};
const paper = (s: Synth, o: SfxOut, t: number) => {
  [0, 0.05, 0.12, 0.17].forEach((at) => s.burst(o.dry, t + at, { type: 'bandpass', f: 3200 + Math.random() * 2200, q: 0.9, a: 0.012, d: 0.05, gain: 0.26 }));
  s.burst(o.dry, t, { type: 'bandpass', f: 1500, f1: 3600, q: 0.8, a: 0.09, d: 0.12, gain: 0.17 });
};

export const ACTIONS: Record<string, SfxRecipe> = {
  potion_hp(s, o, t, p) { glug(s, o, t, p); [72, 76, 79].forEach((m, i) => chime(s, o, t + 0.42 + i * 0.05, m, 0.13, 0.5)); },
  potion_mp(s, o, t, p) { glug(s, o, t, p * 1.12); [79, 83, 88].forEach((m, i) => chime(s, o, t + 0.42 + i * 0.05, m, 0.1, 0.6)); },
  elixir(s, o, t, p) { glug(s, o, t, p * 0.92); [72, 76, 79, 84, 88, 91].forEach((m, i) => chime(s, o, t + 0.4 + i * 0.055, m, 0.1, 0.8)); s.burst(o.wet, t + 0.4, { type: 'highpass', f: 5000, a: 0.15, d: 0.7, gain: 0.07 }); },
  scroll(s, o, t) { paper(s, o, t); [81, 86, 88, 93].forEach((m, i) => chime(s, o, t + 0.24 + i * 0.045, m, 0.075, 0.6)); s.burst(o.wet, t + 0.2, { type: 'bandpass', f: 900, f1: 4200, q: 2, a: 0.2, d: 0.35, gain: 0.14 }); },
  equip_weapon(s, o, t, p) {
    // drawn steel: the scrape, then the ring
    s.burst(o.dry, t, { type: 'bandpass', f: 2300 * p, f1: 5400, q: 3, a: 0.07, d: 0.1, gain: 0.34 });
    [1560, 2390, 3710].forEach((f, i) => s.tone(o.dry, t + 0.11, { type: 'triangle', f: f * p, a: 0.002, d: 0.42 - i * 0.1, gain: 0.12 - i * 0.03 }));
    s.tone(o.wet, t + 0.11, { type: 'sine', f: 1560 * p, a: 0.002, d: 0.6, gain: 0.08 });
  },
  equip_armor(s, o, t, p) {
    s.burst(o.dry, t, { type: 'lowpass', f: 1100 * p, a: 0.02, d: 0.11, gain: 0.45 }); // cloth and leather
    s.burst(o.dry, t + 0.1, { type: 'bandpass', f: 1900 * p, q: 2, a: 0.001, d: 0.025, gain: 0.5 });
    [690, 1130, 1840].forEach((f, i) => s.tone(o.dry, t + 0.1, { type: 'triangle', f: f * p, a: 0.001, d: 0.16 - i * 0.03, gain: 0.17 - i * 0.04 })); // buckle
    s.tone(o.dry, t + 0.1, { type: 'sine', f: 150, f1: 80, a: 0.002, d: 0.1, gain: 0.3 });
  },
  unequip(s, o, t, p) {
    [1240, 760].forEach((f, i) => s.tone(o.dry, t + i * 0.05, { type: 'triangle', f: f * p, a: 0.001, d: 0.09, gain: 0.15 }));
    s.burst(o.dry, t + 0.07, { type: 'lowpass', f: 1300 * p, f1: 500, a: 0.02, d: 0.13, gain: 0.45 });
  },
  buy(s, o, t) { jingle(s, o, t, 5, 0.16, 0.08); s.burst(o.dry, t + 0.2, { type: 'lowpass', f: 900, a: 0.004, d: 0.08, gain: 0.4 }); chime(s, o, t + 0.22, 84, 0.12, 0.35); },
  sell(s, o, t) { s.burst(o.dry, t, { type: 'lowpass', f: 800, a: 0.004, d: 0.07, gain: 0.4 }); jingle(s, o, t + 0.07, 8, 0.3, 0.075); },
  quest_accept(s, o, t) {
    // a quill stroke, then a question the quest will answer
    s.burst(o.dry, t, { type: 'bandpass', f: 3400, f1: 5200, q: 2, a: 0.03, d: 0.07, gain: 0.2 }); s.burst(o.dry, t + 0.1, { type: 'bandpass', f: 4300, f1: 2900, q: 2, a: 0.02, d: 0.09, gain: 0.2 });
    phrase(s, o, t + 0.2, 'harp', 0.11, 0.24, [[0, 67, 1], [1, 72, 1], [2, 74, 4]]);
  },
  quest_ready(s, o, t) { phrase(s, o, t, 'celesta', 0.1, 0.24, [[0, 79, 1], [1, 84, 1], [2, 88, 3]], 0.4); },
  quest_done(s, o, t) {
    phrase(s, o, t, 'brass', 0.115, 0.15, [[0, 67, 1], [1, 67, 1], [2, 72, 2], [4, 76, 1], [5, 74, 1], [6, 79, 6]]);
    phrase(s, o, t, 'horn', 0.115, 0.12, [[2, 64, 2], [4, 67, 2], [6, 72, 6], [6, 64, 6]]);
    phrase(s, o, t, 'glock', 0.115, 0.1, [[6, 84, 2], [7, 88, 2], [8, 91, 4]], 0.5);
    for (const at of [0, 2, 6]) band(s).drum('timp', o.dry, t + at * 0.115, at === 6 ? 0.4 : 0.24);
  },
  loot_rare(s, o, t) { [76, 81, 85].forEach((m, i) => chime(s, o, t + i * 0.07, m, 0.15, 0.7)); s.burst(o.wet, t, { type: 'highpass', f: 6000, a: 0.08, d: 0.5, gain: 0.05 }); },
  loot_epic(s, o, t) {
    s.burst(o.dry, t, { type: 'bandpass', f: 500, f1: 4200, q: 1.5, a: 0.18, d: 0.08, gain: 0.2 });
    phrase(s, o, t + 0.2, 'celesta', 0.07, 0.2, [[0, 74, 2], [1, 78, 2], [2, 81, 2], [3, 86, 2], [4, 90, 8]], 0.5);
    phrase(s, o, t + 0.2, 'strings', 0.07, 0.09, [[4, 62, 11], [4, 69, 11], [4, 78, 11]], 0.5);
  },
  loot_legendary(s, o, t) {
    s.burst(o.dry, t, { type: 'bandpass', f: 300, f1: 5200, q: 1.5, a: 0.42, d: 0.06, gain: 0.24 });
    s.tone(o.dry, t + 0.46, { type: 'sine', f: 110, f1: 41, a: 0.002, d: 0.7, gain: 0.55 });
    band(s).drum('crash', o.dry, t + 0.46, 0.5);
    phrase(s, o, t + 0.46, 'brass', 0.1, 0.11, [[0, 62, 5], [0, 69, 5], [0, 74, 5], [5, 65, 12], [5, 70, 12], [5, 77, 12]], 0.4);
    phrase(s, o, t + 0.46, 'glock', 0.1, 0.09, [[0, 78, 2], [1, 81, 2], [2, 86, 2], [3, 90, 2], [5, 82, 2], [6, 86, 2], [7, 89, 2], [8, 94, 6]], 0.6);
  },
  boss_down(s, o, t) {
    // bVI - bVII - I, the oldest victory there is, with the tune climbing over it
    const b = 0.19;
    phrase(s, o, t, 'brass', b, 0.13, [[0, 72, 1.5], [1.5, 72, 0.5], [2, 75, 2], [4, 74, 1.5], [5.5, 74, 0.5], [6, 77, 2], [8, 76, 1], [9, 79, 1], [10, 84, 7]], 0.35);
    phrase(s, o, t, 'horn', b, 0.1, [[0, 60, 4], [0, 63, 4], [0, 68, 4], [4, 62, 4], [4, 65, 4], [4, 70, 4], [8, 64, 9], [8, 67, 9], [8, 72, 9]], 0.35);
    phrase(s, o, t, 'glock', b, 0.08, [[10, 84, 2], [10.5, 88, 2], [11, 91, 2], [11.5, 96, 5]], 0.6);
    for (const [m, at, len] of [[44, 0, 4], [46, 4, 4], [48, 8, 9]]) band(s).bass('tri', o.dry, t + at * b, m, len * b, 0.2);
    for (const at of [0, 1.5, 2, 4, 5.5, 6, 8, 8.5, 9, 9.5, 10]) band(s).drum('taiko', o.dry, t + at * b, at === 10 ? 0.55 : 0.34);
    band(s).drum('crash', o.dry, t + 10 * b, 0.8);
  },
  heartbeat(s, o, t) {
    // the triangle partial keeps it audible on laptop speakers
    for (const [at, g] of [[0, 1], [0.2, 0.72]]) {
      s.tone(o.dry, t + at, { type: 'sine', f: 78, f1: 46, a: 0.006, d: 0.15, gain: 0.7 * g });
      s.tone(o.dry, t + at, { type: 'triangle', f: 150, f1: 92, a: 0.004, d: 0.085, gain: 0.26 * g });
    }
  },
  chat(s, o, t) { s.tone(o.dry, t, { type: 'triangle', f: N(81), a: 0.003, d: 0.07, gain: 0.2 }); },
  chat_party(s, o, t) { phrase(s, o, t, 'marimba', 0.08, 0.28, [[0, 76, 1], [1, 81, 2]], 0.2); },
  whisper(s, o, t) { s.burst(o.dry, t, { type: 'highpass', f: 3800, a: 0.05, d: 0.1, gain: 0.09 }); chime(s, o, t + 0.04, 83, 0.16, 0.45); chime(s, o, t + 0.15, 90, 0.13, 0.6); },
  party_join(s, o, t) { phrase(s, o, t, 'guitar', 0.09, 0.26, [[0, 67, 2], [1, 71, 2], [2, 74, 2], [3, 79, 4]], 0.3); },
  climb(s, o, t, p) {
    s.burst(o.dry, t, { type: 'bandpass', f: 760 * p, f1: 1250 * p, q: 2.2, a: 0.03, d: 0.08, gain: 0.45 }); // palm on hemp
    s.tone(o.dry, t + 0.04, { type: s.pulse(0.125), f: 74 * p, f1: 98 * p, a: 0.02, d: 0.09, gain: 0.05, lp: 1100 });
  },
};
for (const g of GROUNDS) {
  ACTIONS[`step_${g}`] = (s, o, t, p) => footfall(s, o, t, p, g, 0.35);
  ACTIONS[`land_${g}`] = (s, o, t, p) => footfall(s, o, t, p, g, 1);
}
