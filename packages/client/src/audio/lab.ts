// The measuring lab (dev only, never imported by the game): renders any song, sound, voice or
// ambience through the real mixing desk in an OfflineAudioContext and measures the result.
// Opened as /audio-lab.html and driven by scripts/audio-check.mjs.
import { AMBIENCES, AmbiencePlayer } from './ambience';
import { AMB_TRIM, SFX_TRIM, VOICE_TRIM } from './levels';
import { buildMix, type Levels, type Mix } from './mix';
import { Band, ThemePlayer } from './music';
import { RECIPES } from './sfx';
import { SONGS } from './songs';
import { Synth } from './synth';
import { SHAPES, playVoice, type CreatureAct, type Shape } from './voices';

const RATE = 44100;
/** The volume settings a new player starts with (ui/core/settings.ts). */
const VOL: Levels = { master: 0.8, music: 0.6, sfx: 0.8 };

/** One-shots start here: Chrome's compressor fades itself in during its first moments, which a running game never hears. */
const START = 0.4;

export interface Metrics {
  /** dBFS */ peak: number; rms: number;
  /** K-weighted loudness: whole render (gated), and the loudest 400 ms. */ lufs: number; momentary: number;
  dc: number; bad: number;
  /** Longest stretch below -60 dBFS inside the sound (s), and when it falls silent for good. */ gap: number; length: number;
  /** Share of energy below 150 Hz, 150 to 2000, 2000 to 6000, above 6000. */ bands: [number, number, number, number];
  centroid: number;
  /** Mean and peak number of oscillators and noise players sounding at once: the CPU cost, whatever the machine is doing. */ voices: [number, number]; ms: number;
}
const dB = (x: number) => Math.round(20 * Math.log10(Math.max(1e-9, x)) * 10) / 10;

function biquad(x: Float32Array, b: number[], a: number[]): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
/** ITU-R BS.1770 pre-filter (coefficients for 48 kHz: close enough at 44.1 for comparing sounds). */
const kWeight = (x: Float32Array) => biquad(biquad(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]), [1, -2, 1], [-1.99004745483398, 0.99007225036621]);

function spectrum(x: Float32Array): { bands: Metrics['bands']; centroid: number } {
  const n = 4096, re = new Float64Array(n), im = new Float64Array(n), pow = new Float64Array(n / 2);
  const hops = Math.min(160, Math.max(1, Math.floor(x.length / n))), stride = Math.floor(Math.max(0, x.length - n) / Math.max(1, hops - 1)) || n;
  for (let h = 0; h < hops && h * stride + n <= x.length; h++) {
    for (let i = 0; i < n; i++) { re[i] = x[h * stride + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)); im[i] = 0; }
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
          [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
        }
      }
    }
    for (let i = 0; i < n / 2; i++) pow[i] += re[i] * re[i] + im[i] * im[i];
  }
  const bands: Metrics['bands'] = [0, 0, 0, 0];
  let sum = 0, cen = 0;
  for (let i = 1; i < n / 2; i++) { const f = (i * RATE) / n; bands[f < 150 ? 0 : f < 2000 ? 1 : f < 6000 ? 2 : 3] += pow[i]; sum += pow[i]; cen += f * pow[i]; }
  return { bands: bands.map((b) => Math.round((100 * b) / (sum || 1))) as Metrics['bands'], centroid: Math.round(cen / (sum || 1)) };
}

export function measure(buf: AudioBuffer, ms = 0, spans: readonly Span[] = []): Metrics {
  const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length, mono = new Float32Array(n);
  let peak = 0, sq = 0, mean = 0, bad = 0, last = 0, quiet = 0, gap = 0, heard = false;
  for (let i = 0; i < n; i++) {
    const l = L[i], r = R[i];
    if (!Number.isFinite(l) || !Number.isFinite(r)) { bad++; continue; }
    const p = Math.max(Math.abs(l), Math.abs(r));
    mono[i] = (l + r) / 2; mean += mono[i] / n; sq += (l * l + r * r) / 2; if (p > peak) peak = p;
    if (p > 0.001) { if (heard && quiet > gap) gap = quiet; heard = true; quiet = 0; last = i; } else quiet++;
  }
  const kl = kWeight(L), kr = kWeight(R), win = Math.floor(RATE * 0.4), hop = Math.floor(RATE * 0.1), blocks: number[] = [];
  for (let s = 0; s + win <= n; s += hop) { let e = 0; for (let i = s; i < s + win; i++) e += kl[i] * kl[i] + kr[i] * kr[i]; blocks.push(e / win); }
  const lufs = (e: number) => Math.round((-0.691 + 10 * Math.log10(Math.max(1e-10, e))) * 10) / 10, avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
  const loud = blocks.filter((e) => lufs(e) > -70), gate = lufs(avg(loud)) - 10, kept = loud.filter((e) => lufs(e) > gate);
  return {
    peak: dB(peak), rms: dB(Math.sqrt(sq / n)), lufs: lufs(avg(kept)), momentary: lufs(Math.max(0, ...blocks)), dc: Math.round(mean * 1e5) / 1e5, bad,
    gap: Math.round((gap / RATE) * 100) / 100, length: Math.round((last / RATE) * 100) / 100, ...spectrum(mono), voices: crowd(spans, buf.duration), ms: Math.round(ms),
  };
}

interface Render { buf: AudioBuffer; ms: number; spans: readonly Span[] }
type Span = readonly [start: number, end: number];
/** Counts every source it starts. */
class CountingSynth extends Synth {
  readonly spans: Span[] = [];
  override osc(...a: Parameters<Synth['osc']>): OscillatorNode { this.spans.push([a[2], a[3]]); return super.osc(...a); }
  override noiseSrc(...a: Parameters<Synth['noiseSrc']>): AudioBufferSourceNode { this.spans.push([a[0], a[1]]); return super.noiseSrc(...a); }
}
function crowd(spans: readonly Span[], seconds: number): [number, number] {
  let most = 0, sum = 0;
  for (let t = 0; t < seconds; t += 0.05) { let n = 0; for (const [a, b] of spans) if (a <= t && b > t) n++; most = Math.max(most, n); sum += n; }
  return [Math.round((sum * 0.05) / seconds), most];
}

async function render(seconds: number, limited: boolean, build: (s: Synth, mix: Mix) => ((until: number) => void) | void): Promise<Render> {
  const ac = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), s = new CountingSynth(ac), t0 = performance.now();
  // like the live engine, notes are scheduled a little ahead: a graph holding the whole song at once is slow
  const schedule = build(s, buildMix(s, VOL, limited));
  if (schedule) {
    schedule(0.6);
    for (let t = 0.5; t < seconds; t += 0.5) void ac.suspend(t).then(() => { schedule(t + 0.6); return ac.resume(); });
  }
  const buf = await ac.startRendering();
  return { buf, ms: performance.now() - t0, spans: s.spans };
}

type Kind = 'song' | 'sfx' | 'voice' | 'amb';
/** `raw` measures without trims and without the limiter: the basis for computing trims. */
export async function renderItem(kind: Kind, id: string, seconds: number, raw = false): Promise<Render> {
  return render(seconds, !raw, (s, mix) => {
    const strip = (bus: AudioNode, level: number) => { const dry = s.gain(level), wet = s.gain(0.35 * level); dry.connect(bus); wet.connect(mix.sfxWet); return { dry, wet }; };
    if (kind === 'song') {
      const song = SONGS[id], p = new ThemePlayer(s, new Band(s), raw ? { ...song, trim: 1 } : song, mix.musicBus, mix.reverbIn, id);
      p.out.gain.value = 1;
      return (until) => p.schedule(until);
    } else if (kind === 'sfx') RECIPES[id](s, strip(mix.sfxBus, raw ? 1 : SFX_TRIM[id] ?? 1), START, 1);
    else if (kind === 'voice') {
      const [shape, act, boss] = id.split(':');
      playVoice(s, strip(mix.voiceBus, raw ? 1 : VOICE_TRIM[id] ?? 1), START, shape as Shape, act as CreatureAct, boss ? 2.8 : 1, !!boss);
    } else {
      const a = new AmbiencePlayer(s, id as keyof typeof AMBIENCES, mix.ambBus, mix.ambWet, raw ? 1 : AMB_TRIM[id] ?? 1);
      for (const g of [a.out, a.wetOut]) g.gain.value = 1;
      return (until) => a.schedule(until);
    }
    return undefined;
  });
}

/** 16-bit stereo WAV as base64 (how renders leave the browser). */
export function wav(bufs: AudioBuffer[]): string {
  const n = bufs.reduce((a, b) => a + b.length, 0), out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
  let o = 44;
  for (const b of bufs) { const L = b.getChannelData(0), R = b.getChannelData(1); for (let i = 0; i < b.length; i++) { for (const c of [L, R]) { out.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 32767, true); o += 2; } } }
  const bytes = new Uint8Array(out.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const ACTS = ['hurt', 'attack', 'death'] as const;
export const ITEMS: Record<Kind, string[]> = {
  song: Object.keys(SONGS), sfx: Object.keys(RECIPES), amb: Object.keys(AMBIENCES),
  voice: SHAPES.flatMap((s) => [...ACTS.map((a) => `${s}:${a}`), ...[...ACTS, 'roar'].map((a) => `${s}:${a}:boss`)]),
};

const lab = {
  ITEMS,
  async measure(kind: Kind, id: string, seconds: number, raw: boolean): Promise<Metrics> { const r = await renderItem(kind, id, seconds, raw); return measure(r.buf, r.ms, r.spans); },
  /** Items rendered back to back into one WAV, `gain` louder than in the game (songs and effects sit low there, to leave headroom). */
  async montage(items: [Kind, string, number][], gain = 1): Promise<string> {
    const out: AudioBuffer[] = [];
    for (const [k, id, sec] of items) out.push((await renderItem(k, id, sec)).buf);
    for (const b of out) for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= gain; }
    return wav(out);
  },
};
export type AudioLab = typeof lab;
(window as unknown as { audioLab: AudioLab }).audioLab = lab;
