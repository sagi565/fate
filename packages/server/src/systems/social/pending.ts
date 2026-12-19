// Invitations awaiting an answer (party, clan, trade, duel, throne, patronage, clan war).
// Every invite can be answered either by its dedicated C2S message or by /accept · /decline.
import type { SystemContext } from '../../core/system';

export type InviteKind = 'party' | 'clan' | 'trade' | 'duel' | 'throne' | 'patron' | 'war';

export interface Invite {
  key: string;              // `${kind}:${id}` — unique per recipient
  kind: InviteKind;
  toId: string;
  fromId: string;
  fromName: string;
  expiresAt: number;
  accept(): void;
  decline?(): void;
  /** called when the invite times out unanswered */
  expire?(): void;
}

export class PendingInvites {
  private byTarget = new Map<string, Invite[]>();
  constructor(private ctx: SystemContext) {}

  add(inv: Invite): void {
    const list = (this.byTarget.get(inv.toId) ?? []).filter((i) => i.key !== inv.key);
    list.push(inv);
    this.byTarget.set(inv.toId, list);
  }

  find(toId: string, key: string): Invite | undefined {
    const inv = this.byTarget.get(toId)?.find((i) => i.key === key);
    return inv && inv.expiresAt > this.ctx.now() ? inv : undefined;
  }

  has(toId: string, kind: InviteKind, fromId?: string): boolean {
    const now = this.ctx.now();
    return (this.byTarget.get(toId) ?? []).some((i) => i.kind === kind && i.expiresAt > now && (!fromId || i.fromId === fromId));
  }

  /** Remove and return an invite. */
  take(toId: string, key: string): Invite | undefined {
    const inv = this.find(toId, key);
    if (inv) this.remove(toId, key);
    return inv;
  }

  /** The most recent live invite addressed to a player (for /accept and /decline). */
  latest(toId: string, kind?: InviteKind): Invite | undefined {
    const now = this.ctx.now();
    const list = (this.byTarget.get(toId) ?? []).filter((i) => i.expiresAt > now && (!kind || i.kind === kind));
    return list[list.length - 1];
  }

  remove(toId: string, key: string): void {
    const list = this.byTarget.get(toId);
    if (!list) return;
    const next = list.filter((i) => i.key !== key);
    if (next.length) this.byTarget.set(toId, next); else this.byTarget.delete(toId);
  }

  /** Drop every invite to or from a player (logout). */
  forget(playerId: string): void {
    this.byTarget.delete(playerId);
    for (const [to, list] of this.byTarget) {
      const next = list.filter((i) => i.fromId !== playerId);
      if (next.length) this.byTarget.set(to, next); else this.byTarget.delete(to);
    }
  }

  tick(): void {
    const now = this.ctx.now();
    for (const [to, list] of this.byTarget) {
      const live: Invite[] = [];
      for (const inv of list) {
        if (inv.expiresAt > now) live.push(inv);
        else inv.expire?.();
      }
      if (live.length) this.byTarget.set(to, live); else this.byTarget.delete(to);
    }
  }
}
