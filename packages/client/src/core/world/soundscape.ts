// ============================================================================
// Soundscape: turns what happens in the world into sound, so the scene does not have to.
//   • creature voices, boss arrival and boss music   ← snapshot / damage / death
//   • footsteps, rope, stereo listener, heartbeat     ← update() once per frame
//   • potions, gear, quests, loot, shop, chat, party  ← store state and messages
//   • ambience and ground type                        ← the current map
// It only listens: it never sends, and never touches the scene's objects.
// ============================================================================
import type { ItemRarity, MapDef, MobDef, S2C } from '@fate/shared';
import type { AudioApi, ClientState, SfxName, Store } from '../../contracts';
import { lastMapEnter, type MapEnter } from '../session';

type Msg<T extends S2C['t']> = Extract<S2C, { t: T }>;
/** The part of the predicted body the soundscape reads. */
export interface SoundBody { x: number; y: number; vx: number; vy: number; grounded: boolean; rope: number }

const STRIDE_PX = 40;            // ground covered per footstep
const STEP_MIN_MS = 170;
const RUNG_PX = 26;
const BOSS_NEAR = { x: 460, y: 260 };
const BOSS_FAR_X = 900;
const BOSS_LEAVE_MS = 4000;
const LOW_HP = 0.25;
/** Bosses from this level on get the second, heavier theme. */
const TITAN_LEVEL = 75;
const USE_CONFIRM_MS = 60;

const RARITY_SFX: Partial<Record<ItemRarity, SfxName>> = { rare: 'loot_rare', epic: 'loot_epic', legendary: 'loot_legendary' };

/** The sound of using a consumable, or null when the item makes none. */
export function useSound(itemId: string): SfxName | null {
  if (itemId.startsWith('potion_mp')) return 'potion_mp';
  if (itemId.startsWith('potion')) return 'potion_hp';
  if (itemId.startsWith('elixir')) return 'elixir';
  return itemId.startsWith('scroll') ? 'scroll' : null;
}

/** Which boss theme a fight gets; lairs that already play a boss song keep it. */
export function bossThemeFor(map: Pick<MapDef, 'music'>, boss: Pick<MobDef, 'level'>): string | null {
  if (map.music.startsWith('boss')) return null;
  return boss.level >= TITAN_LEVEL ? 'boss_titan' : 'boss_warden';
}

interface MobEar { def: MobDef; x: number; y: number; hp: number; anim: string; dead: boolean }

export class Soundscape {
  private unsubs: (() => void)[];
  private defs = new Map<string, MobDef>();
  private map: MapDef | null = null;
  private mobs = new Map<string, MobEar>();
  /** Mobs hurt since the last frame: their cry waits, so a killing blow plays only the death. */
  private hurt = new Map<string, number>();
  private roared = new Set<string>();
  private boss: { id: string; theme: string | null; lostAt: number } | null = null;
  private ear = { x: 0, y: 0 };
  private now = 0;
  private stepped = 0;
  private lastStepAt = 0;
  private climbed = 0;
  private lastX: number | null = null;
  private lastY = 0;
  private nextBeatAt = 0;
  private lastChatAt = -Infinity;
  private pendingUse: { sfx: SfxName; at: number } | null = null;
  private questStatus: Map<string, string> | null = null;

  constructor(private store: Store, private audio: AudioApi) {
    this.unsubs = [
      store.on('mapEnter', (m) => this.onMap(m)),
      store.on('snapshot', (m) => this.onSnapshot(m)),
      store.on('damage', (m) => this.onDamage(m)),
      store.on('death', (m) => this.onDeath(m)),
      store.on('notify', (m) => this.onNotify(m)),
      store.on('quests', (m) => this.onQuests(m)),
      store.on('chat', (m) => this.onChat(m)),
      // an event ends by restoring the map's music: a boss still on the field takes it back
      store.on('worldEvent', () => { if (this.boss?.theme) this.audio.music(this.boss.theme); }),
      store.subscribe((s, prev) => this.onState(s, prev)),
    ];
    const entered = lastMapEnter();
    if (entered) this.onMap(entered);
    this.syncAmbience(store.get());
  }

  destroy(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.audio.ambience?.(null);
  }

  // ---------------------------------------------------------------- per frame
  /** `body` is the predicted local player (null when there is none); the listener is the camera. */
  update(dt: number, body: SoundBody | null, camX: number, viewW: number): void {
    this.now += dt;
    this.audio.setListener?.(camX, viewW);
    if (body) { this.ear.x = body.x; this.ear.y = body.y; this.feet(body); }
    for (const [id, volume] of this.hurt) this.voice(id, 'hurt', volume);
    this.hurt.clear();
    if (this.pendingUse && this.now >= this.pendingUse.at) { this.audio.sfx(this.pendingUse.sfx); this.pendingUse = null; }
    this.watchBoss();
    this.heartbeat();
  }

  private feet(b: SoundBody): void {
    const dx = this.lastX === null ? 0 : Math.abs(b.x - this.lastX), dy = Math.abs(b.y - this.lastY);
    this.lastX = b.x; this.lastY = b.y;
    if (dx > 60 || dy > 60) { this.stepped = this.climbed = 0; return; } // teleport
    if (b.rope >= 0) {
      this.climbed += dy;
      if (this.climbed >= RUNG_PX) { this.climbed = 0; this.audio.sfx('climb'); }
    } else if (b.grounded && Math.abs(b.vx) > 12) {
      this.stepped += dx;
      if (this.stepped >= STRIDE_PX && this.now - this.lastStepAt >= STEP_MIN_MS) { this.stepped = 0; this.lastStepAt = this.now; this.audio.sfx('step'); }
    } else if (b.grounded) this.stepped = STRIDE_PX * 0.6; // the first step comes soon after setting off
  }

  private heartbeat(): void {
    const { me, screen } = this.store.get();
    const hp = me && screen === 'game' ? me.hp / Math.max(1, me.derived.maxHp) : 1;
    if (hp <= 0 || hp > LOW_HP) { this.nextBeatAt = 0; return; }
    if (this.now < this.nextBeatAt) return;
    this.nextBeatAt = this.now + 640 + 460 * (hp / LOW_HP); // faster as it gets worse
    this.audio.sfx('heartbeat', { volume: 1 - 0.35 * (hp / LOW_HP) });
  }

  // ---------------------------------------------------------------- creatures
  private onMap(m: MapEnter): void {
    this.map = m.map;
    this.defs = new Map(m.mobDefs.map((d) => [d.id, d]));
    this.mobs.clear(); this.hurt.clear(); this.roared.clear();
    this.boss = null; // the scene starts the new map's music itself
    this.lastX = null;
  }

  private onSnapshot(m: Msg<'snapshot'>): void {
    const seen = new Set<string>();
    for (const s of m.mobs) {
      seen.add(s.id);
      const was = this.mobs.get(s.id), def = was?.def ?? this.defs.get(s.mobId);
      if (!def) continue;
      const winding = (a: string) => a === 'cast' || a === 'attack';
      const mob: MobEar = { def, x: s.x, y: s.y, hp: s.hp, anim: s.anim, dead: (was?.dead ?? false) || s.hp <= 0 };
      this.mobs.set(s.id, mob);
      // the cry comes with the wind-up, so it warns before the blow lands
      if (was && !mob.dead && winding(s.anim) && !winding(was.anim)) this.voice(s.id, 'attack', 1);
    }
    for (const id of this.mobs.keys()) if (!seen.has(id)) this.mobs.delete(id);
  }

  private voice(id: string, act: 'hurt' | 'attack' | 'death' | 'roar', volume: number): void {
    const m = this.mobs.get(id);
    if (!m || (m.dead && act !== 'death') || Math.abs(m.y - this.ear.y) > 420) return;
    this.audio.creature?.(m.def.look.shape, act, { x: m.x, size: m.def.look.size, boss: m.def.boss, volume });
  }

  private onDamage(m: Msg<'damage'>): void {
    const myId = this.store.get().myId;
    for (const e of m.events) {
      if (e.heal || e.amount <= 0 || !this.mobs.has(e.targetId)) continue;
      this.hurt.set(e.targetId, Math.max(this.hurt.get(e.targetId) ?? 0, e.sourceId === myId ? 1 : 0.5));
    }
  }

  private onDeath(m: Msg<'death'>): void {
    const mob = this.mobs.get(m.entityId);
    if (!mob) return;
    this.hurt.delete(m.entityId);
    this.voice(m.entityId, 'death', 1);
    mob.dead = true;
    if (mob.def.boss && Math.abs(mob.x - this.ear.x) < BOSS_FAR_X) this.audio.sfx('boss_down');
    if (this.boss?.id === m.entityId) this.endBoss();
  }

  private watchBoss(): void {
    if (!this.map || this.store.get().screen !== 'game') return;
    if (this.boss) {
      const m = this.mobs.get(this.boss.id);
      if (m && !m.dead && Math.abs(m.x - this.ear.x) < BOSS_FAR_X) this.boss.lostAt = this.now;
      else if (this.now - this.boss.lostAt > BOSS_LEAVE_MS) this.endBoss();
      return;
    }
    for (const [id, m] of this.mobs) {
      if (!m.def.boss || m.dead || Math.abs(m.x - this.ear.x) > BOSS_NEAR.x || Math.abs(m.y - this.ear.y) > BOSS_NEAR.y) continue;
      this.boss = { id, theme: bossThemeFor(this.map, m.def), lostAt: this.now };
      if (!this.roared.has(id)) { this.roared.add(id); this.voice(id, 'roar', 1); }
      if (this.boss.theme) this.audio.music(this.boss.theme);
      return;
    }
  }

  private endBoss(): void {
    const theme = this.boss?.theme;
    this.boss = null;
    if (!theme || !this.map) return;
    const evt = this.store.get().worldEvent;
    const here = evt && evt.startsAt <= Date.now() && (evt.mapId === this.map.id || evt.tier !== 'local');
    this.audio.music(here ? `event:${evt.templateId}` : this.map.music);
  }

  // ---------------------------------------------------------------- the player's own doings
  private syncAmbience(s: ClientState): void {
    const map = s.screen === 'game' ? s.map : null;
    this.audio.ambience?.(map?.biome ?? null, { town: map?.town });
  }

  private onState(s: ClientState, prev: ClientState): void {
    if (s.screen !== prev.screen || s.map !== prev.map) {
      this.syncAmbience(s);
      if (s.screen !== 'game') { this.boss = null; this.questStatus = null; }
    }
    if (s.party && prev.party && s.party.id === prev.party.id && s.party.members.length > prev.party.members.length) this.audio.sfx('party_join');
    else if (s.party && !prev.party && prev.screen === 'game' && prev.me) this.audio.sfx('party_join');
    const me = s.me, was = prev.me;
    if (!me || !was || me === was || me.id !== was.id) return;
    if (me.equipment !== was.equipment) this.gear(me.equipment, was.equipment);
    if (me.inventory !== was.inventory && !s.trade) {
      const count = (inv: typeof me.inventory, id: string) => inv.reduce((n, e) => (e.itemId === id ? n + e.qty : n), 0);
      for (const id of new Set(was.inventory.map((e) => e.itemId))) {
        const sfx = useSound(id);
        // wait a moment: the same drop in the bag is a sale when "Sold ..." follows
        if (sfx && count(was.inventory, id) - count(me.inventory, id) === 1) { this.pendingUse = { sfx, at: this.now + USE_CONFIRM_MS }; break; }
      }
    }
  }

  private gear(now: Partial<Record<string, { uid: string }>>, was: Partial<Record<string, { uid: string }>>): void {
    let off = false;
    for (const slot of new Set([...Object.keys(now), ...Object.keys(was)])) {
      const a = now[slot]?.uid;
      if (a === was[slot]?.uid) continue;
      if (a) { this.audio.sfx(slot === 'weapon' ? 'equip_weapon' : 'equip_armor'); return; }
      off = true;
    }
    if (off) this.audio.sfx('unequip');
  }

  private onNotify(m: Msg<'notify'>): void {
    if (/^(Bought |Inventory full — bought)/.test(m.text)) { this.audio.sfx('buy'); return; }
    if (m.text.startsWith('Sold ')) { this.pendingUse = null; this.audio.sfx('sell'); return; }
    const picked = /^Picked up (.+?)(?: ×\d+)?$/.exec(m.text);
    if (!picked) return;
    const def = Object.values(this.store.get().itemDefs).find((d) => d.name === picked[1]);
    const sfx = def && RARITY_SFX[def.rarity];
    if (sfx) this.audio.sfx(sfx);
  }

  private onQuests(m: Msg<'quests'>): void {
    const was = this.questStatus;
    this.questStatus = new Map(m.quests.map((q) => [q.id, q.status]));
    if (!was) return; // the first list after entering is not news
    let best: SfxName | null = null;
    for (const q of m.quests) {
      const old = was.get(q.id);
      if (old === q.status) continue;
      if (q.status === 'turnedIn') best = 'quest_done';
      else if (q.status === 'complete' && best !== 'quest_done') best = 'quest_ready';
      else if (q.status === 'active' && old !== 'complete' && !best) best = 'quest_accept';
    }
    // turned-in quests may simply leave the list
    if (!best) for (const [id, status] of was) if (status === 'complete' && !this.questStatus.has(id)) best = 'quest_done';
    if (best) this.audio.sfx(best);
  }

  private onChat(m: Msg<'chat'>): void {
    const me = this.store.get().me?.genome.display;
    if (m.system || !me || m.from === me) return;
    if (m.channel === 'whisper') { this.audio.sfx('whisper'); return; }
    if (this.now - this.lastChatAt < 1200) return; // a busy channel ticks, it does not rattle
    this.lastChatAt = this.now;
    if (m.channel === 'party' || m.channel === 'clan') this.audio.sfx('chat_party');
    else if (m.channel === 'map') this.audio.sfx('chat', { volume: 0.7 });
  }
}
