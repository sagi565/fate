// ============================================================================
// Accounts, opaque tokens, and the global name registry.
//   - a token is the account credential (32 random bytes, hex)
//   - names are unique case-insensitively, first come first served
//   - one account owns any number of characters
//   - optional anti-reroll: N new characters per account per UTC day
//     (0 = unlimited, the default for now; env FATE_CREATIONS_PER_DAY),
//     released names are quarantined for 30 days
// ============================================================================
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { KeyValueStore } from './system';

/** Default daily creation limit per account. 0 = unlimited. */
export const CREATIONS_PER_DAY = 0;
export const QUARANTINE_MS = 30 * 24 * 3600_000;
const WEEK_MS = 7 * 24 * 3600_000;

export interface Account {
  id: string;
  token: string;
  createdAt: number;
  lastSeen: number;
  characterIds: string[];
  lastCharId?: string;
  /** charId -> last time that character entered or left the world (home screen ordering). */
  lastPlayed?: Record<string, number>;
  creations: { day: string; count: number };
  staff?: boolean;
  /** last seen where the AI may not be used (see Game.noAi) */
  noAi?: boolean;
  /** sha256 of the login code (the code itself is never stored) */
  loginCodeHash?: string;
}

export interface NameRecord {
  canonical: string;
  charId: string;
  status: 'active' | 'quarantined';
  since: number;
  until?: number;
}

export type NameAvailability = { available: true } | { available: false; reason: 'taken' | 'quarantined'; until?: number };

/** No 0/O or 1/I/L, so a code survives being read aloud or copied by hand. 16 characters ≈ 79 bits. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const hashCode = (chars: string): string => createHash('sha256').update(chars).digest('hex');

export function utcDay(ts: number): string { return new Date(ts).toISOString().slice(0, 10); }

export class Accounts {
  private readonly byToken = new Map<string, Account>();
  private readonly byLoginCode = new Map<string, Account>();

  constructor(private readonly store: KeyValueStore, staffTokens: string[] = [], readonly creationsPerDay: number = CREATIONS_PER_DAY) {
    for (const a of store.all<Account>('accounts')) {
      this.byToken.set(a.token, a);
      if (a.loginCodeHash) this.byLoginCode.set(a.loginCodeHash, a);
    }
    for (const t of staffTokens) {
      const a = this.byToken.get(t);
      if (a && !a.staff) { a.staff = true; this.save(a); }
    }
  }

  create(now: number): Account {
    const a: Account = {
      id: `a_${randomBytes(8).toString('hex')}`, token: randomBytes(32).toString('hex'), createdAt: now, lastSeen: now,
      characterIds: [], creations: { day: utcDay(now), count: 0 },
    };
    this.byToken.set(a.token, a);
    this.save(a);
    return a;
  }

  byTokenValue(token: string | undefined): Account | undefined {
    if (!token || typeof token !== 'string' || token.length > 128) return undefined;
    return this.byToken.get(token);
  }

  /** A fresh login code for this account; any earlier one stops working. */
  makeLoginCode(a: Account): string {
    const chars = Array.from({ length: 16 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    if (a.loginCodeHash) this.byLoginCode.delete(a.loginCodeHash);
    a.loginCodeHash = hashCode(chars);
    this.byLoginCode.set(a.loginCodeHash, a);
    this.save(a);
    return chars.replace(/(.{4})(?=.)/g, '$1-');
  }

  byLoginCodeValue(code: unknown): Account | undefined {
    if (typeof code !== 'string' || code.length > 64) return undefined;
    const chars = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return chars.length === 16 ? this.byLoginCode.get(hashCode(chars)) : undefined;
  }

  all(): Iterable<Account> { return this.byToken.values(); }

  save(a: Account): void { this.store.set('accounts', a.id, a); }

  touch(a: Account, now: number): void { a.lastSeen = now; this.save(a); }

  /** Remember which character was played last (login picks it, the home screen highlights it). */
  notePlayed(a: Account, charId: string, now: number): void {
    a.lastCharId = charId;
    a.lastSeen = now;
    (a.lastPlayed ??= {})[charId] = now;
    this.save(a);
  }

  /** New characters this account may still create today; null = unlimited. */
  creationsLeft(a: Account, now: number): number | null {
    if (!(this.creationsPerDay > 0)) return null;
    const day = utcDay(now);
    if (a.creations.day !== day) return this.creationsPerDay;
    return Math.max(0, this.creationsPerDay - a.creations.count);
  }

  noteCreation(a: Account, charId: string, now: number): void {
    const day = utcDay(now);
    if (a.creations.day !== day) a.creations = { day, count: 0 };
    a.creations.count += 1;
    if (!a.characterIds.includes(charId)) a.characterIds.push(charId);
    a.lastCharId = charId;
    a.lastSeen = now;
    (a.lastPlayed ??= {})[charId] = now;
    this.save(a);
  }

  // ---- names -----------------------------------------------------------------
  nameAvailability(canonical: string, now: number): NameAvailability {
    const rec = this.store.get<NameRecord>('names', canonical);
    if (!rec) return { available: true };
    if (rec.status === 'active') return { available: false, reason: 'taken' };
    if (rec.until !== undefined && now < rec.until) return { available: false, reason: 'quarantined', until: rec.until };
    return { available: true };
  }

  claimName(canonical: string, charId: string, now: number): boolean {
    if (!this.nameAvailability(canonical, now).available) return false;
    this.store.set<NameRecord>('names', canonical, { canonical, charId, status: 'active', since: now });
    return true;
  }

  /** Release a deleted character's name into 30-day quarantine. */
  quarantineName(canonical: string, now: number): void {
    const rec = this.store.get<NameRecord>('names', canonical);
    if (!rec) return;
    this.store.set<NameRecord>('names', canonical, { ...rec, status: 'quarantined', since: now, until: now + QUARANTINE_MS });
  }

  /** Weekly active accounts (drives the number of S seats). */
  weeklyActive(now: number): number {
    let n = 0;
    for (const a of this.byToken.values()) if (now - a.lastSeen < WEEK_MS) n++;
    return n;
  }
}
