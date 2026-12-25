/**
 * Between the shutter going up and coming down: somebody arrives when the clock has got to their time,
 * or when there is nothing left to do. Nobody arrives by a timer, so nothing here is lost when the
 * player looks out of the window for an hour.
 */
import { leavesHow, noticed } from '../job/ears.ts';
import { carOf } from '../job/inside.ts';
import type { How } from '../people/lines.ts';
import type { PersonId } from '../people/types.ts';
import { needFor } from '../people/needs.ts';
import { characterOf, regard, trust } from '../people/opinion.ts';
import type { Need } from '../people/types.ts';
import { gapAfter, leftOf, skyOf, today } from './calendar.ts';
import { breaks, dueOf, garageOf, goAcross } from './garage.ts';
import { DAYS } from './tune.ts';
import type { Caller, Comes, Gone, Here } from './types.ts';

/** Minutes since the midnight before this working day. Whoever works through the next one is at 25 o'clock. */
export const now = (game: Here): number => {
  const { day, minute } = game.state.clock;
  return (day - today(game).on) * 24 * 60 + minute;
};

const jobOf = ({ state: { jobs } }: Here, caller: Caller) => jobs.find(({ id }) => id === caller.job);

/** Cars you have begun with and not given back. */
export const inHand = (game: Here): Caller[] => game.state.days.callers.filter((one) => one.stage === 'in' && jobOf(game, one)?.stage !== 'done');

export function callerOf({ state: { days } }: Here, id: number): Caller {
  const caller = days.callers.find((one) => one.id === id);
  if (caller === undefined) throw new Error(`Nobody has come with the number ${id}`);
  return caller;
}

function waiting(game: Here, visit: number): Caller {
  const caller = callerOf(game, visit);
  if (caller.stage !== 'door' && caller.stage !== 'stool') throw new Error(`${caller.who} isn't waiting: ${caller.stage}`);
  return caller;
}

const regardOf = ({ state, content }: Here, who: PersonId): number => regard(trust(state, content, who));

/** How long somebody sits there before they have better things to do. */
function patience(game: Here, { who, why }: Caller): number {
  const { hurry, lonely } = characterOf(game.state, game.content, who);
  // Whoever has come about your work has come to stay, and so has whoever came for company.
  if (lonely || why === 'back') return 24 * 60;
  const { any, calm, trust: much } = DAYS.sits;
  return Math.round(any + calm * (1 - hurry) + much * regardOf(game, who));
}

/** Looks 120 times a second, and nearly always there is nothing to see. */
export function look(game: Here): void {
  const { days, jobs } = game.state;
  if (days.stage !== 'open' || days.quiet) return;
  // Not in the middle of a handshake.
  if (jobs.some(({ stage }) => stage === 'haggle')) return;
  const minute = now(game);
  for (const one of days.callers) {
    if ((one.stage === 'door' || one.stage === 'stool') && minute >= one.until) leave(game, one, 'tired');
  }
  const here = days.callers.filter(({ stage }) => stage === 'door' || stage === 'stool');
  const expected = days.callers.filter(({ stage }) => stage === 'expected');
  if (minute >= DAYS.lastCall) for (const one of expected.splice(0)) putOff(game, one, 'late');
  const idle = here.length === 0 && inHand(game).length === 0;
  if (expected.length === 0) {
    if (!idle) return;
    days.quiet = true;
    game.emit({ type: 'day.quiet' });
    return;
  }
  const next = expected.reduce((a, b) => (b.at < a.at ? b : a));
  // One at a time in the doorway.
  if (here.some(({ stage }) => stage === 'door') || (!idle && minute < next.at)) return;
  arrive(game, next, next.at - minute);
}

function arrive(game: Here, caller: Caller, early: number): void {
  if (early > 0) game.send({ type: 'clock.wait', minutes: early });
  if (!hasReason(game, caller)) return void (caller.stage = 'gone');
  const { id: visit, who, car, why, how, from, late } = caller;
  caller.at = now(game);
  caller.until = caller.at + patience(game, caller);
  caller.stage = 'door';
  if (caller.corner !== undefined) {
    game.send({ type: 'car.world', car, ambient: skyOf(game.content.plan, game.state.clock.day).day });
    breaks(game, car, caller.corner);
  }
  // The day they come on is the day.
  if (characterOf(game.state, game.content, who).marries !== undefined && game.state.people[who]!.feast === undefined) game.send({ type: 'people.marries', id: who });
  // That takes the rules longer than anything else, so it is done before anybody can be seen.
  if (caller.job === null) caller.signs = noticed(game as unknown as Parameters<typeof noticed>[0], caller);
  game.emit({ type: 'day.arrives', visit, who, car, why, how, from, ...(late && { late }) });
}

/** Something you forgot has come off on the way home. It is only now that they know. */
function hasReason(game: Here, { why, car }: Caller): boolean {
  if (why !== 'back' || dueOf(game, car) !== undefined) return true;
  const job = game.state.jobs.findLast((one) => one.car === car && one.stage === 'done');
  if (job !== undefined) game.send({ type: 'job.rattle', job: job.id });
  return dueOf(game, car) !== undefined;
}

export function greet(game: Here, { visit }: { visit: number }): void {
  const caller = waiting(game, visit);
  if (inHand(game).length >= DAYS.jobs) return sit(game, { visit });
  const { errand } = game.content.plan;
  const { who, car, why, how, since, corner, signs } = caller;
  if (caller.job === null) {
    game.send({
      type: 'job.open', car, who, ...(signs && { signs }),
      ...(since > 0 || corner !== undefined ? { since } : {}), ...(how === 'foot' || how === 'here' ? {} : { how }),
      ...(why === 'sent' || why === 'rent' ? { agreed: { slot: errand.slot, action: 'replace', grade: 'original', price: why === 'sent' ? errand.price : 0 } } : {}),
    });
    caller.job = game.state.jobs.at(-1)!.id;
    delete caller.signs;
    const garage = garageOf(game, car);
    if (garage.bill !== undefined) game.emit({ type: 'line.said', who, line: 'arrive.across', facts: garage.bill, job: caller.job });
    delete garage.bill;
  }
  caller.stage = 'in';
}

export function sit(game: Here, { visit }: { visit: number }): void {
  const caller = waiting(game, visit);
  caller.stage = 'stool';
  game.emit({ type: 'day.waits', visit, who: caller.who, until: caller.until });
}

/** You sit down yourself. There is a car in the shop you can't go on with, or don't want to, and the next one isn't due yet. */
export function rest(game: Here): void {
  const expected = game.state.days.callers.filter(({ stage }) => stage === 'expected');
  if (expected.length === 0) throw new Error('Nobody else is coming');
  const minutes = Math.min(...expected.map(({ at }) => at)) - now(game);
  if (minutes > 0) game.send({ type: 'clock.wait', minutes });
}

/** What they need the car for before you open again, on a Thursday that is two nights. Null: nothing they couldn't put off. */
function needs({ state, content }: Here, who: PersonId): Need | null {
  const { what, until } = needFor(state, content, who, state.clock.day);
  return until !== null && until <= (gapAfter(content.plan, state.days.number) || Infinity) ? what : null;
}

/** Whether tomorrow will do. Once: nobody is put off twice. */
const canWait = (game: Here, { who, put }: Caller): boolean => !put && needs(game, who) === null
  && regardOf(game, who) - DAYS.later.hurry * characterOf(game.state, game.content, who).hurry >= DAYS.later.from;

const isTomorrow = ({ state: { days }, content: { plan } }: Here): boolean => leftOf(plan, days.number) > 0;

export function later(game: Here, { visit }: { visit: number }): void {
  const caller = waiting(game, visit);
  if (isTomorrow(game) && canWait(game, caller)) putOff(game, caller, 'tomorrow');
  else leave(game, caller, 'no');
}

/**
 * The same question once their car is over the pit. What lies in pieces can't go anywhere, whatever they think of it.
 * Whoever says no and hasn't agreed to anything yet takes the key, as they would at the gate. Whoever has shaken your
 * hand on it waits until you close.
 */
export function overnight(game: Here, { visit }: { visit: number }): void {
  const caller = callerOf(game, visit);
  const job = jobOf(game, caller);
  if (caller.stage !== 'in' || job === undefined || (job.stage !== 'talk' && job.stage !== 'work')) throw new Error(`${caller.who}'s car isn't in your hands`);
  if (caller.stays !== undefined) throw new Error(`${caller.who} has answered that`);
  const { who, car } = caller;
  const apart = Object.values(game.state.cars[car]!.parts).some(({ fitted }) => !fitted);
  const stays = isTomorrow(game) && (apart || canWait(game, caller));
  caller.stays = stays;
  game.emit({ type: 'line.said', who, line: 'claim.overnight', facts: { stays, apart, need: stays ? null : needs(game, who) }, job: job.id });
  game.emit({ type: 'day.overnight', visit, who, car, stays });
  // They walk home. Whoever would never have left you alone with it has said so.
  if (stays) Object.assign(job, { near: [], stayed: false });
  else if (job.stage === 'talk' && !apart) game.send({ type: 'job.off', job: job.id });
}

/** Away, and not to you. */
export function leave(game: Here, caller: Caller, why: Exclude<Gone, 'tomorrow' | 'late'>, how?: How): void {
  gone(game, caller, why, how);
  goAcross(game, caller.car, why);
}

/** The way they came is the way they go, unless it starts by now. Whoever came on foot goes on foot. */
function goesHow(game: Here, { car, how, stage }: Caller): Comes {
  const { cars } = game.state;
  if (stage === 'expected' || how === 'foot' || cars[car] === undefined) return how;
  return leavesHow(carOf(game as unknown as Parameters<typeof carOf>[0], { car }), how === 'here' ? undefined : how);
}

function gone(game: Here, caller: Caller, why: Gone, how = goesHow(game, caller)): void {
  const { id: visit, who, car } = caller;
  const late = caller.stage === 'expected';
  caller.stage = 'gone';
  game.emit({ type: 'day.gone', visit, who, car, why, late, how });
}

/** Not today. If there is no tomorrow this week, whoever has something to say to you keeps it, and the others can't wait so long. */
export function putOff(game: Here, caller: Caller, why: Extract<Gone, 'tomorrow' | 'late' | 'shut'>): void {
  const { state: { days }, content: { plan, town } } = game;
  const { who, car, why: about, plan: visit, from, corner, stage } = caller;
  gone(game, caller, why);
  if (corner !== undefined) {
    // Nobody is late for a wedding by a day. If you haven't seen them, it wasn't today.
    if (stage === 'expected') days.done = days.done.filter((id) => id !== visit);
    return;
  }
  if (!hasReason(game, caller)) return;
  if (leftOf(plan, days.number) > 0 && (town.cars[car] !== undefined || why === 'tomorrow')) {
    if (about === 'rent') days.rent.oil++;
    else days.tomorrow.push({ who, car, why: about, plan: visit, from, ...(why === 'tomorrow' ? {} : { late: true as const }) });
  } else if (dueOf(game, car) === undefined) goAcross(game, car, 'full');
}

/** They took the car and went. */
export function hearLeft(game: Here, job: number, how: How): void {
  const caller = game.state.days.callers.find((one) => one.job === job && one.stage === 'in');
  if (caller === undefined) return;
  const { jobs, days } = game.state;
  const back = jobs.find(({ id }) => id === jobs.find((one) => one.id === job)!.back);
  // You were sorry, and it does run. So they drive home with it, the way it is.
  if (back !== undefined && ((back.outcome === 'settled' && back.sorry) || back.outcome === 'let go') && !days.cars[caller.car]!.stands) return gone(game, caller, 'left', how);
  // It does something it didn't do before you had it, and that is something they'll tell you, and nobody else.
  if (dueOf(game, caller.car) !== undefined && !days.cars[caller.car]!.stands) return gone(game, caller, 'left', how);
  leave(game, caller, 'left', how);
}

/** They came before the plan had meant them to, and what it had in store for this car is mended now. Whoever else drives it gets something new. */
function hasHadIt({ state: { days }, content: { plan } }: Here, { who, car }: Caller): void {
  for (const visit of plan.days.flatMap(({ visits }) => visits)) {
    if (visit.car !== car || !days.begun.includes(visit.id) || days.done.includes(visit.id)) continue;
    if (visit.who === who) days.done.push(visit.id);
    else days.begun = days.begun.filter((id) => id !== visit.id);
  }
}

/** They have it back. What you left loose doesn't always get as far as the next street. */
export function hearHanded(game: Here, id: number, how: How): void {
  const { days, jobs } = game.state;
  const caller = days.callers.find((one) => one.job === id);
  if (caller === undefined) return;
  // It is as it was, and they know it. Somebody else has a look at it.
  if (jobOf(game, caller)!.unfound) return hearLeft(game, id, how);
  const garage = garageOf(game, caller.car);
  Object.assign(garage, { ill: null, stands: false, here: false });
  hasHadIt(game, caller);
  const job = jobs.find((one) => one.id === id)!;
  const visits = days.callers.filter(({ why }) => why !== 'unfinished').length;
  // On the hook nothing rattles off.
  if (how !== 'wheels' || !job.truth.some(({ what }) => what === 'loose') || visits >= today(game).room || !game.rng('rattles').chance(DAYS.rattles.chance)) return;
  days.quiet = false;
  days.callers.push({
    ...caller, id: days.next++, why: 'back', how: 'wheels', since: 0, at: now(game) + DAYS.rattles.after, stage: 'expected', job: null, plan: null, from: null, put: false,
  });
}
