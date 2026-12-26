// ============================================================================
// Adapter points to code owned by other teams. Everything here degrades
// gracefully: if a package is missing or throws while loading, a procedural
// fallback keeps the server playable. `adapters.status()` reports what is live.
// ============================================================================
import {
  RANK_SHOP_DISCOUNT,
  type AdvancementReview, type AiDirector, type DeedLedger, type DeedVector, type ForgeInput, type ForgeOutput,
  type ItemDef, type MapDef, type NameGenome, type NameValidation, type NpcDef, type Rank, type ReviewInput,
  type SkillDef, type SkillIdea,
} from '@fate/shared';
import type { GameSystem, KeyValueStore, SystemContext, SystemFactory } from '../system';
import { fnOf, srcUrl, tryImport, withTimeout } from './load';
import { fallbackAnalyzeName, fallbackOmen, fallbackValidateName } from './fallbackNames';
import { fallbackBasicAttack, fallbackDeedVector, fallbackForgeJob, fallbackReview } from './fallbackForge';
import { FALLBACK_ITEMS } from './fallbackItems';

type Log = (scope: string, ...args: unknown[]) => void;

export interface NameEngine {
  validateName(raw: string): NameValidation;
  analyzeName(display: string): NameGenome;
  analyzeNameWithAi(display: string, ai: AiDirector, timeoutMs: number): Promise<NameGenome>;
  omenFor(g: NameGenome): string;
  /** Re-dress a stored genome with the current look designer (visual layer only). Returns `g` itself when already current. Optional for test doubles. */
  restyleGenome?(g: NameGenome): NameGenome;
}

export interface SkillForge {
  forgeJob(input: ForgeInput, ideas?: SkillIdea[] | null): ForgeOutput;
  reviewAdvancement(input: ReviewInput): AdvancementReview;
  deedVectorFromLedger(ledger: DeedLedger): DeedVector;
  basicAttackFor(genome: NameGenome): SkillDef;
  /** Fill missing design-v2 style fields of a stored skill (no power change). Identity when unavailable. */
  restyleSkill(skill: SkillDef, genome: NameGenome): SkillDef;
  /** The title of a job, as the forge would write it now. */
  titleFor?(genome: NameGenome, jobIndex: number, rank: Rank, deeds?: DeedVector): string;
  /** Rebuild skills stored by an older forge; undefined when they are current. Optional for test doubles. */
  renewSkills?(genome: NameGenome, skills: SkillDef[], at: { rank: Rank; rankPower: number; level: number; jobIndex: number }): SkillDef[] | undefined;
}

export interface Shops {
  resolve(npc: NpcDef, map: MapDef | undefined, itemDef: (id: string) => ItemDef | undefined): { name: string; lines: string[]; items: ItemDef[]; rankReq?: Rank };
  buyPrice(item: ItemDef, rank: Rank): number;
  sellPrice(item: ItemDef): number;
}

export interface AdapterStatus { nameEngine: string; skillForge: string; items: string; shops: string; ai: string; systems: string[] }

export interface Adapters {
  names: NameEngine;
  forge: SkillForge;
  shops: Shops;
  items: ItemDef[];
  createAi(store: KeyValueStore): AiDirector;
  loadSystems(ctx: SystemContext): Promise<GameSystem[]>;
  status(): AdapterStatus;
}

const OFFLINE_AI: AiDirector = {
  online: false,
  judgeName: async () => null, ideateSkills: async () => null, directEvent: async () => null,
  writeQuest: async () => null, npcLine: async () => null, designLook: async () => null,
};

/** Load every external module once (call at startup). */
export async function loadAdapters(log: Log): Promise<Adapters> {
  const status: AdapterStatus = { nameEngine: 'fallback', skillForge: 'fallback', items: 'fallback', shops: 'fallback', ai: 'offline-stub', systems: [] };
  const warn = (...a: unknown[]) => log('adapters', ...a);

  // ---- name engine ------------------------------------------------------------
  const ne = await tryImport<Record<string, unknown>>(['@fate/name-engine'], warn);
  const neValidate = fnOf<(raw: string) => NameValidation>(ne.mod, 'validateName');
  const neAnalyze = fnOf<(d: string) => NameGenome>(ne.mod, 'analyzeName');
  const neAnalyzeAi = fnOf<(d: string, judge: (word: string) => Promise<unknown>) => Promise<NameGenome>>(ne.mod, 'analyzeNameWithAi');
  const neOmen = fnOf<(g: NameGenome) => string>(ne.mod, 'omenFor');
  const neDesign = fnOf<(g: NameGenome, design: unknown) => NameGenome>(ne.mod, 'applyDesign');
  const neRestyle = fnOf<(g: NameGenome) => NameGenome>(ne.mod, 'restyleGenome');
  if (neValidate && neAnalyze) status.nameEngine = neAnalyzeAi ? 'live+ai' : 'live';
  const analyzeName = (d: string): NameGenome => {
    if (neAnalyze) { try { return neAnalyze(d); } catch (e) { warn('analyzeName threw, using fallback', e); } }
    return fallbackAnalyzeName(d);
  };
  const names: NameEngine = {
    validateName: (raw) => {
      if (neValidate) { try { return neValidate(raw); } catch (e) { warn('validateName threw', e); } }
      return fallbackValidateName(raw);
    },
    analyzeName,
    analyzeNameWithAi: async (d, ai, timeoutMs) => {
      if (neAnalyzeAi && ai.online) {
        // The judge scores unknown words while the designer decides how every new name looks.
        const known = analyzeName(d);
        const [judged, design] = await Promise.all([
          withTimeout(neAnalyzeAi(d, (word) => ai.judgeName(word)), timeoutMs),
          ai.designLook ? withTimeout(ai.designLook(d, { concept: known.concept, tags: known.tags, archetype: known.archetype }), timeoutMs) : null,
        ]);
        const g = judged ?? known;
        if (design && neDesign) { try { return neDesign(g, design); } catch (e) { warn('applyDesign threw, keeping the offline look', e); } }
        return g;
      }
      return analyzeName(d);
    },
    omenFor: (g) => {
      if (neOmen) { try { return neOmen(g); } catch { /* fall through */ } }
      return fallbackOmen(g);
    },
    restyleGenome: (g) => {
      if (neRestyle) { try { return neRestyle(g); } catch (e) { warn('restyleGenome threw, keeping the stored look', e); } }
      return g;
    },
  };

  // ---- skill forge --------------------------------------------------------------
  const sf = await tryImport<Record<string, unknown>>(['@fate/skill-forge'], warn);
  const sfForge = fnOf<(i: ForgeInput, ideas?: SkillIdea[]) => ForgeOutput>(sf.mod, 'forgeJob');
  const sfReview = fnOf<(i: ReviewInput) => AdvancementReview>(sf.mod, 'reviewAdvancement');
  const sfDeeds = fnOf<(l: DeedLedger) => DeedVector>(sf.mod, 'deedVectorFromLedger');
  const sfBasic = fnOf<(g: NameGenome) => SkillDef>(sf.mod, 'basicAttackFor');
  const sfRestyle = fnOf<(s: SkillDef, g: NameGenome) => SkillDef>(sf.mod, 'restyleSkill');
  const sfTitle = fnOf<NonNullable<SkillForge['titleFor']>>(sf.mod, 'jobTitleFor');
  const sfRenew = fnOf<NonNullable<SkillForge['renewSkills']>>(sf.mod, 'renewSkills');
  if (sfForge) status.skillForge = [sfForge, sfReview, sfDeeds, sfBasic].every(Boolean) ? 'live' : 'partial';
  const forge: SkillForge = {
    forgeJob: (input, ideas) => {
      if (sfForge) { try { return sfForge(input, ideas ?? undefined); } catch (e) { warn('forgeJob threw, using fallback', e); } }
      return fallbackForgeJob(input, ideas);
    },
    reviewAdvancement: (input) => {
      if (sfReview) { try { return sfReview(input); } catch (e) { warn('reviewAdvancement threw', e); } }
      return fallbackReview(input);
    },
    deedVectorFromLedger: (l) => {
      if (sfDeeds) { try { return sfDeeds(l); } catch (e) { warn('deedVectorFromLedger threw', e); } }
      return fallbackDeedVector(l);
    },
    basicAttackFor: (g) => {
      if (sfBasic) { try { return sfBasic(g); } catch (e) { warn('basicAttackFor threw', e); } }
      return fallbackBasicAttack(g);
    },
    ...(sfTitle ? { titleFor: sfTitle } : {}),
    renewSkills: (g, skills, at) => {
      if (sfRenew) { try { return sfRenew(g, skills, at); } catch (e) { warn('renewSkills threw', e); } }
      return undefined;
    },
    restyleSkill: (s, g) => {
      if (sfRestyle) { try { return sfRestyle(s, g); } catch (e) { warn('restyleSkill threw', e); } }
      return s;
    },
  };

  // ---- items & shops (T4) -----------------------------------------------------
  let items: ItemDef[] = FALLBACK_ITEMS;
  const im = await tryImport<Record<string, unknown>>([srcUrl('content/items.ts')], warn);
  const liveItems = im.mod?.ITEMS ?? im.mod?.ITEM_DEFS ?? im.mod?.items;
  if (Array.isArray(liveItems) && liveItems.length > 0) {
    const byId = new Map<string, ItemDef>(FALLBACK_ITEMS.map((i) => [i.id, i]));
    for (const it of liveItems as ItemDef[]) if (it && typeof it.id === 'string') byId.set(it.id, it);
    items = [...byId.values()];
    status.items = 'live';
  }
  const sm = await tryImport<Record<string, unknown>>([srcUrl('content/shops.ts')], warn);
  const smResolve = fnOf<(npc: NpcDef, map?: MapDef) => { name: string; lines: string[]; items: ItemDef[]; rankReq?: Rank }>(sm.mod, 'resolveShop');
  const smBuy = fnOf<(i: ItemDef, r: Rank) => number>(sm.mod, 'shopBuyPrice');
  const smSell = fnOf<(i: ItemDef) => number>(sm.mod, 'shopSellPrice');
  if (smResolve) status.shops = 'live';
  const shops: Shops = {
    resolve: (npc, map, itemDef) => {
      if (smResolve) { try { return smResolve(npc, map); } catch (e) { warn('resolveShop threw', e); } }
      const list = (npc.shopItems ?? []).map(itemDef).filter((i): i is ItemDef => !!i);
      return { name: npc.name, lines: npc.lines, items: list };
    },
    buyPrice: (i, r) => smBuy ? smBuy(i, r) : Math.max(1, Math.round(i.price * (1 - RANK_SHOP_DISCOUNT[r]))),
    sellPrice: (i) => smSell ? smSell(i) : Math.floor(i.price * 0.25),
  };

  // ---- AI director (T5) -----------------------------------------------------------
  const aim = await tryImport<Record<string, unknown>>([srcUrl('ai/index.ts')], warn);
  const createAiDirector = fnOf<(opts?: Record<string, unknown>) => AiDirector>(aim.mod, 'createAiDirector');
  const kvFromStore = fnOf<(s: KeyValueStore) => unknown>(aim.mod, 'kvFromStore');
  const createAi = (store: KeyValueStore): AiDirector => {
    if (!createAiDirector) return OFFLINE_AI;
    try {
      const ai = createAiDirector({ log: (...a: unknown[]) => log('ai', ...a) });
      const attach = fnOf<(kv: unknown) => void>(ai, 'attachStorage');
      if (attach && kvFromStore) attach.call(ai, kvFromStore(store));
      const providers = (fnOf<() => { providers?: string[] }>(ai, 'stats')?.call(ai).providers ?? []).join(' -> ');
      status.ai = ai.online ? `online${providers ? ` (${providers})` : ''}` : 'procedural';
      return ai;
    } catch (e) {
      warn('createAiDirector threw, AI offline', e);
      return OFFLINE_AI;
    }
  };

  // ---- pluggable systems (T4, T5) ----------------------------------------------
  const loadSystems = async (ctx: SystemContext): Promise<GameSystem[]> => {
    const specs: [string, string][] = [
      ['systems/social/index.ts', 'createSocialSystem'],
      ['systems/events/index.ts', 'createEventsSystem'],
      ['systems/quests/index.ts', 'createQuestsSystem'],
      ['systems/legend/index.ts', 'createLegendSystem'],
    ];
    const out: GameSystem[] = [];
    for (const [path, factoryName] of specs) {
      const m = await tryImport<Record<string, unknown>>([srcUrl(path)], warn);
      const factory = fnOf<SystemFactory>(m.mod, factoryName);
      if (!factory) continue;
      try {
        const sys = factory(ctx);
        out.push(sys);
        status.systems.push(sys.name);
      } catch (e) {
        warn(`${factoryName} threw; system disabled`, e);
      }
    }
    return out;
  };

  return { names, forge, shops, items, createAi, loadSystems, status: () => ({ ...status, systems: [...status.systems] }) };
}
