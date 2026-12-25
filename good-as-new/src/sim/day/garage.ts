/** The cars of the town: how one comes into being, how it lives through a night, and who puts it right. */
import type { Reaction, Trouble } from '../car/age.ts';
import type { CarId, CauseId, SlotId } from '../car/types.ts';
import type { How } from '../people/lines.ts';
import { characterOf } from '../people/opinion.ts';
import type { PersonId } from '../people/types.ts';
import { stream } from '../rng.ts';
import { skyOf } from './calendar.ts';
import { putRight } from './hands.ts';
import { DAYS } from './tune.ts';
import type { Elsewhere, Garage, Here, Swap, TownCar } from './types.ts';

/** What the road does to a car, and nobody would bring it to a mechanic for. */
const DAILY = ['engine.started', 'fluid.topped', 'thing.lost'];
const WORSE: readonly Reaction[] = ['drove on', 'stopped', 'got help', 'stranded'];
export const COMES: Readonly<Record<Reaction, How>> = { 'drove on': 'wheels', stopped: 'wheels', 'got help': 'pushed', stranded: 'towed' };

export const garageOf = ({ state: { days } }: Here, car: CarId): Garage =>
  (days.cars[car] ??= { had: [], ill: null, stands: false, here: false, across: null, over: null });

/** Who sits at the wheel of a car. */
export const whoDrives = ({ state, content: { town } }: Here, car: CarId): PersonId => town.cars[car]?.driver ?? state.cars[car]!.owner;

/** What they come about, if it is your doing. */
export const dueOf = ({ state: { desk } }: Here, car: CarId) => desk.due.find((one) => one.car === car);

export const isOpen = ({ state: { jobs } }: Here, car: CarId): boolean => jobs.some((job) => job.car === car && job.stage !== 'done');

/** One day in the life of a car, in the weather of the night that follows it. */
export function live(game: Here, car: CarId, night: number): void {
  const { state, content } = game;
  const driver = characterOf(state, content, whoDrives(game, car)).driver ?? Object.keys(content.drivers)[0]!;
  const { day, night: cold, rain } = skyOf(content.plan, night);
  game.send({ type: 'car.age', car, days: 1, driver, weather: [{ day, night: cold, rain }] });
}

/** Nothing in it is broken, patched, loose or missing, and nothing rolls about in it. What is only old may be old. */
export function isSound(game: Here, car: CarId): boolean {
  if (garageOf(game, car).ill !== null || dueOf(game, car) !== undefined) return false;
  const { parts, bolts, strangers } = game.state.cars[car]!;
  return strangers.length === 0 && Object.values(parts).every(({ fitted, damage, patch }) => fitted && patch === null && damage < DAYS.whole)
    && Object.values(bolts).every(({ missing, turn }) => !missing && turn > 0.5);
}

/** Whether a fault would ruin a part that somebody has only just fitted. Tried on a copy, with the dice that will be thrown. */
function spoils(game: Here, car: CarId, cause: CauseId): boolean {
  const { state, content } = game;
  const was = state.cars[car]!;
  const copy = structuredClone(was);
  game.rng('causes');
  content.causes[cause]!(copy, stream({ causes: state.rng['causes']! }, 'causes'));
  return was.log.some(({ act, on }) => {
    if (act !== 'part.fit') return false;
    const [before, after] = [was.parts[on!]!, copy.parts[on!]!];
    return before.wear < DAYS.fresh && (after.damage > before.damage || after.wear > before.wear);
  });
}

/**
 * What can be built of a list of faults. A car isn't given the same one twice if there is another, and
 * none that is `out` of the question.
 */
export function buildable({ content }: Here, causes: readonly CauseId[], had: readonly CauseId[], out: (cause: CauseId) => boolean = () => false): { causes: CauseId[]; swaps: Swap[] } {
  const swaps: Swap[] = [];
  const all: CauseId[] = [];
  for (const want of causes) {
    if (content.causes[want] !== undefined && !out(want)) {
      all.push(want);
      continue;
    }
    const could = (content.plan.instead[want] ?? content.plan.passing).filter((one) => content.causes[one] !== undefined && !all.includes(one) && !out(one));
    const got = could.find((one) => !had.includes(one)) ?? could[0];
    if (got === undefined) continue;
    all.push(got);
    swaps.push({ want, got });
  }
  return { causes: all, swaps };
}

/** Something breaks. */
export function breaks(game: Here, car: CarId, wanted: readonly CauseId[], before: Swap[] = []): void {
  const garage = garageOf(game, car);
  const { causes, swaps } = buildable(game, wanted, garage.had, (cause) => spoils(game, car, cause));
  for (const cause of causes) game.send({ type: 'car.break', car, cause });
  garage.had.push(...causes);
  if (swaps.length + before.length > 0) game.emit({ type: 'day.swapped', car, swaps: [...before, ...swaps] });
}

/**
 * A car nobody here has seen yet. It is as old as it is, something breaks, and its owner drives about
 * with that for so many days before they come to you.
 */
export function bringIn(game: Here, car: CarId, as: Omit<TownCar, 'driver'>, causes: readonly CauseId[], since: number): void {
  const { state, content: { cars, town } } = game;
  const { owner, colour, plate, odo, worn } = as;
  const model = cars[as.model] === undefined ? town.model : as.model;
  game.send({ type: 'car.arrive', car: { id: car, model, owner, colour, plate, odo } });
  if (worn !== undefined) game.send({ type: 'car.break', car, cause: worn });
  breaks(game, car, causes, model === as.model ? [] : [{ want: as.model, got: model }]);
  const { day } = state.clock;
  for (let ago = since; ago > 0 && !garageOf(game, car).stands; ago--) live(game, car, day - ago);
}

/** Nobody stands in their own steam day after day. After a few times the car stays where it is. */
function hasHadEnough({ state: { desk, clock } }: Here, car: CarId): boolean {
  const days = new Set((desk.roads[car] ?? []).filter(({ day, then }) => then === 'stopped' && day > clock.day - DAYS.steams.days).map(({ day }) => day));
  return days.size >= DAYS.steams.times;
}

/** The road has something to say about a car. Whether that is your doing the jobs know. */
export function hearRoad(game: Here, car: CarId, troubles: readonly Trouble[]): void {
  const bad = troubles.filter(({ what }) => !DAILY.includes(what.type));
  if (bad.length === 0) return;
  const worst = bad.reduce((a, b) => (WORSE.indexOf(b.then) > WORSE.indexOf(a.then) ? b : a));
  const garage = garageOf(game, car);
  garage.stands ||= worst.then === 'stranded' || worst.then === 'got help' || hasHadEnough(game, car);
  if (dueOf(game, car) !== undefined) return;
  const { ill } = garage;
  if (ill !== null && WORSE.indexOf(ill.then) >= WORSE.indexOf(worst.then)) return;
  garage.ill = { day: ill?.day ?? game.state.clock.day, what: worst.what.type, slot: 'slot' in worst.what ? worst.what.slot : null, then: worst.then };
}

/** The car is as it should be, as far as anybody knows. */
export function well(game: Here, car: CarId): void {
  Object.assign(garageOf(game, car), { ill: null, stands: false, here: false, across: null, over: null });
}

/** They turn in at the glass door. He gets round to it in the evening. */
export function goAcross(game: Here, car: CarId, why: Elsewhere): void {
  const garage = garageOf(game, car);
  if (garage.across !== null) return;
  garage.across = why;
  game.emit({ type: 'day.across', who: game.state.cars[car]!.owner, car, why });
}

/**
 * Doktor Cengiz opens the bonnet, says "tss" and shows the owner what he has found. Then he changes it,
 * and prints it out. What they were going to say to you about the car they have said to him. What you
 * have lied to them about, and what he has told them about you, they'll say to you. A stranger doesn't
 * drive all that way for a bill.
 */
export function mendAcross(game: Here, car: CarId): SlotId[] {
  const { plan: { rival }, town } = game.content;
  game.send({ type: 'job.away', car, mended: town.cars[car] !== undefined });
  game.send({ type: 'job.look', car, by: rival, via: 'mechanic' });
  const garage = garageOf(game, car);
  const dead = garage.stands || (garage.ill !== null && garage.ill.then !== 'drove on');
  const parts = putRight(game, car, rival);
  well(game, car);
  garage.over = game.state.clock.day;
  // What it says at the top of the bill is what cost most. That needn't be what it was.
  if (dead) garage.bill = { part: parts.length === 0 ? null : game.state.cars[car]!.parts[parts.reduce((a, b) => (costOf(game, car, [b]) > costOf(game, car, [a]) ? b : a))]!.kind };
  game.emit({ type: 'day.mended', who: game.state.cars[car]!.owner, car, by: rival, parts, cost: 0 });
  return parts;
}

/** What parts cost you at Nurten's. */
export const costOf = ({ state: { cars }, content: { prices } }: Here, car: CarId, parts: readonly SlotId[]): number =>
  parts.reduce((sum, slot) => sum + (prices.kinds[cars[car]!.parts[slot]!.kind]?.part.original ?? 0), 0);

/** A stranger drives home, and home is somewhere else. */
export function farewell(game: Here, car: CarId): void {
  game.send({ type: 'job.away', car });
  game.send({ type: 'car.leave', car });
  delete game.state.days.cars[car];
}
