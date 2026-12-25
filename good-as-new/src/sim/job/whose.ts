/**
 * "Is this yours?" Somebody is shown what lay in their car, or hung on it. It is no question about the car, so
 * it costs none of the three. Whoever sees that it was that and nothing else doesn't have to believe you any more:
 * they have it in their hand.
 */
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { Stranger, ThingId } from '../car/types.ts';
import { still } from '../people/notice.ts';
import { TUNE } from '../people/tune.ts';
import { reveal } from './back.ts';
import { listens } from './ears.ts';
import { carOf, isOwner, jobOf, said } from './inside.ts';
import type { Here } from './inside.ts';
import type { Gap, Job } from './types.ts';

/** Something that isn't part of the car, and where it was. */
export type Lay = Pick<Stranger, 'what' | 'where' | 'whose'>;

/** You have taken something out that wasn't yours. It lies on your cloth, and can still be shown. */
export function found(game: Here, job: Job, { what, where, whose }: Lay): void {
  if (!isYours(game, job, whose)) (job.things ??= []).push({ what, where, whose });
}

/** Whoever has laid something down in this car with their own hands works here. */
const isYours = (game: Here, job: Job, whose: Lay['whose']): boolean =>
  whose !== null && !isOwner(game, job)(whose) && carOf(game, job)!.car.log.some(({ act, by }) => act === 'tool.lay' && by === whose);

/** Theirs, or from somebody of theirs whom nobody in this street knows. What a mechanic has forgotten belongs to nobody here. */
const isTheirs = (game: Here, job: Job, { whose }: Lay): boolean =>
  whose !== null && (isOwner(game, job)(whose) || game.state.people[whose] === undefined) && !isYours(game, job, whose);

/** The same car, without what they are looking at, or with it back in its place. */
function as(run: CarRun, { what, where, whose }: Lay, there: boolean): CarRun {
  const copy = fork(run);
  copy.car.strangers = copy.car.strangers.filter((one) => one.what !== what || one.where !== where);
  if (there) copy.car.strangers.push({ what, where, whose, at: [0, 0, 0], goes: [0, 0, 0], knock: 0 });
  return copy;
}

/** Whether it was this that had brought them. Tried twice, with it and without. */
export function wasIt(game: Here, job: Job, thing: Lay): boolean {
  const run = carOf(game, job)!;
  const [sign] = job.signs;
  return sign !== undefined && still(sign, listens(game, job, as(run, thing, true))) && !still(sign, listens(game, job, as(run, thing, false)));
}

export function whose(game: Here, id: number, thing: ThingId): void {
  const job = jobOf(game, id);
  if (job.stage === 'done') throw new Error(`Job ${id} is over`);
  const lay: Lay | undefined = carOf(game, job)!.car.strangers.find(({ what }) => what === thing) ?? job.things?.find(({ what }) => what === thing);
  if (lay === undefined) throw new Error(`There is no '${thing}' in that car, and there wasn't`);
  game.emit({ type: 'job.asked', job: id, ask: 'whose', thing, minutes: TUNE.minutes.ask });
  const was = wasIt(game, job, lay);
  if (!isTheirs(game, job, lay)) return said(game, job.who, 'answer.not_mine', { thing, was }, id);
  said(game, job.who, 'answer.mine', { thing, was }, id);
  if (!was) return;
  job.explained = true;
  // They don't believe the other story any more, either.
  if (job.claim !== null && job.stage === 'talk') job.doubt = Math.max(job.doubt, KNOWS);
}

/** How little somebody believes that it is their silencer who has just had the bottle in their hand. */
export const KNOWS = 0.9;

/** What was sold to them instead. */
const SOLD: readonly Gap[] = ['needless', 'unchanged'];

/** Whoever had put it there asks what has become of it. Now its owner knows what it was, and what they have paid for. */
export function learn(game: Here, { car, thing }: { car: string; thing: ThingId }): void {
  const job = game.state.jobs.findLast((one) => one.car === car && one.stage === 'done');
  if (job === undefined || job.said === null || job.explained === true) return;
  // Whoever still had it on the car hears nothing any more, and has nothing to come back about but the bill.
  if (carOf(game, job)?.car.strangers.some(({ what }) => what === thing) !== true) job.rest = null;
  reveal(game, job, job.who, job.truth.filter(({ what }) => SOLD.includes(what)), 'look');
}
