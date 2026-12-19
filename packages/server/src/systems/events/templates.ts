// ============================================================================
// Hand-authored world event templates (spec s5 §4, filtered by the binding
// overrides: events belong to the strong, no uprisings / rebels / underdog
// spoils). Each template knows WHEN names resonate (match) and WHAT happens
// (plan): waves, bosses, arenas, weather, objectives, rewards and memory.
// The AI Director may re-skin any plan or invent a new one on top.
// ============================================================================
import type { Element, EventDecision, MapDef, Rng, WorldEventSnap } from '@fate/shared';
import { RANK_INDEX } from '@fate/shared';
import type { Chronicle, Landmark } from './chronicle';
import type { MobQuery } from './mobs';
import {
  atLeast, distinctCarriers, has, strongFirst, withFamily, type Family, type Profile,
} from './profile';

export type Tier = EventDecision['tier'];
export const TIERS: Tier[] = ['local', 'regional', 'global', 'mythic'];

export interface Group {
  map: MapDef;
  players: Profile[];
  now: number;
  /** server hour 0..23 */
  hour: number;
  chronicle: Chronicle;
}

export interface Match {
  /** the protagonists whose names caused the resonance (strongest first) */
  triggers: Profile[];
  /** 0..100 how strongly the names resonate */
  affinity: number;
  /** the tier this template wants; the engine may lower it */
  tier: Tier;
  /** human/AI readable reason */
  note: string;
  /** set for once-ever combos (acrostics, first S+S meetings, moon cycles) */
  onceKey?: string;
  vars: Record<string, string>;
}

export interface WaveSpec {
  /** display name; `{mob}` is replaced with the real mob's name */
  name: string;
  query: MobQuery;
  count: number;
  scale?: number;
  boss?: boolean;
}

export type Hook = 'clash' | 'risen' | 'judgment' | 'decree' | 'caravan' | 'luck';

export interface EventPlan {
  title: string;
  description: string;
  omen: string;
  durationSec: number;
  weather?: WorldEventSnap['weather'];
  skyTint?: string;
  arena?: boolean;
  waves: WaveSpec[];
  /** clear: defeat every wave · kills: reach `need` event kills · survive: endure until the end */
  objective: { kind: 'clear' | 'kills' | 'survive'; need?: number };
  /** XP multiplier for every mob kill on the map while the event lives */
  xpBoost?: number;
  hook?: Hook;
  reward: {
    mult: number;
    /** item ids; `a|b` means "a if the game has it, else b" */
    itemIds?: string[];
    triggerTitle?: string;
    titleDays?: number;
    landmark?: Omit<Landmark, 'at' | 'by'>;
  };
  successText: string;
  failText: string;
}

export interface EventTemplate {
  id: string;
  /** resonance family from the spec (Opposites, Kinship, Rival Icons, ...) */
  family: string;
  tier: Tier;
  /** base probability per uncertainty window */
  chance: number;
  /** cosmetic / safe enough to run in towns (sanctuaries) */
  sanctuarySafe?: boolean;
  /** catch-all template: only chosen when no specific resonance is ready */
  generic?: boolean;
  match(g: Group): Match | null;
  plan(m: Match, g: Group, rng: Rng): EventPlan;
}

// ---- helpers -----------------------------------------------------------------

const names = (ps: Profile[]) => ps.map((p) => p.name);
const sCount = (ps: Profile[]) => ps.filter((p) => p.rank === 'S').length;
const strongest = (ps: Profile[]) => [...ps].sort(strongFirst)[0];
const anyStrong = (ps: Profile[]) => ps.some((p) => atLeast(p, 'A'));

/** Tier the protagonists can carry: S+S global, S+S+S mythic, A+S / A+A regional. */
function tierFor(ps: Profile[], wanted: Tier): Tier {
  const s = sCount(ps);
  const a = ps.filter((p) => p.rank === 'A').length;
  const cap: Tier = s >= 3 ? 'mythic' : s >= 2 ? 'global' : s + a >= 2 ? 'regional' : 'local';
  return TIERS[Math.min(TIERS.indexOf(wanted), TIERS.indexOf(cap))];
}

function pairOf(g: Group, a: Family, b: Family): Profile[] | null {
  const ps = distinctCarriers(g.players, [a, b]);
  return ps && anyStrong(ps) ? ps.sort(strongFirst) : null;
}

function inSameParty(ps: Profile[]): boolean {
  return !!ps[0]?.partyId && ps.every((p) => p.partyId === ps[0].partyId);
}

function m(triggers: Profile[], affinity: number, wanted: Tier, note: string, vars: Record<string, string> = {}, onceKey?: string): Match {
  const t = [...triggers].sort(strongFirst);
  return { triggers: t, affinity, tier: tierFor(t, wanted), note, vars: { a: t[0]?.name ?? '', b: t[1]?.name ?? '', ...vars }, onceKey };
}

/** Novelty / once-ever key for a template and its protagonists. */
export function comboKey(templateId: string, ps: Profile[]): string {
  return `${templateId}:${ps.map((p) => p.id).sort().join('+')}`;
}

const tierMult = (t: Tier) => ({ local: 1, regional: 1.6, global: 2.5, mythic: 4 })[t];

/** Lunar phase 0..1 (0 = new, 0.5 = full) from a known new moon. */
export function moonPhase(now: number): { phase: number; cycle: number } {
  const SYNODIC = 29.530588853 * 86_400_000;
  const t = (now - 947_182_440_000) / SYNODIC;
  return { phase: t - Math.floor(t), cycle: Math.floor(t) };
}

export const ACROSTIC_WORDS = new Set([
  'SUN', 'SKY', 'SEA', 'ICE', 'ASH', 'OAK', 'GOD', 'ORB', 'ARC', 'ZEN', 'FOX', 'OWL', 'ELF', 'JOY', 'RAY',
  'FIRE', 'STAR', 'MOON', 'HOPE', 'LION', 'WOLF', 'KING', 'SOUL', 'FATE', 'NOVA', 'RUNE', 'SAGE', 'HERO', 'MYTH',
  'DAWN', 'DUSK', 'GLOW', 'ECHO', 'IRON', 'GOLD', 'RUBY', 'JADE', 'LUCK', 'ROSE', 'WIND', 'RAIN', 'SNOW', 'TIDE',
  'STORM', 'BLADE', 'CROWN', 'LIGHT', 'DREAM', 'FLAME', 'TITAN', 'ANGEL', 'MAGIC', 'NIGHT', 'GHOST', 'HEART',
  'FROST', 'EMBER', 'SPIRIT', 'LEGEND', 'DRAGON', 'THRONE', 'EMPIRE', 'ORACLE', 'PHOENIX',
]);

function permutations<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [arr];
  return arr.flatMap((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p]));
}

function isMirror(a: string, b: string): boolean {
  if (a.length < 3 || a === b) return false;
  if ([...a].reverse().join('') === b) return true;
  return [...a].sort().join('') === [...b].sort().join('');
}

// ---- the templates ---------------------------------------------------------------

export const TEMPLATES: EventTemplate[] = [
  {
    id: 'clash_of_legends', family: 'Rival Icons', tier: 'global', chance: 0.25,
    match(g) {
      const icons = withFamily(g.players, 'icon').filter((p) => atLeast(p, 'A'));
      for (let i = 0; i < icons.length; i++)
        for (let j = i + 1; j < icons.length; j++)
          if (icons[i].archetype !== icons[j].archetype && (icons[i].rank === 'S' || icons[j].rank === 'S'))
            return m([icons[i], icons[j]], 95, 'global', `two legends, ${icons[i].name} and ${icons[j].name}, share one map`);
      return null;
    },
    plan(mt, g) {
      const [a, b] = mt.triggers;
      return {
        title: 'Clash of Legends',
        description: `The sky cracks over ${g.map.name}. ${a.name} and ${b.name} cannot share one legend. Choose a side, cut through the echoes, then witness the duel.`,
        omen: `The music falters. Two names hum on ${g.map.name} like drawn blades…`,
        durationSec: 720, weather: 'storm', skyTint: '#3a2a5a', arena: true,
        waves: [
          { name: `Echo of ${a.name}`, query: { shapes: ['spirit', 'knight'] }, count: 6, scale: 1.2 },
          { name: `Echo of ${b.name}`, query: { shapes: ['spirit', 'knight'] }, count: 6, scale: 1.2 },
        ],
        objective: { kind: 'clear' }, hook: 'clash',
        reward: { mult: 1.4, triggerTitle: `Legend of ${g.map.name}`, titleDays: 7, landmark: { name: `Statue of {winner}`, kind: 'statue' } },
        successText: '{winner} stands as the Legend of ' + g.map.name + '.',
        failText: 'The echoes outlived the legends. The sky seals itself, unimpressed.',
      };
    },
  },
  {
    id: 'eclipse', family: 'Opposites', tier: 'regional', chance: 0.18,
    match(g) {
      const ps = pairOf(g, 'light', 'shadow');
      return ps ? m(ps, 85, 'regional', `light (${ps.find((p) => has(p, 'light'))?.name}) meets shadow`) : null;
    },
    plan(mt, g) {
      const light = mt.triggers.find((p) => has(p, 'light')) ?? mt.triggers[0];
      const shadow = mt.triggers.find((p) => p !== light) ?? mt.triggers[1];
      const scars = g.chronicle.scars(g.map.id);
      return {
        title: 'Eclipse',
        description: `${shadow.name}'s shadow swallows ${light.name}'s sun. Every creature of ${g.map.name} turns Eclipsed: twice as fierce, dropping Eclipse Shards.`,
        omen: 'Birds fall silent. The sun begins to look… bitten.',
        durationSec: 480, weather: 'eclipse', skyTint: scars > 3 ? '#140a24' : '#2a1840',
        waves: [
          { name: 'Eclipsed {mob}', query: { local: true }, count: 8, scale: 1.3 },
          { name: 'Eclipsed {mob}', query: { local: true }, count: 10, scale: 1.35 },
          { name: 'Corona Wraith', query: { elements: ['dark', 'void'], shapes: ['spirit'] }, count: 1, scale: 2.2, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 1.2, itemIds: ['mat_eclipse_shard|mat_spirit_dust'], landmark: { name: 'Eclipse Scar', kind: 'scar' } },
        successText: 'The sun returns, a little paler than before.', failText: 'The Eclipse withdraws on its own terms.',
      };
    },
  },
  {
    id: 'judgment_day', family: 'Divine', tier: 'global', chance: 0.2,
    match(g) {
      const divine = withFamily(g.players, 'divine').find((p) => atLeast(p, 'A') && p.rankPower >= 70);
      if (!divine) return null;
      const other = g.players.filter((p) => p !== divine && p.rank === 'S').sort(strongFirst)[0];
      return other ? m([divine, other], 90, 'global', `${divine.name}, a divine name, is witnessed by ${other.name}`, { divine: divine.name }) : null;
    },
    plan(mt, g) {
      const divine = mt.vars.divine;
      return {
        title: 'Judgment Day',
        description: `A pillar of light descends on ${g.map.name}. Scales hang in the sky and every soul is weighed. The Avatar of ${divine} awaits challengers.`,
        omen: `A choir no one can see begins to hum ${divine}'s name.`,
        durationSec: 600, weather: 'stars', skyTint: '#fff2c0', arena: true,
        waves: [
          { name: 'Seraph of the Scales', query: { elements: ['light'], shapes: ['spirit'] }, count: 6, scale: 1.4 },
          { name: `Avatar of ${divine}`, query: { elements: ['light', 'lightning'] }, count: 1, scale: 3, boss: true },
        ],
        objective: { kind: 'clear' }, hook: 'judgment',
        reward: { mult: 1.5, triggerTitle: 'Unjudged', titleDays: 14, landmark: { name: `Shrine of ${divine}`, kind: 'shrine' } },
        successText: `The Avatar of ${divine} kneels. Heaven notes who stood tall.`,
        failText: `The Avatar of ${divine} ascends untouched. Judgment stands.`,
      };
    },
  },
  {
    id: 'steam_storm', family: 'Opposites', tier: 'local', chance: 0.15,
    match(g) {
      const ps = pairOf(g, 'fire', 'ice');
      return ps && inSameParty(ps) ? m(ps, 70, 'local', 'fire and ice march in one party') : null;
    },
    plan(mt, g) {
      return {
        title: 'Steam Storm',
        description: `Where ${mt.vars.a}'s and ${mt.vars.b}'s powers meet, white steam floods ${g.map.name}. Platforms run slick; Steam Elementals rise. Every kill teaches more.`,
        omen: 'The air turns warm and wet. Something hisses beneath the ground.',
        durationSec: 360, weather: 'steam', skyTint: '#d8e4ea',
        waves: [
          { name: 'Steam Elemental', query: { elements: ['water', 'fire', 'ice'], shapes: ['spirit', 'slime'] }, count: 8 },
          { name: 'Boiling {mob}', query: { local: true }, count: 10, scale: 1.15 },
        ],
        objective: { kind: 'kills', need: 22 }, xpBoost: 1.5,
        reward: { mult: 1, itemIds: ['mat_steam_core|mat_frost_crystal'] },
        successText: 'The steam settles into a warm, glittering dew.', failText: 'The steam drifts away, unspent.',
      };
    },
  },
  {
    id: 'sovereign_caravan', family: 'Patronage', tier: 'regional', chance: 0.12,
    match(g) {
      if (g.map.town) return null;
      const sov = g.players.filter((p) => p.rank === 'S').sort(strongFirst)[0];
      if (!sov) return null;
      const recruits = g.players.filter((p) => RANK_INDEX[p.rank] <= RANK_INDEX.B && Math.abs(p.x - sov.x) < 900);
      return recruits.length >= 2 ? m([sov], 60 + Math.min(30, recruits.length * 5), 'regional', `${sov.name} travels with ${recruits.length} retainers`, { sov: sov.name }) : null;
    },
    plan(mt, g) {
      const sov = mt.vars.sov;
      return {
        title: 'Sovereign Caravan',
        description: `${sov}'s caravan crosses ${g.map.name}, banners high. Raiders smell gold. Lesser ranks may serve as escorts and share the Sovereign's largesse.`,
        omen: `Horns in the distance. ${sov}'s banners crest the hill.`,
        durationSec: 480, weather: 'none', skyTint: '#f2d27a',
        waves: [
          { name: 'Caravan Raider', query: { shapes: ['knight', 'imp', 'wolf'] }, count: 8, scale: 1.1 },
          { name: 'Raider Captain', query: { shapes: ['knight'] }, count: 1, scale: 2, boss: true },
          { name: 'Caravan Raider', query: { shapes: ['knight', 'imp', 'wolf'] }, count: 10, scale: 1.15 },
        ],
        objective: { kind: 'clear' }, hook: 'caravan',
        reward: { mult: 1.2, triggerTitle: 'Caravan Lord', titleDays: 7 },
        successText: `${sov}'s caravan passes safely. Escorts are paid in Glyph.`, failText: `${sov}'s caravan pushes on, lighter by a few chests.`,
      };
    },
  },
  {
    id: 'omen', family: 'Solo Omen', tier: 'local', chance: 0.1, sanctuarySafe: true,
    match(g) {
      const sov = g.players.find((p) => p.rank === 'S' && p.rankPower >= 90);
      return sov ? m([sov], 50, 'local', `${sov.name}, a peak Sovereign, walks here`, { sov: sov.name }) : null;
    },
    plan(mt, g) {
      return {
        title: 'Omen',
        description: `Clouds part around ${mt.vars.sov}. Monsters of ${g.map.name} bow or flee. Those who witness it feel luck settle on their shoulders.`,
        omen: 'Something approaches…', durationSec: 180, weather: 'stars', skyTint: '#1c2440',
        waves: [], objective: { kind: 'survive' }, hook: 'luck',
        reward: { mult: 0.4 },
        successText: `The world remembers that ${mt.vars.sov} passed by.`, failText: '',
      };
    },
  },
  {
    id: 'pack_hunt', family: 'Kinship', tier: 'local', chance: 0.12,
    match(g) {
      const beasts = withFamily(g.players, 'beast');
      const parties = new Map<string, Profile[]>();
      for (const b of beasts) if (b.partyId) parties.set(b.partyId, [...(parties.get(b.partyId) ?? []), b]);
      for (const ps of parties.values()) if (ps.length >= 3 && anyStrong(ps)) return m(ps, 75, 'local', 'a pack of beast-names hunts together');
      return null;
    },
    plan(mt, g) {
      return {
        title: 'Pack Hunt',
        description: `A red moon rises over ${g.map.name}. ${names(mt.triggers).join(', ')} feel the old hunger. Somewhere an Alpha answers the howl.`,
        omen: 'A howl rolls across the hills. The moon blushes red.',
        durationSec: 600, weather: 'none', skyTint: '#6a1010',
        waves: [
          { name: 'Moonstruck {mob}', query: { shapes: ['wolf', 'bat'] }, count: 8, scale: 1.2 },
          { name: 'The Alpha', query: { shapes: ['wolf', 'dragon'] }, count: 1, scale: 2.6, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 1.1, itemIds: ['cos_pet_egg|mat_wolf_pelt'], landmark: { name: `${mt.vars.a}'s Den`, kind: 'sign' } },
        successText: 'The Alpha falls; the pack howls a name into the night.', failText: 'The Alpha melts back into the dark, still hungry.',
      };
    },
  },
  {
    id: 'pirates_tide', family: 'Kinship', tier: 'local', chance: 0.15,
    match(g) {
      const pirates = withFamily(g.players, 'pirate');
      return pirates.length >= 2 && anyStrong(pirates) ? m(pirates.slice(0, 3), 70, 'regional', 'pirate names gather') : null;
    },
    plan(mt, g) {
      return {
        title: "Pirate's Tide",
        description: `The tide climbs ${g.map.name} and a ghost ship drops anchor. Its drowned crew guard a chest; whoever fights hardest takes the largest share.`,
        omen: 'Gulls scream. A foghorn sounds where there is no sea.',
        durationSec: 720, weather: 'rain', skyTint: '#3a5a7a',
        waves: [
          { name: 'Drowned {mob}', query: { elements: ['water'], local: true }, count: 8, scale: 1.15 },
          { name: 'Drowned Deckhand', query: { shapes: ['knight', 'imp'] }, count: 8, scale: 1.2 },
          { name: 'Ghost Captain', query: { elements: ['water', 'spirit'], shapes: ['knight', 'spirit'] }, count: 1, scale: 2.4, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 1.2, itemIds: ['cos_pirate_hat|mat_fate_thread'], landmark: { name: `${mt.vars.a}'s Anchor`, kind: 'sign' } },
        successText: 'The chest cracks open. Shares go to the boldest blades.', failText: 'The ghost ship sails off with its chest.',
      };
    },
  },
  {
    id: 'shinobi_trial', family: 'Kinship', tier: 'local', chance: 0.15,
    match(g) {
      const ninjas = withFamily(g.players, 'ninja');
      return ninjas.length >= 2 && anyStrong(ninjas) ? m(ninjas.slice(0, 3), 70, 'local', 'shinobi names sense one another') : null;
    },
    plan(mt, g) {
      return {
        title: 'Shinobi Trial',
        description: `Leaves cover ${g.map.name}. NPCs vanish. Shadow Wardens test ${names(mt.triggers).join(' and ')}: strike fast, die never.`,
        omen: 'A single leaf falls upward.', durationSec: 420, weather: 'petals', skyTint: '#2f4a2a',
        waves: [
          { name: 'Shadow Warden', query: { shapes: ['knight', 'imp'], elements: ['dark'] }, count: 6, scale: 1.25 },
          { name: 'Shadow Warden', query: { shapes: ['knight', 'imp'], elements: ['dark'] }, count: 8, scale: 1.3 },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 1.1, triggerTitle: 'Unseen', titleDays: 7 },
        successText: 'The Wardens bow and dissolve into leaves.', failText: 'The Wardens slip away. The trial is not passed.',
      };
    },
  },
  {
    id: 'life_and_death', family: 'Opposites', tier: 'local', chance: 0.15,
    match(g) {
      const ps = pairOf(g, 'life', 'death') ?? pairOf(g, 'nature', 'death');
      return ps ? m(ps, 80, 'regional', 'life and death stand on one field', { life: (ps.find((p) => has(p, 'life') || has(p, 'nature')) ?? ps[0]).id }) : null;
    },
    plan(mt, g) {
      return {
        title: 'Life and Death',
        description: `Flowers burst on one side of ${g.map.name}; the earth dies on the other. Fallen monsters rise again as Risen, unless life itself strikes them down.`,
        omen: 'Half the grass greens, half the grass greys.', durationSec: 600, weather: 'ash', skyTint: '#4a3a2a',
        waves: [
          { name: 'Withered {mob}', query: { local: true }, count: 10, scale: 1.1 },
          { name: 'Bloomguard {mob}', query: { elements: ['nature'] }, count: 6, scale: 1.2 },
        ],
        objective: { kind: 'kills', need: 26 }, hook: 'risen',
        reward: { mult: 1.1, itemIds: ['mat_seed_of_rebirth|mat_living_vine'], landmark: { name: 'The Half-Bloom', kind: 'tree' } },
        successText: 'The dead lie still. A single tree marks the border.', failText: 'The field stays half-dead until morning.',
      };
    },
  },
  {
    id: 'storm_crown', family: 'Triad', tier: 'regional', chance: 0.1,
    match(g) {
      const ps = distinctCarriers(g.players, ['fire', 'water', 'wind']);
      return ps && anyStrong(ps) ? m(ps, 88, 'global', 'fire, water and wind form a triad') : null;
    },
    plan(mt, g) {
      return {
        title: 'Storm Crown',
        description: `A tricolour storm crowns ${g.map.name}. Three Throne Guardians rise for ${names(mt.triggers).join(', ')}. Break all three and a Crown Fragment falls.`,
        omen: 'Red, blue and white lightning braid together above the clouds.', durationSec: 900, weather: 'storm', skyTint: '#283048', arena: true,
        waves: [
          { name: 'Throne Guardian of Flame', query: { elements: ['fire'] }, count: 1, scale: 2.3, boss: true },
          { name: 'Throne Guardian of Tide', query: { elements: ['water', 'ice'] }, count: 1, scale: 2.3, boss: true },
          { name: 'Throne Guardian of Gale', query: { elements: ['wind', 'lightning'] }, count: 1, scale: 2.3, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 2, itemIds: ['mat_crown_fragment|mat_throne_gold'], landmark: { name: 'Three Thrones', kind: 'statue' } },
        successText: 'The thrones shatter. A Crown Fragment glitters in the rain.', failText: 'The storm keeps its crown.',
      };
    },
  },
  {
    id: 'blood_moon', family: 'Calendar', tier: 'global', chance: 1,
    match(g) {
      const { phase, cycle } = moonPhase(g.now);
      if (Math.abs(phase - 0.5) > 0.017 || g.map.town) return null; // ~1 day around the full moon
      const strong = g.players.filter((p) => atLeast(p, 'A')).sort(strongFirst);
      return strong.length ? m(strong.slice(0, 2), 70, 'global', 'the full moon rises', {}, `blood_moon:${cycle}`) : null;
    },
    plan(_mt, g) {
      return {
        title: 'Blood Moon',
        description: `The full moon bleeds over ${g.map.name}. Lunar beasts roam, dark names grow louder, and the night pays in lunar silver.`,
        omen: 'The moon swells, and reddens.', durationSec: 900, weather: 'none', skyTint: '#5a0a14',
        waves: [
          { name: 'Lunar {mob}', query: { elements: ['dark'], local: true }, count: 10, scale: 1.3 },
          { name: 'Lunar Sovereign', query: { elements: ['dark', 'void'] }, count: 1, scale: 3, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 1.5, itemIds: ['mat_lunar_silver|mat_ancient_rune'] },
        successText: 'The Lunar Sovereign falls; the moon pales to silver.', failText: 'The Blood Moon sets on its own schedule.',
      };
    },
  },
  {
    id: 'royal_audience', family: 'Royalty', tier: 'regional', chance: 0.15,
    match(g) {
      const royals = withFamily(g.players, 'royal');
      return royals.length >= 2 && anyStrong(royals) ? m(royals.slice(0, 2), 80, 'regional', `${royals[0].name} and ${royals[1].name} both claim a crown`) : null;
    },
    plan(mt, g) {
      return {
        title: 'Royal Audience',
        description: `A palace unfolds above ${g.map.name}. ${mt.vars.a} and ${mt.vars.b} must prove their right to rule: whoever defeats more Court Challengers issues a Decree over this land.`,
        omen: 'Trumpets. A red carpet unrolls across the sky.', durationSec: 600, weather: 'petals', skyTint: '#e8c060',
        waves: [
          { name: 'Court Challenger', query: { shapes: ['knight'] }, count: 10, scale: 1.2 },
          { name: 'Court Challenger', query: { shapes: ['knight'] }, count: 12, scale: 1.25 },
        ],
        objective: { kind: 'kills', need: 20 }, hook: 'decree',
        reward: { mult: 1.2, triggerTitle: 'Decree-Giver', titleDays: 7, landmark: { name: 'Throne of {winner}', kind: 'statue' } },
        successText: '{winner} issues a Decree: this land prospers in their name.', failText: 'The court adjourns. No decree today.',
      };
    },
  },
  {
    id: 'mirror_names', family: 'Lexical', tier: 'local', chance: 0.3,
    match(g) {
      const strong = g.players.filter((p) => atLeast(p, 'B'));
      for (const a of strong)
        for (const b of g.players)
          if (a !== b && isMirror(a.canonical, b.canonical) && (atLeast(a, 'A') || atLeast(b, 'A')))
            return m([a, b], 85, 'local', `${a.name} and ${b.name} are mirror names`);
      return null;
    },
    plan(mt, g) {
      const [a, b] = mt.triggers;
      return {
        title: 'Mirror Names',
        description: `A vast mirror splits ${g.map.name}. ${a.name} and ${b.name} face each other's reflections. Shatter the Mirror-born to step back through.`,
        omen: 'Puddles show a different sky.', durationSec: 300, weather: 'stars', skyTint: '#9ab8d8',
        waves: [
          { name: `Mirror of ${b.name}`, query: { shapes: ['spirit', 'knight'] }, count: 5, scale: 1.3 },
          { name: `Mirror of ${a.name}`, query: { shapes: ['spirit', 'knight'] }, count: 5, scale: 1.3 },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 1, triggerTitle: 'Reflection', titleDays: 30 },
        successText: 'The mirror cracks into a thousand glittering shards.', failText: 'The mirror fogs over and fades.',
      };
    },
  },
  {
    id: 'clan_convergence', family: 'Clan', tier: 'regional', chance: 0.12,
    match(g) {
      const clans = new Map<string, Profile[]>();
      for (const p of g.players) if (p.clanId) clans.set(p.clanId, [...(clans.get(p.clanId) ?? []), p]);
      for (const ps of clans.values()) {
        if (ps.length < 5 || !anyStrong(ps)) continue;
        const counts = new Map<string, number>();
        for (const p of ps) for (const e of p.elements) counts.set(e, (counts.get(e) ?? 0) + 1);
        const [el, n] = [...counts.entries()].filter(([e]) => e !== 'none').sort((a, b) => b[1] - a[1])[0] ?? [];
        if (el && n && n >= 5) return m(ps.filter((p) => p.elements.includes(el as Element)), 75, 'regional', `a clan converges under ${el}`, { element: el });
      }
      return null;
    },
    plan(mt, g) {
      const el = mt.vars.element;
      return {
        title: 'Clan Convergence',
        description: `The clan's banner burns into the sky above ${g.map.name}. A ${el} Clan Beast answers the call of ${mt.triggers.length} kindred names.`,
        omen: 'A banner unfurls from nowhere.', durationSec: 900, skyTint: '#2a3a5a',
        waves: [{ name: `Clan Beast of ${el[0].toUpperCase()}${el.slice(1)}`, query: { elements: [el as Element], shapes: ['dragon', 'wolf', 'golem'] }, count: 1, scale: 3, boss: true }],
        objective: { kind: 'clear' },
        reward: { mult: 1.3, landmark: { name: 'Clan Banner', kind: 'sign' } },
        successText: 'The Clan Beast bows to its summoners.', failText: 'The Clan Beast returns to the banner, unbroken.',
      };
    },
  },
  {
    id: 'acrostic_awakening', family: 'Lexical', tier: 'local', chance: 1, sanctuarySafe: true,
    match(g) {
      const parties = new Map<string, Profile[]>();
      for (const p of g.players) if (p.partyId) parties.set(p.partyId, [...(parties.get(p.partyId) ?? []), p]);
      for (const ps of parties.values()) {
        if (ps.length < 3 || ps.length > 6 || !ps.some((p) => atLeast(p, 'B'))) continue;
        for (const perm of permutations(ps)) {
          const word = perm.map((p) => p.name[0].toUpperCase()).join('');
          if (ACROSTIC_WORDS.has(word)) {
            const key = `acrostic:${[...ps].map((p) => p.id).sort().join('+')}`;
            return m(perm, 100, 'local', `the party's initials spell ${word}`, { word }, key);
          }
        }
      }
      return null;
    },
    plan(mt, g) {
      const word = mt.vars.word;
      return {
        title: 'Acrostic Awakening',
        description: `Golden letters blaze above ${g.map.name}: ${word.split('').join(' · ')}. The names ${names(mt.triggers).join(', ')} spell a word, and the word answers.`,
        omen: 'Letters drift in the air like embers.', durationSec: 120, weather: 'stars', skyTint: '#f6d36b',
        waves: [], objective: { kind: 'survive' }, hook: 'luck',
        reward: { mult: 0.8, triggerTitle: `Of the ${word[0]}${word.slice(1).toLowerCase()}`, titleDays: 365 },
        successText: `The Codex records the word ${word}, spelled by living names.`, failText: '',
      };
    },
  },
  {
    id: 'kinship_trial', family: 'Kinship', tier: 'local', chance: 0.12, generic: true,
    match(g) {
      const by = new Map<string, Profile[]>();
      for (const p of g.players) if (p.archetype !== 'ordinary') by.set(p.archetype, [...(by.get(p.archetype) ?? []), p]);
      for (const [arch, ps] of by) if (ps.length >= 2 && anyStrong(ps)) return m(ps.slice(0, 3), 65, 'local', `${arch} names recognise kin`, { arch });
      return null;
    },
    plan(mt, g) {
      const arch = mt.vars.arch;
      const Arch = arch[0].toUpperCase() + arch.slice(1);
      return {
        title: `Trial of the ${Arch}s`,
        description: `The ${arch} names ${names(mt.triggers).join(' and ')} stir an old rite on ${g.map.name}. The Trial Master tests whether they are worthy of their kind.`,
        omen: `An old ${arch} hymn hums in the wind.`, durationSec: 480, skyTint: '#3a4a3a',
        waves: [
          { name: `${Arch}'s Shade`, query: { shapes: ['spirit', 'knight'] }, count: 6, scale: 1.2 },
          { name: `Trial Master of ${Arch}s`, query: {}, count: 1, scale: 2.2, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 1 },
        successText: `The Trial Master names them true ${arch}s.`, failText: 'The rite fades unanswered.',
      };
    },
  },
  {
    id: 'elemental_fusion', family: 'Element Fusion', tier: 'local', chance: 0.15,
    match(g) {
      const combos: [Family, Family, string, NonNullable<WorldEventSnap['weather']>, string][] = [
        ['fire', 'wind', 'Firestorm', 'ash', '#8a3a1a'],
        ['water', 'lightning', 'Thunder Tide', 'storm', '#1a3a6a'],
        ['earth', 'nature', 'Verdant Quake', 'petals', '#3a5a2a'],
        ['ice', 'wind', 'Blizzard', 'snow', '#c8d8f0'],
        ['fire', 'earth', 'Magma Rift', 'ash', '#6a2a0a'],
        ['light', 'lightning', 'Radiant Storm', 'storm', '#e8e0a0'],
      ];
      for (const [a, b, title, weather, sky] of combos) {
        const ps = pairOf(g, a, b);
        if (ps) return m(ps, 72, 'local', `${a} and ${b} fuse into ${title}`, { title, weather, sky, ea: a, eb: b });
      }
      return null;
    },
    plan(mt, g) {
      const el = [mt.vars.ea, mt.vars.eb] as Element[];
      return {
        title: mt.vars.title,
        description: `${mt.vars.a}'s ${mt.vars.ea} and ${mt.vars.b}'s ${mt.vars.eb} collide over ${g.map.name} and become a third thing: ${mt.vars.title}. Its elementals must be tamed.`,
        omen: `The air tastes of ${mt.vars.ea} and ${mt.vars.eb}.`, durationSec: 420,
        weather: mt.vars.weather as WorldEventSnap['weather'], skyTint: mt.vars.sky,
        waves: [
          { name: `${mt.vars.title} Elemental`, query: { elements: el, shapes: ['spirit', 'golem'] }, count: 8, scale: 1.2 },
          { name: `Heart of the ${mt.vars.title}`, query: { elements: el }, count: 1, scale: 2.2, boss: true },
        ],
        objective: { kind: 'clear' }, xpBoost: 1.25,
        reward: { mult: 1 },
        successText: `The ${mt.vars.title} calms into a glittering haze.`, failText: `The ${mt.vars.title} blows itself out.`,
      };
    },
  },
  {
    id: 'celestial_alignment', family: 'Triad', tier: 'regional', chance: 0.1,
    match(g) {
      const ps = distinctCarriers(g.players, ['sun', 'moon', 'star']);
      return ps && anyStrong(ps) ? m(ps, 95, 'global', 'sun, moon and star align', {}, undefined) : null;
    },
    plan(mt, g) {
      return {
        title: 'Celestial Alignment',
        description: `Sun, Moon and Star align over ${g.map.name}: ${names(mt.triggers).join(', ')}. The Herald of the Spheres descends to test the alignment.`,
        omen: 'Day and night share the sky.', durationSec: 720, weather: 'stars', skyTint: '#2a2a6a', arena: true,
        waves: [
          { name: 'Starborn {mob}', query: { elements: ['light'], local: true }, count: 8, scale: 1.3 },
          { name: 'Herald of the Spheres', query: { elements: ['light', 'void'] }, count: 1, scale: 3, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 2, itemIds: ['mat_star_fragment|mat_starlight_ingot'], landmark: { name: 'Observatory of Three', kind: 'shrine' } },
        successText: 'The spheres hum one chord. The alignment is remembered.', failText: 'The spheres drift apart.',
      };
    },
  },
  {
    id: 'conclave_of_sovereigns', family: 'Sovereigns', tier: 'mythic', chance: 0.2, generic: true,
    match(g) {
      const sovs = g.players.filter((p) => p.rank === 'S').sort(strongFirst);
      if (sovs.length < 2) return null;
      const trio = sovs.slice(0, 3);
      // the first meeting of a set of Sovereigns is mythic; later meetings are global
      const first = !g.chronicle.comboSeen(comboKey('conclave_of_sovereigns', trio));
      return m(trio, first ? 100 : 82, first || trio.length >= 3 ? 'mythic' : 'global', `${trio.length} Sovereigns meet${first ? ' for the first time' : ''}`);
    },
    plan(mt, g) {
      return {
        title: 'Conclave of Sovereigns',
        description: `${names(mt.triggers).join(' and ')} meet on ${g.map.name}. The world itself sends a trial worthy of Sovereigns, and every lesser name is called to serve.`,
        omen: 'Every bell in every town rings at once.', durationSec: 900, weather: 'stars', skyTint: '#ffd84a', arena: true,
        waves: [
          { name: "Sovereign's Herald", query: { shapes: ['knight', 'spirit'] }, count: 10, scale: 1.4 },
          { name: 'World Trial: {mob}', query: {}, count: 1, scale: 3.4, boss: true },
        ],
        objective: { kind: 'clear' },
        reward: { mult: 2.2, triggerTitle: 'Conclave Sovereign', titleDays: 30, landmark: { name: 'Conclave Stones', kind: 'statue' } },
        successText: 'The World Trial falls. The Sovereigns are written larger.', failText: 'The trial withdraws. The Sovereigns part, unbowed.',
      };
    },
  },
];

/** AI-invented event: a bare frame the Director fills from its decision. */
export const AI_VISION_ID = 'ai_vision';

export function templateById(id: string): EventTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export { tierMult };
