// ============================================================================
// The court: a Sovereign (S) gathers names of lower rank around the throne.
//   members get a title on their nameplate, a shield against everyone below S in
//   open PvP and a little less damage from monsters while their Sovereign is online;
//   the Sovereign gets an army that grows with every seat taken, an E's included.
// The hierarchy stays intact: only an S leads, and protection is clamped so that a
// member never outlasts the weakest name of the next rank (see monsterMult).
//
// Not to be confused with patronage (systems/social/patronage.ts): a patron helps
// up to three protégés GROW (+XP); a court shelters many and marches together.
// ============================================================================
import { balanceSkill, skillBudget } from '@fate/skill-forge';
import { RANKS, RANK_INDEX, RANK_STAT_BASE } from '@fate/shared';
import type { Archetype, C2S, CharacterState, CourtState, NameGenome, Rank, S2C, SkillDef, SummonComp } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import { rankMultiplier } from '../../core/character';
import type { LegendHub, LegendPart } from './part';

export const COURT_CAPACITY = 12;
export const COURT_INVITE_TTL = 30_000;          // the client's invitation toast lives as long
export const COURT_INVITE_GAP = 1500;            // between two invitations of one lord
export const COURT_REINVITE_MS = 60_000;         // before the same person is asked again
export const COURT_SHIELD_LOST_MS = 60_000;      // a member who strikes first stands alone this long
export const COURT_GUARD_ONLINE = 0.05;
export const COURT_GUARD_NEAR = 0.10;
export const MUSTER_COOLDOWN = 180_000;
export const MUSTER_DURATION = 20_000;
export const ARMY_MAX = 8;                       // the engine's limit of summons per owner
const COLLECTION = 'courts';
const REFRESH_MS = 1000;

export interface Seat { id: string; name: string; rank: Rank; rankPower: number; level: number; archetype?: Archetype; since: number }
export interface CourtRecord { id: string; name: string; lordRank: Rank; foundedAt: number; musterReadyAt: number; members: Seat[] }
interface Invite { lordId: string; targetId: string; targetName: string; expiresAt: number }

// ---- titles --------------------------------------------------------------------
type Calling = 'steel' | 'magic' | 'swift' | 'craft';
const CALLING: Record<Archetype, Calling> = {
  knight: 'steel', brawler: 'steel', warlord: 'steel', beast: 'steel', reaper: 'steel', monk: 'steel', pirate: 'steel',
  mage: 'magic', celestial: 'magic', summoner: 'magic', sage: 'magic', glitch: 'magic',
  ninja: 'swift', trickster: 'swift', striker: 'swift', ranger: 'swift',
  chef: 'craft', artisan: 'craft', bard: 'craft', ordinary: 'craft',
};
const ROLES: Record<'B' | 'C' | 'D', Record<Calling, string>> = {
  B: { steel: 'Blade', magic: 'Magus', swift: 'Shadow', craft: 'Voice' },
  C: { steel: 'Guard', magic: 'Adept', swift: 'Scout', craft: 'Steward' },
  D: { steel: 'Herald', magic: 'Scribe', swift: 'Runner', craft: 'Page' },
};

/** A seat of dignity for every rank; the stronger half of a rank stands one step closer to the throne. */
export function courtRole(rank: Rank, rankPower: number, archetype?: Archetype): string {
  const first = rankPower >= 50;
  if (rank === 'S' || rank === 'A') return first ? 'Right Hand' : 'Left Hand';
  if (rank === 'E') return first ? 'Bannerbearer' : 'Torchbearer';
  return `${first ? 'First ' : ''}${ROLES[rank][(archetype && CALLING[archetype]) || 'steel']}`;
}
export function courtTitle(lordName: string, s: Pick<Seat, 'rank' | 'rankPower' | 'archetype'>): string {
  return `${courtRole(s.rank, s.rankPower, s.archetype)} of ${lordName}`;
}

// ---- protection ------------------------------------------------------------------
type Tough = Pick<CharacterState, 'rank' | 'level' | 'stats' | 'derived'> & { genome: Pick<NameGenome, 'rankPower'> };

/**
 * Damage from monsters under protection (1 = unchanged). Toughness is HP over damage taken, so the cut
 * may never exceed the HP this very character lacks to the weakest name (power 0) of the next rank.
 * Their higher defense is ignored, which errs on the side of the hierarchy.
 */
export function monsterMult(c: Tough, cut: number): number {
  if (c.rank === 'S' || cut <= 0) return 1;
  const next = RANKS[RANK_INDEX[c.rank] + 1];
  const gap = RANK_STAT_BASE[next] - rankMultiplier(c.rank, c.genome.rankPower);
  if (gap <= 0) return 1;
  const L = c.level;
  const hpPerMult = (100 + 18 * L + 0.06 * L * L) * (1 + Math.max(0, c.stats.vit) / 200); // see computeDerived
  const hp = Math.max(1, c.derived.maxHp);
  return Math.min(1, Math.max(1 - cut, (hp / (hp + hpPerMult * gap)) * 1.01));
}

// ---- the army --------------------------------------------------------------------
/** Everyone counts the same, an E too; those who are online count double. */
export function armyWeight(online: number, offline: number): number { return online + offline * 0.5; }
export function armySize(online: number, offline: number): number {
  const w = armyWeight(online, offline);
  return w <= 0 ? 0 : Math.min(ARMY_MAX, Math.ceil(w));
}

/** The muster as a skill: a full court is worth exactly one ultimate of the lord's own rank and level. */
export function musterSkill(lord: OnlinePlayer, online: number, offline: number): SkillDef {
  const { char } = lord;
  const g = char.genome;
  const count = armySize(online, offline);
  const share = 0.25 + 0.75 * Math.min(1, armyWeight(online, offline) / COURT_CAPACITY);
  const troop = (behavior: SummonComp['behavior'], n: number, actionMs: number): SummonComp =>
    ({ type: 'summon', visual: 'clone', count: n, durationMs: MUSTER_DURATION, behavior, hpPct: 30, powerPct: 40, actionMs, attackVisual: 'arrow' });
  const archers = Math.floor(count / 3);
  const skill = balanceSkill({
    id: `court:${lord.id}:muster`, name: 'Muster the Court', kind: 'ultimate', tier: 'awakened', rarity: 'legendary',
    description: `${count} ${count === 1 ? 'soldier of the court fights' : 'soldiers of the court fight'} for their Sovereign.`,
    fantasy: 'Every seat at court is a sword.',
    element: g.elements[0] ?? 'none', jobIndex: char.job?.index ?? 0, level: 1, cooldownMs: 150_000, mpCost: 0, castMs: 0,
    components: [troop('melee', count - archers, 900), ...(archers ? [troop('shooter', archers, 1100)] : [])],
    visual: { primary: '#ffd84a', secondary: g.palette.primary, glow: '#fff2a8', particle: 'stars', sfx: 'chime', cast: 'flare', pose: 'roar' },
    budget: 0, cost: 0,
  }, skillBudget(char.level, 'S', g.rankPower, 'ultimate') * share);
  // the balancer knows cooldowns up to 150 s; the longer wait is not paid back in power
  return { ...skill, cooldownMs: MUSTER_COOLDOWN };
}

// ============================================================================
export class Court implements LegendPart {
  readonly handles: C2S['t'][] = ['courtInvite', 'courtAccept', 'courtDecline', 'courtLeave', 'courtDismiss', 'courtMuster'];
  private courts = new Map<string, CourtRecord>();       // by lord id
  private seatOf = new Map<string, string>();            // member id -> lord id
  private titles = new Map<string, string>();            // member id -> title (active courts only)
  private invites = new Map<string, Invite>();           // `${lordId}>${targetId}`
  private askedAt = new Map<string, number>();           // the same key, and the lord id alone
  private exposed = new Map<string, number>();           // members who struck first -> until
  private struck = new Map<string, number>();            // `${victim}<${attacker}` -> until: hitting back is no crime
  private dirty = new Set<string>();
  private wait = 0;

  constructor(private hub: LegendHub) {
    for (const raw of this.ctx.storage.all<CourtRecord>(COLLECTION)) this.load(raw);
  }
  private get ctx() { return this.hub.ctx; }

  // ---- storage -------------------------------------------------------------------
  private load(raw: CourtRecord): void {
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string' || !Array.isArray(raw.members)) return;
    const c: CourtRecord = {
      id: raw.id, name: raw.name, lordRank: RANKS.includes(raw.lordRank) ? raw.lordRank : 'S',
      foundedAt: Number(raw.foundedAt) || 0, musterReadyAt: Number(raw.musterReadyAt) || 0, members: [],
    };
    for (const s of raw.members) {
      if (!s || typeof s.id !== 'string' || typeof s.name !== 'string' || !RANKS.includes(s.rank)) continue;
      if (s.id === c.id || this.seatOf.has(s.id) || c.members.length >= COURT_CAPACITY) continue;
      c.members.push({ ...s, rankPower: Number(s.rankPower) || 0, level: Number(s.level) || 1 });
      this.seatOf.set(s.id, c.id);
    }
    this.courts.set(c.id, c);
    this.retitle(c);
    this.sweepDeleted(c);
  }

  private save(c: CourtRecord): void {
    // an empty court is only kept while its army rests, so that refounding is no shortcut
    if (!c.members.length && c.musterReadyAt <= this.ctx.now()) { this.courts.delete(c.id); this.ctx.storage.delete(COLLECTION, c.id); return; }
    this.ctx.storage.set(COLLECTION, c.id, c);
  }

  private exists(id: string): boolean { return !!this.ctx.playerById(id) || this.ctx.storage.get('characters', id) !== undefined; }

  /** Seats of characters that are gone fall empty; a court without its Sovereign ends. */
  private sweepDeleted(c: CourtRecord): void {
    const alive = this.exists(c.id) ? c.members.filter((m) => this.exists(m.id)) : [];
    if (alive.length === c.members.length) return;
    for (const m of c.members) if (!alive.includes(m)) { this.unseat(m.id); this.ctx.send(m.id, { t: 'court', court: null }); }
    c.members = alive;
    this.save(c);
    this.dirty.add(c.id);
  }

  // ---- lookups --------------------------------------------------------------------
  private courtOf(id: string): CourtRecord | undefined {
    const led = this.courts.get(id);
    if (led?.members.length) return led;
    const lord = this.seatOf.get(id);
    return lord ? this.courts.get(lord) : undefined;
  }
  private active(c: CourtRecord): boolean { return (this.ctx.playerById(c.id)?.char.rank ?? c.lordRank) === 'S'; }
  /** Struck first a moment ago, or wanted by the law: no throne covers that. */
  private isExposed(id: string): boolean {
    return (this.exposed.get(id) ?? 0) > this.ctx.now() || !!this.ctx.playerById(id)?.pvpFlags?.has('outlaw');
  }

  private retitle(c: CourtRecord): void {
    const on = this.active(c);
    for (const m of c.members) { if (on) this.titles.set(m.id, courtTitle(c.name, m)); else this.titles.delete(m.id); }
  }
  private unseat(id: string): void { this.seatOf.delete(id); this.titles.delete(id); this.exposed.delete(id); }

  // ---- answers for the core (hot paths) ----------------------------------------------
  courtTitleOf(id: string): string | undefined { return this.titles.get(id); }

  vetoHarm(attackerId: string, targetId: string): boolean {
    const lordId = this.seatOf.get(targetId);
    const own = this.seatOf.get(attackerId);
    if (!lordId && !own) return false;
    const attacker = this.ctx.playerById(attackerId), target = this.ctx.playerById(targetId);
    if (!attacker || !target || this.ctx.map(target.mapId)?.pvp === 'arena') return false; // whoever enters an arena agreed to fight
    // Sovereign and sworn members never hurt each other, or the army would fall upon its own court
    if (own === targetId || lordId === attackerId) return this.active(this.courts.get(own === targetId ? targetId : attackerId)!);
    if (!lordId || attacker.char.rank === 'S') return false;
    return this.ctx.playerById(lordId)?.char.rank === 'S' && !this.isExposed(targetId);
  }

  damageTakenMult(targetId: string, from: 'mob' | 'player'): number {
    if (from !== 'mob') return 1;
    const lordId = this.seatOf.get(targetId);
    const lord = lordId ? this.ctx.playerById(lordId) : undefined;
    if (!lord || lord.char.rank !== 'S') return 1;
    const p = this.ctx.playerById(targetId);
    return p ? monsterMult(p.char, p.mapId === lord.mapId ? COURT_GUARD_NEAR : COURT_GUARD_ONLINE) : 1;
  }

  /** Nobody bullies from behind the throne: a member who strikes first loses the shield for a while. */
  onPlayerHit(attackerId: string, targetId: string): void {
    const now = this.ctx.now();
    if (this.seatOf.has(targetId)) this.struck.set(`${targetId}<${attackerId}`, now + COURT_SHIELD_LOST_MS);
    const lordId = this.seatOf.get(attackerId);
    if (!lordId || (this.struck.get(`${attackerId}<${targetId}`) ?? 0) > now) return;
    const p = this.ctx.playerById(attackerId);
    if (!p || this.ctx.map(p.mapId)?.pvp === 'arena') return;
    if (!this.isExposed(attackerId)) {
      this.notify(attackerId, 'You struck first. Your court will not shield you for a minute.', 'warning');
      this.dirty.add(lordId);
    }
    this.exposed.set(attackerId, now + COURT_SHIELD_LOST_MS);
  }

  // ---- messages -----------------------------------------------------------------------
  onMessage(p: OnlinePlayer, msg: C2S): void {
    switch (msg.t) {
      case 'courtInvite': this.invite(p, msg.targetName); break;
      case 'courtAccept': this.accept(p, msg.courtId); break;
      case 'courtDecline': this.decline(p, msg.courtId); break;
      case 'courtLeave': this.leave(p); break;
      case 'courtDismiss': this.dismiss(p, msg.memberId); break;
      case 'courtMuster': this.muster(p); break;
      default: break;
    }
  }

  private invite(p: OnlinePlayer, name: unknown): void {
    const { ctx } = this;
    if (p.char.rank !== 'S') return this.fail(p.id, 'court.rank', 'Only a Sovereign (S) can hold court.');
    const now = ctx.now();
    if (now - (this.askedAt.get(p.id) ?? -Infinity) < COURT_INVITE_GAP) return this.fail(p.id, 'court.slow', 'One name at a time.');
    this.askedAt.set(p.id, now);
    const target = typeof name === 'string' ? ctx.playerByName(name.trim().slice(0, 32)) : undefined;
    if (!target) return this.fail(p.id, 'court.notFound', `${typeof name === 'string' && name.trim() ? name.trim().slice(0, 32) : 'That name'} is not online.`);
    if (target.id === p.id) return this.fail(p.id, 'court.self', 'You already sit on the throne.');
    const why = this.refusal(p, target);
    if (why) return this.fail(p.id, 'court.refused', why);
    const key = `${p.id}>${target.id}`;
    if (this.invites.has(key)) return this.fail(p.id, 'court.waiting', `${target.name} is still deciding.`);
    if (now - (this.askedAt.get(key) ?? -Infinity) < COURT_REINVITE_MS) return this.fail(p.id, 'court.again', `Give ${target.name} a minute before you ask again.`);
    this.askedAt.set(key, now);
    this.invites.set(key, { lordId: p.id, targetId: target.id, targetName: target.name, expiresAt: now + COURT_INVITE_TTL });
    ctx.send(target.id, { t: 'courtInvite', courtId: p.id, from: p.name });
    this.notify(p.id, `Your call reached ${target.name}.`);
  }

  /** Why this name cannot take a seat now (null = welcome). Checked when asked and again when answered. */
  private refusal(lord: OnlinePlayer, target: OnlinePlayer): string | null {
    if (lord.char.rank !== 'S') return `${lord.name} is no longer a Sovereign.`;
    if (target.char.rank === 'S') return `${target.name} is a Sovereign too, and bows to nobody.`;
    const seat = this.seatOf.get(target.id);
    if (seat) return seat === lord.id ? `${target.name} already serves ${lord.name}.` : `${target.name} serves ${this.courts.get(seat)?.name ?? 'another Sovereign'}.`;
    if (this.courts.get(target.id)?.members.length) return `${target.name} still has a court of their own.`;
    if ((this.courts.get(lord.id)?.members.length ?? 0) >= COURT_CAPACITY) return `All ${COURT_CAPACITY} seats at this court are taken.`;
    return null;
  }

  private take(targetId: string, courtId: unknown): Invite | undefined {
    const key = `${String(courtId)}>${targetId}`;
    const inv = this.invites.get(key);
    this.invites.delete(key);
    return inv && inv.expiresAt > this.ctx.now() ? inv : undefined;
  }

  private accept(p: OnlinePlayer, courtId: unknown): void {
    const { ctx } = this;
    const inv = this.take(p.id, courtId);
    if (!inv) return this.fail(p.id, 'court.noInvite', 'That call has faded.');
    const lord = ctx.playerById(inv.lordId);
    if (!lord) return this.fail(p.id, 'court.gone', 'The Sovereign has left the world.');
    const why = this.refusal(lord, p);
    if (why) return this.fail(p.id, 'court.refused', why);
    const now = ctx.now();
    const c = this.courts.get(lord.id) ?? { id: lord.id, name: lord.name, lordRank: 'S', foundedAt: now, musterReadyAt: 0, members: [] };
    const founded = c.members.length === 0;
    c.lordRank = 'S';
    c.members.push({ ...this.seatFor(p), since: now });
    this.courts.set(c.id, c);
    this.seatOf.set(p.id, c.id);
    this.retitle(c);
    this.save(c);
    const title = this.titles.get(p.id) ?? '';
    if (founded) this.notify(lord.id, 'Your court is founded.', 'rank');
    this.tell(c, `${p.name} joins the court as ${title}.`, 'success', p.id);
    this.notify(p.id, `You are now ${title}.`, 'rank');
    this.push(c);
  }

  private seatFor(p: OnlinePlayer): Omit<Seat, 'since'> {
    const g = p.char.genome;
    return { id: p.id, name: p.name, rank: p.char.rank, rankPower: g.rankPower, level: p.char.level, archetype: g.archetype };
  }

  private decline(p: OnlinePlayer, courtId: unknown): void {
    const inv = this.take(p.id, courtId);
    if (inv) this.notify(inv.lordId, `${p.name} declined a seat at your court.`);
  }

  private leave(p: OnlinePlayer): void {
    const c = this.courtOf(p.id);
    if (!c) return this.fail(p.id, 'court.none', 'You belong to no court.');
    if (c.id !== p.id) {
      this.remove(c, p.id);
      this.notify(p.id, `You left the court of ${c.name}.`);
      this.tell(c, `${p.name} left the court.`);
      return;
    }
    const seats = c.members;
    c.members = [];
    for (const m of seats) {
      this.unseat(m.id);
      this.notify(m.id, `${c.name} dissolved the court. You are free.`, 'warning');
      this.ctx.send(m.id, { t: 'court', court: null });
    }
    this.save(c);
    this.notify(p.id, 'Your court is dissolved.');
    this.ctx.send(p.id, { t: 'court', court: null });
  }

  private dismiss(p: OnlinePlayer, memberId: unknown): void {
    const c = this.courts.get(p.id);
    const m = c?.members.find((x) => x.id === memberId);
    if (!c || !m) return this.fail(p.id, 'court.notMember', 'That name holds no seat at your court.');
    this.remove(c, m.id);
    this.notify(m.id, `${c.name} released you from the court.`, 'warning');
    this.notify(p.id, `${m.name} no longer serves you.`);
  }

  /** Empty a seat and bring everyone up to date. */
  private remove(c: CourtRecord, memberId: string): void {
    c.members = c.members.filter((m) => m.id !== memberId);
    this.unseat(memberId);
    this.save(c);
    this.ctx.send(memberId, { t: 'court', court: null });
    this.push(c);
  }

  // ---- the army --------------------------------------------------------------------------
  private strength(c: CourtRecord): { online: number; offline: number } {
    const online = c.members.filter((m) => this.ctx.playerById(m.id)).length;
    return { online, offline: c.members.length - online };
  }

  private muster(p: OnlinePlayer): void {
    const { ctx } = this;
    const c = this.courts.get(p.id);
    if (p.char.rank !== 'S') return this.fail(p.id, 'court.rank', 'Only a Sovereign (S) can call an army.');
    if (!c?.members.length) return this.fail(p.id, 'court.empty', 'An empty court has no army. Call somebody to your side first.');
    const now = ctx.now();
    if (now < c.musterReadyAt) return this.fail(p.id, 'court.cooldown', `Your court gathers its strength: ${Math.ceil((c.musterReadyAt - now) / 1000)} s.`);
    const { online, offline } = this.strength(c);
    const facing = ctx.snapOf(p.id)?.facing ?? 1;
    const err = ctx.castSkillAs(p.id, musterSkill(p, online, offline), p.x + facing * 200, p.y - 22, facing);
    if (err) return this.fail(p.id, 'court.muster', err === 'dead' ? 'The fallen lead no army.' : 'You cannot call your court right now.');
    c.musterReadyAt = now + MUSTER_COOLDOWN;
    this.save(c);
    const size = armySize(online, offline);
    ctx.broadcastMap(p.mapId, { t: 'chat', channel: 'map', from: 'Fate', text: `${p.name} musters the court. ${size} ${size === 1 ? 'soldier answers' : 'soldiers answer'}.`, time: now, system: true });
    this.notify(p.id, `Your court answers: ${size} ${size === 1 ? 'soldier' : 'soldiers'}.`, 'event');
    for (const m of c.members) {
      const mp = ctx.playerById(m.id);
      if (!mp || mp.mapId !== p.mapId) continue;
      this.notify(m.id, `${c.name} calls, and you answer as ${this.titles.get(m.id)}.`, 'event');
      ctx.broadcastMap(p.mapId, this.salute(mp));
    }
    this.push(c);
  }

  /** A flourish around a member whose Sovereign calls. Drawn only: it does nothing. */
  private salute(m: OnlinePlayer): S2C {
    const facing = this.ctx.snapOf(m.id)?.facing ?? 1;
    return {
      t: 'skillFx', casterId: m.id, skillId: 'court:salute', x: m.x, y: m.y, facing, aimX: m.x + facing * 100, aimY: m.y,
      skill: {
        id: 'court:salute', name: 'For the Throne', kind: 'utility', element: m.char.genome.elements[0] ?? 'none',
        components: [{ type: 'buff', stat: 'atk', pct: 1, durationMs: 1000, target: 'self' }],
        visual: { primary: '#ffd84a', secondary: m.char.genome.palette.primary, glow: '#fff2a8', particle: 'stars', sfx: 'chime' },
      },
    };
  }

  // ---- keeping everyone current --------------------------------------------------------------
  onPlayerJoin(p: OnlinePlayer): void {
    const c = this.courtOf(p.id);
    if (c) { this.sweepDeleted(c); this.sync(p); }
    const now = this.courtOf(p.id);
    // always answered: the client may still hold the court of the character played before
    this.ctx.send(p.id, { t: 'court', court: now ? this.view(now, p) : null });
    if (now) this.dirty.add(now.id);
  }

  onPlayerLeave(p: OnlinePlayer): void {
    const c = this.courtOf(p.id);
    if (c) this.dirty.add(c.id); // told on the next beat, when the player is really gone
    for (const [k, i] of this.invites) if (i.lordId === p.id || i.targetId === p.id) this.invites.delete(k);
  }

  onMapChange(p: OnlinePlayer): void { const c = this.courtOf(p.id); if (c) this.dirty.add(c.id); }

  onTick(dtMs: number): void {
    this.wait += dtMs;
    if (this.wait < REFRESH_MS) return;
    this.wait = 0;
    const now = this.ctx.now();
    for (const [k, i] of this.invites) {
      if (i.expiresAt > now) continue;
      this.invites.delete(k);
      this.notify(i.lordId, `${i.targetName} did not answer your call.`);
    }
    for (const [id, until] of this.exposed) {
      if (until > now) continue;
      this.exposed.delete(id);
      const lord = this.seatOf.get(id);
      if (lord) { this.dirty.add(lord); this.notify(id, 'Your court shields you again.', 'success'); }
    }
    for (const [k, until] of this.struck) if (until <= now) this.struck.delete(k);
    for (const [k, at] of this.askedAt) if (now - at > COURT_REINVITE_MS) this.askedAt.delete(k);
    for (const p of [...this.ctx.players()]) this.sync(p);
    for (const id of [...this.dirty]) { const c = this.courts.get(id); if (c?.members.length) this.push(c); }
    this.dirty.clear();
  }

  /** Follow what changed about an online player: rank (both ways) and level. */
  private sync(p: OnlinePlayer): void {
    const led = this.courts.get(p.id);
    if (led?.members.length && led.lordRank !== p.char.rank) {
      const was = led.lordRank === 'S', is = p.char.rank === 'S';
      led.lordRank = p.char.rank;
      this.retitle(led);
      this.save(led);
      this.dirty.add(led.id);
      if (was && !is) {
        for (const m of led.members) this.notify(m.id, `${led.name} fell from the throne. The court waits for their return.`, 'warning');
        this.notify(led.id, 'Your court waits until you are Sovereign again.', 'warning');
      }
      if (!was && is) {
        for (const m of led.members) this.notify(m.id, `${led.name} is Sovereign again. The court stands.`, 'rank');
        this.notify(led.id, 'Your court stands again.', 'rank');
      }
    }
    const lordId = this.seatOf.get(p.id);
    const c = lordId ? this.courts.get(lordId) : undefined;
    const m = c?.members.find((x) => x.id === p.id);
    if (!c || !m) return;
    if (p.char.rank === 'S') {
      this.remove(c, p.id);
      this.notify(p.id, `You rose to Sovereign and leave ${c.name} with honor. You may hold a court of your own now.`, 'rank');
      this.tell(c, `${p.name} rose to Sovereign and leaves the court with honor.`, 'rank');
      return;
    }
    if (m.rank === p.char.rank && m.level === p.char.level) return;
    const before = this.titles.get(p.id);
    Object.assign(m, this.seatFor(p));
    this.retitle(c);
    this.save(c);
    this.dirty.add(c.id);
    const title = this.titles.get(p.id);
    if (title && before && title !== before) this.notify(p.id, `The court knows you as ${title} now.`, 'rank');
  }

  private push(c: CourtRecord): void {
    for (const id of [c.id, ...c.members.map((m) => m.id)]) {
      const p = this.ctx.playerById(id);
      if (p) this.ctx.send(id, { t: 'court', court: c.members.length ? this.view(c, p) : null });
    }
    this.dirty.delete(c.id);
  }

  /** What the members see on the throne, also while it stands empty. */
  private portrait(id: string): Pick<CourtState['lord'], 'look' | 'rankPower'> {
    const g = (this.ctx.playerById(id)?.char ?? this.ctx.storage.get<CharacterState>('characters', id))?.genome;
    return g?.appearance ? { look: { palette: g.palette, appearance: g.appearance, elements: g.elements, flags: g.flags }, rankPower: g.rankPower } : {};
  }

  view(c: CourtRecord, you: OnlinePlayer): CourtState {
    const { ctx } = this;
    const on = this.active(c);
    const where = (id: string) => {
      const p = ctx.playerById(id);
      return p ? { online: true, mapId: p.mapId, place: ctx.map(p.mapId)?.name } : { online: false };
    };
    const { online, offline } = this.strength(c);
    const member = you.id !== c.id;
    return {
      id: c.id, name: `Court of ${c.name}`, lord: { id: c.id, name: c.name, ...where(c.id), ...this.portrait(c.id) },
      members: [...c.members]
        .sort((a, b) => RANK_INDEX[b.rank] - RANK_INDEX[a.rank] || b.rankPower - a.rankPower || a.since - b.since)
        .map((m) => ({ id: m.id, name: m.name, rank: m.rank, level: m.level, title: courtTitle(c.name, m), ...where(m.id) })),
      capacity: COURT_CAPACITY, you: member ? 'member' : 'lord',
      shielded: member && on && !!ctx.playerById(c.id) && !this.isExposed(you.id),
      shieldPct: member ? 1 - this.damageTakenMult(you.id, 'mob') : 0,
      musterReadyAt: c.musterReadyAt, army: on ? armySize(online, offline) : 0,
      ...(on ? {} : { suspended: true }),
    };
  }

  // ---- small talk ------------------------------------------------------------------------------
  private notify(id: string, text: string, kind: Extract<S2C, { t: 'notify' }>['kind'] = 'info'): void {
    if (this.ctx.playerById(id)) this.ctx.send(id, { t: 'notify', kind, text });
  }
  private fail(id: string, code: string, message: string): void { this.ctx.send(id, { t: 'error', code, message }); }
  /** News for the Sovereign and everyone at court, except the one it is about. */
  private tell(c: CourtRecord, text: string, kind: Extract<S2C, { t: 'notify' }>['kind'] = 'info', except?: string): void {
    for (const id of [c.id, ...c.members.map((m) => m.id)]) if (id !== except) this.notify(id, text, kind);
  }
}
