// The mixing desk, shared by the live engine and the offline measuring lab (lab.ts), so what is
// measured is exactly what plays:
//   sfx / voices / ambience -> sfxBus ---\
//   music -> musicBus -> tone -> duck ----> master -> limiter -> destination
//   (all send into one generated-impulse reverb that returns into master)
import type { Synth } from './synth';

export interface Levels { master: number; music: number; sfx: number }

export interface Mix {
  master: GainNode; musicBus: GainNode; musicDuck: GainNode;
  sfxBus: GainNode; sfxWet: GainNode; reverbIn: GainNode;
  /** Creatures and ambience: sub-mixes of the sfx bus, kept under the player's own sounds. */
  voiceBus: GainNode; ambBus: GainNode; ambWet: GainNode;
}

/** `limited: false` leaves the limiter out, so the lab can measure what a sound really puts in. */
export function buildMix(s: Synth, vol: Levels, limited = true): Mix {
  const ac = s.ac;
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -10; limiter.knee.value = 8; limiter.ratio.value = 6; limiter.attack.value = 0.003; limiter.release.value = 0.2;
  const master = s.gain(vol.master);
  // FM voices can leave a trace of DC: nothing below 28 Hz is meant to be heard
  const floor = s.filter('highpass', 28);
  master.connect(floor);
  // browsers add make-up gain after a compressor (+3.3 dB with these settings): take it back out, so a
  // quiet sound leaves the limiter exactly as loud as it went in
  if (limited) floor.connect(limiter).connect(s.gain(0.684)).connect(ac.destination); else floor.connect(ac.destination);
  // music: gentle top-end roll-off for a lo-fi warmth, plus a duck stage for leitmotifs and fanfares
  const musicDuck = s.gain(1), musicBus = s.gain(vol.music);
  musicBus.connect(s.filter('lowpass', 7200, 0.5)).connect(musicDuck).connect(master);
  const sfxBus = s.gain(vol.sfx);
  sfxBus.connect(master);
  const reverb = ac.createConvolver();
  reverb.buffer = s.impulse(2.6, 2.4);
  const reverbIn = s.gain(1), reverbOut = s.gain(0.55);
  reverbIn.connect(s.filter('highpass', 180)).connect(reverb).connect(reverbOut).connect(master);
  const sfxWet = s.gain(vol.sfx);
  sfxWet.connect(reverbIn);
  const voiceBus = s.gain(1), ambBus = s.gain(1), ambWet = s.gain(0.5);
  voiceBus.connect(sfxBus);
  ambBus.connect(sfxBus);
  ambWet.connect(sfxWet);
  return { master, musicBus, musicDuck, sfxBus, sfxWet, reverbIn, voiceBus, ambBus, ambWet };
}

/**
 * A bounded pool of sounding voices. When it is full a new sound only plays if it outranks the
 * least important one still ringing (which is left to finish: cutting it would click).
 */
export class VoicePool {
  private live: { end: number; pr: number }[] = [];
  constructor(private max: number) {}
  take(now: number, seconds: number, priority = 0): boolean {
    this.live = this.live.filter((v) => v.end > now);
    if (this.live.length >= this.max) {
      let low = 0;
      this.live.forEach((v, i) => { if (v.pr < this.live[low].pr) low = i; });
      if (this.live[low].pr >= priority) return false;
      this.live.splice(low, 1);
    }
    this.live.push({ end: now + seconds, pr: priority });
    return true;
  }
  get size(): number { return this.live.length; }
}
