/**
 * The shutter comes down. Whoever is still here goes home, Doktor Cengiz has a long evening, every car
 * lives another day with whatever is inside it, everybody sleeps and talks, and in the morning
 * something lies at the door.
 */
import { runOf } from '../car/module.ts';
import type { CarId } from '../car/types.ts';
import { OPENS } from '../clock.ts';
import { park } from '../drive/trip.ts';
import { regard, trust } from '../people/opinion.ts';
import { TUNE } from '../people/tune.ts';
import { gapAfter, leftOf, nextOf, today } from './calendar.ts';
import { comes, isDue, watch } from './convoy.ts';
import { inHand, now, putOff } from './door.ts';
import { breaks, costOf, dueOf, farewell, garageOf, goAcross, isOpen, isSound, live, mendAcross, well } from './garage.ts';
import { putRight } from './hands.ts';
import { meanRegard } from './morning.ts';
import * as rent from './rent.ts';
import { DAYS } from './tune.ts';
import type { Caller, Here } from './types.ts';

/** Nights that go by without a word about them: a Friday, a Sunday. */
const SHORT = 2;

export function end(game: Here): void {
  const { state, content: { plan } } = game;
  const { days, jobs } = state;
  if (days.stage !== 'open') throw new Error(`The shutter is down: ${days.stage}`);
  if (jobs.some(({ stage }) => stage === 'haggle')) throw new Error('Nobody shuts the door in the middle of a handshake');
  const late = now(game) >= DAYS.lastCall;
  for (const one of days.callers) {
    if (one.stage === 'expected') putOff(game, one, late ? 'late' : 'shut');
    else if (one.stage === 'door' || one.stage === 'stool') putOff(game, one, 'shut');
  }
  // Whoever pulls the shutter down turns the last key back first. What goes home unfinished is parked there.
  for (const car of Object.keys(state.cars)) {
    const run = runOf(game as unknown as Parameters<typeof runOf>[0], car);
    if (run.live.running) park(run);
  }
  for (const one of inHand(game)) leaveUnfinished(game, one);
  // Whoever has shut already hears them all the same.
  watch(game);
  if (isDue(game)) comes(game);
  while (days.queue.length > 0) inspect(game, { car: days.queue[0]! });
  rent.settle(game);
  game.emit({ type: 'day.closed', number: days.number, took: days.took, gave: days.gave, left: state.money });

  const next = nextOf(game);
  if (next === null) return over(game);
  if (leftOf(plan, days.number) === 0) endOfWeek(game);
  for (const car of Object.keys(state.cars)) {
    if (garageOf(game, car).across !== null) across(game, car);
  }
  for (const car of Object.keys(state.cars)) if (hasGoneFarAway(game, car)) farewell(game, car);

  days.night = null;
  const nights = gapAfter(plan, days.number);
  if (nights > SHORT) {
    days.stage = 'gap';
    return;
  }
  while (state.clock.day < next.on) night(game);
  if (state.clock.minute < OPENS) game.send({ type: 'clock.wait', minutes: OPENS - state.clock.minute });
  days.stage = 'shut';
}

/** It isn't finished. It stays if they trust you with it, and it has to if it can't go. */
function leaveUnfinished(game: Here, { who, car, job, stays }: Caller): void {
  const { state, content } = game;
  const { days } = state;
  const garage = garageOf(game, car);
  const apart = garage.stands || Object.values(state.cars[car]!.parts).some(({ fitted }) => !fitted);
  // They have said that they need it tonight.
  if (stays === false && !apart) return void game.send({ type: 'job.off', job: job!, towed: true });
  const trusts = stays === true || trust(state, content, who).word >= TUNE.street.overnight;
  if (leftOf(content.plan, days.number) > 0) {
    garage.here = apart || trusts;
    days.unfinished.push({ job: job!, who, car, ...(stays === undefined ? {} : { asked: true as const }) });
    game.emit({ type: 'day.stays', car, who, here: garage.here });
    return;
  }
  // Nobody leaves a car with you for three weeks. You come in on a Sunday, or they go elsewhere.
  if (state.jobs.find(({ id }) => id === job)!.stage === 'work' && (apart || trusts) && state.money >= DAYS.sunday) onSunday(game, car);
  else game.send({ type: 'job.off', job: job!, towed: true });
}

/** Whoever the plan had meant for this week and who found no place, but has the fault, has it seen to elsewhere. */
function endOfWeek(game: Here): void {
  const { state: { days }, content: { plan } } = game;
  for (const visit of plan.days.slice(0, days.number).flatMap(({ visits }) => visits)) {
    if (days.done.includes(visit.id)) continue;
    days.done.push(visit.id);
    if (visit.car !== null && days.begun.includes(visit.id) && dueOf(game, visit.car) === undefined) goAcross(game, visit.car, 'full');
  }
  for (const { car } of days.tomorrow) if (dueOf(game, car) === undefined) goAcross(game, car, 'full');
  days.tomorrow = [];
}

function across(game: Here, car: CarId): void {
  // What he finds in a stranger's car he tells somebody neither of you will ever meet.
  if (game.content.town.cars[car] === undefined) farewell(game, car);
  else mendAcross(game, car);
}

/** A stranger who has nothing to say to you any more, or lives too far away to come and say it. */
function hasGoneFarAway(game: Here, car: CarId): boolean {
  const { state: { jobs, days }, content: { town, plan } } = game;
  if (town.cars[car] !== undefined || isOpen(game, car) || dueOf(game, car) !== undefined || days.tomorrow.some((one) => one.car === car)) return false;
  return leftOf(plan, days.number) === 0 || garageOf(game, car).ill !== null || !jobs.some((job) => job.car === car && job.outcome === 'running');
}

/** What the plan has in store for a car it knows breaks some days before anybody hears of it. */
function trouble(game: Here): void {
  const { state: { days, clock, cars }, content: { plan } } = game;
  for (const { on, visits } of plan.days.slice(days.number)) {
    for (const { id, car, causes, since } of visits) {
      if (car === null || cars[car] === undefined || on - since > clock.day || days.begun.includes(id) || days.done.includes(id)) continue;
      if (isOpen(game, car) || dueOf(game, car) !== undefined || garageOf(game, car).ill !== null) continue;
      days.begun.push(id);
      breaks(game, car, causes);
    }
  }
}

/** Everybody drives, everybody sleeps, everybody has had tea with somebody. */
export function night(game: Here): void {
  const { state } = game;
  trouble(game);
  const left = nextOf(game)!.on - state.clock.day;
  const { every, last } = DAYS.watched;
  for (const [i, car] of Object.keys(state.cars).entries()) {
    const { here, stands } = garageOf(game, car);
    if (here || stands) continue;
    // Of a sound car there is nothing to tell for weeks, so one day of its life has to do for all of them.
    if (state.days.stage === 'gap' && left > last && (state.clock.day + i) % every !== 0 && isSound(game, car)) continue;
    live(game, car, state.clock.day + 1);
  }
  game.send({ type: 'clock.sleep' });
}

/** When nobody is looking you put it right after all. It costs you the part, and a Sunday. */
export function onSunday(game: Here, car: CarId): number {
  const { state } = game;
  const old = dueOf(game, car);
  if (old !== undefined && !isOpen(game, car)) game.send({ type: 'job.open', car, who: old.who });
  const job = state.jobs.find((one) => one.car === car && one.stage !== 'done');
  const back = state.jobs.find(({ id }) => id === job?.back);
  if (job !== undefined && back !== undefined && !job.owed) game.send({ type: 'job.amends', job: back.id, how: 'fix' });
  const promised = back?.truth.flatMap(({ what, slot }) => (slot !== null && (what === 'unchanged' || what === 'used' || what === 'patch') ? [slot] : [])) ?? [];
  const parts = putRight(game, car, 'you', promised);
  // Whatever is in the tin has to do.
  const cost = job === undefined ? 0 : Math.min(costOf(game, car, parts), state.money);
  if (cost > 0) game.send({ type: 'money.move', amount: -cost, what: 'part' });
  if (job !== undefined) {
    game.send({ type: 'job.hand', job: job.id, say: 'new' });
    if ((job.stage as string) !== 'done') game.send({ type: 'job.hand', job: job.id, say: 'free' });
  }
  well(game, car);
  game.emit({ type: 'day.mended', who: state.cars[car]!.owner, car, by: 'you', parts, cost });
  return cost;
}

/** The inspector's lamp goes in, and everybody in the queue stretches their neck. */
export function inspect(game: Here, { car }: { car: CarId }): void {
  const { state: { days, cars, jobs }, content: { people } } = game;
  const { inspector } = today(game);
  if (inspector === undefined || !days.queue.includes(car)) throw new Error(`'${car}' isn't in the queue`);
  const queue = Object.keys(cars).filter((one) => jobs.some((job) => job.car === one && job.said !== null)).map((one) => cars[one]!.owner);
  const street = Object.entries(people).filter(([, { from }]) => from === 'street').map(([id]) => id);
  days.queue = days.queue.filter((one) => one !== car);
  game.send({ type: 'job.look', car, by: inspector, via: 'inspector', before: [...new Set([...queue, ...street])].filter((id) => id !== inspector) });
  game.emit({ type: 'day.inspected', car, who: cars[car]!.owner, left: days.queue.length });
}

/** The last evening. There is always a way in. */
function over(game: Here): void {
  const { state, content: { plan } } = game;
  // There is no Monday any more on which they could have come.
  for (const { car, day } of [...state.desk.due]) if (day <= state.clock.day) goAcross(game, car, 'full');
  state.days.stage = 'over';
  const tin = state.money;
  const short = Math.max(0, plan.price - tin);
  game.emit({ type: 'days.over', tin, short, way: short === 0 ? 'paid' : meanRegard(game) >= DAYS.envelope ? 'envelope' : 'partner' });
}

export const likesYou = ({ state, content }: Here, who: string): boolean => regard(trust(state, content, who)) >= DAYS.likes;
