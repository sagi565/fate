import { describe, expect, it } from 'vitest';
import { makeWorld } from './social-fake';

const kill = (w: ReturnType<typeof makeWorld>, killerId: string, victimId: string, mapId: string) =>
  w.social.onKill!(killerId, { kind: 'player', id: victimId, level: 10, mapId });

describe('bounties', () => {
  it('pays the hunter outside towns and never the placer', () => {
    const w = makeWorld();
    const placer = w.add('Kevin', { glyph: 20_000 });
    const target = w.add('Banana', { mapId: 'field' });
    const hunter = w.add('Messi', { mapId: 'field' });
    w.msg(placer, { t: 'placeBounty', targetName: 'Banana', glyph: 10_000 });
    expect(placer.char.glyph).toBe(20_000 - 11_000); // 10% posting fee
    expect(w.flags.get(target.id)!.bounty.on).toBe(true);
    expect(w.social.pvpPermission(hunter.id, target.id)).toBe('bounty');
    // the placer is not a hunter of their own bounty
    placer.mapId = 'field';
    expect(w.social.pvpPermission(placer.id, target.id)).not.toBe('bounty');
    kill(w, hunter.id, target.id, 'field');
    expect(hunter.char.glyph).toBe(10_000);
    expect(w.flags.get(target.id)!.bounty.on).toBe(false);
    expect(w.social.pvpPermission(hunter.id, target.id)).not.toBe('bounty');
  });

  it('cannot be hunted inside towns; party and clan mates cannot claim', () => {
    const w = makeWorld();
    const placer = w.add('Kevin', { glyph: 5_000 });
    const target = w.add('Banana');
    const hunter = w.add('Messi');
    w.say(placer, '/bounty Banana 1000');
    expect(w.social.pvpPermission(hunter.id, target.id)).toBeNull(); // town
    hunter.mapId = target.mapId = 'meadow';
    expect(w.social.pvpPermission(hunter.id, target.id)).toBe('bounty');
    w.msg(target, { t: 'partyInvite', targetName: 'Messi' }); w.say(hunter, '/accept');
    expect(w.social.pvpPermission(hunter.id, target.id)).toBeNull();
  });

  it('a hunted target may strike back in self-defense', () => {
    const w = makeWorld();
    const placer = w.add('Kevin', { glyph: 5_000 });
    const target = w.add('Banana', { mapId: 'meadow' });
    const hunter = w.add('Messi', { mapId: 'meadow' });
    w.say(placer, '/bounty Banana 1000');
    expect(w.social.pvpPermission(target.id, hunter.id)).toBeNull();
    w.social.onPlayerAttack(hunter.id, target.id);
    expect(w.social.pvpPermission(target.id, hunter.id)).toBe('defense');
    expect(w.social.isOutlaw(hunter.id)).toBe(false);
    w.advance(21_000);
    expect(w.social.pvpPermission(target.id, hunter.id)).toBeNull();
  });

  it('refunds the placer when the bounty expires after 72h', () => {
    const w = makeWorld();
    const placer = w.add('Kevin', { glyph: 2_200 });
    w.add('Banana');
    w.say(placer, '/bounty Banana 2000');
    expect(placer.char.glyph).toBe(0);
    w.advance(72 * 3_600_000 + 2000);
    expect(placer.char.glyph).toBe(2000);
  });

  it('rejects tiny bounties and self-bounties', () => {
    const w = makeWorld();
    const p = w.add('Kevin', { glyph: 100_000 });
    w.say(p, '/bounty Kevin 5000');
    w.add('Banana');
    w.say(p, '/bounty Banana 10');
    expect(w.errors(p)).toEqual(['bounty.self', 'bounty.amount']);
  });
});

describe('outlaws and vendettas', () => {
  it('an unprovoked kill in a contested zone makes an outlaw and grants a 24h vendetta', () => {
    const w = makeWorld();
    const killer = w.add('Shadow', { mapId: 'field', level: 30 });
    const victim = w.add('Kevin', { mapId: 'field' });
    expect(w.social.pvpPermission(killer.id, victim.id)).toBe('contested');
    w.social.onPlayerAttack(killer.id, victim.id);
    expect(w.social.isOutlaw(killer.id)).toBe(true);
    expect(w.social.pvpPermission(victim.id, killer.id)).toBe('outlaw'); // fair game, and self-defense besides
    kill(w, killer.id, victim.id, 'field');
    expect(w.flags.get(victim.id)!.vendetta.on).toBe(true);
    // the vendetta follows the killer to safe (non-town) maps
    killer.mapId = victim.mapId = 'meadow';
    w.advance(60_000);
    expect(w.social.pvpPermission(victim.id, killer.id)).toBe('vendetta');
    // ...but never into towns
    killer.mapId = victim.mapId = 'town';
    expect(w.social.pvpPermission(victim.id, killer.id)).toBeNull();
    killer.mapId = victim.mapId = 'meadow';
    kill(w, victim.id, killer.id, 'meadow');
    expect(w.flags.get(victim.id)!.vendetta.on).toBe(false);
    // killing the outlaw cleared the red name and paid a reward
    expect(w.social.isOutlaw(killer.id)).toBe(false);
    expect(victim.char.glyph).toBe(15 * 30);
  });

  it('outlaw marks fade after 12 hours; anyone may hunt an outlaw meanwhile', () => {
    const w = makeWorld();
    const o = w.add('Shadow', { mapId: 'field' });
    const v = w.add('Kevin', { mapId: 'field' });
    const bystander = w.add('Tree', { mapId: 'meadow' });
    w.social.onPlayerAttack(o.id, v.id);
    o.mapId = 'meadow';
    expect(w.social.pvpPermission(bystander.id, o.id)).toBe('outlaw');
    w.advance(12 * 3_600_000 + 2000);
    expect(w.social.isOutlaw(o.id)).toBe(false);
    expect(w.social.pvpPermission(bystander.id, o.id)).toBeNull();
  });
});

describe('patronage', () => {
  it('a Knight+ sponsors players two ranks lower; protégé XP +5%; patron FP on rank-up', () => {
    const w = makeWorld();
    const patron = w.add('Banana', { rank: 'A', mapId: 'field', level: 20 });
    const near = w.add('Knight', { rank: 'B' });
    const low = w.add('Kevin', { rank: 'C', mapId: 'field', level: 20 });
    w.say(patron, '/patron Knight');
    expect(w.errors(patron)).toContain('patron.gap');
    w.say(patron, '/patron Kevin');
    w.say(low, '/accept');
    expect(w.social.xpMultiplier(low.id)).toBeCloseTo(1.05);
    w.msg(patron, { t: 'partyInvite', targetName: 'Kevin' }); w.say(low, '/accept');
    const shares = w.social.distributeXp!(patron.id, 1000, 'field', 20) as { playerId: string; xp: number }[];
    const p = shares.find((s) => s.playerId === patron.id)!.xp, q = shares.find((s) => s.playerId === low.id)!.xp;
    expect(q).toBe(Math.round(p * 1.05));
    low.char.rank = 'D'; // irrelevant drop, no reward
    w.advance(6000);
    low.char.rank = 'C';
    w.advance(6000);
    expect(w.fpLog.filter((f) => f.reason === 'patron:protege-rose')).toHaveLength(1);
    void near;
  });
});
