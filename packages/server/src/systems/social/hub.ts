// The shared spine of the social system: every module gets the hub and can
// reach its siblings through it (party <-> clan <-> pvp <-> duel ...).
import type { SystemContext } from '../../core/system';
import type { PendingInvites } from './pending';
import type { PartyService } from './party';
import type { ClanService } from './clan';
import type { TradeService } from './trade';
import type { ShopService } from './shop';
import type { DuelService } from './duel';
import type { PvpService } from './pvp';
import type { PatronageService } from './patronage';
import type { ChatService } from './chat';
import type { StallService } from './stall';

export interface Hub {
  ctx: SystemContext;
  invites: PendingInvites;
  party: PartyService;
  clan: ClanService;
  trade: TradeService;
  shop: ShopService;
  duel: DuelService;
  pvp: PvpService;
  patronage: PatronageService;
  chat: ChatService;
  stalls: StallService;
}
