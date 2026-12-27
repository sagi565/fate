import { describe, expect, it } from 'vitest';
import { analyzeName } from '@fate/name-engine';
import { ADVANCEMENT_LEVELS, isFree, type SkillDef } from '@fate/shared';
import { THEME_KITS, artKitFor, forgeJob, hasCanonTerm, knownKitFor, renewSkills, skillCost, themeOf } from '../src/index';
import { FORMS } from '../src/arts/forms';
import { isDash, isFreeForm } from '../src/arts/plan';
import { deeds } from './fixtures';

const NAMES = 'Sniper Snipper Doctor Chef Fisherman Piano Teacher Robot Clown BlackBear ThunderWolf PizzaKing GoldenEagle Vorndakel Ofir Kevin Chair Paris Zombie Spider Tree Volcano Moon Love Bank Ninja Pirate Joker'.split(' ');

describe('kits for every kind of name', () => {
  it('are complete: attacks first, a dash by the second job, one free attack in every job, no canon words', () => {
    for (const k of THEME_KITS) {
      const who = k.names[0]!, all = k.jobs.flat();
      expect(k.titles.length, who).toBe(6); expect(k.jobs.every((j) => j.length === 2), who).toBe(true); expect(k.traits.length, who).toBe(2);
      expect(new Set([k.basic, ...all, ...k.traits].map((m) => m.name)).size, who).toBe(15);
      expect(k.jobs[0]!.every((m) => isFreeForm(m.form)), who).toBe(true);
      for (const j of k.jobs) expect(j.some((m) => isFreeForm(m.form)), `${who}: ${j[0]!.name}`).toBe(true);
      expect(k.jobs.slice(0, 2).flat().some((m) => isDash(m.form)), who).toBe(true);
      expect(new Set(all.map((m) => m.form)).size, who).toBeGreaterThanOrEqual(8);
      for (const m of [k.basic, ...all]) { expect(FORMS[m.form]).toBeDefined(); expect(hasCanonTerm(m.name), m.name).toBe(false); expect(m.name.length).toBeLessThanOrEqual(30); }
      for (const t of k.titles) expect(t.length).toBeLessThanOrEqual(30);
    }
  });
  it('fit the meaning of the name', () => {
    const kind = (n: string) => themeOf(analyzeName(n))!.names[0];
    expect(Object.fromEntries(['Sniper', 'Snipper', 'Doctor', 'Chef', 'Fisherman', 'Piano', 'Teacher', 'BlackBear', 'GoldenEagle', 'Robot', 'Volcano', 'Zombie', 'Spider', 'Chair'].map((n) => [n, kind(n)]))).toEqual({
      Sniper: 'gun', Snipper: 'gun', Doctor: 'healer', Chef: 'chef', Fisherman: 'fishing', Piano: 'music', Teacher: 'book', BlackBear: 'wolf', GoldenEagle: 'bird', Robot: 'robot', Volcano: 'fire', Zombie: 'death', Spider: 'snake', Chair: 'object',
    });
  });
  it('a name of two words fights with both', () => {
    const names = (n: string) => artKitFor(analyzeName(n))!.jobs.flat().map((m) => m.name);
    expect(names('PizzaKing').some((n) => /Kneel|Crown Throw|Royal Decree/.test(n))).toBe(true); expect(names('PizzaKing').some((n) => n.startsWith('Pizza '))).toBe(true); expect(names('PizzaKing').some((n) => /Hot Slice|Pepper Blast|Flying Dishes/.test(n))).toBe(true);
    expect(names('BlackBear')).toContain('Mauling Claws'); expect(names('BlackBear').filter((n) => n.startsWith('Black ')).length).toBeGreaterThan(1);
  });
  it('nobody is left without a dash after the second job, whatever the order', () => {
    const all = [...NAMES, ...Array.from({ length: 400 }, (_, i) => `${NAMES[i % NAMES.length]}${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + (i % 23))}`)];
    for (const n of all) for (const k of [themeOf(analyzeName(n))!, artKitFor(analyzeName(n))!]) expect(k.jobs.slice(0, 2).flat().some((m) => isDash(m.form)), n).toBe(true);
  });
  it('play from the first job to the last for any name, and stay put once learned', () => {
    for (const n of NAMES) {
      const g = analyzeName(n); if (knownKitFor(g)) continue;
      const kit = artKitFor(g)!; let skills: SkillDef[] = [];
      for (let j = 0; j < 6; j++) {
        const o = forgeJob({ genome: g, rank: g.birthRank, rankPower: g.rankPower, jobIndex: j, level: ADVANCEMENT_LEVELS[j]!, deeds: deeds(), previousSkills: skills });
        const fresh = o.newSkills.filter((s) => !s.id.endsWith(':basic'));
        expect(fresh.filter((s) => s.kind !== 'passive').map((s) => s.name), n).toEqual([...(j === 1 ? [kit.jobs[0]![1]!] : []), ...(j ? kit.jobs[j]! : [kit.jobs[0]![0]!])].map((m) => m.name));
        expect(fresh.some(isFree), n).toBe(true); expect(fresh.length).toBeLessThanOrEqual(3);
        skills = [...o.upgradedSkills, ...o.newSkills];
        for (const s of skills) expect(skillCost(s), `${n} ${s.name}`).toBeLessThanOrEqual(s.budget + 1e-6);
      }
      expect(renewSkills(g, skills, { rank: g.birthRank, rankPower: g.rankPower, level: 150, jobIndex: 5 }), n).toBeUndefined();
    }
  });
});
