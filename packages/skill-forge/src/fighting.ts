// ============================================================================
// Fighting signatures: HOW a name fights, independent of WHAT it throws.
//
// Two names can share a motif (Thor and Pikachu both speak lightning) and still
// fight nothing alike: a heavy hitter swings slow and big with knockback, a
// combo striker chains many small fast hits, a trickster bends and bounces,
// a sniper pierces from range, a zoner owns the ground...
//
// The signature reshapes a skill's SHAPE (count, speed, reach, ticks, dash
// distance, timing) before balancing. balanceSkill then re-tunes the numbers
// into the same Power Budget, so signatures change style, never power.
// ============================================================================
import { hash32, Rng, type Archetype, type EffectComponent, type NameGenome, type SkillKind } from '@fate/shared';

export type FightingStyleId = 'combo' | 'heavy' | 'trickster' | 'sniper' | 'summoner' | 'zoner' | 'skirmisher' | 'guardian';
export const FIGHTING_STYLES: readonly FightingStyleId[] = ['combo', 'heavy', 'trickster', 'sniper', 'summoner', 'zoner', 'skirmisher', 'guardian'];

export interface FightingSignature {
  id: FightingStyleId;
  /** Runner-up style: lends a lighter accent (e.g. a heavy hitter with a trickster's bounce). */
  accent: FightingStyleId;
  /** 0.85..1.15 personal tempo: multiplies cooldown/cast a little, seeded by the name. */
  tempo: number;
}

type Scores = Partial<Record<FightingStyleId, number>>;

const ARCHETYPE: Record<Archetype, Scores> = {
  brawler: { combo: 2, heavy: 2 }, monk: { combo: 3, skirmisher: 1 }, striker: { skirmisher: 2, combo: 1.5, trickster: 1 },
  warlord: { heavy: 3, guardian: 1 }, knight: { guardian: 2.5, heavy: 1.5 }, pirate: { heavy: 1.5, trickster: 1.5, combo: 1 },
  ninja: { skirmisher: 2.5, trickster: 1.5, combo: 1 }, trickster: { trickster: 3 }, beast: { skirmisher: 1.5, heavy: 1.5, combo: 1 },
  summoner: { summoner: 3, zoner: 1 }, mage: { zoner: 2, sniper: 2 }, sage: { zoner: 2, summoner: 1, guardian: 1 },
  celestial: { zoner: 2, sniper: 1.5, heavy: 1 }, reaper: { zoner: 1.5, heavy: 1, trickster: 1 }, ranger: { sniper: 3 },
  chef: { trickster: 1.5, zoner: 1.5 }, ordinary: { combo: 0.6, heavy: 0.6, trickster: 0.6, sniper: 0.6, guardian: 0.6, skirmisher: 0.6 },
  glitch: { trickster: 2.5, skirmisher: 1 }, artisan: { summoner: 2, zoner: 1 }, bard: { zoner: 1.5, trickster: 1.5, summoner: 1 },
};
const TEMPERAMENT: Record<NameGenome['temperament'], Scores> = {
  wrathful: { heavy: 1 }, playful: { trickster: 1, combo: 0.5 }, serene: { zoner: 0.5, guardian: 0.5 }, cold: { sniper: 1 },
  noble: { guardian: 0.7, heavy: 0.3 }, wild: { combo: 1, skirmisher: 0.5 }, mysterious: { trickster: 0.7, zoner: 0.5 },
};
const BODY: Record<NameGenome['appearance']['bodyType'], Scores> = {
  broad: { heavy: 1 }, small: { skirmisher: 0.7, combo: 0.5 }, slim: { skirmisher: 0.5, sniper: 0.3 }, average: {},
};
const WEAPON: Record<NameGenome['appearance']['weapon'], Scores> = {
  none: {}, bow: { sniper: 1.5 }, staff: { zoner: 0.7 }, fists: { combo: 1 }, hammer: { heavy: 1.5 }, shuriken: { skirmisher: 0.5, trickster: 0.5 },
  claws: { combo: 0.7 }, ball: { trickster: 0.5, skirmisher: 0.5 }, scythe: { zoner: 0.5, heavy: 0.5 }, sword: { guardian: 0.3, combo: 0.3 },
  book: { summoner: 0.5, zoner: 0.5 }, pan: { heavy: 0.5 },
};
/** Meaning words that say how someone fights. */
const TAG_STYLE: [RegExp, Scores][] = [
  [/^(rubber|elastic|stretch\w*|bounce|bouncy|slime)$/, { combo: 1.2, trickster: 1 }],
  [/^(clones?|summon\w*|army|swarm|legion|necromancer|puppet\w*|pokemon|toad|crew)$/, { summoner: 1.2 }],
  [/^(hammer|giant|titan|strength|smash|quake|berserk|rage|ogre|tank)$/, { heavy: 1.2 }],
  [/^(archer|sniper|arrow|bow|gunman|blaster|marksman|slingshot)$/, { sniper: 1.4 }],
  [/^(speed|flash|blink|dash|dribble|quick|swift|hedgehog|electric|mouse)$/, { skirmisher: 1.2 }],
  [/^(martial|ki|karate|kung_fu|barrage|kick|taijutsu|flurry|punch)$/, { combo: 1.2 }],
  [/^(trick\w*|illusion|magician|cards|chaos|jokes|prank|clown|fox|charm|cunning)$/, { trickster: 1.2 }],
  [/^(shield|guard\w*|armor|paladin|wall|aegis|protector)$/, { guardian: 1.2 }],
  [/^(weather|storm|ice|frost|poison|gravity|time|room|infinity|domain|field)$/, { zoner: 0.8 }],
];

const cache = new Map<string, FightingSignature>();

/** The name's fighting signature. Deterministic per genome. */
export function fightingSignature(g: NameGenome): FightingSignature {
  const key = `${g.seed}:${g.archetype}:${g.temperament}:${g.tags.join(',')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const score: Record<FightingStyleId, number> = { combo: 0, heavy: 0, trickster: 0, sniper: 0, summoner: 0, zoner: 0, skirmisher: 0, guardian: 0 };
  const add = (s: Scores | undefined, w = 1) => { for (const [k, v] of Object.entries(s ?? {})) score[k as FightingStyleId] += (v ?? 0) * w; };
  add(ARCHETYPE[g.archetype] ?? {});
  add(TEMPERAMENT[g.temperament] ?? {});
  add(BODY[g.appearance?.bodyType ?? 'average'] ?? {});
  add(WEAPON[g.appearance?.weapon ?? 'none'] ?? {});
  for (const t of g.tags.slice(0, 8)) for (const [re, s] of TAG_STYLE) if (re.test(t.toLowerCase())) add(s);
  // fate's tie-breaker: every name leans a little its own way
  for (const id of FIGHTING_STYLES) score[id] += (hash32(`${g.seed}:fight:${id}`) % 1000) / 1000 * 0.9;
  const ranked = [...FIGHTING_STYLES].sort((a, b) => score[b] - score[a] || a.localeCompare(b));
  const tempo = 0.85 + (hash32(`${g.seed}:tempo`) % 1000) / 1000 * 0.3;
  const sig: FightingSignature = { id: ranked[0], accent: ranked[1], tempo: Math.round(tempo * 100) / 100 };
  if (cache.size > 4000) cache.clear();
  cache.set(key, sig);
  return sig;
}

export interface ShapeLocks {
  /** The idea named an explicit count ("three shuriken"): never change it. */
  count?: boolean;
  /** The spammable basic attack: no extra projectiles, splits or pierce (it must stay a single-target poke). */
  basic?: boolean;
}

interface Timing { cd: number; cast: number }
const TIMING: Record<FightingStyleId, Timing> = {
  combo: { cd: 0.75, cast: 0.6 }, heavy: { cd: 1.3, cast: 1.5 }, trickster: { cd: 0.95, cast: 0.9 }, sniper: { cd: 1.05, cast: 1.4 },
  summoner: { cd: 1, cast: 1.2 }, zoner: { cd: 1.1, cast: 1.25 }, skirmisher: { cd: 0.85, cast: 0.7 }, guardian: { cd: 1.1, cast: 1 },
};

/** Reshape one component the way `style` fights. `w` = 1 for the main style, ~0.5 for the accent. */
function shape(c: EffectComponent, style: FightingStyleId, kind: SkillKind, rng: Rng, locks: ShapeLocks, w: number): EffectComponent {
  const f = (k: number) => 1 + (k - 1) * w; // soften a multiplier for the accent
  const addW = (n: number) => n * w;
  const ult = kind === 'ultimate';
  switch (c.type) {
    case 'projectile': {
      const p = { ...c };
      switch (style) {
        case 'combo':
          p.speed *= f(1.25); p.size *= f(0.85); p.lifetimeMs *= f(0.85);
          if (!locks.count && p.count >= 2 && w >= 1) p.count += 1;
          break;
        case 'heavy':
          p.size *= f(1.35); p.speed *= f(0.8);
          if (!locks.count && w >= 1 && p.count > 1 && !ult) p.count = Math.max(1, Math.round(p.count * 0.6));
          break;
        case 'trickster':
          if (p.bounce === 0 && p.curve === 0) { if (rng.chance(0.5) && !locks.basic) p.bounce = 1; else p.curve = rng.chance(0.5) ? 160 : -160; }
          else p.homing = Math.min(1, p.homing + addW(0.2));
          p.lifetimeMs *= f(1.2);
          break;
        case 'sniper':
          p.pierce += w >= 1 && !locks.basic ? 1 : 0; p.speed *= f(1.4); p.lifetimeMs *= f(1.3); p.spreadDeg *= f(0.5); p.homing *= f(0.5);
          if (!locks.count && w >= 1 && p.count > 2 && !ult) p.count = Math.max(1, Math.round(p.count * 0.6));
          break;
        case 'summoner':
          p.homing = Math.max(p.homing, addW(0.35)); p.speed *= f(0.9);
          break;
        case 'zoner':
          if (p.count === 1 && !(p.splitOnHit ?? 0) && w >= 1 && !locks.basic) p.splitOnHit = 2;
          p.lifetimeMs *= f(1.2); p.size *= f(1.1);
          break;
        case 'skirmisher':
          p.speed *= f(1.2); p.lifetimeMs *= f(0.9);
          break;
        case 'guardian':
          p.size *= f(1.15); p.speed *= f(0.9);
          break;
      }
      return p;
    }
    case 'melee': {
      const m = { ...c };
      switch (style) {
        case 'combo': if (m.hits === 1 && w >= 1) m.hits = 2; m.range *= f(0.9); m.lunge += addW(30); m.knockback *= f(0.6); break;
        case 'heavy': if (w >= 1 && m.hits > 1 && m.hits < 6) m.hits = Math.max(1, Math.ceil(m.hits / 2)); m.knockback += addW(160); m.width += addW(25); m.lunge += addW(20); break;
        case 'trickster': m.knockback *= f(0.7); m.width += addW(10); m.range += addW(15); break;
        case 'sniper': m.range += addW(45); m.width *= f(0.8); break;
        case 'summoner': m.range += addW(20); break;
        case 'zoner': m.width += addW(40); m.range *= f(0.9); break;
        case 'skirmisher': m.lunge += addW(70); m.range *= f(0.95); break;
        case 'guardian': m.width += addW(30); m.knockback += addW(80); m.range *= f(0.9); break;
      }
      return m;
    }
    case 'zone': {
      const z = { ...c };
      switch (style) {
        case 'combo': z.tickMs *= f(0.6); z.durationMs *= f(0.8); break;
        case 'heavy': z.radius *= f(1.2); z.tickMs *= f(1.5); z.durationMs *= f(0.85); break;
        case 'trickster': z.durationMs *= f(1.25); if (z.damagePct > 0) z.slowPct = Math.max(z.slowPct, addW(15)); break;
        case 'sniper': if (z.placement === 'front' && w >= 1) z.placement = 'target'; z.radius *= f(0.85); break;
        case 'summoner': z.durationMs *= f(1.3); break;
        case 'zoner': z.radius *= f(1.3); z.durationMs *= f(1.35); if (z.damagePct > 0) z.slowPct = Math.max(z.slowPct, addW(20)); break;
        case 'skirmisher': z.durationMs *= f(0.8); z.radius *= f(0.9); z.tickMs *= f(0.8); break;
        case 'guardian': z.radius *= f(1.1); if (z.placement === 'front' && w >= 1 && z.healPct > 0) z.placement = 'self'; break;
      }
      return z;
    }
    case 'summon': {
      const s = { ...c };
      switch (style) {
        case 'combo': s.actionMs *= f(0.75); break;
        case 'heavy': s.hpPct *= f(1.4); s.actionMs *= f(1.3); if (!locks.count && w >= 1 && s.count > 1) s.count -= 1; break;
        case 'trickster': if (!locks.count && w >= 1) s.count += 1; s.hpPct *= f(0.7); break;
        case 'sniper': s.actionMs *= f(1.1); break;
        case 'summoner': if (!locks.count && w >= 1) s.count += 1; s.durationMs *= f(1.2); s.actionMs *= f(0.9); break;
        case 'zoner': s.durationMs *= f(1.15); break;
        case 'skirmisher': s.durationMs *= f(0.85); s.actionMs *= f(0.85); break;
        case 'guardian': s.hpPct *= f(1.4); break;
      }
      return s;
    }
    case 'dash': {
      const d = { ...c };
      switch (style) {
        case 'combo': d.distance *= f(0.85); d.iframesMs *= f(0.8); break;
        case 'heavy': if (w >= 1) d.passThrough = false; d.distance *= f(0.85); d.iframesMs *= f(0.7); break;
        case 'trickster': d.distance *= f(0.95); d.iframesMs += addW(120); break;
        case 'sniper': d.distance *= f(1.15); break;
        case 'summoner': d.distance *= f(0.9); break;
        case 'zoner': d.distance *= f(0.9); break;
        case 'skirmisher': d.distance *= f(1.35); d.iframesMs *= f(1.3); if (w >= 1) d.passThrough = true; break;
        case 'guardian': if (w >= 1) d.passThrough = false; d.iframesMs += addW(150); d.distance *= f(0.8); break;
      }
      return d;
    }
    default: return c;
  }
}

/** Personal, seeded jitter so even two identical templates never land on the same numbers. */
function jitter(c: EffectComponent, rng: Rng): EffectComponent {
  switch (c.type) {
    case 'projectile': return { ...c, speed: c.speed * rng.range(0.9, 1.12), lifetimeMs: c.lifetimeMs * rng.range(0.92, 1.1) };
    case 'melee': return { ...c, range: c.range * rng.range(0.9, 1.15), width: c.width * rng.range(0.9, 1.15) };
    case 'zone': {
      const ticks = [0.6, 0.8, 1, 1, 1.25, 1.5];
      return { ...c, radius: c.radius * rng.range(0.9, 1.15), tickMs: c.tickMs * rng.pick(ticks), durationMs: c.durationMs * rng.range(0.9, 1.15) };
    }
    case 'summon': return { ...c, actionMs: c.actionMs * rng.range(0.9, 1.12), durationMs: c.durationMs * rng.range(0.9, 1.1) };
    case 'dash': return { ...c, distance: c.distance * rng.range(0.85, 1.2), iframesMs: c.iframesMs * rng.range(0.8, 1.3) };
    case 'terrain': return { ...c, width: c.width * rng.range(0.9, 1.15), durationMs: c.durationMs * rng.range(0.9, 1.15) };
    default: return c;
  }
}

/**
 * Reshape components + timing by the fighting signature (style only: balanceSkill
 * re-tunes damage afterwards, so the budget is untouched).
 */
export function applySignature(
  comps: EffectComponent[], timing: { cooldownMs: number; castMs: number }, kind: SkillKind,
  sig: FightingSignature, seed: string, locks: ShapeLocks = {},
): { comps: EffectComponent[]; cooldownMs: number; castMs: number } {
  if (kind === 'passive') return { comps, ...timing };
  const rng = new Rng(`${seed}:sig`);
  const out = comps.map((c) => jitter(shape(shape(c, sig.id, kind, rng, locks, 1), sig.accent, kind, rng, locks, 0.4), rng));
  const t = TIMING[sig.id], a = TIMING[sig.accent];
  const cdMul = t.cd * (1 + (a.cd - 1) * 0.4) * sig.tempo;
  const castMul = t.cast * (1 + (a.cast - 1) * 0.4);
  const scaleTiming = kind !== 'ultimate';
  // the basic attack stays a single-target poke (no AoE cooldown floor)
  const final = locks.basic ? out.map((c) => (c.type === 'melee' ? { ...c, width: Math.min(c.width, 88) } : c)) : out;
  return {
    comps: final.map(roundShape),
    cooldownMs: Math.round(scaleTiming ? timing.cooldownMs * cdMul : timing.cooldownMs),
    castMs: Math.round(timing.castMs * castMul),
  };
}

function roundShape(c: EffectComponent): EffectComponent {
  switch (c.type) {
    case 'projectile': return { ...c, speed: Math.round(c.speed), lifetimeMs: Math.round(c.lifetimeMs), size: Math.round(c.size * 100) / 100, spreadDeg: Math.round(c.spreadDeg), homing: Math.round(c.homing * 100) / 100 };
    case 'melee': return { ...c, range: Math.round(c.range), width: Math.round(c.width), knockback: Math.round(c.knockback), lunge: Math.round(c.lunge) };
    case 'zone': return { ...c, radius: Math.round(c.radius), tickMs: Math.round(c.tickMs), durationMs: Math.round(c.durationMs), slowPct: Math.round(c.slowPct) };
    case 'summon': return { ...c, actionMs: Math.round(c.actionMs), durationMs: Math.round(c.durationMs), hpPct: Math.round(c.hpPct) };
    case 'dash': return { ...c, distance: Math.round(c.distance), iframesMs: Math.round(c.iframesMs) };
    case 'terrain': return { ...c, width: Math.round(c.width), durationMs: Math.round(c.durationMs) };
    default: return c;
  }
}
