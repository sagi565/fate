import { describe, expect, it } from 'vitest';
import { ADVANCEMENT_LEVELS, type SkillDef } from '@fate/shared';
import { analyzeName } from '@fate/name-engine';
import { deedVectorFromLedger, forgeJob } from '@fate/skill-forge';
import { emptyLedger } from '../../server/src/core/character';
import { GLYPHS } from '../src/ui/core/icons';
import { sceneFor } from '../src/ui/core/skillArt';
import { jobReady, nextJobLevel } from '../src/ui/core/jobs';

const NAMES = ['Messi', 'Tree', 'Thor', 'Banana', 'Kevin', 'Zeus', 'Shadow', 'Ofir', 'Noa', 'Pikachu', 'Glacier', 'Xqzzt'];
const kit = (name: string): SkillDef[] => {
  const genome = analyzeName(name); const all: SkillDef[] = [];
  for (const [jobIndex, level] of ADVANCEMENT_LEVELS.entries()) {
    all.push(...forgeJob({ genome, rank: genome.birthRank, rankPower: genome.rankPower, jobIndex, level, deeds: deedVectorFromLedger(emptyLedger()), previousSkills: all, previousJob: undefined } as Parameters<typeof forgeJob>[0]).newSkills);
  }
  return all;
};

describe('living skill icons', () => {
  it('every forged skill gets a known picture and a scene', () => {
    for (const n of NAMES) for (const s of kit(n)) {
      const sp = sceneFor(s);
      expect(sp.kind, `${n}: ${s.name}`).toBeTruthy();
      expect(GLYPHS[sp.glyph] ?? ['fireball', 'seed', 'peel'].includes(sp.glyph), `${n}: ${s.name} → ${sp.glyph}`).toBeTruthy();
    }
  });
  it('a hero sees different scenes across the hotbar', () => {
    for (const n of NAMES) {
      const seen = kit(n).filter((s) => s.kind !== 'passive').map((s) => { const sp = sceneFor(s); return `${sp.kind}|${sp.glyph}`; });
      expect(new Set(seen).size / seen.length, `${n}: ${seen.join(' ')}`).toBeGreaterThanOrEqual(0.6);
    }
  });
});

describe('next job', () => {
  it('is offered from the level on, for as long as it is unclaimed', () => {
    expect(jobReady({ level: 9, job: { index: 0 } })).toBe(false);
    expect(jobReady({ level: 10, job: { index: 0 } })).toBe(true);
    expect(jobReady({ level: 24, job: { index: 0 } })).toBe(true);
    expect(jobReady({ level: 24, job: { index: 1 } })).toBe(false);
    expect(nextJobLevel({ level: 200, job: { index: 5 } })).toBeNull();
    expect(jobReady({ level: 200, job: { index: 5 } })).toBe(false);
  });
});
