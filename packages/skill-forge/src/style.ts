// ============================================================================
// Skill style (design v2): how a skill MOVES and LOOKS — motion path, trail,
// impact, caster wind-up, body pose and a seeded variation.
//
// Priority, per field:
//   1. an explicit hint (AI idea `style`, validated)
//   2. the idea's own words ("boomerang", "rains down", "kick", "beam", ...)
//   3. the compiled mechanics (bounce → chain, gravity → arc, pierce+speed → beam, ...)
//   4. the element
//   5. the name's personality (fighting signature, archetype, temperament, flags)
// Pure style: never touches components, cooldowns or budget.
// ============================================================================
import {
  SKILL_CASTS, SKILL_IMPACTS, SKILL_MOTIONS, SKILL_POSES, SKILL_TRAILS, hash32,
  type EffectComponent, type Element, type NameGenome, type SkillCast, type SkillDef, type SkillImpact, type SkillKind,
  type SkillMotion, type SkillPose, type SkillStyleHint, type SkillTrail, type SkillVisual,
} from '@fate/shared';
import { fightingSignature, type FightingStyleId } from './fighting';

export type SkillStyle = Required<Pick<SkillVisual, 'motion' | 'trail' | 'impact' | 'cast' | 'pose' | 'vary'>>;

export interface StyleInput {
  comps: EffectComponent[];
  /** Lower-case idea text: name + mechanics (or name + description for stored skills). */
  text: string;
  kind: SkillKind;
  element: Element;
  genome: NameGenome;
  /** Stable per skill (its id / compile seed): drives `vary`. */
  seed: string;
  hint?: SkillStyleHint;
  basic?: boolean;
}

// ---------------------------------------------------------------------------
// Hint validation (AI ideas)
// ---------------------------------------------------------------------------
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return (list as readonly string[]).includes(s) ? (s as T) : undefined;
};

/** Keep only known values; returns undefined when nothing valid is left. */
export function sanitizeStyleHint(raw: unknown): SkillStyleHint | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  const h: SkillStyleHint = {};
  const motion = oneOf(o.motion, SKILL_MOTIONS); if (motion) h.motion = motion;
  const trail = oneOf(o.trail, SKILL_TRAILS); if (trail) h.trail = trail;
  const impact = oneOf(o.impact, SKILL_IMPACTS); if (impact) h.impact = impact;
  const cast = oneOf(o.cast, SKILL_CASTS); if (cast) h.cast = cast;
  const pose = oneOf(o.pose, SKILL_POSES); if (pose) h.pose = pose;
  return Object.keys(h).length ? h : undefined;
}

// ---------------------------------------------------------------------------
// Word rules
// ---------------------------------------------------------------------------
type Rule<T> = [RegExp, T];
const first = <T>(text: string, rules: Rule<T>[]): T | undefined => rules.find(([re]) => re.test(text))?.[1];

const MOTION_WORDS: Rule<SkillMotion>[] = [
  [/\b(boomerang\w*|returns?|returning|comes? back|knows the way home)\b/, 'boomerang'],
  [/\b(rains? down|raining|from the sky|from above|downpour|meteor shower|skyfall|sky ?bolts?|hail of|storm call\w*)\b/, 'rain'],
  [/\b(chain\w*|bounc\w* between|forked|forks?|arcs? between|jumps? between|ricochet\w*)\b/, 'chain'],
  [/\b(beams?|lasers?|rays?|gaze|cannon wave|wave beam|palm wave|charged wave)\b/, 'beam'],
  [/\b(orbit\w*|circles? you|circling|spark balls?)\b/, 'orbit'],
  [/\b(teleport\w*|blink\w*|warp\w*|vanish\w*|flash step|phas\w*|afterimage step)\b/, 'blink'],
  [/\b(breath|breathes?|sprays?|spraying|torrent|jets?|stream\w*|flamethrower|cone of|gush\w*|spews?|hose)\b/, 'stream'],
  [/\b(erupt\w*|pillars?|geysers?|column|from the ground|bursts? up|sprouts?|rises? from|grows? from)\b/, 'erupt'],
  [/\b(spirals?|spiral\w*|drill\w*|corkscrew\w*|vortex|helix|swirl\w*)\b/, 'spiral'],
  [/\b(spin\w*|whirl\w*|cyclone|tornado|twirl\w*|360|pirouette)\b/, 'spin'],
  [/\b(zigzag\w*|zig-zag|weav\w*|dribbl\w*|erratic\w*|jagged|darting|darts?|knuckleball|sprint\w*)\b/, 'zigzag'],
  [/\b(lob\w*|high arc|mortar|catapult\w*|tossed high|arcing)\b/, 'arc'],
  [/\b(wavy|ripple\w*|slither\w*|serpent\w*|undulat\w*|curl\w*|curving|curves?|swerv\w*|stretch\w*)\b/, 'wave'],
];

const TRAIL_WORDS: Rule<SkillTrail>[] = [
  [/\b(ink|inky|paint\w*|calligraph\w*|brush\w*|squid)\b/, 'ink'],
  [/\b(petals?|flowers?|blossom\w*|rose\w*|love|hearts?|sakura|bloom\w*)\b/, 'petals'],
  [/\b(pixel\w*|glitch\w*|digital|code|8-bit|arcade|lag|respawn|bits?)\b/, 'pixels'],
  [/\b(lightning|thunder\w*|sparks?|electric\w*|static|volt\w*|shock\w*)\b/, 'lightning'],
  [/\b(fire|flames?|flaming|burn\w*|embers?|blaze|blazing|lava|inferno|sun)\b/, 'fire'],
  [/\b(frost\w*|ice|icy|snow\w*|freez\w*|chill\w*|blizzard|glacier)\b/, 'frost'],
  [/\b(smoke|shadow\w*|ash|soot|fog|mist|dark\w*|night)\b/, 'smoke'],
  [/\b(afterimage\w*|blur|flash|speed|sprint\w*|dash\w*|rush\w*|flying)\b/, 'afterimage'],
  [/\b(stars?|holy|light|magic\w*|glitter\w*|sparkl\w*|fairy|halo|divine|wish\w*|celestial)\b/, 'sparkle'],
  [/\b(ribbons?|wind|gusts?|silk|scarf|breeze|gale|rope|rubber|stretch\w*)\b/, 'ribbon'],
];

const IMPACT_WORDS: Rule<SkillImpact>[] = [
  [/\b(void|gravity|black hole|vortex|implod\w*|singularity|abyss|collapse\w*|swallow\w*)\b/, 'implode'],
  [/\b(stamps?|seals?|decree|edict|card|cards|law|verdict|tablets?|commandments?|signature|sign\w*)\b/, 'stamp'],
  [/\b(pillars?|smite\w*|column|judgment|geysers?|erupt\w*|sky ?bolts?|storm call\w*)\b/, 'pillar'],
  [/\b(shatter\w*|glass|crystal\w*|ice|icy|frozen|shards?|mirror\w*|icicles?)\b/, 'shatter'],
  [/\b(crater|meteor\w*|slam\w*|smash\w*|quake\w*|hammer\w*|stomp\w*|boulder\w*|anvil|landing|dunk|giant fist|titan)\b/, 'crater'],
  [/\b(splash\w*|water|tidal|tide|ink|paint|bubbles?|peels?|juice|soup|coffee|mud|slime|hose)\b/, 'splash'],
  [/\b(slash\w*|blades?|swords?|claws?|cuts?|cleav\w*|scissors?|katana|talon\w*|scythe|daggers?|tail strike)\b/, 'cross'],
  [/\b(shockwave|clap|sonic|pulse|rings?|boom|roar\w*|bells?|dome|thunder dome|echo\w*)\b/, 'ring'],
  [/\b(holy|bless\w*|stars?|heal\w*|magic|fairy|wish\w*|sparkl\w*|charm\w*|glitter)\b/, 'sparkle'],
  [/\b(explo\w*|bombs?|blast\w*|burst\w*|fireball|nova|cannon\w*|firework\w*|dynamite)\b/, 'burst'],
];

const CAST_WORDS: Rule<SkillCast>[] = [
  [/\b(charg\w*|gather\w*|focus\w*|wind-up|winds up|draws? back|builds? up|powers? up|palm wave|cannon)\b/, 'charge'],
  [/\b(spin\w*|whirl\w*|cyclone|tornado|twirl\w*)\b/, 'whirl'],
  [/\b(stomp\w*|slam\w*|quake\w*|earthquake|landing|leap\w*)\b/, 'stomp'],
  [/\b(runes?|sigils?|glyphs?|seals?|incant\w*|spell\w*|ritual|decree|edict|commandments?)\b/, 'glyph'],
  [/\b(summon\w*|conjur\w*|calls? forth|pray\w*|blessing|domain)\b/, 'circle'],
  [/\b(flare|ignit\w*|blaze|nova|burst of light|sunrise)\b/, 'flare'],
];

const POSE_WORDS: Rule<SkillPose>[] = [
  [/\b(kick\w*|volleyed|bicycle|nutmeg|free kick|corner|penalty|roundhouse)\b/, 'kick'],
  [/\b(spears?|lances?|javelin|rapier|trident|pike)\b/, 'thrust'],
  [/\b(punch\w*|fists?|jabs?|palm|palms|uppercut\w*|knuckle\w*|haymaker|pummel\w*|gatling)\b/, 'punch'],
  [/\b(roar\w*|howl\w*|shout\w*|war cry|scream\w*|bellow\w*|screech\w*|cry)\b/, 'roar'],
  [/\b(summon\w*|calls? forth|conjur\w*|spawns?|plants|grows|hatch\w*|deploys?|recruit\w*)\b/, 'summon'],
  [/\b(spin\w*|whirl\w*|cyclone|twirl\w*|pirouette)\b/, 'spin'],
  [/\b(slam\w*|smash\w*|stomp\w*|quake\w*|dunk|landing|bonk\w*|pound\w*|headbutt\w*|header)\b/, 'slam'],
  [/\b(stab\w*|thrust\w*|lances?|spears?|javelin|lung\w*|skewer\w*|impal\w*|rapier|charges forward)\b/, 'thrust'],
  [/\b(slash\w*|cleav\w*|cuts?|swip\w*|swords?|blades?|claws?|scythe|katana|chop\w*|rake\w*|sweeps?)\b/, 'slash'],
  [/\b(throw\w*|thrown|toss\w*|hurl\w*|fling\w*|flung|flick(?:s|ed)?|lob\w*|pitch(?:es|ed)?)\b/, 'throw'],
  [/\b(shoot\w*|shot|arrows?|bullets?|blaster|sling\w*|snipe\w*|fires? an? arrow|bow)\b/, 'shoot'],
  [/\b(meditat\w*|pray\w*|channel\w*|focus\w*|heal\w*|bless\w*|chant\w*|hymn|song|sings?)\b/, 'channel'],
  [/\b(cast\w*|spell\w*|conjure|magic\w*|beams?|rays?|hex\w*|curse\w*)\b/, 'cast'],
];

// ---------------------------------------------------------------------------
// Defaults from element and personality
// ---------------------------------------------------------------------------
const ELEMENT_TRAIL: Record<Element, SkillTrail> = {
  none: 'ribbon', fire: 'fire', water: 'ribbon', earth: 'smoke', wind: 'ribbon', lightning: 'lightning', ice: 'frost',
  light: 'sparkle', dark: 'smoke', nature: 'petals', void: 'ink', metal: 'afterimage', spirit: 'afterimage',
};
const ELEMENT_IMPACT: Record<Element, SkillImpact> = {
  none: 'burst', fire: 'burst', water: 'splash', earth: 'crater', wind: 'ring', lightning: 'cross', ice: 'shatter',
  light: 'sparkle', dark: 'implode', nature: 'burst', void: 'implode', metal: 'cross', spirit: 'ring',
};
const TEMPER_TRAIL: Record<NameGenome['temperament'], SkillTrail> = {
  serene: 'ribbon', wrathful: 'fire', playful: 'sparkle', cold: 'frost', noble: 'sparkle', wild: 'afterimage', mysterious: 'ink',
};
const TEMPER_IMPACT: Record<NameGenome['temperament'], SkillImpact> = {
  serene: 'ring', wrathful: 'crater', playful: 'sparkle', cold: 'shatter', noble: 'pillar', wild: 'burst', mysterious: 'implode',
};
const MAGIC_ARCHETYPES = new Set(['mage', 'sage', 'celestial', 'reaper', 'summoner', 'bard']);

const PHYSICAL_PROJ = new Set(['ball', 'shuriken', 'rock', 'peel', 'card', 'coin', 'pan', 'food', 'banana', 'anchor', 'blade', 'seed', 'leaf', 'feather', 'book', 'crown', 'shard', 'spike']);

function motionFromMechanics(c: EffectComponent | undefined, text: string, sig: FightingStyleId): SkillMotion {
  if (!c) return 'straight';
  switch (c.type) {
    case 'spell': return 'straight';
    case 'projectile':
      if (c.visual === 'beam' || (c.speed >= 1200 && c.pierce >= 2)) return 'beam';
      if (c.count >= 5 && c.spreadDeg >= 60 && c.gravity > 0) return 'rain';
      if (c.bounce > 0) return /\b(lightning|bolt|spark|thunder|electric|chain)\b/.test(text) || c.visual === 'bolt' ? 'chain' : 'zigzag';
      if (c.curve >= 200) return 'boomerang';
      if (c.gravity >= 600) return 'arc';
      if (c.homing >= 0.5) return 'spiral';
      if (c.curve !== 0) return 'wave';
      return sig === 'trickster' ? 'wave' : 'straight';
    case 'melee':
      if (c.width >= 140) return 'spin';
      if (c.range >= 140) return 'wave';
      if (c.hits >= 4) return 'zigzag';
      return 'straight';
    case 'zone':
      if (c.placement === 'target') return 'erupt';
      if (c.placement === 'self') return sig === 'zoner' || sig === 'guardian' ? 'erupt' : 'spin';
      return /\b(thrown|lobbed|tossed|bomb|grenade)\b/.test(text) ? 'arc' : 'erupt';
    case 'summon': return c.behavior === 'orbit' ? 'orbit' : c.visual === 'clone' ? 'blink' : 'erupt';
    case 'dash':
      if (c.iframesMs >= 300 && c.damagePct <= 60) return 'blink';
      return sig === 'trickster' || sig === 'skirmisher' ? 'zigzag' : 'straight';
    case 'buff': return 'orbit';
    case 'heal': return 'erupt';
    case 'transform': return 'erupt';
    case 'terrain': return 'erupt';
  }
}

function poseFromMechanics(c: EffectComponent | undefined, g: NameGenome, sig: FightingStyleId): SkillPose {
  if (!c) return 'cast';
  const weapon = g.appearance?.weapon ?? 'none';
  switch (c.type) {
    case 'spell': return 'cast';
    case 'projectile':
      if (c.visual === 'arrow' || weapon === 'bow') return 'shoot';
      if (c.visual === 'ball' && weapon === 'ball') return 'kick';
      if (PHYSICAL_PROJ.has(c.visual)) return 'throw';
      if (weapon === 'fists' || g.archetype === 'monk' || g.archetype === 'brawler') return 'punch';
      return 'cast';
    case 'melee':
      if (c.visual === 'fist') return 'punch';
      if (c.width >= 140) return 'spin';
      if (c.knockback >= 250 && sig === 'heavy') return 'slam';
      if (c.range >= 140) return 'thrust';
      return weapon === 'fists' || weapon === 'none' ? 'punch' : 'slash';
    case 'zone': return c.placement === 'self' && sig === 'heavy' ? 'slam' : 'cast';
    case 'summon': return 'summon';
    case 'dash': return sig === 'heavy' || sig === 'guardian' ? 'thrust' : sig === 'combo' ? 'kick' : 'thrust';
    case 'buff': case 'heal': return 'channel';
    case 'transform': return 'roar';
    case 'terrain': return 'slam';
  }
}

function impactFromMechanics(c: EffectComponent | undefined, sig: FightingStyleId): SkillImpact | undefined {
  if (!c) return undefined;
  switch (c.type) {
    case 'spell': return undefined;
    case 'projectile':
      if ((c.splitOnHit ?? 0) > 0) return 'burst';
      if (c.size >= 1.6 || sig === 'heavy') return 'crater';
      if (c.pierce >= 2 && sig === 'sniper') return 'cross';
      return undefined;
    case 'melee':
      if (c.knockback >= 250) return 'crater';
      if (c.hits > 1) return 'cross';
      return undefined;
    case 'zone': return c.placement === 'target' ? 'pillar' : c.placement === 'self' ? 'ring' : undefined;
    case 'summon': return 'ring';
    case 'dash': return c.passThrough ? undefined : 'crater';
    case 'buff': case 'heal': return 'sparkle';
    case 'transform': return 'pillar';
    case 'terrain': return 'crater';
  }
}

function castFromMechanics(c: EffectComponent | undefined, kind: SkillKind, g: NameGenome, sig: FightingStyleId): SkillCast {
  const magic = MAGIC_ARCHETYPES.has(g.archetype);
  if (kind === 'ultimate') return magic ? 'glyph' : 'flare';
  if (!c) return 'none';
  switch (c.type) {
    case 'spell': return 'none';
    case 'summon': return magic ? 'glyph' : 'circle';
    case 'zone': return sig === 'heavy' || sig === 'guardian' ? 'stomp' : magic || sig === 'zoner' ? 'circle' : 'flare';
    case 'buff': case 'heal': return 'circle';
    case 'transform': return 'flare';
    case 'terrain': return 'stomp';
    case 'projectile': return magic && !PHYSICAL_PROJ.has(c.visual) ? 'circle' : sig === 'sniper' || sig === 'heavy' ? 'charge' : 'none';
    case 'melee': return sig === 'heavy' ? 'charge' : 'none';
    case 'dash': return sig === 'skirmisher' ? 'none' : sig === 'heavy' ? 'charge' : 'none';
  }
}

/** Words that only fit some component types. */
function motionAllowed(m: SkillMotion, c: EffectComponent | undefined): boolean {
  if (!c) return true;
  if (c.type === 'projectile') return m !== 'spin' && m !== 'blink' && m !== 'erupt';
  if (c.type === 'dash') return m === 'straight' || m === 'zigzag' || m === 'blink' || m === 'spin' || m === 'arc' || m === 'wave';
  if (c.type === 'melee') return m !== 'rain' && m !== 'orbit' && m !== 'blink' && m !== 'beam';
  return true;
}

/** Poses that make no sense for a component type. */
function poseAllowed(p: SkillPose, c: EffectComponent | undefined): boolean {
  if (!c) return true;
  if (c.type === 'projectile') return p !== 'spin' && p !== 'summon' && p !== 'channel';
  if (c.type === 'dash') return p !== 'throw' && p !== 'shoot' && p !== 'summon' && p !== 'channel' && p !== 'cast';
  if (c.type === 'summon') return p === 'summon' || p === 'cast' || p === 'channel' || p === 'roar' || p === 'throw' || p === 'slam';
  return true;
}

export function varyFor(seed: string): number {
  return Math.round(((hash32(`${seed}:vary`) % 10000) / 10000) * 100) / 100;
}

export function styleFor(input: StyleInput): SkillStyle {
  const { comps, kind, element, genome: g, hint } = input;
  const text = ` ${input.text.toLowerCase()} `;
  const main = comps.find((c) => c.type !== 'buff') ?? comps[0];
  const sig = fightingSignature(g).id;
  const glitch = g.archetype === 'glitch' || g.flags.includes('glitch');

  const wordMotion = first(text, MOTION_WORDS);
  const motion = hint?.motion ?? (wordMotion && motionAllowed(wordMotion, main) ? wordMotion : motionFromMechanics(main, text, sig));

  const trail = hint?.trail ?? first(text, TRAIL_WORDS) ?? (glitch ? 'pixels' : undefined)
    ?? (main?.type === 'dash' && element !== 'fire' && element !== 'lightning' ? 'afterimage' : undefined)
    ?? (input.basic && (main?.type === 'melee') ? (element === 'none' ? 'none' : ELEMENT_TRAIL[element]) : undefined)
    ?? (element !== 'none' ? ELEMENT_TRAIL[element] : TEMPER_TRAIL[g.temperament] ?? 'ribbon');

  const impact = hint?.impact ?? first(text, IMPACT_WORDS) ?? impactFromMechanics(main, sig)
    ?? (element !== 'none' ? ELEMENT_IMPACT[element] : TEMPER_IMPACT[g.temperament] ?? 'burst');

  const cast = hint?.cast ?? (input.basic ? 'none' : first(text, CAST_WORDS) ?? castFromMechanics(main, kind, g, sig));

  const wordPose = POSE_WORDS.find(([re, p]) => re.test(text) && poseAllowed(p, main))?.[1];
  const pose = hint?.pose ?? wordPose ?? poseFromMechanics(main, g, sig);

  return { motion, trail, impact, cast, pose, vary: varyFor(input.seed) };
}

/** Text a stored skill still carries (name + description + fantasy). */
function storedText(s: SkillDef): string {
  return `${s.name} ${s.description ?? ''} ${s.fantasy ?? ''}`.toLowerCase();
}

/**
 * Fill the missing design-v2 style fields of a stored skill (characters forged
 * before styles existed). Deterministic; never changes power, components or
 * fields that are already set.
 */
export function restyleSkill(skill: SkillDef, genome: NameGenome): SkillDef {
  const v = skill.visual ?? ({} as SkillVisual);
  if (v.motion && v.trail && v.impact && v.cast && v.pose && typeof v.vary === 'number') return skill;
  const st = styleFor({
    comps: skill.components ?? [], text: storedText(skill), kind: skill.kind, element: skill.element ?? genome.elements[0] ?? 'none',
    genome, seed: skill.id, basic: skill.id?.endsWith(':basic'),
  });
  return {
    ...skill,
    visual: {
      ...v,
      motion: v.motion ?? st.motion, trail: v.trail ?? st.trail, impact: v.impact ?? st.impact,
      cast: v.cast ?? st.cast, pose: v.pose ?? st.pose, vary: typeof v.vary === 'number' ? v.vary : st.vary,
    },
  };
}
