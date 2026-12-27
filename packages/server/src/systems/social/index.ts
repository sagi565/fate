// ============================================================================
// Social & economy system (T4): chat, party, clans, trade, NPC shops, duels,
// bounties, vendettas, outlaws, clan wars, the Throne Challenge, patronage.
//
// Core wiring (beyond the GameSystem hooks) — see SocialSystem below:
//   canAttack(a, b)    → allow PvP iff `social.pvpPermission(a, b) !== null`
//   on a player hit    → `social.onPlayerAttack(a, b)` (outlaw/defense law)
//   duel damage        → clamp at 1 HP while the 'duel' pvp flag is on for both
//   PlayerSnap.clan    → `social.clanNameOf(id)`; PlayerSnap.outlaw → 'outlaw' flag
// ============================================================================
import type { C2S } from '@fate/shared';
import type { GameSystem, OnlinePlayer, SystemContext, SystemFactory } from '../../core/system';
import type { Hub } from './hub';
import { PendingInvites } from './pending';
import { PartyService } from './party';
import { ClanService } from './clan';
import { TradeService } from './trade';
import { ShopService } from './shop';
import { DuelService } from './duel';
import { PvpService } from './pvp';
import type { PvpReason } from './pvp';
import { PatronageService } from './patronage';
import { ChatService } from './chat';
import { StallService } from './stall';

export interface SocialSystem extends GameSystem {
  /** Why attacker may hit target right now ('duel', 'bounty', 'vendetta', …), or null. */
  pvpPermission(attackerId: string, targetId: string): PvpReason | null;
  /** Report a landed player→player hit (feeds outlaw + self-defense law). */
  onPlayerAttack(attackerId: string, targetId: string): void;
  clanNameOf(playerId: string): string | undefined;
  isOutlaw(playerId: string): boolean;
  /** Patronage XP multiplier for solo kills (party kills already include it). */
  xpMultiplier(playerId: string): number;
}

const HANDLES: C2S['t'][] = [
  'chat', 'shopBuy', 'shopSell',
  'partyInvite', 'partyAccept', 'partyLeave', 'partyKick',
  'clanCreate', 'clanInvite', 'clanAccept', 'clanLeave',
  'tradeRequest', 'tradeAccept', 'tradeOffer', 'tradeLock', 'tradeConfirm', 'tradeCancel',
  'duelRequest', 'duelAccept', 'placeBounty',
  'stallOpen', 'stallTitle', 'stallClose', 'stallMine', 'stallPut', 'stallPrice', 'stallTake', 'stallHint', 'stallVisit', 'stallBuy', 'market',
];

export function buildHub(ctx: SystemContext): Hub {
  const hub = { ctx } as Hub;
  hub.invites = new PendingInvites(ctx);
  hub.party = new PartyService(hub);
  hub.clan = new ClanService(hub);
  hub.trade = new TradeService(hub);
  hub.shop = new ShopService(hub);
  hub.duel = new DuelService(hub);
  hub.pvp = new PvpService(hub);
  hub.patronage = new PatronageService(hub);
  hub.chat = new ChatService(hub);
  hub.stalls = new StallService(hub);
  return hub;
}

const hubs = new WeakMap<SystemContext, Hub>();
/** Lets sibling systems ask about parties, trades and duels of a context. */
export function socialHubFor(ctx: SystemContext): Hub | undefined { return hubs.get(ctx); }

export const createSocialSystem: SystemFactory = (ctx) => createSocial(ctx);

export function createSocial(ctx: SystemContext): SocialSystem {
  const hub = buildHub(ctx);
  hubs.set(ctx, hub);

  const onMessage = (p: OnlinePlayer, msg: C2S): void => {
    switch (msg.t) {
      case 'chat': return hub.chat.handle(p, msg);
      case 'shopBuy': return hub.shop.buy(p, msg.npcId, msg.itemId, msg.qty);
      case 'shopSell': return hub.shop.sell(p, msg.uid, msg.qty);
      case 'partyInvite': return hub.party.invite(p, msg.targetName);
      case 'partyAccept': return hub.party.accept(p, msg.partyId);
      case 'partyLeave': return hub.party.leave(p);
      case 'partyKick': return hub.party.kick(p, msg.targetId);
      case 'clanCreate': return hub.clan.create(p, msg.name, msg.motto);
      case 'clanInvite': return hub.clan.invite(p, msg.targetName);
      case 'clanAccept': return hub.clan.accept(p, msg.clanId);
      case 'clanLeave': return hub.clan.leave(p);
      case 'tradeRequest': return hub.trade.request(p, msg.targetName);
      case 'tradeAccept': return hub.trade.accept(p, msg.tradeId);
      case 'tradeOffer': return hub.trade.offer(p, msg.tradeId, msg.items, msg.glyph);
      case 'tradeLock': return hub.trade.lock(p, msg.tradeId);
      case 'tradeConfirm': return hub.trade.confirm(p, msg.tradeId);
      case 'tradeCancel': return hub.trade.cancel(p, msg.tradeId);
      case 'duelRequest': return hub.duel.request(p, msg.targetName);
      case 'duelAccept': return hub.duel.accept(p, msg.duelId);
      case 'placeBounty': return hub.pvp.placeBounty(p, msg.targetName, msg.glyph);
      case 'stallOpen': return hub.stalls.open(p, String(msg.plotId), msg.title);
      case 'stallTitle': return hub.stalls.rename(p, msg.title);
      case 'stallClose': return hub.stalls.close(p);
      case 'stallMine': return hub.stalls.mine(p);
      case 'stallPut': return hub.stalls.put(p, String(msg.uid), msg.qty, msg.price);
      case 'stallPrice': return hub.stalls.price(p, String(msg.goodId), msg.price);
      case 'stallTake': return hub.stalls.take(p, String(msg.goodId));
      case 'stallHint': return hub.stalls.hint(p, String(msg.itemId));
      case 'stallVisit': return hub.stalls.visit(p, String(msg.ownerId));
      case 'stallBuy': return hub.stalls.buy(p, String(msg.ownerId), String(msg.goodId), msg.qty, msg.price);
      case 'market': return hub.stalls.market(p, msg.query);
      default: return;
    }
  };

  return {
    name: 'social',
    handles: HANDLES,

    onMessage(p, msg) {
      try { onMessage(p, msg); }
      catch (err) { ctx.log('social', `error handling ${msg.t} from ${p.name}:`, err); }
    },

    keepsAwake: () => hub.clan.atWar(),

    onTick() {
      hub.invites.tick();
      hub.party.tick();
      hub.clan.tick();
      hub.trade.tick();
      hub.duel.tick();
      hub.pvp.tick();
      hub.patronage.tick();
      hub.stalls.tick();
    },

    onPlayerJoin(p) {
      hub.party.onJoin(p);
      hub.clan.onJoin(p);
      hub.pvp.onJoin(p);
      hub.stalls.onJoin(p);
    },

    onPlayerLeave(p) {
      hub.trade.abort(p.id, `${p.name} left — trade cancelled.`);
      hub.duel.forfeit(p.id, 'left the world');
      hub.invites.forget(p.id);
      hub.party.onLeave(p);
      hub.clan.onLeave(p);
      hub.pvp.onLeave(p);
      hub.chat.onLeave(p);
    },

    onMapChange(p) {
      hub.trade.abort(p.id, 'Trade cancelled: a trader left the map.');
      hub.duel.forfeit(p.id, 'fled the field');
      hub.stalls.onMap(p);
    },

    onKill(killerId, victim) {
      if (victim.kind === 'player') {
        if (!hub.duel.handleKill(killerId, victim.id)) hub.pvp.onPlayerKilled(killerId, victim.id);
      } else if (victim.boss) {
        hub.party.onBossKill(killerId, victim.mapId);
      }
    },

    onDeath(playerId) {
      hub.duel.handleDeath(playerId);
      hub.trade.abort(playerId, 'Trade cancelled.');
    },

    distributeXp(killerId, baseXp, mapId, mobLevel) {
      const shares = hub.party.distributeXp(killerId, baseXp, mapId, mobLevel);
      if (!shares) return undefined;
      return shares.map((s) => ({ playerId: s.playerId, xp: Math.round(s.xp * hub.patronage.xpMultiplier(s.playerId)) }));
    },

    onNpcInteract(p, npcId) {
      const map = ctx.map(p.mapId);
      const npc = map?.npcs.find((n) => n.id === npcId);
      if (!map || !npc) return;
      if (npc.role === 'shop') { hub.shop.open(p, npc, map); return; }
      if (npc.role === 'market') { hub.stalls.market(p, {}); return; }
      if (npc.role === 'bounty') return { lines: [...npc.lines, ...hub.pvp.boardLines(), 'Post a bounty: /bounty <name> <glyph>'] };
      if (npc.role === 'clan') {
        const clan = hub.clan.clanOf(p.id);
        return {
          lines: [...npc.lines, clan
            ? `${clan.name}: clan rank ${hub.clan.rank(clan)}, level ${clan.level}, ${clan.members.length}/${hub.clan.capacity(clan)} members.`
            : 'Guildfolk and above may found a clan for 1,000,000 Glyph: /clan create <name> | <motto>'],
        };
      }
      return;
    },

    pvpPermission: (a, b) => hub.pvp.pvpPermission(a, b),
    onPlayerAttack: (a, b) => hub.pvp.onPlayerAttack(a, b),
    clanNameOf: (id) => hub.clan.clanOf(id)?.name,
    isOutlaw: (id) => hub.pvp.isOutlaw(id),
    xpMultiplier: (id) => hub.patronage.xpMultiplier(id),
  };
}

export { splitPartyXp } from './party';
export { tradeTax } from './trade';
export { clanPalette, CLAN_FOUNDER_RANKS } from './clan';
export type { PvpReason } from './pvp';
