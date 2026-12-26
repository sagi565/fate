// ============================================================================
// Procedural quest writing: name motifs (what a name MEANS becomes what its
// quest asks), plus NPC "name echoes". Used whenever the AI Director is
// offline, slow or out of budget — and as the mechanical skeleton the AI's
// prose is bound to.
// ============================================================================
import type { MapDef, MobDef, NameGenome, Rank, Rng } from '@fate/shared';
import { RANK_CLASS_NAME } from '@fate/shared';
import type { Family, Profile } from '../events/profile';
import { has } from '../events/profile';

export type ObjectiveKind = 'kill' | 'collect' | 'visit' | 'survive' | 'level' | 'talk';

export interface ObjectiveSpec {
  kind: ObjectiveKind;
  label: string;
  need: number;
  mobIds?: string[];
  anyMob?: boolean;
  boss?: boolean;
  mapId?: string;
  npcId?: string;
}

export interface QuestBlueprint {
  title: string;
  description: string;
  objectives: ObjectiveSpec[];
}

export interface Field {
  /** level-appropriate hunting grounds for the player, best first */
  maps: MapDef[];
  /** mobs living there, keyed by map */
  mobsOf: (map: MapDef) => MobDef[];
}

interface Motif {
  test: (p: Profile, g: NameGenome) => boolean;
  build: (n: string, f: FieldPick, rng: Rng, p: Profile) => QuestBlueprint;
}

/** One concrete pick from the player's field. */
export interface FieldPick {
  map: MapDef;
  mob: MobDef;
  /** a second, different map when the field has one */
  far: MapDef;
  count: (lo: number, hi: number) => number;
}

const tagged = (g: NameGenome, ...words: string[]) => g.tags.some((t) => words.includes(t)) || words.includes(g.canonical);
const fam = (...fs: Family[]) => (p: Profile) => fs.some((f) => has(p, f));

const kill = (f: FieldPick, n: number, label: string): ObjectiveSpec => ({ kind: 'kill', label, need: n, mobIds: [f.mob.id] });
const visit = (m: MapDef, label = `Reach ${m.name}`): ObjectiveSpec => ({ kind: 'visit', label, need: 1, mapId: m.id });
const survive = (m: MapDef, secs: number, label: string): ObjectiveSpec => ({ kind: 'survive', label, need: secs, mapId: m.id });
const collect = (f: FieldPick, n: number, label: string): ObjectiveSpec => ({ kind: 'collect', label, need: n, mobIds: [f.mob.id] });

const MOTIFS: Motif[] = [
  {
    test: (_p, g) => tagged(g, 'football', 'soccer', 'ball', 'goal', 'striker', 'sport', 'messi', 'ronaldo') || g.archetype === 'striker',
    build: (n, f) => ({
      title: 'Training Ground',
      description: `${n}, a name like yours is measured in goals. The ${f.mob.name}s of ${f.map.name} make fine defenders. Curve a few past them.`,
      objectives: [kill(f, f.count(12, 20), `Score past ${f.mob.name}s`)],
    }),
  },
  {
    test: fam('nature'),
    build: (n, f) => ({
      title: 'Roots Run Deep',
      description: `Every root remembers the name ${n}. Walk to ${f.far.name}, then clear the ${f.mob.name}s choking the young saplings of ${f.map.name}.`,
      objectives: [visit(f.far, `Listen to the roots of ${f.far.name}`), kill(f, f.count(10, 16), `Clear ${f.mob.name}s from the saplings`)],
    }),
  },
  {
    test: fam('fire'),
    build: (n, f) => ({
      title: 'Kindling',
      description: `A fire needs fuel, ${n}. The ${f.mob.name}s of ${f.map.name} will burn bright enough.`,
      objectives: [kill(f, f.count(14, 22), `Set ${f.mob.name}s alight`)],
    }),
  },
  {
    test: fam('ice'),
    build: (n, f) => ({
      title: 'Cold Open',
      description: `${n}, stand in ${f.map.name} until the frost knows your name, then put the ${f.mob.name}s to sleep.`,
      objectives: [survive(f.map, f.count(60, 120), `Endure the cold of ${f.map.name}`), kill(f, f.count(8, 12), `Freeze ${f.mob.name}s`)],
    }),
  },
  {
    test: fam('water', 'pirate'),
    build: (n, f, _rng, p) => ({
      title: has(p, 'pirate') ? 'Plunder' : 'Tidewalker',
      description: `The tide carries the name ${n} to ${f.far.name}. Follow it, and take what the ${f.mob.name}s hoard.`,
      objectives: [visit(f.far), collect(f, f.count(6, 10), `Plunder trinkets from ${f.mob.name}s`)],
    }),
  },
  {
    test: fam('divine'),
    build: (n, f) => ({
      title: `Pilgrimage of ${n}`,
      description: `The faithful whisper ${n} in their prayers. Walk the pilgrim road through ${f.far.name} and ${f.map.name}, and cleanse it of ${f.mob.name}s.`,
      objectives: [visit(f.far, `Pray at ${f.far.name}`), visit(f.map, `Pray at ${f.map.name}`), kill(f, f.count(10, 15), `Cleanse ${f.mob.name}s`)],
    }),
  },
  {
    test: fam('royal'),
    build: (n, f) => ({
      title: 'Tour of the Realm',
      description: `A ruler named ${n} must be seen by the people. Ride to ${f.far.name}, then show the ${f.mob.name}s of ${f.map.name} whose land this is.`,
      objectives: [visit(f.far, `Hold court in ${f.far.name}`), kill(f, f.count(12, 18), `Remind ${f.mob.name}s of the crown`)],
    }),
  },
  {
    test: fam('light'),
    build: (n, f) => ({
      title: 'Lantern Oath',
      description: `Where ${n} walks, the dark retreats. Keep the lantern lit in ${f.map.name} and drive the ${f.mob.name}s from its glow.`,
      objectives: [survive(f.map, f.count(60, 90), 'Keep the lantern lit'), kill(f, f.count(8, 12), `Drive back ${f.mob.name}s`)],
    }),
  },
  {
    test: fam('shadow', 'ninja'),
    build: (n, f) => ({
      title: 'Walk Unseen',
      description: `Shadows part for ${n}. Slip into ${f.far.name} and strike the ${f.mob.name}s of ${f.map.name} before they ever see you.`,
      objectives: [visit(f.far, `Slip into ${f.far.name}`), kill(f, f.count(10, 14), `Strike ${f.mob.name}s from the dark`)],
    }),
  },
  {
    test: fam('death'),
    build: (n, f) => ({
      title: 'The Harvest',
      description: `Every name ends, ${n}. Yours just ends others first. Reap the ${f.mob.name}s of ${f.map.name}.`,
      objectives: [kill(f, f.count(16, 24), `Reap ${f.mob.name}s`)],
    }),
  },
  {
    test: fam('beast'),
    build: (n, f) => ({
      title: 'Hunting Grounds',
      description: `The pack would follow a name like ${n}. Mark ${f.map.name} as your territory.`,
      objectives: [kill(f, f.count(14, 20), `Hunt ${f.mob.name}s`), survive(f.map, f.count(45, 75), 'Hold your territory')],
    }),
  },
  {
    test: fam('lightning', 'wind'),
    build: (n, f) => ({
      title: 'Strike Twice',
      description: `They say lightning never strikes twice. They never met ${n}. Race to ${f.far.name}, then come down on the ${f.mob.name}s.`,
      objectives: [visit(f.far), kill(f, f.count(12, 18), `Thunderstrike ${f.mob.name}s`)],
    }),
  },
  {
    test: (_p, g) => g.archetype === 'chef' || tagged(g, 'food', 'chef', 'cook', 'banana', 'apple', 'cake', 'pizza', 'bread', 'fruit'),
    build: (n, f) => ({
      title: 'Secret Ingredient',
      description: `A dish worthy of the name ${n} needs something special from the ${f.mob.name}s of ${f.map.name}. Don't ask what.`,
      objectives: [collect(f, f.count(6, 10), `Gather ingredients from ${f.mob.name}s`)],
    }),
  },
  {
    test: (_p, g) => g.archetype === 'bard' || tagged(g, 'music', 'song', 'singer', 'melody', 'bard'),
    build: (n, f) => ({
      title: 'The Ballad Tour',
      description: `${n} needs an audience. Play in ${f.far.name} and ${f.map.name}. The ${f.mob.name}s are harsh critics.`,
      objectives: [visit(f.far, `Perform in ${f.far.name}`), kill(f, f.count(8, 12), `Silence heckling ${f.mob.name}s`)],
    }),
  },
  {
    test: (_p, g) => ['mage', 'sage', 'summoner'].includes(g.archetype),
    build: (n, f) => ({
      title: 'Ley Lines',
      description: `The ley lines hum the syllables of ${n}. Trace them from ${f.far.name} to ${f.map.name}, where ${f.mob.name}s feed on the flow.`,
      objectives: [visit(f.far, `Trace the ley line at ${f.far.name}`), kill(f, f.count(10, 14), `Sever ${f.mob.name}s from the flow`)],
    }),
  },
  {
    test: (_p, g) => ['brawler', 'monk', 'warlord', 'knight'].includes(g.archetype),
    build: (n, f) => ({
      title: 'A Hundred Fists',
      description: `A name like ${n} is earned one blow at a time. ${f.map.name} is full of ${f.mob.name}s who disagree.`,
      objectives: [kill(f, f.count(18, 26), `Defeat ${f.mob.name}s`)],
    }),
  },
];

/** Pick the motif for a name, or a meaning-of-the-name default. */
export function nameQuestBlueprint(p: Profile, g: NameGenome, pick: FieldPick, rng: Rng): QuestBlueprint {
  const fits = MOTIFS.filter((m) => m.test(p, g));
  if (fits.length) return fits[rng.int(0, fits.length - 1)].build(g.display, pick, rng, p);
  return {
    title: `The Meaning of ${g.display}`,
    description: `"${g.concept}". That is what the world hears when it hears ${g.display}. Prove it in ${pick.map.name}.`,
    objectives: [kill(pick, pick.count(10, 16), `Defeat ${pick.mob.name}s in ${pick.map.name}`)],
  };
}

export function dailyBlueprint(i: number, pick: FieldPick): QuestBlueprint {
  switch (i % 3) {
    case 0: return { title: `Cull the ${pick.mob.name}s`, description: `${pick.map.name} is overrun again. The town pays for every ${pick.mob.name} that stops breathing.`, objectives: [kill(pick, pick.count(15, 25), `Defeat ${pick.mob.name}s`)] };
    case 1: return { title: 'Patrol Route', description: `Walk the patrol through ${pick.far.name} and ${pick.map.name}. Show the banners.`, objectives: [visit(pick.far), visit(pick.map), kill(pick, pick.count(6, 10), `Disperse ${pick.mob.name}s`)] };
    default: return { title: 'Supply Run', description: `The apothecary needs parts only ${pick.mob.name}s carry.`, objectives: [collect(pick, pick.count(5, 9), `Collect parts from ${pick.mob.name}s`)] };
  }
}

export function destinyBlueprint(g: NameGenome, rank: Rank, pick: FieldPick): QuestBlueprint {
  return {
    title: `Destiny: ${g.display} Unwritten No More`,
    description: `At the fourth gate, every name meets its shadow. ${g.display}, the ${RANK_CLASS_NAME[rank]} whose name means "${g.concept}", must walk to ${pick.far.name}, face the Shadow of ${g.display} in ${pick.map.name}, and decide what the name will mean forever.`,
    objectives: [
      visit(pick.far, `Walk to ${pick.far.name} alone with your name`),
      { kind: 'kill', label: `Defeat the Shadow of ${g.display}`, need: 1, boss: true, mapId: pick.map.id },
      kill(pick, pick.count(20, 30), `Silence the ${pick.mob.name}s that whisper your name`),
    ],
  };
}

// ---- name echoes (NPC flavour) -----------------------------------------------------

const ECHOES: [Family | string, (n: string) => string][] = [
  ['divine', (n) => `${n}… I lowered my voice without meaning to. A name like that fills a room.`],
  ['royal', (n) => `Make way for ${n}. Shall I fetch a cushion, or will you be standing on ceremony?`],
  ['light', (n) => `The temple would give ${n} a discount. I'm not the temple, but I'll smile.`],
  ['shadow', (n) => `I keep one eye on the till while ${n} is about. Nothing personal.`],
  ['fire', (n) => `Mind the curtains, ${n}. Last fire-name in here cost me a whole stall.`],
  ['ice', (n) => `Brr. The tea went cold the moment ${n} walked in.`],
  ['nature', (n) => `My garden perked up this morning. Must have smelled ${n} coming.`],
  ['beast', (n) => `Easy, ${n}. Keep your claws off the furniture.`],
  ['pirate', (n) => `Captain ${n}! Keep your hands where I can see them, and your parrot too.`],
  ['ninja', (n) => `Where did you come from, ${n}? Never mind. I don't want to know.`],
  ['death', (n) => `${n}. Hm. I'll pay you in advance, in case.`],
  ['icon', (n) => `Wait. THE ${n}? Sign my apron, please.`],
];

const RANK_GREETING: Record<Rank, (n: string) => string> = {
  S: (n) => `Your Majesty ${n}. We are honoured beyond words.`,
  A: (n) => `Noble ${n}, welcome. Your house's name precedes you.`,
  B: (n) => `Sir ${n}. A knight's name, and a sturdy one.`,
  C: (n) => `Ah, ${n}. A good guild name. Work hard and it will grow.`,
  D: (n) => `${n}, is it? Common enough. Deeds will tell.`,
  E: (n) => `${n}… an unwritten name. Earn your ink, little one, and the world will learn to say it.`,
};

export function nameEcho(p: Profile, rank: Rank, rng: Rng): string {
  const fits = ECHOES.filter(([f]) => p.families.has(f as Family));
  if (fits.length && rng.chance(0.65)) return fits[rng.int(0, fits.length - 1)][1](p.name);
  return RANK_GREETING[rank](p.name);
}

export const HUNT_EPITHETS: Record<string, string[]> = {
  meadow: ['Old Thornhide', 'the Gilded', 'Meadowmaw the Elder'],
  forest: ['Gloomfang', 'the Whispering', 'Mossking'],
  city: ['the Gutter Prince', 'Lampblack'],
  desert: ['Sandmaw', 'the Mirage', 'Sunscorch'],
  snow: ['Rimeclaw', 'the Pale', 'Avalanche-born'],
  volcano: ['Cindermaw', 'the Molten', 'Ashcrown'],
  ruins: ['the Hollow King', 'Forgotten', 'Rune-eater'],
  sky: ['Stormwing', 'the Untethered'],
  abyss: ['the Lightless', 'Voidmother'],
  palace: ['the Usurper', 'Gilded Terror'],
  autumn: ['Russetmaw', 'the Last Harvest', 'Old Kindling'],
  coast: ['Saltjaw', 'the Wrecker', 'Tidebreaker'],
  coral: ['the Sunken', 'Pearlfang', 'Deepsinger'],
  storm: ['Thunderborn', 'the Unbowed', 'Skysplitter'],
  haunted: ['Gravewalker', 'the Unburied', 'Mournclaw'],
  crystal: ['Prismheart', 'the Flawless', 'Shardmother'],
  clockwork: ['the Overwound', 'Rustking', 'Geargrinder'],
  astral: ['the Unmapped', 'Starfall', 'Nightweaver'],
};
