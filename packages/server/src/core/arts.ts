// ============================================================================
// The attacks the live AI invents for each name, and when to ask for them.
//   newborn            who they are, the plan of six jobs, the basic attack and the first move; nobody
//                      is born without them (core/game.ts)
//   near the next job  its two moves, written ahead so they are ready when the job is claimed
//   from before        a character with attacks of the old kind goes through the very same steps for
//                      every job they hold; only when all of it is written do their attacks change
// ============================================================================
import { ADVANCEMENT_LEVELS, type ArtPath, type CharacterState } from '@fate/shared';
import { isSpellPath, jobWritten, learnPath } from '@fate/skill-forge';
import type { Game } from './game';

/** Ask this many levels before the job, so the moves are ready when it is claimed. */
const LEVELS_AHEAD = 3;
const RETRY_MS = 5 * 60_000;
const RETRY_MAX_MS = 2 * 3600_000;
/** Two jobs are four attacks: as much as one answer does well. */
const JOBS_PER_ASK = 2;

/** Waits after a failed ask, kept with the world: a restart must not spend the quota on asking everybody again. */
const REST = 'arts_rest';
/** Paths of characters from before that are not complete yet. */
const DRAFT = 'arts_draft';
interface Rest { until: number; ms: number }

export class ArtWriter {
  private readonly busy = new Map<string, Promise<boolean>>();
  constructor(private readonly game: Game) {}

  /** The path as far as it is written, wherever it is kept. */
  private pathOf(c: CharacterState): ArtPath | undefined {
    return isSpellPath(c.genome.arts) ? c.genome.arts : this.game.store.get<ArtPath>(DRAFT, c.id);
  }

  /** What still has to be written: 'birth', some jobs, or nothing. */
  wants(c: CharacterState): 'birth' | number[] | undefined {
    const p = this.pathOf(c);
    if (!p) return 'birth';
    const next = c.job.index + 1, level = ADVANCEMENT_LEVELS[next], last = level !== undefined && c.level >= level - LEVELS_AHEAD ? next : c.job.index;
    const jobs = [1, 2, 3, 4, 5].filter((j) => j <= last && !jobWritten(p, j));
    return jobs.length ? jobs.slice(0, JOBS_PER_ASK) : undefined;
  }

  /** Is the job they are about to claim written? Characters whose attacks are still of the old kind have theirs. */
  ready(c: CharacterState): boolean { return !isSpellPath(c.genome.arts) || jobWritten(c.genome.arts, c.job.index + 1); }

  /** Ask in the background when there is something to ask; the answer is applied when it comes. */
  nudge(c: CharacterState): void {
    if (this.wants(c) || !isSpellPath(c.genome.arts)) void this.ask(c);
  }

  /** Once a minute: whoever plays, and one at a time the other characters of the players who are here. */
  rounds(accounts: Iterable<{ characterIds: string[]; lastPlayed?: Record<string, number> }>): void {
    for (const p of this.game.online.values()) this.nudge(p.char);
    if (this.busy.size) return;
    for (const a of accounts) {
      for (const id of [...a.characterIds].sort((x, y) => (a.lastPlayed?.[y] ?? 0) - (a.lastPlayed?.[x] ?? 0))) {
        const c = this.game.online.has(id) ? undefined : this.game.store.get<CharacterState>('characters', id);
        if (!c?.genome || (this.game.store.get<Rest>(REST, id)?.until ?? 0) > this.game.now()) continue;
        if (this.wants(c) || !isSpellPath(c.genome.arts)) { void this.ask(c); return; }
      }
    }
  }

  /** Write everything that is missing. True when the character received moves. Never throws; rests longer after each failure. */
  ask(c: CharacterState, hurry = false): Promise<boolean> {
    const ai = this.game.ai;
    if (!ai.online || !ai.designArts || ai.leavesOut?.(c.genome.display)) return Promise.resolve(false);
    const running = this.busy.get(c.id);
    if (running) return running;
    const store = this.game.store, rest = store.get<Rest>(REST, c.id);
    if (rest && rest.until > this.game.now() && !hurry) return Promise.resolve(false);
    const work = (async (): Promise<boolean> => {
      let got = false;
      for (let step = 0; step < 6; step++) {
        const now = this.current(c), want = this.wants(now);
        if (!want) return this.settle(now) || got;
        const { arts: _arts, ...genome } = now.genome, held = this.pathOf(now);
        const path = await ai.designArts!({
          genome, rank: now.genome.birthRank, jobs: want === 'birth' ? [] : want, ...(held ? { held } : {}), ...(hurry ? {} : { patient: true }),
          ...(held ? { deeds: this.game.adapters.forge.deedVectorFromLedger(now.ledger) } : {}),
        }).catch(() => null);
        if (!path) {
          const ms = Math.min(RETRY_MAX_MS, (rest?.ms ?? RETRY_MS / 2) * 2);
          store.set<Rest>(REST, c.id, { until: this.game.now() + ms, ms });
          return got;
        }
        got = true;
        this.keep(this.current(c), path);
      }
      return got;
    })().catch((err) => { this.game.log('arts', 'could not write attacks', err); return false; }).finally(() => this.busy.delete(c.id));
    this.busy.set(c.id, work);
    return work;
  }

  /** The character may have come, gone or moved on while the AI was writing. */
  private current(c: CharacterState): CharacterState {
    return this.game.online.get(c.id)?.char ?? this.game.store.get<CharacterState>('characters', c.id) ?? c;
  }

  private keep(c: CharacterState, path: ArtPath): void {
    this.game.store.delete(REST, c.id);
    learnPath(path);
    if (!isSpellPath(c.genome.arts)) { this.game.store.set(DRAFT, c.id, path); return; }
    c.genome = { ...c.genome, arts: path };
    this.game.saveChar(c);
    this.game.log('arts', `${c.genome.display}: attacks written up to job ${path.jobs.filter((j) => j.length).length}`);
  }

  /** Everything they hold is written: their old attacks give way to their own. */
  private settle(c: CharacterState): boolean {
    if (isSpellPath(c.genome.arts)) return false;
    const path = this.game.store.get<ArtPath>(DRAFT, c.id), p = this.game.online.get(c.id);
    if (!path) return false;
    c.genome = { ...c.genome, arts: path };
    delete c.pathPending;
    if (this.game.renewSkills(c)) {
      this.game.progression.refresh(c, p);
      if (p) {
        p.basic = this.game.adapters.forge.basicAttackFor(c.genome);
        p.send({ t: 'self', character: this.game.items.dressed(c) });
        p.send({ t: 'notify', kind: 'event', text: `Fate has invented the attacks of ${c.genome.display}. They are on your bar.` });
      }
    }
    this.game.saveChar(c);
    this.game.store.delete(DRAFT, c.id);
    this.game.log('arts', `${c.genome.display}: old attacks replaced by invented ones`);
    return true;
  }
}
