// ============================================================================
// Network protocol — JSON over WebSocket. One message = { t: string, ...payload }.
// Client -> Server: C2S. Server -> Client: S2C.
// ============================================================================
import type {
  CharacterState, ClanState, DropSnap, MapDef, MobDef, MobSnap, PartyState, PlayerSnap,
  ProjectileSnap, Rank, SkillDef, SummonSnap, WorldEventSnap, ZoneSnap, AdvancementReview,
  JobInstance, NameGenome, ItemDef, InventoryEntry, StatusId, VisualBase, Stats,
} from './types';
import type { Spell } from './spell';
import type { BondView, CourtState, NameLook, RivalryState } from './legend';
import type { MarketQuery, MarketRow, MyStall, StallGood, StallSign, StallView } from './stalls';

export interface InputState {
  seq: number;
  left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean;
  dtMs: number;
}

export type C2S =
  | { t: 'hello'; token?: string; client: string; /** understands packed snapshots and compressed binary frames (netcode.ts) */ packed?: boolean }
  | { t: 'makeLoginCode' }                                     // new code for playing this account on another device; replaces the old one
  | { t: 'useLoginCode'; code: string }                        // answered with `account`, or error `login_code`
  | { t: 'checkName'; name: string }                           // availability only, never rank
  | { t: 'createCharacter'; name: string }
  | { t: 'login'; token: string; charId?: string }              // charId: pick a character from the roster (default: last played)
  | { t: 'listCharacters' }                                    // home screen roster
  | { t: 'goHome' }                                            // leave the world, back to the home screen
  | { t: 'input'; input: InputState }
  | { t: 'cast'; skillId: string; aimX: number; aimY: number; facing: -1 | 1 }
  | { t: 'basicAttack'; facing: -1 | 1 }
  | { t: 'usePortal'; portalId: string }
  | { t: 'pickup' }
  | { t: 'chat'; channel: 'map' | 'world' | 'party' | 'clan' | 'whisper'; text: string; to?: string }
  | { t: 'allocateStat'; stat: keyof Stats; amount: number }
  | { t: 'setHotbar'; slot: number; ref: string | null }
  | { t: 'useItem'; uid: string }
  | { t: 'equip'; uid: string }
  | { t: 'unequip'; slot: string }
  | { t: 'npcInteract'; npcId: string }
  | { t: 'shopBuy'; npcId: string; itemId: string; qty: number }
  | { t: 'shopSell'; uid: string; qty: number }
  | { t: 'advanceJob' }
  | { t: 'partyInvite'; targetName: string } | { t: 'partyAccept'; partyId: string } | { t: 'partyLeave' } | { t: 'partyKick'; targetId: string }
  | { t: 'clanCreate'; name: string; motto: string } | { t: 'clanInvite'; targetName: string } | { t: 'clanAccept'; clanId: string } | { t: 'clanLeave' }
  | { t: 'tradeRequest'; targetName: string } | { t: 'tradeAccept'; tradeId: string }
  | { t: 'tradeOffer'; tradeId: string; items: { uid: string; qty: number }[]; glyph: number }
  | { t: 'tradeLock'; tradeId: string } | { t: 'tradeConfirm'; tradeId: string } | { t: 'tradeCancel'; tradeId: string }
  | { t: 'duelRequest'; targetName: string } | { t: 'duelAccept'; duelId: string }
  | { t: 'placeBounty'; targetName: string; glyph: number }
  | { t: 'questAccept'; questId: string } | { t: 'questTurnIn'; questId: string }
  | { t: 'bondStrike'; aimX: number; aimY: number; facing: -1 | 1 }   // call a joint attack, or answer your partner's call
  | { t: 'rivalInfo' } | { t: 'rivalWatch' } | { t: 'rivalLeave' }     // weekly duel: ask for state, go to the stands, go back
  | { t: 'rivalReady'; ready: boolean }                               // one of the two rivals: fight as soon as the other one is ready too
  | { t: 'courtInvite'; targetName: string } | { t: 'courtAccept'; courtId: string } | { t: 'courtDecline'; courtId: string }
  | { t: 'courtLeave' } | { t: 'courtDismiss'; memberId: string } | { t: 'courtMuster' }
  | { t: 'stallOpen'; plotId: string; title: string }                 // rent this plot (an open shop moves here with its goods)
  | { t: 'stallTitle'; title: string } | { t: 'stallClose' }          // closing brings the goods back to the bag
  | { t: 'stallMine' }                                               // my books
  | { t: 'stallPut'; uid: string; qty: number; price: number }       // price of one, in Glyph
  | { t: 'stallPrice'; goodId: string; price: number } | { t: 'stallTake'; goodId: string }
  | { t: 'stallHint'; itemId: string }                               // what does this usually sell for?
  | { t: 'stallVisit'; ownerId: string }
  | { t: 'stallBuy'; ownerId: string; goodId: string; qty: number; price: number }  // price as shown to the buyer: refused if it changed
  | { t: 'market'; query: MarketQuery }
  | { t: 'respawn' }
  | { t: 'ping'; ts: number };

export interface DamageEvent { targetId: string; sourceId: string; amount: number; crit: boolean; element: string; heal?: boolean; x: number; y: number; status?: StatusId }

export interface QuestState { id: string; title: string; description: string; kind: 'name' | 'destiny' | 'hidden' | 'hunt' | 'bounty' | 'daily' | 'party'; objectives: { label: string; have: number; need: number }[]; rewards: { xp: number; glyph: number; fp: number; itemIds?: string[] }; status: 'available' | 'active' | 'complete' | 'turnedIn'; giverNpcId?: string }

/** One entry of the home-screen roster: enough to paint the character and its card. */
export interface CharacterSummary {
  id: string;
  name: string;
  rank: Rank;
  rankPower: number;
  birthRank: Rank;
  level: number;
  jobTitle: string;
  mapId: string;
  mapName: string;
  archetype: string;
  concept: string;
  elements: string[];
  appearance: NameGenome['appearance'];
  palette: NameGenome['palette'];
  flags: string[];
  titles: string[];
  fatePoints: number;
  glyph: number;
  createdAt: number;
  lastPlayed: number;
  online: boolean;
}

export type S2C =
  | { t: 'welcome'; serverTime: number; version: string; /** changes when the server ships a new web client */ build?: string }
  /** The world is open only while the AI is there. `until`: when it is expected back, if known. */
  | { t: 'gate'; open: boolean; until?: number }
  /** New names the whole world may still write today; sent only where there is such a limit. `until`: when the next day starts. */
  | { t: 'namesToday'; limit: number; left: number; until: number }
  | { t: 'loginCode'; code: string }
  | { t: 'account'; token: string }                              // the login code was right: this device now plays that account
  | { t: 'nameCheck'; name: string; available: boolean; reason?: string; omen?: string }
  | { t: 'characterCreated'; token: string; character: CharacterState; reveal: { rank: Rank; rankPower: number; concept: string; omen: string } }
  | { t: 'loggedIn'; character: CharacterState }
  | { t: 'roster'; characters: CharacterSummary[]; lastCharId: string | null; /** null = unlimited */ creationsLeft: number | null; /** 0 = unlimited */ creationsPerDay: number }
  | { t: 'error'; code: string; message: string }
  | { t: 'mapEnter'; map: MapDef; mobDefs: MobDef[]; itemDefs: ItemDef[]; youId: string; spawnX: number; spawnY: number }
  | { t: 'snapshot'; tick: number; time: number; players: PlayerSnap[]; mobs: MobSnap[]; projectiles: ProjectileSnap[]; summons: SummonSnap[]; zones: ZoneSnap[]; drops: DropSnap[] }
  | { t: 'damage'; events: DamageEvent[] }
  | { t: 'skillFx'; casterId: string; skillId: string; skill: Pick<SkillDef, 'id' | 'name' | 'visual' | 'components' | 'element' | 'kind'>; x: number; y: number; facing: -1 | 1; aimX: number; aimY: number;
      /** how this cast of an invented spell plays out, the same on every screen */ spell?: { seed: number; aimX: number; aimY: number; targetId?: string } }
  /** Spells the skills in the next message refer to by id. Each is sent to a connection once. */
  | { t: 'spells'; list: Spell[] }
  | { t: 'death'; entityId: string; killerId?: string }
  | { t: 'self'; character: CharacterState }                       // full private state refresh
  | { t: 'selfPatch'; patch: Partial<Pick<CharacterState, 'hp' | 'mp' | 'xp' | 'level' | 'glyph' | 'fatePoints' | 'rank' | 'inventory' | 'equipment' | 'wardrobe' | 'genome' | 'freeStatPoints' | 'stats' | 'derived' | 'hotbar' | 'skills' | 'job'>> }
  | { t: 'levelUp'; level: number; canAdvance: boolean }
  | { t: 'advancement'; job: JobInstance; newSkills: SkillDef[]; review: AdvancementReview }
  | { t: 'rankChange'; from: Rank; to: Rank; reason: string }
  | { t: 'chat'; channel: string; from: string; fromRank?: Rank; text: string; time: number; system?: boolean;
      /** sender is verified staff (badge; nobody can impersonate it) */ staff?: boolean;
      /** whisper recipient (display name) — set on both the sender's echo and the recipient's copy */ to?: string }
  | { t: 'notify'; kind: 'info' | 'success' | 'warning' | 'loot' | 'event' | 'rank'; text: string }
  | { t: 'worldEvent'; event: WorldEventSnap; phase: 'omen' | 'start' | 'end'; result?: string }
  | { t: 'npcDialog'; npcId: string; name: string; lines: string[]; shop?: { itemId: string; price: number }[]; quests?: QuestState[]; canAdvance?: boolean }
  | { t: 'party'; party: PartyState | null } | { t: 'partyInvite'; partyId: string; from: string }
  | { t: 'clan'; clan: ClanState | null } | { t: 'clanInvite'; clanId: string; clanName: string; from: string }
  | { t: 'tradeInvite'; tradeId: string; from: string }
  | { t: 'trade'; tradeId: string; you: { items: InventoryEntry[]; glyph: number; locked: boolean; confirmed: boolean }; them: { name: string; items: InventoryEntry[]; glyph: number; locked: boolean; confirmed: boolean }; status: 'open' | 'done' | 'cancelled' }
  | { t: 'duelInvite'; duelId: string; from: string } | { t: 'duel'; duelId: string;
      /** display names (shown to players) */ a: string; b: string; status: 'countdown' | 'fight' | 'done'; winner?: string;
      /** entity ids of the duelists / winner */ aId?: string; bId?: string; winnerId?: string }
  | { t: 'quests'; quests: QuestState[] }
  | { t: 'playerInfo'; id: string; name: string; genome: Pick<NameGenome, 'palette' | 'appearance' | 'elements' | 'archetype' | 'flags' | 'display'>; rank: Rank; rankPower: number; jobTitle: string; level: number; clan?: string }
  /** current looks of players on your map (dressed by their wardrobe); sent on map entry and whenever one changes */
  | { t: 'playerLooks'; looks: { name: string; appearance: NameGenome['appearance']; palette: NameGenome['palette'] }[] }
  | { t: 'stalls'; mapId: string; signs: StallSign[] }               // every shop standing on your map
  | { t: 'stallMine'; stall: MyStall | null }
  | { t: 'stall'; stall: StallView | null }                          // the counter you are looking at
  | { t: 'stallGood'; ownerId: string; goodId: string; good: StallGood | null; bought?: boolean }  // one good changed: a new amount or price, or gone
  | { t: 'stallHint'; itemId: string; price: number; lowest?: number; sold: number }
  | { t: 'market'; query: MarketQuery; rows: MarketRow[]; total: number; shops: number; /** you may buy from the board here */ here: boolean }
  | { t: 'pong'; ts: number; serverTime: number }
  | { t: 'transform'; entityId: string; visual: VisualBase | null }
  /** an S name was claimed: everyone online sees it. `ordinal` = how many S names the world has seen, this one included */
  | { t: 'herald'; name: string; rank: Rank; rankPower: number; concept: string; look: NameLook; ordinal: number; at: number }
  | { t: 'bonds'; bonds: BondView[] }
  /** two bonded names struck together (banner; the attack itself arrives as skillFx) */
  | { t: 'bondStrike'; aId: string; bId: string; a: string; b: string; title: string; strikeName: string; colors: [string, string]; x: number; y: number }
  | { t: 'rivalry'; state: RivalryState | null }
  | { t: 'court'; court: CourtState | null } | { t: 'courtInvite'; courtId: string; from: string };

export function encode(msg: C2S | S2C): string { return JSON.stringify(msg); }
export function decode<T = C2S | S2C>(raw: string): T { return JSON.parse(raw) as T; }
