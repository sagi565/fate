// resolveSkillStyle(): the presentation "signature" of a skill — how it flies (motion), what it leaves
// behind (trail), how it lands (impact), the caster's wind-up (cast) and body pose. The Skill Forge
// may fill these on SkillVisual; anything missing is derived deterministically from the skill id,
// its components, element and visual base, so two names with the same base still look different.
import type { EffectComponent, SkillDef, SkillPose, SkillVisual, VisualBase } from '@fate/shared';
import { SKILL_POSES } from '@fate/shared';

export type Motion = NonNullable<SkillVisual['motion']>;
export type Trail = NonNullable<SkillVisual['trail']>;
export type Impact = NonNullable<SkillVisual['impact']>;
export type CastFx = NonNullable<SkillVisual['cast']>;

export const MOTIONS: readonly Motion[] = ['straight', 'arc', 'wave', 'spiral', 'boomerang', 'zigzag', 'rain', 'erupt', 'orbit', 'chain', 'beam', 'stream', 'blink', 'spin'];
export const TRAILS: readonly Trail[] = ['none', 'ribbon', 'afterimage', 'sparkle', 'smoke', 'fire', 'ink', 'pixels', 'petals', 'lightning', 'frost'];
export const IMPACTS: readonly Impact[] = ['burst', 'ring', 'shatter', 'splash', 'crater', 'cross', 'pillar', 'implode', 'sparkle', 'stamp'];
export const CASTS: readonly CastFx[] = ['none', 'circle', 'glyph', 'charge', 'whirl', 'flare', 'stomp'];

export interface SkillStyle {
  motion: Motion; trail: Trail; impact: Impact; cast: CastFx; pose: SkillPose;
  /** 0..1 how strongly the variation below applies. */
  vary: number;
  /** Stable 32-bit seed of the skill. */
  seed: number;
  /** Derived jitter (already scaled by vary): hue shift in degrees, size multiplier, rotation offset (rad), tempo multiplier. */
  hue: number; scale: number; rot: number; tempo: number;
  /** Random sign used to mirror wave/spiral handedness. */
  hand: 1 | -1;
}

type SkillLike = Pick<SkillDef, 'id' | 'visual' | 'components' | 'element'> & { kind?: SkillDef['kind'] };

export function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  // final avalanche
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 16;
  return h >>> 0;
}

/** Deterministic stream of 0..1 numbers from a seed. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const isIn = <T extends string>(v: unknown, list: readonly T[]): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

const THROWN: ReadonlySet<VisualBase> = new Set(['shuriken', 'card', 'peel', 'banana', 'rock', 'coin', 'anchor', 'pan', 'food', 'book', 'crown', 'seed', 'leaf', 'feather', 'skull']);
const MAGIC: ReadonlySet<VisualBase> = new Set(['orb', 'fireball', 'bolt', 'beam', 'star', 'note', 'bubble', 'wave', 'flame', 'ring', 'cloud', 'shard']);

/**
 * Sibling offset: skills of one kit (`name:basic`, `name:j0:s1`, `name:j1:s2`...) rotate through the
 * candidate lists so two similar skills of the same character don't land on the same signature.
 */
let slotShift = 0;
function slotOf(id: string): number {
  const m = /:j(\d+):s(\d+)$/.exec(id);
  return m ? Number(m[1]) * 5 + Number(m[2]) : 0;
}

/** Weighted pick from candidates using the seeded rng (rotated by the sibling slot). */
function choose<T>(r: () => number, items: readonly (readonly [T, number])[]): T {
  let total = 0;
  for (const [, w] of items) total += w;
  let x = r() * total, i = items.length - 1;
  for (let k = 0; k < items.length; k++) { x -= items[k][1]; if (x <= 0) { i = k; break; } }
  return items[(i + slotShift) % items.length][0];
}

function mainComponent(cs: readonly EffectComponent[]): EffectComponent | undefined {
  const order: EffectComponent['type'][] = ['projectile', 'melee', 'zone', 'dash', 'summon', 'terrain', 'transform', 'heal', 'buff'];
  for (const t of order) { const c = cs.find((k) => k.type === t); if (c) return c; }
  return cs[0];
}

const ELEMENT_TRAIL: Record<string, readonly (readonly [Trail, number])[]> = {
  fire: [['fire', 5], ['smoke', 1], ['ribbon', 1]],
  water: [['ribbon', 3], ['sparkle', 1], ['frost', 0.5]],
  ice: [['frost', 5], ['sparkle', 1]],
  lightning: [['lightning', 4], ['afterimage', 2], ['pixels', 1.5], ['sparkle', 1]],
  nature: [['petals', 3], ['ribbon', 1], ['sparkle', 1]],
  dark: [['ink', 3], ['smoke', 2], ['afterimage', 1]],
  void: [['ink', 2], ['pixels', 2], ['afterimage', 1]],
  light: [['sparkle', 4], ['ribbon', 2]],
  spirit: [['sparkle', 2], ['afterimage', 2], ['ribbon', 1]],
  earth: [['smoke', 3], ['pixels', 1]],
  metal: [['afterimage', 3], ['pixels', 2], ['ribbon', 1]],
  wind: [['ribbon', 3], ['afterimage', 2], ['petals', 0.6]],
  none: [['ribbon', 3], ['afterimage', 1], ['sparkle', 1]],
};

const ELEMENT_IMPACT: Record<string, readonly (readonly [Impact, number])[]> = {
  fire: [['burst', 3], ['crater', 1.5], ['pillar', 1]],
  water: [['splash', 5], ['ring', 1]],
  ice: [['shatter', 5], ['cross', 1]],
  lightning: [['cross', 3], ['pillar', 2], ['burst', 1]],
  nature: [['sparkle', 2], ['burst', 2], ['splash', 1]],
  dark: [['implode', 4], ['stamp', 1]],
  void: [['implode', 4], ['ring', 1]],
  light: [['pillar', 3], ['cross', 2], ['sparkle', 1]],
  spirit: [['sparkle', 3], ['ring', 2], ['implode', 1]],
  earth: [['crater', 5], ['stamp', 2]],
  metal: [['cross', 3], ['shatter', 2], ['stamp', 1]],
  wind: [['ring', 4], ['burst', 1]],
  none: [['burst', 3], ['ring', 2], ['stamp', 1]],
};

const ELEMENT_CAST: Record<string, readonly (readonly [CastFx, number])[]> = {
  fire: [['flare', 3], ['charge', 2], ['circle', 1]],
  water: [['circle', 3], ['whirl', 2]],
  ice: [['glyph', 3], ['circle', 2]],
  lightning: [['charge', 4], ['flare', 1]],
  nature: [['circle', 2], ['glyph', 2], ['whirl', 1]],
  dark: [['glyph', 3], ['circle', 2], ['charge', 1]],
  void: [['circle', 3], ['charge', 2]],
  light: [['flare', 3], ['glyph', 2], ['circle', 1]],
  spirit: [['glyph', 3], ['whirl', 2]],
  earth: [['stomp', 5], ['charge', 1]],
  metal: [['stomp', 2], ['charge', 2], ['flare', 1]],
  wind: [['whirl', 5], ['charge', 1]],
  none: [['charge', 2], ['flare', 1], ['circle', 1]],
};

function defaultMotion(r: () => number, c: EffectComponent | undefined, element: string): Motion {
  if (!c) return 'straight';
  switch (c.type) {
    case 'projectile': {
      if (c.gravity > 200) return 'arc';
      if (c.visual === 'beam' || c.visual === 'bolt') return element === 'lightning' ? choose(r, [['chain', 3], ['beam', 2], ['zigzag', 2]]) : choose(r, [['beam', 3], ['stream', 1], ['straight', 1]]);
      if (c.visual === 'shuriken' || c.visual === 'ring' || c.visual === 'card' || c.visual === 'pan') return choose(r, [['spin', 3], ['boomerang', 2], ['straight', 1]]);
      if (c.visual === 'star') return choose(r, [['rain', 3], ['spiral', 2]]);
      if (c.visual === 'rock' || c.visual === 'spike' || c.visual === 'shard') return choose(r, [['erupt', 2], ['straight', 2], ['rain', 1]]);
      if (c.visual === 'note' || c.visual === 'feather' || c.visual === 'leaf') return choose(r, [['wave', 3], ['spiral', 1]]);
      if (c.visual === 'bubble' || c.visual === 'wave') return choose(r, [['wave', 3], ['stream', 1]]);
      if (c.visual === 'ball') return Math.abs(c.curve) > 0 ? 'straight' : choose(r, [['straight', 3], ['arc', 2], ['zigzag', 1], ['spiral', 1]]);
      if (c.homing > 0.2) return choose(r, [['orbit', 2], ['spiral', 2], ['wave', 1]]);
      if (c.count >= 4) return choose(r, [['rain', 2], ['stream', 2], ['straight', 1]]);
      if (element === 'lightning') return choose(r, [['zigzag', 3], ['chain', 2], ['blink', 1]]);
      if (element === 'void' || element === 'spirit') return choose(r, [['blink', 2], ['spiral', 2], ['orbit', 1]]);
      if (element === 'water') return choose(r, [['wave', 3], ['stream', 2]]);
      if (element === 'wind') return choose(r, [['spiral', 2], ['wave', 2], ['boomerang', 1]]);
      if (element === 'fire') return choose(r, [['straight', 2], ['arc', 1], ['spiral', 1]]);
      if (element === 'earth') return choose(r, [['erupt', 2], ['arc', 2]]);
      return choose(r, [['straight', 3], ['wave', 1], ['spiral', 1], ['zigzag', 1], ['orbit', 1]]);
    }
    case 'melee':
      if (c.visual === 'beam') return 'beam';
      if (c.hits >= 5) return choose(r, [['spin', 2], ['blink', 1], ['straight', 2]]);
      if (element === 'earth') return choose(r, [['erupt', 2], ['straight', 1]]);
      if (element === 'lightning') return choose(r, [['blink', 1], ['chain', 1], ['straight', 2]]);
      return choose(r, [['straight', 5], ['spin', 1], ['blink', 0.6], ['wave', 0.6]]);
    case 'zone':
      if (c.visual === 'beam' || c.visual === 'star' || c.placement === 'target') return choose(r, [['rain', 3], ['erupt', 2]]);
      if (c.visual === 'spike' || c.visual === 'rock' || c.visual === 'vine' || c.visual === 'plant') return 'erupt';
      return choose(r, [['erupt', 1], ['rain', 1], ['orbit', 1]]);
    case 'dash': return element === 'lightning' || element === 'void' ? 'blink' : choose(r, [['straight', 3], ['blink', 1], ['spin', 1]]);
    case 'summon': return choose(r, [['erupt', 2], ['rain', 1], ['orbit', 1]]);
    case 'terrain': return 'erupt';
    default: return choose(r, [['orbit', 2], ['straight', 1]]);
  }
}

function defaultPose(r: () => number, c: EffectComponent | undefined, motion: Motion, kind: string | undefined): SkillPose {
  if (motion === 'spin') return 'spin';
  if (!c) return 'cast';
  switch (c.type) {
    case 'projectile':
      if (c.visual === 'ball') return 'kick';
      if (c.visual === 'arrow') return 'shoot';
      if (THROWN.has(c.visual)) return 'throw';
      if (c.visual === 'fist') return 'punch';
      if (MAGIC.has(c.visual)) return choose(r, [['cast', 3], ['shoot', 2], ['channel', 1]]);
      return choose(r, [['throw', 1], ['cast', 1], ['shoot', 1]]);
    case 'melee':
      if (c.visual === 'fist') return choose(r, [['punch', 4], ['kick', 1]]);
      if (c.visual === 'beam') return 'channel';
      if (c.visual === 'slash' || c.visual === 'blade') return choose(r, [['slash', 4], ['thrust', 1]]);
      if (c.visual === 'wave') return 'slash';
      if (c.lunge > 30) return 'thrust';
      if (c.visual === 'anchor' || c.visual === 'rock' || c.visual === 'pan') return 'slam';
      return choose(r, [['slash', 2], ['slam', 1], ['thrust', 1]]);
    case 'zone': return c.placement === 'target' ? choose(r, [['cast', 2], ['summon', 1]]) : choose(r, [['slam', 2], ['channel', 1]]);
    case 'summon': return 'summon';
    case 'dash': return 'thrust';
    case 'terrain': return 'slam';
    case 'transform': return 'roar';
    case 'heal': return 'channel';
    case 'buff': return kind === 'ultimate' ? 'roar' : choose(r, [['roar', 1], ['channel', 1]]);
  }
  return 'cast';
}

function defaultTrail(r: () => number, c: EffectComponent | undefined, element: string, visual: SkillVisual): Trail {
  if (c?.type === 'projectile' && c.visual === 'ball') return 'afterimage';
  if (visual.particle === 'petals') return 'petals';
  if (visual.particle === 'snow') return 'frost';
  if (visual.particle === 'embers' && element !== 'fire') return choose(r, [['fire', 1], ['sparkle', 1]]);
  if (visual.particle === 'bits' && element !== 'earth') return 'pixels';
  return choose(r, ELEMENT_TRAIL[element] ?? ELEMENT_TRAIL.none);
}

function defaultImpact(r: () => number, c: EffectComponent | undefined, element: string): Impact {
  if (c?.type === 'projectile' && (c.visual === 'rock' || c.visual === 'anchor')) return 'crater';
  if (c?.type === 'projectile' && c.visual === 'bubble') return 'splash';
  if (c?.type === 'melee' && c.visual === 'fist') return choose(r, [['stamp', 2], ['burst', 2], ['cross', 1]]);
  if (c?.type === 'zone' && (c.visual === 'beam' || c.visual === 'star')) return 'pillar';
  return choose(r, ELEMENT_IMPACT[element] ?? ELEMENT_IMPACT.none);
}

function defaultCast(r: () => number, c: EffectComponent | undefined, element: string, pose: SkillPose): CastFx {
  if (pose === 'slam' || c?.type === 'terrain') return 'stomp';
  if (pose === 'punch' || pose === 'kick') return choose(r, [['none', 2], ['charge', 1], ['stomp', 1]]);
  if (pose === 'slash' || pose === 'thrust') return choose(r, [['none', 2], ['flare', 1], ['whirl', 1]]);
  if (pose === 'summon') return choose(r, [['circle', 3], ['glyph', 1]]);
  if (pose === 'spin') return 'whirl';
  return choose(r, ELEMENT_CAST[element] ?? ELEMENT_CAST.none);
}

const cache = new Map<string, SkillStyle>();

/** Presentation signature of a skill (cached by id + explicit fields). */
export function resolveSkillStyle(skill: SkillLike): SkillStyle {
  const v = skill.visual ?? ({} as SkillVisual);
  const key = `${skill.id}|${v.motion ?? ''}|${v.trail ?? ''}|${v.impact ?? ''}|${v.cast ?? ''}|${v.pose ?? ''}|${v.vary ?? ''}|${skill.element}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const seed = hashStr(skill.id || `${skill.element}:${v.primary}`);
  const r = seededRandom(seed);
  const element = skill.element || 'none';
  const main = mainComponent(skill.components ?? []);
  slotShift = slotOf(skill.id ?? '');
  const motion: Motion = isIn(v.motion, MOTIONS) ? v.motion : defaultMotion(r, main, element);
  const pose: SkillPose = isIn(v.pose, SKILL_POSES) ? v.pose : defaultPose(r, main, motion, skill.kind);
  const trail: Trail = isIn(v.trail, TRAILS) ? v.trail : defaultTrail(r, main, element, v);
  const impact: Impact = isIn(v.impact, IMPACTS) ? v.impact : defaultImpact(r, main, element);
  const cast: CastFx = isIn(v.cast, CASTS) ? v.cast : defaultCast(r, main, element, pose);
  slotShift = 0;
  const vary = typeof v.vary === 'number' && Number.isFinite(v.vary) ? Math.max(0, Math.min(1, v.vary)) : 0.35 + r() * 0.4;
  const j = () => r() * 2 - 1;
  const style: SkillStyle = {
    motion, trail, impact, cast, pose, vary, seed,
    hue: j() * 22 * vary || 0,
    scale: 1 + j() * 0.22 * vary,
    rot: j() * 0.5 * vary || 0,
    tempo: 1 + j() * 0.3 * vary,
    hand: r() < 0.5 ? 1 : -1,
  };
  if (cache.size > 512) cache.clear();
  cache.set(key, style);
  return style;
}

/** The sprite anim key suffix for a skill's caster pose (`pose:<id>`). */
export function poseAnimFor(skill: SkillLike): string {
  return `pose:${resolveSkillStyle(skill).pose}`;
}
