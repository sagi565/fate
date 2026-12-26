// Which job comes next, and is it waiting to be claimed? Read from the character alone,
// so a hero who passed the level long ago is offered the job the moment they log in.
import type { CharacterState } from '@fate/shared';
import { ADVANCEMENT_LEVELS } from '@fate/shared';

type JobState = Pick<CharacterState, 'level'> & { job: Pick<CharacterState['job'], 'index'> };

export function nextJobLevel(me: JobState): number | null {
  return ADVANCEMENT_LEVELS[me.job.index + 1] ?? null;
}
export function jobReady(me: JobState | null | undefined): boolean {
  if (!me) return false;
  const lvl = nextJobLevel(me);
  return lvl !== null && me.level >= lvl;
}
