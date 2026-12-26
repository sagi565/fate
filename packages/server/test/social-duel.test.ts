import { describe, expect, it } from 'vitest';
import { FP_GAIN_MULT, FP_LOSS_MULT, FP_PROMOTE, RANK_MARKET_TAX } from '@fate/shared';
import { makeWorld } from './social-fake';

describe('duels', () => {
  it('runs consent → 3s countdown → fight → 1 HP finish, with flags and wager', () => {
    const w = makeWorld();
    const a = w.add('Messi', { rank: 'B', glyph: 5000 });
    const b = w.add('Kevin', { rank: 'E', glyph: 5000 });
    w.say(a, '/duel Kevin 1000');
    const inv = w.last(b, 'duelInvite')!;
    expect(w.social.pvpPermission(a.id, b.id)).toBeNull();
    w.msg(b, { t: 'duelAccept', duelId: inv.duelId });
    expect(a.char.glyph).toBe(4000);
    expect(b.char.glyph).toBe(4000);
    expect(w.last(a, 'duel')!.status).toBe('countdown');
    w.advance(1000);
    expect(w.social.pvpPermission(a.id, b.id)).toBeNull();
    w.advance(2100);
    expect(w.last(a, 'duel')!.status).toBe('fight');
    expect(w.flags.get(a.id)!.duel.on).toBe(true);
    expect(w.social.pvpPermission(b.id, a.id)).toBe('duel'); // even inside a town
    b.char.hp = 1;
    w.tick();
    const end = w.last(a, 'duel')!;
    expect(end.status).toBe('done');
    expect(end.winnerId).toBe(a.id);
    expect(end.winner).toBe(a.name);
    expect(w.flags.get(a.id)!.duel.on).toBe(false);
    expect(a.char.glyph).toBe(4000 + 2000 - Math.floor(1000 * RANK_MARKET_TAX.E));
    expect(b.char.glyph).toBe(4000);
    expect(a.char.ledger.pvpWins).toBe(1);
    expect(b.char.ledger.pvpLosses).toBe(1);
    // B beat a lower rank: no FP gain for the winner, no loss for the loser
    expect(w.fpLog).toHaveLength(0);
  });

  it('moves Fate Points when a lower rank wins, once per pair per day', () => {
    const w = makeWorld();
    const hi = w.add('Banana', { rank: 'A' });
    const lo = w.add('Kevin', { rank: 'C' });
    const duel = () => {
      w.say(lo, '/duel Banana'); w.say(hi, '/accept'); w.advance(3100);
      hi.char.hp = 1; w.tick(); hi.char.hp = 500;
    };
    duel();
    expect(w.fpLog.find((f) => f.id === lo.id)!.amount).toBeCloseTo(120 * 2 * FP_GAIN_MULT.C);
    expect(w.fpLog.find((f) => f.id === hi.id)!.amount).toBeCloseTo(-150 * 2 * FP_LOSS_MULT.A);
    duel();
    expect(w.fpLog).toHaveLength(2);
  });

  it('a duelist who flees the map forfeits; wagers are refunded on a draw', () => {
    const w = makeWorld();
    const a = w.add('Messi', { glyph: 100 }), b = w.add('Kevin', { glyph: 100 });
    w.say(a, '/duel Kevin 50'); w.say(b, '/accept'); w.advance(3100);
    b.mapId = 'field';
    w.social.onMapChange!(b, 'town', 'field');
    expect(w.last(a, 'duel')!.winnerId).toBe(a.id);

    const c = w.add('Tree', { glyph: 100 }), d = w.add('Rock', { glyph: 100 });
    w.say(c, '/duel Rock 40'); w.say(d, '/accept'); w.advance(3100);
    w.advance(3 * 60_000);
    expect(w.last(c, 'duel')!.status).toBe('done');
    expect(c.char.glyph).toBe(100);
    expect(d.char.glyph).toBe(100);
  });
});

describe('throne challenge', () => {
  it('only an A with a completed FP ladder may challenge an S', () => {
    const w = makeWorld();
    const s = w.add('Light', { rank: 'S' });
    const b = w.add('Knight', { rank: 'B', fp: 99_999 });
    const a = w.add('Banana', { rank: 'A', fp: 10 });
    w.say(b, '/throne Light');
    expect(w.errors(b)).toContain('throne.rank');
    w.say(a, '/throne Light');
    expect(w.errors(a)).toContain('throne.ladder');
    expect(s.char.rank).toBe('S');
  });

  it('the winner takes the seat; refusing forfeits; once per week', () => {
    const w = makeWorld();
    const s = w.add('Light', { rank: 'S' });
    const a = w.add('Banana', { rank: 'A', fp: FP_PROMOTE.A });
    w.say(a, '/throne Light');
    expect(w.last(s, 'duelInvite')).toBeTruthy();
    w.say(s, '/accept');
    w.advance(3100);
    expect(w.social.pvpPermission(a.id, s.id)).toBe('duel');
    s.char.hp = 1;
    w.tick();
    expect(a.char.rank).toBe('S');
    expect(s.char.rank).toBe('A');

    // the new Sovereign is challenged by another Noble and refuses
    const c = w.add('Shadow', { rank: 'A', fp: FP_PROMOTE.A });
    w.say(c, '/throne Banana');
    w.say(a, '/decline');
    expect(c.char.rank).toBe('S');
    expect(a.char.rank).toBe('A');
    // Banana cannot immediately strike back: weekly limit on the challenger
    a.char.fatePoints = FP_PROMOTE.A;
    w.say(a, '/throne Shadow');
    expect(w.errors(a)).toContain('throne.cooldown');
  });

  it('a successful defence grants FP to the Sovereign and costs the challenger', () => {
    const w = makeWorld();
    const s = w.add('Light', { rank: 'S' });
    const a = w.add('Banana', { rank: 'A', fp: FP_PROMOTE.A });
    w.say(a, '/throne Light'); w.say(s, '/accept'); w.advance(3100);
    a.char.hp = 1; w.tick();
    expect(s.char.rank).toBe('S');
    expect(a.char.rank).toBe('A');
    expect(w.fpLog.find((f) => f.id === s.id)!.amount).toBeGreaterThan(0);
    expect(w.fpLog.find((f) => f.id === a.id)!.amount).toBeCloseTo(-0.25 * FP_PROMOTE.A, -1);
  });
});
