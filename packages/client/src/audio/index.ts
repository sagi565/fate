// ============================================================================
// Audio engine (T9). Implements AudioApi from ../contracts with pure WebAudio synthesis:
// no asset files. Graph:
//   sfx voices -> panner -> sfxBus --\
//   music themes -----------> musicBus -> master -> limiter -> destination
//   (both send into a generated-impulse reverb that returns into master)
// Extras beyond AudioApi: setListener(x, viewWidth), ready, currentTheme.
// ============================================================================
import type { NameGenome } from '@fate/shared';
import type { AudioApi } from '../contracts';
import { Synth } from './synth';
import { RECIPES } from './sfx';
import { Band, ThemePlayer, themeFor } from './music';
import { playLeitmotif } from './leitmotif';

type SfxName = Parameters<AudioApi['sfx']>[0];
type VolKind = 'master' | 'music' | 'sfx';

const STORE_KEY = 'fate.audio.v1';

class AudioEngine implements AudioApi {
  private ac: AudioContext | null = null;
  private s: Synth | null = null;
  private band: Band | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private musicDuck!: GainNode;
  private sfxBus!: GainNode;
  private reverb!: ConvolverNode;
  private reverbIn!: GainNode;
  private sfxWet!: GainNode;
  private vol: Record<VolKind, number> = { master: 0.8, music: 0.55, sfx: 0.8 };
  private wantedMusic: string | null = null;
  private players: ThemePlayer[] = [];
  private timer: number | null = null;
  private lastPlayed = new Map<string, number>();
  private listenerX: number | null = null;
  private viewW = 640;

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as Partial<Record<VolKind, number>> | null;
      if (saved) for (const k of ['master', 'music', 'sfx'] as const) if (typeof saved[k] === 'number') this.vol[k] = Math.max(0, Math.min(1, saved[k]!));
    } catch { /* storage unavailable */ }
    if (typeof window !== 'undefined') {
      const once = () => { this.unlock(); window.removeEventListener('pointerdown', once); window.removeEventListener('keydown', once); };
      window.addEventListener('pointerdown', once);
      window.addEventListener('keydown', once);
      document.addEventListener('visibilitychange', () => {
        if (!this.ac) return;
        if (document.hidden) void this.ac.suspend(); else void this.ac.resume();
      });
    }
  }

  get ready(): boolean { return !!this.ac && this.ac.state === 'running'; }
  get currentTheme(): string | null { const p = this.players[this.players.length - 1]; return p?.theme.name ?? null; }

  unlock(): void {
    if (!this.ac) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ac = new Ctor({ latencyHint: 'interactive' });
      this.build();
    }
    if (this.ac.state !== 'running') void this.ac.resume();
    if (this.wantedMusic && this.players.length === 0) this.startTheme(this.wantedMusic);
  }

  private build(): void {
    const ac = this.ac!;
    const s = (this.s = new Synth(ac));
    this.band = new Band(s);
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.knee.value = 8; limiter.ratio.value = 6; limiter.attack.value = 0.003; limiter.release.value = 0.2;
    this.master = s.gain(this.vol.master);
    this.master.connect(limiter).connect(ac.destination);
    // music: gentle top-end roll-off for a lo-fi warmth, plus a duck stage for leitmotifs
    const musicTone = s.filter('lowpass', 7200, 0.5);
    this.musicDuck = s.gain(1);
    this.musicBus = s.gain(this.vol.music);
    this.musicBus.connect(musicTone).connect(this.musicDuck).connect(this.master);
    this.sfxBus = s.gain(this.vol.sfx);
    this.sfxBus.connect(this.master);
    this.reverb = ac.createConvolver();
    this.reverb.buffer = s.impulse(2.6, 2.4);
    this.reverbIn = s.gain(1);
    const reverbOut = s.gain(0.55);
    this.reverbIn.connect(s.filter('highpass', 180)).connect(this.reverb).connect(reverbOut).connect(this.master);
    this.sfxWet = s.gain(this.vol.sfx);
    this.sfxWet.connect(this.reverbIn);
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  private tick(): void {
    if (!this.ac || this.ac.state !== 'running') return;
    const until = this.ac.currentTime + 0.16;
    for (const p of this.players) {
      // if the tab stalled, skip ahead instead of spraying a burst of late notes
      if (p.next < this.ac.currentTime - 0.25) p.next = this.ac.currentTime + 0.05;
      p.schedule(until);
    }
    this.players = this.players.filter((p) => p.running);
  }

  /** World-x of the listener (camera centre) and the visible width, for stereo placement. */
  setListener(x: number, viewWidth = 640): void { this.listenerX = x; this.viewW = viewWidth; }

  sfx(name: SfxName, opts?: { x?: number; volume?: number }): void {
    if (!this.ac || !this.s || this.ac.state !== 'running') return;
    const recipe = RECIPES[name];
    if (!recipe) return;
    const now = this.ac.currentTime;
    // de-duplicate bursts of the same sound (multi-hits) — keep it punchy, not phasey
    const last = this.lastPlayed.get(name) ?? -1;
    if (now - last < 0.028) return;
    this.lastPlayed.set(name, now);
    let pan = 0, dist = 1;
    if (opts?.x !== undefined && Number.isFinite(opts.x)) {
      const lx = this.listenerX ?? this.viewW / 2;
      const d = (opts.x - lx) / (this.viewW * 0.55);
      pan = Math.max(-0.85, Math.min(0.85, d));
      dist = Math.abs(d) > 1 ? Math.max(0.25, 1 - (Math.abs(d) - 1) * 0.6) : 1;
    }
    const g = this.s.gain((opts?.volume ?? 1) * dist);
    const p = this.ac.createStereoPanner(); p.pan.value = pan;
    g.connect(p).connect(this.sfxBus);
    const wet = this.s.gain(0.35 * (opts?.volume ?? 1) * dist);
    wet.connect(this.sfxWet);
    const pitch = 1 + (Math.random() - 0.5) * 0.08;
    try { recipe(this.s, { dry: g, wet }, now + 0.005, pitch); } catch (err) { console.warn('[audio] sfx failed', name, err); }
    setTimeout(() => { g.disconnect(); p.disconnect(); wet.disconnect(); }, 4000);
  }

  music(key: string | null): void {
    this.wantedMusic = key;
    if (!this.ac) return;
    const top = this.players[this.players.length - 1];
    if (key === null) { for (const p of this.players) p.stop(2); return; }
    if (top && top.key === key && top.running) return;
    this.startTheme(key);
  }

  private startTheme(key: string): void {
    if (!this.s || !this.band) return;
    for (const p of this.players) p.stop(2.2);
    const theme = themeFor(key);
    const p = new ThemePlayer(this.s, this.band, theme, this.musicBus, this.reverbIn, key);
    p.fadeTo(1, 2.8);
    this.players.push(p);
  }

  leitmotif(genome: Pick<NameGenome, 'seed' | 'temperament' | 'elements'>): void {
    if (!this.ac || !this.s || this.ac.state !== 'running') return;
    const len = playLeitmotif(this.s, this.sfxBus, this.reverbIn, genome);
    // duck the music under the motif
    const g = this.musicDuck.gain, t = this.ac.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.3, t + 0.25);
    g.setValueAtTime(0.3, t + len - 0.6);
    g.linearRampToValueAtTime(1, t + len + 1.2);
  }

  setVolume(kind: VolKind, v: number): void {
    this.vol[kind] = Math.max(0, Math.min(1, v));
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.vol)); } catch { /* ignore */ }
    if (!this.ac) return;
    const t = this.ac.currentTime;
    const ramp = (gn: GainNode, val: number) => { gn.gain.cancelScheduledValues(t); gn.gain.setTargetAtTime(val, t, 0.05); };
    if (kind === 'master') ramp(this.master, this.vol.master);
    if (kind === 'music') ramp(this.musicBus, this.vol.music);
    if (kind === 'sfx') { ramp(this.sfxBus, this.vol.sfx); ramp(this.sfxWet, this.vol.sfx); }
  }

  getVolume(kind: VolKind): number { return this.vol[kind]; }
}

export type { AudioEngine };
export const audio = new AudioEngine();
export default audio;
