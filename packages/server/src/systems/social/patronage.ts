// ============================================================================
// Patronage: a Knight (B) or above may sponsor up to 3 protégés at least two
// ranks below. The protégé gains +5% XP; when the protégé rises a rank the
// patron earns 300 FP. Fourteen days without sharing a party dissolves the
// bond and costs the patron 100 FP (neglect).
// ============================================================================
import { RANK_CLASS_NAME, RANK_INDEX } from '@fate/shared';
import type { Rank } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { DAY, MINUTE, SECOND, fail, notify } from './util';

export const PATRON_MIN_RANK: Rank = 'B';
export const PATRON_MAX_PROTEGES = 3;
export const PATRON_RANK_GAP = 2;
export const PATRON_XP_BONUS = 0.05;
export const PATRON_RISE_FP = 300;
export const PATRON_NEGLECT_FP = 100;
export const PATRON_NEGLECT_MS = 14 * DAY;
export const PATRON_INVITE_TTL = 2 * MINUTE;

export interface PatronBond { protegeId: string; protegeName: string; patronId: string; patronName: string; since: number; lastTogether: number; lastRank: Rank }

const COLLECTION = 'patronage';

export class PatronageService {
  private bonds = new Map<string, PatronBond>(); // by protégé id
  private lastSweep = 0;

  constructor(private hub: Hub) {
    for (const b of hub.ctx.storage.all<PatronBond>(COLLECTION)) this.bonds.set(b.protegeId, b);
  }
  private get ctx() { return this.hub.ctx; }

  patronOf(protegeId: string): PatronBond | undefined { return this.bonds.get(protegeId); }
  protegesOf(patronId: string): PatronBond[] { return [...this.bonds.values()].filter((b) => b.patronId === patronId); }

  xpMultiplier(playerId: string): number { return this.bonds.has(playerId) ? 1 + PATRON_XP_BONUS : 1; }

  offer(p: OnlinePlayer, targetName: string): void {
    const { ctx } = this;
    if (RANK_INDEX[p.char.rank] < RANK_INDEX[PATRON_MIN_RANK]) return fail(ctx, p.id, 'patron.rank', 'Only Knights (B) and above may become patrons.');
    const target = ctx.playerByName(targetName);
    if (!target || target.id === p.id) return fail(ctx, p.id, 'patron.notFound', `${targetName} is not online.`);
    if (RANK_INDEX[p.char.rank] - RANK_INDEX[target.char.rank] < PATRON_RANK_GAP) {
      return fail(ctx, p.id, 'patron.gap', `A protégé must be at least ${PATRON_RANK_GAP} ranks below you.`);
    }
    if (this.protegesOf(p.id).length >= PATRON_MAX_PROTEGES) return fail(ctx, p.id, 'patron.full', `You already sponsor ${PATRON_MAX_PROTEGES} protégés.`);
    if (this.bonds.has(target.id)) return fail(ctx, p.id, 'patron.taken', `${target.name} already has a patron.`);
    this.hub.invites.add({
      key: `patron:${p.id}`, kind: 'patron', toId: target.id, fromId: p.id, fromName: p.name, expiresAt: ctx.now() + PATRON_INVITE_TTL,
      accept: () => this.bind(p.id, target.id),
      decline: () => notify(ctx, p.id, `${target.name} declined your patronage.`),
    });
    notify(ctx, target.id, `${p.name}, a ${RANK_CLASS_NAME[p.char.rank]}, offers you patronage (+5% XP). Type /accept or /decline.`, 'rank');
    notify(ctx, p.id, `Patronage offered to ${target.name}.`);
  }

  private bind(patronId: string, protegeId: string): void {
    const { ctx } = this;
    const patron = ctx.playerById(patronId), protege = ctx.playerById(protegeId);
    if (!patron || !protege) return;
    if (this.bonds.has(protegeId) || this.protegesOf(patronId).length >= PATRON_MAX_PROTEGES) return fail(ctx, protegeId, 'patron.full', 'That patronage is no longer available.');
    const now = ctx.now();
    const bond: PatronBond = { protegeId, protegeName: protege.name, patronId, patronName: patron.name, since: now, lastTogether: now, lastRank: protege.char.rank };
    this.bonds.set(protegeId, bond);
    ctx.storage.set(COLLECTION, protegeId, bond);
    notify(ctx, patronId, `${protege.name} is now your protégé.`, 'success');
    notify(ctx, protegeId, `${patron.name} is now your patron.`, 'success');
  }

  release(p: OnlinePlayer, name: string): void {
    const bond = [...this.bonds.values()].find((b) =>
      (b.patronId === p.id && b.protegeName.toLowerCase() === name.toLowerCase()) ||
      (b.protegeId === p.id && b.patronName.toLowerCase() === name.toLowerCase()));
    if (!bond) return fail(this.ctx, p.id, 'patron.none', `You have no patronage bond with ${name}.`);
    this.dissolve(bond, `The patronage between ${bond.patronName} and ${bond.protegeName} has ended.`);
  }

  list(p: OnlinePlayer): string[] {
    const mine = this.protegesOf(p.id).map((b) => `Protégé: ${b.protegeName}`);
    const patron = this.bonds.get(p.id);
    if (patron) mine.unshift(`Patron: ${patron.patronName}`);
    return mine.length ? mine : ['You have no patronage bonds.'];
  }

  private dissolve(bond: PatronBond, line: string): void {
    this.bonds.delete(bond.protegeId);
    this.ctx.storage.delete(COLLECTION, bond.protegeId);
    for (const id of [bond.patronId, bond.protegeId]) if (this.ctx.playerById(id)) notify(this.ctx, id, line);
  }

  tick(): void {
    const now = this.ctx.now();
    if (now - this.lastSweep < 5 * SECOND) return;
    this.lastSweep = now;
    for (const bond of [...this.bonds.values()]) {
      const protege = this.ctx.playerById(bond.protegeId);
      if (protege && this.hub.party.sameParty(bond.protegeId, bond.patronId)) bond.lastTogether = now;
      if (protege && RANK_INDEX[protege.char.rank] > RANK_INDEX[bond.lastRank]) {
        this.ctx.grantFatePoints(bond.patronId, PATRON_RISE_FP, 'patron:protege-rose');
        if (this.ctx.playerById(bond.patronId)) notify(this.ctx, bond.patronId, `Your protégé ${bond.protegeName} has risen to ${protege.char.rank}!`, 'rank');
      }
      if (protege) bond.lastRank = protege.char.rank;
      // a protégé who climbs within one rank of the patron has outgrown the bond
      const patron = this.ctx.playerById(bond.patronId);
      if (protege && patron && RANK_INDEX[patron.char.rank] - RANK_INDEX[protege.char.rank] < 1) {
        this.dissolve(bond, `${bond.protegeName} has outgrown their patronage. A fine legacy for ${bond.patronName}.`);
        continue;
      }
      if (now - bond.lastTogether > PATRON_NEGLECT_MS) {
        this.ctx.grantFatePoints(bond.patronId, -PATRON_NEGLECT_FP, 'patron:neglect');
        this.dissolve(bond, `${bond.patronName} neglected ${bond.protegeName}; the patronage has lapsed.`);
        continue;
      }
      this.ctx.storage.set(COLLECTION, bond.protegeId, bond);
    }
  }
}
