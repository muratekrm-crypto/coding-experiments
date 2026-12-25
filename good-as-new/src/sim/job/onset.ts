/** Since what. Nobody has to know anything about cars to know how it began. */
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { Onset } from '../people/lines.ts';
import { notice, still } from '../people/notice.ts';
import { workBefore } from '../people/tell.ts';
import { isLoose, leftAt, without } from './harm.ts';
import { driverOf, jobOf, who } from './inside.ts';
import type { Here } from './inside.ts';
import { offBy } from './truth.ts';
import type { Job } from './types.ts';
import { wasIt } from './whose.ts';

/** How many parts could be behind it before it's simply an old car. */
const GUESSES = 8;
/** From here on something has been building up for a while. */
const BUILT_UP = 0.5;

/** The part without which they would never have come, or the worst there is. */
function culprit(game: Here, { signs, before, who: id }: Job, run: CarRun): string | undefined {
  const [sign] = signs;
  const worst = Object.keys(before.bad).sort((a, b) => before.bad[b]!.bad - before.bad[a]!.bad);
  const driver = driverOf(game, who(game, id));
  return worst.slice(0, GUESSES).find((slot) => !still(sign!, notice(without(fork(run), slot), driver, []))) ?? worst[0];
}

/** What cracks, tears or falls off does so from one moment to the next. What wears, clogs or works loose takes its time. */
function creeps(run: CarRun, slot: string): boolean {
  const { wear, dirt } = run.car.parts[slot]!;
  if (Math.max(wear, dirt) > BUILT_UP || offBy(run, slot) > 0) return true;
  return (run.plan.bolts.get(slot) ?? []).some((id) => isLoose(run, id) && !run.car.bolts[id]!.missing);
}

/** How it began, as whoever was there tells it. Null if there is nothing that could have begun. */
export function onsetOf(game: Here, job: Job, run: CarRun): Onset | null {
  const { opened: { day }, signs: [sign], since } = job;
  if (sign === undefined) return null;
  if (job.back !== null && since >= day - leftAt(jobOf(game, job.back))!.day) return 'you';
  const work = workBefore(run.car.log, (by) => by !== 'car' && by !== 'you', job.opened);
  if (work !== undefined && Math.abs(day - work.day - since) <= 1) return 'work';
  // Only what has happened on the road has been counted.
  if (sign.times !== undefined) return 'road';
  // Nothing in it has begun to go. Somebody has put something in it, or tied something to it.
  if (run.car.strangers.some((one) => wasIt(game, job, one))) return 'sudden';
  const slot = culprit(game, job, run);
  return slot !== undefined && creeps(run, slot) ? 'slow' : 'sudden';
}
