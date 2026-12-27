// ============================================================================
// Audio engine (T9). Implements AudioApi from ../contracts with pure WebAudio synthesis:
// no asset files. Graph:
//   action sfx, creature voices, biome ambience -> sfxBus --\
//   music themes ------------------------------> musicBus -> master -> limiter -> destination
//   (all send into a generated-impulse reverb that returns into master; see mix.ts)
// Extras beyond AudioApi: ready, currentTheme.
// ============================================================================
import type { SpellSound } from '@fate/shared';
import type { Biome, NameGenome } from '@fate/shared';
import type { AudioApi } from '../contracts';
import { Synth } from './synth';
import { RECIPES, type SfxOut } from './sfx';
import { playVoice, voiceSeconds, type CreatureAct, type Shape } from './voices';
import { AMBIENCES, AmbiencePlayer } from './ambience';
import { groundOf, type Ground } from './ground';
import { AMB_TRIM, SFX_TRIM, VOICE_TRIM } from './levels';
import { VoicePool, buildMix, type Mix } from './mix';
import { Band, ThemePlayer, themeFor } from './music';
import { playLeitmotif } from './leitmotif';

type SfxName = Parameters<AudioApi['sfx']>[0];
type VolKind = 'master' | 'music' | 'sfx';

const STORE_KEY = 'fate.audio.v1';
/** Sounds that ring longer than the usual second and a half. They also outrank the rest when voices run out. */
const SECONDS: Record<string, number> = {
  boss_down: 5.5, loot_legendary: 3.6, rank_reveal: 5, quest_done: 2.8, loot_epic: 2.4, levelup: 2.8, portal: 2.4, roar: 2.2, boom: 2.4, death: 2.2, elixir: 2.4,
};

class AudioEngine implements AudioApi {
  private ac: AudioContext | null = null;
  private s: Synth | null = null;
  private band: Band | null = null;
  private mix: Mix | null = null;
  private ground: Ground = 'dirt';
  private wantedAmb: Biome | 'port' | null = null;
  private ambs: AmbiencePlayer[] = [];
  private sfxPool = new VoicePool(18);
  private voicePool = new VoicePool(5);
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
    this.startAmbience();
  }

  private build(): void {
    this.s = new Synth(this.ac!);
    this.band = new Band(this.s);
    this.mix = buildMix(this.s, this.vol);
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
    for (const a of this.ambs) a.schedule(until);
  }

  /** World-x of the listener (camera centre) and the visible width, for stereo placement. */
  setListener(x: number, viewWidth = 640): void { this.listenerX = x; this.viewW = viewWidth; }

  /** Stereo position and distance loss of a world-x; silent (0) when it is far off screen. */
  private place(x: number | undefined): { pan: number; dist: number } {
    if (x === undefined || !Number.isFinite(x)) return { pan: 0, dist: 1 };
    const d = (x - (this.listenerX ?? x)) / (this.viewW * 0.55), far = Math.abs(d);
    return { pan: Math.max(-0.85, Math.min(0.85, d * 0.85)), dist: far > 2.4 ? 0 : far > 1 ? Math.max(0.2, 1 - (far - 1) * 0.6) : 1 };
  }

  /** One voice's channel strip: gain, pan and reverb send, taken down when the sound has rung out. */
  private strip(bus: AudioNode, level: number, pan: number, seconds: number): SfxOut {
    const s = this.s!, dry = s.gain(level), p = s.ac.createStereoPanner(), wet = s.gain(0.35 * level);
    p.pan.value = pan;
    dry.connect(p).connect(bus);
    wet.connect(this.mix!.sfxWet);
    setTimeout(() => { dry.disconnect(); p.disconnect(); wet.disconnect(); }, seconds * 1000 + 600);
    return { dry, wet };
  }

  private duck(depth: number, seconds: number): void {
    const g = this.mix!.musicDuck.gain, t = this.ac!.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(depth, t + 0.25);
    g.setValueAtTime(depth, t + Math.max(0.3, seconds - 0.6));
    g.linearRampToValueAtTime(1, t + seconds + 1.2);
  }

  sfx(request: SfxName, opts?: { x?: number; volume?: number }): void {
    if (!this.ac || !this.s || this.ac.state !== 'running') return;
    // footsteps and landings sound like the ground of the current map
    const name = request === 'step' || request === 'land' ? `${request}_${this.ground}` : request;
    const recipe = RECIPES[name];
    if (!recipe) return;
    const now = this.ac.currentTime;
    // de-duplicate bursts of the same sound (multi-hits) — keep it punchy, not phasey
    if (now - (this.lastPlayed.get(name) ?? -1) < 0.028) return;
    const { pan, dist } = this.place(opts?.x);
    const level = (opts?.volume ?? 1) * dist * (SFX_TRIM[name] ?? 1), seconds = SECONDS[name] ?? 1.4;
    if (level <= 0 || !this.sfxPool.take(now, Math.min(seconds, 1.2), request === 'step' || request === 'climb' ? 0 : name in SECONDS ? 2 : 1)) return;
    this.lastPlayed.set(name, now);
    const pitch = 1 + (Math.random() - 0.5) * 0.08;
    try { recipe(this.s, this.strip(this.mix!.sfxBus, level, pan, seconds), now + 0.005, pitch); } catch (err) { console.warn('[audio] sfx failed', name, err); }
    if (name === 'boss_down') this.duck(0.18, 3.4);
    else if (name === 'quest_done' || name === 'loot_legendary') this.duck(0.45, 1.6);
  }

  spell(sounds: readonly SpellSound[], opts?: { x?: number; volume?: number }): void {
    if (!this.ac || !this.s || this.ac.state !== 'running' || !sounds.length) return;
    const now = this.ac.currentTime, { pan, dist } = this.place(opts?.x), end = Math.max(...sounds.map((o) => o.at + o.len));
    const level = (opts?.volume ?? 1) * dist * 0.5;
    if (level <= 0 || !this.sfxPool.take(now, Math.min(end, 1.2), 1)) return;
    const s = this.s, out = this.strip(this.mix!.sfxBus, level, pan, end + 0.5), mix = s.gain(1);
    mix.connect(out.dry); mix.connect(out.wet);
    try {
      for (const o of sounds) {
        const t = now + 0.005 + o.at, a = Math.min(0.02, o.len * 0.2), wide = o.wave === 'square' || o.wave === 'sawtooth';
        // low and loud things get body, bright waves are tamed so nothing pierces
        if (o.noise < 0.95) s.tone(mix, t, { type: o.wave, f: o.from, f1: o.to, glide: o.len, a, d: o.len, gain: (1 - o.noise) * o.vol * (wide ? 0.3 : o.from < 160 ? 0.95 : 0.55), ...(wide ? { lp: Math.min(5200, Math.max(o.from, o.to) * 3 + 500) } : {}) });
        if (o.noise > 0.05) {
          const stop = t + o.len, src = s.noiseSrc(t, stop), f = s.filter('bandpass', o.from, 0.9), g = s.gain(0);
          f.frequency.setValueAtTime(Math.max(60, o.from), t); f.frequency.exponentialRampToValueAtTime(Math.max(60, o.to), stop);
          s.env(g.gain, t, { a, d: o.len, peak: o.noise * o.vol * 1.1 });
          src.connect(f).connect(g).connect(mix);
        }
      }
    } catch (err) { console.warn('[audio] spell failed', err); }
  }

  creature(shape: Shape, act: CreatureAct, opts?: { x?: number; size?: number; boss?: boolean; volume?: number }): void {
    if (!this.ac || !this.s || this.ac.state !== 'running') return;
    const now = this.ac.currentTime, boss = !!opts?.boss, key = `${shape}:${act}`;
    if (now - (this.lastPlayed.get(key) ?? -1) < (act === 'hurt' ? (boss ? 0.34 : 0.11) : 0.07)) return;
    const { pan, dist } = this.place(opts?.x);
    // the more creatures are already calling, the further back the next one stands
    const crowd = act === 'roar' ? 1 : 1 / (1 + 0.2 * this.voicePool.size);
    const level = (opts?.volume ?? 1) * dist * crowd * (VOICE_TRIM[`${key}${boss ? ':boss' : ''}`] ?? VOICE_TRIM[key] ?? 1), seconds = voiceSeconds(act, boss);
    if (level <= 0 || !this.voicePool.take(now, seconds, (boss ? 3 : 0) + (act === 'hurt' ? 0 : act === 'attack' ? 1 : 2))) return;
    this.lastPlayed.set(key, now);
    try { playVoice(this.s, this.strip(this.mix!.voiceBus, level, pan, seconds + 1), now + 0.005, shape, act, opts?.size ?? 1, boss); } catch (err) { console.warn('[audio] creature failed', key, err); }
    if (act === 'roar') this.duck(0.5, 1.8);
  }

  ambience(biome: Biome | null, opts?: { town?: boolean }): void {
    this.wantedAmb = biome === null ? null : opts?.town && biome === 'coast' ? 'port' : biome;
    if (biome) this.ground = groundOf(biome, opts?.town);
    if (this.ac) this.startAmbience();
  }

  private startAmbience(): void {
    const top = this.ambs[this.ambs.length - 1], want = this.wantedAmb;
    if (top?.running && top.key === want) return;
    for (const a of this.ambs) a.stop(2.4);
    this.ambs = [];
    if (!want || !(want in AMBIENCES)) return;
    const a = new AmbiencePlayer(this.s!, want, this.mix!.ambBus, this.mix!.ambWet, AMB_TRIM[want] ?? 1);
    a.fadeTo(1, 3);
    this.ambs.push(a);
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
    const p = new ThemePlayer(this.s, this.band, theme, this.mix!.musicBus, this.mix!.reverbIn, key);
    p.fadeTo(1, 2.8);
    this.players.push(p);
  }

  leitmotif(genome: Pick<NameGenome, 'seed' | 'temperament' | 'elements'>): void {
    if (!this.ac || !this.s || this.ac.state !== 'running') return;
    // duck the music under the motif
    this.duck(0.3, playLeitmotif(this.s, this.mix!.sfxBus, this.mix!.reverbIn, genome));
  }

  setVolume(kind: VolKind, v: number): void {
    this.vol[kind] = Math.max(0, Math.min(1, v));
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.vol)); } catch { /* ignore */ }
    if (!this.ac || !this.mix) return;
    const t = this.ac.currentTime, m = this.mix;
    const ramp = (gn: GainNode, val: number) => { gn.gain.cancelScheduledValues(t); gn.gain.setTargetAtTime(val, t, 0.05); };
    if (kind === 'master') ramp(m.master, this.vol.master);
    if (kind === 'music') ramp(m.musicBus, this.vol.music);
    if (kind === 'sfx') { ramp(m.sfxBus, this.vol.sfx); ramp(m.sfxWet, this.vol.sfx); }
  }

  getVolume(kind: VolKind): number { return this.vol[kind]; }
}

export type { AudioEngine };
export const audio = new AudioEngine();
export default audio;
