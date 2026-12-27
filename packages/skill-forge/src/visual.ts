// ============================================================================
// SkillVisual: colours from the genome palette blended with the element,
// plus particle + sfx choice. Pure style — never touches power.
// ============================================================================
import type { Element, EffectComponent, Palette, SkillVisual } from '@fate/shared';

export const ELEMENT_COLORS: Record<Element, { main: string; light: string; glow: string }> = {
  none: { main: '#d8d4cc', light: '#ffffff', glow: '#fff3d6' },
  fire: { main: '#ff6a2b', light: '#ffc061', glow: '#ffd27a' },
  water: { main: '#2f9cf0', light: '#9be3ff', glow: '#7fd6ff' },
  earth: { main: '#a2723a', light: '#e0bf84', glow: '#f2d49a' },
  wind: { main: '#7fe8b8', light: '#e6fff4', glow: '#c8ffe8' },
  lightning: { main: '#ffd93b', light: '#fff7b0', glow: '#fff27a' },
  ice: { main: '#7fd8ff', light: '#effcff', glow: '#bff0ff' },
  light: { main: '#ffe98a', light: '#ffffff', glow: '#fff6c8' },
  dark: { main: '#6a3aa8', light: '#b48cff', glow: '#9a5cff' },
  nature: { main: '#4fbf5f', light: '#c2f59e', glow: '#a8ff8a' },
  void: { main: '#7a2cff', light: '#d0a8ff', glow: '#b067ff' },
  metal: { main: '#aab8c4', light: '#f0f5f8', glow: '#dfe9f0' },
  spirit: { main: '#9fb0ff', light: '#eef0ff', glow: '#c7d0ff' },
};

const ELEMENT_PARTICLE: Record<Element, SkillVisual['particle']> = {
  none: 'motes', fire: 'embers', water: 'drops', earth: 'bits', wind: 'motes', lightning: 'sparks', ice: 'snow',
  light: 'stars', dark: 'smoke', nature: 'leaves', void: 'smoke', metal: 'sparks', spirit: 'motes',
};

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [200, 200, 200];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}
/** Lift dark palette colours so effects always read on a dark night map. */
function ensureBright(hex: string, min = 110): string {
  const [r, g, b] = hexToRgb(hex);
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  return l >= min ? hex : mix(hex, '#ffffff', Math.min(0.7, (min - l) / 255 + 0.15));
}

const SFX_WORDS: [RegExp, SkillVisual['sfx']][] = [
  [/\b(kick|kicks|kicked|volley|header|dribbl\w*|goal)\b/, 'kick'],
  [/\b(roar\w*|howl\w*|growl\w*|beast|dragon|wolf|bear|lion|tiger|bellow\w*)\b/, 'roar'],
  [/\b(grow\w*|plant\w*|tree\w*|vine\w*|seed\w*|bloom\w*|sprout\w*|root\w*|sapling\w*|flower\w*)\b/, 'grow'],
  [/\b(sizzl\w*|fry\w*|pan|flamb\w*|cook\w*|sear\w*|grill\w*|burn\w*|lava)\b/, 'sizzle'],
  [/\b(lightning|thunder\w*|zap\w*|shock\w*|laser\w*|beam\w*|electric\w*|volt\w*|glitch\w*|spark\w*)\b/, 'zap'],
  [/\b(explo\w*|boom|bomb\w*|blast\w*|meteor\w*|nova|erupt\w*|dynamite|detonat\w*)\b/, 'boom'],
  [/\b(splash\w*|wave\w*|water|tide\w*|bubble\w*|rain|geyser|whirlpool|ink)\b/, 'splash'],
  [/\b(peel\w*|banana\w*|pop\w*|candy|cork|balloon\w*|confetti|cards?|coin\w*)\b/, 'pop'],
  [/\b(holy|halo\w*|chime\w*|bell\w*|music|note\w*|song\w*|star\w*|heal\w*|bless\w*|choir|harp|light)\b/, 'chime'],
  [/\b(slash\w*|blade\w*|sword\w*|cut\w*|claw\w*|scythe\w*|katana|shuriken\w*|slice\w*)\b/, 'slash'],
  [/\b(punch\w*|smash\w*|slam\w*|stomp\w*|rock\w*|boulder\w*|quake\w*|anchor\w*|hammer\w*|crush\w*|wall\w*)\b/, 'thud'],
];

const TYPE_SFX: Record<EffectComponent['type'], SkillVisual['sfx']> = {
  spell: 'whoosh', projectile: 'whoosh', melee: 'slash', zone: 'boom', summon: 'grow', dash: 'whoosh',
  buff: 'chime', heal: 'chime', transform: 'roar', terrain: 'thud',
};

export function pickSfx(text: string, comps: EffectComponent[]): SkillVisual['sfx'] {
  for (const [re, s] of SFX_WORDS) if (re.test(text)) return s;
  return TYPE_SFX[comps[0]?.type ?? 'projectile'];
}

const PARTICLE_WORDS: [RegExp, SkillVisual['particle']][] = [
  [/\b(petal\w*|love|heart\w*|rose\w*|blossom\w*|sakura|cupid|flower\w*)\b/, 'petals'],
  [/\b(confetti|party|clown\w*|jester|candy|prank\w*|cheer\w*|celebrat\w*|joke\w*)\b/, 'confetti'],
  [/\b(glitch\w*|pixel\w*|bit|bits|code|digital|error|matrix|byte\w*)\b/, 'bits'],
  [/\b(star\w*|cosmic|galax\w*|comet\w*|nova|constellation\w*)\b/, 'stars'],
  [/\b(leaf|leaves|tree\w*|grove|forest)\b/, 'leaves'],
  [/\b(smoke|shadow\w*|fog|ash)\b/, 'smoke'],
];

export function pickParticle(text: string, element: Element): SkillVisual['particle'] {
  for (const [re, p] of PARTICLE_WORDS) if (re.test(text)) return p;
  return ELEMENT_PARTICLE[element];
}

export function skillVisual(palette: Palette, element: Element, text: string, comps: EffectComponent[], override?: Partial<SkillVisual>): SkillVisual {
  const el = ELEMENT_COLORS[element];
  // The element owns the hue (readability: fire looks like fire); the palette personalises it.
  const primary = element === 'none' ? palette.primary : mix(el.main, palette.primary, 0.22);
  const secondary = element === 'none' ? palette.accent : mix(el.light, palette.accent, 0.3);
  const glow = element === 'none' ? palette.glow : mix(el.glow, palette.glow, 0.3);
  return {
    primary: ensureBright(primary),
    secondary: ensureBright(secondary, 120),
    glow: ensureBright(glow, 150),
    particle: override?.particle ?? pickParticle(text, element),
    sfx: override?.sfx ?? pickSfx(text, comps),
  };
}
