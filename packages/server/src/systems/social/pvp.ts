// ============================================================================
// Open-world PvP law: who may strike whom, and what it costs.
//
//   bounty    Glyph placed on a player; for 72h hunters may attack them outside
//             towns. The first hunter to kill them collects every bounty.
//   vendetta  Killed without consent in a contested zone → for 24h the victim
//             may attack their killer anywhere outside towns.
//   outlaw    Attacking without consent → red name for 12h; anyone may hunt you
//             outside towns, and killing an outlaw pays a small reward.
//   war       Members of two clans at war may fight outside towns.
//   defense   Whoever was attacked may strike back at the aggressor for 20s.
//
// Core asks `pvpPermission(attacker, target)` from its canAttack, and reports
// hits with `onPlayerAttack` (optional — kills alone are enough for the law).
// ============================================================================
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { HOUR, SECOND, creditGlyphRaw, debitGlyph, fail, fmt, makeId, notify, posInt, systemChat } from './util';

export const BOUNTY_MIN = 500;
export const BOUNTY_MAX = 50_000_000;
export const BOUNTY_FEE = 0.1;
export const BOUNTY_TTL = 72 * HOUR;
export const VENDETTA_TTL = 24 * HOUR;
export const OUTLAW_TTL = 12 * HOUR;
export const DEFENSE_WINDOW = 20 * SECOND;
export const OUTLAW_REWARD_PER_LEVEL = 15;

export type PvpReason = 'duel' | 'arena' | 'war' | 'bounty' | 'vendetta' | 'outlaw' | 'defense' | 'contested';

export interface Bounty { id: string; targetId: string; targetName: string; placerId: string; placerName: string; amount: number; placedAt: number; expiresAt: number }
export interface Vendetta { holderId: string; holderName: string; targetId: string; targetName: string; until: number }
interface Outlaw { playerId: string; name: string; until: number }
interface Credit { playerId: string; amount: number; notes: string[] }

const C = { bounty: 'bounties', vendetta: 'vendettas', outlaw: 'outlaws', credit: 'glyphCredits' } as const;

export class PvpService {
  private bounties = new Map<string, Bounty>();
  private vendettas: Vendetta[] = [];
  private outlaws = new Map<string, Outlaw>();
  /** victimId → (attackerId → last hit time) */
  private aggression = new Map<string, Map<string, number>>();
  private lastSweep = 0;

  constructor(private hub: Hub) {
    const s = hub.ctx.storage;
    for (const b of s.all<Bounty>(C.bounty)) this.bounties.set(b.id, b);
    this.vendettas = s.all<Vendetta>(C.vendetta);
    for (const o of s.all<Outlaw>(C.outlaw)) this.outlaws.set(o.playerId, o);
  }

  private get ctx() { return this.hub.ctx; }

  // ---- queries -----------------------------------------------------------------

  isOutlaw(id: string): boolean {
    const o = this.outlaws.get(id);
    return !!o && o.until > this.ctx.now();
  }

  bountiesOn(id: string): Bounty[] {
    const now = this.ctx.now();
    return [...this.bounties.values()].filter((b) => b.targetId === id && b.expiresAt > now);
  }

  bountyTotal(id: string): number { return this.bountiesOn(id).reduce((a, b) => a + b.amount, 0); }

  vendetta(holderId: string, targetId: string): Vendetta | undefined {
    const now = this.ctx.now();
    return this.vendettas.find((v) => v.holderId === holderId && v.targetId === targetId && v.until > now);
  }

  /** Who may hunt a bountied target: not the target, not its placers, not its party or clan. */
  canHunt(hunterId: string, targetId: string): boolean {
    const list = this.bountiesOn(targetId);
    if (list.length === 0 || hunterId === targetId) return false;
    if (list.some((b) => b.placerId === hunterId)) return false;
    if (this.hub.party.sameParty(hunterId, targetId) || this.hub.clan.sameClan(hunterId, targetId)) return false;
    return true;
  }

  /** Why (if at all) `attackerId` may hit `targetId` right now. */
  pvpPermission(attackerId: string, targetId: string): PvpReason | null {
    if (attackerId === targetId) return null;
    const a = this.ctx.playerById(attackerId), t = this.ctx.playerById(targetId);
    if (!a || !t || a.mapId !== t.mapId) return null;
    if (this.hub.duel.fighting(attackerId, targetId)) return 'duel';
    const map = this.ctx.map(a.mapId);
    if (!map || map.town) return null;
    if (map.pvp === 'arena') return 'arena';
    if (this.hub.clan.activeWarBetween(attackerId, targetId)) return 'war';
    if (this.canHunt(attackerId, targetId)) return 'bounty';
    if (this.vendetta(attackerId, targetId)) return 'vendetta';
    if (this.isOutlaw(targetId) && !this.hub.party.sameParty(attackerId, targetId)) return 'outlaw';
    const hit = this.aggression.get(attackerId)?.get(targetId);
    if (hit !== undefined && this.ctx.now() - hit <= DEFENSE_WINDOW) return 'defense';
    if (map.pvp === 'contested' && !this.hub.party.sameParty(attackerId, targetId) && !this.hub.clan.sameClan(attackerId, targetId)) return 'contested';
    return null;
  }

  // ---- events --------------------------------------------------------------------

  /** A player hit another player. Unprovoked hits in contested zones make an outlaw. */
  onPlayerAttack(attackerId: string, targetId: string): void {
    const reason = this.pvpPermission(attackerId, targetId);
    if (!reason || reason === 'duel' || reason === 'arena') return;
    let m = this.aggression.get(targetId);
    if (!m) this.aggression.set(targetId, (m = new Map()));
    m.set(attackerId, this.ctx.now());
    if (reason === 'contested') this.markOutlaw(attackerId);
  }

  /** A player killed another player (duel kills are handled before this). */
  onPlayerKilled(killerId: string, victimId: string): void {
    const { ctx } = this;
    const killer = ctx.playerById(killerId), victim = ctx.playerById(victimId);
    if (!killer || !victim) return;
    const map = ctx.map(killer.mapId);
    if (!map || map.pvp === 'arena') return;
    const reason = this.pvpPermission(killerId, victimId) ?? 'contested';
    const hunter = !map.town && this.canHunt(killerId, victimId);

    if (reason === 'war') {
      const war = this.hub.clan.activeWarBetween(killerId, victimId);
      if (war) this.hub.clan.recordWarKill(war, killerId, victimId);
    }
    if (hunter) this.payBounties(killer, victim);
    const v = this.vendetta(killerId, victimId);
    if (v) {
      this.vendettas = this.vendettas.filter((x) => x !== v);
      this.saveVendettas();
      this.refreshVendettaFlag(killerId);
      notify(ctx, killerId, `Vendetta fulfilled. ${victim.name} has paid.`, 'success');
      notify(ctx, victimId, `${killer.name} has taken their vengeance.`, 'warning');
    }
    if (this.isOutlaw(victimId) && reason !== 'defense') {
      this.outlaws.delete(victimId);
      ctx.storage.delete(C.outlaw, victimId);
      ctx.setPvpFlag(victimId, 'outlaw', false);
      const reward = OUTLAW_REWARD_PER_LEVEL * Math.max(1, victim.char.level);
      ctx.grantGlyph(killerId, reward, 'pvp:outlaw-hunt');
      notify(ctx, killerId, `You brought the outlaw ${victim.name} to justice. +${fmt(reward)} Glyph.`, 'success');
    }
    if (reason === 'contested') {
      this.markOutlaw(killerId);
      if (map.pvp === 'contested') this.grantVendetta(victim, killer);
    }
  }

  private markOutlaw(id: string): void {
    const p = this.ctx.playerById(id);
    if (!p) return;
    const fresh = !this.isOutlaw(id);
    const until = this.ctx.now() + OUTLAW_TTL;
    const o: Outlaw = { playerId: id, name: p.name, until };
    this.outlaws.set(id, o);
    this.ctx.storage.set(C.outlaw, id, o);
    this.ctx.setPvpFlag(id, 'outlaw', true, { until });
    if (fresh) {
      notify(this.ctx, id, 'You attacked without consent. You are an OUTLAW for 12 hours — anyone may hunt you outside towns.', 'warning');
      this.ctx.broadcastMap(p.mapId, { t: 'chat', channel: 'map', from: 'Fate', text: `${p.name} has become an outlaw!`, time: this.ctx.now(), system: true });
    }
  }

  private grantVendetta(holder: OnlinePlayer, target: OnlinePlayer): void {
    const until = this.ctx.now() + VENDETTA_TTL;
    const existing = this.vendettas.find((v) => v.holderId === holder.id && v.targetId === target.id);
    if (existing) existing.until = until;
    else this.vendettas.push({ holderId: holder.id, holderName: holder.name, targetId: target.id, targetName: target.name, until });
    this.saveVendettas();
    this.refreshVendettaFlag(holder.id);
    notify(this.ctx, holder.id, `Vendetta: for 24 hours you may strike ${target.name} anywhere outside towns.`, 'warning');
  }

  private refreshVendettaFlag(holderId: string): void {
    const now = this.ctx.now();
    const targets = this.vendettas.filter((v) => v.holderId === holderId && v.until > now).map((v) => ({ id: v.targetId, name: v.targetName, until: v.until }));
    this.ctx.setPvpFlag(holderId, 'vendetta', targets.length > 0, { targets });
  }

  private saveVendettas(): void {
    const s = this.ctx.storage;
    for (const old of s.all<Vendetta>(C.vendetta)) s.delete(C.vendetta, `${old.holderId}:${old.targetId}`);
    for (const v of this.vendettas) s.set(C.vendetta, `${v.holderId}:${v.targetId}`, v);
  }

  // ---- bounties ------------------------------------------------------------------

  placeBounty(p: OnlinePlayer, targetName: string, glyphRaw: unknown): void {
    const { ctx } = this;
    const target = ctx.playerByName(targetName);
    if (!target) return fail(ctx, p.id, 'bounty.notFound', `${targetName} is not online. Bounties are posted on the living and present.`);
    if (target.id === p.id) return fail(ctx, p.id, 'bounty.self', 'You cannot place a bounty on yourself.');
    const amount = posInt(glyphRaw, BOUNTY_MAX);
    if (!amount || amount < BOUNTY_MIN) return fail(ctx, p.id, 'bounty.amount', `A bounty is at least ${fmt(BOUNTY_MIN)} Glyph.`);
    const fee = Math.ceil(amount * BOUNTY_FEE);
    if (!debitGlyph(ctx, p, amount + fee)) return fail(ctx, p.id, 'bounty.funds', `You need ${fmt(amount + fee)} Glyph (bounty + ${Math.round(BOUNTY_FEE * 100)}% posting fee).`);
    const now = ctx.now();
    const b: Bounty = { id: makeId('bty', now), targetId: target.id, targetName: target.name, placerId: p.id, placerName: p.name, amount, placedAt: now, expiresAt: now + BOUNTY_TTL };
    this.bounties.set(b.id, b);
    ctx.storage.set(C.bounty, b.id, b);
    const total = this.bountyTotal(target.id);
    ctx.setPvpFlag(target.id, 'bounty', true, { until: b.expiresAt, total });
    notify(ctx, p.id, `Bounty of ${fmt(amount)} Glyph placed on ${target.name}.`, 'success');
    notify(ctx, target.id, `A bounty has been placed on your head. Total: ${fmt(total)} Glyph. Hunters may attack you outside towns for 72 hours.`, 'warning');
    ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Bounty Board', text: `${fmt(total)} Glyph on the head of ${target.name}.`, time: now, system: true });
  }

  private payBounties(killer: OnlinePlayer, victim: OnlinePlayer): void {
    const list = this.bountiesOn(victim.id);
    if (list.length === 0) return;
    const total = list.reduce((a, b) => a + b.amount, 0);
    for (const b of list) { this.bounties.delete(b.id); this.ctx.storage.delete(C.bounty, b.id); }
    this.ctx.setPvpFlag(victim.id, 'bounty', false);
    this.ctx.grantGlyph(killer.id, total, 'pvp:bounty');
    this.ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Bounty Board', text: `${killer.name} collected ${fmt(total)} Glyph for the head of ${victim.name}.`, time: this.ctx.now(), system: true });
    notify(this.ctx, killer.id, `Bounty collected: +${fmt(total)} Glyph.`, 'loot');
    for (const b of list) if (this.ctx.playerById(b.placerId)) notify(this.ctx, b.placerId, `${killer.name} claimed your bounty on ${victim.name}.`);
  }

  /** Board lines for the bounty NPC and /bounties. */
  boardLines(limit = 8): string[] {
    const byTarget = new Map<string, { name: string; total: number; until: number }>();
    for (const b of this.bounties.values()) {
      if (b.expiresAt <= this.ctx.now()) continue;
      const e = byTarget.get(b.targetId) ?? { name: b.targetName, total: 0, until: 0 };
      e.total += b.amount; e.until = Math.max(e.until, b.expiresAt);
      byTarget.set(b.targetId, e);
    }
    const rows = [...byTarget.values()].sort((a, b) => b.total - a.total).slice(0, limit);
    if (rows.length === 0) return ['The board is empty. Every name is at peace — for now.'];
    return rows.map((r) => {
      const h = Math.max(1, Math.round((r.until - this.ctx.now()) / HOUR));
      return `${r.name} — ${fmt(r.total)} Glyph (${h}h left)`;
    });
  }

  // ---- credits (refunds for offline players) ------------------------------------

  credit(playerId: string, amount: number, note: string): void {
    const p = this.ctx.playerById(playerId);
    if (p) { creditGlyphRaw(this.ctx, p, amount); notify(this.ctx, playerId, note); return; }
    const c = this.ctx.storage.get<Credit>(C.credit, playerId) ?? { playerId, amount: 0, notes: [] };
    c.amount += amount;
    c.notes.push(note);
    this.ctx.storage.set(C.credit, playerId, c);
  }

  // ---- hooks -----------------------------------------------------------------------

  onJoin(p: OnlinePlayer): void {
    const { ctx } = this;
    const c = ctx.storage.get<Credit>(C.credit, p.id);
    if (c) {
      ctx.storage.delete(C.credit, p.id);
      creditGlyphRaw(ctx, p, c.amount);
      for (const n of c.notes.slice(-5)) systemChat(ctx, p.id, n);
    }
    if (this.isOutlaw(p.id)) ctx.setPvpFlag(p.id, 'outlaw', true, { until: this.outlaws.get(p.id)!.until });
    const bounties = this.bountiesOn(p.id);
    if (bounties.length) ctx.setPvpFlag(p.id, 'bounty', true, { until: Math.max(...bounties.map((b) => b.expiresAt)), total: this.bountyTotal(p.id) });
    if (this.vendettas.some((v) => v.holderId === p.id)) this.refreshVendettaFlag(p.id);
  }

  onLeave(p: OnlinePlayer): void {
    this.aggression.delete(p.id);
  }

  tick(): void {
    const now = this.ctx.now();
    if (now - this.lastSweep < SECOND) return;
    this.lastSweep = now;
    for (const b of [...this.bounties.values()]) {
      if (b.expiresAt > now) continue;
      this.bounties.delete(b.id);
      this.ctx.storage.delete(C.bounty, b.id);
      this.credit(b.placerId, b.amount, `Your bounty on ${b.targetName} expired unclaimed. ${fmt(b.amount)} Glyph returned.`);
      if (this.bountiesOn(b.targetId).length === 0 && this.ctx.playerById(b.targetId)) {
        this.ctx.setPvpFlag(b.targetId, 'bounty', false);
        notify(this.ctx, b.targetId, 'The bounty on your head has expired.');
      }
    }
    for (const o of [...this.outlaws.values()]) {
      if (o.until > now) continue;
      this.outlaws.delete(o.playerId);
      this.ctx.storage.delete(C.outlaw, o.playerId);
      if (this.ctx.playerById(o.playerId)) {
        this.ctx.setPvpFlag(o.playerId, 'outlaw', false);
        notify(this.ctx, o.playerId, 'Your outlaw mark has faded.');
      }
    }
    const before = this.vendettas.length;
    const expired = this.vendettas.filter((v) => v.until <= now);
    if (expired.length) {
      this.vendettas = this.vendettas.filter((v) => v.until > now);
      for (const v of expired) if (this.ctx.playerById(v.holderId)) this.refreshVendettaFlag(v.holderId);
    }
    if (this.vendettas.length !== before) this.saveVendettas();
    for (const [victim, m] of this.aggression) {
      for (const [att, t] of m) if (now - t > DEFENSE_WINDOW) m.delete(att);
      if (m.size === 0) this.aggression.delete(victim);
    }
  }
}
