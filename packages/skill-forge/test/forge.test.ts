import { describe, expect, it } from 'vitest';
import {
  ADVANCEMENT_LEVELS, RANKS, RANK_ACTIVE_SLOTS, RANK_ULTIMATES, Rng, canBeFree, hash64, isFree,
  type Archetype, type Element, type ForgeInput, type NameGenome, type Rank, type SkillDef,
} from '@fate/shared';
import { MOTIFS, basicAttackFor, budgetFor, forgeJob, jobTitleFor, motifsFor, skillBudget, skillCost } from '../src/index';
import { GENOMES, deeds, makeGenome } from './fixtures';

/** Run a full job path (0..upTo), folding upgrades into the skill list like the server would. */
function path(g: NameGenome, rank: Rank = g.birthRank, upTo = 5, dv = deeds(), rankPower = g.rankPower) {
  let skills: SkillDef[] = [];
  const jobs = [];
  for (let j = 0; j <= upTo; j++) {
    const input: ForgeInput = { genome: g, rank, rankPower, jobIndex: j, level: ADVANCEMENT_LEVELS[j], deeds: dv, previousSkills: skills };
    const out = forgeJob(input);
    jobs.push(out);
    const byId = new Map(skills.map((s) => [s.id, s]));
    for (const u of out.upgradedSkills) byId.set(u.id, u);
    for (const s of out.newSkills) byId.set(s.id, s);
    skills = [...byId.values()];
  }
  return { jobs, skills };
}

const isBallKick = (s: SkillDef) => s.components.some((c) => c.type === 'projectile' && c.visual === 'ball') && s.visual.sfx === 'kick';

describe('motif library', () => {
  it('has at least 80 semantic motifs with unique ids', () => {
    expect(MOTIFS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(MOTIFS.map((m) => m.id)).size).toBe(MOTIFS.length);
  });
  it('signature evolution names never collide with another template of the same motif', () => {
    for (const m of MOTIFS) {
      const names = new Set(m.skills.map((t) => t.name));
      for (const t of m.skills) for (const e of t.evolve ?? []) expect(names.has(e), `${m.id}: ${e}`).toBe(false);
    }
  });
  it('every motif can fill a full job path (signature, branches, passive, ultimate)', () => {
    for (const m of MOTIFS) {
      const roles = new Set(m.skills.map((t) => t.role));
      for (const r of ['signature', 'branch', 'passive', 'ultimate'] as const) expect(roles.has(r), `${m.id} lacks ${r}`).toBe(true);
      expect(m.titles.length, m.id).toBe(6);
    }
  });
});

describe('meaning → skills', () => {
  it('Messi kicks a ball projectile by job 1', () => {
    const { jobs } = path(GENOMES.Messi, 'S', 1);
    expect(motifsFor(GENOMES.Messi).primary.id).toBe('football');
    expect(jobs[0].newSkills.some(isBallKick)).toBe(true);
    const job1 = [...jobs[1].newSkills, ...jobs[1].upgradedSkills];
    expect(job1.some(isBallKick)).toBe(true);
    expect(jobs[0].newSkills.some((s) => s.name === 'Curling Free Kick')).toBe(true);
  });

  it('a defensive footballer without a kit of their own does not get the Free Kick an attacking one gets', () => {
    const pro = makeGenome('Striker', { elements: GENOMES.Messi.elements, archetype: 'striker', tags: ['football', 'ball'], rank: 'S' });
    const defensive = deeds({ guard: 0.95, survival: 0.9, bond: 0.8, precision: 0.05, violence: 0.05 });
    const attacking = deeds({ precision: 0.95, violence: 0.9, guard: 0.05, survival: 0.2 });
    const d = forgeJob({ genome: pro, rank: 'S', rankPower: 80, jobIndex: 1, level: 10, deeds: defensive, previousSkills: path(pro, 'S', 0).skills });
    const a = forgeJob({ genome: pro, rank: 'S', rankPower: 80, jobIndex: 1, level: 10, deeds: attacking, previousSkills: path(pro, 'S', 0).skills });
    const dn = d.newSkills.map((s) => s.name), an = a.newSkills.map((s) => s.name);
    expect(dn).not.toEqual(an);
    expect(dn.some((n) => n.endsWith('Free Kick'))).toBe(false);
    expect(an.some((n) => n.endsWith('Free Kick'))).toBe(true);
    expect(an.some((n) => n.endsWith('Goalkeeper Wall'))).toBe(false);
  });

  it('Tree grows plant/tree summons by job 3', () => {
    const { skills } = path(GENOMES.Tree, 'B', 3);
    const summons = skills.filter((s) => s.components.some((c) => c.type === 'summon' && (c.visual === 'tree' || c.visual === 'plant')));
    expect(summons.length).toBeGreaterThan(0);
    expect(skills.some((s) => s.name === 'Grove' || s.name === 'Healing Grove')).toBe(true);
  });

  it('Naruto throws shuriken at job 0/1', () => {
    const { jobs } = path(GENOMES.Naruto, 'S', 1);
    const early = [...jobs[0].newSkills, ...jobs[1].newSkills, ...jobs[1].upgradedSkills];
    expect(early.some((s) => s.components.some((c) => c.type === 'projectile' && c.visual === 'shuriken'))).toBe(true);
  });

  it('Banana slips enemies', () => {
    const { jobs } = path(GENOMES.Banana, 'A', 1);
    const sig = jobs[0].newSkills.find((s) => s.tier === 'signature')!;
    expect(sig.components.some((c) => 'onHit' in c && c.onHit?.some((h) => h.status === 'slip'))).toBe(true);
  });

  it('God smites with light', () => {
    const { jobs } = path(GENOMES.God, 'S', 1);
    const sig = jobs[0].newSkills.find((s) => s.tier === 'signature')!;
    expect(sig.name).toBe('Smite');
    expect(sig.element).toBe('light');
  });

  it('nonsense names still get a coherent, name-flavoured kit', () => {
    const g = makeGenome('Zarblax', { elements: ['void'], archetype: 'glitch', rank: 'D' });
    const { skills } = path(g, 'D');
    expect(skills.length).toBeGreaterThan(8);
    for (const s of skills) expect(s.components.length).toBeGreaterThan(0);
  });

  it('basic attack is flavoured by the name and bound to Z', () => {
    const b = basicAttackFor(GENOMES.Messi);
    expect(b.key).toBe('Z');
    expect(b.name).toBe('Toe Poke');
    expect(b.cooldownMs).toBeLessThanOrEqual(600);
  });
});

describe('determinism', () => {
  it('same input → identical output', () => {
    const a = path(GENOMES.Naruto);
    const b = path(GENOMES.Naruto);
    expect(JSON.stringify(a.skills)).toBe(JSON.stringify(b.skills));
    expect(a.jobs.map((j) => j.job.seed)).toEqual(b.jobs.map((j) => j.job.seed));
  });
  it('different deeds can change the path; tiny deed changes do not', () => {
    const base = deeds();
    const tiny = deeds({ brawl: 0.31 });
    const g = GENOMES.Tree;
    const x = forgeJob({ genome: g, rank: 'B', rankPower: 55, jobIndex: 2, level: 30, deeds: base, previousSkills: [] });
    const y = forgeJob({ genome: g, rank: 'B', rankPower: 55, jobIndex: 2, level: 30, deeds: tiny, previousSkills: [] });
    expect(x.job.seed).toBe(y.job.seed);
    expect(JSON.stringify(x.newSkills)).toBe(JSON.stringify(y.newSkills));
  });
});

// ---------------------------------------------------------------------------
const ELEMENTS: Element[] = ['none', 'fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit'];
const ARCHETYPES: Archetype[] = ['celestial', 'mage', 'reaper', 'brawler', 'knight', 'pirate', 'ninja', 'trickster', 'beast', 'summoner', 'monk', 'striker', 'sage', 'chef', 'ranger', 'warlord', 'ordinary', 'glitch', 'artisan', 'bard'];

function randomGenome(i: number): NameGenome {
  const r = new Rng(`rand:${i}`);
  const motif = r.pick(MOTIFS);
  const useMotif = r.chance(0.7);
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const word = useMotif ? r.pick(motif.keys) : Array.from({ length: r.int(3, 10) }, () => r.pick([...letters])).join('');
  const display = word.replace(/[^a-z]/gi, '').replace(/^./, (c) => c.toUpperCase()) || 'Xy';
  const elements: Element[] = [r.pick(ELEMENTS)];
  if (r.chance(0.3)) elements.push(r.pick(ELEMENTS.filter((e) => e !== elements[0])));
  return makeGenome(display, {
    rank: r.pick(RANKS), rankPower: r.int(0, 100), elements, archetype: r.pick(ARCHETYPES),
    tags: useMotif ? [r.pick(motif.keys)] : [], concept: useMotif ? motif.id : 'unknown',
  });
}

describe('budgets (500 random genomes × 6 jobs)', () => {
  it('every skill lands in 85–100% of its budget, respects limits, and the hotbar never overflows', () => {
    for (let i = 0; i < 500; i++) {
      const g = randomGenome(i);
      const r = new Rng(`deeds:${i}`);
      const dv = deeds(Object.fromEntries(['brawl', 'precision', 'arcane', 'guard', 'bond', 'mentor', 'greed', 'wander', 'violence', 'survival', 'boss', 'defiance'].map((k) => [k, r.next()])));
      const { skills } = path(g, g.birthRank, 5, dv);
      for (const s of skills) {
        const cost = skillCost(s);
        expect(cost, `${g.display} ${s.name}`).toBeLessThanOrEqual(s.budget + 1e-6);
        expect(cost, `${g.display} ${s.name} ${JSON.stringify(s.components)}`).toBeGreaterThanOrEqual(s.budget * 0.85 - 1e-6);
        expect(Math.abs(cost - s.cost)).toBeLessThan(0.02);
        // attacks never wait; everything that stays, heals or helps still does
        if (isFree(s)) expect(s.mpCost).toBe(0);
        else if (s.kind !== 'passive') expect(s.cooldownMs).toBeGreaterThanOrEqual(400);
        if (canBeFree(s.kind, s.components) && !s.id.endsWith(':basic')) expect(s.cooldownMs, s.name).toBe(0);
        for (const c of s.components) {
          if ('onHit' in c) for (const h of c.onHit ?? []) if (['stun', 'freeze', 'knockup', 'slip', 'root', 'silence', 'confuse'].includes(h.status)) expect(h.durationMs).toBeLessThanOrEqual(2500);
          if (c.type === 'dash') expect(c.iframesMs).toBeLessThanOrEqual(1500);
        }
        expect(s.name.length).toBeGreaterThan(0);
        expect(s.description).not.toMatch(/undefined|NaN/);
      }
      const ids = skills.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      const nonPassive = skills.filter((s) => s.kind !== 'passive' && !s.id.endsWith(':basic')).length;
      expect(nonPassive).toBeLessThanOrEqual(RANK_ACTIVE_SLOTS[g.birthRank]);
      expect(skills.filter((s) => s.kind === 'ultimate').length).toBeLessThanOrEqual(RANK_ULTIMATES[g.birthRank]);
      const names = skills.map((s) => s.name);
      expect(new Set(names).size, `${g.display}: ${names.join(', ')}`).toBe(names.length);
    }
  }, 60_000);
});

describe('strict hierarchy', () => {
  it('the same name at S has bigger budgets, more skills and more ultimates than at E', () => {
    const g = GENOMES.Messi;
    const s = path(g, 'S', 5, deeds(), 50);
    const e = path(g, 'E', 5, deeds(), 50);
    expect(s.skills.length).toBeGreaterThan(e.skills.length);
    expect(s.skills.filter((x) => x.kind === 'ultimate').length).toBe(2);
    expect(e.skills.filter((x) => x.kind === 'ultimate').length).toBe(0);
    for (const kind of ['active', 'passive', 'utility', 'ultimate'] as const) {
      for (const L of [1, 10, 60, 150]) expect(skillBudget(L, 'S', 0, kind)).toBeGreaterThan(skillBudget(L, 'A', 100, kind));
    }
    const sSig = s.skills.find((x) => x.tier === 'signature')!;
    const eSig = e.skills.find((x) => x.tier === 'signature')!;
    expect(sSig.budget).toBeGreaterThan(eSig.budget * 1.6);
    // monotonic across every rank
    const counts = RANKS.map((r) => path(g, r, 5, deeds(), 50).skills.length);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
  });

  it('job families are gated by rank and named differently', () => {
    const titles = RANKS.map((r) => jobTitleFor(GENOMES.Naruto, 2, r));
    expect(new Set(titles).size).toBe(RANKS.length);
    expect(forgeJob({ genome: GENOMES.Naruto, rank: 'S', rankPower: 80, jobIndex: 1, level: 10, deeds: deeds(), previousSkills: [] }).job.family).toBe('sovereign');
    expect(forgeJob({ genome: GENOMES.Naruto, rank: 'E', rankPower: 80, jobIndex: 1, level: 10, deeds: deeds(), previousSkills: [] }).job.family).toBe('common');
  });

  it('mutations change style, never power', () => {
    let found = 0;
    for (let i = 0; i < 300 && found < 5; i++) {
      const g = makeGenome(`Mut${hash64(String(i)).slice(0, 5)}`, { rank: 'E', elements: ['fire'], archetype: 'brawler', tags: ['fire'] });
      const out = forgeJob({ genome: g, rank: 'E', rankPower: 50, jobIndex: 2, level: 30, deeds: deeds({ survival: 0 }), previousSkills: [] });
      for (const s of out.newSkills.filter((x) => x.tier === 'mutation')) {
        found++;
        expect(s.budget).toBeCloseTo(budgetFor(30, 'E', 50, s.kind, out.newSkills.find((x) => x.id === s.id)!.components), -2);
        expect(g.elements).not.toContain(s.element);
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});
