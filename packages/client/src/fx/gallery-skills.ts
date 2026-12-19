// Sample skills for the FX gallery — what the Skill Forge might invent for these names.
import type { EffectComponent, SkillDef } from '@fate/shared';

export type SampleSkill = Pick<SkillDef, 'id' | 'name' | 'visual' | 'components' | 'element' | 'kind'> & { caster: string; blurb: string; aimUp?: number };

const proj = (o: Partial<Extract<EffectComponent, { type: 'projectile' }>>): EffectComponent => ({
  type: 'projectile', visual: 'orb', speed: 380, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 1200, size: 1, damagePct: 120, ...o,
});

export const SAMPLE_SKILLS: SampleSkill[] = [
  {
    id: 'messi:freekick', name: 'Free Kick', caster: 'Messi', kind: 'active', element: 'wind',
    blurb: 'A bending strike that curls around the wall.',
    visual: { primary: '#ffffff', secondary: '#6ab8ff', glow: '#c8e8ff', particle: 'sparks', sfx: 'kick' },
    components: [proj({ visual: 'ball', speed: 430, curve: 75, gravity: 0, size: 1.15, lifetimeMs: 1500, pierce: 1 })],
    aimUp: -0.42,
  },
  {
    id: 'tree:grove', name: 'Living Grove', caster: 'Tree', kind: 'active', element: 'nature',
    blurb: 'Treants rise from the soil and pelt foes with seeds.',
    visual: { primary: '#5ac84a', secondary: '#8a5a2a', glow: '#c8ff9a', particle: 'leaves', sfx: 'grow' },
    components: [{ type: 'summon', visual: 'tree', count: 2, durationMs: 9000, behavior: 'shooter', hpPct: 40, powerPct: 60, actionMs: 1100, attackVisual: 'seed' }],
  },
  {
    id: 'naruto:clones', name: 'Shadow Clone Barrage', caster: 'Naruto', kind: 'active', element: 'wind',
    blurb: 'Three shuriken, then two clones join the fight.',
    visual: { primary: '#ff8a2a', secondary: '#2a3a6a', glow: '#ffd08a', particle: 'smoke', sfx: 'whoosh' },
    components: [
      proj({ visual: 'shuriken', count: 3, spreadDeg: 16, speed: 560, lifetimeMs: 900, size: 1 }),
      { type: 'summon', visual: 'clone', count: 2, durationMs: 7000, behavior: 'melee', hpPct: 30, powerPct: 50, actionMs: 650 },
    ],
  },
  {
    id: 'lumen:beam', name: 'Dawn Lance', caster: 'Lumen', kind: 'active', element: 'light',
    blurb: 'A searing beam of morning light.',
    visual: { primary: '#ffe27a', secondary: '#fff4c0', glow: '#fff6d8', particle: 'motes', sfx: 'zap' },
    components: [{ type: 'melee', visual: 'beam', range: 330, width: 34, hits: 4, damagePct: 60, knockback: 30, lunge: 0 }],
  },
  {
    id: 'banana:peel', name: 'Peel Out', caster: 'Banana', kind: 'active', element: 'nature',
    blurb: 'Tosses a peel; the floor becomes a hazard.',
    visual: { primary: '#ffd84a', secondary: '#8a6a20', glow: '#fff2a0', particle: 'confetti', sfx: 'pop' },
    components: [
      proj({ visual: 'banana', speed: 300, gravity: 700, lifetimeMs: 900, size: 1.2 }),
      { type: 'zone', visual: 'peel', radius: 58, durationMs: 5000, tickMs: 500, damagePct: 10, healPct: 0, slowPct: 40, placement: 'front', onHit: [{ status: 'slip', durationMs: 900, chance: 0.6 }] },
    ],
    aimUp: -0.55,
  },
  {
    id: 'chef:flambe', name: 'Flambé', caster: 'Chef', kind: 'active', element: 'fire',
    blurb: 'Two pan strikes, then the floor catches fire.',
    visual: { primary: '#ff6a2a', secondary: '#ffc04a', glow: '#ffb060', particle: 'embers', sfx: 'sizzle' },
    components: [
      { type: 'melee', visual: 'pan', range: 56, width: 44, hits: 2, damagePct: 90, knockback: 40, lunge: 10 },
      { type: 'zone', visual: 'flame', radius: 64, durationMs: 4200, tickMs: 400, damagePct: 25, healPct: 0, slowPct: 0, placement: 'front', onHit: [{ status: 'burn', durationMs: 2000, chance: 0.5 }] },
    ],
  },
  {
    id: 'god:judgment', name: 'Judgment', caster: 'God', kind: 'ultimate', element: 'light',
    blurb: 'Ultimate: a pillar of judgment from the heavens.',
    visual: { primary: '#ffe08a', secondary: '#ffffff', glow: '#fff4c0', particle: 'stars', sfx: 'boom' },
    components: [
      { type: 'zone', visual: 'beam', radius: 56, durationMs: 2600, tickMs: 260, damagePct: 80, healPct: 0, slowPct: 30, placement: 'target' },
      { type: 'buff', target: 'self', stat: 'atk', pct: 30, durationMs: 8000 },
    ],
  },
  {
    id: 'flash:step', name: 'Thunder Step', caster: 'Raiden', kind: 'utility', element: 'lightning',
    blurb: 'Dash through enemies in a crack of lightning.',
    visual: { primary: '#ffe23a', secondary: '#7ab8ff', glow: '#fff6a0', particle: 'sparks', sfx: 'zap' },
    components: [{ type: 'dash', visual: 'bolt', distance: 150, iframesMs: 250, damagePct: 80, passThrough: true }],
  },
  {
    id: 'blade:combo', name: 'Crescent Fang', caster: 'Musashi', kind: 'active', element: 'metal',
    blurb: 'A three-cut blade combo.',
    visual: { primary: '#8ad8ff', secondary: '#e8f4ff', glow: '#d8f4ff', particle: 'sparks', sfx: 'slash' },
    components: [{ type: 'melee', visual: 'slash', range: 74, width: 60, hits: 3, damagePct: 70, knockback: 20, lunge: 14 }],
  },
  {
    id: 'mercy:heal', name: 'Mercy Bloom', caster: 'Mercy', kind: 'utility', element: 'spirit',
    blurb: 'Restores the party.',
    visual: { primary: '#8affc8', secondary: '#ffffff', glow: '#d8fff0', particle: 'petals', sfx: 'chime' },
    components: [{ type: 'heal', target: 'party', pct: 30, visual: 'leaf' }],
  },
  {
    id: 'leo:roar', name: 'King\'s Roar', caster: 'Leo', kind: 'active', element: 'fire',
    blurb: 'Transforms into a blazing lion.',
    visual: { primary: '#ffa030', secondary: '#ffe08a', glow: '#ffd060', particle: 'embers', sfx: 'roar' },
    components: [{ type: 'transform', visual: 'beast', durationMs: 8000, atkPct: 40, defPct: 20, sizeMult: 1.4 }, { type: 'buff', target: 'self', stat: 'atk', pct: 25, durationMs: 8000 }],
  },
  {
    id: 'atlas:wall', name: 'Bulwark', caster: 'Atlas', kind: 'utility', element: 'earth',
    blurb: 'Raises a stone wall and a row of spikes.',
    visual: { primary: '#c8a070', secondary: '#7a5a3a', glow: '#f0d8a0', particle: 'bits', sfx: 'thud' },
    components: [
      { type: 'terrain', visual: 'wall', shape: 'wall', width: 30, durationMs: 4000, damagePct: 0 },
      { type: 'terrain', visual: 'spike', shape: 'spikes', width: 90, durationMs: 3500, damagePct: 40 },
    ],
  },
];
