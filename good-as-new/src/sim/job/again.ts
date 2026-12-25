/**
 * "Another coil?" Whoever has paid for a new part remembers which. If the same one is to be new again
 * before any decent shop's word has run out, they ask, and want to see the old one. It is the easiest of
 * all lies to notice.
 */
import type { SlotId } from '../car/types.ts';
import type { Character } from '../people/types.ts';
import { reveal } from './back.ts';
import { agreedFor, lineFor } from './bill.ts';
import type { Here } from './inside.ts';
import { DOOR } from './tune.ts';
import type { Claim, Finding, Job } from './types.ts';

/** Every job on which they have paid for a new one in this place, the latest last. */
const paidFor = ({ state: { jobs } }: Here, job: Job, slot: SlotId): Job[] => jobs.filter((one) => {
  const line = lineFor(one, slot);
  return one !== job && one.who === job.who && one.car === job.car && one.said !== null && line?.action === 'replace' && one.paid > 0 && agreedFor(one, line) > 0;
});

/** The last of them, if that isn't long ago. */
export const lastOne = (game: Here, job: Job, slot: SlotId): Job | null =>
  paidFor(game, job, slot).findLast(({ said }) => game.state.clock.day - said!.day <= DOOR.another.days) ?? null;

/** Whether somebody makes anything of it. Hayri Bey doesn't, and nobody but the car can ever tell him. */
export const wonders = ({ cars, nose }: Character): boolean => Math.max(cars, nose.car, nose.you) >= DOOR.another.sees;

export function asksAgain(game: Here, job: Job, had: Job, { slot, part }: Claim, asks: boolean): void {
  const days = game.state.clock.day - had.said!.day;
  game.emit({
    type: 'job.again', job: job.id, who: job.who, part: part!, days, paid: agreedFor(had, lineFor(had, slot)!), times: paidFor(game, job, slot!).length + 1, asks,
  });
}

const SOLD: readonly Finding['what'][] = ['needless', 'unchanged'];

/** Whether that is how they have seen through it: there was nothing wrong with the old one, or there is none to be seen. */
export const seenThrough = ({ old }: Job, what: string, slot: string | null): boolean =>
  old?.again !== undefined && slot === old.slot && (old.how === 'cloth' || old.how === 'gone') && SOLD.some((one) => one === what);

/** Whoever has seen through the second one knows what the first one was. */
export function again(game: Here, job: Job): void {
  const { old, who, truth } = job;
  if (old?.again === undefined || !truth.some(({ what, slot, known }) => slot === old.slot && known.includes(who) && SOLD.includes(what))) return;
  const first = game.state.jobs.find(({ id }) => id === old.again)!;
  reveal(game, first, who, first.truth.filter(({ what, slot }) => slot === old.slot && SOLD.includes(what)), 'seen');
}
