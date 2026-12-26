import { beforeEach, describe, expect, it } from 'vitest';
import type { CharacterState, MapDef, MobDef, MobSnap, S2C } from '@fate/shared';
import type { AudioApi } from '../src/contracts';
import { Soundscape, bossThemeFor, useSound } from '../src/core/world/soundscape';
import { createStore, type ClientStore } from '../src/state/store';

const mob = (id: string, shape: MobDef['look']['shape'], boss = false, level = 10): MobDef => ({
  id, name: id, level, hp: 100, atk: 1, def: 1, xp: 1, glyph: [1, 2], speed: 60, element: 'none', boss,
  look: { shape, palette: {}, size: boss ? 2.8 : 1 }, attacks: [], drops: [],
} as MobDef);
const DEFS = [mob('fox', 'fox'), mob('king', 'crab', true, 33), mob('oracle', 'watcher', true, 142)];
const snap = (id: string, mobId: string, x: number, over: Partial<MobSnap> = {}): MobSnap => ({ id, mobId, x, y: 0, vx: 0, facing: 1, anim: 'idle', hp: 100, maxHp: 100, statuses: [], ...over });
const map = (music = 'field_coast'): MapDef => ({ id: 'm', biome: 'coast', town: false, music, ropes: [], npcs: [] } as unknown as MapDef);
const hero = (over: Partial<CharacterState> = {}): CharacterState => ({ id: 'me', hp: 100, derived: { maxHp: 100 }, inventory: [], equipment: {}, genome: { display: 'Hero' }, ...over } as unknown as CharacterState);

let store: ClientStore, log: string[], sound: Soundscape, clock: { x: number };
const body = (x = 0, over = {}) => ({ x, y: 0, vx: 0, vy: 0, grounded: true, rope: -1, ...over });
const frame = (ms = 16, b: ReturnType<typeof body> | null = body(clock.x)) => sound.update(ms, b, clock.x, 640);
const mobs = (...list: MobSnap[]) => store.receive({ t: 'snapshot', tick: 0, time: 0, players: [], mobs: list, projectiles: [], summons: [], zones: [], drops: [] });
const hit = (targetId: string, sourceId = 'me') => store.receive({ t: 'damage', events: [{ targetId, sourceId, amount: 5, crit: false, element: 'none', x: 0, y: 0 }] });
const take = () => log.splice(0);

beforeEach(() => {
  store = createStore(); log = []; clock = { x: 0 };
  const audio: AudioApi = {
    unlock() {}, leitmotif() {}, setVolume() {}, setListener() {},
    sfx: (n) => { log.push(n); }, music: (k) => { log.push(`music ${k}`); },
    creature: (s, a, o) => { log.push(`${s} ${a}${o?.boss ? ' boss' : ''}`); }, ambience: (b) => { log.push(`amb ${b}`); },
  };
  sound = new Soundscape(store, audio);
  store.receive({ t: 'loggedIn', character: hero() });
  enter();
  take();
});
const enter = (m = map()) => store.receive({ t: 'mapEnter', map: m, mobDefs: DEFS, itemDefs: [{ id: 'crown', name: 'Crown', rarity: 'legendary' }, { id: 'twig', name: 'Twig', rarity: 'common' }], youId: 'me', spawnX: 0, spawnY: 0 } as unknown as S2C);

describe('soundscape: creatures', () => {
  it('cries when hurt, but only dies on the killing blow', () => {
    mobs(snap('a', 'fox', 50)); hit('a'); frame();
    expect(take()).toEqual(['fox hurt']);
    hit('a'); store.receive({ t: 'death', entityId: 'a' }); frame();
    expect(take()).toEqual(['fox death']);
  });

  it('voices the wind-up once per attack', () => {
    mobs(snap('a', 'fox', 50)); mobs(snap('a', 'fox', 50, { anim: 'cast' })); mobs(snap('a', 'fox', 50, { anim: 'attack' }));
    expect(take()).toEqual(['fox attack']);
  });

  it('announces a boss once, changes the music, and gives it back with a fanfare', () => {
    mobs(snap('k', 'king', 300)); frame(); frame();
    expect(take()).toEqual(['crab roar boss', 'music boss_warden']);
    store.receive({ t: 'death', entityId: 'k' });
    expect(take()).toEqual(['crab death boss', 'boss_down', 'music field_coast']);
  });

  it('leaves the boss theme when the player walks away, and does not roar again', () => {
    mobs(snap('k', 'king', 300)); frame(); take();
    clock.x = -900; frame(); frame(5000);
    expect(take()).toContain('music field_coast');
    clock.x = 0; frame();
    expect(take()).toEqual(['music boss_warden']);
  });

  it('picks the theme by level and respects boss lairs', () => {
    expect(bossThemeFor(map(), DEFS[1])).toBe('boss_warden');
    expect(bossThemeFor(map(), DEFS[2])).toBe('boss_titan');
    expect(bossThemeFor(map('boss_manor'), DEFS[2])).toBeNull();
  });
});

describe('soundscape: the player', () => {
  it('steps while running, climbs on ropes, stays quiet standing', () => {
    for (let i = 0; i < 60; i++) { clock.x += 3; frame(16, body(clock.x, { vx: 180 })); }
    expect(take().filter((n) => n === 'step').length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < 30; i++) frame();
    expect(take()).toEqual([]);
    for (let i = 0; i < 30; i++) frame(16, { ...body(clock.x), y: -i * 2, rope: 0, grounded: false });
    expect(take()).toEqual(['climb', 'climb']);
  });

  it('drinks a potion when one leaves the bag, but hears a sale as a sale', () => {
    const bag = (qty: number) => ({ inventory: [{ itemId: 'potion_hp_s', uid: 'u', qty }] });
    store.receive({ t: 'selfPatch', patch: bag(5) }); frame(100); take();
    store.receive({ t: 'selfPatch', patch: bag(4) }); frame(100); frame();
    expect(take()).toEqual(['potion_hp']);
    store.receive({ t: 'selfPatch', patch: bag(3) }); store.receive({ t: 'notify', kind: 'loot', text: 'Sold Red Draught for 5 Glyph.' }); frame(100);  frame();
    expect(take()).toEqual(['sell']);
    expect([useSound('potion_mp_l'), useSound('elixir'), useSound('scroll_might'), useSound('mat_pearl')]).toEqual(['potion_mp', 'elixir', 'scroll', null]);
  });

  it('tells gear going on from gear coming off', () => {
    store.receive({ t: 'selfPatch', patch: { equipment: { weapon: { itemId: 'w', uid: 'w1', qty: 1 } } } });
    store.receive({ t: 'selfPatch', patch: { equipment: {} } });
    store.receive({ t: 'selfPatch', patch: { equipment: { helmet: { itemId: 'h', uid: 'h1', qty: 1 } } } });
    expect(take()).toEqual(['equip_weapon', 'unequip', 'equip_armor']);
  });

  it('follows a quest from accepted to ready to done, without news on the first list', () => {
    const q = (status?: string) => store.receive({ t: 'quests', quests: status ? [{ id: 'q', status }] : [] } as unknown as S2C);
    q(); q('active'); q('active'); q('complete'); q();
    expect(take()).toEqual(['quest_accept', 'quest_ready', 'quest_done']);
  });

  it('celebrates rare loot only', () => {
    store.receive({ t: 'notify', kind: 'loot', text: 'Picked up Twig ×3' });
    store.receive({ t: 'notify', kind: 'loot', text: 'Picked up Crown' });
    expect(take()).toEqual(['loot_legendary']);
  });

  it('pings for whispers and party talk, never for my own words', () => {
    const say = (channel: string, from: string) => store.receive({ t: 'chat', channel, from, text: 'hi', time: 0 });
    say('whisper', 'Hero'); say('whisper', 'Mia'); frame(2000); say('party', 'Mia'); say('map', 'Bo');
    expect(take()).toEqual(['whisper', 'chat_party']);
  });

  it('beats faster as health runs out and stops at death', () => {
    const beats = (hp: number) => { store.receive({ t: 'selfPatch', patch: { hp } }); take(); for (let i = 0; i < 100; i++) frame(100); return take().length; };
    const low = beats(24), dying = beats(2);
    expect(low).toBeGreaterThan(5); expect(dying).toBeGreaterThan(low);
    expect(beats(0)).toBe(0); expect(beats(80)).toBe(0);
  });

  it('changes ambience with the map and goes silent on the home screen', () => {
    enter({ ...map(), biome: 'snow' } as MapDef);
    store.set({ screen: 'home' });
    expect(take()).toEqual(['amb snow', 'amb null']);
  });
});
