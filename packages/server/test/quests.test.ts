import { describe, expect, it } from 'vitest';
import type { QuestState, S2C } from '@fate/shared';
import { createEventsSystem } from '../src/systems/events';
import { createQuestsSystem, questRewardPreview, type QuestsSystem } from '../src/systems/quests';
import { flush, makeCtx, makePlayer, type FakeCtx, type FakePlayer } from './events.fixture';

const offered = (r: ReturnType<NonNullable<QuestsSystem['onNpcInteract']>>): QuestState[] => (r && r.quests) || [];
const lastQuests = (p: FakePlayer): QuestState[] =>
  (p.inbox.filter((m): m is Extract<S2C, { t: 'quests' }> => m.t === 'quests').at(-1)?.quests) ?? [];

function killMob(sys: QuestsSystem, killer: FakePlayer, mobId: string, id = `m${Math.random()}`, mapId = killer.mapId) {
  sys.onKill!(killer.id, { kind: 'mob', id, mobId, mapId, level: 5 });
}

function setup(opts: { aiOnline?: boolean } = {}) {
  const ctx = makeCtx(opts);
  const sys = createQuestsSystem(ctx, { random: () => 0.1, huntEveryMs: [1e12, 1e12] });
  return { ctx, sys };
}

describe('Quests', () => {
  it('writes a name quest from what the name means, then pays by rank', () => {
    const { ctx, sys } = setup();
    const messi = ctx.add(makePlayer('Messi', { rank: 'S', tags: ['football', 'ball'], mapId: 'town', level: 8 }));
    sys.onPlayerJoin!(messi);
    const quests = offered(sys.onNpcInteract!(messi, 'elder'));
    const nameQuest = quests.find((q) => q.kind === 'name')!;
    expect(nameQuest.title).toBe('Training Ground');
    expect(nameQuest.description).toContain('Messi');
    expect(quests.filter((q) => q.kind === 'daily')).toHaveLength(3);

    sys.onMessage!(messi, { t: 'questAccept', questId: nameQuest.id });
    const target = lastQuests(messi).find((q) => q.id === nameQuest.id)!;
    expect(target.status).toBe('active');
    messi.mapId = 'meadow';
    const need = target.objectives[0].need;
    const mobId = ['slime', 'wolf'].find((m) => target.objectives[0].label.includes(m === 'slime' ? 'Puddle Slime' : 'Dusk Wolf'))!;
    for (let i = 0; i < need; i++) killMob(sys, messi, mobId);
    expect(lastQuests(messi).find((q) => q.id === nameQuest.id)?.status).toBe('complete');

    sys.onMessage!(messi, { t: 'questTurnIn', questId: nameQuest.id });
    expect(ctx.grants.find((g) => g.kind === 'xp')).toMatchObject({ playerId: messi.id, amount: nameQuest.rewards.xp });
    expect(messi.char.ledger.questsDone).toBe(1);
    expect(messi.char.ledger.sinceAdvance.questsDone).toBe(1);
    // the same band's name quest is not offered twice
    expect(offered(sys.onNpcInteract!(messi, 'elder')).some((q) => q.kind === 'name')).toBe(false);

    const s = questRewardPreview('name', 20, 'S');
    const e = questRewardPreview('name', 20, 'E');
    expect(s.xp).toBeGreaterThan(e.xp);
    expect(s.glyph).toBeGreaterThan(e.glyph);
  });

  it('uses the AI Director draft when it is ready, bound to real mobs', async () => {
    const { ctx, sys } = setup({ aiOnline: true });
    ctx.aiFake.quest = (q) => q.kind === 'name'
      ? { title: 'Leaves of Tree', description: 'The forest wants Tree back.', rewardFlavor: 'Sap.', objectives: [{ kind: 'kill', target: 'Puddle Slime', count: 5, label: 'Water the saplings' }] }
      : null;
    const tree = ctx.add(makePlayer('Tree', { rank: 'B', tags: ['tree'], mapId: 'town', level: 6 }));
    sys.onPlayerJoin!(tree);
    await flush();
    const q = offered(sys.onNpcInteract!(tree, 'elder')).find((x) => x.kind === 'name')!;
    expect(q.title).toBe('Leaves of Tree');
    expect(q.objectives[0]).toMatchObject({ label: 'Water the saplings', need: 5 });
    const ctxArg = ctx.aiFake.calls.find((c) => c.method === 'writeQuest')!.arg as { mobNames: string[] };
    expect(ctxArg.mobNames).toContain('Puddle Slime');
  });

  it('falls back to procedural motifs when the AI is offline (Tree grows roots)', () => {
    const { ctx, sys } = setup();
    const tree = ctx.add(makePlayer('Tree', { rank: 'B', tags: ['tree'], mapId: 'town' }));
    const q = offered(sys.onNpcInteract!(tree, 'elder')).find((x) => x.kind === 'name')!;
    expect(q.title).toBe('Roots Run Deep');
  });

  it('Bounty Board spawns the wanted elite when its hunter arrives', () => {
    const { ctx, sys } = setup();
    const p = ctx.add(makePlayer('Hunter', { rank: 'C', mapId: 'town', level: 8 }));
    const bounty = offered(sys.onNpcInteract!(p, 'board'))[0];
    expect(bounty.kind).toBe('bounty');
    expect(bounty.title).toMatch(/^Wanted: /);
    sys.onMessage!(p, { t: 'questAccept', questId: bounty.id });
    expect(ctx.spawned).toHaveLength(0);
    p.mapId = 'meadow';
    sys.onMapChange!(p, 'town', 'meadow');
    expect(ctx.spawned).toHaveLength(1);
    const spawn = ctx.spawned[0];
    expect(spawn.opts).toMatchObject({ boss: true, nameOverride: bounty.title.replace('Wanted: ', '') });
    killMob(sys, p, spawn.mobId, 'other-instance');
    expect(lastQuests(p)[0].status).toBe('active'); // only the warrant's own target counts
    killMob(sys, p, spawn.mobId, spawn.id);
    expect(lastQuests(p)[0].status).toBe('complete');
  });

  it('offers a unique Destiny Quest at the 4th job with a Shadow of the name', () => {
    const { ctx, sys } = setup();
    const a = ctx.add(makePlayer('Zeus', { rank: 'S', jobIndex: 4, level: 22, mapId: 'town' }));
    const b = ctx.add(makePlayer('Hera', { rank: 'A', jobIndex: 3, level: 22, mapId: 'town' }));
    const da = offered(sys.onNpcInteract!(a, 'elder')).find((q) => q.kind === 'destiny')!;
    expect(da.title).toContain('Zeus');
    expect(da.objectives.map((o) => o.label)).toContain('Defeat the Shadow of Zeus');
    expect(offered(sys.onNpcInteract!(b, 'elder')).some((q) => q.kind === 'destiny')).toBe(false);
    sys.onMessage!(a, { t: 'questAccept', questId: da.id });
    a.mapId = 'wood';
    sys.onMapChange!(a, 'town', 'wood');
    expect(ctx.spawned.find((s) => s.opts?.nameOverride === 'Shadow of Zeus')).toBeDefined();
  });

  it('discovers a hidden quest near death that fails on death', () => {
    const { ctx, sys } = setup();
    const p = ctx.add(makePlayer('Grit', { rank: 'D', hp: 10 }));
    killMob(sys, p, 'slime');
    const hidden = lastQuests(p).find((q) => q.kind === 'hidden')!;
    expect(hidden).toMatchObject({ title: 'Last Breath', status: 'active' });
    sys.onDeath!(p.id);
    expect(lastQuests(p).some((q) => q.kind === 'hidden')).toBe(false);
  });

  it('discovers a hidden quest during storm weather events', () => {
    const ctx = makeCtx();
    const events = createEventsSystem(ctx, { dwellMs: 0, delayMs: [0, 0], omenMs: 0, random: () => 0 });
    const sys = createQuestsSystem(ctx, { random: () => 0.1, huntEveryMs: [1e12, 1e12] });
    const p = ctx.add(makePlayer('Pyro', { rank: 'A', tags: ['fire'], partyId: 'x' }));
    ctx.add(makePlayer('Frost', { rank: 'B', tags: ['ice'], partyId: 'x' }));
    events.force('steam_storm', 'meadow');
    ctx.t += 100; events.onTick!(100);
    ctx.t += 15_000; sys.onTick!(15_000);
    expect(lastQuests(p).find((q) => q.kind === 'hidden')?.title).toBe('Eye of the Storm');
  });

  it('runs legendary hunts and announces the first kill forever', () => {
    const ctx = makeCtx();
    createEventsSystem(ctx);
    const sys = createQuestsSystem(ctx, { random: () => 0, huntEveryMs: [1e12, 1e12] });
    const p = ctx.add(makePlayer('Slayer', { rank: 'A' }));
    const huntId = sys.startHunt('meadow');
    expect(huntId).toBeTruthy();
    const spawn = ctx.spawned[0];
    expect(spawn.opts?.boss).toBe(true);
    expect(lastQuests(p)[0]).toMatchObject({ kind: 'hunt', status: 'active' });
    killMob(sys, p, spawn.mobId, spawn.id);
    const first = ctx.broadcasts.find((b) => b.msg.t === 'notify' && b.msg.text.includes('FIRST'));
    expect(first).toBeDefined();
    expect(p.char.titles.some((t) => t.startsWith('Firstblood'))).toBe(true);
    expect(ctx.grants.some((g) => g.kind === 'xp' && g.reason === 'quest:hunt')).toBe(true); // auto turn-in

    sys.startHunt('meadow');
    killMob(sys, p, ctx.spawned[1].mobId, ctx.spawned[1].id);
    expect(ctx.broadcasts.filter((b) => b.msg.t === 'notify' && b.msg.text.includes('FIRST'))).toHaveLength(1);
  });

  it('party name quests share progress (Sun + Moon + Star)', () => {
    const { ctx, sys } = setup();
    const sun = ctx.add(makePlayer('Sol', { rank: 'A', tags: ['sun'], partyId: 'p1', mapId: 'town' }));
    const moon = ctx.add(makePlayer('Luna', { rank: 'B', tags: ['moon'], partyId: 'p1', mapId: 'town' }));
    ctx.add(makePlayer('Nova', { rank: 'C', tags: ['star'], partyId: 'p1', mapId: 'town' }));
    const qs = offered(sys.onNpcInteract!(sun, 'elder')).find((q) => q.kind === 'party')!;
    expect(qs.title).toBe('Celestial Vow');
    const qm = offered(sys.onNpcInteract!(moon, 'elder')).find((q) => q.kind === 'party')!;
    sys.onMessage!(sun, { t: 'questAccept', questId: qs.id });
    sys.onMessage!(moon, { t: 'questAccept', questId: qm.id });
    for (const p of [sun, moon]) { p.mapId = 'meadow'; sys.onMapChange!(p, 'town', 'meadow'); }
    const label = lastQuests(moon)[0].objectives[1].label;
    killMob(sys, sun, label.includes('Puddle Slime') ? 'slime' : 'wolf');
    expect(lastQuests(moon)[0].objectives[1].have).toBe(1);
  });

  it('does not let the same daily be taken twice from two givers', () => {
    const { ctx, sys } = setup();
    const p = ctx.add(makePlayer('Twice', { mapId: 'town' }));
    const a = offered(sys.onNpcInteract!(p, 'elder')).find((q) => q.kind === 'daily')!;
    sys.onMessage!(p, { t: 'questAccept', questId: a.id });
    expect(offered(sys.onNpcInteract!(p, 'elder')).some((q) => q.title === a.title && q.kind === 'daily' && q.id !== a.id)).toBe(false);
  });

  it('greets players by what their names mean, with AI lines when available', async () => {
    const { ctx, sys } = setup({ aiOnline: true });
    ctx.aiFake.line = 'Ah, Captain Luffy. The rubber kind, I hope?';
    const p = ctx.add(makePlayer('Luffy', { rank: 'S', tags: ['pirate'], mapId: 'town' }));
    const first = sys.onNpcInteract!(p, 'fen');
    expect(first && first.lines?.[0]).toContain('Luffy');
    await flush();
    const second = sys.onNpcInteract!(p, 'fen');
    expect(second && second.lines?.[0]).toBe('Ah, Captain Luffy. The rubber kind, I hope?');
  });

  it('persists quest books across sessions', () => {
    const { ctx, sys } = setup();
    const p = ctx.add(makePlayer('Keeper', { mapId: 'town' }));
    const q = offered(sys.onNpcInteract!(p, 'elder'))[0];
    sys.onMessage!(p, { t: 'questAccept', questId: q.id });
    sys.onPlayerLeave!(p);
    const sys2 = createQuestsSystem(ctx, { huntEveryMs: [1e12, 1e12] });
    sys2.onPlayerJoin!(p);
    expect(lastQuests(p).some((x) => x.id === q.id && x.status === 'active')).toBe(true);
  });
});

export type { FakeCtx };
