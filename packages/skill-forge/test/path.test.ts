import { describe, expect, it } from 'vitest';
import { ADVANCEMENT_LEVELS, isFree, type ArtPath, type NameGenome, type Rank, type SkillDef } from '@fate/shared';
import { analyzeName } from '@fate/name-engine';
import { ART_KITS, basicAttackFor, forgeJob, hasCanonTerm, joinArtPath, pathExample, readArtPath, renewSkills, skillCost } from '../src/index';
import { deeds } from './fixtures';

type Raw = { jobs: { title: string; moves: Record<string, unknown>[] }[] } & Record<string, unknown>;
const raw = (owner: string): Raw => structuredClone(pathExample(ART_KITS.find((k) => k.names[0] === owner)!)) as Raw;
/** The hand-written path of `owner`, as if the AI had written it for `name`. */
const pathOf = (owner: string, name: string, tag = ''): ArtPath => {
  const r = raw(owner);
  for (const m of [r.basic as Record<string, unknown>, ...r.jobs.flatMap((j) => j.moves)]) m.name = `${tag}${m.name}`;
  return readArtPath(r, name)!;
};
function play(genome: NameGenome, rank: Rank, from = 0, to = 5, had: SkillDef[] = []) {
  let skills = had; const fresh: SkillDef[][] = [], titles: string[] = [];
  for (let j = from; j <= to; j++) {
    const o = forgeJob({ genome, rank, rankPower: 50, jobIndex: j, level: ADVANCEMENT_LEVELS[j]!, deeds: deeds(), previousSkills: skills });
    skills = [...o.upgradedSkills, ...o.newSkills]; fresh[j] = o.newSkills.filter((s) => !s.id.endsWith(':basic')); titles[j] = o.job.title;
  }
  return { skills, fresh, titles };
}

describe('readArtPath', () => {
  it('reads what the examples in the brief look like', () => {
    let ok = 0;
    for (const k of ART_KITS) if (readArtPath(raw(k.names[0]!), 'Kevin')) ok++;
    expect(ok / ART_KITS.length).toBeGreaterThan(0.95);
    expect(readArtPath(raw('zoro'), 'Zoro')).toMatchObject({ element: 'metal', from: 0, basic: { form: 'cut', opts: { n: 3 } } });
  });
  it('refuses what the game could not play', () => {
    expect(readArtPath(null, 'A')).toBeNull();
    expect(readArtPath({ ...raw('zoro'), jobs: raw('zoro').jobs.slice(0, 5) }, 'A')).toBeNull();
    expect(readArtPath({ ...raw('zoro'), color: 'green' }, 'A')).toBeNull();
    const same = raw('zoro'); same.jobs[3]!.moves[1]!.name = 'Ogre Cross';
    expect(readArtPath(same, 'A')!.jobs[3]![1]!.name).toBe('True Ogre Cross');
    const calm = raw('zoro'); calm.jobs.forEach((j) => j.moves.forEach((m, i) => { m.form = ['heal', 'wall'][i]; }));
    expect(readArtPath(calm, 'A')).toBeNull();
    const odd = raw('zoro'); odd.jobs[1]!.moves[0]!.form = 'laser';
    expect(readArtPath(odd, 'A')).toBeNull();
  });
  it('mends a path that rests too much: attacks first, one in every job', () => {
    const r = raw('zoro');
    Object.assign(r.jobs[0]!.moves[1]!, { form: 'pet' }); r.jobs[2]!.moves.forEach((m, i) => { m.form = ['heal', 'aura'][i]; });
    const p = readArtPath(r, 'Ofir')!;
    expect(p.jobs[0]!.some((m) => m.form === 'pet')).toBe(false);
    for (const ms of p.jobs) expect(ms.some((m) => !['pet', 'heal', 'aura'].includes(m.form))).toBe(true);
    expect(new Set(p.jobs.flat().map((m) => m.name)).size).toBe(12);
  });
  it('keeps the wild parts inside the game', () => {
    const r = raw('zoro');
    Object.assign(r.jobs[0]!.moves[0]!, { name: 'Kamehameha', count: 900, size: 50, color: '#000000', glow: '#000000', look: 'dragon', status: 'death', line: 'x'.repeat(400) });
    const m = readArtPath(r, 'Ofir')!.jobs[0]![0]!;
    expect(hasCanonTerm(m.name)).toBe(false);
    expect(m.opts.n).toBe(12); expect(m.opts.x).toBeLessThanOrEqual(1.1); expect(m.opts.v).toBeUndefined(); expect(m.opts.s).toBeUndefined();
    expect(m.opts.c).not.toContain('000000'); expect(m.flavor.length).toBeLessThanOrEqual(110);
  });
  it('gives a dash by the second job even when the AI forgot', () => {
    const r = raw('zoro');
    const forms = ['greatcut', 'flurry', 'flyslash', 'tornado', 'spikes', 'whip', 'roar', 'slam', 'phantom', 'disc', 'meteor', 'grasp'];
    r.jobs.flatMap((j) => j.moves).forEach((m, i) => { m.form = forms[i]; });
    const p = readArtPath(r, 'Ofir')!;
    expect(p.jobs[1]!.map((m) => m.form)).toContain('tackle');
    r.jobs[3]!.moves[1]!.form = 'iai';
    expect(readArtPath(r, 'Ofir')!.jobs[1]!.map((m) => m.form)).toContain('iai');
  });
});

describe('a character with a path of their own', () => {
  it('fights with it from the first job to the last, at any rank, within the budget', () => {
    for (const [owner, name] of [['zoro', 'Kevin'], ['elsa', 'Quilmarest'], ['goku', 'Zoro']] as const) for (const rank of ['E', 'S'] as const) {
      const arts = pathOf(owner, name, 'My '), g = { ...analyzeName(name), arts };
      const { skills, fresh, titles } = play(g, rank);
      fresh.forEach((f, j) => {
        expect(f.filter((s) => s.kind !== 'passive').map((s) => s.name)).toEqual([...(j === 1 ? [arts.jobs[0]![1]!] : []), ...(j ? arts.jobs[j]! : [arts.jobs[0]![0]!])].map((m) => m.name));
        expect(f.length).toBeLessThanOrEqual(3); expect(f.some(isFree)).toBe(true); expect(titles[j]).toContain(arts.titles[j]!);
      });
      for (const s of skills) expect(skillCost(s), s.name).toBeLessThanOrEqual(s.budget + 1e-6);
      expect(basicAttackFor(g).name).toBe(arts.basic.name);
      expect(renewSkills(g, skills, { rank, rankPower: 50, level: 150, jobIndex: 5 })).toBeUndefined();
    }
  });
  it('a stronger rank hits harder with the same path', () => {
    const g = { ...analyzeName('Kevin'), arts: pathOf('zoro', 'Kevin') };
    const cost = (['E', 'C', 'S'] as const).map((r) => play(g, r).skills.find((s) => s.name === 'Ogre Cross')!.cost);
    expect(cost[1]!).toBeGreaterThan(cost[0]!); expect(cost[2]!).toBeGreaterThan(cost[1]!);
  });
  it('one who is already on the way keeps everything learned, and only what is ahead is new', () => {
    for (const name of ['Sasuke', 'Luffy']) {
      const g = analyzeName(name), had = play(g, 'A', 0, 1);
      const arts = joinArtPath(undefined, pathOf('zoro', name, 'My '), 2), after = { ...g, arts };
      expect(renewSkills(after, had.skills, { rank: 'A', rankPower: 50, level: 10, jobIndex: 1 }), name).toBeUndefined();
      expect(basicAttackFor(after).name).toBe(basicAttackFor(g).name);
      const next = play(after, 'A', 2, 5, had.skills);
      const names = next.skills.map((s) => s.id);
      for (const s of had.skills) expect(names).toContain(s.id);
      expect(next.fresh[2]!.filter((s) => s.kind !== 'passive').map((s) => s.name)).toEqual(arts.jobs[2]!.map((m) => m.name));
    }
  });
  it('jobs still to come are written again without touching the ones they hold', () => {
    const born = pathOf('zoro', 'Kevin'), later = joinArtPath(born, pathOf('elsa', 'Kevin'), 3);
    expect(later.jobs.slice(0, 3)).toEqual(born.jobs.slice(0, 3));
    expect(later.jobs[3]!.map((m) => m.name)).toEqual(pathOf('elsa', 'Kevin').jobs[3]!.map((m) => m.name));
    expect(later.jobs[3]![0]!.opts.e).toBe('ice');
    expect(later).toMatchObject({ from: 0, shaped: 3, basic: born.basic, color: born.color });
    // asked twice with the same answer: a name they hold is never handed out again
    const twice = joinArtPath(born, { ...born, jobs: [born.jobs[3]!, born.jobs[4]!, born.jobs[5]!, born.jobs[0]!, born.jobs[1]!, born.jobs[2]!] }, 3);
    const all = twice.jobs.flat().map((m) => m.name);
    expect(new Set(all).size).toBe(all.length);
  });
});
