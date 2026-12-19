import { describe, expect, it } from 'vitest';
import { makeWorld } from './social-fake';
import { splitPartyXp } from '../src/systems/social';

describe('party', () => {
  it('invites, accepts, transfers leadership, kicks and disbands', () => {
    const w = makeWorld();
    const a = w.add('Kevin'), b = w.add('Banana'), c = w.add('Tree');
    w.msg(a, { t: 'partyInvite', targetName: 'banana' });
    const inv = w.last(b, 'partyInvite')!;
    expect(inv.from).toBe('Kevin');
    w.msg(b, { t: 'partyAccept', partyId: inv.partyId });
    expect(w.last(a, 'party')!.party!.members.map((m) => m.name)).toEqual(['Kevin', 'Banana']);
    w.msg(b, { t: 'partyInvite', targetName: 'Tree' });
    expect(w.errors(b)).toContain('party.notLeader');
    w.say(a, '/party leader Banana');
    expect(w.last(a, 'party')!.party!.leaderId).toBe(b.id);
    w.say(b, '/invite Tree');
    w.say(c, '/accept');
    expect(w.last(c, 'party')!.party!.members).toHaveLength(3);
    w.msg(b, { t: 'partyKick', targetId: c.id });
    expect(w.last(c, 'party')!.party).toBeNull();
    w.msg(a, { t: 'partyLeave' });
    expect(w.last(b, 'party')!.party).toBeNull(); // only one left → disbanded
  });

  it('caps parties at six', () => {
    const w = makeWorld();
    const lead = w.add('Lead');
    for (let i = 0; i < 5; i++) {
      const p = w.add(`M${i}x`);
      w.msg(lead, { t: 'partyInvite', targetName: p.name });
      w.say(p, '/accept');
    }
    const extra = w.add('Seventh');
    w.msg(lead, { t: 'partyInvite', targetName: extra.name });
    expect(w.errors(lead)).toContain('party.full');
  });

  it('splits XP by level with the size bonus and the mixed-rank bonus', () => {
    // two same-rank members: pool = 100 · 1.12, split by level 10:30
    const even = splitPartyXp(100, [{ playerId: 'a', level: 10, rank: 'C' }, { playerId: 'b', level: 30, rank: 'C' }]);
    expect(even).toEqual([{ playerId: 'a', xp: 28 }, { playerId: 'b', xp: 84 }]);
    // all six ranks → +40% mixed bonus, five extra members → +60% size bonus
    const six = splitPartyXp(1000, (['E', 'D', 'C', 'B', 'A', 'S'] as const).map((r, i) => ({ playerId: `p${i}`, level: 20, rank: r })));
    const total = six.reduce((s, x) => s + x.xp, 0);
    expect(total).toBeCloseTo(1000 * 1.6 * 1.4, -1);
    // mixed bonus caps at 40%
    const two = splitPartyXp(1000, [{ playerId: 'a', level: 20, rank: 'E' }, { playerId: 'b', level: 20, rank: 'S' }]);
    expect(two.reduce((s, x) => s + x.xp, 0)).toBe(Math.round(1000 * 1.12 * 1.08 / 2) * 2);
  });

  it('excludes leechers more than 30 levels from the mob and members on other maps', () => {
    const w = makeWorld();
    const a = w.add('Kevin', { level: 40, mapId: 'field' });
    const b = w.add('Banana', { level: 90, mapId: 'field' });
    const c = w.add('Tree', { level: 41, mapId: 'town' });
    for (const p of [b, c]) { w.msg(a, { t: 'partyInvite', targetName: p.name }); w.say(p, '/accept'); }
    const shares = w.social.distributeXp!(a.id, 100, 'field', 42) as { playerId: string; xp: number }[];
    expect(shares).toEqual([{ playerId: a.id, xp: 100 }]);
  });

  it('returns nothing for solo kills so core applies its own formula', () => {
    const w = makeWorld();
    const a = w.add('Kevin');
    expect(w.social.distributeXp!(a.id, 100, 'town', 10)).toBeUndefined();
  });

  it('pays mentor FP to high ranks who carry a low rank through a boss', () => {
    const w = makeWorld();
    const s = w.add('Light', { rank: 'S', mapId: 'field' });
    const e = w.add('Kevin', { rank: 'E', mapId: 'field' });
    w.msg(s, { t: 'partyInvite', targetName: 'Kevin' }); w.say(e, '/accept');
    w.social.onKill!(e.id, { kind: 'mob', id: 'm1', mobId: 'boss', boss: true, level: 20, mapId: 'field' });
    expect(w.fpLog.find((f) => f.id === s.id && f.reason === 'party:mentor-boss')).toBeTruthy();
    expect(w.fpLog.find((f) => f.id === e.id)).toBeUndefined();
  });
});
