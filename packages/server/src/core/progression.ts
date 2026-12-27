// ============================================================================
// Progression: XP & levels, Fate Points & rank, derived stats, job advancement.
// Strict class hierarchy: rank multiplies stats and damage; rank changes apply
// immediately and steer every future skill forge.
// ============================================================================
import { placeOnHotbar } from './hotbar';
import {
  ADVANCEMENT_LEVELS, FP_DEMOTE_DEBT, FP_DEMOTE_LANDING, FP_GAIN_MULT, FP_LOSS_MULT, FP_PROMOTE, LEVEL_CAP, NAME_FLOOR_STEPS, RANKS, RANK_CLASS_NAME, RANK_INDEX,
  RANK_UNDERDOG_XP, xpToNext,
  type CharacterState, type ForgeInput, type ItemDef, type Rank, type SkillDef,
} from '@fate/shared';
import { autoAllocate, computeDerived, emptySinceAdvance, fpThreshold, FREE_POINTS_PER_LEVEL, bumpDeed } from './character';
import { withTimeout } from './adapters/load';
import type { Game } from './game';
import type { Player } from '../world/player';

export const IDEATE_TIMEOUT_MS = 6000;
/** Somebody stands before the archivist and their attacks are not written yet. */
const WRITING_TIMEOUT_MS = 60_000;
/** The ceremony covers the whole screen: nothing may hurt you while you read it. */
export const ADVANCE_SHELTER_MS = 20_000;

export function nextAdvanceLevel(char: CharacterState): number | undefined {
  return ADVANCEMENT_LEVELS[char.job.index + 1];
}
export function canAdvance(char: CharacterState): boolean {
  const lvl = nextAdvanceLevel(char);
  return lvl !== undefined && char.level >= lvl;
}

/** Lowest rank a name can fall to: two steps below its birth rank. */
export function rankFloor(birth: Rank): Rank {
  return RANKS[Math.max(0, RANK_INDEX[birth] - NAME_FLOOR_STEPS)];
}

export class Progression {
  constructor(private readonly game: Game) {}

  // ---- derived stats ---------------------------------------------------------------
  derivedFor(char: CharacterState, p?: Player) {
    const equipment = Object.values(char.equipment)
      .map((e) => (e ? this.game.itemDef(e.itemId) : undefined))
      .filter((i): i is ItemDef => !!i);
    const passive = char.skills
      .filter((s) => s.kind === 'passive')
      .flatMap((s) => s.components.filter((c) => c.type === 'buff').map((c) => ({ stat: c.stat, pct: c.pct })));
    const active = (p?.buffs ?? []).map((b) => ({ stat: b.stat, pct: b.pct }));
    return computeDerived({
      level: char.level, rank: char.rank, rankPower: char.genome.rankPower, stats: char.stats, genome: char.genome,
      equipment, buffs: [...passive, ...active], transform: p?.transform ?? null,
    });
  }

  refresh(char: CharacterState, p?: Player): void {
    const before = JSON.stringify(char.derived);
    char.derived = this.derivedFor(char, p);
    char.hp = Math.min(char.hp, char.derived.maxHp);
    char.mp = Math.min(char.mp, char.derived.maxMp);
    if (p && JSON.stringify(char.derived) !== before) p.send({ t: 'selfPatch', patch: { derived: char.derived, hp: char.hp, mp: char.mp } });
  }

  // ---- XP -------------------------------------------------------------------------
  grantXp(p: Player, amount: number, reason: string): void {
    const c = p.char;
    if (!(amount > 0) || c.level >= LEVEL_CAP) return;
    const gained = Math.max(1, Math.round(amount * (1 + RANK_UNDERDOG_XP[c.rank])));
    c.xp += gained;
    let leveled = false;
    while (c.xp >= c.xpToNext && c.level < LEVEL_CAP) {
      c.xp -= c.xpToNext;
      c.level += 1;
      c.xpToNext = xpToNext(c.level);
      autoAllocate(c.genome, c.stats, c.level);
      c.freeStatPoints += FREE_POINTS_PER_LEVEL;
      c.ledger.sinceAdvance.levelsGained += 1;
      leveled = true;
      this.refresh(c, p);
      c.hp = c.derived.maxHp;
      c.mp = c.derived.maxMp;
      p.send({ t: 'levelUp', level: c.level, canAdvance: canAdvance(c) });
      this.game.arts.nudge(c);
      this.game.hook('onLevelUp', (s) => s.onLevelUp?.(p.id, c.level));
      if (canAdvance(c) && c.level === nextAdvanceLevel(c)) {
        p.send({ t: 'notify', kind: 'rank', text: 'A new job with new attacks is ready for you. Archivist Oren in Hearthmere can grant it.' });
      }
    }
    if (c.level >= LEVEL_CAP) c.xp = 0;
    p.send({ t: 'selfPatch', patch: leveled
      ? { xp: c.xp, level: c.level, stats: c.stats, freeStatPoints: c.freeStatPoints, derived: c.derived, hp: c.hp, mp: c.mp }
      : { xp: c.xp } });
    if (leveled) this.game.saveChar(c);
    void reason;
  }

  grantGlyph(p: Player, amount: number): void {
    if (!Number.isFinite(amount) || amount === 0) return;
    const c = p.char;
    c.glyph = Math.max(0, Math.round(c.glyph + amount));
    if (amount > 0) bumpDeed(c.ledger, 'glyphEarned', Math.round(amount));
    p.send({ t: 'selfPatch', patch: { glyph: c.glyph } });
  }

  // ---- Fate Points & rank -------------------------------------------------------------
  grantFatePoints(char: CharacterState, base: number, reason: string, p?: Player): void {
    if (!Number.isFinite(base) || base === 0) return;
    const delta = Math.round(base > 0 ? base * FP_GAIN_MULT[char.rank] : base * FP_LOSS_MULT[char.rank]);
    char.fatePoints += delta;
    const idx = RANK_INDEX[char.rank];
    const threshold = FP_PROMOTE[char.rank];
    if (Number.isFinite(threshold) && char.fatePoints >= threshold) {
      const next = RANKS[idx + 1];
      if (next && (next !== 'S' || this.game.sSeatAvailable())) {
        char.fatePoints = 0;
        this.setRank(char, next, `Fate rewards your deeds (${reason}).`);
        return;
      }
      char.fatePoints = threshold;
    } else if (char.fatePoints < 0) {
      const floor = RANK_INDEX[rankFloor(char.genome.birthRank)];
      if (idx <= floor) {
        char.fatePoints = 0; // the name holds: no debt builds up at the floor
      } else if (char.fatePoints < -FP_DEMOTE_DEBT[char.rank]) {
        const lower = RANKS[idx - 1];
        char.fatePoints = Math.round(FP_DEMOTE_LANDING * fpThreshold(lower));
        this.setRank(char, lower, `Fate turns its back (${reason}).`);
        return;
      }
    }
    const pl = p ?? this.game.online.get(char.id);
    pl?.send({ t: 'selfPatch', patch: { fatePoints: char.fatePoints } });
  }

  /** Change rank (clamped to the name floor; S needs a free seat). Stats update immediately. */
  setRank(char: CharacterState, rank: Rank, reason: string): void {
    let target = rank;
    const floor = rankFloor(char.genome.birthRank);
    if (RANK_INDEX[target] < RANK_INDEX[floor]) target = floor;
    if (target === 'S' && char.rank !== 'S' && !this.game.sSeatAvailable()) target = 'A';
    if (target === char.rank) return;
    const from = char.rank;
    const up = RANK_INDEX[target] > RANK_INDEX[from];
    char.rank = target;
    char.fpToPromote = fpThreshold(target);
    char.titles = char.titles.filter((t) => t !== 'Risen' && t !== 'Fallen');
    char.titles.push(up ? 'Risen' : 'Fallen');
    const p = this.game.online.get(char.id);
    this.refresh(char, p);
    if (p) {
      this.game.items.refreshLook(p); // rank-bound cosmetics appear and vanish with the rank
      p.send({ t: 'rankChange', from, to: target, reason });
      p.send({ t: 'selfPatch', patch: { rank: target, fatePoints: char.fatePoints, derived: char.derived, hp: char.hp, mp: char.mp } });
      p.send({ t: 'notify', kind: 'rank', text: `${up ? 'Ascended' : 'Fallen'}: ${RANK_CLASS_NAME[from]} → ${RANK_CLASS_NAME[target]} (${target})` });
    }
    if (up && RANK_INDEX[target] >= RANK_INDEX.A) {
      this.game.ctx.broadcastAll({ t: 'chat', channel: 'world', from: 'Fate', text: `${char.genome.display} has risen to rank ${target} — ${RANK_CLASS_NAME[target]}.`, time: this.game.now(), system: true });
    }
    this.game.saveChar(char);
  }

  // ---- Job advancement -----------------------------------------------------------------
  async advanceJob(p: Player, force = false): Promise<void> {
    const c = p.char;
    if (p.advancing) return;
    const need = nextAdvanceLevel(c);
    if (need === undefined) { p.send({ t: 'error', code: 'advance_max', message: 'Your story has reached its final chapter.' }); return; }
    if (!force && c.level < need) { p.send({ t: 'error', code: 'advance_level', message: `Reach level ${need} to advance.` }); return; }
    if (!p.alive) { p.send({ t: 'error', code: 'advance_dead', message: 'Rise first. Your new job will wait for you.' }); return; }
    if (this.game.ai.online && !this.game.arts.ready(c)) {
      p.send({ t: 'notify', kind: 'event', text: 'Fate is still inventing the attacks of your new job...' });
      p.advancing = true;
      try { await withTimeout(this.game.arts.ask(c, true), WRITING_TIMEOUT_MS); } finally { p.advancing = false; }
      if (!this.game.online.has(p.id)) return;
      if (!this.game.arts.ready(p.char)) { p.send({ t: 'error', code: 'advance_writing', message: 'Your new attacks are not ready yet. Try again in a minute: the job waits for you.' }); return; }
    }
    p.advancing = true;
    const forge = this.game.adapters.forge;
    try {
      // 1) performance review may promote/demote one rank
      const review = forge.reviewAdvancement({
        rank: c.rank, birthRank: c.genome.birthRank, ledgerSinceAdvance: c.ledger.sinceAdvance, level: c.level, sSeatAvailable: this.game.sSeatAvailable(),
        jobIndex: c.job.index + 1,
      });
      if (review.rankAfter !== c.rank) this.setRank(c, review.rankAfter, review.reason);

      // 2) AI ideation (bounded), then the forge compiles & balances
      const input: ForgeInput = {
        genome: c.genome, rank: c.rank, rankPower: c.genome.rankPower, jobIndex: c.job.index + 1, level: c.level,
        deeds: forge.deedVectorFromLedger(c.ledger), previousSkills: c.skills, previousJob: c.job,
      };
      const ai = this.game.ai, asked = this.game.now();
      input.genome = c.genome;
      const left = IDEATE_TIMEOUT_MS - (this.game.now() - asked);
      const ideas = ai.online && left > 1000 ? await withTimeout(ai.ideateSkills(input), left) : null;
      const out = forge.forgeJob(input, ideas);

      // 3) apply
      c.jobHistory.push(c.job);
      c.job = out.job;
      const byId = new Map<string, SkillDef>(c.skills.map((s) => [s.id, s]));
      for (const s of out.upgradedSkills) byId.set(s.id, s);
      for (const s of out.newSkills) byId.set(s.id, s);
      c.skills = [...byId.values()];
      placeOnHotbar(c.hotbar, out.newSkills, c.skills);
      c.lastReview = review;
      c.ledger.sinceAdvance = emptySinceAdvance();
      this.refresh(c, p);
      c.hp = c.derived.maxHp; c.mp = c.derived.maxMp;
      p.invulnUntil = Math.max(p.invulnUntil, this.game.now() + ADVANCE_SHELTER_MS);
      p.send({ t: 'advancement', job: out.job, newSkills: out.newSkills, review });
      p.send({ t: 'self', character: this.game.items.dressed(c) });
      this.game.ctx.broadcastMap(p.mapId, { t: 'notify', kind: 'event', text: `${c.genome.display} became ${out.job.title}!` });
      this.game.saveChar(c);
      this.game.log('progress', `${c.genome.display} advanced to job ${out.job.index} "${out.job.title}" (${out.newSkills.length} new skills, moves: ${c.genome.arts && c.genome.arts.from <= out.job.index ? 'ai path' : ideas ? 'ai ideas' : 'our own'})`);
    } catch (err) {
      this.game.log('progress', 'advancement failed', err);
      p.send({ t: 'error', code: 'advance_failed', message: 'The ink smudged. Try again in a moment.' });
    } finally {
      p.advancing = false;
    }
  }
}
