// ============================================================================
// Player shops. A character rents a plot in a town, puts goods on the counter
// and the shop keeps selling while its owner is away hunting or offline.
// Every good of every shop is also on the market board.
// ============================================================================
import { RANK_MARKET_TAX } from './constants';
import type { InventoryEntry, NameGenome, Rank } from './types';

/** A place in a town where a player may put up a shop. */
export interface PlotDef { id: string; x: number; y: number }

export const STALL_MIN_LEVEL = 5;
/** Goods on the counter at once: a greater name runs a greater shop. */
export const STALL_SLOTS: Record<Rank, number> = { E: 8, D: 10, C: 12, B: 14, A: 16, S: 20 };
export const STALL_MAX_PRICE = 1_000_000_000;
export const STALL_TITLE_MAX = 28;
/** A shop whose owner stays away this long gives its plot back. */
export const STALL_LEASE_MS = 7 * 24 * 3600_000;
/** How close (px) you must stand to a shop to deal with it. */
export const STALL_REACH = 130;
/** Share of the seller's tax taken in a market city. */
export const MARKET_TAX_SHARE = 0.5;
export const MARKET_PAGE = 24;

/** Share of a sale the town keeps. */
export function stallTaxRate(rank: Rank, marketCity: boolean): number {
  return RANK_MARKET_TAX[rank] * (marketCity ? MARKET_TAX_SHARE : 1);
}

export type StallLook = Pick<NameGenome, 'appearance' | 'palette' | 'elements' | 'flags' | 'rankPower'>;
export interface StallGood { id: string; entry: InventoryEntry; /** Glyph for one */ price: number; at: number }
export interface StallSale { itemId: string; qty: number; /** what the seller got */ got: number; buyer: string; at: number }

/** What everybody on the map sees of a shop. */
export interface StallSign { plotId: string; ownerId: string; owner: string; rank: Rank; title: string; look: StallLook; /** first goods on the counter */ wares: string[]; count: number }
export interface StallView { ownerId: string; owner: string; rank: Rank; title: string; look: StallLook; goods: StallGood[] }
/** The owner's own books. */
export interface MyStall {
  title: string;
  /** missing: no plot right now, the goods wait in the storeroom */
  at?: { mapId: string; place: string; plotId: string };
  goods: StallGood[];
  slots: number;
  tax: number;
  sales: StallSale[];
  /** lifetime */
  earned: number;
}

export type MarketSlot = 'weapon' | 'helmet' | 'armor' | 'gloves' | 'boots' | 'accessory' | 'look' | 'use' | 'etc';
export type MarketSort = 'new' | 'cheap' | 'dear' | 'level';
export interface MarketQuery { text?: string; slot?: MarketSlot | null; /** only what belongs to my name and I can wear now */ mine?: boolean; sort?: MarketSort; page?: number }
export interface MarketRow { ownerId: string; owner: string; rank: Rank; place: string; good: StallGood }
