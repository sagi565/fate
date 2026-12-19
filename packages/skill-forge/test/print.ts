// Human review: print full job paths for a set of names.
//   npx tsx packages/skill-forge/test/print.ts [Name ...] [--rank=E] [--brief]
import { ADVANCEMENT_LEVELS, type ForgeInput, type NameGenome, type Rank, type SkillDef } from '@fate/shared';
import { forgeJob, motifsFor } from '../src/index';
import { GENOMES, deeds, makeGenome } from './fixtures';

const args = process.argv.slice(2);
const rankArg = args.find((a) => a.startsWith('--rank='))?.slice(7) as Rank | undefined;
const brief = args.includes('--brief');
const deedArg = args.find((a) => a.startsWith('--deeds='))?.slice(8);
const names = args.filter((a) => !a.startsWith('--'));
const all = GENOMES as Record<string, NameGenome>;
const list = names.length ? names.map((n) => all[n] ?? makeGenome(n)) : Object.values(all);

const comp = (s: SkillDef) => s.components.map((c) => c.type + ('visual' in c ? `:${c.visual}` : c.type === 'buff' ? `:${c.stat}` : '')).join('+');

for (const g0 of list) {
  const g = rankArg ? { ...g0, birthRank: rankArg } : g0;
  const ms = motifsFor(g);
  console.log(`\n══ ${g.display} [${g.birthRank} ${g.rankPower}] ${g.elements.join('/')} ${g.archetype} — motifs: ${ms.sources.map((s) => s.motif.id).join(', ')}${ms.generic ? ' (generic)' : ''}`);
  let skills: SkillDef[] = [];
  const dv = deedArg ? deeds(Object.fromEntries(deedArg.split(',').map((k) => [k, 0.9]))) : deeds();
  for (let j = 0; j <= 5; j++) {
    const input: ForgeInput = { genome: g, rank: g.birthRank, rankPower: g.rankPower, jobIndex: j, level: ADVANCEMENT_LEVELS[j], deeds: dv, previousSkills: skills };
    const out = forgeJob(input);
    console.log(`  ── Job ${j} (Lv ${ADVANCEMENT_LEVELS[j]}): ${out.job.title}  [${out.job.family}]`);
    if (!brief) console.log(`     ${out.job.flavor}`);
    for (const s of out.newSkills) {
      console.log(`     + ${s.key ?? ' '} ${s.name.padEnd(26)} ${s.kind.padEnd(8)} ${s.tier.padEnd(9)} ${s.rarity.padEnd(9)} ${s.element.padEnd(9)} cd ${(s.cooldownMs / 1000).toFixed(1)}s mp ${s.mpCost} cost ${s.cost}/${s.budget}  ${comp(s)}`);
      if (!brief) console.log(`         ${s.description}\n         “${s.fantasy}”  [${s.visual.particle}/${s.visual.sfx} ${s.visual.primary}]`);
    }
    const evolved = out.upgradedSkills.filter((u) => skills.find((s) => s.id === u.id)?.name !== u.name);
    for (const u of evolved) console.log(`     ↑ ${skills.find((s) => s.id === u.id)?.name} → ${u.name}`);
    const byId = new Map(skills.map((s) => [s.id, s]));
    for (const u of out.upgradedSkills) byId.set(u.id, u);
    for (const s of out.newSkills) byId.set(s.id, s);
    skills = [...byId.values()];
  }
}
