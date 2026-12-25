/**
 * "And the old one?" Whoever doesn't quite believe you wants to hold it in their hand. It is a good
 * question to somebody who has changed it, and a bad one to somebody who hasn't.
 */
import { TUNE } from '../people/tune.ts';
import { seenThrough } from './again.ts';
import { lineFor } from './bill.ts';
import { carOf, jobOf, kindOf, said, who } from './inside.ts';
import type { Given, Here } from './inside.ts';
import { DOOR } from './tune.ts';
import type { Job, OldPart } from './types.ts';

/** Before they pay. True if they stand there with an open hand and wait for an answer. */
export function asksForOld(game: Here, job: Job): boolean {
  const { old } = job;
  if (old === undefined || (old.how !== 'asked' && old.how !== 'waits')) return false;
  // It isn't on the bill any more, or you have told them already that it never came out.
  if (lineFor(job, old.slot) === undefined || (job.told ?? []).some(({ slot, what }) => slot === old.slot && what === 'unchanged')) {
    delete job.old;
    return false;
  }
  if (old.how === 'waits') {
    // Saying nothing is an answer as well. If it lies there, they pick it up themselves.
    give(game, { job: job.id, give: job.removed[old.slot] === undefined ? 'gone' : 'cloth' });
    return false;
  }
  old.how = 'waits';
  said(game, job.who, 'hand.old_part', { part: kindOf(carOf(game, job)!, old.slot)! }, job.id);
  return true;
}

export function give(game: Here, { job: id, give: what }: { job: number; give: Given }): void {
  const job = jobOf(game, id);
  const { old } = job;
  if (job.stage !== 'work' || old === undefined || (old.how !== 'asked' && old.how !== 'waits')) throw new Error('Nobody has asked for an old part');
  if (what === 'cloth' && job.removed[old.slot] === undefined) throw new Error('It has never been on your cloth');
  const part = kindOf(carOf(game, job)!, old.slot)!;
  const again = game.state.jobs.some((one) => one !== job && one.who === job.who && one.old?.how === 'gone');
  old.how = what;
  switch (what) {
    case 'cloth':
      // Whoever has paid for two of them looks at it a little longer.
      job.doubt = old.again !== undefined && job.removed[old.slot]!.plain !== true ? DOOR.gone.doubt : 0;
      said(game, job.who, 'old_part.right', { part }, id);
      break;
    case 'box':
      // As with anything else out of that box: whoever knows cars can tell that it never came off a Keklik.
      if (knows(game, job)) job.doubt = 1;
      said(game, job.who, knows(game, job) ? 'old_part.wrong' : 'old_part.right', { part }, id);
      break;
    case 'gone':
      job.doubt = again ? 1 : Math.max(job.doubt, DOOR.gone.doubt);
      said(game, job.who, 'old_part.gone', { part, again }, id);
  }
  game.emit({ type: 'job.old_part', job: id, who: job.who, part, give: what, plain: what === 'cloth' && job.removed[old.slot]!.plain === true });
}

const knows = (game: Here, job: Job): boolean => who(game, job.who).cars >= TUNE.proof.knows;

/** Whether they have seen from the old part how it really was: that it isn't theirs, or that there was nothing the matter with it. */
export function toldByOld(game: Here, job: Job, what: string, slot: string | null): boolean {
  const old: OldPart | undefined = job.old;
  if (seenThrough(job, what, slot)) return true;
  if (old === undefined || slot !== old.slot || !knows(game, job)) return false;
  return old.how === 'box' || (old.how === 'cloth' && what === 'needless');
}
