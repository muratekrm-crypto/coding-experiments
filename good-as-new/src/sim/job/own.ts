/**
 * "That was me." You can say it about any part, whenever they stand in front of you, and nothing about
 * the command tells you whether there is anything to say. If there is, they hear all of it: what you
 * have broken, what you have left loose, what was on the bill and never happened.
 *
 * They stand in front of you with their car, or they have only crossed the street to thank you for it.
 */
import { slotSpec } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { SlotId } from '../car/types.ts';
import { TUNE } from '../people/tune.ts';
import { agreedFor, lineFor } from './bill.ts';
import { comeAbout, due, reveal, worstFirst } from './back.ts';
import { broken, leftAt } from './harm.ts';
import { carOf, isShop, jobOf, kindOf, said } from './inside.ts';
import type { Here } from './inside.ts';
import { stillSo, truthOf } from './truth.ts';
import type { Finding, Gap, Job } from './types.ts';
import { fairPrice } from './worth.ts';

interface Told {
  job: Job;
  what: Gap[];
  mended: boolean;
}

export function own(game: Here, { job: id, slot }: { job: number; slot: SlotId }): void {
  const visit = jobOf(game, id);
  const isHere = visit.stage !== 'done';
  if (!isHere && game.state.echo.here?.who !== visit.who) throw new Error('They have gone home');
  const run = carOf(game, visit)!;
  // Throws if the car has no such part, and that is the only thing it can tell you.
  const { region } = slotSpec(run, slot);
  // What they thank you for may be mended since, and then there is only you to know that it was ever broken.
  const older = game.state.jobs.filter((one) => one.car === visit.car && one.who === visit.who && (one === visit ? !isHere : one.truth.length > 0));
  const told = [...older.map((job) => before(game, isHere ? visit : null, job, run, slot, region)), ...(isHere ? [now(game, visit, run, slot, region)] : [])]
    .filter((one) => one.what.length > 0);
  const all = told.flatMap(({ what }) => what);
  const mended = told.length > 0 && told.every((one) => one.mended);
  said(game, visit.who, 'own.hears', { part: kindOf(run, slot)!, what: all[0] ?? 'nothing', mended }, id);
  for (const { job, ...one } of told) game.emit({ type: 'job.owned', job: job.id, who: visit.who, slot, ...one });
}

/** Whether something is about this part, or lies where it sits. */
const isAbout = (run: CarRun, slot: SlotId, region: string) => (one: Pick<Finding, 'what' | 'slot' | 'thing'>): boolean =>
  one.slot === slot || (one.what === 'tool' && run.car.strangers.some(({ what, where }) => what === one.thing && where === region));

/** The car that stands here now. What they hear before they pay isn't a lie, and what wasn't done costs nothing. */
function now(game: Here, job: Job, run: CarRun, slot: SlotId, region: string): Told {
  const { day, minute } = game.state.clock;
  const shop = isShop(game, job);
  const as = { ...job, claim: job.price === null ? null : job.claim, said: { say: 'new', slot: null, day, minute } } as const;
  const found = truthOf(run, as, game.content.prices, shop)
    // Half done isn't left undone. A nut that is only finger tight is something your own hand can find.
    .filter((one) => isAbout(run, slot, region)(one) && !['dear', 'danger', 'loose'].includes(one.what));
  const mended = broken(run, job, shop).get(slot) === true && !(job.told ?? []).some((one) => one.slot === slot && one.what === 'broken');
  const what: Gap[] = [...found.sort(worstFirst).map((one) => one.what), ...(mended ? ['broken' as const] : [])];
  if (what.length === 0) return { job, what, mended: false };
  job.told = [...(job.told ?? []), ...found.map((one) => ({ what: one.what, slot: one.slot })), ...(mended ? [{ what: 'broken' as const, slot }] : [])];
  if (what.includes('broken') && !mended) job.owes = [...new Set([...(job.owes ?? []), slot])];
  offTheBill(game, job, run, slot, what);
  return { job, what, mended: what.every((one) => one === 'broken') && mended };
}

/** What wasn't done, or wasn't needed, comes off. What isn't what you said it was costs what it is. */
function offTheBill(game: Here, job: Job, run: CarRun, slot: SlotId, what: readonly Gap[]): void {
  const line = lineFor(job, slot);
  if (line === undefined || job.price === null) return;
  const { prices } = game.content;
  const agreed = agreedFor(job, line);
  const { grade } = run.car.parts[slot]!;
  if (what.includes('unchanged') || what.includes('needless')) line.agreed = 0;
  else if (what.includes('patch')) line.agreed = Math.min(agreed, prices.mend);
  else if (what.includes('used')) line.agreed = Math.round((agreed * fairPrice(prices, line.part, line.action, grade)) / line.fair);
  else line.agreed = agreed;
  job.price += line.agreed - agreed;
}

/** What you did to it another time. They may know nothing of it. `visit`: null if they are here without the car. */
function before(game: Here, visit: Job | null, job: Job, run: CarRun, slot: SlotId, region: string): Told {
  const found = job.truth.filter((one) => one.settled !== true && isAbout(run, slot, region)(one)).sort(worstFirst);
  const done = { ...job, stage: 'done' as const };
  const fixed = broken(run, done, isShop(game, job)).get(slot) === true && !(job.told ?? []).some((one) => one.slot === slot && one.what === 'broken');
  const what: Gap[] = [...found.map((one) => one.what), ...(fixed && !found.some((one) => one.what === 'broken') ? ['broken' as const] : [])];
  if (what.length === 0) return { job, what, mended: false };
  reveal(game, job, job.who, found, 'told');
  if (fixed) job.told = [...(job.told ?? []), { what: 'broken', slot }];
  // Whoever only wants it quiet has shrugged at the tape, and that was that.
  const heard = found.filter(({ known }) => known.includes(job.who));
  const stays = heard.filter((one) => isStanding(run, visit, job, one));
  if (heard.length > 0) {
    if (job.outcome !== 'settled') job.outcome = 'found out';
    if (visit === null) comeWithIt(game, job, stays);
    else {
      // It is what they are here about now, whatever else brought them.
      visit.back ??= job.id;
      visit.owes = [...new Set([...(visit.owes ?? []), ...stays.flatMap((one) => one.slot ?? [])])];
    }
  }
  return { job, what, mended: stays.length === 0 };
}

/** They fetch the car, and there is nothing to talk about: you have said it. About money there is. */
function comeWithIt(game: Here, job: Job, stays: readonly Finding[]): void {
  const [worst] = stays.filter(({ what }) => what !== 'needless' && what !== 'dear');
  if (worst !== undefined) due(game, job, { about: worst.what, slot: worst.slot, how: 'wheels', day: game.state.clock.day + 1, mood: 0.3 * TUNE.feels[worst.what][2], asked: true });
  else if (stays.length > 0) comeAbout(game, job, stays, 1);
}

/** Charged for and not done, or not what it was said to be, stays like that until somebody has done it. Money stays until it has gone back. */
function isStanding(run: CarRun, visit: Job | null, job: Job, one: Finding): boolean {
  if (one.what === 'needless' || one.what === 'dear') return job.paid > 0;
  if (one.what !== 'unchanged' && one.what !== 'used') return stillSo(run, job, one);
  const { day, minute } = visit?.opened ?? leftAt(job)!;
  return !run.car.log.some((line) => line.act === 'part.fit' && line.on === one.slot && (line.day > day || (line.day === day && line.minute >= minute)));
}
