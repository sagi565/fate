// WebAudio building blocks: shared noise, envelopes, oscillators, FM, filters, distortion, reverb.

export const midiToHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export class Synth {
  readonly noise: AudioBuffer;
  private pinkBuf: AudioBuffer | null = null;
  private brownBuf: AudioBuffer | null = null;
  private pulseWaves = new Map<number, PeriodicWave>();
  private curves = new Map<number, Float32Array>();

  constructor(readonly ac: BaseAudioContext) {
    const len = ac.sampleRate * 2;
    this.noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  /** Pink (-3 dB/oct) noise: wind, surf, breath. Built once, on first use. */
  get pink(): AudioBuffer {
    return (this.pinkBuf ??= this.colored((w, st) => {
      // Paul Kellet's economy filter
      st[0] = 0.99765 * st[0] + w * 0.099046; st[1] = 0.963 * st[1] + w * 0.2965164; st[2] = 0.57 * st[2] + w * 1.0526913;
      return (st[0] + st[1] + st[2] + w * 0.1848) * 0.22;
    }));
  }

  /** Brown (-6 dB/oct) noise: rumble, distant thunder, heavy machinery. Built once, on first use. */
  get brown(): AudioBuffer {
    return (this.brownBuf ??= this.colored((w, st) => (st[0] = (st[0] + 0.02 * w) / 1.02) * 3.4));
  }

  /** Six seconds of filtered noise whose tail is folded into its head, so the loop has no seam. */
  private colored(step: (white: number, state: number[]) => number): AudioBuffer {
    const rate = this.ac.sampleRate, len = rate * 6, fade = Math.floor(rate * 0.25), state = [0, 0, 0];
    const raw = new Float32Array(len + fade);
    for (let i = 0; i < 4000; i++) step(Math.random() * 2 - 1, state);
    for (let i = 0; i < raw.length; i++) raw[i] = step(Math.random() * 2 - 1, state);
    const buf = this.ac.createBuffer(1, len, rate), d = buf.getChannelData(0);
    let mean = 0;
    for (let i = 0; i < len; i++) {
      const k = i / fade;
      d[i] = k < 1 ? raw[i] * Math.sqrt(k) + raw[len + i] * Math.sqrt(1 - k) : raw[i];
      mean += d[i] / len;
    }
    for (let i = 0; i < len; i++) d[i] -= mean;
    return buf;
  }

  /** Pulse wave with duty cycle (0.125 / 0.25 / 0.5) — the chiptune lead. */
  pulse(duty: number): PeriodicWave {
    let w = this.pulseWaves.get(duty);
    if (!w) {
      const n = 48, re = new Float32Array(n), im = new Float32Array(n);
      for (let k = 1; k < n; k++) { re[k] = 0; im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty) * Math.pow(0.97, k); }
      w = this.ac.createPeriodicWave(re, im);
      this.pulseWaves.set(duty, w);
    }
    return w;
  }

  /** Soft-clip curve for warmth / grit. */
  curve(amount: number): Float32Array {
    let c = this.curves.get(amount);
    if (!c) {
      const n = 1024; c = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x)); }
      this.curves.set(amount, c);
    }
    return c;
  }

  gain(v = 1): GainNode { const g = this.ac.createGain(); g.gain.value = v; return g; }

  filter(type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
    const f = this.ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    // sweeps update once per 128 samples: recomputing the filter for every sample is the costliest thing a voice can do
    for (const p of [f.frequency, f.Q, f.detune, f.gain]) p.automationRate = 'k-rate';
    return f;
  }

  shaper(amount: number): WaveShaperNode {
    const w = this.ac.createWaveShaper(); w.curve = this.curve(amount) as Float32Array<ArrayBuffer>; w.oversample = '2x'; return w;
  }

  /** ADSR-ish envelope on a gain param. Returns end time. */
  env(p: AudioParam, t: number, o: { a?: number; d?: number; s?: number; r?: number; peak?: number; hold?: number }): number {
    const a = o.a ?? 0.005, d = o.d ?? 0.1, s = o.s ?? 0, r = o.r ?? 0.05, peak = o.peak ?? 1, hold = o.hold ?? 0;
    p.cancelScheduledValues(t);
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(peak, t + a);
    if (s > 0) {
      p.setTargetAtTime(peak * s, t + a, d / 3);
      p.setValueAtTime(peak * s, t + a + d + hold);
      p.setTargetAtTime(0.0001, t + a + d + hold, r / 3);
      return t + a + d + hold + r * 1.5;
    }
    p.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d + 0.02;
  }

  osc(type: OscillatorType | PeriodicWave, freq: number, t: number, stop: number): OscillatorNode {
    const o = this.ac.createOscillator();
    if (typeof type === 'string') o.type = type as OscillatorType; else o.setPeriodicWave(type);
    o.frequency.setValueAtTime(freq, t);
    o.detune.automationRate = 'k-rate'; // vibrato; frequency stays per-sample for FM
    o.start(t); o.stop(stop + 0.05);
    return o;
  }

  noiseSrc(t: number, stop: number, rate = 1): AudioBufferSourceNode {
    const s = this.ac.createBufferSource();
    s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate;
    s.start(t, Math.random() * 1.5); s.stop(stop + 0.05);
    return s;
  }

  /** Simple tone voice. */
  tone(dest: AudioNode, t: number, o: {
    type?: OscillatorType | PeriodicWave; f: number; f1?: number; glide?: number; glideExp?: boolean;
    a?: number; d?: number; s?: number; r?: number; hold?: number; gain?: number;
    lp?: number; lp1?: number; q?: number; detune?: number; spread?: readonly number[]; vibrato?: [number, number, number?]; // [rate Hz, cents, delay s]
  }): number {
    const g = this.gain(0);
    const end = this.env(g.gain, t, { a: o.a, d: o.d, s: o.s, r: o.r, hold: o.hold, peak: o.gain ?? 0.3 });
    // a detuned unison shares one filter, one envelope and one vibrato: a section for little more than one player
    const oscs = (o.spread ?? [0]).map((cents) => {
      const osc = this.osc(o.type ?? 'sine', o.f, t, end);
      osc.detune.value = (o.detune ?? 0) + cents;
      if (o.f1 !== undefined) {
        const gl = o.glide ?? (end - t);
        if (o.glideExp !== false) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + gl);
        else osc.frequency.linearRampToValueAtTime(o.f1, t + gl);
      }
      return osc;
    });
    if (o.vibrato) {
      const [rate, cents, delay = 0] = o.vibrato;
      const lfo = this.osc('sine', rate, t, end), lg = this.gain(0);
      lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(cents, t + delay + 0.15);
      lfo.connect(lg);
      for (const osc of oscs) lg.connect(osc.detune);
    }
    let out: AudioNode = g;
    if (o.lp) {
      const f = this.filter('lowpass', o.lp, o.q ?? 0.7);
      if (o.lp1 !== undefined) f.frequency.setValueAtTime(o.lp, t).exponentialRampToValueAtTime(Math.max(20, o.lp1), end);
      f.connect(g); out = f;
    }
    for (const osc of oscs) osc.connect(out);
    g.connect(dest);
    return end;
  }

  /** Filtered noise burst. */
  burst(dest: AudioNode, t: number, o: {
    type?: BiquadFilterType; f: number; f1?: number; q?: number; a?: number; d?: number; s?: number; r?: number; hold?: number; gain?: number; rate?: number;
  }): number {
    const g = this.gain(0);
    const end = this.env(g.gain, t, { a: o.a, d: o.d, s: o.s, r: o.r, hold: o.hold, peak: o.gain ?? 0.3 });
    const src = this.noiseSrc(t, end, o.rate ?? 1);
    const f = this.filter(o.type ?? 'bandpass', o.f, o.q ?? 1);
    if (o.f1 !== undefined) f.frequency.setValueAtTime(o.f, t).exponentialRampToValueAtTime(Math.max(20, o.f1), end);
    src.connect(f).connect(g).connect(dest);
    return end;
  }

  /** Two-operator FM voice: bells (ratio 3.5), e-piano (ratio 1), mallets (ratio 4). */
  fm(dest: AudioNode, t: number, o: { f: number; ratio: number; index: number; indexDecay?: number; a?: number; d?: number; s?: number; r?: number; hold?: number; gain?: number; detune?: number }): number {
    const g = this.gain(0);
    const end = this.env(g.gain, t, { a: o.a ?? 0.004, d: o.d ?? 1.2, s: o.s, r: o.r, hold: o.hold, peak: o.gain ?? 0.2 });
    const car = this.osc('sine', o.f, t, end);
    const mod = this.osc('sine', o.f * o.ratio, t, end);
    const mg = this.gain(0);
    mg.gain.setValueAtTime(o.f * o.index, t);
    mg.gain.exponentialRampToValueAtTime(Math.max(0.01, o.f * o.index * 0.08), t + (o.indexDecay ?? 0.6));
    if (o.detune) { car.detune.value = o.detune; mod.detune.value = o.detune; }
    mod.connect(mg).connect(car.frequency);
    car.connect(g).connect(dest);
    return end;
  }

  /** Generated stereo impulse response for a soft hall. */
  impulse(seconds: number, decay: number): AudioBuffer {
    const rate = this.ac.sampleRate, len = Math.floor(rate * seconds);
    const buf = this.ac.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - t * 0.4); // darker tail
        d[i] = lp * Math.pow(1 - t, decay) * (i < rate * 0.01 ? i / (rate * 0.01) : 1);
      }
    }
    return buf;
  }
}
