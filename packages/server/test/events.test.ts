import { describe, expect, it } from 'vitest';
import type { S2C } from '@fate/shared';
import { applyDecision, createEventsSystem, eventsFor, type EventsSystem } from '../src/systems/events';
import { TEMPLATES, moonPhase } from '../src/systems/events/templates';
import { flush, makeCtx, makePlayer, spawnedIds, MOBS, type FakeCtx } from './events.fixture';

const FAST = { dwellMs: 0, delayMs: [0, 0] as [number, number], omenMs: 1000, random: () => 0 };

function step(ctx: FakeCtx, sys: EventsSystem, ms: number) {
  ctx.t += ms;
  sys.onTick!(ms);
}

/** Kill every event mob until the event on `mapId` ends (or `max` rounds pass). */
function clearEvent(ctx: FakeCtx, sys: EventsSystem, killerId: string, mapId = 'meadow', max = 30) {
  const killed = new Set<string>();
  for (let i = 0; i < max && sys.active(mapId); i++) {
    for (const s of ctx.spawned.filter((x) => x.opts?.tag?.startsWith('event:'))) {
      for (const id of s.id.split(',')) {
        if (killed.has(id)) continue;
        killed.add(id);
        sys.onKill!(killerId, { kind: 'mob', id, mobId: s.mobId, mapId, level: 5 });
      }
    }
    step(ctx, sys, 1000);
  }
}

const worldEvents = (ctx: FakeCtx, phase: string) =>
  ctx.broadcasts.map((b) => b.msg).filter((m): m is Extract<S2C, { t: 'worldEvent' }> => m.t === 'worldEvent' && m.phase === phase);

describe('Resonance Engine', () => {
  it('has at least 18 hand-authored templates with unique ids', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(18);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(TEMPLATES.map((t) => t.id)).not.toContain('uprising');
  });

  it('runs a full Eclipse: omen, sky, waves, rewards, chronicle and landmark', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    expect(eventsFor(ctx)).toBe(sys);
    const lux = ctx.add(makePlayer('Lux', { rank: 'A', tags: ['light', 'holy'], x: 300 }));
    const umbra = ctx.add(makePlayer('Umbra', { rank: 'A', tags: ['shadow'], x: 500 }));
    const crowd = ctx.add(makePlayer('Pebble', { rank: 'E', x: 700 }));

    step(ctx, sys, 10_000); // dwell + schedule
    expect(sys.pending()).toEqual([{ mapId: 'meadow', templateId: 'eclipse', fireAt: ctx.t }]);
    step(ctx, sys, 10_000); // roll → omen
    expect(worldEvents(ctx, 'omen')).toHaveLength(1);
    expect(sys.active('meadow')?.tier).toBe('regional');
    expect(ctx.mapEvents.get('meadow')).toBeUndefined();

    step(ctx, sys, 1000); // omen over → live
    const snap = ctx.mapEvents.get('meadow');
    expect(snap).toMatchObject({ templateId: 'eclipse', weather: 'eclipse', participants: ['Lux', 'Umbra'] });
    expect(ctx.spawned[0].opts?.nameOverride).toBe('Eclipsed Puddle Slime');

    clearEvent(ctx, sys, lux.id);
    expect(sys.active('meadow')).toBeUndefined();
    expect(ctx.mapEvents.get('meadow')).toBeNull();
    expect(ctx.spawned.some((s) => s.opts?.boss)).toBe(true);
    const end = worldEvents(ctx, 'end')[0];
    expect(end.result).toMatch(/sun returns/);

    const xp = (id: string) => ctx.grants.filter((g) => g.kind === 'xp' && g.playerId === id).reduce((a, g) => a + Number(g.amount), 0);
    expect(xp(lux.id)).toBeGreaterThan(xp(crowd.id)); // protagonists and higher ranks earn more
    expect(xp(umbra.id)).toBeGreaterThan(0);
    expect(xp(crowd.id)).toBeGreaterThan(0); // the crowd still shares
    expect(ctx.grants.some((g) => g.kind === 'item' && g.amount === 'mat_spirit_dust')).toBe(true); // fallback item id
    expect(sys.chronicle.recent(1)[0]).toMatchObject({ templateId: 'eclipse', success: true, protagonists: ['Lux', 'Umbra'] });
    expect(sys.landmarks('meadow').map((l) => l.name)).toContain('Eclipse Scar');
    expect(sys.chronicle.scars('meadow')).toBe(1);

    // cooldown: the same names do not resonate again right away
    step(ctx, sys, 10_000);
    step(ctx, sys, 10_000);
    expect(sys.active('meadow')).toBeUndefined();
    expect(sys.pending()).toEqual([]);
  });

  it('events belong to the strong: weak names do not trigger', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    ctx.add(makePlayer('Dawn', { rank: 'C', tags: ['light'] }));
    ctx.add(makePlayer('Night', { rank: 'D', tags: ['shadow'] }));
    for (let i = 0; i < 5; i++) step(ctx, sys, 10_000);
    expect(sys.pending()).toEqual([]);
    expect(sys.active('meadow')).toBeUndefined();
  });

  it('towns are sanctuaries: only cosmetic events', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    ctx.add(makePlayer('Lux', { rank: 'A', tags: ['light'], mapId: 'town' }));
    ctx.add(makePlayer('Umbra', { rank: 'A', tags: ['shadow'], mapId: 'town' }));
    const sov = ctx.add(makePlayer('Zeus', { rank: 'S', rankPower: 95, tags: ['divine'], mapId: 'town' }));
    step(ctx, sys, 10_000);
    expect(sys.pending().map((p) => p.templateId)).toEqual(['omen']);
    step(ctx, sys, 10_000);
    step(ctx, sys, 1000);
    expect(ctx.mapEvents.get('town')).toMatchObject({ templateId: 'omen', participants: [sov.name] });
    expect(ctx.spawned).toHaveLength(0);
  });

  it('applies weekly diminishing returns per protagonist set', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, { ...FAST, cooldownMs: { local: 0, regional: 0 } });
    const a = ctx.add(makePlayer('Lux', { rank: 'A', tags: ['light'] }));
    const b = ctx.add(makePlayer('Umbra', { rank: 'A', tags: ['shadow'] }));
    const key = [a.id, b.id].sort().join('+');
    for (let i = 0; i < 3; i++) sys.chronicle.bumpPair(key, ctx.t);
    step(ctx, sys, 10_000);
    expect(sys.pending()).toEqual([]);
  });

  it('lets the AI Director re-skin a template event', async () => {
    const ctx = makeCtx({ aiOnline: true });
    ctx.aiFake.event = () => ({
      fire: true, templateId: 'eclipse', title: 'The Bitten Sun', description: 'Lux and Umbra tear the sky.', tier: 'mythic',
      durationSec: 5, participants: [], weather: 'ash', skyTint: '#330000',
      spawn: [{ mobConcept: 'Gnashing Wolf', count: 4, boss: false }, { mobConcept: 'Sun-Eater', count: 1, boss: true }],
    });
    const sys = createEventsSystem(ctx, FAST);
    ctx.add(makePlayer('Lux', { rank: 'A', tags: ['light'] }));
    ctx.add(makePlayer('Umbra', { rank: 'A', tags: ['shadow'] }));
    step(ctx, sys, 10_000);
    step(ctx, sys, 10_000);
    await flush();
    const run = sys.active('meadow');
    expect(run).toMatchObject({ title: 'The Bitten Sun', tier: 'regional', weather: 'ash', skyTint: '#330000' });
    expect(run!.endsAt - run!.startsAt).toBe(480 * 0.6 * 1000); // duration clamped to the template's range
    const hint = (ctx.aiFake.calls[0].arg as { recentEvents: string[] }).recentEvents;
    expect(hint.some((h) => h.startsWith('resonance:eclipse'))).toBe(true);
    step(ctx, sys, 1000);
    expect(ctx.spawned[0].opts?.nameOverride).toBe('Gnashing Wolf');
    expect(ctx.spawned[0].mobId).toBe('wolf');
  });

  it('lets the AI Director veto an event', async () => {
    const ctx = makeCtx({ aiOnline: true });
    ctx.aiFake.event = () => ({ fire: false, title: 'x', description: 'y', tier: 'local', durationSec: 60, participants: [] });
    const sys = createEventsSystem(ctx, FAST);
    ctx.add(makePlayer('Lux', { rank: 'A', tags: ['light'] }));
    ctx.add(makePlayer('Umbra', { rank: 'A', tags: ['shadow'] }));
    step(ctx, sys, 10_000);
    step(ctx, sys, 10_000);
    await flush();
    expect(sys.active('meadow')).toBeUndefined();
  });

  it('lets the AI Director invent a brand-new event on a pulse', async () => {
    const ctx = makeCtx({ aiOnline: true });
    ctx.aiFake.event = (ec) => ({
      fire: true, templateId: 'ai_vision', title: 'Rain of Bananas', description: 'Bananas fall from the sky around Banana.', tier: 'local',
      durationSec: 240, participants: [ec.players[0].id], weather: 'rain', spawn: [{ mobConcept: 'Peel Slime', count: 5, boss: false }],
    });
    const sys = createEventsSystem(ctx, { ...FAST, aiPulseMs: 0 });
    ctx.add(makePlayer('Banana', { rank: 'A', tags: ['fruit', 'food'] }));
    step(ctx, sys, 10_000);
    await flush();
    expect(sys.active('meadow')).toMatchObject({ templateId: 'ai_vision', title: 'Rain of Bananas', participants: ['Banana'] });
    step(ctx, sys, 1000);
    expect(ctx.spawned[0]).toMatchObject({ mobId: 'slime', opts: { nameOverride: 'Peel Slime' } });
  });

  it('Clash of Legends ends in a duel whose winner becomes a Legend', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    const luffy = ctx.add(makePlayer('Luffy', { rank: 'S', flags: ['icon'], archetype: 'pirate', rankPower: 90 }));
    const naruto = ctx.add(makePlayer('Naruto', { rank: 'S', flags: ['icon'], archetype: 'ninja', rankPower: 80 }));
    step(ctx, sys, 10_000);
    expect(sys.pending()[0].templateId).toBe('clash_of_legends');
    step(ctx, sys, 10_000);
    step(ctx, sys, 1000);
    expect(ctx.mapEvents.get('meadow')?.arena).toBeDefined();
    clearEvent(ctx, sys, luffy.id, 'meadow', 4);
    expect(ctx.flags.filter((f) => f.flag === 'duel' && f.on).map((f) => f.id).sort()).toEqual([luffy.id, naruto.id].sort());
    sys.onKill!(naruto.id, { kind: 'player', id: luffy.id, mapId: 'meadow', level: 10 });
    step(ctx, sys, 1000);
    expect(sys.active('meadow')).toBeUndefined();
    expect(naruto.char.titles).toContain('Legend of Sunpetal Meadow');
    expect(luffy.char.titles).not.toContain('Legend of Sunpetal Meadow');
    expect(ctx.grants.some((g) => g.kind === 'fp' && g.playerId === luffy.id && Number(g.amount) < 0)).toBe(true);
    expect(sys.landmarks('meadow').map((l) => l.name)).toContain('Statue of Naruto');
    expect(ctx.broadcasts.some((b) => b.scope === '*' && b.msg.t === 'chat')).toBe(true); // global tier reaches everyone
  });

  it('spells words with party initials exactly once', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, { ...FAST, cooldownMs: { local: 0 } });
    for (const n of ['Fox', 'Iris', 'Rex', 'Eve']) ctx.add(makePlayer(n, { rank: 'B', partyId: 'party1', mapId: 'town' }));
    step(ctx, sys, 10_000);
    step(ctx, sys, 10_000);
    expect(sys.active('town')).toMatchObject({ templateId: 'acrostic_awakening' });
    expect(sys.active('town')?.description).toContain('F · I · R · E');
    step(ctx, sys, 200_000); // omen → live
    step(ctx, sys, 1000); // ends
    expect(sys.active('town')).toBeUndefined();
    for (let i = 0; i < 4; i++) step(ctx, sys, 10_000);
    expect(sys.active('town')).toBeUndefined();
  });

  it('boosts XP on the map during Steam Storm', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    const pyro = ctx.add(makePlayer('Pyro', { rank: 'A', tags: ['fire'], partyId: 'p' }));
    ctx.add(makePlayer('Frost', { rank: 'B', tags: ['ice'], partyId: 'p' }));
    expect(sys.force('steam_storm', 'meadow')).toBe(true);
    step(ctx, sys, 1000);
    expect(sys.xpMultiplier('meadow')).toBe(1.5);
    sys.onKill!(pyro.id, { kind: 'mob', id: 'not-event', mobId: 'slime', mapId: 'meadow', level: 5 });
    expect(ctx.grants.find((g) => g.kind === 'xp')).toMatchObject({ playerId: pyro.id, amount: MOBS[0].xp * 0.5 });
  });

  it('celebrates Name Day on the anniversary', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    const p = ctx.add(makePlayer('Birthday', { rank: 'D', createdAt: Date.UTC(2025, 11, 19) }));
    sys.onPlayerJoin!(p);
    expect(sys.active('meadow')).toMatchObject({ templateId: 'name_day' });
    expect(ctx.grants.some((g) => g.kind === 'item' && g.amount === 'cos_party_hat')).toBe(true);
    sys.onPlayerJoin!(p);
    expect(ctx.grants.filter((g) => g.kind === 'item')).toHaveLength(1);
  });

  it('tells lore through flavor NPCs', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    sys.chronicle.addLandmark('town', { name: 'Statue of Zeus', kind: 'statue', by: ['Zeus'], at: ctx.t });
    const p = ctx.add(makePlayer('Visitor', { mapId: 'town' }));
    expect(sys.onNpcInteract!(p, 'fen')).toMatchObject({ lines: [expect.stringContaining('Statue of Zeus')] });
    expect(sys.onNpcInteract!(p, 'elder')).toBeUndefined();
  });

  it('keeps landmarks bounded and lets the old ones crumble', () => {
    const ctx = makeCtx();
    const sys = createEventsSystem(ctx, FAST);
    for (let i = 0; i < 15; i++) sys.chronicle.addLandmark('meadow', { name: `L${i}`, kind: 'statue', by: [], at: ctx.t + i });
    const lm = sys.landmarks('meadow');
    expect(lm).toHaveLength(12);
    expect(lm.some((l) => l.kind === 'ruin')).toBe(true);
    expect(lm.at(-1)?.name).toBe('L14');
  });

  it('applyDecision never escapes template bounds', () => {
    const plan = TEMPLATES.find((t) => t.id === 'steam_storm')!;
    const base = { title: 't', description: 'd', omen: 'o', durationSec: 300, waves: [{ name: 'x', query: {}, count: 8 }], objective: { kind: 'kills' as const, need: 10 }, reward: { mult: 1 }, successText: 's', failText: 'f' };
    const out = applyDecision(base, { fire: true, title: 'T', description: 'D', tier: 'local', durationSec: 99999, participants: [], spawn: [{ mobConcept: 'Huge Horde', count: 12, boss: false }] });
    expect(out.durationSec).toBe(450);
    expect(out.waves[0].count).toBe(12);
    expect(plan.id).toBe('steam_storm');
  });

  it('computes the lunar phase for Blood Moon', () => {
    const full = Date.UTC(2026, 0, 3, 10, 0); // a full moon
    expect(Math.abs(moonPhase(full).phase - 0.5)).toBeLessThan(0.03);
    const p = moonPhase(Date.UTC(2026, 0, 18, 19)).phase; // a new moon
    expect(Math.min(p, 1 - p)).toBeLessThan(0.03);
  });
});
