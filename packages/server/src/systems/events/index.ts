// ============================================================================
// Events system — the Resonance Engine + live event runtime + world memory.
//
//   createEventsSystem(ctx): EventsSystem
//
// Every 10s, per map, the engine scores combinations of online names (spec s5
// §1-3): tag families (light/shadow, fire/ice…), rival icons, kinship, element
// fusion, triads, acrostic parties, mirror names, solo Sovereign omens and the
// calendar. Events belong to the strong: protagonists are A/S (local events
// need at least one A or two B+); everyone else on the map joins as the crowd.
// A qualifying combination must dwell (90s), then enters an uncertainty window
// (30s-8min) before the dice roll, so nobody can time it. Cooldowns per player
// and tier, world caps per tier, weekly diminishing returns per protagonist set,
// a novelty bonus for unseen combos and sanctuary towns keep it fair.
//
// When the AI Director is online it is asked about every event about to fire
// (it may re-skin the template, retitle it, choose weather and monsters, or veto
// it), and it periodically gets a free "pulse" to invent new events from the
// names on a map. All AI output is clamped onto the same primitives: waves,
// bosses, arenas, weather/sky, objectives and tier-capped rewards.
// ============================================================================
import type {
  EventContext, EventDecision, MapDef, Rank, S2C, WorldEventSnap,
} from '@fate/shared';
import { RANK_STAT_BASE, Rng, hash32, xpToNext } from '@fate/shared';
import type { GameSystem, OnlinePlayer, SystemContext } from '../../core/system';
import { Chronicle, diminishing, type ChronicleEntry, type Decree, type Landmark } from './chronicle';
import { pickMob, queryFromConcept } from './mobs';
import { atLeast, has, profileOf, rankWeight, type Profile } from './profile';
import {
  AI_VISION_ID, TEMPLATES, TIERS, comboKey, templateById, tierMult,
  type EventPlan, type EventTemplate, type Group, type Match, type Tier, type WaveSpec,
} from './templates';

export { TEMPLATES } from './templates';
export type { EventTemplate, EventPlan, Match, Tier } from './templates';
export { Chronicle } from './chronicle';
export type { ChronicleEntry, Landmark, Decree } from './chronicle';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export interface EventsOptions {
  random?: () => number;
  scanIntervalMs?: number;
  dwellMs?: number;
  delayMs?: [number, number];
  omenMs?: number;
  aiPulseMs?: number;
  cooldownMs?: Partial<Record<Tier, number>>;
}

const DEFAULTS = {
  scanIntervalMs: 10_000,
  dwellMs: 90_000,
  delayMs: [30_000, 8 * MIN] as [number, number],
  omenMs: 20_000,
  aiPulseMs: 5 * MIN,
  cooldownMs: { local: 2 * HOUR, regional: 12 * HOUR, global: 72 * HOUR, mythic: 30 * DAY } as Record<Tier, number>,
};

/** World caps per tier: max events within a window. */
const CAPS: Record<Tier, { n: number; windowMs: number }[]> = {
  local: [{ n: 40, windowMs: HOUR }],
  regional: [{ n: 6, windowMs: HOUR }],
  global: [{ n: 1, windowMs: 6 * HOUR }, { n: 3, windowMs: 7 * DAY }],
  mythic: [{ n: 1, windowMs: 30 * DAY }],
};

const XP_FRAC: Record<Tier, number> = { local: 0.05, regional: 0.09, global: 0.14, mythic: 0.22 };
const FP_REWARD: Record<Tier, number> = { local: 10, regional: 30, global: 80, mythic: 200 };

interface Run {
  id: string;
  templateId: string;
  plan: EventPlan;
  tier: Tier;
  map: MapDef;
  triggers: Profile[];
  snap: WorldEventSnap;
  phase: 'omen' | 'live' | 'duel' | 'done';
  tag: string;
  waveIdx: number;
  nextWaveAt: number;
  alive: Set<string>;
  kills: Map<string, number>;
  eventKills: number;
  /** mobs actually spawned (a map without matching mobs degrades to "survive") */
  spawned: number;
  risen: number;
  rewardFactor: number;
  duel?: { a: string; b: string; until: number; winner?: string };
}

interface Pending {
  template: EventTemplate;
  match: Match;
  fireAt: number;
  chance: number;
  key: string;
}

interface Candidate { template: EventTemplate; match: Match; score: number; chance: number; key: string; dim: number }

export interface EventsSystem extends GameSystem {
  readonly chronicle: Chronicle;
  active(mapId: string): WorldEventSnap | undefined;
  landmarks(mapId: string): Landmark[];
  /** XP multiplier currently applied to kills on a map (events, decrees). */
  xpMultiplier(mapId: string): number;
  pending(): { mapId: string; templateId: string; fireAt: number }[];
  /** GM / debug: start a template right now (skips dwell, chance, cooldowns). */
  force(templateId: string, mapId: string): boolean;
}

const runtimes = new WeakMap<SystemContext, EventsSystem>();
/** Lets sibling systems (quests) read live events for a context. */
export function eventsFor(ctx: SystemContext): EventsSystem | undefined {
  return runtimes.get(ctx);
}

export function createEventsSystem(ctx: SystemContext, options: EventsOptions = {}): EventsSystem {
  const opt = { ...DEFAULTS, ...options, cooldownMs: { ...DEFAULTS.cooldownMs, ...options.cooldownMs } };
  const rng = new Rng(`events:${ctx.now()}`);
  const random = options.random ?? (() => rng.next());
  const chronicle = new Chronicle(ctx.storage);

  const runs = new Map<string, Run>();
  const pendings = new Map<string, Pending>();
  const dwell = new Map<string, number>();
  const fizzled = new Map<string, number>();
  const aiBusy = new Set<string>();
  const lastPulse = new Map<string, number>();
  let scanAcc = 0;
  let seq = 0;

  const log = (...a: unknown[]) => ctx.log('events', ...a);
  const between = (lo: number, hi: number) => lo + (hi - lo) * random();

  // ---- scope & messaging -------------------------------------------------------

  function scopeMaps(tier: Tier, map: MapDef): string[] {
    if (tier === 'local') return [map.id];
    if (tier === 'regional') return ctx.maps().filter((m) => m.id === map.id || m.biome === map.biome).map((m) => m.id);
    return ctx.maps().map((m) => m.id);
  }

  function announce(tier: Tier, map: MapDef, msg: S2C): void {
    if (tier === 'global' || tier === 'mythic') ctx.broadcastAll(msg);
    else for (const id of scopeMaps(tier, map)) ctx.broadcastMap(id, msg);
  }

  const notify = (text: string): S2C => ({ t: 'notify', kind: 'event', text });

  // ---- gating --------------------------------------------------------------------

  function onCooldown(p: Profile, tier: Tier): boolean {
    const t = chronicle.stamp(`cd:${p.id}:${tier}`);
    return t !== undefined && ctx.now() - t < opt.cooldownMs[tier];
  }

  function capped(tier: Tier): boolean {
    const now = ctx.now();
    const stamps = chronicle.stamps(`cap:${tier}`);
    return CAPS[tier].some((c) => stamps.filter((t) => now - t < c.windowMs).length >= c.n);
  }

  /** Events belong to the strong. */
  function strongEnough(triggers: Profile[], tier: Tier): boolean {
    if (!triggers.length) return false;
    if (tier === 'local') return triggers.some((p) => atLeast(p, 'A')) || rankWeight(triggers) >= 4;
    return triggers.some((p) => atLeast(p, 'A'));
  }

  // ---- resonance scoring ---------------------------------------------------------

  function groupOf(map: MapDef): Group | null {
    const players = ctx.playersOnMap(map.id).map(profileOf);
    if (!players.length) return null;
    return { map, players, now: ctx.now(), hour: new Date(ctx.now()).getUTCHours(), chronicle };
  }

  function evaluate(t: EventTemplate, g: Group): Candidate | null {
    if (g.map.town && !t.sanctuarySafe) return null;
    let match: Match | null;
    try { match = t.match(g); } catch (err) { log('match failed', t.id, err); return null; }
    if (!match || !match.triggers.length) return null;
    if (match.onceKey && chronicle.stamp(`once:${match.onceKey}`) !== undefined) return null;
    const tier = match.tier;
    if (!strongEnough(match.triggers, tier)) return null;
    if (match.triggers.some((p) => onCooldown(p, tier)) || capped(tier)) return null;
    const pairKey = match.triggers.map((p) => p.id).sort().join('+');
    const dim = diminishing(chronicle.pairCount(pairKey, g.now));
    if (dim <= 0) return null;

    const ck = comboKey(t.id, match.triggers);
    const seen = chronicle.comboSeen(ck);
    const novelty = seen === undefined || g.now - seen > 30 * DAY ? 2 : 1;
    const xs = match.triggers.map((p) => p.x);
    const near = Math.max(...xs) - Math.min(...xs) < 600 ? 1.5 : 1;
    const party = match.triggers.length > 1 && match.triggers.every((p) => p.partyId && p.partyId === match!.triggers[0].partyId) ? 1.5 : 1;
    const avgPower = match.triggers.reduce((a, p) => a + p.rankPower, 0) / match.triggers.length;
    const score = (match.affinity / 100) * rankWeight(match.triggers) * (1 + avgPower / 250) * near * party;
    const chance = Math.min(0.95, t.chance * novelty * Math.min(1.6, 0.7 + score / 12));
    return { template: t, match, score, chance, key: `${g.map.id}|${ck}`, dim };
  }

  function scanMap(map: MapDef): void {
    const now = ctx.now();
    if (runs.has(map.id) || aiBusy.has(map.id)) return;
    const g = groupOf(map);
    if (!g) { dropDwell(map.id, new Set()); pendings.delete(map.id); return; }

    const pending = pendings.get(map.id);
    if (pending) {
      if (now >= pending.fireAt) resolvePending(map, g, pending);
      return;
    }

    const cands: Candidate[] = [];
    for (const t of TEMPLATES) {
      const c = evaluate(t, g);
      if (c && (fizzled.get(c.key) ?? 0) <= now) cands.push(c);
    }
    dropDwell(map.id, new Set(cands.map((c) => c.key)));
    for (const c of cands) if (!dwell.has(c.key)) dwell.set(c.key, now);

    const ready = cands
      .filter((c) => now - (dwell.get(c.key) ?? now) >= opt.dwellMs || c.template.id === 'blood_moon')
      .sort((a, b) => Number(!!a.template.generic) - Number(!!b.template.generic) || b.score - a.score)[0];
    if (ready) {
      const fireAt = now + between(opt.delayMs[0], opt.delayMs[1]);
      pendings.set(map.id, { template: ready.template, match: ready.match, fireAt, chance: ready.chance, key: ready.key });
      log('resonance', map.id, ready.template.id, ready.match.note, `p=${ready.chance.toFixed(2)}`);
      return;
    }
    if (!cands.length && ctx.ai.online && g.players.some((p) => atLeast(p, 'A'))) {
      const last = lastPulse.get(map.id) ?? now - opt.aiPulseMs * random();
      if (!lastPulse.has(map.id)) lastPulse.set(map.id, last);
      if (now - last >= opt.aiPulseMs) { lastPulse.set(map.id, now); void aiPulse(map, g); }
    }
  }

  function dropDwell(mapId: string, keep: Set<string>): void {
    for (const k of dwell.keys()) if (k.startsWith(mapId + '|') && !keep.has(k)) dwell.delete(k);
  }

  function resolvePending(map: MapDef, g: Group, p: Pending): void {
    pendings.delete(map.id);
    const c = evaluate(p.template, g);
    if (!c || c.key !== p.key) { log('resonance broke', map.id, p.template.id); return; }
    if (random() >= p.chance) {
      fizzled.set(p.key, ctx.now() + 10 * MIN);
      log('resonance fizzled', map.id, p.template.id);
      return;
    }
    void fire(c, g);
  }

  // ---- AI direction ----------------------------------------------------------------

  function eventContext(g: Group, hints: string[]): EventContext {
    return {
      mapId: g.map.id, mapName: g.map.name, biome: g.map.biome, serverHour: g.hour,
      players: g.players.map((p) => ({
        id: p.id, name: p.name, rank: p.rank, rankPower: p.rankPower, tags: p.tags, elements: p.elements,
        archetype: p.archetype, partyId: p.partyId,
      })),
      recentEvents: [...chronicle.recent(4, g.map.id).map((e) => `${e.title} (${e.protagonists.join(', ')})`), ...hints],
    };
  }

  async function askDirector(g: Group, hints: string[]): Promise<EventDecision | null> {
    aiBusy.add(g.map.id);
    try { return await ctx.ai.directEvent(eventContext(g, hints)); } catch { return null; } finally { aiBusy.delete(g.map.id); }
  }

  async function fire(c: Candidate, g: Group): Promise<void> {
    let plan = c.template.plan(c.match, g, new Rng(c.key + g.now));
    let tier = c.match.tier;
    if (ctx.ai.online) {
      const d = await askDirector(g, [
        `resonance:${c.template.id} — ${c.match.note}. The engine already rolled; set fire=false only if it clearly does not fit.`,
        `maxTier:${tier}`,
      ]);
      if (d && !d.fire) { log('director vetoed', g.map.id, c.template.id); fizzled.set(c.key, ctx.now() + 30 * MIN); return; }
      if (d) { plan = applyDecision(plan, d); tier = minTier(tier, d.tier); }
      if (runs.has(g.map.id)) return; // something else started meanwhile
    }
    start(c.template.id, c.match.triggers, plan, tier, g.map, c.dim, c.match.onceKey);
  }

  async function aiPulse(map: MapDef, g: Group): Promise<void> {
    const strong = g.players.filter((p) => atLeast(p, 'A'));
    const cap: Tier = strong.filter((p) => p.rank === 'S').length >= 2 ? 'global' : strong.length >= 2 || strong.some((p) => p.rank === 'S') ? 'regional' : 'local';
    const d = await askDirector(g, [`maxTier:${cap}`, 'pulse: no template resonates; invent an event ("ai_vision") only if the names on this map tell a story worth telling.']);
    if (!d?.fire || runs.has(map.id)) return;
    const known = d.templateId ? templateById(d.templateId) : undefined;
    if (known) {
      const c = evaluate(known, g);
      if (c) { start(known.id, c.match.triggers, applyDecision(known.plan(c.match, g, new Rng(c.key)), d), minTier(c.match.tier, d.tier), map, c.dim); return; }
    }
    const triggers = g.players.filter((p) => d.participants.includes(p.id) && atLeast(p, 'A'));
    const protagonists = triggers.length ? triggers : strong.slice(0, 2);
    const tier = minTier(cap, d.tier);
    if (!strongEnough(protagonists, tier) || protagonists.some((p) => onCooldown(p, tier)) || capped(tier)) return;
    const dim = diminishing(chronicle.pairCount(protagonists.map((p) => p.id).sort().join('+'), ctx.now()));
    if (dim <= 0) return;
    start(AI_VISION_ID, protagonists, visionPlan(d), tier, map, dim);
  }

  // ---- lifecycle ---------------------------------------------------------------------

  function start(templateId: string, triggers: Profile[], plan: EventPlan, tier: Tier, map: MapDef, dim: number, onceKey?: string, instant = false): Run {
    const now = ctx.now();
    const id = `evt_${now.toString(36)}_${(++seq).toString(36)}`;
    const startsAt = instant ? now : now + opt.omenMs;
    const snap: WorldEventSnap = {
      id, templateId, title: plan.title, description: plan.description, tier, mapId: map.id,
      startsAt, endsAt: startsAt + plan.durationSec * 1000, participants: triggers.map((p) => p.name),
      skyTint: plan.skyTint, weather: plan.weather,
    };
    if (plan.arena) {
      const cx = triggers.length ? triggers.reduce((a, p) => a + p.x, 0) / triggers.length : map.width / 2;
      const w = Math.min(720, map.width);
      snap.arena = { x: Math.round(Math.max(0, Math.min(map.width - w, cx - w / 2))), w };
    }
    const run: Run = {
      id, templateId, plan, tier, map, triggers, snap, phase: 'omen', tag: `event:${id}`, waveIdx: 0, nextWaveAt: 0,
      alive: new Set(), kills: new Map(), eventKills: 0, spawned: 0, risen: 0, rewardFactor: dim,
    };
    runs.set(map.id, run);

    // bookkeeping happens at fire time so the same names cannot stack events
    for (const p of triggers) chronicle.setStamp(`cd:${p.id}:${tier}`, now);
    chronicle.pushStamp(`cap:${tier}`, now, Math.max(...CAPS[tier].map((c) => c.windowMs)));
    chronicle.bumpPair(triggers.map((p) => p.id).sort().join('+'), now);
    chronicle.markCombo(comboKey(templateId, triggers), now);
    if (onceKey) chronicle.setStamp(`once:${onceKey}`, now);

    log('start', map.id, templateId, tier, triggers.map((p) => `${p.name}(${p.rank})`).join(' '));
    if (!instant) {
      announce(tier, map, { t: 'worldEvent', event: snap, phase: 'omen' });
      for (const id of scopeMaps(tier, map)) ctx.broadcastMap(id, notify(plan.omen));
    } else {
      goLive(run);
    }
    return run;
  }

  function goLive(run: Run): void {
    const now = ctx.now();
    run.phase = 'live';
    ctx.setMapEvent(run.map.id, run.snap);
    announce(run.tier, run.map, { t: 'worldEvent', event: run.snap, phase: 'start' });
    const where = run.tier === 'local' ? '' : ` — ${run.map.name}`;
    for (const id of scopeMaps(run.tier, run.map)) ctx.broadcastMap(id, notify(`${run.plan.title}${where}: ${run.plan.description}`));
    if (run.tier === 'global' || run.tier === 'mythic') {
      ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `${run.plan.title} has begun on ${run.map.name}. ${run.plan.description}`, time: now, system: true });
    }
    if (run.plan.hook === 'judgment') judge(run);
    spawnNextWave(run);
  }

  function spawnNextWave(run: Run): void {
    const waves = run.plan.waves;
    if (!waves.length) return;
    const looping = run.plan.objective.kind === 'kills';
    if (run.waveIdx >= waves.length && !looping) return;
    const wave = waves[run.waveIdx % waves.length];
    spawnWave(run, wave, run.waveIdx);
    run.waveIdx++;
    const per = (run.plan.durationSec * 1000) / (waves.length + 1);
    run.nextWaveAt = ctx.now() + Math.max(30_000, per);
  }

  function spawnWave(run: Run, wave: WaveSpec, salt: number): void {
    const def = pickMob(ctx, run.map, wave.query, salt);
    if (!def) { log('no mob for wave', run.templateId, wave.name); return; }
    const name = wave.name.replace('{mob}', def.name);
    const x = run.snap.arena ? run.snap.arena.x + 40 : 80;
    const w = run.snap.arena ? run.snap.arena.w - 80 : Math.max(200, run.map.width - 160);
    const crowd = ctx.playersOnMap(run.map.id).length;
    const count = wave.boss ? 1 : Math.min(24, wave.count + Math.floor(Math.max(0, crowd - 2) * 1.5));
    const ids = ctx.spawnMobs(run.map.id, def.id, count, x, w, { boss: !!wave.boss, tag: run.tag, scale: wave.scale, nameOverride: name });
    for (const id of ids) run.alive.add(id);
    run.spawned += ids.length;
    if (wave.boss) ctx.broadcastMap(run.map.id, notify(`${name} appears!`));
  }

  function update(): void {
    const now = ctx.now();
    for (const run of [...runs.values()]) {
      if (run.phase === 'omen') { if (now >= run.snap.startsAt) goLive(run); continue; }
      if (run.phase === 'duel') {
        if (run.duel?.winner || now >= (run.duel?.until ?? 0)) finish(run, true);
        continue;
      }
      if (run.phase !== 'live') continue;
      const waves = run.plan.waves;
      const remaining = run.waveIdx < waves.length || run.plan.objective.kind === 'kills';
      if (waves.length && remaining && (run.alive.size === 0 || now >= run.nextWaveAt)) spawnNextWave(run);
      if (run.plan.objective.kind === 'clear' && run.spawned > 0 && run.waveIdx >= waves.length && run.alive.size === 0) {
        if (run.plan.hook === 'clash') beginDuel(run); else finish(run, true);
        continue;
      }
      if (now >= run.snap.endsAt) finish(run, run.plan.objective.kind === 'survive' || run.spawned === 0);
    }
  }

  // ---- hooks ---------------------------------------------------------------------------

  function beginDuel(run: Run): void {
    const [a, b] = run.triggers;
    if (!a || !b || !ctx.playerById(a.id) || !ctx.playerById(b.id)) { finish(run, true); return; }
    run.phase = 'duel';
    run.duel = { a: a.id, b: b.id, until: Math.min(run.snap.endsAt + 60_000, ctx.now() + 2 * MIN) };
    ctx.setPvpFlag(a.id, 'duel', true, { eventId: run.id, opponentId: b.id });
    ctx.setPvpFlag(b.id, 'duel', true, { eventId: run.id, opponentId: a.id });
    ctx.broadcastMap(run.map.id, notify(`The echoes are gone. ${a.name} and ${b.name} — duel!`));
  }

  function judge(run: Run): void {
    for (const p of ctx.playersOnMap(run.map.id)) {
      const l = p.char.ledger;
      const virtue = (l.questsDone + l.bossKills * 2 + 1) / (l.deaths + 1);
      if (virtue >= 1) {
        ctx.grantXp(p.id, Math.round(xpToNext(p.char.level) * 0.02), 'judgment');
        ctx.send(p.id, notify('The scales tip in your favour. You are blessed.'));
      } else {
        ctx.grantFatePoints(p.id, -3, 'judgment');
        ctx.send(p.id, notify('The scales find you wanting. A faint curse clings to you.'));
      }
    }
  }

  // ---- resolution ------------------------------------------------------------------------

  function winnerOf(run: Run): Profile | undefined {
    if (run.duel?.winner) return run.triggers.find((p) => p.id === run.duel!.winner);
    return [...run.triggers].sort((a, b) => (run.kills.get(b.id) ?? 0) - (run.kills.get(a.id) ?? 0) || b.rankPower - a.rankPower)[0];
  }

  function finish(run: Run, success: boolean): void {
    if (run.phase === 'done') return;
    run.phase = 'done';
    runs.delete(run.map.id);
    const now = ctx.now();
    ctx.despawnTagged(run.map.id, run.tag);
    ctx.setMapEvent(run.map.id, null);
    if (run.duel) for (const id of [run.duel.a, run.duel.b]) if (ctx.playerById(id)) ctx.setPvpFlag(id, 'duel', false, { eventId: run.id });

    const usesWinner = run.plan.hook === 'clash' || run.plan.hook === 'decree';
    const winner = success && usesWinner ? winnerOf(run) : undefined;
    const fill = (s: string) => s.replace(/\{winner\}/g, winner?.name ?? run.triggers[0]?.name ?? 'Someone');
    const result = success ? fill(run.plan.successText) : run.plan.failText || fill(run.plan.successText);

    distributeRewards(run, success, winner);

    if (success && run.plan.hook === 'decree' && winner) {
      const d: Decree = { by: winner.name, text: `By decree of ${winner.name}, ${run.map.name} prospers.`, xpMult: 1.2, until: now + 7 * DAY };
      chronicle.setDecree(run.map.id, d);
    }
    if (run.templateId === 'eclipse') chronicle.addScar(run.map.id);
    if (success && run.plan.reward.landmark && run.tier !== 'local') {
      chronicle.addLandmark(run.map.id, { ...run.plan.reward.landmark, name: fill(run.plan.reward.landmark.name), by: run.triggers.map((p) => p.name), at: now });
    }
    const entry: ChronicleEntry = {
      id: run.id, at: now, templateId: run.templateId, title: run.plan.title, tier: run.tier, mapId: run.map.id,
      mapName: run.map.name, protagonists: run.triggers.map((p) => p.name), success, text: result,
    };
    chronicle.record(entry);

    announce(run.tier, run.map, { t: 'worldEvent', event: { ...run.snap, endsAt: now }, phase: 'end', result });
    for (const id of scopeMaps(run.tier, run.map)) ctx.broadcastMap(id, notify(result));
    if (run.tier === 'global' || run.tier === 'mythic') {
      ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `Chronicle: ${run.plan.title} — ${result}`, time: now, system: true });
    }
    log('end', run.map.id, run.templateId, success ? 'success' : 'fail');
  }

  function distributeRewards(run: Run, success: boolean, winner?: Profile): void {
    const recipients = new Map<string, OnlinePlayer>();
    for (const p of ctx.playersOnMap(run.map.id)) recipients.set(p.id, p);
    for (const id of run.kills.keys()) { const p = ctx.playerById(id); if (p) recipients.set(id, p); }
    const triggerIds = new Set(run.triggers.map((p) => p.id));
    const maxKills = Math.max(1, ...run.kills.values());
    const share = success ? 1 : 0.25;
    const tm = tierMult(run.tier);
    const sovereign = run.triggers.find((p) => p.rank === 'S');

    for (const p of recipients.values()) {
      const rank: Rank = p.char.rank;
      const isTrigger = triggerIds.has(p.id);
      const kills = run.kills.get(p.id) ?? 0;
      const contribution = run.plan.waves.length ? 0.6 + 0.4 * Math.min(1, kills / maxKills) : 1;
      const factor = run.plan.reward.mult * RANK_STAT_BASE[rank] * share * contribution * (isTrigger ? 1.5 * run.rewardFactor : 1);
      const xp = Math.round(xpToNext(p.char.level) * XP_FRAC[run.tier] * factor);
      let glyph = Math.round((40 + p.char.level * 12) * tm * factor);
      if (run.plan.hook === 'caravan' && success && !isTrigger && sovereign) glyph = Math.round(glyph * 1.5);
      const fp = success ? Math.round(FP_REWARD[run.tier] * run.plan.reward.mult * (isTrigger ? run.rewardFactor : 0.4)) : 0;
      if (xp > 0) ctx.grantXp(p.id, xp, `event:${run.templateId}`);
      if (glyph > 0) ctx.grantGlyph(p.id, glyph, `event:${run.templateId}`);
      if (fp > 0) ctx.grantFatePoints(p.id, fp, `event:${run.templateId}`);

      const got: string[] = [];
      if (success && (isTrigger || kills > 0)) {
        for (const spec of run.plan.reward.itemIds ?? []) {
          const def = spec.split('|').map((id) => ctx.itemDef(id)).find((d) => !!d);
          if (def && ctx.giveItem(p.id, def.id, 1)) got.push(def.name);
        }
      }
      const title = run.plan.reward.triggerTitle;
      const earnsTitle = success && title && (winner ? winner.id === p.id : isTrigger);
      if (earnsTitle) grantTitle(p, title!, run.plan.reward.titleDays ?? 7);
      if (run.plan.hook === 'clash' && success && winner && isTrigger && winner.id !== p.id) {
        ctx.grantFatePoints(p.id, -Math.round(FP_REWARD[run.tier] * 0.3), 'clash defeat');
      }
      const parts = [`+${xp} XP`, `+${glyph} Glyph`, ...(fp ? [`+${fp} Fate`] : []), ...got, ...(earnsTitle ? [`title "${title}"`] : [])];
      ctx.send(p.id, { t: 'notify', kind: success ? 'success' : 'info', text: `${run.plan.title}: ${parts.join(' · ')}` });
    }
  }

  function grantTitle(p: OnlinePlayer, title: string, days: number): void {
    if (!p.char.titles.includes(title)) p.char.titles.push(title);
    const exp = ctx.storage.get<Record<string, number>>('fate_titles', p.id) ?? {};
    exp[title] = ctx.now() + days * DAY;
    ctx.storage.set('fate_titles', p.id, exp);
    ctx.pushSelf(p.id);
  }

  function expireTitles(p: OnlinePlayer): void {
    const exp = ctx.storage.get<Record<string, number>>('fate_titles', p.id);
    if (!exp) return;
    const now = ctx.now();
    let changed = false;
    for (const [title, until] of Object.entries(exp)) {
      if (until > now) continue;
      delete exp[title];
      const i = p.char.titles.indexOf(title);
      if (i >= 0) { p.char.titles.splice(i, 1); changed = true; }
    }
    ctx.storage.set('fate_titles', p.id, exp);
    if (changed) ctx.pushSelf(p.id);
  }

  // ---- Name Day (calendar, personal) -----------------------------------------------------

  function isNameDay(p: OnlinePlayer): boolean {
    const now = new Date(ctx.now());
    const born = new Date(p.char.createdAt);
    const anniversary = born.getUTCFullYear() < now.getUTCFullYear() && born.getUTCMonth() === now.getUTCMonth() && born.getUTCDate() === now.getUTCDate();
    const dayOfYear = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 1)) / DAY);
    const saintsDay = hash32(`nameday:${p.char.genome.canonical}`) % 365 === dayOfYear;
    return anniversary || saintsDay;
  }

  function celebrateNameDay(p: OnlinePlayer): void {
    const day = new Date(ctx.now()).toISOString().slice(0, 10);
    const key = `nameday:${p.id}:${day}`;
    if (chronicle.stamp(key) !== undefined || !isNameDay(p)) return;
    chronicle.setStamp(key, ctx.now());
    const map = ctx.map(p.mapId);
    if (!map) return;
    const cosmetics = ctx.itemDefs().filter((d) => d.kind === 'cosmetic');
    const gift = ctx.itemDef('cos_party_hat') ?? (cosmetics.length ? cosmetics[hash32(p.char.genome.seed + day) % cosmetics.length] : undefined);
    if (gift && ctx.giveItem(p.id, gift.id, 1)) ctx.send(p.id, { t: 'notify', kind: 'loot', text: `A Name Day gift: ${gift.name}` });
    else ctx.grantGlyph(p.id, 200 + p.char.level * 20, 'name day');
    ctx.broadcastMap(map.id, notify(`Today is ${p.name}'s Name Day! Confetti rains over ${map.name}.`));
    if (runs.has(map.id)) return;
    const me = profileOf(p);
    start('name_day', [me], {
      title: `${p.name}'s Name Day`,
      description: `The world remembers the day the name ${p.name} was spoken. Everyone on ${map.name} shares the cake.`,
      omen: '', durationSec: 300, weather: 'petals', skyTint: p.char.genome.palette.glow, waves: [],
      objective: { kind: 'survive' }, reward: { mult: 0.3 },
      successText: `${p.name}'s Name Day ends in song.`, failText: '',
    }, 'local', map, 1, undefined, true);
  }

  // ---- lore for flavor NPCs ---------------------------------------------------------------

  function loreLines(mapId: string): string[] {
    const lines: string[] = [];
    const lm = chronicle.landmarks(mapId).filter((l) => l.kind !== 'ruin').slice(-2);
    for (const l of lm) lines.push(`See the ${l.name}? ${l.by.join(' and ')} left that behind. Folk still talk about it.`);
    const past = chronicle.recent(2, mapId);
    for (const e of past) lines.push(`They say ${e.protagonists.join(' and ')} brought the ${e.title} here. ${e.text}`);
    const d = chronicle.decree(mapId, ctx.now());
    if (d) lines.push(d.text);
    return lines.slice(0, 3);
  }

  // ---- the system ----------------------------------------------------------------------------

  const system: EventsSystem = {
    name: 'events',
    handles: [],
    chronicle,

    onTick(dtMs) {
      scanAcc += dtMs;
      if (scanAcc >= opt.scanIntervalMs) {
        scanAcc = 0;
        for (const map of ctx.maps()) {
          if (map.stage) continue; // a duel is fought under a clear sky
          try { scanMap(map); } catch (err) { log('scan failed', map.id, err); }
        }
      }
      update();
    },

    onPlayerJoin(p) {
      expireTitles(p);
      const run = runs.get(p.mapId);
      if (run && run.phase !== 'omen') p.send({ t: 'worldEvent', event: run.snap, phase: 'start' });
      celebrateNameDay(p);
    },

    onMapChange(p, _from, to) {
      const run = runs.get(to);
      if (run && run.phase !== 'omen') p.send({ t: 'worldEvent', event: run.snap, phase: 'start' });
    },

    onKill(killerId, victim) {
      const run = runs.get(victim.mapId);
      const mult = system.xpMultiplier(victim.mapId);
      if (victim.kind === 'mob' && mult > 1 && victim.mobId) {
        const def = ctx.mobDef(victim.mobId);
        if (def) ctx.grantXp(killerId, Math.round(def.xp * (mult - 1)), run ? `event:${run.templateId}` : 'decree');
      }
      if (!run) return;
      if (victim.kind === 'player' && run.phase === 'duel' && run.duel && !run.duel.winner) {
        const pair = [run.duel.a, run.duel.b];
        if (pair.includes(killerId) && pair.includes(victim.id)) run.duel.winner = killerId;
        return;
      }
      if (victim.kind !== 'mob' || run.phase !== 'live') return;
      const tracked = run.alive.delete(victim.id);
      if (tracked) {
        run.eventKills++;
        run.kills.set(killerId, (run.kills.get(killerId) ?? 0) + 1);
      }
      if (run.plan.hook === 'risen' && victim.mobId && run.risen < 30) {
        const killer = ctx.playerById(killerId);
        const lifeKiller = killer && (has(profileOf(killer), 'life') || has(profileOf(killer), 'nature'));
        if (!lifeKiller && random() < 0.35) {
          const def = ctx.mobDef(victim.mobId);
          if (def) {
            const ids = ctx.spawnMobs(run.map.id, def.id, 1, Math.max(0, (ctx.playerById(killerId)?.x ?? 200) - 60), 120, { tag: run.tag, scale: 1.1, nameOverride: `Risen ${def.name.replace(/^(Risen |Withered |Bloomguard )/, '')}` });
            for (const id of ids) run.alive.add(id);
            run.risen++;
          }
        }
      }
      const need = run.plan.objective.need;
      if (run.plan.objective.kind === 'kills' && need && run.eventKills >= need) finish(run, true);
    },

    onPlayerLeave(p) {
      const run = runs.get(p.mapId);
      if (run?.duel && !run.duel.winner && (run.duel.a === p.id || run.duel.b === p.id)) {
        run.duel.winner = run.duel.a === p.id ? run.duel.b : run.duel.a;
      }
    },

    onNpcInteract(player, npcId) {
      const npc = ctx.map(player.mapId)?.npcs.find((n) => n.id === npcId);
      if (!npc || npc.role !== 'flavor') return;
      const lines = loreLines(player.mapId);
      return lines.length ? { lines } : undefined;
    },

    active: (mapId) => runs.get(mapId)?.snap,
    landmarks: (mapId) => chronicle.landmarks(mapId),
    xpMultiplier(mapId) {
      const run = runs.get(mapId);
      const ev = run && run.phase === 'live' ? run.plan.xpBoost ?? 1 : 1;
      return ev * (chronicle.decree(mapId, ctx.now())?.xpMult ?? 1);
    },
    pending: () => [...pendings.entries()].map(([mapId, p]) => ({ mapId, templateId: p.template.id, fireAt: p.fireAt })),
    force(templateId, mapId) {
      const map = ctx.map(mapId);
      const t = templateById(templateId);
      if (!map || !t || runs.has(mapId)) return false;
      const g = groupOf(map);
      if (!g) return false;
      const match = t.match(g);
      if (!match) return false;
      start(t.id, match.triggers, t.plan(match, g, new Rng(templateId + g.now)), match.tier, map, 1, match.onceKey);
      return true;
    },
  };
  runtimes.set(ctx, system);
  return system;
}

// ---- AI decision application ------------------------------------------------------------

function minTier(a: Tier, b: Tier): Tier {
  return TIERS[Math.min(TIERS.indexOf(a), TIERS.indexOf(b))];
}

/** Re-skin a template plan with the Director's decision. Mechanics stay template-bounded. */
export function applyDecision(plan: EventPlan, d: EventDecision): EventPlan {
  const out: EventPlan = { ...plan, waves: plan.waves.map((w) => ({ ...w })) };
  out.title = d.title || plan.title;
  out.description = d.description || plan.description;
  if (d.weather) out.weather = d.weather as EventPlan['weather'];
  if (d.skyTint) out.skyTint = d.skyTint;
  out.durationSec = Math.round(Math.min(plan.durationSec * 1.5, Math.max(plan.durationSec * 0.6, d.durationSec)));
  const minions = (d.spawn ?? []).filter((s) => !s.boss);
  const boss = (d.spawn ?? []).find((s) => s.boss);
  let mi = 0;
  for (const w of out.waves) {
    const s = w.boss ? boss : minions[mi++ % Math.max(1, minions.length)];
    if (!s) continue;
    w.name = s.mobConcept;
    const q = queryFromConcept(s.mobConcept, false);
    w.query = { ...w.query, elements: q.elements?.length ? q.elements : w.query.elements, shapes: q.shapes?.length ? q.shapes : w.query.shapes };
    if (!w.boss) w.count = Math.round(Math.min(w.count * 1.5, Math.max(w.count * 0.5, s.count)));
  }
  if (d.rewardHint) out.successText = `${plan.successText} ${d.rewardHint}`;
  return out;
}

/** An event the Director invented from scratch, built only from allowed primitives. */
export function visionPlan(d: EventDecision): EventPlan {
  const waves: WaveSpec[] = [];
  for (const s of d.spawn ?? []) {
    const q = queryFromConcept(s.mobConcept, false);
    waves.push(s.boss
      ? { name: s.mobConcept, query: q, count: 1, scale: 2.4, boss: true }
      : { name: s.mobConcept, query: q, count: Math.max(2, Math.min(12, s.count)), scale: 1.2 });
  }
  waves.sort((a, b) => Number(!!a.boss) - Number(!!b.boss)); // bosses last
  return {
    title: d.title, description: d.description, omen: `${d.title}… the air shifts.`,
    durationSec: Math.max(60, Math.min(900, d.durationSec)), weather: d.weather as EventPlan['weather'], skyTint: d.skyTint,
    waves, objective: { kind: waves.length ? 'clear' : 'survive' }, hook: waves.length ? undefined : 'luck',
    reward: { mult: 1 },
    successText: d.rewardHint ? `${d.title} is over. ${d.rewardHint}` : `${d.title} passes into the Chronicle.`,
    failText: `${d.title} fades before anyone could finish it.`,
  };
}
