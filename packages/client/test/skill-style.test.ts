import { describe, expect, it } from 'vitest';
import type { EffectComponent, SkillVisual } from '@fate/shared';
import { SKILL_POSES } from '@fate/shared';
import { CASTS, IMPACTS, MOTIONS, TRAILS, poseAnimFor, resolveSkillStyle } from '../src/fx/style';

const vis = (o: Partial<SkillVisual> = {}): SkillVisual => ({ primary: '#ff8040', secondary: '#ffd080', glow: '#fff0c0', particle: 'embers', sfx: 'boom', ...o });
const proj: EffectComponent = { type: 'projectile', visual: 'orb', speed: 400, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 1000, size: 1, damagePct: 100 };

describe('resolveSkillStyle', () => {
  it('is deterministic and always valid', () => {
    for (let i = 0; i < 200; i++) {
      const sk = { id: `name${i}:j1:s${i % 5}`, element: (['fire', 'water', 'lightning', 'earth', 'void'] as const)[i % 5], visual: vis(), components: [proj] };
      const a = resolveSkillStyle(sk), b = resolveSkillStyle({ ...sk });
      expect(a).toEqual(b);
      expect(MOTIONS).toContain(a.motion); expect(TRAILS).toContain(a.trail);
      expect(IMPACTS).toContain(a.impact); expect(CASTS).toContain(a.cast);
      expect(SKILL_POSES).toContain(a.pose);
      expect(a.vary).toBeGreaterThanOrEqual(0); expect(a.vary).toBeLessThanOrEqual(1);
    }
  });

  it('respects explicit forge fields', () => {
    const s = resolveSkillStyle({ id: 'x', element: 'fire', visual: vis({ motion: 'boomerang', trail: 'ink', impact: 'stamp', cast: 'glyph', pose: 'kick', vary: 0 }), components: [proj] });
    expect(s).toMatchObject({ motion: 'boomerang', trail: 'ink', impact: 'stamp', cast: 'glyph', pose: 'kick', vary: 0, hue: 0, scale: 1 });
    expect(poseAnimFor({ id: 'x', element: 'fire', visual: vis({ pose: 'kick' }), components: [proj] })).toBe('pose:kick');
  });

  it('gives different names the same base in different signatures', () => {
    const sigs = new Set<string>();
    for (const n of ['Thor', 'Pikachu', 'Zeus', 'Raiden', 'Volt', 'Storm', 'Sparky', 'Tesla']) {
      const s = resolveSkillStyle({ id: `${n.toLowerCase()}:j0:s1`, element: 'lightning', visual: vis(), components: [{ ...proj, visual: 'bolt' }] });
      sigs.add(`${s.motion}|${s.trail}|${s.impact}|${s.cast}`);
    }
    expect(sigs.size).toBeGreaterThanOrEqual(5);
  });

  it('picks a body pose that fits the delivery', () => {
    expect(resolveSkillStyle({ id: 'm:basic', element: 'wind', visual: vis(), components: [{ ...proj, visual: 'ball', curve: 60 }] }).pose).toBe('kick');
    expect(resolveSkillStyle({ id: 't:basic', element: 'nature', visual: vis(), components: [{ type: 'summon', visual: 'tree', count: 1, durationMs: 1, behavior: 'shooter', hpPct: 1, powerPct: 1, actionMs: 1 }] }).pose).toBe('summon');
  });
});
