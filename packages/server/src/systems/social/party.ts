// ============================================================================
// Party: up to PARTY_MAX players, leader-driven invites, shared XP.
//
// XP split (spec s4):
//   XP_i  = XP_mob · (1 + 0.12(n−1)) · (1 + B_mix) · L_i / ΣL_j
//   B_mix = min(0.40, 0.08 · (D − 1))   D = distinct ranks among the sharers
// Members more than 30 levels away from the mob are not sharers (no leeching).
// ============================================================================
import { PARTY_MAX, RANK_INDEX } from '@fate/shared';
import type { PartyMember, PartyState, Rank } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { MINUTE, SECOND, bumpLedger, fail, makeId, notify, systemChat } from './util';

export const PARTY_INVITE_TTL = 60 * SECOND;
export const PARTY_OFFLINE_GRACE = 10 * MINUTE;
export const PARTY_LEECH_LEVELS = 30;
export const PARTY_MIX_STEP = 0.08;
export const PARTY_MIX_MAX = 0.4;
export const PARTY_SIZE_STEP = 0.12;
/** FP (base, before rank G) for high ranks who carry someone ≥2 ranks lower through a boss. */
export const PARTY_MENTOR_FP = 40;

interface MemberCache { name: string; level: number; rank: Rank; hp: number; maxHp: number; mapId: string }

export interface Party {
  id: string;
  leaderId: string;
  members: string[];                     // join order
  cache: Map<string, MemberCache>;       // last known data (for offline members)
  offlineSince: Map<string, number>;
}

export class PartyService {
  private parties = new Map<string, Party>();
  private lastPush = 0;

  constructor(private hub: Hub) {}

  private get ctx() { return this.hub.ctx; }

  partyOf(playerId: string): Party | undefined {
    const p = this.ctx.playerById(playerId);
    const id = p?.char.partyId;
    if (id) {
      const party = this.parties.get(id);
      if (party?.members.includes(playerId)) return party;
    }
    for (const party of this.parties.values()) if (party.members.includes(playerId)) return party;
    return undefined;
  }

  get(partyId: string): Party | undefined { return this.parties.get(partyId); }

  sameParty(a: string, b: string): boolean {
    const pa = this.partyOf(a);
    return !!pa && pa.members.includes(b);
  }

  // ---- actions -------------------------------------------------------------

  invite(from: OnlinePlayer, targetName: string): void {
    const { ctx } = this;
    const target = ctx.playerByName(targetName);
    if (!target) return fail(ctx, from.id, 'party.notFound', `${targetName} is not online.`);
    if (target.id === from.id) return fail(ctx, from.id, 'party.self', 'You cannot invite yourself.');
    if (this.partyOf(target.id)) return fail(ctx, from.id, 'party.busy', `${target.name} is already in a party.`);
    let party = this.partyOf(from.id);
    if (party && party.leaderId !== from.id) return fail(ctx, from.id, 'party.notLeader', 'Only the party leader can invite.');
    if (party && party.members.length >= PARTY_MAX) return fail(ctx, from.id, 'party.full', `A party holds at most ${PARTY_MAX}.`);
    if (!party) party = this.create(from);
    const partyId = party.id;
    this.hub.invites.add({
      key: `party:${partyId}`, kind: 'party', toId: target.id, fromId: from.id, fromName: from.name,
      expiresAt: ctx.now() + PARTY_INVITE_TTL,
      accept: () => this.join(target, partyId),
      decline: () => notify(ctx, from.id, `${target.name} declined your party invite.`),
    });
    ctx.send(target.id, { t: 'partyInvite', partyId, from: from.name });
    notify(ctx, from.id, `Party invite sent to ${target.name}.`);
  }

  accept(p: OnlinePlayer, partyId: string): void {
    const inv = this.hub.invites.take(p.id, `party:${partyId}`);
    if (!inv) return fail(this.ctx, p.id, 'party.noInvite', 'That party invite has expired.');
    inv.accept();
  }

  private create(leader: OnlinePlayer): Party {
    const party: Party = { id: makeId('pty', this.ctx.now()), leaderId: leader.id, members: [leader.id], cache: new Map(), offlineSince: new Map() };
    this.parties.set(party.id, party);
    leader.char.partyId = party.id;
    this.refreshCache(party, leader);
    bumpLedger(leader.char, 'partiesJoined');
    return party;
  }

  private join(p: OnlinePlayer, partyId: string): void {
    const { ctx } = this;
    const party = this.parties.get(partyId);
    if (!party) return fail(ctx, p.id, 'party.gone', 'That party no longer exists.');
    if (this.partyOf(p.id)) return fail(ctx, p.id, 'party.busy', 'Leave your current party first.');
    if (party.members.length >= PARTY_MAX) return fail(ctx, p.id, 'party.full', 'That party is full.');
    party.members.push(p.id);
    p.char.partyId = party.id;
    this.refreshCache(party, p);
    bumpLedger(p.char, 'partiesJoined');
    this.announce(party, `${p.name} joined the party.`);
    this.push(party);
  }

  leave(p: OnlinePlayer): void {
    const party = this.partyOf(p.id);
    if (!party) return fail(this.ctx, p.id, 'party.none', 'You are not in a party.');
    this.removeMember(party, p.id, `${p.name} left the party.`);
    this.ctx.send(p.id, { t: 'party', party: null });
  }

  kick(p: OnlinePlayer, targetId: string): void {
    const { ctx } = this;
    const party = this.partyOf(p.id);
    if (!party) return fail(ctx, p.id, 'party.none', 'You are not in a party.');
    if (party.leaderId !== p.id) return fail(ctx, p.id, 'party.notLeader', 'Only the leader can kick.');
    if (targetId === p.id || !party.members.includes(targetId)) return fail(ctx, p.id, 'party.notMember', 'That player is not in your party.');
    const name = party.cache.get(targetId)?.name ?? 'Someone';
    this.removeMember(party, targetId, `${name} was removed from the party.`);
    ctx.send(targetId, { t: 'party', party: null });
    notify(ctx, targetId, 'You were removed from the party.', 'warning');
  }

  kickByName(p: OnlinePlayer, name: string): void {
    const party = this.partyOf(p.id);
    const id = party && [...party.cache].find(([, c]) => c.name.toLowerCase() === name.toLowerCase())?.[0];
    if (!id) return fail(this.ctx, p.id, 'party.notMember', `${name} is not in your party.`);
    this.kick(p, id);
  }

  setLeader(p: OnlinePlayer, name: string): void {
    const { ctx } = this;
    const party = this.partyOf(p.id);
    if (!party) return fail(ctx, p.id, 'party.none', 'You are not in a party.');
    if (party.leaderId !== p.id) return fail(ctx, p.id, 'party.notLeader', 'Only the leader can pass leadership.');
    const target = ctx.playerByName(name);
    if (!target || !party.members.includes(target.id)) return fail(ctx, p.id, 'party.notMember', `${name} is not an online party member.`);
    party.leaderId = target.id;
    this.announce(party, `${target.name} now leads the party.`);
    this.push(party);
  }

  private removeMember(party: Party, id: string, line: string): void {
    party.members = party.members.filter((m) => m !== id);
    party.offlineSince.delete(id);
    const pl = this.ctx.playerById(id);
    if (pl && pl.char.partyId === party.id) delete pl.char.partyId;
    party.cache.delete(id);
    if (party.members.length <= 1) return this.disband(party);
    if (party.leaderId === id) {
      party.leaderId = party.members.find((m) => this.ctx.playerById(m)) ?? party.members[0];
      const leaderName = party.cache.get(party.leaderId)?.name;
      if (leaderName) line += ` ${leaderName} now leads.`;
    }
    this.announce(party, line);
    this.push(party);
  }

  private disband(party: Party): void {
    this.parties.delete(party.id);
    for (const id of party.members) {
      const pl = this.ctx.playerById(id);
      if (!pl) continue;
      if (pl.char.partyId === party.id) delete pl.char.partyId;
      this.ctx.send(id, { t: 'party', party: null });
      notify(this.ctx, id, 'Your party has disbanded.');
    }
  }

  // ---- state ---------------------------------------------------------------

  private refreshCache(party: Party, p: OnlinePlayer): void {
    party.cache.set(p.id, { name: p.name, level: p.char.level, rank: p.char.rank, hp: p.char.hp, maxHp: p.char.derived?.maxHp ?? p.char.hp, mapId: p.mapId });
  }

  state(party: Party): PartyState {
    const members: PartyMember[] = party.members.map((id) => {
      const pl = this.ctx.playerById(id);
      if (pl) this.refreshCache(party, pl);
      const c = party.cache.get(id)!;
      return { id, name: c.name, level: c.level, rank: c.rank, hp: c.hp, maxHp: c.maxHp, mapId: c.mapId, online: !!pl };
    });
    return { id: party.id, leaderId: party.leaderId, members };
  }

  push(party: Party): void {
    const state = this.state(party);
    for (const id of party.members) if (this.ctx.playerById(id)) this.ctx.send(id, { t: 'party', party: state });
  }

  announce(party: Party, text: string): void {
    for (const id of party.members) if (this.ctx.playerById(id)) systemChat(this.ctx, id, text, 'party');
  }

  // ---- hooks ---------------------------------------------------------------

  onJoin(p: OnlinePlayer): void {
    const party = this.partyOf(p.id);
    if (!party) { if (p.char.partyId) delete p.char.partyId; return; }
    p.char.partyId = party.id;
    party.offlineSince.delete(p.id);
    this.push(party);
  }

  onLeave(p: OnlinePlayer): void {
    const party = this.partyOf(p.id);
    if (!party) return;
    this.refreshCache(party, p);
    party.offlineSince.set(p.id, this.ctx.now());
    if (party.leaderId === p.id) {
      const next = party.members.find((m) => m !== p.id && this.ctx.playerById(m));
      if (next) { party.leaderId = next; this.announce(party, `${p.name} went offline. ${party.cache.get(next)?.name} now leads.`); }
    }
    // push after core removes the player; online flags are recomputed from ctx.playerById
    queueMicrotask(() => { if (this.parties.has(party.id)) this.push(party); });
  }

  tick(): void {
    const now = this.ctx.now();
    for (const party of [...this.parties.values()]) {
      for (const [id, since] of party.offlineSince) {
        if (now - since > PARTY_OFFLINE_GRACE && !this.ctx.playerById(id)) {
          const name = party.cache.get(id)?.name ?? 'Someone';
          this.removeMember(party, id, `${name} was away too long and left the party.`);
          if (!this.parties.has(party.id)) break;
        }
      }
    }
    if (now - this.lastPush >= SECOND) {
      this.lastPush = now;
      for (const party of this.parties.values()) {
        const online = party.members.filter((m) => this.ctx.playerById(m));
        for (const id of online) bumpLedger(this.ctx.playerById(id)!.char, 'partyTimeSec');
        if (online.length) this.push(party);
      }
    }
  }

  /**
   * Party XP split. Returns undefined when the killer is not in a party
   * (core applies its own solo formula, possibly adjusted by patronage).
   */
  distributeXp(killerId: string, baseXp: number, mapId: string, mobLevel: number): { playerId: string; xp: number }[] | undefined {
    const party = this.partyOf(killerId);
    if (!party) return undefined;
    const sharers = party.members
      .map((id) => this.ctx.playerById(id))
      .filter((p): p is OnlinePlayer => !!p && p.mapId === mapId && p.char.hp > 0 && Math.abs(p.char.level - mobLevel) <= PARTY_LEECH_LEVELS);
    if (sharers.length === 0) return [];
    return splitPartyXp(baseXp, sharers.map((p) => ({ playerId: p.id, level: p.char.level, rank: p.char.rank })));
  }

  /** A boss fell: high ranks who brought someone ≥2 ranks lower earn mentor FP. */
  onBossKill(killerId: string, mapId: string): void {
    const party = this.partyOf(killerId);
    if (!party) return;
    const here = party.members.map((id) => this.ctx.playerById(id)).filter((p): p is OnlinePlayer => !!p && p.mapId === mapId);
    for (const p of here) {
      const carried = here.filter((o) => RANK_INDEX[p.char.rank] - RANK_INDEX[o.char.rank] >= 2);
      if (carried.length === 0) continue;
      this.ctx.grantFatePoints(p.id, PARTY_MENTOR_FP, 'party:mentor-boss');
      bumpLedger(p.char, 'helpedLowerRank', carried.length);
    }
  }
}

/** Pure XP split — exported for tests and for other systems (quests) to reuse. */
export function splitPartyXp(baseXp: number, sharers: { playerId: string; level: number; rank: Rank }[]): { playerId: string; xp: number }[] {
  const n = sharers.length;
  if (n === 0) return [];
  const distinctRanks = new Set(sharers.map((s) => s.rank)).size;
  const mix = Math.min(PARTY_MIX_MAX, PARTY_MIX_STEP * (distinctRanks - 1));
  const pool = baseXp * (1 + PARTY_SIZE_STEP * (n - 1)) * (1 + mix);
  const totalLevels = sharers.reduce((a, s) => a + Math.max(1, s.level), 0);
  return sharers.map((s) => ({ playerId: s.playerId, xp: Math.max(n === 1 ? 0 : 1, Math.round((pool * Math.max(1, s.level)) / totalLevels)) }));
}
