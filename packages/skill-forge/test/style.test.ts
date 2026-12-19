import { describe, expect, it } from 'vitest';
import {
  ADVANCEMENT_LEVELS, Rng, SKILL_CASTS, SKILL_IMPACTS, SKILL_MOTIONS, SKILL_POSES, SKILL_TRAILS,
  type DeedVector, type ForgeInput, type NameGenome, type Rank, type SkillDef, type SkillIdea,
} from '@fate/shared';
import { analyzeName } from '@fate/name-engine';
import {
  FIGHTING_STYLES, MOTIFS, compileIdea, fightingSignature, forgeJob, hasCanonTerm, motifsFor, restyleSkill, sanitizeIdea, skillCost,
} from '../src/index';
import { PERSONA_MOTIFS } from '../src/motifs';
import { GENOMES, deeds, makeGenome } from './fixtures';

function path(g: NameGenome, rank: Rank = g.birthRank, upTo = 5, dv: DeedVector = deeds()) {
  let skills: SkillDef[] = [];
  const jobs = [];
  for (let j = 0; j <= upTo; j++) {
    const input: ForgeInput = { genome: g, rank, rankPower: g.rankPower, jobIndex: j, level: ADVANCEMENT_LEVELS[j], deeds: dv, previousSkills: skills };
    const out = forgeJob(input);
    jobs.push(out);
    const byId = new Map(skills.map((s) => [s.id, s]));
    for (const u of out.upgradedSkills) byId.set(u.id, u);
    for (const s of out.newSkills) byId.set(s.id, s);
    skills = [...byId.values()];
  }
  return { jobs, skills };
}
const named = (n: string) => analyzeName(n);
/** The skills a name has after its first two advancements (what a new player sees first). */
const firstTwo = (n: string) => path(named(n), undefined, 1).skills;
const names = (skills: SkillDef[]) => skills.map((s) => s.name).sort();
const inWindow = (s: SkillDef) => { const c = skillCost(s); return c <= s.budget + 1e-6 && c >= s.budget * 0.85 - 1e-6; };

function expectStyled(s: SkillDef) {
  const v = s.visual;
  expect(SKILL_MOTIONS, `${s.name} motion`).toContain(v.motion);
  expect(SKILL_TRAILS, `${s.name} trail`).toContain(v.trail);
  expect(SKILL_IMPACTS, `${s.name} impact`).toContain(v.impact);
  expect(SKILL_CASTS, `${s.name} cast`).toContain(v.cast);
  expect(SKILL_POSES, `${s.name} pose`).toContain(v.pose);
  expect(v.vary).toBeGreaterThanOrEqual(0);
  expect(v.vary).toBeLessThanOrEqual(1);
}

const ICONIC = ['Goku', 'Naruto', 'Messi', 'Thor', 'Luffy', 'Zeus', 'Pikachu', 'Vegeta', 'Sasuke', 'Ronaldo', 'Odin', 'Elsa', 'Batman', 'Superman',
  'Dragon', 'Shadow', 'Tree', 'Banana', 'Gandalf', 'Hercules', 'Kratos', 'Mario', 'Sonic', 'Zoro', 'Itachi', 'Kakashi', 'Gohan', 'Neymar', 'Mbappe',
  'Poseidon', 'Hades', 'Loki', 'Anubis', 'Merlin', 'Napoleon', 'Caesar', 'Cleopatra', 'Einstein', 'Tesla', 'Mozart', 'Spiderman', 'Hulk', 'Saitama'];

describe('every skill has a coherent visual style', () => {
  it('procedural skills of many names carry motion/trail/impact/cast/pose/vary', () => {
    for (const n of [...ICONIC, 'Sarah', 'Bob', 'Kevin', 'Zarblax', 'Qwyx']) for (const s of path(named(n)).skills) expectStyled(s);
  });
  it('random genomes too', () => {
    for (let i = 0; i < 60; i++) {
      const r = new Rng(`style:${i}`);
      const m = r.pick(MOTIFS);
      const g = makeGenome(r.pick(m.keys).replace(/[^a-z]/gi, '') || 'Xy', { rank: r.pick(['E', 'C', 'A', 'S'] as const), elements: [r.pick(m.elements)], tags: [m.keys[0]] });
      for (const s of path(g).skills) expectStyled(s);
    }
  });
  it('words decide the look: boomerang, rain, chain, beam, kick, spin', () => {
    const ctx = { genome: GENOMES.Tree, rank: 'A' as const, rankPower: 50, level: 30, jobIndex: 2 };
    const c = (mech: string, name = 'X') => compileIdea({ name, fantasy: '', description: '', kind: 'active', mechanics: sanitizeIdea({ mechanics: mech }).mechanics }, ctx).visual;
    expect(c('creates: hammer; motion: thrown spinning, returns').motion).toBe('boomerang');
    expect(c('creates: arrows; motion: rains down from the sky').motion).toBe('rain');
    expect(c('creates: chain lightning; motion: fired, bouncing between foes').motion).toBe('chain');
    expect(c('creates: energy beam; motion: fired, piercing').motion).toBe('beam');
    expect(c('motion: flying kick dives forward').pose).toBe('kick');
    expect(c('creates: axes; motion: spinning whirl sweeps around, combo').motion).toBe('spin');
    expect(c('creates: bolt; motion: fired fast').pose).not.toBe('kick');
  });
  it('AI ideas may hint a style; invalid values are dropped', () => {
    const ctx = { genome: GENOMES.Messi, rank: 'A' as const, rankPower: 50, level: 30, jobIndex: 2 };
    const idea = { name: 'Odd Ball', fantasy: '', description: '', kind: 'active', mechanics: [{ creates: 'football', motion: 'kicked' }], style: { motion: 'orbit', trail: 'glitter', pose: 'KICK', impact: 'stamp' } };
    const s = compileIdea(idea as unknown as SkillIdea, ctx);
    expect(s.visual.motion).toBe('orbit');
    expect(s.visual.impact).toBe('stamp');
    expect(s.visual.pose).toBe('kick');
    expect(SKILL_TRAILS).toContain(s.visual.trail);
    expect(sanitizeIdea(idea).style).toEqual({ motion: 'orbit', impact: 'stamp', pose: 'kick' });
    expect(sanitizeIdea({ name: 'x', style: { motion: 'teleport' } }).style).toBeUndefined();
  });
});

describe('different people fight differently', () => {
  it('Thor and Pikachu do not share their lightning kit', () => {
    const thor = firstTwo('Thor'), pika = firstTwo('Pikachu');
    const shared = names(thor).filter((n) => names(pika).includes(n));
    expect(shared, shared.join(', ')).toHaveLength(0);
    expect(fightingSignature(named('Thor')).id).not.toBe(fightingSignature(named('Pikachu')).id);
  });
  it('Bob and Kevin are different people', () => {
    const bob = firstTwo('Bob'), kevin = firstTwo('Kevin');
    expect(names(bob)).not.toEqual(names(kevin));
    expect(names(bob).filter((n) => names(kevin).includes(n))).toHaveLength(0);
    expect(motifsFor(named('Bob')).primary.id).not.toBe(motifsFor(named('Kevin')).primary.id);
  });
  it('no two iconic names share the same full set (jobs 0–1)', () => {
    const seen = new Map<string, string>();
    for (const n of ICONIC) {
      const key = names(firstTwo(n)).join('|');
      expect(seen.get(key), `${n} has the same kit as ${seen.get(key)}`).toBeUndefined();
      seen.set(key, n);
    }
  });
  it('Messi never punches, at any job, whatever his deeds', () => {
    const g = named('Messi');
    for (let i = 0; i < 12; i++) {
      const r = new Rng(`messi:${i}`);
      const dv = deeds(Object.fromEntries(['brawl', 'precision', 'arcane', 'guard', 'bond', 'mentor', 'greed', 'wander', 'violence', 'survival', 'boss', 'defiance'].map((k) => [k, r.next()])));
      for (const s of path(g, 'S', 5, dv).skills) {
        expect(s.name, s.name).not.toMatch(/fist|punch|jab|palm|knuckle/i);
        expect(s.components.some((c) => c.type === 'melee' && c.visual === 'fist'), s.name).toBe(false);
      }
    }
  });
  it('iconic fantasies land where they should', () => {
    const thor = firstTwo('Thor');
    const sig = thor.find((s) => s.tier === 'signature')!;
    expect(sig.name).toMatch(/Hammer/); // 'Returning Hammer', evolved at job 1
    expect(sig.visual.motion).toBe('boomerang');
    expect(thor.some((s) => s.visual.motion === 'rain')).toBe(true);
    expect(thor.some((s) => s.visual.motion === 'chain')).toBe(true);

    const zeus = firstTwo('Zeus');
    expect(zeus.find((s) => s.tier === 'signature')!.visual.motion).toBe('rain');
    expect(path(named('Zeus'), undefined, 2).skills.some((s) => s.name === 'Aegis' || s.name === 'Eagle of Olympus')).toBe(true);

    const pika = firstTwo('Pikachu');
    expect(pika.some((s) => s.name === 'Static Sprint' && s.components[0].type === 'dash')).toBe(true);
    expect(pika.some((s) => s.components.some((c) => c.type === 'summon' && c.behavior === 'orbit') && s.visual.motion === 'orbit')).toBe(true);

    const luffy = path(named('Luffy'), undefined, 3).skills;
    expect(luffy.some((s) => /Cutlass|Anchor/.test(s.name))).toBe(false);
    expect(firstTwo('Luffy').concat(path(named('Luffy'), undefined, 0).skills).some((s) => s.name === 'Slingshot Punch')).toBe(true);
    const lsig = luffy.find((s) => s.tier === 'signature')!; // evolves: Slingshot Punch → Catapult Punch → …
    expect(lsig.components[0]).toMatchObject({ type: 'melee', visual: 'fist' });
    expect(luffy.filter((s) => s.components.some((c) => c.type === 'melee' && c.range >= 120)).length).toBeGreaterThanOrEqual(2);

    const goku = firstTwo('Goku');
    expect(goku.find((s) => s.tier === 'signature')!.visual.motion).toBe('beam');
    expect(goku.some((s) => s.name === 'Afterimage Flurry' || s.name === 'Flying Rush' || s.name === 'Sky Dash')).toBe(true);

    const naruto = firstTwo('Naruto');
    expect(naruto.some((s) => s.components.some((c) => c.type === 'projectile' && c.visual === 'shuriken'))).toBe(true);
    expect(naruto.some((s) => s.name === 'Echo Twins' || s.name === 'Echo Barrage')).toBe(true);
  });
  it('dashes, zones and melee do not all share the same numbers', () => {
    const dist = new Set<number>(), iframes = new Set<number>(), ticks = new Set<number>(), radius = new Set<number>(), range = new Set<number>();
    for (const n of ICONIC) for (const s of firstTwo(n)) for (const c of s.components) {
      if (c.type === 'dash') { dist.add(c.distance); iframes.add(c.iframesMs); }
      if (c.type === 'zone') { ticks.add(c.tickMs); radius.add(c.radius); }
      if (c.type === 'melee') range.add(c.range);
    }
    expect(dist.size).toBeGreaterThan(8);
    expect(iframes.size).toBeGreaterThan(8);
    expect(ticks.size).toBeGreaterThan(4);
    expect(radius.size).toBeGreaterThan(4);
    expect(range.size).toBeGreaterThan(8);
  });
  it('fighting signatures cover every style across names', () => {
    const seen = new Set(ICONIC.concat(['Sarah', 'Bob', 'Kevin', 'Robin', 'Legolas', 'Groot', 'Merlin', 'Arthur', 'Joker']).map((n) => fightingSignature(named(n)).id));
    expect(seen.size).toBeGreaterThanOrEqual(FIGHTING_STYLES.length - 1);
  });
});

describe('style never changes power', () => {
  const ctx = (g: NameGenome) => ({ genome: g, rank: 'A' as const, rankPower: 60, level: 60, jobIndex: 3 });
  const idea: SkillIdea = { name: 'Test Volley', fantasy: '', description: '', kind: 'active', mechanics: [{ creates: 'stones', motion: 'thrown in a fan' }] };
  it('different signatures reshape the same idea into the same budget', () => {
    const heavy = compileIdea(idea, { ...ctx(GENOMES.Messi), signature: { id: 'heavy', accent: 'guardian', tempo: 1 } });
    const combo = compileIdea(idea, { ...ctx(GENOMES.Messi), signature: { id: 'combo', accent: 'skirmisher', tempo: 1 } });
    const plain = compileIdea(idea, { ...ctx(GENOMES.Messi), signature: null });
    for (const s of [heavy, combo, plain]) expect(inWindow(s)).toBe(true);
    expect(heavy.budget).toBe(combo.budget);
    expect(heavy.budget).toBe(plain.budget);
    expect(JSON.stringify(heavy.components)).not.toBe(JSON.stringify(combo.components));
    expect(heavy.cooldownMs).toBeGreaterThan(combo.cooldownMs);
  });
  it('famous kits stay inside 85–100% of their budget at every job', () => {
    for (const n of ICONIC.concat(['Sarah', 'Bob', 'Kevin'])) for (const s of path(named(n)).skills) expect(inWindow(s), `${n} ${s.name}`).toBe(true);
  });
  it('deterministic: same input → identical skills and styles', () => {
    for (const n of ['Thor', 'Bob', 'Luffy']) expect(JSON.stringify(path(named(n)).skills)).toBe(JSON.stringify(path(named(n)).skills));
  });
});

describe('restyleSkill (stored characters)', () => {
  it('fills missing style fields deterministically without touching power', () => {
    const g = named('Thor');
    for (const s of path(g).skills) {
      const old: SkillDef = JSON.parse(JSON.stringify(s));
      for (const k of ['motion', 'trail', 'impact', 'cast', 'pose', 'vary'] as const) delete old.visual[k];
      const a = restyleSkill(old, g), b = restyleSkill(old, g);
      expectStyled(a);
      expect(a).toEqual(b);
      expect(a.components).toEqual(s.components);
      expect([a.cooldownMs, a.mpCost, a.castMs, a.cost, a.budget]).toEqual([s.cooldownMs, s.mpCost, s.castMs, s.cost, s.budget]);
      expect(restyleSkill(s, g)).toBe(s); // already styled → untouched
    }
  });
  it('keeps fields that are already set', () => {
    const s = path(named('Pikachu'), undefined, 0).skills[0];
    const partial: SkillDef = { ...s, visual: { ...s.visual, motion: 'spiral', trail: undefined, impact: undefined } };
    const r = restyleSkill(partial, named('Pikachu'));
    expect(r.visual.motion).toBe('spiral');
    expect(r.visual.trail).toBeTruthy();
  });
});

describe('content', () => {
  it('personas are complete kits and differ from each other', () => {
    expect(PERSONA_MOTIFS.length).toBeGreaterThanOrEqual(14);
    for (const m of PERSONA_MOTIFS) {
      const roles = new Set(m.skills.map((t) => t.role));
      for (const r of ['signature', 'branch', 'utility', 'passive', 'identity', 'ultimate', 'mythic'] as const) expect(roles.has(r), `${m.id} lacks ${r}`).toBe(true);
      expect(m.titles.length).toBe(6);
      expect(m.basic).toBeTruthy();
    }
    const sigs = PERSONA_MOTIFS.map((m) => m.skills.find((t) => t.role === 'signature')!.name);
    expect(new Set(sigs).size).toBe(sigs.length);
  });
  it('ordinary names spread over many personas', () => {
    const given = ['Bob', 'Kevin', 'Sarah', 'John', 'Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'Mia', 'Lucas', 'Zoe', 'Max', 'Lily', 'Jack', 'Anna', 'Tom', 'Kate', 'Dave', 'Nina'];
    const used = new Set(given.map((n) => motifsFor(named(n)).primary.id).filter((id) => id.startsWith('persona:')));
    expect(used.size).toBeGreaterThanOrEqual(8);
  });
  it('no motif (iconic or persona) uses canonical technique names', () => {
    for (const m of [...MOTIFS, ...PERSONA_MOTIFS]) for (const t of m.skills) {
      for (const n of [t.name, ...(t.evolve ?? [])]) expect(hasCanonTerm(n), `${m.id}: ${n}`).toBe(false);
    }
  });
});
