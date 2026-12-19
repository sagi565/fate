// Background music player. Plays the composed songs in ./songs.ts: a written melody over chord
// changes with a rhythmic accompaniment (bass + chord stabs) and drums, in A/B song form. Songs
// loop seamlessly and crossfade when the map changes. Everything is synthesized with WebAudio.
import { Synth, midiToHz } from './synth';
import { hash32 } from '@fate/shared';
import { SONGS, type BassType, type Comp, type DrumKit, type Song } from './songs';

export type Inst =
  | 'pluck' | 'bell' | 'marimba' | 'ep' | 'pulse' | 'flute' | 'saw' | 'kalimba'
  | 'piano' | 'glock' | 'musicbox' | 'harp' | 'pizz' | 'strings' | 'brass' | 'oboe';
export type Pad = 'warm' | 'glass' | 'organ' | 'choir' | 'none';
export type DrumHit = 'kick' | 'snare' | 'hat' | 'open' | 'perc' | 'tom' | 'timp' | 'shaker' | 'clap' | 'frame';

export type Theme = Song;
export const THEMES: Record<string, Song> = SONGS;

export function themeFor(key: string): Song {
  const k = key.toLowerCase();
  if (k === 'title' || k === 'menu') return SONGS.title;
  if (k.startsWith('event:')) {
    // every event template gets its own key and tempo, deterministically
    const h = hash32(k);
    return { ...SONGS.event, name: `Event ${k.slice(6)}`, transpose: (h % 7) - 3, bpm: 116 + ((h >>> 8) % 16) };
  }
  if (k.includes('boss')) return SONGS.boss;
  if (k.includes('court') || k.includes('sovereign') || k.includes('throne')) return SONGS.sovereign;
  if (k.includes('spire')) return SONGS.spire;
  if (k.includes('pvp') || k.includes('arena') || k.includes('war')) return SONGS.battle;
  if (k.startsWith('town')) return SONGS.town;
  for (const b of ['meadow', 'lowlands', 'forest', 'desert', 'snow', 'volcano', 'ruins', 'abyss', 'sky', 'city'] as const) {
    if (k.includes(b)) return b === 'lowlands' ? SONGS.meadow : SONGS[b];
  }
  const list = [SONGS.meadow, SONGS.forest, SONGS.sky, SONGS.ruins];
  return list[hash32(k) % list.length];
}

// ============================================================================ notation parsing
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
export interface Bar { chords: ChordEv[]; notes: NoteEv[]; drums: 0 | 1 | 2; octave: boolean }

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
  const notes = parseMelody(part.mel);
  const total = part.mel.split(/\s+/).reduce((n, tok) => { const m = /:(\d+)$/.exec(tok); return n + (m ? Number(m[1]) : 0); }, 0);
  if (total !== chordBars.length * S) throw new Error(`${song.name}/${key}: melody is ${total} steps, chords need ${chordBars.length * S}`);
  // bar lines in the melody must agree with the meter
  const melBars = part.mel.split('|');
  if (melBars.length > 1) melBars.forEach((b, i) => {
    const n = b.trim().split(/\s+/).filter(Boolean).reduce((s, tok) => s + Number(tok.split(':')[1]), 0);
    if (n !== S) throw new Error(`${song.name}/${key}: bar ${i + 1} has ${n} steps, expected ${S}`);
  });
  return chordBars.map((syms, i) => {
    const step = S / syms.length;
    const chords = syms.map((sym, j) => {
      const c = parseChord(sym);
      return { at: Math.round(j * step), root: (c.root + tr + 12) % 12, bass: (c.bass + tr + 12) % 12, tones: c.ivs.map((iv) => (c.root + iv + tr + 120) % 12 + (iv >= 12 ? 12 : 0)) };
    });
    const lo = i * S, hi = lo + S;
    const ns = notes.filter((n) => n.at >= lo && n.at < hi).map((n) => ({ at: n.at - lo, midi: n.midi + tr, len: n.len }));
    return { chords, notes: ns, drums: part.drums ?? (key === song.intro ? 0 : 2), octave: !!part.octave };
  });
}

/** Voice a chord's pitch classes into a MIDI range, closest-packed above `floor`. */
function voice(tones: number[], floor: number): number[] {
  return tones.map((pc) => { let m = floor + ((pc % 12) - (floor % 12) + 12) % 12; if (pc >= 12) m += 12; return m; }).sort((a, b) => a - b);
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
        for (const d of [-8, 8]) s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.42, lp: 2600, detune: d + dt, vibrato: [5.2, 12, 0.22] });
        s.tone(dest, t, { type: 'triangle', f: f / 2, ...e, gain: gain * 0.2 });
        break;
      }
      case 'brass': {
        const e = { a: 0.03, d: 0.18, s: 0.75, hold: Math.max(0, dur - 0.2), r: 0.12 };
        for (const d of [-6, 6]) s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.5, lp: 3400, lp1: 1300, q: 1.2, detune: d + dt, vibrato: [5, 8, 0.3] });
        s.tone(dest, t, { type: 'sine', f, ...e, gain: gain * 0.35 });
        break;
      }
      case 'oboe':
        s.tone(dest, t, { type: s.pulse(0.18), f, a: 0.025, d: 0.12, s: 0.8, hold: Math.max(0, dur - 0.14), r: 0.1, gain: gain * 0.75, lp: 2800, vibrato: [5.3, 14, 0.2], detune: dt });
        s.tone(dest, t, { type: 'sine', f, a: 0.025, d: 0.12, s: 0.8, hold: Math.max(0, dur - 0.14), r: 0.1, gain: gain * 0.35 });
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

  bass(type: BassType, dest: AudioNode, t: number, midi: number, dur: number, gain: number): void {
    const s = this.s, f = midiToHz(midi);
    const e = { a: 0.006, d: 0.12, s: 0.75, hold: Math.max(0, dur - 0.14), r: 0.08 };
    switch (type) {
      case 'pick': s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.55, lp: 1400, lp1: 260, q: 2 }); s.tone(dest, t, { type: 'sine', f, ...e, gain: gain * 0.7 }); break;
      case 'tri': s.tone(dest, t, { type: 'triangle', f, ...e, gain }); s.tone(dest, t, { type: 'sine', f: f / 2, ...e, gain: gain * 0.5 }); break;
      case 'pulse': s.tone(dest, t, { type: s.pulse(0.5), f, ...e, gain: gain * 0.8, lp: 900 }); break;
      case 'sub': s.tone(dest, t, { type: 'sine', f, ...e, a: 0.04, gain: gain * 1.2 }); break;
      case 'saw': s.tone(dest, t, { type: 'sawtooth', f, ...e, gain: gain * 0.7, lp: 700, lp1: 300, q: 4 }); s.tone(dest, t, { type: 'sine', f: f / 2, ...e, gain: gain * 0.6 }); break;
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

  constructor(private s: Synth, private band: Band, readonly theme: Song, bus: AudioNode, reverb: AudioNode, readonly key: string) {
    this.out = s.gain(0);
    this.out.connect(bus);
    this.sendGain = s.gain(theme.reverb);
    this.out.connect(this.sendGain).connect(reverb);
    // the melody sits slightly right, the accompaniment slightly left, for a clearer mix
    this.leadBus = s.gain(1);
    const pan = s.ac.createStereoPanner(); pan.pan.value = 0.12;
    this.leadBus.connect(pan).connect(this.out);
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
    const th = this.theme, band = this.band, out = this.out, S = th.meter * 4;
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
        if (st === 0) bassHit(barNo % 2 ? fifth : root, 4);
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
        this.band.drum(kind, this.out, t + (hit === 'hat' || hit === 'shaker' ? (Math.random() - 0.5) * 0.004 : 0), g * acc);
      }
    }
    // a short tom/snare fill leading into each new phrase
    if (fill && bar.drums === 2 && st >= th.meter * 4 - 4 && st % 2 === 0) this.band.drum(th.bpm >= 130 ? 'snare' : 'tom', this.out, t, g * 0.55);
    void barNo;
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
        const accent = st % 4 === 0 ? 1 : 0.88;
        th.lead.forEach((inst, i) => {
          const gain = th.leadGain * 1.2 * accent * (i === 0 ? 1 : 0.55);
          band.note(inst, this.leadBus, t, n.midi, len, gain);
          if (bar.octave && i === 0) band.note(inst, this.leadBus, t, n.midi + 12, len, gain * 0.45);
        });
      }
      this.comp(th.comp, bar, st, t, sd, barNo);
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
