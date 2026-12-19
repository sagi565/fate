import { describe, expect, it } from 'vitest';
import { ADVANCEMENT_LEVELS, type ForgeInput, type JobInstance, type NameGenome, type SkillDef } from '@fate/shared';
import { MOTIFS, forgeJob, hasCanonTerm, originalize, sanitizeIdea } from '../src/index';
import { GENOMES, deeds, makeGenome } from './fixtures';

// Famous names are allowed; their canonical moves, titles and catchphrases are not.
const FAMOUS: Record<string, NameGenome> = {
  Naruto: GENOMES.Naruto,
  Luffy: GENOMES.Luffy,
  Goku: makeGenome('Goku', { rank: 'S', rankPower: 88, elements: ['light', 'wind'], archetype: 'brawler', tags: ['saiyan', 'martial', 'ki'], concept: 'spiky haired martial artist' }),
  Pikachu: makeGenome('Pikachu', { rank: 'S', rankPower: 80, elements: ['lightning'], archetype: 'beast', tags: ['pokemon', 'electric', 'mouse'], concept: 'crackling electric mouse' }),
};

const PROFILES = [
  deeds(),
  deeds({ bond: 0.95, mentor: 0.9 }),
  deeds({ brawl: 0.95, violence: 0.9 }),
  deeds({ guard: 0.95, survival: 0.9 }),
  deeds({ precision: 0.95, arcane: 0.9 }),
  deeds({ wander: 0.95, greed: 0.9, defiance: 0.8 }),
];

function texts(s: SkillDef): string[] {
  return [s.name, s.description, s.fantasy];
}

describe('canon guard', () => {
  it('renames canonical moves, keeping case', () => {
    expect(originalize('Rasengan Barrage')).toBe('Spiral Orb Barrage');
    expect(originalize('fires a kamehameha')).toBe('fires a radiant wave');
    expect(originalize('Shadow Clone Jutsu! Believe it!')).not.toMatch(/shadow clone|jutsu|believe it/i);
    expect(hasCanonTerm('GEAR FIFTH')).toBe(true);
    expect(hasCanonTerm('Free Kick, Hat-Trick, Smite, Shuriken Volley')).toBe(false);
  });

  it('keeps a protected player name verbatim', () => {
    expect(originalize('Thunderbolt strikes', ['Thunderbolt'])).toBe('Thunderbolt strikes');
  });

  it('sanitizeIdea strips canonical terms from AI ideas', () => {
    const idea = sanitizeIdea({ name: 'Spirit Bomb', fantasy: 'Super Saiyan rage', description: 'Kamehameha!', kind: 'ultimate', mechanics: [{ creates: 'rasengan orb', motion: 'thrown' }] });
    for (const t of [idea.name, idea.fantasy, idea.description, ...idea.mechanics.map((m) => m.creates ?? '')]) expect(hasCanonTerm(t), t).toBe(false);
  });

  it('no motif template carries a canonical term', () => {
    for (const m of MOTIFS) {
      const all = [...m.titles, ...(m.altTitles?.titles ?? []), ...(m.basic ?? [])];
      for (const t of m.skills) all.push(t.name, t.mech, t.fantasy ?? '', ...(t.evolve ?? []));
      for (const s of all) expect(hasCanonTerm(s), `${m.id}: ${s}`).toBe(false);
    }
  });

  for (const [name, g] of Object.entries(FAMOUS)) {
    it(`${name}: every job, title, flavor and skill is original`, () => {
      for (const dv of PROFILES) {
        let skills: SkillDef[] = [];
        let previousJob: JobInstance | undefined;
        for (let j = 0; j <= 5; j++) {
          const input: ForgeInput = { genome: g, rank: g.birthRank, rankPower: g.rankPower, jobIndex: j, level: ADVANCEMENT_LEVELS[j], deeds: dv, previousSkills: skills, previousJob };
          const out = forgeJob(input);
          for (const t of [out.job.title, out.job.flavor]) expect(hasCanonTerm(t), `${name} j${j}: ${t}`).toBe(false);
          for (const s of [...out.newSkills, ...out.upgradedSkills]) for (const t of texts(s)) expect(hasCanonTerm(t), `${name} j${j}: ${t}`).toBe(false);
          const byId = new Map(skills.map((s) => [s.id, s]));
          for (const s of [...out.upgradedSkills, ...out.newSkills]) byId.set(s.id, s);
          skills = [...byId.values()];
          previousJob = out.job;
        }
      }
    });
  }
});
