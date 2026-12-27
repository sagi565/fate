import { describe, expect, it } from 'vitest';
import { ADVANCEMENT_LEVELS, RANKS, isFree, type Rank, type SkillDef } from '@fate/shared';
import { analyzeName } from '@fate/name-engine';
import { ART_KITS, SKILL_GEN, artKitFor, forgeJob, hasCanonTerm, renewSkills, skillCost } from '../src/index';
import { deeds } from './fixtures';

function path(name: string, rank: Rank, upTo = 5) {
  const genome = analyzeName(name);
  let skills: SkillDef[] = [];
  const fresh: SkillDef[][] = [];
  for (let j = 0; j <= upTo; j++) {
    const out = forgeJob({ genome, rank, rankPower: 50, jobIndex: j, level: ADVANCEMENT_LEVELS[j]!, deeds: deeds(), previousSkills: skills });
    skills = [...out.upgradedSkills, ...out.newSkills];
    fresh.push(out.newSkills.filter((s) => !s.id.endsWith(':basic')));
  }
  return { genome, skills, fresh };
}

describe('personal arts', () => {
  it('every kit is complete, unique and in our own words', () => {
    const owners = ART_KITS.flatMap((k) => k.names);
    expect(new Set(owners).size).toBe(owners.length);
    for (const k of ART_KITS) {
      const id = k.names[0]!;
      expect(k.titles.length, id).toBe(6);
      expect(k.jobs.map((j) => j.length), id).toEqual([2, 2, 2, 2, 2, 2]);
      expect(k.traits.length, id).toBeGreaterThan(0);
      const names = [k.basic, ...k.jobs.flat(), ...k.traits].map((m) => m.name);
      expect(new Set(names).size, `${id}: ${names.join(', ')}`).toBe(names.length);
      for (const n of [...names, ...k.titles]) expect(hasCanonTerm(n), `${id}: ${n}`).toBe(false);
    }
  });

  it('two or three new skills per job, for every rank, and most of the attacks never wait', () => {
    for (const k of ART_KITS) for (const rank of ['E', 'S'] as const) {
      const { skills, fresh } = path(k.names[0]!, rank);
      expect(fresh[0]!.length).toBe(1); // with the basic attack: two at level 1
      for (const f of fresh.slice(1)) { expect(f.length).toBeGreaterThanOrEqual(2); expect(f.length).toBeLessThanOrEqual(3); }
      const usable = skills.filter((s) => s.kind !== 'passive' && !s.id.endsWith(':basic'));
      expect(usable.filter(isFree).length / usable.length, `${k.names[0]} ${rank}`).toBeGreaterThan(0.5);
      for (const s of skills) {
        expect(skillCost(s), `${k.names[0]} ${s.name}`).toBeLessThanOrEqual(s.budget + 1e-6);
        expect(skillCost(s), `${k.names[0]} ${s.name}`).toBeGreaterThanOrEqual(s.budget * 0.85 - 1e-6);
        expect(s.description).not.toMatch(/undefined|NaN|\{/);
      }
    }
  });

  it('Zoro fights like Zoro from the first level', () => {
    const { fresh } = path('Zoro', 'A');
    expect(fresh[0]!.map((s) => s.name)).toEqual(['Ogre Cross']);
    expect(fresh[0]!.every(isFree)).toBe(true);
    expect(fresh[1]!.map((s) => s.name)).toEqual(['Tiger Drop', 'Hundredweight Cannon', 'Dragon Whirl']);
    expect(fresh[4]![0]).toMatchObject({ name: 'Nine-Blade Spirit', kind: 'ultimate' });
  });

  it('a high name opens with a larger and stronger move, at level 1 already', () => {
    const at = (rank: 'E' | 'D' | 'C' | 'B' | 'A' | 'S') => path('Zoro', rank, 0).fresh[0]![0]!;
    const cost = (['E', 'D', 'C', 'B', 'A', 'S'] as const).map((r) => at(r).cost);
    for (let i = 1; i < cost.length; i++) expect(cost[i]!).toBeGreaterThan(cost[i - 1]!);
    expect(JSON.stringify(at('S').components)).not.toBe(JSON.stringify(at('C').components));
  });

  it('everyone can move fast by the second job, within the same two moves', () => {
    for (const k of ART_KITS) {
      const { fresh } = path(k.names[0]!, 'A', 1);
      expect(fresh.flat().some((s) => s.components.some((c) => c.type === 'dash')), k.names[0]).toBe(true);
      for (const f of fresh) expect(f.length, k.names[0]).toBeLessThanOrEqual(3);
    }
  });

  it('knows the character behind a decorated name, and nobody else', () => {
    const kit = (display: string) => artKitFor({ display, canonical: display.toLowerCase() })?.names[0];
    expect(kit('RoronoaZoro')).toBe('zoro');
    expect(kit('xXZoroXx')).toBe('zoro');
    expect(kit('Zoro99')).toBe('zoro');
    expect(kit('Zorro')).toBeUndefined();
    expect(kit('Face')).toBeUndefined();
  });

  it('a higher rank hits harder with the same move', () => {
    const cost = RANKS.map((r) => path('Zoro', r).skills.find((s) => s.name === 'Ogre Cross')!.cost);
    for (let i = 1; i < cost.length; i++) expect(cost[i]!).toBeGreaterThan(cost[i - 1]!);
  });
});

describe('renewSkills (stored characters)', () => {
  const old = (s: SkillDef): SkillDef => { const c: SkillDef = { ...s, cooldownMs: s.kind === 'passive' ? 0 : 3000, mpCost: 9 }; delete c.gen; return c; };
  it('a stored Zoro receives his own moves for every job he holds, once', () => {
    const { genome } = path('Zoro', 'A', 0);
    const stored = ['basic', 'j0:s1', 'j1:s1', 'j1:s2', 'j1:s3'].map((x) => old({ ...path('Kevin', 'A', 0).skills[1]!, id: `${genome.canonical}:${x}`, name: `Old ${x}` }));
    const next = renewSkills(genome, stored, { rank: 'A', rankPower: 50, level: 10, jobIndex: 1 })!;
    expect(next.map((s) => s.name)).toEqual(['Three-Blade Cut', 'Ogre Cross', 'Tiger Drop', 'Hundredweight Cannon', 'Dragon Whirl']);
    expect(next.every((s) => s.gen === SKILL_GEN)).toBe(true);
    expect(renewSkills(genome, next, { rank: 'A', rankPower: 50, level: 10, jobIndex: 1 })).toBeUndefined();
  });
  it('a kit that was reordered reaches those who learned the old order, and leaves everyone else alone', () => {
    const at = { rank: 'A' as Rank, rankPower: 50, level: 10, jobIndex: 1 };
    const { genome, skills } = path('Luffy', 'A', 1);
    const before = skills.map((s) => (s.name === 'Slingshot Rocket' ? { ...s, name: 'Stretch Axe' } : s));
    const next = renewSkills(genome, before, at)!;
    expect(next.map((s) => [s.id, s.name])).toEqual(skills.map((s) => [s.id, s.name]));
    for (const k of ART_KITS) { const p = path(k.names[0]!, 'S'); expect(renewSkills(p.genome, p.skills, { ...at, rank: 'S', level: 150, jobIndex: 5 }), k.names[0]).toBeUndefined(); }
  });
  it('anyone else keeps their skills; the attacks stop waiting', () => {
    const { genome, skills } = path('Kevin', 'C', 2);
    const next = renewSkills(genome, skills.map(old), { rank: 'C', rankPower: 50, level: 30, jobIndex: 2 })!;
    expect(next.map((s) => [s.id, s.name])).toEqual(skills.map((s) => [s.id, s.name]));
    for (const s of skills.filter(isFree)) expect(isFree(next.find((x) => x.id === s.id)!)).toBe(true);
  });
});
