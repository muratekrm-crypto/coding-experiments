/**
 * You've done it already. Whoever mends before naming a price has given the better cards away: it is quiet, they
 * can hear that, and nobody pays for hope any more.
 */
import { fork, refresh } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { KindId, SlotId } from '../car/types.ts';
import { still } from '../people/notice.ts';
import type { Sign } from '../people/notice.ts';
import { TUNE } from '../people/tune.ts';
import type { Character } from '../people/types.ts';
import { linesOf } from './bill.ts';
import { beside, listens, stillPlain } from './ears.ts';
import { isLoose, pieces, worked } from './harm.ts';
import { isShop } from './inside.ts';
import type { Here } from './inside.ts';
import { badness, seenTo, workOn } from './truth.ts';
import { DOOR } from './tune.ts';
import type { Finding, Job } from './types.ts';

/** Whoever comes for company as much as for the car is ashamed for you, and pays. Everybody else uses it. */
export const usesIt = ({ lonely }: Character): boolean => lonely !== true;

/** What is left of what they would pay. How hard somebody bargains is how much they make of it. */
export const leaves = (who: Character): number => (usesIt(who) ? 1 - TUNE.shake.manners[who.manner].done : 1);

/** The same car, if you had left everything as it stood, or everything of this kind. Null if you have set nothing of it. */
function setBack(run: CarRun, { before: { set = {} } }: Job, kind?: KindId): CarRun | null {
  const those = Object.entries(set).filter(([one, was]) => (kind ?? run.car.parts[one]!.kind) === run.car.parts[one]!.kind && run.car.parts[one]!.adjust !== was);
  if (those.length === 0) return null;
  const copy = fork(run);
  for (const [one, was] of those) copy.car.parts[one]!.adjust = was;
  refresh(copy);
  return copy;
}

/**
 * What made the thing go they came with was never needless, however little an eye would have found wrong with it.
 * Whoever set it has been right. `now`: what they hear by now.
 */
export function needed(game: Here, job: Job, run: CarRun, found: readonly Finding[], now = (): readonly Sign[] => listens(game, job, run)): Finding[] {
  // What only the road has said nobody can miss beside the car.
  const came = job.signs.filter(({ times }) => times === undefined);
  if (came.length === 0 || !found.some(({ what }) => what === 'needless')) return [...found];
  const quiet = now();
  const gone = came.filter((sign) => !still(sign, quiet));
  const returns = (back: CarRun | null): boolean => {
    if (back === null) return false;
    const heard = listens(game, job, back);
    return gone.some((sign) => still(sign, heard));
  };
  // Either it comes back with the old setting, or nothing else you did could have made it go.
  const made = (slot: SlotId): boolean => returns(setBack(run, job, run.car.parts[slot]!.kind))
    || (!helped(run, job, workOn(run, job, isShop(game, job)).map(({ act }) => act)) && !returns(setBack(run, job)));
  return found.filter(({ what, slot }) => what !== 'needless' || gone.length === 0 || !made(slot!));
}

/** Whether your hands have done it any good: a bolt that was only undone and done up again is no repair. */
function helped(run: CarRun, job: Job, acts: readonly string[]): boolean {
  if (acts.includes('patch.put') || acts.some((act) => act.startsWith('fluid.'))) return true;
  // Or something that had no business in there.
  if ((job.things ?? []).length > 0) return true;
  const { bad, loose } = job.before;
  return Object.entries(bad).some(([slot, was]) => badness(run, slot) < was.bad) || loose.some((bolt) => !isLoose(run, bolt));
}

/** Nobody says so of a car that lies on your cloth, whatever it did when it last ran. */
function isWhole(run: CarRun, job: Job): boolean {
  const { missing, loose } = pieces(run, job);
  return missing.length === 0 && loose.length === 0;
}

/** Nobody says so either while they can still hear any of it, however much rarer it has got, or while it doesn't run at all. */
function isPlain(run: CarRun, signs: readonly Sign[]): boolean {
  const at = beside(run);
  return !at.runs || signs.some((sign) => stillPlain(at, sign) || (sign.what === 'limp' && at.uneven > DOOR.uneven));
}

/**
 * Whether what they came for has gone before there was a handshake. Who came without a noise can't miss one, and
 * then it is what you say you'll do, and have done.
 */
export function doneAlready(game: Here, job: Job, run: CarRun): boolean {
  if (job.price !== null || job.extra || job.owed) return false;
  const shop = isShop(game, job);
  const work = workOn(run, job, shop);
  if (!worked(run, job, shop)) return false;
  const [sign] = job.signs;
  // What only the road has said is out of date as soon as anybody has touched the car. That alone is no repair.
  if ((sign === undefined || sign.times !== undefined) && !helped(run, job, work.map(({ act }) => act))) return false;
  if (sign !== undefined) return isWhole(run, job) && !still(sign, listens(game, job, run)) && !isPlain(run, job.signs);
  return linesOf(job).some(({ slot, action }) => slot !== null && seenTo(run, slot, action, work).length > 0);
}
