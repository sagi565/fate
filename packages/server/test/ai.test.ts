import { describe, expect, it } from 'vitest';
import type { EventContext, ForgeInput, NameGenome } from '@fate/shared';
import { createAiDirector, isPornographic, maxTierFor, memoryKv, type JsonRequest, type LlmTransport } from '../src/ai';
import { RetryableAiError } from '../src/ai/transport';
import { sanitizeSkillIdeas } from '../src/ai/sanitize';
import { IDEATE_SKILLS_BRIEF } from '../src/ai/prompts';
import { forgeJob, SKILL_IDEA_SCHEMA } from '@fate/skill-forge';

type Responder = (req: JsonRequest, n: number) => unknown | Promise<unknown>;

function fakeTransport(respond: Responder): LlmTransport & { calls: JsonRequest[] } {
  const calls: JsonRequest[] = [];
  return {
    online: true,
    models: { smart: 'smart-model', fast: 'fast-model' },
    calls,
    async callJson(req) { calls.push(req); return respond(req, calls.length); },
  };
}

const genome = (display: string): NameGenome => ({
  canonical: display.toLowerCase(), display, algoVersion: 't', birthRank: 'A', rankPower: 60,
  scores: { C: 1, A: 1, P: 1, Q: 1, J: 0, words: 1, fusion: 1, score: 75 }, conceptTier: 6, elements: ['nature'],
  archetype: undefined as never, tags: ['roots', 'bark'], concept: 'a tree', temperament: 'serene',
  palette: { primary: '#000000', secondary: '#000000', accent: '#000000', skin: '#000000', hair: '#000000', glow: '#000000' },
  appearance: { bodyType: 'average', hairStyle: 0, eyeStyle: 0, outfit: 'robe', headwear: 'leaves', accessory: 'none', weapon: 'staff', auraStyle: 'leaves' },
  flags: [], seed: 'abc',
});

const forgeInput = (jobIndex = 1): ForgeInput => ({
  genome: genome('Tree'), rank: 'A', rankPower: 60, jobIndex, level: 10,
  deeds: { brawl: 0, precision: 0, arcane: 0.5, guard: 0.3, bond: 0, mentor: 0, greed: 0, wander: 0, violence: 0, survival: 0.9, boss: 0, defiance: 0 },
  previousSkills: [],
});

const idea = (name: string, kind = 'active') => ({
  name, fantasy: 'f', description: `${name} does a thing`, kind,
  mechanics: [{ creates: 'plant', motion: 'ground', behavior: 'summon-shooter', onHit: 'root', target: 'enemy', element: 'nature' }],
});

describe('AI director', () => {
  it('is offline without a key and answers null immediately', async () => {
    const ai = createAiDirector({ apiKey: null });
    expect(ai.online).toBe(false);
    const t0 = Date.now();
    expect(await ai.judgeName('Banana')).toBeNull();
    expect(await ai.ideateSkills(forgeInput())).toBeNull();
    expect(await ai.npcLine({ npcName: 'a', npcRole: 'shop', playerName: 'b', rank: 'E', concept: 'c', recent: [] })).toBeNull();
    expect(Date.now() - t0).toBeLessThan(50);
  });

  it('judges names, clamps values and caches persistently', async () => {
    const tr = fakeTransport(() => ({ C: 150, A: 70, P: -5, tier: 42, elements: ['NATURE', 'plasma', 'fire', 'ice'], archetype: 'wizard', tags: ['Tree!', 'plant', 'plant'], concept: 'a mighty tree', icon: false }));
    const kv = memoryKv();
    const ai = createAiDirector({ transport: tr, kv });
    const c = await ai.judgeName('Tree');
    expect(c).toMatchObject({ C: 100, A: 70, P: 0, tier: 10, elements: ['nature', 'fire'], archetype: 'ordinary', tags: ['tree', 'plant'] });
    expect(tr.calls[0].tier).toBe('fast');
    await ai.judgeName('tree');
    expect(tr.calls).toHaveLength(1); // LRU
    const ai2 = createAiDirector({ transport: fakeTransport(() => { throw new Error('should not be called'); }), kv });
    expect(await ai2.judgeName('TREE')).toMatchObject({ C: 100 }); // persistent KV
  });

  it('designs looks from closed lists only', async () => {
    const tr = fakeTransport(() => ({ gender: 'female', outfit: 'racing', hat: 'racing', holds: 'laser cannon', primary: '#D8302C', skin: 'pale', eyewear: '' }));
    const ai = createAiDirector({ transport: tr, kv: memoryKv() });
    expect(await ai.designLook!('Driver', { concept: 'a driver', tags: [], archetype: 'ordinary' })).toEqual({ gender: 'female', outfit: 'racing', hat: 'racing', primary: '#d8302c' });
    expect(await createAiDirector({ apiKey: null }).designLook!('Driver', { concept: '', tags: [], archetype: 'ordinary' })).toBeNull();
  });

  it('ideates skills from the meaning of the name, sanitized', async () => {
    const tr = fakeTransport(() => ({ skills: [idea('Sapling Sentinels'), idea('Root Snare'), idea('World Tree', 'ultimate'), idea('Root Snare')] }));
    const ai = createAiDirector({ transport: tr });
    const ideas = await ai.ideateSkills(forgeInput(1));
    expect(ideas?.map((i) => i.name)).toEqual(['Sapling Sentinels', 'Root Snare', 'World Tree']);
    expect(ideas?.[2].kind).toBe('active'); // ultimates only from the 3rd job
    expect(tr.calls[0].tier).toBe('smart');
    const payload = JSON.parse(tr.calls[0].user);
    expect(payload).toMatchObject({ name: 'Tree', tags: ['roots', 'bark'], ultimateAllowed: false });
    expect(payload.deeds).toEqual(['survival', 'arcane', 'guard']);
  });

  it('briefs the model with the Skill Forge contract and its ideas compile cleanly via forgeJob', async () => {
    expect(IDEATE_SKILLS_BRIEF).toContain(SKILL_IDEA_SCHEMA);
    // structured output: every mechanic key present, unused ones are ""
    const forgeIdea = (name: string, kind: string, m: Record<string, string>) => ({
      name, fantasy: `${name}, as only Tree could.`, description: `${name} in plain words.`, kind,
      mechanics: [{ creates: '', motion: '', behavior: '', onHit: '', target: '', element: '', ...m }],
    });
    const tr = fakeTransport(() => ({ skills: [
      forgeIdea('Sapling Sentinels', 'active', { creates: 'sapling turret', motion: 'summons', behavior: 'shoots seeds at foes', onHit: 'roots them', element: 'nature' }),
      forgeIdea('Root Snare', 'active', { creates: 'wall of thorns', motion: 'raises', behavior: 'lingers', onHit: 'roots them' }),
      forgeIdea('Seed Storm', 'active', { creates: 'seeds', motion: 'rains down from the sky', onHit: 'poison', element: 'nature' }),
      forgeIdea('Deep Roots', 'passive', { behavior: 'boosts defense and regeneration', target: 'self' }),
    ] }));
    const ai = createAiDirector({ transport: tr });
    const input = forgeInput(1);
    const ideas = await ai.ideateSkills(input);
    expect(ideas).toHaveLength(4);
    for (const i of ideas!) for (const m of i.mechanics) for (const v of Object.values(m)) expect(v).not.toBe('');
    const out = forgeJob(input, ideas);
    const names = out.newSkills.map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['Sapling Sentinels', 'Root Snare']));
    const sentinels = out.newSkills.find((s) => s.name === 'Sapling Sentinels')!;
    expect(sentinels.components.some((c) => c.type === 'summon')).toBe(true);
    for (const s of out.newSkills) expect(s.components.length).toBeGreaterThan(0);
  });

  it('rejects pornographic output and nothing else', () => {
    expect(isPornographic('A porn star kick')).toBe(true);
    expect(isPornographic('s e x appeal')).toBe(true);
    expect(isPornographic('Damn, the God of Sussex kicks Messi balls')).toBe(false);
    const ok = sanitizeSkillIdeas({ skills: [idea('Holy Smite'), idea('Hellfire')] }, { maxUltimates: 1 });
    expect(ok).toHaveLength(2);
    expect(sanitizeSkillIdeas({ skills: [idea('Nude Dance'), idea('Fine')] }, { maxUltimates: 1 })).toBeNull();
  });

  it('times out and falls back to null', async () => {
    const tr = fakeTransport(() => new Promise(() => undefined));
    const ai = createAiDirector({ transport: tr, timeouts: { npcLine: 60 } });
    const t0 = Date.now();
    expect(await ai.npcLine({ npcName: 'a', npcRole: 'shop', playerName: 'b', rank: 'E', concept: 'c', recent: [] })).toBeNull();
    expect(Date.now() - t0).toBeLessThan(500);
    expect(ai.stats().timeouts).toBe(1);
  });

  it('respects the per-minute budget', async () => {
    const tr = fakeTransport(() => ({ line: 'Hello there.' }));
    const ai = createAiDirector({ transport: tr, perMinute: 2 });
    const ask = (n: string) => ai.npcLine({ npcName: n, npcRole: 'shop', playerName: 'b', rank: 'E', concept: 'c', recent: [] });
    // low priority gets half the budget
    expect(await ask('one')).toBe('Hello there.');
    expect(await ask('two')).toBeNull();
    expect(ai.stats().budgetDenied).toBe(1);
  });

  it('retries a retryable directEvent failure once, caps tier and participants', async () => {
    const tr = fakeTransport((_r, n) => {
      if (n === 1) throw new RetryableAiError('overloaded');
      return {
        fire: true, templateId: 'ai_vision', title: 'Night of Teeth', description: 'Wolves everywhere.', tier: 'mythic',
        durationSec: 9999, participants: ['p1', 'ghost', 'Bob'], weather: 'storm', skyTint: '#ABC',
        spawn: [{ mobConcept: 'Fang Wolf', count: 99, boss: false }, { mobConcept: 'Alpha', count: 3, boss: true }, { mobConcept: 'Beta', count: 1, boss: true }],
        rewardHint: 'pelts',
      };
    });
    const ai = createAiDirector({ transport: tr });
    const ctx: EventContext = {
      mapId: 'm', mapName: 'M', biome: 'forest', serverHour: 3, recentEvents: [],
      players: [
        { id: 'p1', name: 'Alice', rank: 'A', rankPower: 50, tags: [], elements: [], archetype: 'beast' },
        { id: 'p2', name: 'Bob', rank: 'C', rankPower: 50, tags: [], elements: [], archetype: 'beast' },
      ],
    };
    expect(maxTierFor(ctx)).toBe('local');
    const d = await ai.directEvent(ctx);
    expect(tr.calls).toHaveLength(2);
    expect(d).toMatchObject({ fire: true, tier: 'local', durationSec: 900, participants: ['p1', 'p2'], weather: 'storm', skyTint: '#aabbcc' });
    expect(d?.spawn).toEqual([{ mobConcept: 'Fang Wolf', count: 12, boss: false }, { mobConcept: 'Alpha', count: 1, boss: true }, { mobConcept: 'Beta', count: 1, boss: false }]);
  });

  it('binds quest drafts to real mob and map names', async () => {
    const tr = fakeTransport(() => ({
      title: 'Roots of Tree', description: 'Grow.', rewardFlavor: 'Bark.',
      objectives: [
        { kind: 'kill', target: 'moss slimes', count: 500, label: 'Prune slimes' },
        { kind: 'visit', target: 'Atlantis', count: 1, label: 'Nowhere' },
        { kind: 'survive', target: 'Mossy Hollow', count: 5, label: 'Stand' },
      ],
    }));
    const ai = createAiDirector({ transport: tr });
    const q = await ai.writeQuest({ playerName: 'Tree', concept: 'tree', tags: [], rank: 'B', level: 12, jobTitle: 'Sprout', kind: 'name', mapNames: ['Mossy Hollow'], mobNames: ['Moss Slime'] });
    expect(q?.objectives).toEqual([
      { kind: 'kill', target: 'Moss Slime', count: 40, label: 'Prune slimes' },
      { kind: 'survive', target: 'Mossy Hollow', count: 30, label: 'Stand' },
    ]);
  });
});
