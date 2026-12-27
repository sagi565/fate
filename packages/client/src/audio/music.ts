// Background music player. Plays the composed songs in ./songs.ts: a written melody over chord
// changes with a rhythmic accompaniment (bass + chord stabs) and drums, in A/B song form. Songs
// loop seamlessly and crossfade when the map changes. Everything is synthesized with WebAudio.
import { Synth, midiToHz } from './synth';
import { hash32 } from '@fate/shared';
import { SONGS, type BassType, type Comp, type DrumKit, type Song } from './songs';

export type Inst =
  | 'pluck' | 'bell' | 'marimba' | 'ep' | 'pulse' | 'flute' | 'saw' | 'kalimba'
  | 'piano' | 'glock' | 'musicbox' | 'harp' | 'pizz' | 'strings' | 'brass' | 'oboe'
  | 'accordion' | 'fiddle' | 'whistle' | 'guitar' | 'steel' | 'celesta' | 'vibes' | 'clarinet' | 'theremin' | 'harpsi' | 'horn' | 'voices' | 'spicc' | 'organ';
export type Pad = 'warm' | 'glass' | 'organ' | 'choir' | 'none';
export type DrumHit = 'kick' | 'snare' | 'hat' | 'open' | 'perc' | 'tom' | 'timp' | 'shaker' | 'clap' | 'frame'
  | 'tick' | 'tock' | 'clank' | 'wood' | 'taiko' | 'crash';

export type Theme = Song;
export const THEMES: Record<string, Song> = SONGS;

/**
 * Every music key the game sends, and the song it plays. Exact keys come first; the keyword
 * table below only catches keys that content adds later (a test reads the real map list and
 * fails when a map relies on it).
 */
export const MUSIC_KEYS: Readonly<Record<string, string>> = {
  title: 'title', menu: 'title',
  town_hearthmere: 'town', town_port: 'port', town_market: 'port',
  field_lowlands: 'meadow', field_meadow: 'meadow', field_forest: 'forest', field_desert: 'desert', field_snow: 'snow',
  field_volcano: 'volcano', field_ruins: 'ruins', field_abyss: 'abyss',
  field_autumn: 'autumn', field_coast: 'coast', field_coral: 'coral', field_storm: 'storm',
  field_haunted: 'haunted', field_crystal: 'crystal', field_clockwork: 'clockwork',
  zone_spire: 'spire', zone_court: 'sovereign', zone_astral: 'astral',
  pvp_contested: 'battle', pvp_arena: 'battle',
  boss_forest: 'boss', boss_manor: 'manor', boss_warden: 'boss', boss_titan: 'titan',
};

/** [keyword, song]; the first match wins, so the specific words stand before the general ones. */
const KEYWORDS: readonly (readonly [string, string])[] = [
  ['manor', 'manor'], ['titan', 'titan'], ['boss', 'boss'],
  ['court', 'sovereign'], ['sovereign', 'sovereign'], ['throne', 'sovereign'], ['spire', 'spire'], ['astral', 'astral'],
  ['pvp', 'battle'], ['arena', 'battle'],
  ['port', 'port'], ['harbor', 'port'], ['town', 'town'],
  ['autumn', 'autumn'], ['coral', 'coral'], ['coast', 'coast'], ['storm', 'storm'], ['haunted', 'haunted'], ['crystal', 'crystal'], ['clockwork', 'clockwork'],
  ['meadow', 'meadow'], ['lowlands', 'meadow'], ['forest', 'forest'], ['desert', 'desert'], ['snow', 'snow'], ['volcano', 'volcano'],
  ['ruins', 'ruins'], ['abyss', 'abyss'], ['sky', 'sky'], ['city', 'city'],
];

export function themeFor(key: string): Song {
  const k = key.toLowerCase();
  if (k.startsWith('event:')) {
    // every event template gets its own key and tempo, deterministically
    const h = hash32(k);
    return { ...SONGS.event, name: `Event ${k.slice(6)}`, transpose: (h % 7) - 3, bpm: 116 + ((h >>> 8) % 16) };
  }
  const exact = MUSIC_KEYS[k] ?? k;
  if (Object.hasOwn(SONGS, exact)) return SONGS[exact];
  const word = KEYWORDS.find(([w]) => k.includes(w));
  if (word) return SONGS[word[1]];
  const list = [SONGS.meadow, SONGS.forest, SONGS.sky, SONGS.ruins];
  return list[hash32(k) % list.length];
}

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitchClass = (name: string): number => {
  let pc = PC[name[0]];
  if (pc === undefined) throw new Error(`bad note ${name}`);
  for (const c of name.slice(1)) pc += c === '#' ? 1 : c === 'b' ? -1 : 0;
  return ((pc % 12) + 12) % 12;
};
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6],
  aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7], '6': [0, 4, 7, 9], add9: [0, 4, 7, 14], m7b5: [0, 3, 6, 10],
};

export interface ChordEv { at: number; root: number; bass: number; tones: number[] }
export interface NoteEv { at: number; midi: number; len: number }
export interface Bar {
  chords: ChordEv[]; notes: NoteEv[]; drums: 0 | 1 | 2; octave: boolean;
  /** Second written voice, and the per-part orchestration (falls back to the song's). */
  counter: NoteEv[]; lead: Inst[]; harmony: Inst | null; comp: Comp;
}

export function parseChord(sym: string): { root: number; bass: number; ivs: number[] } {
  const m = /^([A-G][#b]?)(maj7|m7b5|m7|m|7|dim|aug|sus4|sus2|6|add9)?(?:\/([A-G][#b]?))?$/.exec(sym);
  if (!m) throw new Error(`bad chord ${sym}`);
  const root = pitchClass(m[1]);
  return { root, bass: m[3] ? pitchClass(m[3]) : root, ivs: QUALITY[m[2] ?? ''] };
}

export function parseMelody(mel: string): NoteEv[] {
  const out: NoteEv[] = [];
  let at = 0;
  for (const tok of mel.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const m = /^(r|[A-G][#b]?\d):(\d+)$/.exec(tok);
    if (!m) throw new Error(`bad melody token ${tok}`);
    const len = Number(m[2]);
    if (m[1] !== 'r') out.push({ at, midi: pitchClass(m[1].slice(0, -1)) + 12 * (Number(m[1].slice(-1)) + 1), len });
    at += len;
  }
  return out;
}

/** Compile one part into bars, validating that melody and chords line up. */
export function compilePart(song: Song, key: string): Bar[] {
  const part = song.parts[key];
  if (!part) throw new Error(`${song.name}: missing part ${key}`);
  const S = song.meter * 4, tr = song.transpose ?? 0;
  const chordBars = part.chords.split('|').map((b) => b.trim().split(/\s+/).filter(Boolean));
  const line = (src: string, what: string): NoteEv[] => {
    const total = src.split(/\s+/).reduce((n, tok) => { const m = /:(\d+)$/.exec(tok); return n + (m ? Number(m[1]) : 0); }, 0);
    if (total !== chordBars.length * S) throw new Error(`${song.name}/${key}: ${what} is ${total} steps, chords need ${chordBars.length * S}`);
    // bar lines in the melody must agree with the meter
    const bars = src.split('|');
    if (bars.length > 1) bars.forEach((b, i) => {
      const n = b.trim().split(/\s+/).filter(Boolean).reduce((s, tok) => s + Number(tok.split(':')[1]), 0);
      if (n !== S) throw new Error(`${song.name}/${key}: ${what} bar ${i + 1} has ${n} steps, expected ${S}`);
    });
    return parseMelody(src);
  };
  const notes = line(part.mel, 'melody');
  const counter = part.counter ? line(part.counter, 'counter') : [];
  return chordBars.map((syms, i) => {
    const step = S / syms.length;
    const chords = syms.map((sym, j) => {
      const c = parseChord(sym);
      return { at: Math.round(j * step), root: (c.root + tr + 12) % 12, bass: (c.bass + tr + 12) % 12, tones: c.ivs.map((iv) => (c.root + iv + tr + 120) % 12 + (iv >= 12 ? 12 : 0)) };
    });
    const lo = i * S, hi = lo + S;
    const inBar = (all: NoteEv[]) => all.filter((n) => n.at >= lo && n.at < hi).map((n) => ({ at: n.at - lo, midi: n.midi + tr, len: n.len }));
    return {
      chords, notes: inBar(notes), drums: part.drums ?? (key === song.intro ? 0 : 2), octave: !!part.octave,
      counter: inBar(counter), lead: part.lead ?? song.lead, harmony: part.harmony ?? null, comp: part.comp ?? song.comp,
    };
  });
}

/** Voice a chord's pitch classes into a MIDI range, closest-packed above `floor`. */
function voice(tones: number[], floor: number): number[] {
  return tones.map((pc) => { let m = floor + ((pc % 12) - (floor % 12) + 12) % 12; if (pc >= 12) m += 12; return m; }).sort((a, b) => a - b);
}
/** The chord tone a comfortable third to sixth below a melody note, for a second voice in harmony. */
export function harmonyBelow(chord: ChordEv, midi: number): number | null {
  for (let m = midi - 3; m >= midi - 9; m--) if (chord.tones.some((t) => t % 12 === m % 12)) return m;
  return null;
}
const bassNote = (pc: number) => 40 + ((pc - 4 + 12) % 12); // E2..D#3

// drum grids: one row per hit, 16 chars (4/4) or 12 chars (3/4). Light level keeps rows marked *.
const KITS: Record<DrumKit, Partial<Record<DrumHit, string>> & { light: DrumHit[] }> = {
  bounce: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', shaker: 'x.x.x.x.x.x.x.x.', light: ['kick', 'shaker'] },
  waltz: { kick: 'x...........', hat: '....x...x...', shaker: '..x...x...x.', light: ['kick', 'shaker'] },
  march: { kick: 'x...x...x...x...', snare: '....x.......x.xx', timp: 'x.......x.......', light: ['kick', 'timp'] },
  gallop: { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', clap: '....x.......x...', light: ['kick', 'hat'] },
  desert: { kick: 'x.....x...x.....', frame: '...x..x....x..x.', perc: 'x.xx..x.x.xx..x.', clap: '....x.......x...', light: ['kick', 'perc'] },
  block: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x...x...x...x...', light: ['kick', 'hat'] },
  deep: { kick: 'x.........x.....', tom: '......x.......x.', perc: '....x.......x...', light: ['kick', 'tom'] },
  court: { timp: 'x.......x.....x.', snare: '....x.......xxxx', kick: 'x.......x.......', light: ['timp', 'kick'] },
  folk: { kick: 'x.......x.x.....', frame: '....x.......x..x', shaker: 'x.x.x.x.x.x.x.x.', light: ['shaker', 'kick'] },
  shanty: { kick: 'x.....x.....', clap: '......x.....', frame: '....x.....x.', shaker: 'x.x.x.x.x.x.', light: ['kick', 'shaker'] },
  island: { kick: 'x.....x.....x...', wood: '..x..x....x..x..', shaker: 'x.xxx.xxx.xxx.xx', snare: '........x.......', light: ['shaker', 'wood'] },
  tide: { kick: 'x.........x.....', shaker: '....x.......x...', light: ['kick'] },
  thunder: { taiko: 'x..x..x.x..x..x.', kick: 'x.......x.......', snare: '....x.......x.xx', hat: 'x.x.x.x.x.x.x.x.', light: ['taiko'] },
  spooky: { kick: 'x...........', wood: '....x...x.x.', hat: '....x...x...', light: ['wood'] },
  masque: { kick: 'x.......x...', timp: 'x...........', snare: '....x...x.xx', hat: 'x.x.x.x.x.x.', light: ['timp', 'hat'] },
  prism: { kick: 'x.........x.....', shaker: '..x...x...x...x.', snare: '........x.......', light: ['shaker'] },
  clock: { tick: 'x...x...x...x...', tock: '..x...x...x...x.', kick: 'x.....x...x.....', clank: '....x.......x...', light: ['tick', 'tock'] },
  cosmos: { timp: 'x.......x.x.....', taiko: 'x...............', light: ['timp'] },
  titan: { kick: 'x.xxx.x.x.xxx.x.', taiko: 'x.....x.....x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', light: ['kick', 'hat'] },
};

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
      case 'piano':
        s.tone(dest, t, { type: 'triangle', f, a: 0.003, d: Math.min(1.6, dur + 0.5), gain: gain * 0.8, lp: 5200, lp1: 900, detune: dt });
        s.tone(dest, t, { type: 'sine', f, a: 0.003, d: Math.min(2.2, dur + 0.9), gain: gain * 0.55, detune: -dt });
        s.tone(dest, t, { type: 'sine', f: f * 2, a: 0.002, d: 0.35, gain: gain * 0.22 });
        s.tone(dest, t, { type: 'sine', f: f * 3, a: 0.002, d: 0.12, gain: gain * 0.1 });
        s.burst(dest, t, { type: 'bandpass', f: Math.min(6000, f * 4), q: 2, a: 0.001, d: 0.02, gain: gain * 0.15 });
        break;
      case 'glock':
        s.tone(dest, t, { type: 'sine', f: f * 2, a: 0.001, d: 0.9, gain: gain * 0.55 });
        s.tone(dest, t, { type: 'sine', f: f * 2 * 2.76, a: 0.001, d: 0.18, gain: gain * 0.16 });
        s.tone(dest, t, { type: 'sine', f: f * 2 * 5.4, a: 0.001, d: 0.06, gain: gain * 0.07 });
        break;
      case 'musicbox':
        s.tone(dest, t, { type: 'sine', f, a: 0.001, d: 1.3, gain: gain * 0.8 });
        s.tone(dest, t, { type: 'sine', f: f * 3, a: 0.001, d: 0.35, gain: gain * 0.18 });
        s.tone(dest, t, { type: 'sine', f: f * 4.2, a: 0.001, d: 0.12, gain: gain * 0.08 });
        s.burst(dest, t, { type: 'highpass', f: 6000, a: 0.001, d: 0.008, gain: gain * 0.15 });
        break;
      case 'harp':
        s.tone(dest, t, { type: 'triangle', f, a: 0.002, d: 1.1, gain: gain, lp: 4200, lp1: 1200, detune: dt });
        s.tone(dest, t, { type: 'sine', f: f * 2, a: 0.002, d: 0.4, gain: gain * 0.2 });
        break;
      case 'pizz':
        s.tone(dest, t, { type: 'sawtooth', f, a: 0.002, d: 0.2, gain: gain * 0.55, lp: 2600, lp1: 500, detune: dt });
        s.tone(dest, t, { type: 'triangle', f, a: 0.002, d: 0.26, gain: gain * 0.6 });
        break;
      case 'strings': {
        const e = { a: 0.035, d: 0.15, s: 0.8, hold: Math.max(0, dur - 0.18), r: 0.16 };
        s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.42, lp: 3200, detune: dt, vibrato: [5.2, 12, 0.22], spread: [-8, 8] });
        s.tone(dest, t, { type: 'triangle', f: f / 2, ...e, gain: gain * 0.2 });
        break;
      }
      case 'brass': {
        const e = { a: 0.03, d: 0.18, s: 0.75, hold: Math.max(0, dur - 0.2), r: 0.12 };
        s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.5, lp: 3400, lp1: 1300, q: 1.2, detune: dt, vibrato: [5, 8, 0.3], spread: [-6, 6] });
        s.tone(dest, t, { type: 'sine', f, ...e, gain: gain * 0.35 });
        break;
      }
      case 'oboe':
        s.tone(dest, t, { type: s.pulse(0.18), f, a: 0.025, d: 0.12, s: 0.8, hold: Math.max(0, dur - 0.14), r: 0.1, gain: gain * 0.75, lp: 2800, vibrato: [5.3, 14, 0.2], detune: dt });
        s.tone(dest, t, { type: 'sine', f, a: 0.025, d: 0.12, s: 0.8, hold: Math.max(0, dur - 0.14), r: 0.1, gain: gain * 0.35 });
        break;
      case 'accordion': {
        // two reeds a few cents apart: the slow beating is the instrument
        const e = { a: 0.03, d: 0.1, s: 0.85, hold: Math.max(0, dur - 0.14), r: 0.09 };
        s.tone(dest, t, { type: s.pulse(0.3), f, ...e, gain: gain * 0.42, lp: 3000, spread: [-7, 7] });
        s.tone(dest, t, { type: 'triangle', f: f / 2, ...e, gain: gain * 0.22 });
        break;
      }
      case 'fiddle': {
        const e = { a: 0.028, d: 0.12, s: 0.82, hold: Math.max(0, dur - 0.15), r: 0.1 };
        s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.62, lp: 3300, lp1: 2300, q: 1.1, vibrato: [5.6, 18, 0.14], detune: dt });
        s.tone(dest, t, { type: 'triangle', f, ...e, gain: gain * 0.4 });
        break;
      }
      case 'whistle':
        s.tone(dest, t, { type: 'sine', f, a: 0.02, d: 0.08, s: 0.85, hold: Math.max(0, dur - 0.1), r: 0.08, gain, vibrato: [5.8, 14, 0.16], detune: dt });
        s.tone(dest, t, { type: 'sine', f: f * 2, a: 0.02, d: 0.08, s: 0.8, hold: Math.max(0, dur - 0.1), r: 0.06, gain: gain * 0.14 });
        s.burst(dest, t, { type: 'bandpass', f: f * 2, q: 3, a: 0.004, d: 0.045, gain: gain * 0.3 });
        break;
      case 'guitar':
        s.tone(dest, t, { type: 'sawtooth', f, a: 0.002, d: Math.min(1.1, dur + 0.45), gain: gain * 0.42, lp: 3600, lp1: 420, detune: dt });
        s.tone(dest, t, { type: 'triangle', f, a: 0.002, d: Math.min(1.4, dur + 0.7), gain: gain * 0.7 });
        s.burst(dest, t, { type: 'bandpass', f: 2600, q: 1.2, a: 0.001, d: 0.012, gain: gain * 0.25 });
        break;
      case 'steel':
        // steel pan: strong octave and twelfth that bloom after the strike
        s.tone(dest, t, { type: 'sine', f, a: 0.003, d: Math.min(0.9, dur + 0.35), gain: gain * 0.9, detune: dt });
        s.tone(dest, t, { type: 'sine', f: f * 2.003, a: 0.014, d: 0.42, gain: gain * 0.5 });
        s.tone(dest, t, { type: 'sine', f: f * 3.01, a: 0.004, d: 0.16, gain: gain * 0.2 });
        break;
      case 'celesta':
        s.tone(dest, t, { type: 'sine', f, a: 0.002, d: 0.9, gain: gain * 0.9, detune: dt });
        s.tone(dest, t, { type: 'sine', f: f * 4, a: 0.001, d: 0.16, gain: gain * 0.16 });
        break;
      case 'vibes':
        s.tone(dest, t, { type: 'sine', f, a: 0.003, d: Math.max(1.2, dur + 0.8), gain: gain, vibrato: [4.6, 7, 0.05], detune: dt });
        s.tone(dest, t, { type: 'sine', f: f * 4, a: 0.002, d: 0.3, gain: gain * 0.15 });
        s.tone(dest, t, { type: 'triangle', f, a: 0.02, d: 0.7, gain: gain * 0.25 });
        break;
      case 'clarinet': {
        const e = { a: 0.03, d: 0.1, s: 0.85, hold: Math.max(0, dur - 0.13), r: 0.08 };
        s.tone(dest, t, { type: s.pulse(0.5), f, ...e, gain: gain * 0.62, lp: 1900, vibrato: [4.8, 7, 0.25], detune: dt });
        s.tone(dest, t, { type: 'sine', f, ...e, gain: gain * 0.4 });
        break;
      }
      case 'theremin': {
        const e = { a: 0.09, d: 0.15, s: 0.9, hold: Math.max(0, dur - 0.2), r: 0.2 };
        s.tone(dest, t, { type: 'sine', f: f * 0.944, f1: f, glide: 0.09, ...e, gain, vibrato: [6.2, 38, 0.1] });
        s.tone(dest, t, { type: 'triangle', f: f * 0.944, f1: f, glide: 0.09, ...e, gain: gain * 0.25, vibrato: [6.2, 38, 0.1] });
        break;
      }
      case 'harpsi':
        s.tone(dest, t, { type: s.pulse(0.14), f, a: 0.001, d: Math.min(0.8, dur + 0.3), gain: gain * 0.62, lp: 5600, lp1: 1500, detune: dt });
        s.tone(dest, t, { type: s.pulse(0.25), f: f * 2, a: 0.001, d: 0.35, gain: gain * 0.2, lp: 6000 });
        s.burst(dest, t, { type: 'highpass', f: 4500, a: 0.001, d: 0.007, gain: gain * 0.2 });
        break;
      case 'horn': {
        const e = { a: 0.055, d: 0.2, s: 0.8, hold: Math.max(0, dur - 0.24), r: 0.18 };
        s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.5, lp: 2500, lp1: 1400, q: 0.9, detune: dt, vibrato: [4.8, 6, 0.4], spread: [-5, 5] });
        s.tone(dest, t, { type: 'sine', f, ...e, gain: gain * 0.5 });
        break;
      }
      case 'voices': {
        // small choir on "ah": three singers through two vowel formants
        const e = { a: 0.1, d: 0.2, s: 0.88, hold: Math.max(0, dur - 0.26), r: 0.28 };
        const g = s.gain(1), dry = s.gain(0.35), f1 = s.filter('bandpass', 820, 2.2), f2 = s.filter('bandpass', 1250, 3);
        g.connect(f1).connect(dest); g.connect(f2).connect(dest); g.connect(s.filter('lowpass', 1500)).connect(dry).connect(dest);
        s.tone(g, t, { type: 'sawtooth', f, ...e, gain: gain * 0.55, vibrato: [4.9, 13, 0.2], spread: [-11, 0, 11] });
        break;
      }
      case 'spicc':
        s.tone(dest, t, { type: 'sawtooth', f, a: 0.004, d: Math.min(0.13, dur + 0.05), gain, lp: 2400, lp1: 700, detune: dt });
        break;
      case 'organ': {
        const e = { a: 0.015, d: 0.05, s: 0.95, hold: Math.max(0, dur - 0.06), r: 0.07 };
        [[1, 0.6], [2, 0.42], [3, 0.2], [4, 0.22]].forEach(([h, a]) => s.tone(dest, t, { type: 'sine', f: f * h, ...e, gain: gain * a }));
        break;
      }
      case 'saw':
        s.tone(dest, t, { type: 'sawtooth', f, a: 0.02, d: 0.2, s: 0.65, hold: Math.max(0, dur - 0.2), r: 0.18, gain: gain * 0.55, lp: 2200, lp1: 1200, detune: dt, vibrato: [5.5, 10, 0.25], spread: [-9, 9] });
        break;
    }
  }

  pad(type: Pad, dest: AudioNode, t: number, midis: number[], dur: number, gain: number, cutoff: number): void {
    if (type === 'none') return;
    const s = this.s, choir = s.gain(1);
    if (type === 'choir') for (const [f, q] of [[750, 3], [1150, 4]]) choir.connect(s.filter('bandpass', f, q)).connect(dest);
    for (const m of midis) {
      const f = midiToHz(m);
      const env = { a: Math.min(0.8, dur * 0.3), d: 0.3, s: 0.85, hold: Math.max(0, dur - 0.9), r: 0.8 };
      switch (type) {
        case 'warm':
          s.tone(dest, t, { type: 'sawtooth', f, ...env, gain: gain * 0.5, lp: cutoff, spread: [-7, 7] });
          break;
        case 'glass':
          s.tone(dest, t, { type: 'triangle', f, ...env, gain: gain * 0.8, detune: 4 });
          s.tone(dest, t, { type: 'sine', f: f * 2, ...env, gain: gain * 0.3, detune: -4 });
          break;
        case 'organ':
          [1, 2, 3, 4].forEach((h, i) => s.tone(dest, t, { type: 'sine', f: f * h, ...env, a: 0.12, gain: gain * [0.7, 0.4, 0.25, 0.12][i] }));
          break;
        case 'choir':
          s.tone(choir, t, { type: 'sawtooth', f, ...env, gain: gain * 0.9, spread: [-9, 9], vibrato: [4.5, 8] });
          break;
      }
    }
  }

  bass(type: BassType, dest: AudioNode, t: number, midi: number, dur: number, gain: number): void {
    const s = this.s, f = midiToHz(midi);
    const e = { a: 0.006, d: 0.12, s: 0.75, hold: Math.max(0, dur - 0.14), r: 0.08 };
    switch (type) {
      case 'pick': s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.55, lp: 1400, lp1: 260, q: 2 }); s.tone(dest, t, { type: 'sine', f, ...e, gain: gain * 0.7 }); break;
      case 'tri': s.tone(dest, t, { type: 'triangle', f, ...e, gain }); s.tone(dest, t, { type: 'sine', f: f / 2, ...e, gain: gain * 0.5 }); break;
      case 'pulse': s.tone(dest, t, { type: s.pulse(0.5), f, ...e, gain: gain * 0.8, lp: 900 }); break;
      case 'sub': s.tone(dest, t, { type: 'sine', f, ...e, a: 0.04, gain: gain * 1.2 }); break;
      case 'saw': s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.7, lp: 700, lp1: 300, q: 4 }); s.tone(dest, t, { type: 'sine', f: f / 2, ...e, gain: gain * 0.36 }); break;
    }
  }

  drum(kind: DrumHit, dest: AudioNode, t: number, gain: number): void {
    const s = this.s;
    switch (kind) {
      case 'kick': s.tone(dest, t, { type: 'sine', f: 140, f1: 44, glide: 0.11, a: 0.002, d: 0.22, gain: gain * 0.9 }); s.burst(dest, t, { type: 'lowpass', f: 1200, a: 0.001, d: 0.02, gain: gain * 0.2 }); break;
      case 'snare': s.burst(dest, t, { type: 'bandpass', f: 1900, q: 0.7, a: 0.001, d: 0.14, gain: gain * 0.4 }); s.tone(dest, t, { type: 'triangle', f: 200, f1: 150, a: 0.001, d: 0.07, gain: gain * 0.3 }); break;
      case 'hat': s.burst(dest, t, { type: 'highpass', f: 7500, q: 0.6, a: 0.001, d: 0.028, gain: gain * 0.16 }); break;
      case 'open': s.burst(dest, t, { type: 'highpass', f: 7000, q: 0.6, a: 0.001, d: 0.14, gain: gain * 0.12 }); break;
      case 'perc': s.burst(dest, t, { type: 'bandpass', f: 4200, q: 1.8, a: 0.001, d: 0.05, gain: gain * 0.18 }); break;
      case 'tom': s.tone(dest, t, { type: 'sine', f: 170, f1: 95, a: 0.002, d: 0.24, gain: gain * 0.5 }); break;
      case 'timp': s.tone(dest, t, { type: 'sine', f: 98, f1: 88, a: 0.003, d: 0.7, gain: gain * 0.7 }); s.burst(dest, t, { type: 'lowpass', f: 400, a: 0.002, d: 0.08, gain: gain * 0.25 }); break;
      case 'shaker': s.burst(dest, t, { type: 'highpass', f: 5200, q: 0.8, a: 0.008, d: 0.05, gain: gain * 0.12 }); break;
      case 'clap': for (const o of [0, 0.011, 0.023]) s.burst(dest, t + o, { type: 'bandpass', f: 1400, q: 1.1, a: 0.001, d: o === 0.023 ? 0.12 : 0.02, gain: gain * 0.28 }); break;
      case 'tick': s.burst(dest, t, { type: 'bandpass', f: 3600, q: 7, a: 0.001, d: 0.022, gain: gain * 0.75 }); s.tone(dest, t, { type: 'sine', f: 2350, a: 0.001, d: 0.014, gain: gain * 0.09 }); break;
      case 'tock': s.burst(dest, t, { type: 'bandpass', f: 1900, q: 7, a: 0.001, d: 0.028, gain: gain * 0.75 }); s.tone(dest, t, { type: 'sine', f: 1420, a: 0.001, d: 0.018, gain: gain * 0.09 }); break;
      case 'clank':
        s.burst(dest, t, { type: 'bandpass', f: 2700, q: 2, a: 0.001, d: 0.03, gain: gain * 0.25 });
        [617, 1043, 1711].forEach((f, i) => s.tone(dest, t, { type: 'triangle', f, a: 0.001, d: 0.13 - i * 0.03, gain: gain * [0.13, 0.1, 0.07][i] }));
        break;
      case 'wood': s.tone(dest, t, { type: 'sine', f: 940, f1: 820, a: 0.001, d: 0.05, gain: gain * 0.3 }); s.burst(dest, t, { type: 'bandpass', f: 1800, q: 3, a: 0.001, d: 0.012, gain: gain * 0.25 }); break;
      case 'taiko':
        s.tone(dest, t, { type: 'sine', f: 118, f1: 62, glide: 0.1, a: 0.002, d: 0.26, gain: gain * 0.5 });
        s.burst(dest, t, { type: 'lowpass', f: 900, f1: 200, a: 0.001, d: 0.07, gain: gain * 0.4 });
        break;
      case 'crash': s.burst(dest, t, { type: 'highpass', f: 4200, q: 0.5, a: 0.002, d: 1.3, gain: gain * 0.16 }); s.burst(dest, t, { type: 'bandpass', f: 3100, q: 0.8, a: 0.002, d: 0.5, gain: gain * 0.1 }); break;
      case 'frame': s.tone(dest, t, { type: 'sine', f: 220, f1: 160, a: 0.002, d: 0.12, gain: gain * 0.35 }); s.burst(dest, t, { type: 'bandpass', f: 900, q: 1.5, a: 0.001, d: 0.05, gain: gain * 0.15 }); break;
    }
  }
}


// ============================================================================ player
export class ThemePlayer {
  readonly out: GainNode;
  next = 0;
  private step = 0;      // step within the current bar
  private barIdx = 0;    // index into `bars`
  private bars: Bar[] = [];
  private loopFrom = 0;
  private alive = true;
  private sendGain: GainNode;
  private leadBus: GainNode;
  /** Per-song loudness trim, so every map plays equally loud. Fades happen on `out`. */
  private trim: GainNode;

  constructor(private s: Synth, private band: Band, readonly theme: Song, bus: AudioNode, reverb: AudioNode, readonly key: string) {
    this.out = s.gain(0);
    this.out.connect(bus);
    this.sendGain = s.gain(theme.reverb);
    this.out.connect(this.sendGain).connect(reverb);
    this.trim = s.gain(theme.trim ?? 1);
    this.trim.connect(this.out);
    // the melody sits slightly right, the accompaniment slightly left, for a clearer mix
    this.leadBus = s.gain(1);
    const pan = s.ac.createStereoPanner(); pan.pan.value = 0.12;
    this.leadBus.connect(pan).connect(this.trim);
    if (theme.intro) this.bars.push(...compilePart(theme, theme.intro));
    this.loopFrom = this.bars.length;
    for (const k of theme.form) this.bars.push(...compilePart(theme, k));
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

  private chordAt(bar: Bar, st: number): ChordEv {
    let c = bar.chords[0];
    for (const ch of bar.chords) if (ch.at <= st) c = ch;
    return c;
  }

  private comp(style: Comp, bar: Bar, st: number, t: number, sd: number, barNo: number): void {
    const th = this.theme, band = this.band, out = this.trim, S = th.meter * 4;
    const c = this.chordAt(bar, st);
    const isNewChord = bar.chords.some((ch) => ch.at === st);
    const root = bassNote(c.bass), fifth = bassNote((c.root + 7) % 12) + (bassNote((c.root + 7) % 12) < root ? 12 : 0);
    const stab = voice(c.tones, 55), g = th.compGain;
    const bassHit = (n: number, len: number, acc = 1) => band.bass(th.bass, out, t, n, sd * len * 0.85, th.bassGain * acc);
    const stabHit = (len: number, acc = 1, notes = stab) => { for (const n of notes) band.note(th.compInst, out, t, n, sd * len * 0.8, g * acc); };
    switch (style) {
      case 'bounce':
        if (st === 0 || (isNewChord && st % 4 === 0)) bassHit(root, 3);
        else if (st === 8) bassHit(fifth, 3, 0.85);
        if (st === 4 || st === 12) stabHit(2);
        if (st === 14 && barNo % 2 === 1) stabHit(1, 0.6);
        break;
      case 'waltz':
        if (st === 0) bassHit(barNo % 2 && c.bass === c.root ? fifth : root, 4);
        if (st === 4 || st === 8) stabHit(2, st === 4 ? 1 : 0.8);
        break;
      case 'march':
        if (st % 4 === 0) bassHit(st % 8 === 0 ? root : fifth, 3, st === 0 ? 1 : 0.8);
        if (st === 0 || st === 8) stabHit(5, st === 0 ? 1 : 0.85);
        if (st === 14) stabHit(1, 0.6);
        break;
      case 'gallop': {
        if (st % 2 === 0) bassHit(st % 8 === 6 ? root + 12 : root, 2, st % 4 === 0 ? 1 : 0.7);
        if (st === 0 || st === 6 || st === 12) stabHit(2, st === 0 ? 1 : 0.8);
        break;
      }
      case 'pulse8':
        if (st % 2 === 0) bassHit(st === 10 ? fifth : root, 2, st % 4 === 0 ? 1 : 0.65);
        if (st === 0 || st === 6 || st === 10) stabHit(2, st === 0 ? 1 : 0.75);
        break;
      case 'block':
        if (st === 0 || (isNewChord && st % 4 === 0)) bassHit(root, 8);
        if (st % 4 === 0) stabHit(3, st === 0 ? 1 : 0.7);
        break;
      case 'alberti': {
        if (st === 0 || (isNewChord && st % 4 === 0)) bassHit(root, st === 0 && bar.chords.length === 1 ? S : 8);
        if (st % 2 === 0) {
          const v = voice(c.tones.slice(0, 3), 55); const order = [0, 2, 1, 2];
          band.note(th.compInst, out, t, v[order[(st / 2) % 4]], sd * 2, g * (st % 4 === 0 ? 1 : 0.7));
        }
        break;
      }
      case 'folk': {
        // finger-picked guitar: thumb on the beat, fingers answer between
        if (st === 0 || (isNewChord && st % 4 === 0)) bassHit(root, 6);
        else if (st === 8) bassHit(fifth, 6, 0.8);
        if (st % 2 === 0) {
          const v = voice(c.tones.slice(0, 3), 55), i = [0, 2, 1, 2, 0, 2, 1, 2][st / 2];
          band.note(th.compInst, out, t, v[i], sd * 3, g * (st % 8 === 0 ? 1 : st % 4 === 2 ? 0.7 : 0.85));
        }
        break;
      }
      case 'jig':
        // 6/8: two big beats, the chord lifting before each one
        if (st === 0) bassHit(root, 5);
        else if (st === 6) bassHit(c.bass === c.root ? fifth : root, 5, 0.85);
        if (st === 4 || st === 10) stabHit(2, st === 4 ? 1 : 0.85);
        break;
      case 'island':
        if (st === 0 || st === 6 || st === 12) bassHit(st === 6 ? fifth : root, st === 12 ? 4 : 5, st === 0 ? 1 : 0.8);
        if (st === 4 || st === 10 || st === 14) stabHit(2, st === 4 ? 1 : 0.75);
        break;
      case 'drive': {
        // sixteenth-note string ostinato over a galloping bass
        if (st === 0 || st === 6 || st === 8 || st === 14) bassHit(root, st === 0 || st === 8 ? 5 : 2, st === 0 ? 1 : 0.75);
        const v = voice(c.tones.slice(0, 3), 55), i = [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 1, 2, 1][st];
        band.note(th.compInst, out, t, v[i], sd, g * (st % 4 === 0 ? 1 : 0.62));
        break;
      }
      case 'clock': {
        // interlocking gears: a syncopated bass wheel against an even eighth-note wheel
        if (st === 0 || st === 6 || st === 10) bassHit(st === 10 ? fifth : root, 2, st === 0 ? 1 : 0.8);
        if (st % 2 === 0) {
          const v = voice(c.tones.slice(0, 3), 60);
          band.note(th.compInst, out, t, v[[0, 1, 2, 1, 0, 2, 1, 2][st / 2]], sd * 1.4, g * (st % 4 === 0 ? 1 : 0.72));
        }
        break;
      }
      case 'masque': {
        // battle waltz: heavy one, full chords on two and three, a plucked figure running between
        if (st === 0) bassHit(root, 5); else if (st === 8) bassHit(root + (root < 46 ? 12 : 0), 3, 0.7);
        if (st === 4 || st === 8) stabHit(2, st === 4 ? 1 : 0.85);
        else if (st % 2 === 0) band.note(th.compInst, out, t, stab[(st / 2) % stab.length] + 12, sd * 2, g * 0.6);
        break;
      }
      case 'arp16': {
        if (st === 0 || (isNewChord && st % 4 === 0)) bassHit(root, isNewChord && bar.chords.length > 1 ? 8 : S);
        const v = voice(c.tones, 60), wave = [...v, ...v.map((n) => n + 12)], span = wave.length * 2 - 2, i = st % span;
        band.note(th.compInst, out, t, wave[i < wave.length ? i : span - i], sd * 2, g * (st % 4 === 0 ? 1 : 0.68));
        break;
      }
      case 'arp8': {
        if (st === 0) bassHit(root, S);
        if (st % 2 === 0) {
          const v = voice(c.tones, 55), up = [...v, v[0] + 12, v[1] + 12];
          const i = (st / 2) % (up.length * 2 - 2), idx = i < up.length ? i : up.length * 2 - 2 - i;
          band.note(th.compInst, out, t, up[idx], sd * 2, g * 0.9);
        }
        break;
      }
    }
  }

  private drums(bar: Bar, st: number, t: number, barNo: number, fill: boolean): void {
    const th = this.theme;
    if (!th.kit || bar.drums === 0) return;
    const kit = KITS[th.kit], g = th.drumGain * (bar.drums === 1 ? 0.75 : 1);
    for (const hit of Object.keys(kit) as (DrumHit | 'light')[]) {
      if (hit === 'light') continue;
      if (bar.drums === 1 && !kit.light.includes(hit)) continue;
      const row = kit[hit]!;
      if (row[st] === 'x') {
        const acc = st % 4 === 0 ? 1 : 0.75;
        const kind: DrumHit = hit === 'hat' && fill && st === row.length - 2 ? 'open' : hit;
        this.band.drum(kind, this.trim, t + (hit === 'hat' || hit === 'shaker' ? (Math.random() - 0.5) * 0.004 : 0), g * acc);
      }
    }
    // a short tom/snare fill leading into each new phrase
    if (fill && bar.drums === 2 && st >= th.meter * 4 - 4 && st % 2 === 0) this.band.drum(th.fill ?? (th.bpm >= 130 ? 'snare' : 'tom'), this.trim, t, g * 0.55);
    if (th.crash && bar.drums === 2 && st === 0 && (barNo - this.loopFrom) % 8 === 0) this.band.drum('crash', this.trim, t, g);
  }

  /** Schedule everything up to `until` (AudioContext time). */
  schedule(until: number): void {
    const th = this.theme, band = this.band, S = th.meter * 4;
    while (this.next < until && this.alive) {
      const t = this.next, st = this.step, sd = this.stepDur;
      const bar = this.bars[this.barIdx];
      const barNo = this.barIdx;
      // fill on the last bar of every 8-bar phrase (and before the loop restarts)
      const fill = (this.barIdx - this.loopFrom) % 8 === 7 || this.barIdx === this.bars.length - 1;
      // melody
      for (const n of bar.notes) if (n.at === st) {
        const len = sd * n.len * (n.len <= 2 ? 0.8 : 0.92);
        const accent = st % (th.pulse ?? 4) === 0 ? 1 : 0.88;
        bar.lead.forEach((inst, i) => {
          const gain = th.leadGain * 1.2 * accent * (i === 0 ? 1 : 0.55);
          band.note(inst, this.leadBus, t, n.midi, len, gain);
          if (bar.octave && i === 0) band.note(inst, this.leadBus, t, n.midi + 12, len, gain * 0.45);
        });
        // a second voice under the longer notes only, so quick runs stay light
        const low = bar.harmony && n.len >= 4 ? harmonyBelow(this.chordAt(bar, st), n.midi) : null;
        if (low !== null) band.note(bar.harmony!, this.trim, t, low, len, th.leadGain * 0.55 * accent);
      }
      for (const n of bar.counter) if (n.at === st) band.note(th.counterInst ?? 'strings', this.trim, t, n.midi, sd * n.len * 0.95, th.leadGain * 0.6);
      if (th.pad) for (const [i, ch] of bar.chords.entries()) if (ch.at === st) {
        const end = bar.chords[i + 1]?.at ?? S;
        band.pad(th.pad, this.trim, t, voice(ch.tones.slice(0, 3), 55), sd * (end - st), th.padGain ?? 0.02, 1100);
      }
      this.comp(bar.comp, bar, st, t, sd, barNo);
      this.drums(bar, st, t, barNo, fill);
      // advance; swing delays the off-beat eighth
      const sw = (th.swing ?? 0) * sd * 2;
      this.next += st % 4 === 1 ? sd + sw : st % 4 === 2 ? sd - sw : sd;
      this.step++;
      if (this.step >= S) {
        this.step = 0;
        this.barIdx++;
        if (this.barIdx >= this.bars.length) this.barIdx = this.loopFrom;
      }
    }
  }
}
