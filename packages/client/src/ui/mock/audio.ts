// Placeholder AudioApi for the gallery: tiny WebAudio blips so interactions have feedback.
import type { AudioApi } from '../../contracts';

export function createMockAudio(): AudioApi {
  let ac: AudioContext | null = null;
  let master = 0.5, sfxV = 0.8;
  const tone = (f: number, dur: number, type: OscillatorType = 'square', vol = 0.05, slide = 0) => {
    if (!ac) return;
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = type; o.frequency.value = f; if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), ac.currentTime + dur);
    g.gain.value = vol * master * sfxV; g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
  };
  const table: Record<string, () => void> = {
    ui_click: () => tone(880, 0.04, 'square', 0.03), ui_open: () => tone(520, 0.09, 'triangle', 0.06, 300), ui_close: () => tone(620, 0.08, 'triangle', 0.05, -250),
    error: () => tone(140, 0.15, 'sawtooth', 0.05), coin: () => { tone(1320, 0.06); setTimeout(() => tone(1760, 0.1), 60); },
    chime: () => tone(1046, 0.3, 'sine', 0.06), rank_reveal: () => tone(110, 1.2, 'sawtooth', 0.05, 330), boom: () => tone(80, 0.6, 'sawtooth', 0.08, -40),
    levelup: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'square', 0.04), i * 90)), thud: () => tone(90, 0.25, 'triangle', 0.08, -30),
  };
  return {
    unlock() { if (!ac) try { ac = new AudioContext(); } catch { /* no audio */ } },
    sfx(name, opts) { const f = table[name]; if (f) { const m = master; if (opts?.volume !== undefined) master = m * opts.volume; f(); master = m; } },
    music() { /* silent */ },
    leitmotif(g) { const base = 220 + (parseInt(g.seed.slice(0, 2), 16) % 12) * 20; [0, 4, 7, 12, 7].forEach((st, i) => setTimeout(() => tone(base * Math.pow(2, st / 12), 0.35, 'triangle', 0.05), i * 260)); },
    setVolume(kind, v) { if (kind === 'master') master = v * 0.6; if (kind === 'sfx') sfxV = v; },
  };
}
