// ============================================================================
// Clans. Founding is a privilege of the upper classes (Guildfolk C and above);
// Commoners (D) and the Unwritten (E) may only join. Clan rank is derived from
// the ranks of its members plus wars won, and its colours from its name.
//
// ClanScore = 10 · Σ_top20 rankValue / 20 + 0.5 · warWins(90d)    rankValue E=1 … S=6
// ============================================================================
import { CLAN_BASE_SIZE, CLAN_CREATE_COST, RANK_INDEX, Rng, hash32 } from '@fate/shared';
import type { ClanState, Palette, Rank } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { DAY, MINUTE, SECOND, debitGlyph, fail, fmt, makeId, notify, posInt, systemChat } from './util';

export type ClanRole = ClanState['members'][number]['role'];
export const CLAN_ROLES: ClanRole[] = ['founder', 'elder', 'vanguard', 'member', 'initiate'];
const ROLE_POWER: Record<ClanRole, number> = { founder: 4, elder: 3, vanguard: 2, member: 1, initiate: 0 };

/** The class table: who may found a clan. */
export const CLAN_FOUNDER_RANKS: readonly Rank[] = ['C', 'B', 'A', 'S'];
export const CLAN_FOUND_MIN_LEVEL = 30;
export const CLAN_MAX_SIZE = 60;
export const CLAN_SIZE_PER_LEVEL = 4;
export const CLAN_MAX_LEVEL = 10;
export const CLAN_INVITE_TTL = 2 * MINUTE;
/** Cumulative Glyph donated to reach clan level L (index = level). */
export const CLAN_LEVEL_GLYPH = [0, 0, 1_000_000, 2_500_000, 5_000_000, 9_000_000, 15_000_000, 24_000_000, 36_000_000, 52_000_000, 75_000_000];
/** ClanScore → clan rank. */
export const CLAN_RANK_THRESHOLDS: [Rank, number][] = [['S', 57], ['A', 47], ['B', 37], ['C', 27], ['D', 17], ['E', 0]];

export const WAR_INVITE_TTL = 10 * MINUTE;
export const WAR_PREP_MS = 2 * MINUTE;
export const WAR_DURATION_MS = 20 * MINUTE;
export const WAR_WIN_FP = 100;
export const WAR_WINDOW_MS = 90 * DAY;

export interface ClanMemberRecord { id: string; name: string; role: ClanRole; rank: Rank; level: number; joinedAt: number }

export interface ClanRecord {
  id: string;
  name: string;
  motto: string;
  founderId: string;
  members: ClanMemberRecord[];
  glyph: number;          // treasury
  donated: number;        // lifetime donations (drives clan level)
  level: number;
  warWins: number[];      // timestamps
  createdAt: number;
  palette: Palette;
}

export interface ClanWar {
  id: string;
  clans: [string, string];
  startAt: number;
  endAt: number;
  kills: Record<string, number>;
  participants: Set<string>;
  started: boolean;
}

const COLLECTION = 'clans';

export class ClanService {
  private clans = new Map<string, ClanRecord>();
  private wars = new Map<string, ClanWar>();
  private lastSync = 0;

  constructor(private hub: Hub) {
    for (const c of hub.ctx.storage.all<ClanRecord>(COLLECTION)) this.clans.set(c.id, c);
  }

  private get ctx() { return this.hub.ctx; }

  // ---- lookup --------------------------------------------------------------

  get(id: string | undefined): ClanRecord | undefined { return id ? this.clans.get(id) : undefined; }

  byName(name: string): ClanRecord | undefined {
    const n = name.trim().toLowerCase();
    for (const c of this.clans.values()) if (c.name.toLowerCase() === n) return c;
    return undefined;
  }

  clanOf(playerId: string): ClanRecord | undefined {
    const p = this.ctx.playerById(playerId);
    const viaChar = this.get(p?.char.clanId);
    if (viaChar?.members.some((m) => m.id === playerId)) return viaChar;
    for (const c of this.clans.values()) if (c.members.some((m) => m.id === playerId)) return c;
    return undefined;
  }

  sameClan(a: string, b: string): boolean {
    const c = this.clanOf(a);
    return !!c && c.members.some((m) => m.id === b);
  }

  member(clan: ClanRecord, id: string): ClanMemberRecord | undefined { return clan.members.find((m) => m.id === id); }

  capacity(clan: ClanRecord): number {
    return Math.min(CLAN_MAX_SIZE, CLAN_BASE_SIZE + CLAN_SIZE_PER_LEVEL * (clan.level - 1));
  }

  // ---- scoring -------------------------------------------------------------

  score(clan: ClanRecord): number {
    const cutoff = this.ctx.now() - WAR_WINDOW_MS;
    const values = clan.members.map((m) => RANK_INDEX[m.rank] + 1).sort((a, b) => b - a).slice(0, 20);
    const base = (10 * values.reduce((a, b) => a + b, 0)) / 20;
    return base + 0.5 * clan.warWins.filter((t) => t >= cutoff).length;
  }

  rank(clan: ClanRecord): Rank {
    const s = this.score(clan);
    for (const [r, min] of CLAN_RANK_THRESHOLDS) if (s >= min) return r;
    return 'E';
  }

  state(clan: ClanRecord): ClanState {
    return {
      id: clan.id, name: clan.name, rank: this.rank(clan), level: clan.level, leaderId: clan.founderId,
      members: clan.members
        .slice()
        .sort((a, b) => ROLE_POWER[b.role] - ROLE_POWER[a.role] || RANK_INDEX[b.rank] - RANK_INDEX[a.rank] || b.level - a.level)
        .map((m) => ({ id: m.id, name: m.name, role: m.role, rank: m.rank, level: m.level, online: !!this.ctx.playerById(m.id) })),
      glyph: clan.glyph, palette: clan.palette, motto: clan.motto,
    };
  }

  push(clan: ClanRecord): void {
    const state = this.state(clan);
    for (const m of clan.members) if (this.ctx.playerById(m.id)) this.ctx.send(m.id, { t: 'clan', clan: state });
  }

  announce(clan: ClanRecord, text: string): void {
    for (const m of clan.members) if (this.ctx.playerById(m.id)) systemChat(this.ctx, m.id, text, 'clan');
  }

  private save(clan: ClanRecord): void { this.ctx.storage.set(COLLECTION, clan.id, clan); }

  // ---- founding & membership -----------------------------------------------

  create(p: OnlinePlayer, rawName: string, rawMotto: string): void {
    const { ctx } = this;
    const name = rawName.trim().replace(/\s+/g, ' ');
    const motto = (rawMotto ?? '').trim().slice(0, 80);
    if (this.clanOf(p.id)) return fail(ctx, p.id, 'clan.busy', 'Leave your current clan first.');
    if (!CLAN_FOUNDER_RANKS.includes(p.char.rank)) {
      return fail(ctx, p.id, 'clan.rank', 'Only Guildfolk (C) and above may found a clan. Commoners and the Unwritten may join one.');
    }
    if (p.char.level < CLAN_FOUND_MIN_LEVEL) return fail(ctx, p.id, 'clan.level', `You must be level ${CLAN_FOUND_MIN_LEVEL} to found a clan.`);
    if (!/^[A-Za-z][A-Za-z0-9 '-]{1,22}[A-Za-z0-9]$/.test(name)) {
      return fail(ctx, p.id, 'clan.name', 'Clan names are 3–24 characters: letters, digits, spaces, apostrophes and dashes.');
    }
    if (this.byName(name)) return fail(ctx, p.id, 'clan.taken', `The name "${name}" is already carried by a clan.`);
    if (!debitGlyph(ctx, p, CLAN_CREATE_COST)) return fail(ctx, p.id, 'clan.cost', `Founding a clan costs ${fmt(CLAN_CREATE_COST)} Glyph.`);
    const now = ctx.now();
    const clan: ClanRecord = {
      id: makeId('cln', now), name, motto: motto || 'Our names, one banner.', founderId: p.id,
      members: [{ id: p.id, name: p.name, role: 'founder', rank: p.char.rank, level: p.char.level, joinedAt: now }],
      glyph: 0, donated: 0, level: 1, warWins: [], createdAt: now, palette: clanPalette(name),
    };
    this.clans.set(clan.id, clan);
    p.char.clanId = clan.id;
    this.save(clan);
    this.push(clan);
    ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `${p.name} has founded the clan ${name}.`, time: now, system: true });
    ctx.pushSelf(p.id);
  }

  invite(p: OnlinePlayer, targetName: string): void {
    const { ctx } = this;
    const clan = this.clanOf(p.id);
    if (!clan) return fail(ctx, p.id, 'clan.none', 'You are not in a clan.');
    const me = this.member(clan, p.id)!;
    if (ROLE_POWER[me.role] < ROLE_POWER.vanguard) return fail(ctx, p.id, 'clan.perm', 'Only vanguards, elders and the founder may invite.');
    const target = ctx.playerByName(targetName);
    if (!target) return fail(ctx, p.id, 'clan.notFound', `${targetName} is not online.`);
    if (this.clanOf(target.id)) return fail(ctx, p.id, 'clan.busy', `${target.name} already belongs to a clan.`);
    if (clan.members.length >= this.capacity(clan)) return fail(ctx, p.id, 'clan.full', `${clan.name} is full (${this.capacity(clan)}).`);
    const clanId = clan.id;
    this.hub.invites.add({
      key: `clan:${clanId}`, kind: 'clan', toId: target.id, fromId: p.id, fromName: p.name,
      expiresAt: ctx.now() + CLAN_INVITE_TTL,
      accept: () => this.join(target, clanId),
      decline: () => notify(ctx, p.id, `${target.name} declined to join ${clan.name}.`),
    });
    ctx.send(target.id, { t: 'clanInvite', clanId, clanName: clan.name, from: p.name });
    notify(ctx, p.id, `Clan invite sent to ${target.name}.`);
  }

  accept(p: OnlinePlayer, clanId: string): void {
    const inv = this.hub.invites.take(p.id, `clan:${clanId}`);
    if (!inv) return fail(this.ctx, p.id, 'clan.noInvite', 'That clan invite has expired.');
    inv.accept();
  }

  private join(p: OnlinePlayer, clanId: string): void {
    const { ctx } = this;
    const clan = this.clans.get(clanId);
    if (!clan) return fail(ctx, p.id, 'clan.gone', 'That clan no longer exists.');
    if (this.clanOf(p.id)) return fail(ctx, p.id, 'clan.busy', 'Leave your current clan first.');
    if (clan.members.length >= this.capacity(clan)) return fail(ctx, p.id, 'clan.full', `${clan.name} is full.`);
    clan.members.push({ id: p.id, name: p.name, role: 'initiate', rank: p.char.rank, level: p.char.level, joinedAt: ctx.now() });
    p.char.clanId = clan.id;
    this.save(clan);
    this.announce(clan, `${p.name} has joined the clan as an initiate.`);
    this.push(clan);
    ctx.pushSelf(p.id);
  }

  leave(p: OnlinePlayer): void {
    const { ctx } = this;
    const clan = this.clanOf(p.id);
    if (!clan) return fail(ctx, p.id, 'clan.none', 'You are not in a clan.');
    this.removeMember(clan, p.id, `${p.name} has left the clan.`);
    ctx.send(p.id, { t: 'clan', clan: null });
  }

  kick(p: OnlinePlayer, name: string): void {
    const { ctx } = this;
    const clan = this.clanOf(p.id);
    if (!clan) return fail(ctx, p.id, 'clan.none', 'You are not in a clan.');
    const me = this.member(clan, p.id)!;
    const target = clan.members.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (!target) return fail(ctx, p.id, 'clan.notMember', `${name} is not in ${clan.name}.`);
    if (ROLE_POWER[me.role] < ROLE_POWER.elder || ROLE_POWER[target.role] >= ROLE_POWER[me.role]) {
      return fail(ctx, p.id, 'clan.perm', 'You can only remove members below your own role (elder or founder).');
    }
    this.removeMember(clan, target.id, `${target.name} was removed from the clan by ${p.name}.`);
    if (ctx.playerById(target.id)) {
      ctx.send(target.id, { t: 'clan', clan: null });
      notify(ctx, target.id, `You were removed from ${clan.name}.`, 'warning');
    }
  }

  setRole(p: OnlinePlayer, name: string, roleRaw: string): void {
    const { ctx } = this;
    const clan = this.clanOf(p.id);
    if (!clan) return fail(ctx, p.id, 'clan.none', 'You are not in a clan.');
    const role = roleRaw.toLowerCase() as ClanRole;
    if (!CLAN_ROLES.includes(role) || role === 'founder') return fail(ctx, p.id, 'clan.role', 'Roles: elder, vanguard, member, initiate. Use /clan leader to pass the founder seat.');
    const me = this.member(clan, p.id)!;
    const target = clan.members.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (!target) return fail(ctx, p.id, 'clan.notMember', `${name} is not in ${clan.name}.`);
    const canTouch = ROLE_POWER[me.role] >= ROLE_POWER.elder && ROLE_POWER[target.role] < ROLE_POWER[me.role] && ROLE_POWER[role] < ROLE_POWER[me.role];
    if (!canTouch) return fail(ctx, p.id, 'clan.perm', 'You may only assign roles below your own, to members below you.');
    target.role = role;
    this.save(clan);
    this.announce(clan, `${target.name} is now ${article(role)} ${role}.`);
    this.push(clan);
  }

  transferFounder(p: OnlinePlayer, name: string): void {
    const { ctx } = this;
    const clan = this.clanOf(p.id);
    if (!clan) return fail(ctx, p.id, 'clan.none', 'You are not in a clan.');
    if (clan.founderId !== p.id) return fail(ctx, p.id, 'clan.perm', 'Only the founder can pass the founder seat.');
    const target = clan.members.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (!target || target.id === p.id) return fail(ctx, p.id, 'clan.notMember', `${name} is not in ${clan.name}.`);
    if (!CLAN_FOUNDER_RANKS.includes(target.rank)) return fail(ctx, p.id, 'clan.rank', `${target.name} is not of a founding class (C or above).`);
    this.member(clan, p.id)!.role = 'elder';
    target.role = 'founder';
    clan.founderId = target.id;
    this.save(clan);
    this.announce(clan, `${target.name} now holds the founder seat of ${clan.name}.`);
    this.push(clan);
  }

  setMotto(p: OnlinePlayer, motto: string): void {
    const clan = this.clanOf(p.id);
    if (!clan || clan.founderId !== p.id) return fail(this.ctx, p.id, 'clan.perm', 'Only the founder may change the motto.');
    clan.motto = motto.trim().slice(0, 80) || clan.motto;
    this.save(clan);
    this.push(clan);
  }

  donate(p: OnlinePlayer, amountRaw: unknown): void {
    const { ctx } = this;
    const clan = this.clanOf(p.id);
    if (!clan) return fail(ctx, p.id, 'clan.none', 'You are not in a clan.');
    const amount = posInt(amountRaw);
    if (!amount) return fail(ctx, p.id, 'clan.amount', 'Usage: /clan donate <glyph>');
    if (!debitGlyph(ctx, p, amount)) return fail(ctx, p.id, 'clan.funds', 'You do not have that much Glyph.');
    clan.glyph += amount;
    clan.donated += amount;
    let leveled = false;
    while (clan.level < CLAN_MAX_LEVEL && clan.donated >= CLAN_LEVEL_GLYPH[clan.level + 1]) { clan.level++; leveled = true; }
    this.save(clan);
    this.announce(clan, `${p.name} donated ${fmt(amount)} Glyph to the treasury.`);
    if (leveled) this.announce(clan, `${clan.name} reached clan level ${clan.level}! Capacity is now ${this.capacity(clan)}.`);
    this.push(clan);
  }

  disband(p: OnlinePlayer): void {
    const clan = this.clanOf(p.id);
    if (!clan || clan.founderId !== p.id) return fail(this.ctx, p.id, 'clan.perm', 'Only the founder may disband the clan.');
    this.dissolve(clan, `${clan.name} has been disbanded by its founder.`);
  }

  private removeMember(clan: ClanRecord, id: string, line: string): void {
    clan.members = clan.members.filter((m) => m.id !== id);
    const pl = this.ctx.playerById(id);
    if (pl && pl.char.clanId === clan.id) { delete pl.char.clanId; this.ctx.pushSelf(id); }
    if (clan.members.length === 0) return this.dissolve(clan, '');
    if (clan.founderId === id) {
      // succession: strongest role, then founding-class rank, then seniority
      const heir = clan.members
        .filter((m) => CLAN_FOUNDER_RANKS.includes(m.rank))
        .sort((a, b) => ROLE_POWER[b.role] - ROLE_POWER[a.role] || RANK_INDEX[b.rank] - RANK_INDEX[a.rank] || a.joinedAt - b.joinedAt)[0];
      if (!heir) return this.dissolve(clan, `${clan.name} has no one of founding class left and dissolves.`);
      heir.role = 'founder';
      clan.founderId = heir.id;
      line += ` ${heir.name} inherits the founder seat.`;
    }
    this.save(clan);
    this.announce(clan, line);
    this.push(clan);
  }

  private dissolve(clan: ClanRecord, line: string): void {
    this.clans.delete(clan.id);
    this.ctx.storage.delete(COLLECTION, clan.id);
    for (const w of [...this.wars.values()]) if (w.clans.includes(clan.id)) this.wars.delete(w.id);
    for (const m of clan.members) {
      const pl = this.ctx.playerById(m.id);
      if (!pl) continue;
      if (pl.char.clanId === clan.id) delete pl.char.clanId;
      this.ctx.send(m.id, { t: 'clan', clan: null });
      if (line) notify(this.ctx, m.id, line, 'warning');
      this.ctx.pushSelf(m.id);
    }
  }

  // ---- clan wars -------------------------------------------------------------
  /** Wars live in memory only. */
  atWar(): boolean { return this.wars.size > 0; }

  activeWarBetween(a: string, b: string): ClanWar | undefined {
    const ca = this.clanOf(a), cb = this.clanOf(b);
    if (!ca || !cb || ca.id === cb.id) return undefined;
    const now = this.ctx.now();
    for (const w of this.wars.values()) {
      if (w.started && now < w.endAt && w.clans.includes(ca.id) && w.clans.includes(cb.id)) return w;
    }
    return undefined;
  }

  declareWar(p: OnlinePlayer, targetName: string): void {
    const { ctx } = this;
    const clan = this.clanOf(p.id);
    if (!clan) return fail(ctx, p.id, 'clan.none', 'You are not in a clan.');
    if (ROLE_POWER[this.member(clan, p.id)!.role] < ROLE_POWER.elder) return fail(ctx, p.id, 'clan.perm', 'Only elders and the founder can declare war.');
    const foe = this.byName(targetName);
    if (!foe || foe.id === clan.id) return fail(ctx, p.id, 'clan.notFound', `No clan named "${targetName}".`);
    if ([...this.wars.values()].some((w) => w.clans.includes(clan.id) || w.clans.includes(foe.id))) {
      return fail(ctx, p.id, 'clan.atWar', 'One of the clans is already at war.');
    }
    const leaders = foe.members.filter((m) => ROLE_POWER[m.role] >= ROLE_POWER.elder).map((m) => ctx.playerById(m.id)).filter((x): x is OnlinePlayer => !!x);
    if (leaders.length === 0) return fail(ctx, p.id, 'clan.offline', `No elder of ${foe.name} is online to answer.`);
    const key = `war:${clan.id}:${foe.id}`;
    for (const l of leaders) {
      this.hub.invites.add({
        key, kind: 'war', toId: l.id, fromId: p.id, fromName: clan.name, expiresAt: ctx.now() + WAR_INVITE_TTL,
        accept: () => {
          for (const o of leaders) this.hub.invites.remove(o.id, key);
          this.startWar(clan.id, foe.id);
        },
        decline: () => {
          for (const o of leaders) this.hub.invites.remove(o.id, key);
          this.announce(clan, `${foe.name} refused the war.`);
        },
      });
      systemChat(ctx, l.id, `${clan.name} [${this.rank(clan)}] declares war on ${foe.name}! Type /accept to fight or /decline.`, 'clan');
      notify(ctx, l.id, `${clan.name} declares war!`, 'event');
    }
    this.announce(clan, `War declared on ${foe.name}. Awaiting their answer.`);
  }

  private startWar(aId: string, bId: string): void {
    const a = this.clans.get(aId), b = this.clans.get(bId);
    if (!a || !b) return;
    const now = this.ctx.now();
    const war: ClanWar = { id: makeId('war', now), clans: [aId, bId], startAt: now + WAR_PREP_MS, endAt: now + WAR_PREP_MS + WAR_DURATION_MS, kills: { [aId]: 0, [bId]: 0 }, participants: new Set(), started: false };
    this.wars.set(war.id, war);
    const mins = Math.round(WAR_PREP_MS / MINUTE);
    for (const c of [a, b]) this.announce(c, `War between ${a.name} and ${b.name} begins in ${mins} minutes. Outside towns, the enemy clan is fair game.`);
    this.ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `${a.name} and ${b.name} are going to war.`, time: now, system: true });
  }

  /** Called by the PvP layer when a war kill happens. */
  recordWarKill(war: ClanWar, killerId: string, victimId: string): void {
    const kc = this.clanOf(killerId);
    if (!kc) return;
    war.kills[kc.id] = (war.kills[kc.id] ?? 0) + 1;
    war.participants.add(killerId);
    war.participants.add(victimId);
    const [a, b] = war.clans.map((id) => this.clans.get(id));
    if (a && b) {
      const line = `War score — ${a.name} ${war.kills[a.id]} : ${war.kills[b.id]} ${b.name}`;
      this.announce(a, line); this.announce(b, line);
    }
  }

  private endWar(war: ClanWar): void {
    this.wars.delete(war.id);
    const [a, b] = war.clans.map((id) => this.clans.get(id));
    if (!a || !b) return;
    const ka = war.kills[a.id] ?? 0, kb = war.kills[b.id] ?? 0;
    const winner = ka === kb ? undefined : ka > kb ? a : b;
    const now = this.ctx.now();
    const text = winner
      ? `${winner.name} wins the war against ${winner === a ? b.name : a.name} (${Math.max(ka, kb)}–${Math.min(ka, kb)}).`
      : `The war between ${a.name} and ${b.name} ends in a draw (${ka}–${kb}).`;
    this.ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text, time: now, system: true });
    if (!winner) return;
    winner.warWins.push(now);
    winner.warWins = winner.warWins.filter((t) => t >= now - WAR_WINDOW_MS);
    this.save(winner);
    for (const m of winner.members) {
      if (!war.participants.has(m.id) || !this.ctx.playerById(m.id)) continue;
      this.ctx.grantFatePoints(m.id, WAR_WIN_FP, 'clan:war-win');
      notify(this.ctx, m.id, `Victory! ${winner.name} won the war.`, 'success');
    }
    this.push(winner);
  }

  // ---- hooks -----------------------------------------------------------------

  onJoin(p: OnlinePlayer): void {
    const clan = this.clanOf(p.id);
    if (!clan) {
      if (p.char.clanId) { delete p.char.clanId; }
      return;
    }
    p.char.clanId = clan.id;
    this.syncMember(clan, p);
    this.push(clan);
  }

  onLeave(p: OnlinePlayer): void {
    const clan = this.clanOf(p.id);
    if (!clan) return;
    this.syncMember(clan, p);
    queueMicrotask(() => { if (this.clans.has(clan.id)) this.push(clan); });
  }

  /** Keep stored rank/level/name of a member in step with the live character. */
  private syncMember(clan: ClanRecord, p: OnlinePlayer): boolean {
    const m = this.member(clan, p.id);
    if (!m) return false;
    const changed = m.rank !== p.char.rank || m.level !== p.char.level || m.name !== p.name;
    m.rank = p.char.rank; m.level = p.char.level; m.name = p.name;
    const value = RANK_INDEX[this.rank(clan)] + 1;
    const since = p.char.ledger?.sinceAdvance;
    if (since && (since.clanRankValue ?? 0) < value) since.clanRankValue = value;
    if (changed) this.save(clan);
    return changed;
  }

  tick(): void {
    const now = this.ctx.now();
    for (const war of [...this.wars.values()]) {
      if (!war.started && now >= war.startAt) {
        war.started = true;
        for (const id of war.clans) {
          const c = this.clans.get(id);
          if (!c) continue;
          this.announce(c, 'The war has begun! Strike the enemy clan anywhere outside of towns.');
          for (const m of c.members) if (this.ctx.playerById(m.id)) notify(this.ctx, m.id, 'Clan war has begun!', 'event');
        }
      }
      if (now >= war.endAt) this.endWar(war);
    }
    if (now - this.lastSync >= 5 * SECOND) {
      this.lastSync = now;
      for (const clan of this.clans.values()) {
        let changed = false;
        for (const m of clan.members) {
          const pl = this.ctx.playerById(m.id);
          if (pl && this.syncMember(clan, pl)) changed = true;
        }
        if (changed) this.push(clan);
      }
    }
  }
}

function article(word: string): string { return /^[aeiou]/i.test(word) ? 'an' : 'a'; }

// ---- clan palette from its name ------------------------------------------------

function hsl(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

const WORD_HUES: [RegExp, number][] = [
  [/blood|red|crimson|flame|fire|ember|dragon|akatsuki|sun|scarlet/i, 2],
  [/gold|crown|king|throne|royal|light|dawn/i, 44],
  [/leaf|forest|wild|green|tree|jade|nature|grove/i, 120],
  [/sea|tide|wave|water|ocean|sky|frost|ice|azure|blue/i, 205],
  [/shadow|night|void|dark|moon|raven|black|abyss/i, 262],
  [/rose|bloom|petal|sakura|heart/i, 330],
];

/** Deterministic, harmonious banner colours derived from a clan's name. */
export function clanPalette(name: string): Palette {
  const rng = new Rng(`clan:${name.toLowerCase()}`);
  const themed = WORD_HUES.find(([re]) => re.test(name));
  const hue = themed ? (themed[1] + rng.int(-10, 10) + 360) % 360 : hash32(name.toLowerCase()) % 360;
  const second = (hue + rng.pick([150, 180, 210, 30, -30]) + 360) % 360;
  return {
    primary: hsl(hue, rng.int(55, 75), rng.int(38, 48)),
    secondary: hsl(second, rng.int(35, 55), rng.int(24, 34)),
    accent: hsl((hue + 40) % 360, 85, 62),
    skin: '#f1c9a5',
    hair: hsl(hue, 20, 18),
    glow: hsl(hue, 90, 70),
  };
}

