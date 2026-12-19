import { describe, expect, it } from 'vitest';
import { CLAN_CREATE_COST } from '@fate/shared';
import { makeWorld } from './social-fake';
import { clanPalette } from '../src/systems/social';

describe('clans', () => {
  it('only Guildfolk (C) and above may found; D and E may only join', () => {
    const w = makeWorld();
    for (const rank of ['E', 'D'] as const) {
      const p = w.add(`Low${rank}`, { rank, level: 50, glyph: CLAN_CREATE_COST });
      w.msg(p, { t: 'clanCreate', name: 'Undercroft', motto: '' });
      expect(w.errors(p)).toContain('clan.rank');
      expect(p.char.glyph).toBe(CLAN_CREATE_COST);
    }
    const c = w.add('Tree', { rank: 'C', level: 30, glyph: CLAN_CREATE_COST + 5 });
    w.msg(c, { t: 'clanCreate', name: 'Red Dawn', motto: 'We rise' });
    const clan = w.last(c, 'clan')!.clan!;
    expect(clan.name).toBe('Red Dawn');
    expect(clan.members[0].role).toBe('founder');
    expect(c.char.glyph).toBe(5);
    expect(c.char.clanId).toBe(clan.id);

    const d = w.players.get('id_lowd')!;
    w.msg(c, { t: 'clanInvite', targetName: d.name });
    const inv = w.last(d, 'clanInvite')!;
    w.msg(d, { t: 'clanAccept', clanId: inv.clanId });
    expect(w.last(d, 'clan')!.clan!.members.find((m) => m.name === 'LowD')!.role).toBe('initiate');
  });

  it('requires level, funds and a unique name', () => {
    const w = makeWorld();
    const a = w.add('Banana', { rank: 'A', level: 10, glyph: CLAN_CREATE_COST });
    w.msg(a, { t: 'clanCreate', name: 'Peel', motto: '' });
    expect(w.errors(a)).toContain('clan.level');
    a.char.level = 30; a.char.glyph = 10;
    w.msg(a, { t: 'clanCreate', name: 'Peel', motto: '' });
    expect(w.errors(a)).toContain('clan.cost');
    const b = w.add('Light', { rank: 'S', level: 99, glyph: CLAN_CREATE_COST });
    w.msg(b, { t: 'clanCreate', name: 'Peel', motto: '' });
    a.char.glyph = CLAN_CREATE_COST;
    w.msg(a, { t: 'clanCreate', name: 'peel', motto: '' });
    expect(w.errors(a)).toContain('clan.taken');
  });

  it('enforces role permissions and founder succession', () => {
    const w = makeWorld();
    const f = w.add('Light', { rank: 'S', level: 60, glyph: CLAN_CREATE_COST });
    w.say(f, '/clan create Dawnguard | Light first');
    const m = w.add('Kevin', { rank: 'E' });
    const k = w.add('Knight', { rank: 'B' });
    for (const p of [m, k]) { w.say(f, `/clan invite ${p.name}`); w.say(p, '/accept'); }
    // an initiate cannot invite or kick
    w.say(m, '/clan kick Knight');
    expect(w.errors(m)).toContain('clan.perm');
    w.say(f, '/clan promote Knight elder');
    expect(w.last(f, 'clan')!.clan!.members.find((x) => x.name === 'Knight')!.role).toBe('elder');
    // an elder cannot promote to elder (own level)
    w.say(k, '/clan promote Kevin elder');
    expect(w.errors(k)).toContain('clan.perm');
    // founder leaves → the elder of founding class inherits
    w.msg(f, { t: 'clanLeave' });
    const after = w.last(k, 'clan')!.clan!;
    expect(after.leaderId).toBe(k.id);
    expect(after.members.find((x) => x.id === k.id)!.role).toBe('founder');
  });

  it('derives clan rank from member ranks', () => {
    const w = makeWorld();
    const f = w.add('Light', { rank: 'S', level: 60, glyph: CLAN_CREATE_COST });
    w.say(f, '/clan create Solar');
    expect(w.last(f, 'clan')!.clan!.rank).toBe('E'); // one S of twenty seats = 3.0 score
    for (let i = 0; i < 19; i++) {
      const p = w.add(`Sun${String.fromCharCode(97 + i)}`, { rank: 'S' });
      w.say(f, `/clan invite ${p.name}`); w.say(p, '/accept');
    }
    expect(w.last(f, 'clan')!.clan!.rank).toBe('S');
  });

  it('builds a stable palette from the clan name', () => {
    expect(clanPalette('Akatsuki')).toEqual(clanPalette('akatsuki'));
    expect(clanPalette('Red Dawn').primary).toMatch(/^#[0-9a-f]{6}$/);
    expect(clanPalette('Red Dawn')).not.toEqual(clanPalette('Blue Tide'));
  });

  it('runs a consented clan war and pays FP to winners', () => {
    const w = makeWorld();
    const a = w.add('Light', { rank: 'S', level: 60, glyph: CLAN_CREATE_COST, mapId: 'meadow' });
    const b = w.add('Shadow', { rank: 'A', level: 60, glyph: CLAN_CREATE_COST, mapId: 'meadow' });
    w.say(a, '/clan create Dawn');
    w.say(b, '/clan create Dusk');
    expect(w.social.pvpPermission(a.id, b.id)).toBeNull();
    w.say(a, '/clan war Dusk');
    w.say(b, '/accept');
    w.advance(2 * 60_000 + 10);
    expect(w.social.pvpPermission(a.id, b.id)).toBe('war');
    w.social.onKill!(a.id, { kind: 'player', id: b.id, level: 60, mapId: 'meadow' });
    w.advance(20 * 60_000);
    expect(w.fpLog.some((f) => f.id === a.id && f.reason === 'clan:war-win')).toBe(true);
    expect(w.social.pvpPermission(a.id, b.id)).toBeNull();
    expect(b.char.fatePoints).toBe(0);
  });
});
