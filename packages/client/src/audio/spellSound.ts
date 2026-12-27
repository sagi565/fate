// The sounds the AI wrote for an attack: tones and hiss that glide, tamed so that nothing pierces.
import type { SpellSound } from '@fate/shared';
import type { Synth } from './synth';

export function playSpellSound(s: Synth, mix: AudioNode, sounds: readonly SpellSound[], at: number): void {
  for (const o of sounds) {
    const t = at + o.at, a = Math.min(0.02, o.len * 0.2), wide = o.wave === 'square' || o.wave === 'sawtooth';
    // low and loud things get body, bright waves are tamed so nothing pierces
    if (o.noise < 0.95) s.tone(mix, t, { type: o.wave, f: o.from, f1: o.to, glide: o.len, a, d: o.len, gain: (1 - o.noise) * o.vol * (wide ? 0.42 : o.from < 160 ? 1.2 : 0.7), ...(wide ? { lp: Math.min(5200, Math.max(o.from, o.to) * 3 + 500) } : {}) });
    if (o.noise > 0.05) {
      const stop = t + o.len, src = s.noiseSrc(t, stop), f = s.filter('bandpass', o.from, 0.9), g = s.gain(0);
      f.frequency.setValueAtTime(Math.max(60, o.from), t); f.frequency.exponentialRampToValueAtTime(Math.max(60, o.to), stop);
      // a low band lets little of the hiss through: give back what it takes, or a deep blast is a whisper
      s.env(g.gain, t, { a, d: o.len, peak: o.noise * o.vol * 1.3 * Math.min(4.5, Math.max(1, Math.sqrt(5000 / Math.sqrt(o.from * o.to)))) });
      src.connect(f).connect(g).connect(mix);
    }
  }
}
