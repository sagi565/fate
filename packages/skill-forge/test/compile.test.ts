import { describe, expect, it } from 'vitest';
import type { SkillDef, SkillIdea } from '@fate/shared';
import { SKILL_IDEA_SCHEMA, classify, compileIdea, forgeJob, sanitizeIdea, skillBudget, skillCost } from '../src/index';
import { GENOMES, deeds, kindless } from './fixtures';

const ctx = { genome: GENOMES.Messi, rank: 'A' as const, rankPower: 60, level: 30, jobIndex: 2 };
const inWindow = (s: SkillDef) => { const c = skillCost(s); return c <= s.budget + 1e-6 && c >= s.budget * 0.85 - 1e-6; };

describe('compileIdea', () => {
  it('maps the canonical examples onto the right components', () => {
    const kick = compileIdea({ name: 'Free Kick', fantasy: '', description: '', kind: 'active', mechanics: [{ creates: 'football', motion: 'kicked, curving', onHit: 'stun' }] }, ctx);
    const p = kick.components[0];
    expect(p.type).toBe('projectile');
    if (p.type === 'projectile') { expect(p.visual).toBe('ball'); expect(p.curve).not.toBe(0); expect(p.onHit?.[0].status).toBe('stun'); }
    expect(kick.visual.sfx).toBe('kick');

    const grove = compileIdea({ name: 'Grove', fantasy: '', description: '', kind: 'active', mechanics: [{ creates: 'grove of trees', motion: 'grows', behavior: 'fights beside you' }] }, ctx);
    expect(grove.components[0]).toMatchObject({ type: 'summon', visual: 'tree', behavior: 'melee' });

    const peel = compileIdea({ name: 'Peel', fantasy: '', description: '', kind: 'active', mechanics: [{ creates: 'banana peel', behavior: 'lies on the ground', onHit: 'slip' }] }, ctx);
    expect(peel.components[0]).toMatchObject({ type: 'zone' });
    expect(JSON.stringify(peel.components)).toContain('slip');

    const turret = compileIdea({ name: 'Sapling', fantasy: '', description: '', kind: 'active', mechanics: [{ creates: 'sapling turret', motion: 'plants', behavior: 'shoots seeds at foes' }] }, ctx);
    expect(turret.components[0]).toMatchObject({ type: 'summon', behavior: 'shooter', attackVisual: 'seed' });
  });

  it('classifies every effect family', () => {
    const k = 'active' as const;
    expect(classify({ motion: 'dashes forward' }, k)).toBe('dash');
    expect(classify({ motion: 'slashes in a wide arc' }, k)).toBe('melee');
    expect(classify({ motion: 'sweeps in a wide arc' }, k)).toBe('melee');
    expect(classify({ creates: 'wall of ice', motion: 'raises' }, k)).toBe('terrain');
    expect(classify({ creates: 'poison cloud', behavior: 'lingers' }, k)).toBe('zone');
    expect(classify({ behavior: 'heals the party', target: 'party' }, k)).toBe('heal');
    expect(classify({ behavior: 'boosts speed and attack' }, k)).toBe('buff');
    expect(classify({ motion: 'transforms into a giant dragon' }, k)).toBe('transform');
    expect(classify({ creates: 'three wolves', motion: 'summons', behavior: 'bites foes' }, k)).toBe('summon');
    expect(classify({ creates: 'arrows', motion: 'rains down from the sky' }, k)).toBe('projectile');
  });

  it('passives become permanent buffs', () => {
    const s = compileIdea({ name: 'Deep Roots', fantasy: '', description: '', kind: 'passive', mechanics: [{ behavior: 'raising defense and regeneration' }] }, ctx);
    expect(s.cooldownMs).toBe(0);
    expect(s.mpCost).toBe(0);
    expect(s.components.every((c) => c.type === 'buff' && c.durationMs === 0)).toBe(true);
    expect(inWindow(s)).toBe(true);
  });

  it('survives weird / hostile AI ideas', () => {
    const weird: unknown[] = [
      {},
      { name: 42, kind: 'ULTRA MEGA', mechanics: 'creates: nonsense; motion: ???' },
      { name: '   ', kind: 'passive', mechanics: [{ creates: 12345 }, null, 'oops', { motion: ['spins', 'laughs'] }] },
      { name: 'Infinite Damage 999999%', kind: 'ultimate', description: 'deals 1000000 damage and stuns for 60 seconds', mechanics: [{ creates: 'the sun', motion: 'thrown at everyone forever', onHit: 'stun always for 60 seconds, freeze, burn, poison' }] },
      { name: 'Hug', kind: 'utility', mechanics: [{ behavior: 'gives everyone a warm hug', target: 'party' }] },
      { name: '<script>alert(1)</script>', kind: 'active', mechanics: [{ creates: 'xss', motion: 'injects' }] },
      { name: 'Quantum Tax Audit', kind: 'active', mechanics: [{ creates: 'tax forms', motion: 'flung in a blizzard', onHit: 'confuses' }, { creates: 'an accountant', motion: 'summons', behavior: 'taunts' }, { behavior: 'lingers' }, { motion: 'dashes' }] },
    ];
    for (const w of weird) {
      const s = compileIdea(w as SkillIdea, ctx);
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.name).not.toMatch(/[<>]/);
      expect(s.components.length).toBeGreaterThan(0);
      expect(s.components.length).toBeLessThanOrEqual(3);
      expect(inWindow(s), `${s.name} ${skillCost(s)} / ${s.budget}`).toBe(true);
      for (const c of s.components) if ('onHit' in c) for (const h of c.onHit ?? []) expect(h.durationMs).toBeLessThanOrEqual(8000);
      expect(s.description).not.toMatch(/undefined|NaN/);
    }
    const ult = compileIdea(weird[3] as SkillIdea, ctx);
    expect(ult.budget).toBeCloseTo(skillBudget(30, 'A', 60, 'ultimate'), 1);
    for (const c of ult.components) if ('onHit' in c) for (const h of c.onHit ?? []) if (h.status === 'stun') expect(h.durationMs).toBeLessThanOrEqual(2500);
  });

  it('sanitizeIdea normalises kinds and string mechanics', () => {
    expect(sanitizeIdea({ kind: 'Ultimate!!' }).kind).toBe('ultimate');
    expect(sanitizeIdea({ kind: 'support' }).kind).toBe('utility');
    expect(sanitizeIdea({ mechanics: 'creates: rock; motion: thrown' }).mechanics[0]).toEqual({ creates: 'rock', motion: 'thrown' });
  });

  it('exports a prompt-ready schema', () => {
    expect(SKILL_IDEA_SCHEMA).toContain('"mechanics"');
    expect(SKILL_IDEA_SCHEMA).toMatch(/NO numbers/i);
  });
});

describe('forgeJob with live-AI ideas', () => {
  const ideas: SkillIdea[] = [
    { name: 'Rainbow Flick', fantasy: 'The outside of the boot.', description: 'A curling flick.', kind: 'active', mechanics: [{ creates: 'football', motion: 'flicked, curving, fast', onHit: 'confuse' }] },
    { name: 'Golden Ball', fantasy: 'Eight of them.', description: 'Permanent brilliance.', kind: 'passive', mechanics: [{ behavior: 'raises crit and speed' }] },
    { name: 'Pitch Invasion', fantasy: '', description: '', kind: 'ultimate', mechanics: [{ creates: 'crowd of fans', motion: 'summons', behavior: 'fights beside you' }] },
    { name: 'La Pulga', fantasy: '', description: '', kind: 'utility', mechanics: [{ motion: 'darts forward, tiny and fast' }] },
  ];
  it('compiles the ideas into the plan, coercing kinds the rank may not have', () => {
    const outE = forgeJob({ genome: kindless(GENOMES.Tree), rank: 'E', rankPower: 20, jobIndex: 2, level: 30, deeds: deeds(), previousSkills: [] }, ideas);
    expect(outE.newSkills.some((s) => s.name === 'Rainbow Flick')).toBe(true);
    expect(outE.newSkills.some((s) => s.kind === 'ultimate')).toBe(false); // E has no ultimate slot
    for (const s of outE.newSkills) expect(inWindow(s)).toBe(true);
    const outS = forgeJob({ genome: kindless(GENOMES.Tree), rank: 'S', rankPower: 80, jobIndex: 4, level: 100, deeds: deeds(), previousSkills: [] }, ideas);
    expect(outS.newSkills.find((s) => s.name === 'Pitch Invasion')?.kind).toBe('ultimate');
  });
  it('is deterministic given input + ideas', () => {
    const a = forgeJob({ genome: kindless(GENOMES.Messi), rank: 'A', rankPower: 50, jobIndex: 3, level: 60, deeds: deeds(), previousSkills: [] }, ideas);
    const b = forgeJob({ genome: kindless(GENOMES.Messi), rank: 'A', rankPower: 50, jobIndex: 3, level: 60, deeds: deeds(), previousSkills: [] }, ideas);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('fills missing slots procedurally when the AI returns too few ideas', () => {
    const out = forgeJob({ genome: kindless(GENOMES.Tree), rank: 'S', rankPower: 50, jobIndex: 1, level: 10, deeds: deeds(), previousSkills: [] }, ideas.slice(0, 1));
    expect(out.newSkills.length).toBe(3);
  });
});
