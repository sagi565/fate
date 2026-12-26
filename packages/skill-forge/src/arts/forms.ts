// ============================================================================
// Forms: the shapes a signature move can take. A form fixes both what the move
// DOES (effect components, wind-up) and how it is DRAWN (visual.form, body pose),
// so a crossing three-blade dash always looks and plays like one.
// Numbers here are shape only; the balancer sets the damage.
// ============================================================================
import type { BuffComp, EffectComponent, Element, SkillForm, SkillKind, SkillStyleHint, StatusApply, StatusId, SummonComp, VisualBase } from '@fate/shared';
import { STATUS_BASE_MS, STATUS_POWER } from '../lexicon';

/** Everything a kit line may say about a move besides its form. */
export interface ArtOpts {
  /** How many (slashes, shots, copies, bolts...). */
  n?: number;
  /** Size multiplier. */
  x?: number;
  /** Element; the kit's own when absent. */
  e?: Element;
  /** Statuses it may leave, or 'none'. */
  s?: string;
  /** Main colour and glow, "3fbf6a/d8ffe0". */
  c?: string;
  /** What it is made of. */
  v?: VisualBase;
  /** Summon behaviour. */
  b?: SummonComp['behavior'];
  /** What a summoned shooter throws. */
  a?: VisualBase;
  /** Buffed stats, "atk,speed". */
  up?: string;
}

export interface FormSpec {
  comps: (o: ArtOpts, el: Element, kind: SkillKind) => EffectComponent[];
  castMs: number;
  style: SkillStyleHint;
  /** Only for moves that are not free attacks. */
  cooldownMs?: number;
  /** One short sentence without numbers; {n} is the count. */
  text: string;
  form?: SkillForm;
}

const EL_STATUS: Partial<Record<Element, StatusId>> = {
  fire: 'burn', ice: 'chill', lightning: 'shock', nature: 'poison', dark: 'weaken', void: 'silence', metal: 'bleed', water: 'slow', earth: 'stun', light: 'blind',
};

export function artStatuses(o: ArtOpts, el: Element, base = 0.25): StatusApply[] | undefined {
  const names = o.s ? o.s.split(',') : EL_STATUS[el] ? [EL_STATUS[el]!] : [];
  const list = names.filter((n): n is StatusId => n in STATUS_BASE_MS).slice(0, 2).map((status) => {
    const a: StatusApply = { status, durationMs: STATUS_BASE_MS[status], chance: base };
    const p = STATUS_POWER[status];
    if (p !== undefined) a.power = p;
    return a;
  });
  return list.length ? list : undefined;
}

type P = Extract<EffectComponent, { type: 'projectile' }>;
type M = Extract<EffectComponent, { type: 'melee' }>;
type D = Extract<EffectComponent, { type: 'dash' }>;
type Z = Extract<EffectComponent, { type: 'zone' }>;

const proj = (o: ArtOpts, el: Element, p: Partial<P>): P => {
  const x = o.x ?? 1, onHit = artStatuses(o, el);
  const n = o.n ?? p.count ?? 1;
  return { type: 'projectile', visual: 'orb', speed: 480, spreadDeg: n > 1 ? Math.min(46, 8 + n * 5) : 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 1000, damagePct: 100,
    ...p, count: n, size: (p.size ?? 1) * x, ...(o.v ? { visual: o.v } : {}), ...(onHit ? { onHit } : {}) };
};
const melee = (o: ArtOpts, el: Element, m: Partial<M>, big = true): M => {
  const x = o.x ?? 1, onHit = artStatuses(o, el);
  return { type: 'melee', visual: 'blade', width: 80, hits: 1, damagePct: 100, knockback: 90, lunge: 0,
    ...m, range: (m.range ?? 90) * (big ? 0.6 + x * 0.4 : 1), ...(o.v ? { visual: o.v } : {}), ...(o.n ? { hits: o.n } : {}), ...(onHit ? { onHit } : {}) };
};
const dash = (o: ArtOpts, el: Element, d: Partial<D>): D => {
  const onHit = artStatuses(o, el);
  return { type: 'dash', visual: 'slash', distance: 170, iframesMs: 110, damagePct: 100, passThrough: true, ...d, ...(o.v ? { visual: o.v } : {}), ...(onHit ? { onHit } : {}) };
};
const zone = (o: ArtOpts, el: Element, z: Partial<Z>, base = 0.25): Z => {
  const x = o.x ?? 1, onHit = artStatuses(o, el, base);
  return { type: 'zone', visual: 'ring', durationMs: 400, tickMs: 400, damagePct: 100, healPct: 0, slowPct: 0, placement: 'target', ...z, radius: (z.radius ?? 80) * x, ...(o.v ? { visual: o.v } : {}), ...(onHit ? { onHit } : {}) };
};
const buffs = (o: ArtOpts, dflt: string, ms: number, pct = 24): BuffComp[] =>
  (o.up ?? dflt).split(',').slice(0, 2).map((stat) => ({ type: 'buff', target: 'self', stat: stat as BuffComp['stat'], pct, durationMs: ms }));

/** Moves by name. Those that carry a `form` have a drawing of their own; the rest use the general renderers. */
export const FORMS: Record<string, FormSpec> = {
  // ---- blades
  cut: { castMs: 60, style: { motion: 'straight', impact: 'cross', pose: 'slash', cast: 'none' }, text: 'A clean cut', comps: (o, el) => [melee(o, el, { range: 84, width: 88, visual: 'blade' })] },
  crossdash: { form: 'crossdash', castMs: 80, style: { motion: 'straight', impact: 'cross', pose: 'slash', cast: 'none', trail: 'afterimage' }, text: 'Bursts through every foe ahead in one crossing cut', comps: (o, el) => [dash(o, el, { visual: 'blade' }), melee({ ...o, n: 1, s: 'none' }, 'none', { range: 60, width: 80, knockback: 60 })] },
  iai: { form: 'iai', castMs: 90, style: { motion: 'blink', impact: 'cross', pose: 'slash', cast: 'none', trail: 'afterimage' }, text: 'Gone and past them before the blade is seen', comps: (o, el) => [dash(o, el, { distance: 230, iframesMs: 150 })] },
  flyslash: { form: 'flyslash', castMs: 110, style: { motion: 'straight', impact: 'cross', pose: 'slash', cast: 'none', trail: 'ribbon' }, text: 'Sends a cutting wave through everything in its way', comps: (o, el) => [proj(o, el, { visual: 'slash', speed: 640, pierce: 3, size: 1.9, lifetimeMs: 800 })] },
  tornado: { form: 'tornado', castMs: 100, style: { motion: 'spin', impact: 'pillar', pose: 'spin', cast: 'whirl' }, text: 'A whirl that lifts everyone around it off the ground', comps: (o, el) => [melee({ n: 4, ...o, s: o.s ?? 'knockup' }, el, { range: 100, width: 170, knockback: 170 })] },
  flurry: { form: 'flurry', castMs: 90, style: { motion: 'straight', impact: 'cross', pose: 'slash', cast: 'none', trail: 'afterimage' }, text: 'Too many cuts to count', comps: (o, el) => [melee({ n: 7, ...o }, el, { range: 125, width: 100, knockback: 60 })] },
  greatcut: { form: 'greatcut', castMs: 330, style: { motion: 'straight', impact: 'pillar', pose: 'slam', cast: 'charge' }, text: 'One enormous stroke that splits the ground', comps: (o, el) => [melee(o, el, { range: 200, width: 170, knockback: 260 })] },
  phantom: { form: 'phantom', castMs: 280, style: { motion: 'straight', impact: 'cross', pose: 'slash', cast: 'flare', trail: 'afterimage' }, text: 'A towering spirit rises behind and strikes with them', comps: (o, el) => [melee({ n: 3, ...o }, el, { range: 180, width: 180, knockback: 220 })] },
  // ---- fists and feet
  jab: { castMs: 50, style: { motion: 'straight', impact: 'burst', pose: 'punch', cast: 'none' }, text: 'A quick straight punch', comps: (o, el) => [melee(o, el, { visual: 'fist', range: 66, width: 60 })] },
  kick: { castMs: 60, style: { motion: 'straight', impact: 'burst', pose: 'kick', cast: 'none' }, text: 'A snapping kick', comps: (o, el) => [melee(o, el, { visual: 'fist', range: 76, width: 70 })] },
  bigfist: { form: 'bigfist', castMs: 110, style: { motion: 'straight', impact: 'crater', pose: 'punch', cast: 'none' }, text: 'A fist that crosses the whole screen', comps: (o, el) => [melee(o, el, { visual: 'fist', range: 190, width: 80, knockback: 280 })] },
  fistrain: { form: 'fistrain', castMs: 80, style: { motion: 'straight', impact: 'burst', pose: 'punch', cast: 'none', trail: 'afterimage' }, text: 'A storm of fists', comps: (o, el) => [melee({ n: 8, ...o }, el, { visual: 'fist', range: 130, width: 90, knockback: 120 })] },
  uppercut: { form: 'uppercut', castMs: 90, style: { motion: 'straight', impact: 'pillar', pose: 'punch', cast: 'none' }, text: 'A rising blow that sends them skyward', comps: (o, el) => [melee({ ...o, s: o.s ?? 'knockup' }, el, { visual: 'fist', range: 80, width: 130, lunge: 30 })] },
  slam: { form: 'slam', castMs: 170, style: { motion: 'erupt', impact: 'crater', pose: 'slam', cast: 'stomp' }, text: 'Comes down hard and breaks the ground', comps: (o, el) => [melee({ ...o, s: o.s ?? 'stun' }, el, { visual: 'fist', range: 120, width: 130, lunge: 70, knockback: 200 })] },
  kickarc: { form: 'kickarc', castMs: 80, style: { motion: 'spin', impact: 'burst', pose: 'kick', cast: 'none' }, text: 'A spinning kick that scythes through them', comps: (o, el) => [melee({ n: 2, ...o }, el, { visual: 'fist', range: 100, width: 110, knockback: 160 })] },
  onepunch: { form: 'onepunch', castMs: 260, style: { motion: 'straight', impact: 'crater', pose: 'punch', cast: 'charge' }, text: 'One punch. The air behind it does the rest', comps: (o, el) => [melee(o, el, { visual: 'fist', range: 240, width: 150, knockback: 420 })] },
  tackle: { castMs: 40, style: { motion: 'straight', impact: 'crater', pose: 'punch', cast: 'none', trail: 'afterimage' }, text: 'Charges straight through', comps: (o, el) => [dash(o, el, { visual: 'fist', distance: 200, iframesMs: 100 })] },
  roar: { form: 'roar', castMs: 160, style: { motion: 'straight', impact: 'ring', pose: 'roar', cast: 'none' }, text: 'A roar that hits like a wall', comps: (o, el) => [melee({ n: 2, ...o, s: o.s ?? 'weaken' }, el, { visual: 'ring', range: 180, width: 160, knockback: 200 })] },
  whip: { form: 'whip', castMs: 90, style: { motion: 'wave', impact: 'cross', pose: 'throw', cast: 'none' }, text: 'Lashes out far and snaps back', comps: (o, el) => [melee({ n: 2, ...o }, el, { visual: 'vine', range: 210, width: 80, knockback: 40 })] },
  // ---- energy
  megabeam: { form: 'megabeam', castMs: 330, style: { motion: 'straight', impact: 'burst', pose: 'cast', cast: 'none', trail: 'sparkle' }, text: 'A beam that goes through everything', comps: (o, el) => [proj(o, el, { visual: 'beam', speed: 1400, pierce: 6, size: 2.2, lifetimeMs: 420 })] },
  orbthrust: { form: 'orbthrust', castMs: 140, style: { motion: 'spiral', impact: 'implode', pose: 'thrust', cast: 'charge' }, text: 'Drives a raging sphere into them, palm first', comps: (o, el) => [melee({ n: 3, ...o }, el, { visual: 'orb', range: 90, width: 90, lunge: 100, knockback: 260 })] },
  megaball: { form: 'megaball', castMs: 380, style: { motion: 'straight', impact: 'crater', pose: 'throw', cast: 'charge' }, text: 'Throws a sphere the size of a house', comps: (o, el) => [proj(o, el, { visual: 'orb', speed: 340, pierce: 4, size: 2.6, lifetimeMs: 1500 })] },
  disc: { form: 'disc', castMs: 160, style: { motion: 'spin', impact: 'cross', pose: 'throw', cast: 'charge' }, text: 'A spinning disc that cuts and keeps going', comps: (o, el) => [proj(o, el, { visual: 'ring', speed: 560, pierce: 5, size: 1.7, lifetimeMs: 950 })] },
  volley: { castMs: 90, style: { motion: 'straight', impact: 'burst', pose: 'shoot', cast: 'none' }, text: 'A rapid volley', comps: (o, el) => [proj({ n: 5, ...o }, el, { visual: 'orb', speed: 620, size: 0.9, lifetimeMs: 800 })] },
  shot: { castMs: 60, style: { motion: 'straight', impact: 'burst', pose: 'throw', cast: 'none' }, text: 'One quick shot', comps: (o, el) => [proj(o, el, { visual: 'orb', speed: 660, size: 1, lifetimeMs: 800 })] },
  seeker: { castMs: 120, style: { motion: 'wave', impact: 'sparkle', pose: 'cast', cast: 'none' }, text: 'Finds its own way to them', comps: (o, el) => [proj({ n: 3, ...o }, el, { visual: 'orb', speed: 430, homing: 0.8, size: 1, lifetimeMs: 1500 })] },
  boomerang: { castMs: 90, style: { motion: 'boomerang', impact: 'burst', pose: 'throw', cast: 'none' }, text: 'Flies out, strikes, and comes back to the hand', comps: (o, el) => [proj(o, el, { visual: 'blade', speed: 560, pierce: 3, size: 1.5, lifetimeMs: 650 })] },
  ricochet: { castMs: 90, style: { motion: 'chain', impact: 'cross', pose: 'throw', cast: 'none' }, text: 'Leaps from one foe to the next', comps: (o, el) => [proj(o, el, { visual: 'bolt', speed: 700, bounce: 4, size: 1.2, lifetimeMs: 1100 })] },
  kickball: { castMs: 90, style: { motion: 'straight', impact: 'burst', pose: 'kick', cast: 'none' }, text: 'Struck clean, and it does not stop at the first one', comps: (o, el) => [proj(o, el, { visual: 'ball', speed: 760, pierce: 1, size: 1.2, lifetimeMs: 1000 })] },
  curveball: { castMs: 110, style: { motion: 'wave', impact: 'burst', pose: 'kick', cast: 'none' }, text: 'Bends around the wall and finds the corner', comps: (o, el) => [proj(o, el, { visual: 'ball', speed: 620, curve: 90, homing: 0.55, bounce: 1, size: 1.2, lifetimeMs: 1300 })] },
  lob: { castMs: 120, style: { motion: 'arc', impact: 'crater', pose: 'throw', cast: 'none' }, text: 'Lobbed high, lands hard', comps: (o, el) => [proj(o, el, { visual: 'ball', speed: 430, gravity: 700, bounce: 1, splitOnHit: 2, size: 1.3, lifetimeMs: 1400 })] },
  gunfire: { form: 'gunfire', castMs: 60, style: { motion: 'straight', impact: 'burst', pose: 'shoot', cast: 'none', trail: 'none' }, text: 'Opens fire', comps: (o, el) => [proj({ n: 4, ...o }, el, { visual: 'arrow', speed: 1300, size: 0.7, spreadDeg: 10, lifetimeMs: 420 })] },
  breath: { form: 'breath', castMs: 160, style: { motion: 'stream', impact: 'burst', pose: 'roar', cast: 'none' }, text: 'Breathes out and leaves nothing standing', comps: (o, el) => [melee({ n: 5, ...o }, el, { visual: 'flame', range: 210, width: 120, knockback: 50 })] },
  dragon: { form: 'dragon', castMs: 280, style: { motion: 'wave', impact: 'burst', pose: 'slash', cast: 'flare' }, text: 'Looses a dragon that devours everything on its path', comps: (o, el) => [proj(o, el, { visual: 'beast', speed: 460, pierce: 6, homing: 0.25, size: 2.4, lifetimeMs: 1300 })] },
  wave: { form: 'wave', castMs: 220, style: { motion: 'wave', impact: 'splash', pose: 'cast', cast: 'circle' }, text: 'Sweeps the whole field with a rolling wave', comps: (o, el) => [proj(o, el, { visual: 'wave', speed: 400, pierce: 7, size: 2.4, lifetimeMs: 1000 })] },
  // ---- the ground and the sky
  dome: { form: 'dome', castMs: 220, style: { motion: 'orbit', impact: 'ring', pose: 'channel', cast: 'glyph' }, text: 'Everything inside the sphere is theirs', comps: (o, el) => [zone(o, el, { placement: 'self', radius: 140, durationMs: 500, tickMs: 500 })] },
  skybolt: { form: 'skybolt', castMs: 170, style: { motion: 'rain', impact: 'pillar', pose: 'cast', cast: 'glyph' }, text: 'Calls it down from the sky onto their heads', comps: (o, el) => [zone({ x: 1, ...o }, el, { radius: 85, visual: 'bolt' })] },
  meteor: { form: 'meteor', castMs: 260, style: { motion: 'rain', impact: 'crater', pose: 'cast', cast: 'glyph' }, text: 'The sky falls on them', comps: (o, el) => [zone(o, el, { radius: 125, durationMs: 900, tickMs: 300, visual: 'fireball' })] },
  spikes: { form: 'spikes', castMs: 130, style: { motion: 'erupt', impact: 'shatter', pose: 'slam', cast: 'stomp' }, text: 'Bursts from the ground in a racing line', comps: (o, el) => [melee({ n: 2, ...o }, el, { visual: 'spike', range: 230, width: 80, knockback: 130 })] },
  grasp: { form: 'grasp', castMs: 160, style: { motion: 'erupt', impact: 'implode', pose: 'cast', cast: 'glyph' }, text: 'Closes around them and crushes', comps: (o, el) => [zone({ ...o, s: o.s ?? 'root' }, el, { radius: 70, durationMs: 700, tickMs: 350, visual: 'vine' }, 0.4)] },
  vortex: { form: 'vortex', castMs: 200, style: { motion: 'spiral', impact: 'implode', pose: 'cast', cast: 'charge' }, text: 'Pulls everything toward one point', comps: (o, el) => [zone(o, el, { radius: 110, durationMs: 1200, tickMs: 300, slowPct: 50, visual: 'orb' })] },
  // ---- these take a while to come back
  field: { castMs: 260, cooldownMs: 9000, style: { motion: 'orbit', impact: 'ring', pose: 'channel', cast: 'glyph' }, text: 'Holds the ground for a while', comps: (o, el) => [zone(o, el, { placement: 'self', radius: 130, durationMs: 5000, tickMs: 500, slowPct: 20 })] },
  timestop: { form: 'timestop', castMs: 260, cooldownMs: 16000, style: { motion: 'orbit', impact: 'ring', pose: 'channel', cast: 'glyph' }, text: 'Everything stops. Except them', comps: (o, el) => [zone({ ...o, s: 'stun' }, el, { placement: 'self', radius: 210, durationMs: 2200, tickMs: 550, slowPct: 70 }, 0.6)] },
  aura: { form: 'aura', castMs: 260, cooldownMs: 24000, style: { motion: 'erupt', impact: 'pillar', pose: 'roar', cast: 'flare' }, text: 'Power floods out and the body follows', comps: (o) => buffs(o, 'atk,speed', 12000) },
  become: { form: 'aura', castMs: 420, cooldownMs: 40000, style: { motion: 'erupt', impact: 'pillar', pose: 'roar', cast: 'flare' }, text: 'Becomes something greater', comps: (o, _el, kind) => [{ type: 'transform', visual: o.v ?? 'flame', durationMs: kind === 'ultimate' ? 16000 : 12000, atkPct: 32, defPct: 20, sizeMult: Math.min(2.2, 1.15 * (o.x ?? 1)) }] },
  pet: { castMs: 320, cooldownMs: 16000, style: { motion: 'orbit', impact: 'ring', pose: 'summon', cast: 'circle' }, text: 'Calls {n} to fight alongside', comps: (o) => [{ type: 'summon', visual: o.v ?? 'clone', count: o.n ?? 1, durationMs: 14000, behavior: o.b ?? 'melee', hpPct: o.b === 'wall' ? 80 : 35, powerPct: o.b === 'healer' ? 3 : 40, actionMs: o.b === 'healer' ? 2000 : 900, ...(o.a ? { attackVisual: o.a } : {}) }] },
  heal: { castMs: 320, cooldownMs: 13000, style: { motion: 'orbit', impact: 'sparkle', pose: 'channel', cast: 'flare' }, text: 'Gets back on their feet', comps: (o) => [{ type: 'heal', target: 'self', pct: 16, visual: o.v ?? 'food' }] },
  wall: { castMs: 220, cooldownMs: 9000, style: { motion: 'erupt', impact: 'shatter', pose: 'slam', cast: 'stomp' }, text: 'Raises a wall nothing gets through', comps: (o) => [{ type: 'terrain', visual: o.v ?? 'wall', shape: 'wall', width: 40, durationMs: 6000, damagePct: 0 }] },
  blink: { castMs: 0, cooldownMs: 3500, style: { motion: 'blink', impact: 'ring', pose: 'thrust', cast: 'none', trail: 'afterimage' }, text: 'Not there any more', comps: (o, el) => [dash({ ...o, s: 'none' }, el, { visual: 'ring', distance: 250, iframesMs: 320, damagePct: 30 })] },
};
/** Forms that are support moves whatever the kit calls them. */
export const SUPPORT_FORMS = new Set(['blink']);
