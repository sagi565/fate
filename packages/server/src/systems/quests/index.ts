// ============================================================================
// Quests system.
//
//   createQuestsSystem(ctx): QuestsSystem
//
// Quest kinds (protocol QuestState.kind):
//   name    — tailored to what the name MEANS (AI writeQuest when online, else
//             tag motifs), one per 10-level band, from 'quest' NPCs
//   destiny — once per character at the 4th job: unique, personal, with the
//             "Shadow of <Name>" boss
//   hidden  — discovered by chance: night walks, near-death, storm weather
//   hunt    — legendary bosses that appear at random times; first kill is
//             announced server-wide and remembered forever
//   daily   — three per day per character from 'quest' NPCs
//   bounty  — the Bounty Board's wanted elites (spawned for you on arrival)
//   party   — parties whose names combine (Sun+Moon+Star, Fire+Water+Earth…)
//
// Rewards scale with level AND rank (strict hierarchy) and go through the
// core's grantXp/grantGlyph/grantFatePoints/giveItem. Turning in a quest bumps
// the deed ledger quest counters that feed the advancement review.
// ============================================================================
import type { C2S, MapDef, QuestContext, QuestDraft, QuestState, Rank } from '@fate/shared';
import { RANK_INDEX, RANK_STAT_BASE, Rng, xpToNext } from '@fate/shared';
import type { GameSystem, OnlinePlayer, SystemContext } from '../../core/system';
import { eventsFor } from '../events';
import { localMobs, mapLevel, mobCatalogue, pickMob } from '../events/mobs';
import { distinctCarriers, profileOf, type Family } from '../events/profile';
import {
  HUNT_EPITHETS, dailyBlueprint, destinyBlueprint, nameEcho, nameQuestBlueprint,
  type FieldPick, type ObjectiveSpec, type QuestBlueprint,
} from './motifs';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const COL = 'fate_quests';

type Kind = QuestState['kind'];

interface Objective extends ObjectiveSpec {
  have: number;
  /** mob instances that count for this objective (bounties, destiny shadows, hunts) */
  spawnedIds?: string[];
  /** spawn this when the player enters `mapId` */
  spawn?: { mobId: string; name: string; scale: number };
}

interface QuestRec {
  id: string;
  key: string;
  kind: Kind;
  title: string;
  description: string;
  objectives: Objective[];
  rewards: QuestState['rewards'];
  status: QuestState['status'];
  giverNpcId?: string;
  createdAt: number;
  expiresAt?: number;
  partyKey?: string;
  huntId?: string;
  titleReward?: string;
  failOnDeath?: boolean;
  ai?: boolean;
}

interface Book { quests: QuestRec[]; done: Record<string, number> }

interface Hunt { id: string; mapId: string; name: string; tag: string; mobIds: string[]; until: number }

export interface QuestsOptions {
  random?: () => number;
  /** first legendary hunt after [min,max] ms, then every [min,max] */
  huntEveryMs?: [number, number];
  huntLifetimeMs?: number;
}

export interface QuestsSystem extends GameSystem {
  questsOf(playerId: string): QuestState[];
  /** GM / debug: start a legendary hunt now (optionally on a given map). */
  startHunt(mapId?: string): string | null;
}

const REWARD: Record<Kind, { xp: number; glyph: number; fp: number }> = {
  daily: { xp: 0.1, glyph: 1, fp: 5 },
  name: { xp: 0.25, glyph: 2, fp: 15 },
  hidden: { xp: 0.2, glyph: 1.5, fp: 15 },
  bounty: { xp: 0.18, glyph: 2.5, fp: 12 },
  party: { xp: 0.25, glyph: 2, fp: 20 },
  hunt: { xp: 0.35, glyph: 4, fp: 40 },
  destiny: { xp: 1.2, glyph: 10, fp: 150 },
};
const HARD: Kind[] = ['destiny', 'hunt', 'bounty', 'hidden'];

const PARTY_TRIADS: { fams: Family[]; title: string; text: string }[] = [
  { fams: ['sun', 'moon', 'star'], title: 'Celestial Vow', text: 'Sun, Moon and Star walk together. The sky wants proof that the alignment is real.' },
  { fams: ['fire', 'water', 'earth'], title: 'Primal Accord', text: 'Fire, Water and Earth in one party: the old elements demand a show of unity.' },
  { fams: ['light', 'shadow'], title: 'Twilight Pact', text: 'Light and Shadow share a party. Prove the pact holds when the night bites.' },
  { fams: ['life', 'death'], title: 'The Balance', text: 'Life and Death fight side by side. The balance must be tested.' },
];

export function createQuestsSystem(ctx: SystemContext, options: QuestsOptions = {}): QuestsSystem {
  const rngBase = new Rng(`quests:${ctx.now()}`);
  const random = options.random ?? (() => rngBase.next());
  const huntEvery = options.huntEveryMs ?? [20 * MIN, 60 * MIN];
  const huntLife = options.huntLifetimeMs ?? 20 * MIN;

  const books = new Map<string, Book>();
  const drafts = new Map<string, QuestDraft>();
  const npcLines = new Map<string, string>();
  const recent = new Map<string, string[]>();
  const hunts = new Map<string, Hunt>();
  let nextHuntAt = ctx.now() + huntEvery[0] / 2 + random() * (huntEvery[1] - huntEvery[0]) / 2;
  let tickAcc = 0;
  let saveAcc = 0;
  let seq = 0;

  const log = (...a: unknown[]) => ctx.log('quests', ...a);
  const today = () => new Date(ctx.now()).toISOString().slice(0, 10);
  const note = (id: string, text: string, kind: 'info' | 'success' | 'warning' | 'loot' | 'event' = 'info') => ctx.send(id, { t: 'notify', kind, text });

  // ---- persistence -----------------------------------------------------------------

  function book(charId: string): Book {
    let b = books.get(charId);
    if (!b) {
      b = ctx.storage.get<Book>(COL, charId) ?? { quests: [], done: {} };
      books.set(charId, b);
    }
    return b;
  }
  const save = (charId: string) => ctx.storage.set(COL, charId, book(charId));

  function toState(q: QuestRec): QuestState {
    return {
      id: q.id, title: q.title, description: q.description, kind: q.kind, status: q.status, giverNpcId: q.giverNpcId,
      objectives: q.objectives.map((o) => ({ label: o.label, have: Math.min(o.need, Math.floor(o.have)), need: o.need })),
      rewards: q.rewards,
    };
  }

  function sendQuests(playerId: string): void {
    const quests = book(playerId).quests.filter((q) => q.status === 'active' || q.status === 'complete').map(toState);
    ctx.send(playerId, { t: 'quests', quests });
  }

  function remember(playerId: string, deed: string): void {
    const list = recent.get(playerId) ?? [];
    list.push(deed);
    recent.set(playerId, list.slice(-4));
  }

  // ---- the player's field ------------------------------------------------------------

  function fieldMaps(p: OnlinePlayer): MapDef[] {
    const lvl = p.char.level;
    return ctx.maps()
      .filter((m) => !m.town && m.pvp !== 'arena' && (!m.rankReq || RANK_INDEX[p.char.rank] >= RANK_INDEX[m.rankReq]))
      .filter((m) => localMobs(ctx, m).some((x) => !x.boss))
      .sort((a, b) => Math.abs(mapLevel(ctx, a) - lvl) - Math.abs(mapLevel(ctx, b) - lvl) || a.id.localeCompare(b.id))
      .slice(0, 4);
  }

  function pickField(p: OnlinePlayer, rng: Rng): FieldPick | null {
    const maps = fieldMaps(p);
    if (!maps.length) return null;
    const map = maps[rng.int(0, Math.min(1, maps.length - 1))];
    const mobs = localMobs(ctx, map).filter((m) => !m.boss);
    const mob = mobs[rng.int(0, mobs.length - 1)];
    const far = maps.find((m) => m !== map) ?? map;
    return { map, mob, far, count: (lo, hi) => rng.int(lo, hi) };
  }

  // ---- building quests ------------------------------------------------------------------

  function rewardsFor(kind: Kind, p: OnlinePlayer): QuestState['rewards'] {
    const r = REWARD[kind];
    const rankMult = RANK_STAT_BASE[p.char.rank];
    const lvl = p.char.level;
    return {
      xp: Math.round(xpToNext(lvl) * r.xp * rankMult),
      glyph: Math.round((60 + lvl * 15) * r.glyph * rankMult),
      fp: r.fp,
    };
  }

  function makeRec(kind: Kind, key: string, bp: QuestBlueprint, p: OnlinePlayer, extra: Partial<QuestRec> = {}): QuestRec {
    return {
      id: `q_${kind}_${ctx.now().toString(36)}${(++seq).toString(36)}`,
      key, kind, title: bp.title, description: bp.description,
      objectives: bp.objectives.map((o) => ({ ...o, have: 0 })),
      rewards: rewardsFor(kind, p), status: 'available', createdAt: ctx.now(), ...extra,
    };
  }

  /** Bind an AI draft to real ids. Unbindable objectives are dropped. */
  function blueprintFromDraft(d: QuestDraft): QuestBlueprint | null {
    const mobs = mobCatalogue(ctx);
    const objectives: ObjectiveSpec[] = [];
    for (const o of d.objectives) {
      if (o.kind === 'kill' || o.kind === 'collect') {
        const ids = mobs.filter((m) => m.name.toLowerCase() === o.target.toLowerCase()).map((m) => m.id);
        if (ids.length) objectives.push({ kind: o.kind, label: o.label, need: o.count, mobIds: ids });
      } else if (o.kind === 'visit' || o.kind === 'survive') {
        const map = ctx.maps().find((m) => m.name.toLowerCase() === o.target.toLowerCase());
        if (map) objectives.push({ kind: o.kind, label: o.label, need: o.kind === 'visit' ? 1 : o.count, mapId: map.id });
      }
    }
    return objectives.length ? { title: d.title, description: `${d.description} ${d.rewardFlavor}`.trim(), objectives } : null;
  }

  function questContext(p: OnlinePlayer, kind: QuestContext['kind']): QuestContext {
    const maps = fieldMaps(p);
    const mobNames = [...new Set(maps.flatMap((m) => localMobs(ctx, m).filter((x) => !x.boss).map((x) => x.name)))];
    const g = p.char.genome;
    return {
      playerName: p.name, concept: g.concept, tags: g.tags, rank: p.char.rank, level: p.char.level,
      jobTitle: p.char.job.title, kind, mapNames: maps.map((m) => m.name), mobNames,
    };
  }

  const draftKey = (p: OnlinePlayer, kind: string) => `${p.id}:${kind}:${kind === 'name' ? Math.floor(p.char.level / 10) : kind === 'hidden' ? today() : ''}`;

  /** Ask the Director in the background; the result is used the next time a quest is offered. */
  function prewarm(p: OnlinePlayer, kind: QuestContext['kind']): void {
    if (!ctx.ai.online) return;
    const key = draftKey(p, kind);
    if (drafts.has(key)) return;
    ctx.ai.writeQuest(questContext(p, kind)).then((d) => {
      if (!d) return;
      drafts.set(key, d);
      upgradeOffer(p.id, kind, d);
    }).catch(() => undefined);
  }

  /** A procedural offer the player has not accepted yet is rewritten by the AI's version. */
  function upgradeOffer(playerId: string, kind: string, d: QuestDraft): void {
    const b = book(playerId);
    const q = b.quests.find((x) => x.kind === kind && x.status === 'available' && !x.ai);
    const bp = q && blueprintFromDraft(d);
    if (!q || !bp) return;
    q.title = bp.title; q.description = bp.description; q.objectives = bp.objectives.map((o) => ({ ...o, have: 0 })); q.ai = true;
    save(playerId);
  }

  function nameQuest(p: OnlinePlayer, giver: string): QuestRec | null {
    const band = Math.floor(p.char.level / 10);
    const key = `name:${band}`;
    const rng = new Rng(`${p.char.genome.seed}:${key}`);
    const d = drafts.get(draftKey(p, 'name'));
    const bp = (d && blueprintFromDraft(d)) || (() => { const f = pickField(p, rng); return f && nameQuestBlueprint(profileOf(p), p.char.genome, f, rng); })();
    return bp ? makeRec('name', key, bp, p, { giverNpcId: giver, ai: !!d }) : null;
  }

  function destinyQuest(p: OnlinePlayer, giver: string): QuestRec | null {
    const rng = new Rng(`${p.char.genome.seed}:destiny`);
    const f = pickField(p, rng);
    if (!f) return null;
    const bp = destinyBlueprint(p.char.genome, p.char.rank, f);
    const d = drafts.get(draftKey(p, 'destiny'));
    const ai = d && blueprintFromDraft(d);
    if (ai) { bp.title = ai.title; bp.description = ai.description; bp.objectives = [...ai.objectives.slice(0, 2), bp.objectives[1]]; }
    const boss = pickMob(ctx, f.map, { boss: true, elements: p.char.genome.elements }) ?? f.mob;
    const rec = makeRec('destiny', 'destiny', bp, p, { giverNpcId: giver, titleReward: `${p.name} the Fated`, ai: !!ai });
    const shadow = rec.objectives.find((o) => o.boss);
    if (shadow) shadow.spawn = { mobId: boss.id, name: `Shadow of ${p.name}`, scale: 2.6 };
    return rec;
  }

  function partyQuest(p: OnlinePlayer, giver: string): QuestRec | null {
    if (!p.char.partyId) return null;
    const mates = ctx.playersOnMap(p.mapId).filter((x) => x.char.partyId === p.char.partyId);
    const profiles = mates.map(profileOf);
    for (const t of PARTY_TRIADS) {
      const carriers = distinctCarriers(profiles, t.fams);
      if (!carriers) continue;
      const partyKey = `party:${t.title}:${carriers.map((c) => c.id).sort().join('+')}`;
      const rng = new Rng(partyKey);
      const f = pickField(p, rng);
      if (!f) return null;
      const d = drafts.get(draftKey(p, 'party'));
      const bp: QuestBlueprint = (d && blueprintFromDraft(d)) || {
        title: t.title,
        description: `${t.text} ${carriers.map((c) => c.name).join(', ')}: fight as one in ${f.map.name}.`,
        objectives: [
          { kind: 'visit', label: `Gather in ${f.map.name}`, need: 1, mapId: f.map.id },
          { kind: 'kill', label: `Defeat ${f.mob.name}s together`, need: f.count(25, 40), mobIds: [f.mob.id] },
        ],
      };
      return makeRec('party', partyKey, bp, p, { giverNpcId: giver, partyKey, titleReward: t.title, ai: !!d });
    }
    return null;
  }

  function dailies(p: OnlinePlayer, giver: string): QuestRec[] {
    const out: QuestRec[] = [];
    for (let i = 0; i < 3; i++) {
      const key = `daily:${today()}:${i}`;
      const rng = new Rng(`${p.id}:${key}`);
      const f = pickField(p, rng);
      if (f) out.push(makeRec('daily', key, dailyBlueprint(i, f), p, { giverNpcId: giver, expiresAt: Date.parse(today()) + DAY }));
    }
    return out;
  }

  function bounties(p: OnlinePlayer, giver: string): QuestRec[] {
    const out: QuestRec[] = [];
    for (let i = 0; i < 3; i++) {
      const key = `bounty:${today()}:${i}`;
      const rng = new Rng(`${p.id}:${key}`);
      const f = pickField(p, rng);
      if (!f) continue;
      const epithet = rng.pick(HUNT_EPITHETS[f.map.biome] ?? ['the Notorious']);
      const name = `${f.mob.name} ${epithet.startsWith('the') ? epithet : `"${epithet}"`}`;
      const reward = 1 + i * 0.4;
      const rec = makeRec('bounty', key, {
        title: `Wanted: ${name}`,
        description: `The Bounty Board offers good Glyph for ${name}, last seen in ${f.map.name}. It shows itself only to the one holding the warrant.`,
        objectives: [{ kind: 'kill', label: `Defeat ${name}`, need: 1, mapId: f.map.id }],
      }, p, { giverNpcId: giver, expiresAt: Date.parse(today()) + DAY });
      rec.rewards = { ...rec.rewards, glyph: Math.round(rec.rewards.glyph * reward), xp: Math.round(rec.rewards.xp * reward) };
      rec.objectives[0].spawn = { mobId: f.mob.id, name, scale: 1.6 + i * 0.3 };
      out.push(rec);
    }
    return out;
  }

  /** Offer a quest unless the same key is active or already done. */
  function canOffer(b: Book, key: string): boolean {
    return !b.done[key] && !b.quests.some((q) => q.key === key && q.status !== 'available');
  }

  function offersFor(p: OnlinePlayer, npcId: string, role: string): QuestRec[] {
    const b = book(p.id);
    const fresh: (QuestRec | null)[] = [];
    if (role === 'bounty') fresh.push(...bounties(p, npcId));
    else {
      if (p.char.job.index >= 4 && canOffer(b, 'destiny')) fresh.push(destinyQuest(p, npcId));
      fresh.push(nameQuest(p, npcId), partyQuest(p, npcId), ...dailies(p, npcId));
    }
    // replace this NPC's stale offers with the fresh ones
    b.quests = b.quests.filter((q) => !(q.status === 'available' && q.giverNpcId === npcId));
    const offers = fresh.filter((q): q is QuestRec => !!q && canOffer(b, q.key));
    b.quests.push(...offers);
    save(p.id);
    return offers;
  }

  // ---- progress ---------------------------------------------------------------------------

  function complete(p: OnlinePlayer, q: QuestRec): void {
    q.status = 'complete';
    note(p.id, `Quest complete: ${q.title}${q.giverNpcId ? ' — return to turn it in.' : ''}`, 'success');
    if (!q.giverNpcId) turnIn(p, q);
  }

  function progress(p: OnlinePlayer, q: QuestRec, o: Objective, amount: number): void {
    if (q.status !== 'active' || o.have >= o.need) return;
    o.have = Math.min(o.need, o.have + amount);
    if (q.objectives.every((x) => x.have >= x.need)) complete(p, q);
  }

  function turnIn(p: OnlinePlayer, q: QuestRec): void {
    if (q.status !== 'complete') return;
    const b = book(p.id);
    q.status = 'turnedIn';
    b.done[q.key] = ctx.now();
    b.quests = b.quests.filter((x) => x !== q);
    ctx.grantXp(p.id, q.rewards.xp, `quest:${q.kind}`);
    ctx.grantGlyph(p.id, q.rewards.glyph, `quest:${q.kind}`);
    if (q.rewards.fp) ctx.grantFatePoints(p.id, q.rewards.fp, `quest:${q.kind}`);
    for (const id of q.rewards.itemIds ?? []) if (ctx.itemDef(id)) ctx.giveItem(p.id, id, 1);
    if (q.titleReward && !p.char.titles.includes(q.titleReward)) p.char.titles.push(q.titleReward);
    // feed the advancement review (deed ledger)
    const l = p.char.ledger;
    l.questsDone++;
    l.sinceAdvance.questsDone++;
    if (HARD.includes(q.kind)) { l.hardQuestsDone++; l.sinceAdvance.hardQuestsDone++; }
    remember(p.id, `completed "${q.title}"`);
    note(p.id, `${q.title} turned in: +${q.rewards.xp} XP · +${q.rewards.glyph} Glyph${q.rewards.fp ? ` · +${q.rewards.fp} Fate` : ''}${q.titleReward ? ` · title "${q.titleReward}"` : ''}`, 'success');
    save(p.id);
    ctx.pushSelf(p.id);
    sendQuests(p.id);
  }

  function activeOf(p: OnlinePlayer): QuestRec[] {
    return book(p.id).quests.filter((q) => q.status === 'active');
  }

  /** Spawn quest-owned mobs (bounties, destiny shadows) when their owner is on the map. */
  function spawnFor(p: OnlinePlayer): void {
    for (const q of activeOf(p)) {
      for (const o of q.objectives) {
        if (!o.spawn || o.mapId !== p.mapId || o.have >= o.need || o.spawnedIds?.length) continue;
        const map = ctx.map(p.mapId);
        if (!map) continue;
        const ids = ctx.spawnMobs(p.mapId, o.spawn.mobId, 1, Math.max(0, Math.min(map.width - 200, p.x + 220)), 160, {
          boss: true, tag: `quest:${q.id}`, scale: o.spawn.scale, nameOverride: o.spawn.name,
        });
        o.spawnedIds = ids;
        if (ids.length) note(p.id, `${o.spawn.name} appears!`, 'warning');
      }
    }
  }

  function arrive(p: OnlinePlayer): void {
    let changed = false;
    for (const q of activeOf(p)) {
      for (const o of q.objectives) {
        if (o.kind === 'visit' && o.mapId === p.mapId && o.have < 1) { progress(p, q, o, 1); changed = true; }
      }
    }
    spawnFor(p);
    joinHuntOn(p);
    if (changed) { save(p.id); sendQuests(p.id); }
  }

  function discoverHidden(p: OnlinePlayer, key: string, bp: QuestBlueprint, extra: Partial<QuestRec> = {}): void {
    const b = book(p.id);
    if (!canOffer(b, key) || b.quests.some((q) => q.key === key)) return;
    const d = drafts.get(draftKey(p, 'hidden'));
    const rec = makeRec('hidden', key, d ? { ...bp, title: d.title, description: d.description } : bp, p, extra);
    rec.status = 'active';
    b.quests.push(rec);
    save(p.id);
    note(p.id, `Hidden quest discovered: ${rec.title}`, 'event');
    sendQuests(p.id);
  }

  function checkHidden(p: OnlinePlayer): void {
    const map = ctx.map(p.mapId);
    if (!map || map.town) return;
    const now = new Date(ctx.now());
    const hour = now.getUTCHours();
    if (hour < 5) {
      const dawn = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 5);
      discoverHidden(p, `hidden:night:${today()}`, {
        title: 'Night Walker',
        description: `The world is asleep, but ${p.name} is not. Hunt until dawn; the night pays those who keep it company.`,
        objectives: [{ kind: 'kill', label: 'Defeat monsters before dawn', need: 15, anyMob: true }],
      }, { expiresAt: dawn });
    }
    const ev = eventsFor(ctx)?.active(p.mapId);
    if (ev && ev.weather && ['storm', 'eclipse', 'steam', 'ash'].includes(ev.weather)) {
      discoverHidden(p, `hidden:storm:${ev.id}`, {
        title: 'Eye of the Storm',
        description: `${ev.title} rages over ${map.name}. Some names grow stronger in bad weather. Prove yours does.`,
        objectives: [{ kind: 'kill', label: `Defeat monsters during ${ev.title}`, need: 12, anyMob: true, mapId: p.mapId }],
      }, { expiresAt: ev.endsAt });
    }
  }

  // ---- legendary hunts ----------------------------------------------------------------------

  function startHunt(forcedMap?: string): string | null {
    const candidates = ctx.maps().filter((m) => !m.town && m.pvp !== 'arena' && (forcedMap ? m.id === forcedMap : ctx.playersOnMap(m.id).length > 0));
    if (!candidates.length) return null;
    // the strongest present name draws the legend
    const strength = (m: MapDef) => Math.max(0, ...ctx.playersOnMap(m.id).map((p) => RANK_INDEX[p.char.rank] * 100 + p.char.genome.rankPower));
    const map = candidates
      .map((m) => ({ m, s: strength(m), r: random() }))
      .sort((a, b) => b.s - a.s || a.r - b.r)[0].m;
    if ([...hunts.values()].some((h) => h.mapId === map.id)) return null;
    const def = pickMob(ctx, map, { boss: true }) ?? pickMob(ctx, map, {});
    if (!def) return null;
    const epithet = (HUNT_EPITHETS[map.biome] ?? ['the Legendary'])[Math.floor(random() * (HUNT_EPITHETS[map.biome]?.length ?? 1))];
    const name = epithet.startsWith('the') ? `${def.name} ${epithet}` : `${epithet}, Legendary ${def.name}`;
    const id = `hunt_${ctx.now().toString(36)}${(++seq).toString(36)}`;
    const tag = `hunt:${id}`;
    const width = Math.min(600, map.width);
    const mobIds = ctx.spawnMobs(map.id, def.id, 1, Math.floor(random() * Math.max(1, map.width - width)), width, { boss: true, tag, scale: 2.8, nameOverride: name });
    if (!mobIds.length) return null;
    hunts.set(id, { id, mapId: map.id, name, tag, mobIds, until: ctx.now() + huntLife });
    ctx.broadcastAll({ t: 'notify', kind: 'event', text: `A legend stirs: ${name} has appeared in ${map.name}!` });
    ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `Legendary Hunt — ${name} prowls ${map.name}. The first to slay it will be remembered.`, time: ctx.now(), system: true });
    for (const p of ctx.playersOnMap(map.id)) joinHuntOn(p);
    log('hunt', map.id, name);
    return id;
  }

  function joinHuntOn(p: OnlinePlayer): void {
    for (const h of hunts.values()) {
      if (h.mapId !== p.mapId) continue;
      const b = book(p.id);
      const key = `hunt:${h.id}`;
      if (b.quests.some((q) => q.key === key) || b.done[key]) continue;
      const rec = makeRec('hunt', key, {
        title: `Legendary Hunt: ${h.name}`,
        description: `${h.name} walks ${ctx.map(h.mapId)?.name ?? 'these lands'}. Legends do not wait; strike before it vanishes.`,
        objectives: [{ kind: 'kill', label: `Slay ${h.name}`, need: 1 }],
      }, p, { huntId: h.id, expiresAt: h.until });
      rec.objectives[0].spawnedIds = h.mobIds;
      rec.status = 'active';
      b.quests.push(rec);
      save(p.id);
      sendQuests(p.id);
    }
  }

  function endHunt(h: Hunt, slayer?: OnlinePlayer): void {
    hunts.delete(h.id);
    ctx.despawnTagged(h.mapId, h.tag);
    if (slayer) {
      const first = eventsFor(ctx)?.chronicle.claimFirst(`hunt:${h.name}`, slayer.name, ctx.now()) ?? true;
      const text = first
        ? `${slayer.name} is the FIRST to slay ${h.name}! The Chronicle will never forget.`
        : `${slayer.name} has slain ${h.name}.`;
      ctx.broadcastAll({ t: 'notify', kind: 'event', text });
      ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text, time: ctx.now(), system: true });
      if (first && !slayer.char.titles.includes(`Firstblood: ${h.name}`)) {
        slayer.char.titles.push(`Firstblood: ${h.name}`);
        ctx.pushSelf(slayer.id);
      }
      remember(slayer.id, `slew ${h.name}`);
    }
    // the slayer's party on the map shares the hunt; everyone else's quest fades
    for (const p of ctx.players()) {
      const b = book(p.id);
      const q = b.quests.find((x) => x.huntId === h.id && x.status === 'active');
      if (!q) continue;
      const shares = slayer && (p.id === slayer.id || (!!slayer.char.partyId && p.char.partyId === slayer.char.partyId && p.mapId === h.mapId));
      if (shares) { for (const o of q.objectives) o.have = o.need; complete(p, q); }
      else { b.quests = b.quests.filter((x) => x !== q); note(p.id, `The hunt for ${h.name} is over.`); save(p.id); sendQuests(p.id); }
    }
  }

  // ---- system hooks ----------------------------------------------------------------------------

  function onKillFor(p: OnlinePlayer, victim: { kind: 'mob' | 'player'; id: string; mobId?: string; boss?: boolean; mapId: string }, direct: boolean): boolean {
    let changed = false;
    for (const q of activeOf(p)) {
      if (!direct && q.kind !== 'party') continue;
      for (const o of q.objectives) {
        if (o.kind !== 'kill' && o.kind !== 'collect') continue;
        if (o.have >= o.need || victim.kind !== 'mob') continue;
        if (o.mapId && o.mapId !== victim.mapId) continue;
        const hit = o.spawnedIds?.length
          ? o.spawnedIds.includes(victim.id)
          : (o.anyMob || (o.mobIds?.includes(victim.mobId ?? '') ?? false) || (o.boss && victim.boss && !o.spawn));
        if (!hit) continue;
        if (o.kind === 'collect' && random() > 0.6) continue;
        progress(p, q, o, 1);
        changed = true;
      }
    }
    return changed;
  }

  const system: QuestsSystem = {
    name: 'quests',
    handles: ['questAccept', 'questTurnIn'],

    onMessage(p, msg: C2S) {
      if (msg.t === 'questAccept') {
        const q = book(p.id).quests.find((x) => x.id === msg.questId);
        const b = book(p.id);
        if (!q || q.status !== 'available') { ctx.send(p.id, { t: 'error', code: 'quest', message: 'That quest is no longer offered.' }); return; }
        if (b.done[q.key] || b.quests.some((x) => x !== q && x.key === q.key && x.status !== 'available')) {
          b.quests = b.quests.filter((x) => x !== q);
          ctx.send(p.id, { t: 'error', code: 'quest', message: 'You already took that quest.' });
          return;
        }
        b.quests = b.quests.filter((x) => x === q || x.key !== q.key); // drop duplicate offers from other givers
        q.status = 'active';
        note(p.id, `Quest accepted: ${q.title}`, 'info');
        save(p.id);
        arrive(p); // visits that are already satisfied, quest spawns on this map
        sendQuests(p.id);
      } else if (msg.t === 'questTurnIn') {
        const q = book(p.id).quests.find((x) => x.id === msg.questId);
        if (!q || q.status !== 'complete') { ctx.send(p.id, { t: 'error', code: 'quest', message: 'That quest is not complete yet.' }); return; }
        turnIn(p, q);
      }
    },

    onPlayerJoin(p) {
      const b = book(p.id);
      const now = ctx.now();
      b.quests = b.quests.filter((q) => !q.expiresAt || q.expiresAt > now || q.status === 'complete');
      for (const q of b.quests) for (const o of q.objectives) if (o.spawn) o.spawnedIds = undefined; // mobs do not survive restarts
      save(p.id);
      sendQuests(p.id);
      prewarm(p, 'name');
      prewarm(p, 'hidden');
      if (p.char.job.index >= 4 && !b.done.destiny) prewarm(p, 'destiny');
      arrive(p);
    },

    onPlayerLeave(p) {
      save(p.id);
      books.delete(p.id);
      recent.delete(p.id);
    },

    onMapChange(p) { arrive(p); },

    onLevelUp(playerId, level) {
      const p = ctx.playerById(playerId);
      if (!p) return;
      for (const q of activeOf(p)) for (const o of q.objectives) if (o.kind === 'level') progress(p, q, o, Math.max(0, level - o.have));
      if (level % 10 === 0) { prewarm(p, 'name'); note(p.id, 'New name quests may be waiting with the quest givers.', 'info'); }
      if (p.char.job.index >= 4 && !book(p.id).done.destiny) {
        prewarm(p, 'destiny');
        if (!book(p.id).quests.some((q) => q.key === 'destiny')) note(p.id, 'Your Destiny Quest awaits. Speak to a quest giver.', 'event');
      }
      save(p.id);
      sendQuests(p.id);
    },

    onKill(killerId, victim) {
      const killer = ctx.playerById(killerId);
      if (!killer) return;
      // legendary hunts
      for (const h of [...hunts.values()]) if (victim.kind === 'mob' && h.mobIds.includes(victim.id)) endHunt(h, killer);
      const touched = new Set<string>();
      if (onKillFor(killer, victim, true)) touched.add(killer.id);
      // party quests progress for every party member on the same map
      if (killer.char.partyId) {
        for (const mate of ctx.playersOnMap(victim.mapId)) {
          if (mate.id !== killer.id && mate.char.partyId === killer.char.partyId && onKillFor(mate, victim, false)) touched.add(mate.id);
        }
      }
      // near death: a hidden quest finds those who refuse to fall
      if (victim.kind === 'mob' && killer.char.hp > 0 && killer.char.hp <= killer.char.derived.maxHp * 0.15) {
        discoverHidden(killer, `hidden:lastbreath:${today()}`, {
          title: 'Last Breath',
          description: `${killer.name} should have fallen. They did not. Keep fighting without falling and the world will take note.`,
          objectives: [{ kind: 'kill', label: 'Defeat monsters without dying', need: 8, anyMob: true }],
        }, { failOnDeath: true });
      }
      for (const id of touched) { save(id); sendQuests(id); }
    },

    onDeath(playerId) {
      const p = ctx.playerById(playerId);
      if (!p) return;
      const b = book(playerId);
      let changed = false;
      for (const q of [...b.quests]) {
        if (q.status !== 'active') continue;
        if (q.failOnDeath) { b.quests = b.quests.filter((x) => x !== q); note(playerId, `${q.title} failed.`, 'warning'); changed = true; continue; }
        for (const o of q.objectives) if (o.kind === 'survive' && o.have < o.need && o.have > 0) { o.have = 0; changed = true; }
      }
      if (changed) { save(playerId); sendQuests(playerId); }
    },

    onTick(dtMs) {
      const now = ctx.now();
      // survive objectives accumulate time on their map
      for (const p of ctx.players()) {
        for (const q of activeOf(p)) {
          for (const o of q.objectives) {
            if (o.kind !== 'survive' || o.have >= o.need || (o.mapId && o.mapId !== p.mapId) || p.char.hp <= 0) continue;
            const before = Math.floor(o.have);
            progress(p, q, o, dtMs / 1000);
            if (Math.floor(o.have) !== before && Math.floor(o.have) % 10 === 0) sendQuests(p.id);
          }
        }
      }
      tickAcc += dtMs;
      saveAcc += dtMs;
      if (saveAcc >= 5000) { saveAcc = 0; for (const id of books.keys()) save(id); }
      if (tickAcc < 15_000) return;
      tickAcc = 0;
      for (const p of ctx.players()) {
        checkHidden(p);
        const b = book(p.id);
        const expired = b.quests.filter((q) => q.status === 'active' && q.expiresAt && q.expiresAt <= now);
        if (expired.length) {
          b.quests = b.quests.filter((q) => !expired.includes(q));
          for (const q of expired) note(p.id, `${q.title} has faded.`, 'warning');
          save(p.id);
          sendQuests(p.id);
        }
      }
      for (const h of [...hunts.values()]) {
        if (h.until <= now) {
          endHunt(h);
          ctx.broadcastAll({ t: 'notify', kind: 'event', text: `${h.name} vanished before anyone could claim it.` });
        }
      }
      if (now >= nextHuntAt) {
        nextHuntAt = now + huntEvery[0] + random() * (huntEvery[1] - huntEvery[0]);
        startHunt();
      }
    },

    onNpcInteract(p, npcId) {
      const npc = ctx.map(p.mapId)?.npcs.find((n) => n.id === npcId);
      if (!npc) return;
      // talk objectives
      for (const q of activeOf(p)) for (const o of q.objectives) if (o.kind === 'talk' && o.npcId === npcId) progress(p, q, o, 1);

      const lineKey = `${npcId}:${p.id}`;
      const line = npcLines.get(lineKey) ?? nameEcho(profileOf(p), p.char.rank, new Rng(`${p.char.genome.seed}:${npcId}:${today()}`));
      if (ctx.ai.online) {
        ctx.ai.npcLine({
          npcName: npc.name, npcRole: npc.role, playerName: p.name, rank: p.char.rank, concept: p.char.genome.concept,
          recent: recent.get(p.id) ?? [],
        }).then((l) => { if (l) npcLines.set(lineKey, l); }).catch(() => undefined);
      }

      if (npc.role !== 'quest' && npc.role !== 'bounty') return { lines: [line] };
      const offers = offersFor(p, npcId, npc.role);
      if (npc.role === 'quest') { prewarm(p, 'name'); if (p.char.partyId) prewarm(p, 'party'); }
      const ready = book(p.id).quests.filter((q) => q.status === 'complete' && (!q.giverNpcId || q.giverNpcId === npcId || npc.role === 'quest'));
      return { quests: [...ready, ...offers].map(toState), lines: [line] };
    },

    questsOf: (playerId) => book(playerId).quests.map(toState),
    startHunt,
  };
  return system;
}

/** Rank-scaled reward preview (exported for UI/tests). */
export function questRewardPreview(kind: Kind, level: number, rank: Rank): { xp: number; glyph: number; fp: number } {
  const r = REWARD[kind];
  const m = RANK_STAT_BASE[rank];
  return { xp: Math.round(xpToNext(level) * r.xp * m), glyph: Math.round((60 + level * 15) * r.glyph * m), fp: r.fp };
}


