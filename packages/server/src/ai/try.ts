// ============================================================================
// Manual playground for the Fate Director.
//
//   GEMINI_API_KEY=... npx tsx packages/server/src/ai/try.ts <method> [name...]
//   (or GROQ_API_KEY / OPENROUTER_API_KEY / FATE_OLLAMA_URL / ANTHROPIC_API_KEY;
//    FATE_AI_PROVIDER=groq picks one)
//
//   methods: judge <word> | skills <name> [jobIndex] | event <name> <name>... |
//            quest <name> [name|destiny|hidden|party] | npc <name> | all <name>
//
// Without a key it prints what the offline director returns (null) so you can
// see the fallback path. Names are run through a tiny fake genome builder.
// ============================================================================
import type { DeedVector, EventContext, ForgeInput, NameGenome, QuestContext, Rank } from '@fate/shared';
import { createAiDirector } from './index';

const ZERO_DEEDS: DeedVector = {
  brawl: 0.6, precision: 0.3, arcane: 0.1, guard: 0.2, bond: 0.4, mentor: 0, greed: 0.1, wander: 0.5,
  violence: 0.3, survival: 0.7, boss: 0.4, defiance: 0,
};

function fakeGenome(display: string, rank: Rank = 'A'): NameGenome {
  return {
    canonical: display.toLowerCase(), display, algoVersion: 'try', birthRank: rank, rankPower: 70,
    scores: { C: 80, A: 70, P: 60, Q: 70, J: 0, words: 1, fusion: 1, score: 75 },
    conceptTier: 6, elements: ['none'], archetype: 'ordinary', tags: [display.toLowerCase()], concept: display,
    temperament: 'playful',
    palette: { primary: '#ffffff', secondary: '#000000', accent: '#ff0000', skin: '#f0c090', hair: '#332211', glow: '#ffee88' },
    appearance: { bodyType: 'average', hairStyle: 1, eyeStyle: 1, outfit: 'jacket', headwear: 'none', accessory: 'none', weapon: 'none', auraStyle: 'none' },
    flags: [], seed: '0123456789abcdef',
  };
}

async function main(): Promise<void> {
  const [method = 'all', ...args] = process.argv.slice(2);
  const ai = createAiDirector({ log: (...a) => console.error('[ai]', ...a) });
  const s0 = ai.stats();
  console.log(`online=${ai.online} providers=${s0.providers.join(' -> ') || 'none'} models=${JSON.stringify(s0.models)}`);
  const name = args[0] ?? 'Messi';
  const t0 = Date.now();
  let t = t0;
  let hits = 0;
  const show = (label: string, v: unknown) => {
    const st = ai.stats();
    const by = v === null ? 'nobody: procedural fallback' : st.cacheHits > hits ? 'cache' : st.lastProvider ?? 'transport';
    hits = st.cacheHits;
    console.log(`\n== ${label} (${Date.now() - t}ms, answered by ${by})\n${JSON.stringify(v, null, 2)}`);
    t = Date.now();
  };

  if (method === 'judge' || method === 'all') {
    const concept = await ai.judgeName(name);
    show(`judgeName(${name})`, concept);
  }
  if (method === 'look' || method === 'all') {
    show(`designLook(${name})`, await ai.designLook!(name, { concept: name, tags: [], archetype: 'ordinary' }));
  }
  if (method === 'skills' || method === 'all') {
    const genome = fakeGenome(name);
    const judged = await ai.judgeName(name);
    hits = ai.stats().cacheHits;
    if (judged) Object.assign(genome, { tags: judged.tags ?? genome.tags, concept: judged.concept ?? name, archetype: judged.archetype ?? genome.archetype });
    const input: ForgeInput = {
      genome, rank: 'A', rankPower: 70, jobIndex: Number(args[1] ?? 1), level: 10, deeds: ZERO_DEEDS, previousSkills: [],
    };
    show(`ideateSkills(${name}, job ${input.jobIndex})`, await ai.ideateSkills(input));
  }
  if (method === 'event' || method === 'all') {
    const names = args.length > 1 ? args : ['Luffy', 'Naruto', 'Pebble'];
    const ctx: EventContext = {
      mapId: 'm1', mapName: 'Henesys Fields', biome: 'meadow', serverHour: 21,
      players: names.map((n, i) => ({
        id: `p${i}`, name: n, rank: (i < 2 ? 'S' : 'D') as Rank, rankPower: 80, tags: [n.toLowerCase(), i < 2 ? 'icon' : 'stone'],
        elements: [], archetype: 'ordinary',
      })),
      recentEvents: ['resonance:clash_of_legends (two S icons, different archetypes)'],
    };
    show('directEvent', await ai.directEvent(ctx));
  }
  if (method === 'quest' || method === 'all') {
    const ctx: QuestContext = {
      playerName: name, concept: name, tags: [name.toLowerCase()], rank: 'B', level: 34, jobTitle: 'Street Striker',
      kind: (args[1] as QuestContext['kind']) ?? 'name', mapNames: ['Mossy Hollow', 'Ember Pass'], mobNames: ['Moss Slime', 'Cinder Imp'],
    };
    show(`writeQuest(${ctx.kind})`, await ai.writeQuest(ctx));
  }
  if (method === 'npc' || method === 'all') {
    show('npcLine', await ai.npcLine({ npcName: 'Old Brann', npcRole: 'blacksmith', playerName: name, rank: 'C', concept: name, recent: ['slew a Moss Golem'] }));
  }
  console.log('\nstats', ai.stats());
}

main().catch((e) => { console.error(e); process.exit(1); });
