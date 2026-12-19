// ============================================================================
// Placeholder name genome — used only when @fate/name-engine is unavailable.
// Deterministic look from a hash of the name so remote players still differ.
// Rank here is cosmetic only; real ranks always come from the server.
// ============================================================================
import type { Appearance, NameGenome, Palette } from '@fate/shared';

function hash(s: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const pick = <T,>(arr: readonly T[], h: number): T => arr[h % arr.length]!;

function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function fallbackAnalyzeName(display: string): NameGenome {
  const canonical = display.toLowerCase();
  const h = hash(canonical);
  const hue = h % 360;
  const palette: Palette = {
    primary: hsl(hue, 0.55, 0.5), secondary: hsl((hue + 200) % 360, 0.3, 0.28), accent: hsl((hue + 40) % 360, 0.8, 0.62),
    skin: pick(['#f2c9a0', '#e0ac80', '#c08860', '#8a5a3a', '#fbe0c8'], hash(canonical, 1)),
    hair: pick(['#3a2a22', '#e8d070', '#a03a2a', '#20202a', '#f0f0f0', '#5a3a8a'], hash(canonical, 2)), glow: hsl(hue, 0.9, 0.75),
  };
  const appearance: Appearance = {
    bodyType: pick(['slim', 'average', 'broad', 'small'] as const, hash(canonical, 3)),
    hairStyle: hash(canonical, 4) % 12, eyeStyle: hash(canonical, 5) % 6,
    outfit: pick(['robe', 'armor', 'jacket', 'gi', 'cloak', 'vest'] as const, hash(canonical, 6)),
    headwear: 'none', accessory: 'none', weapon: pick(['sword', 'staff', 'fists', 'bow'] as const, hash(canonical, 7)), auraStyle: 'none',
  };
  return {
    canonical, display, algoVersion: 'fallback', birthRank: 'E', rankPower: 50,
    scores: { C: 0, A: 0, P: 0, Q: 0, J: 0, words: 1, fusion: 1, score: 0 },
    conceptTier: 1, elements: ['none'], archetype: 'ordinary', tags: [], concept: 'a name yet unread',
    temperament: 'serene', palette, appearance, flags: [], seed: h.toString(16).padStart(16, '0'),
  };
}
