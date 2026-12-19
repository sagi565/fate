// ============================================================================
// Motif library + matching: which semantic families does a name belong to?
// ============================================================================
import { hash32, type Archetype, type Element, type NameGenome, type StatusId } from '@fate/shared';
import { ELEMENTAL } from './elements';
import { EVERYDAY } from './everyday';
import { HEROES } from './heroes';
import { MYTH } from './myth';
import { NATURE } from './nature';
import { ICONS } from './icons';
import { personaFor } from './personas';
import { UNIVERSAL } from './universal';
import { br, idn, motif, myth, pa, sig, ult, ut, type Motif } from './types';

export * from './types';
export { PERSONA_MOTIFS, personaFor, nameFeel } from './personas';

/** The semantic library (the universal kit is not a meaning, so it is not listed here). */
export const MOTIFS: Motif[] = [...ICONS, ...EVERYDAY, ...NATURE, ...MYTH, ...ELEMENTAL, ...HEROES];
const BY_ID = new Map(MOTIFS.map((m) => [m.id, m]));
export function motifById(id: string): Motif | undefined { return BY_ID.get(id); }

export const ELEMENT_MOTIF: Record<Element, string> = {
  none: 'ordinary', fire: 'fire', water: 'ocean', earth: 'earth', wind: 'wind', lightning: 'storm', ice: 'ice',
  light: 'light', dark: 'shadow', nature: 'tree', void: 'void', metal: 'metal', spirit: 'ghost',
};
export const ARCHETYPE_MOTIF: Record<Archetype, string> = {
  celestial: 'star', mage: 'wizard', reaper: 'death', brawler: 'boxer', knight: 'knight', pirate: 'pirate', ninja: 'ninja',
  trickster: 'clown', beast: 'wolf', summoner: 'summoner', monk: 'monk', striker: 'speed', sage: 'book', chef: 'chef',
  ranger: 'archer', warlord: 'warrior', ordinary: 'ordinary', glitch: 'glitch', artisan: 'smith', bard: 'music',
};

export interface MotifMatch { motif: Motif; score: number }

/** Split "BlackBear" / "black_bear" / "Moon Light" into lowercase words. */
export function nameParts(display: string): string[] {
  return display.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

/** Minimum score for a motif to count as "the name means this". */
export const MATCH_THRESHOLD = 3.5;

export function scoreMotif(m: Motif, g: NameGenome): number {
  const canonical = g.canonical.toLowerCase().replace(/[^a-z0-9]/g, '');
  const parts = nameParts(g.display);
  const tags = g.tags.map((t) => t.toLowerCase());
  const concept = g.concept.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  let s = 0;
  for (const key of m.keys) {
    const k = key.toLowerCase();
    const flat = k.replace(/\s+/g, '');
    if (canonical === flat) s += 10;
    else if (parts.includes(k)) s += 6;
    else if (flat.length >= 4 && canonical.includes(flat)) s += 3 + Math.min(2, (flat.length - 4) * 0.4);
    const ti = tags.indexOf(k);
    if (ti >= 0) s += ti === 0 ? 6 : ti === 1 ? 5 : 4;
    if (concept.includes(k)) s += 2;
  }
  if (m.archetypes?.includes(g.archetype)) s += 1;
  if (m.elements[0] === g.elements[0]) s += 0.8;
  else if (g.elements.some((e) => m.elements.includes(e))) s += 0.4;
  return Math.round(s * 100) / 100;
}

export function rankMotifs(g: NameGenome): MotifMatch[] {
  return MOTIFS.map((motif) => ({ motif, score: scoreMotif(motif, g) }))
    .sort((a, b) => b.score - a.score || a.motif.id.localeCompare(b.motif.id));
}

export interface MotifSet {
  primary: Motif;
  /** Weighted secondary sources: second meaning, element, archetype. */
  sources: { motif: Motif; weight: number }[];
  /** True when no motif matched the meaning and a word-motif was synthesised. */
  generic: boolean;
}

const cache = new Map<string, MotifSet>();

export function motifsFor(g: NameGenome): MotifSet {
  const key = `${g.seed}:${g.canonical}:${g.tags.join(',')}:${g.archetype}:${g.elements.join(',')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const ranked = rankMotifs(g);
  const matched = ranked.filter((r) => r.score >= MATCH_THRESHOLD);
  const generic = matched.length === 0;
  // an ordinary given name (Bob, Kevin, Sarah) means no power by itself: fate gives it an everyday calling
  const person = g.archetype === 'ordinary' || (!generic && matched[0].motif.id === 'ordinary')
    || (generic && (g.flags.includes('person') || g.tags.includes('given_name')));
  const primary = person ? personaFor(g) : generic ? wordMotif(g) : matched[0].motif;
  const sources: MotifSet['sources'] = [{ motif: primary, weight: 1 }];
  const push = (m: Motif | undefined, weight: number) => { if (m && !sources.some((s) => s.motif.id === m.id)) sources.push({ motif: m, weight }); };
  if (person) {
    if (!generic && matched[0].motif.id !== 'ordinary') push(matched[0].motif, 0.5);
    push(wordMotif(g), 0.4);
    push(motifById('ordinary'), 0.35);
  }
  if (matched[1] && matched[1].score >= Math.max(MATCH_THRESHOLD, matched[0].score * 0.4)) push(matched[1].motif, 0.5);
  push(motifById(ARCHETYPE_MOTIF[g.archetype]), generic ? 0.6 : 0.3);
  push(motifById(ELEMENT_MOTIF[g.elements[0] ?? 'none']), generic ? 0.5 : 0.3);
  if (g.elements[1]) push(motifById(ELEMENT_MOTIF[g.elements[1]]), 0.2);
  // last resorts: the name's own word-kit and the universal techniques — so no role ever runs dry
  if (!generic && !person) push(wordMotif(g), 0.12);
  push(UNIVERSAL, 0.15);
  const set = { primary, sources, generic };
  if (cache.size > 2000) cache.clear();
  cache.set(key, set);
  return set;
}

// ---------------------------------------------------------------------------
// Word motif: any name, even nonsense, gets a coherent kit built from the word
// itself + its element + an everyday prop chosen by fate.
// ---------------------------------------------------------------------------
interface ElementKit { orb: string; adj: string; status: StatusId; beast: string; field: string; weapon: string }
const ELEMENT_KIT: Record<Element, ElementKit> = {
  none: { orb: 'spark', adj: 'Bright', status: 'stun', beast: 'echo spirit', field: 'shockwave', weapon: 'fist' },
  fire: { orb: 'cinder orb', adj: 'Burning', status: 'burn', beast: 'salamander', field: 'blaze', weapon: 'flaming blade' },
  water: { orb: 'water orb', adj: 'Tidal', status: 'slow', beast: 'water spirit', field: 'whirlpool', weapon: 'trident' },
  earth: { orb: 'stone', adj: 'Stone', status: 'stun', beast: 'rock golem', field: 'quake', weapon: 'stone hammer' },
  wind: { orb: 'wind blade', adj: 'Gale', status: 'knockup', beast: 'wind sprite', field: 'tornado', weapon: 'wind blade' },
  lightning: { orb: 'lightning bolt', adj: 'Thunder', status: 'shock', beast: 'ball lightning', field: 'static field', weapon: 'spark blade' },
  ice: { orb: 'ice shard', adj: 'Frost', status: 'chill', beast: 'snow golem', field: 'blizzard', weapon: 'ice blade' },
  light: { orb: 'light orb', adj: 'Radiant', status: 'blind', beast: 'light wisp', field: 'holy aura', weapon: 'light blade' },
  dark: { orb: 'shadow orb', adj: 'Shadow', status: 'weaken', beast: 'shadow double', field: 'darkness field', weapon: 'shadow blade' },
  nature: { orb: 'seed', adj: 'Verdant', status: 'root', beast: 'sapling', field: 'thorn field', weapon: 'vine whip' },
  void: { orb: 'void orb', adj: 'Void', status: 'silence', beast: 'void tentacle', field: 'gravity well', weapon: 'rift blade' },
  metal: { orb: 'steel blade', adj: 'Iron', status: 'bleed', beast: 'iron golem', field: 'blade storm', weapon: 'steel sword' },
  spirit: { orb: 'spirit wisp', adj: 'Spirit', status: 'chill', beast: 'spirit', field: 'haunted mist', weapon: 'spirit blade' },
};
const STATUS_VERB: Record<StatusId, string> = {
  stun: 'stun', burn: 'burn', slow: 'slow', knockup: 'knocks them up', shock: 'shock', chill: 'chill', blind: 'blind',
  weaken: 'weaken', root: 'roots them', silence: 'silence', bleed: 'bleed', freeze: 'freeze', poison: 'poison', confuse: 'confuse', slip: 'slip',
};
const PROPS = ['mug', 'brick', 'umbrella', 'paper plane', 'yo-yo', 'frisbee', 'teapot', 'boot', 'lantern', 'bell', 'kettle', 'shovel', 'boomerang', 'rubber duck', 'snow globe', 'dice', 'skillet', 'compass', 'horseshoe', 'key'];

function titleWord(display: string): string {
  const w = nameParts(display)[0] ?? 'Nameless';
  const t = w.charAt(0).toUpperCase() + w.slice(1);
  return t.length > 12 ? t.slice(0, 12) : t;
}

export function wordMotif(g: NameGenome): Motif {
  const W = titleWord(g.display);
  const el = g.elements[0] ?? 'none';
  const k = ELEMENT_KIT[el];
  const st = STATUS_VERB[k.status];
  const prop = PROPS[hash32(`${g.seed}:prop`) % PROPS.length];
  const P = prop.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return motif({
    id: `word:${g.canonical}`, keys: [g.canonical], elements: [el], archetypes: [g.archetype],
    titles: ['Wanderer', `${k.adj} Seeker`, `${k.adj} Adept`, `${k.adj} Knight`, `${k.adj} Champion`, `${W}, the Named`],
    basic: [`${W} Jab`, `creates: ${k.weapon}; motion: quick strike`],
    skills: [
      sig(`${W} Bolt`, `creates: ${k.orb}; motion: fired fast; onHit: may ${st}`, `The first word of "${W}" spoken aloud.`, { evolve: [`${W} Lance`, `${k.adj} ${W}`, `${W} Unbound`, `High ${W} Lance`, `${W}, Written`] }),
      br(`Thrown ${P}`, `creates: ${prop}; motion: thrown, bouncing; onHit: may stun`, 'It was the closest thing at hand.', { minJob: 1, except: ['icon'] }),
      br(`${W} Burst`, `creates: ${k.field}; behavior: erupts around you; onHit: ${st}`, `Everything near ${W} feels it.`, { minJob: 1, deeds: ['violence', 'brawl'] }),
      br(`${W} Rush`, `motion: dashes forward; onHit: ${st}`, 'Momentum is a kind of magic.', { minJob: 1, deeds: ['wander'] }),
      br(`${k.adj} Edge`, `creates: ${k.weapon}; motion: slashes in a combo; onHit: ${st}`, 'Sharp as a name.', { minJob: 2, deeds: ['brawl'] }),
      br(`Echo of ${W}`, `creates: two echo clones; motion: splits into; behavior: fights beside you, mimics your blows`, 'Say it twice. It answers twice.', { minJob: 2, deeds: ['bond'] }),
      ut(`${W} Step`, 'motion: blinks forward, teleports', 'A step the world didn’t see.', { minJob: 1 }),
      pa(`${W}’s Resolve`, `behavior: resolve, raising attack and defense`, 'A name, worn like armor.', { minJob: 2 }),
      idn(`${W}’s Familiar`, `creates: ${k.beast}; motion: summons; behavior: fights beside you`, `It came when you said "${W}".`, { minJob: 3 }),
      ult(`${W} Unbound`, `creates: huge ${k.field}; behavior: engulfs everything; onHit: ${st}`, 'The name, at full volume.', { minJob: 4 }),
      myth(`${W}, Written in Fate`, `motion: transforms into a giant avatar of ${W} | creates: rain of ${k.orb}s; motion: rains down; onHit: ${st}`, 'Fate finally learned how to spell it.', { minJob: 5 }),
    ],
  });
}
