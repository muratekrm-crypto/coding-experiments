/**
 * Somebody gets married at five. At four they have to go, with their car or without, and at six everybody they
 * know comes past your door at walking pace, one behind the other, hooting. What their car does then nobody has
 * decided: it is driven for half an hour in first gear, with the lamps on, on the same machine as every other car,
 * with whatever you have done to it, and with whatever you haven't said.
 */
import { pullsOver } from '../car/age.ts';
import { chokeFor } from '../car/driver.ts';
import { needle } from '../car/machine/cooling.ts';
import { wouldStart } from '../car/machine/crank.ts';
import { cruise, rest, stop } from '../car/machine/index.ts';
import { runOf } from '../car/module.ts';
import type { CarRun } from '../car/run.ts';
import type { SlotId, ThingId } from '../car/types.ts';
import { linesOf } from '../job/bill.ts';
import type { Job } from '../job/types.ts';
import { characterOf } from '../people/opinion.ts';
import type { Character } from '../people/types.ts';
import { skyOf } from './calendar.ts';
import { leave, now } from './door.ts';
import { DAYS } from './tune.ts';
import type { Caller, Convoy, Here, Passed } from './types.ts';

const { convoy: C } = DAYS;

const jobOf = ({ state: { jobs } }: Here, { job }: Pick<Caller, 'job'>): Job | undefined => jobs.find(({ id }) => id === job);

const marries = ({ state, content }: Here, { who }: Pick<Caller, 'who'>): Character['marries'] => characterOf(state, content, who).marries;

const isTheDay = ({ state: { people, clock } }: Here, { who }: Pick<Caller, 'who'>): boolean => people[who]!.feast === clock.day;

/** Looks 120 times a second, like the door, and on nineteen days of twenty there is nothing to see. */
export function watch(game: Here): void {
  const { days } = game.state;
  if (days.stage !== 'open') return;
  for (const caller of days.callers) {
    const plan = marries(game, caller);
    if (plan === undefined || caller.stage === 'expected' || !isTheDay(game, caller)) continue;
    const job = jobOf(game, caller);
    if (caller.stage === 'gone' || (caller.stage === 'in' && job?.stage === 'done')) setsOut(game, caller, plan.past);
    else if (now(game) >= plan.goes) goes(game, caller, job);
  }
}

/** It is four o'clock. Nobody lets go of a hand for that, and nobody drives off in half a car: then it is four o'clock on foot. */
function goes(game: Here, caller: Caller, job: Job | undefined): void {
  if (caller.stage === 'door' || caller.stage === 'stool') return leave(game, caller, 'tired');
  if (job === undefined || job.stage === 'haggle' || job.stage === 'done' || caller.stays === true || job.homeIn === 0) return;
  if (job.going !== 'apart') game.send({ type: 'job.go', job: job.id });
  if (job.going === 'apart') goesOnFoot(game, caller, job);
}

/** The car stays, whatever she has said about that before. */
function goesOnFoot(game: Here, caller: Caller, job: Job): void {
  const { id: visit, who, car } = caller;
  caller.stays = true;
  delete job.going;
  Object.assign(job, { near: [], stayed: false });
  game.emit({ type: 'line.said', who, line: 'claim.overnight', facts: { stays: true, apart: true, need: null }, job: job.id });
  game.emit({ type: 'day.overnight', visit, who, car, stays: true });
}

function setsOut({ state: { days, cars } }: Here, { who, car, job, how, stays }: Caller, at: number): void {
  if (days.convoy !== undefined || cars[car] === undefined || how === 'foot' || stays === true) return;
  days.convoy = { who, car, job, at, past: null };
}

/** Whether somebody is still going to come past this evening. */
export const isDue = ({ state: { days } }: Here): boolean => days.convoy?.past === null;

/** Here they come. */
export function comes(game: Here): void {
  const { state, content } = game;
  const { convoy } = state.days;
  if (convoy === undefined || convoy.past !== null) throw new Error('Nobody is coming past');
  const minutes = convoy.at - now(game);
  if (minutes > 0) game.send({ type: 'clock.wait', minutes });
  const { who, car } = convoy;
  const run = runOf(game as unknown as Parameters<typeof runOf>[0], car);
  const hangs = trailing(run);
  const patched = Object.keys(run.car.parts).filter((slot) => run.car.parts[slot]!.patch !== null && run.car.parts[slot]!.patch!.life > 0);
  const { driver } = characterOf(state, content, who);
  const heed = pullsOver(content.drivers[driver ?? ''] ?? Object.values(content.drivers)[0]!);
  run.car.heat.ambient = skyOf(content.plan, state.clock.day).day;
  const { how, hot } = goesRound(run, heed);
  const job = jobOf(game, convoy);
  const warned = job !== undefined && wasWarned(run, job);
  const past: Passed = {
    how, needle: hot, tins: hangs !== null, warned,
    patch: patched.length === 0 ? null : patched.every((slot) => run.car.parts[slot]!.patch!.life > 0) ? 'holds' : 'gone',
    // Nobody throws flowers with both hands on a boot lid.
    bouquet: how === 'runs' ? 'now' : warned ? 'morning' : null,
  };
  convoy.past = past;
  game.emit({ type: 'convoy.passed', who, car, ...past });
  asked(game, convoy, hangs);
}

/** To the town hall, a wait, and then half an hour at the pace of whoever walks in front, standing at every corner. */
function goesRound(run: CarRun, heed: ReturnType<typeof pullsOver>): { how: Passed['how']; hot: number } {
  const { live } = run;
  let hot = 0;
  /** So many minutes at that pace. False if it doesn't get to the end of them. */
  const goes = (minutes: number, speed: number, revs: number, lights: boolean): Passed['how'] => {
    Object.assign(live.controls, { key: 'on', handbrake: false, choke: chokeFor(run.car.heat.engine), lights });
    if (!live.running && !wouldStart(run).catches) return 'stands';
    live.wheel.wish = 'drive';
    for (let gone = 0; gone < minutes * 60; gone += C.step) {
      const stops = lights && gone % C.corner < C.stands;
      if (!cruise(run, C.step, stops ? 0 : speed, 0, revs).runs) return live.boiling ? 'steams' : 'stands';
      hot = Math.max(hot, needle(run));
      if (heed(run, C.step)) return 'steams';
    }
    return 'runs';
  };
  let how = goes(C.there.minutes, C.there.speed, C.there.revs, false);
  stop(run);
  if (how === 'runs') {
    rest(run, C.waits * 60);
    how = goes(C.minutes, C.speed, C.revs, true);
  }
  stop(run);
  live.controls.lights = false;
  return { how, hot };
}

/** Whatever still hops along behind it. */
const trailing = ({ car, kit }: CarRun): ThingId | null => car.strangers.find(({ what }) => (kit.things[what]!.trails ?? 0) > 0)?.what ?? null;

/** You had said something about the water, one way or another: it was on the bill, or it was coming. */
function wasWarned({ spec: { cooling } }: CarRun, job: Job): boolean {
  const wet: readonly SlotId[] = [cooling.cap, cooling.radiator, cooling.thermostat, cooling.housing, cooling.pump, ...cooling.hoses];
  return linesOf(job).some(({ slot }) => slot !== null && wet.includes(slot))
    || (job.said?.slot != null && wet.includes(job.said.slot)) || (job.told ?? []).some(({ slot }) => slot !== null && wet.includes(slot));
}

/** Whoever has tied something to a car wants it back, or wants to know what they have missed. */
function asked(game: Here, { car, job: id }: Convoy, hangs: ThingId | null): void {
  const thing = hangs ?? game.state.jobs.find((job) => job.id === id)?.things?.find(({ what }) => (game.content.things[what]!.trails ?? 0) > 0)?.what;
  if (thing === undefined) return;
  const { strangers } = game.state.cars[car]!;
  for (const { what, where, whose } of [...strangers]) if (what === thing && whose !== null) game.send({ type: 'tool.take', car, by: whose, what, where });
  game.send({ type: 'job.learn', car, thing });
}
