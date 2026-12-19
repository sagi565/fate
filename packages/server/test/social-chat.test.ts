import { describe, expect, it } from 'vitest';
import { makeWorld } from './social-fake';

describe('chat', () => {
  it('delivers map, whisper, party and rank-hall messages; nothing is filtered', () => {
    const w = makeWorld();
    const a = w.add('God', { rank: 'S' }), b = w.add('Admin', { rank: 'E' }), c = w.add('Satan', { rank: 'S', mapId: 'field' });
    w.say(a, 'damn this is a holy war');
    expect(w.last(b, 'chat')!.text).toBe('damn this is a holy war');
    expect(w.last(c, 'chat')).toBeUndefined();
    w.say(a, '/w satan hello there');
    const wh = w.last(c, 'chat')!;
    expect(wh.channel).toBe('whisper');
    expect(wh.from).toBe('God');
    w.say(c, '/r hi');
    expect(w.last(a, 'chat')!.text).toBe('hi');
    w.say(a, '/rank sovereigns only');
    expect(w.last(c, 'chat')!.text).toBe('sovereigns only');
    expect(w.last(b, 'chat')!.text).not.toBe('sovereigns only');
    w.say(a, '/p nobody hears');
    expect(w.errors(a)).toContain('chat.party');
  });

  it('marks verified staff — taking the name Admin gives no badge', () => {
    const w = makeWorld();
    const fake = w.add('Admin'), real = w.add('Mira');
    w.staff.add(real.id);
    w.say(fake, 'I am staff');
    expect((w.last(real, 'chat') as { staff?: boolean }).staff).toBeUndefined();
    w.say(real, 'No, I am');
    expect((w.last(fake, 'chat') as { staff?: boolean }).staff).toBe(true);
  });

  it('flood control mutes bursts and cools down world chat', () => {
    const w = makeWorld();
    const a = w.add('Spammer'), b = w.add('Reader');
    for (let i = 0; i < 10; i++) w.say(a, `msg ${i}`);
    expect(w.all(b, 'chat')).toHaveLength(6);
    expect(w.errors(a)).toContain('chat.flood');
    w.advance(11_000);
    w.say(a, 'back', 'world');
    w.say(a, 'again', 'world');
    expect(w.errors(a)).toContain('chat.world');
  });

  it('answers /help and rejects unknown commands', () => {
    const w = makeWorld();
    const a = w.add('Kevin');
    w.say(a, '/help');
    expect(w.all(a, 'chat').length).toBeGreaterThan(3);
    w.say(a, '/frobnicate');
    expect(w.errors(a)).toContain('cmd.unknown');
  });
});
