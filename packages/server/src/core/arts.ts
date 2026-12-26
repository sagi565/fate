// ============================================================================
// The moves the live AI writes for each name, and when to ask for them.
//   newborn            the whole path, six jobs, in one call. If the AI is slow or its daily quota is
//                      out, the game's own moves serve until the path arrives; then the first job's
//                      moves are replaced while they play. Characters from before the AI wrote paths
//                      are treated the same, once, unless they are somebody we wrote by hand.
//   near the next job  once per job, the jobs still to come are written again, knowing how they have
//                      played. Without an answer the path they were born with stands.
// After that, what a character has already learned never changes.
// ============================================================================
import { ADVANCEMENT_LEVELS, type ArtPath, type CharacterState } from '@fate/shared';
import { joinArtPath, knownKitFor } from '@fate/skill-forge';
import type { Game } from './game';

/** How long a birth waits for the path before going on without it. */
export const ART_WAIT_MS = 5000;
/** Ask this many levels before the job, so the moves are ready when it is claimed. */
const LEVELS_AHEAD = 2;
const RETRY_MS = 5 * 60_000;
const RETRY_MAX_MS = 2 * 3600_000;

export class ArtWriter {
  private readonly busy = new Map<string, Promise<boolean>>();
  private readonly rest = new Map<string, { until: number; ms: number }>();
  constructor(private readonly game: Game) {}

  /**
   * Nobody has written this character's moves yet, so the whole path may still change: a newborn whose
   * answer is late, and everyone from before the AI wrote paths who had moves of a general kind.
   */
  private unwritten(c: CharacterState): boolean {
    return !c.genome.arts && (c.job.index === 0 && !!c.pathPending || !knownKitFor(c.genome));
  }

  /** The first job this character needs moves written for, or undefined when all is settled. */
  wants(c: CharacterState): number | undefined {
    if (this.unwritten(c)) return 0;
    const next = c.job.index + 1, level = ADVANCEMENT_LEVELS[next];
    if (level === undefined || c.level < level - LEVELS_AHEAD) return undefined;
    return (c.genome.arts?.shaped ?? 0) < next ? next : undefined;
  }

  /** Ask in the background when there is something to ask; the answer is applied when it comes. */
  nudge(c: CharacterState): void {
    if (this.wants(c) !== undefined) void this.ask(c);
  }

  /** True when the character has just received moves. Never throws; rests longer after each failure, so an empty quota costs nothing. */
  ask(c: CharacterState): Promise<boolean> {
    const ai = this.game.ai, nextJob = this.wants(c);
    if (nextJob === undefined || !ai.online || !ai.designArts || ai.leavesOut?.(c.genome.display)) return Promise.resolve(false);
    const running = this.busy.get(c.id);
    if (running) return running;
    if ((this.rest.get(c.id)?.until ?? 0) > this.game.now()) return Promise.resolve(false);
    const { arts: _arts, ...genome } = c.genome;
    const job = ai.designArts({
      genome, nextJob,
      held: nextJob ? c.skills.map((s) => ({ name: s.name, does: s.description })) : [],
      ...(nextJob ? { deeds: this.game.adapters.forge.deedVectorFromLedger(c.ledger) } : {}),
    }).catch(() => null).then((path) => {
      if (path) { this.rest.delete(c.id); return this.apply(c.id, path); }
      const ms = Math.min(RETRY_MAX_MS, (this.rest.get(c.id)?.ms ?? RETRY_MS / 2) * 2);
      this.rest.set(c.id, { until: this.game.now() + ms, ms });
      return false;
    }).catch((err) => { this.game.log('arts', 'could not apply a path', err); return false; }).finally(() => this.busy.delete(c.id));
    this.busy.set(c.id, job);
    return job;
  }

  /** The character may have moved on while the AI was writing: only jobs they have not claimed yet are touched. */
  private apply(id: string, path: ArtPath): boolean {
    const p = this.game.online.get(id), c = p?.char ?? this.game.store.get<CharacterState>('characters', id);
    if (!c) return false;
    const from = this.unwritten(c) ? 0 : c.job.index + 1;
    if (from > 5) return false;
    c.genome = { ...c.genome, arts: joinArtPath(c.genome.arts, path, from) };
    delete c.pathPending;
    if (from === 0 && this.game.renewSkills(c)) {
      const title = this.game.adapters.forge.titleFor?.(c.genome, c.job.index, c.job.rankAtAdvancement);
      if (title) c.job = { ...c.job, title };
      this.game.progression.refresh(c, p);
      if (p) {
        p.basic = this.game.adapters.forge.basicAttackFor(c.genome);
        p.send({ t: 'self', character: this.game.items.dressed(c) });
        p.send({ t: 'notify', kind: 'event', text: `Fate has written the attacks of ${c.genome.display}. They are on your bar.` });
      }
    }
    this.game.saveChar(c);
    this.game.log('arts', `${c.genome.display}: moves written from job ${from} on`);
    return true;
  }
}
