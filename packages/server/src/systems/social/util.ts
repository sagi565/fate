// Small helpers shared by every social module.
import { RANK_INDEX } from '@fate/shared';
import type { CharacterState, Rank, S2C } from '@fate/shared';
import type { OnlinePlayer, SystemContext } from '../../core/system';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const WEEK = 7 * DAY;

export type NotifyKind = Extract<S2C, { t: 'notify' }>['kind'];

export function notify(ctx: SystemContext, playerId: string, text: string, kind: NotifyKind = 'info'): void {
  ctx.send(playerId, { t: 'notify', kind, text });
}

export function fail(ctx: SystemContext, playerId: string, code: string, message: string): void {
  ctx.send(playerId, { t: 'error', code, message });
}

/** A system line in the player's chat log. */
export function systemChat(ctx: SystemContext, playerId: string, text: string, channel = 'system'): void {
  ctx.send(playerId, { t: 'chat', channel, from: 'Fate', text, time: ctx.now(), system: true });
}

export function rankDiff(a: Rank, b: Rank): number {
  return RANK_INDEX[a] - RANK_INDEX[b];
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** Take Glyph from an online player. Returns false (and changes nothing) if they can't afford it. */
export function debitGlyph(ctx: SystemContext, p: OnlinePlayer, amount: number): boolean {
  amount = Math.floor(amount);
  if (amount < 0 || !Number.isFinite(amount)) return false;
  if (p.char.glyph < amount) return false;
  p.char.glyph -= amount;
  ctx.send(p.id, { t: 'selfPatch', patch: { glyph: p.char.glyph } });
  return true;
}

/** Move Glyph between players without minting (trades, wagers). */
export function creditGlyphRaw(ctx: SystemContext, p: OnlinePlayer, amount: number): void {
  p.char.glyph += Math.floor(amount);
  ctx.send(p.id, { t: 'selfPatch', patch: { glyph: p.char.glyph } });
}

type CountKey = 'tradesDone' | 'pvpWins' | 'pvpLosses' | 'partiesJoined' | 'partyTimeSec' | 'helpedLowerRank';

/** Bump a deed-ledger counter both lifetime and since-last-advancement (for the advancement review). */
export function bumpLedger(char: CharacterState, key: CountKey, by = 1): void {
  const l = char.ledger;
  if (!l) return;
  l[key] = (l[key] ?? 0) + by;
  if (l.sinceAdvance) l.sinceAdvance[key] = (l.sinceAdvance[key] ?? 0) + by;
}

/** Validate a positive integer from user input. */
export function posInt(v: unknown, max = Number.MAX_SAFE_INTEGER): number | null {
  const n = typeof v === 'string' ? Number(v.replace(/[,_]/g, '')) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(n) || n <= 0 || n > max) return null;
  return n;
}

let uidCounter = 0;
export function makeId(prefix: string, now: number): string {
  uidCounter = (uidCounter + 1) % 1_000_000;
  return `${prefix}_${now.toString(36)}${uidCounter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
