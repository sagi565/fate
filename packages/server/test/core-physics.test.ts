import { describe, expect, it } from 'vitest';
import {
  BASE_JUMP, BASE_MOVE_SPEED, CLIMB_SPEED, GRAVITY, createPhysState, physAnim, physParamsFor, stepPlayer,
  type PhysInput, type PhysMap, type PhysState,
} from '@fate/shared';

const map: PhysMap = {
  width: 1000, height: 600, groundY: 500,
  platforms: [
    { x: 100, y: 436, w: 200, oneWay: true },   // one tier up (64)
    { x: 500, y: 436, w: 200, oneWay: false },  // solid
    { x: 760, y: 340, w: 160, oneWay: true },   // rope top
  ],
  ropes: [{ x: 800, y1: 340, y2: 500 }],
};
const none: PhysInput = { left: false, right: false, up: false, down: false, jump: false };
const run = (s: PhysState, input: Partial<PhysInput>, ms: number, dt = 16): PhysState => {
  let cur = s;
  for (let t = 0; t < ms; t += dt) cur = stepPlayer(cur, { ...none, ...input }, map, dt);
  return cur;
};

describe('shared physics', () => {
  it('falls under gravity and lands on the ground', () => {
    const s = run(createPhysState(50, 100), {}, 1500);
    expect(s.y).toBe(500);
    expect(s.grounded).toBe(true);
    expect(s.vy).toBe(0);
  });

  it('walks at move speed and respects map bounds', () => {
    const s0 = run(createPhysState(50, 500), {}, 50);
    const s1 = run(s0, { right: true }, 1000);
    expect(s1.x - s0.x).toBeCloseTo(BASE_MOVE_SPEED, -1);
    expect(s1.facing).toBe(1);
    const s2 = run(s1, { left: true }, 3000);
    expect(s2.x).toBeCloseTo(10, 5);
  });

  it('jumps to about v²/2g and lands on a one-way platform above', () => {
    let s = run(createPhysState(200, 500), {}, 50);
    let apex = s.y;
    s = stepPlayer(s, { ...none, jump: true }, map, 16);
    for (let i = 0; i < 80; i++) { s = stepPlayer(s, none, map, 16); apex = Math.min(apex, s.y); }
    const expected = (BASE_JUMP * BASE_JUMP) / (2 * GRAVITY);
    expect(500 - apex).toBeGreaterThan(expected * 0.9);
    expect(500 - apex).toBeLessThan(expected * 1.1);
    expect(s.y).toBe(436);
    expect(s.grounded).toBe(true);
  });

  it('drops through one-way platforms with down+jump but not through solid ones', () => {
    let s = createPhysState(200, 436); s.grounded = true;
    s = run(s, { down: true, jump: true }, 32);
    s = run(s, {}, 800);
    expect(s.y).toBe(500);
    let solid = createPhysState(600, 436); solid.grounded = true;
    solid = run(solid, { down: true, jump: true }, 32);
    solid = run(solid, {}, 800);
    expect(solid.y).toBe(436);
  });

  it('climbs ropes, steps off at the top, and jumps off sideways', () => {
    let s = run(createPhysState(803, 500), {}, 50);
    s = run(s, { up: true }, 100);
    expect(s.rope).toBe(0);
    expect(s.x).toBe(800);
    expect(physAnim(s)).toBe('climb');
    s = run(s, { up: true }, Math.ceil((160 / CLIMB_SPEED) * 1000) + 200);
    expect(s.rope).toBe(-1);
    expect(s.y).toBe(340);
    expect(s.grounded).toBe(true);
    // back down then jump off
    s = run(s, { down: true }, 300);
    expect(s.rope).toBe(0);
    s = run(s, { right: true, jump: true }, 16);
    expect(s.rope).toBe(-1);
    expect(s.vx).toBeGreaterThan(0);
    expect(s.vy).toBeLessThan(0);
  });

  it('is deterministic for identical input sequences', () => {
    const seq: Partial<PhysInput>[] = Array.from({ length: 200 }, (_, i) => ({ right: i % 50 < 30, jump: i % 37 === 0, up: i % 90 > 70, down: i % 120 > 110 }));
    const a = seq.reduce((s, i, k) => stepPlayer(s, { ...none, ...i }, map, 10 + (k % 7)), createPhysState(150, 300));
    const b = seq.reduce((s, i, k) => stepPlayer(s, { ...none, ...i }, map, 10 + (k % 7)), createPhysState(150, 300));
    expect(a).toEqual(b);
  });

  it('applies statuses to movement params', () => {
    expect(physParamsFor(140, 470, ['root']).canMove).toBe(false);
    expect(physParamsFor(140, 470, ['slow']).moveSpeed).toBeCloseTo(98);
    expect(physParamsFor(140, 470, ['confuse']).invertX).toBe(true);
    let s = run(createPhysState(400, 500), {}, 50);
    s = run(s, { right: true }, 500, 16);
    const rooted = [s].map((x) => { let c = x; for (let i = 0; i < 30; i++) c = stepPlayer(c, { ...none, right: true }, map, 16, physParamsFor(140, 470, ['root'])); return c; })[0];
    expect(rooted.x).toBeCloseTo(s.x, 5);
  });

  it('dash moves without gravity and then resumes', () => {
    let s = run(createPhysState(300, 500), {}, 50);
    s = { ...s, dashMs: 180, dashVx: 600 };
    s = run(s, {}, 180, 18);
    expect(s.x).toBeCloseTo(408, 0);
    expect(s.dashMs).toBe(0);
  });
});
