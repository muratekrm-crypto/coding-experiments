/**
 * What the road alone shakes out of a car: a few stretches of the loop at the pace everybody takes
 * them, with the springs and whatever hangs, rolls or sits loose at work, and the engine only turning
 * as fast as it would have to. A whole lap on the real machine says the same and costs fifty times as
 * much, so this is what an owner remembers of a week of driving.
 *
 * The road does the same to every car of a model, whatever is wrong with it: how fast it goes there, how it
 * leans and what comes up through its springs. So that part is driven once, and after that only what
 * hangs, rolls or sits loose has to answer to it. A car on which nothing does isn't taken out at all.
 */
import { ahead, along, lineOf, placeAt, surfaceAt } from '../car/lane.ts';
import { byEar } from '../car/observe/ears.ts';
import type { Heard } from '../car/observe/types.ts';
import { buzzes, hangerHolds, looseStep, settleDown, shaken } from '../car/machine/loose.ts';
import { signals } from '../car/machine/index.ts';
import { moveAlong, rideStep } from '../car/machine/ride.ts';
import { gearFor } from '../car/machine/road.ts';
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import { flat } from '../car/still.ts';
import type { CarSpec, Loop, OnTheRoad, PlaceId, Ride, Surface } from '../car/types.ts';
import { setOut } from './trip.ts';

const DT = 1 / 120;
/** Steps between two moments of listening to something that goes on. */
const LISTENS = 10;
/** Metres before a place at which a stretch begins. */
const BEFORE = 20;
/** m/s² for a red light, for setting off again, and the metres a second at which there is no more than that much power. */
const STOPS = 2.4;
const GOES = 3;
const POWER = 12;

/** What a stretch of road does to a car. `stopping` is setting off again as well, `speed` whatever only comes at one speed. */
export type Trial = 'bends' | 'bumps' | 'stopping' | 'speed';

/** `most`: metres of a place after which nothing new happens. */
const STRETCHES: readonly { place: PlaceId; as: Trial; most: number }[] = [
  { place: 'grating', as: 'bumps', most: 40 },
  { place: 'cobbles', as: 'bumps', most: 50 },
  { place: 'quince', as: 'bends', most: 60 },
  // From slow to fast through three gears: at some moment every engine and every wheel turns as something loose would like it to.
  { place: 'straight', as: 'speed', most: 130 },
  { place: 'light', as: 'stopping', most: 20 },
];

export interface Shaken {
  heard: Heard;
  /** Loudness of all its blows together, or of all the moments it could be heard, by what brought it on. */
  by: Record<Trial, number>;
  hz: number;
}

/** What the road and the brakes do to a car in one step, and where it is then. */
interface Moment {
  readonly speed: number;
  readonly slope: number;
  readonly under: Surface;
  readonly ride: Ride;
  readonly road: Pick<OnTheRoad, 'along' | 'aside' | 'nose' | 'driven'>;
  /** At the place this is about, and not in the bend before it. */
  readonly there: boolean;
}

interface Way {
  readonly spec: CarSpec;
  readonly cargo: number;
  readonly stretches: readonly { readonly as: Trial; readonly moments: readonly Moment[] }[];
  /** A pipe with all of its hangers strikes nothing on it. */
  readonly quiet: boolean;
}

/** The loops that have been driven, each with whatever cars have been round it. */
const ways = new WeakMap<Loop, Way[]>();

function wayOf({ spec, kit: { loop }, live: { world: { cargo } } }: CarRun, drive: () => Omit<Way, 'spec' | 'cargo'>): Way {
  const known = ways.get(loop) ?? [];
  ways.set(loop, known);
  let way = known.find((one) => one.spec === spec && one.cargo === cargo);
  if (way === undefined) known.push(way = { spec, cargo, ...drive() });
  return way;
}

/** Puts a car where it is at one moment of a stretch. */
function at({ live }: CarRun, { speed, slope, under, ride, road }: Moment): void {
  Object.assign(live, { speed, under, ride });
  live.world.slope = slope;
  Object.assign(live.road!, road);
}

/** Takes a copy of a car over all the stretches, at the pace everybody takes them. */
function driven(from: CarRun): Omit<Way, 'spec' | 'cargo'> {
  const run = fork(from);
  setOut(run);
  const { live, kit: { loop } } = run;
  const [lane] = loop.lanes;
  const line = lineOf(loop, lane);
  const road = live.road!;
  const stretches = STRETCHES.flatMap(({ place, as, most }) => {
    const there = lane.places[place];
    if (there === undefined) return [];
    Object.assign(road, { along: ahead(line, BEFORE, there.from), aside: 0, nose: 0 });
    live.ride = flat();
    live.speed = Math.sqrt(along(line.easy, lane.step, road.along));
    let left = BEFORE + Math.min(most, ahead(line, there.from, there.to));
    let halted = as !== 'stopping';
    const moments: Moment[] = [];
    while (left > 0) {
      const before = live.speed;
      const square = along(line.easy, lane.step, road.along);
      const stop = halted ? Infinity : 2 * STOPS * Math.max(0, ahead(line, road.along, lane.light) - 0.5);
      const wants = Math.sqrt(Math.min(square, stop));
      live.speed = Math.max(before - 1.5 * STOPS * DT, Math.min(wants, before + Math.min(GOES, POWER / Math.max(1, before)) * DT));
      if (live.speed < 0.6 && !halted) [halted, live.speed] = [true, 0];
      live.ride.surge = (live.speed - before) / DT;
      live.under = surfaceAt(lane, road);
      const was = road.driven;
      moveAlong(run, along(line.bends, lane.step, road.along), DT);
      left -= road.driven - was;
      rideStep(run, DT);
      const { ride: { front, rear, ...ride }, speed, under, world: { slope } } = live;
      const { aside, nose, driven: far } = road;
      moments.push({
        speed, under, slope, ride: { ...ride, front: { ...front }, rear: { ...rear } },
        road: { along: road.along, aside, nose, driven: far }, there: placeAt(lane, road.along) === place,
      });
    }
    return [{ as, moments }];
  });
  run.car.strangers = [];
  for (const { slot } of run.spec.exhaust.hangers) Object.assign(run.car.parts[slot]!, { fitted: true, damage: 0 });
  const quiet = stretches.every(({ moments }) => {
    settleDown(run);
    return moments.every((moment) => {
      at(run, moment);
      return looseStep(run, DT) === 0;
    });
  });
  return { stretches, quiet };
}

/** `revs`: how high whoever drives it lets the engine turn. */
export function glide(from: CarRun, revs: number): Shaken[] {
  const { stretches, quiet } = wayOf(from, () => driven(from));
  const { spec: { exhaust, tins } } = from;
  const strikes = !quiet || from.car.strangers.length > 0 || exhaust.hangers.some(({ slot }) => hangerHolds(from, slot) < 1);
  // What gives nothing to a hand that shakes it buzzes at no speed.
  if (!strikes && tins.every(({ slot }) => shaken(from, slot)!.mm === 0)) return [];
  const run = fork(from);
  const { live } = run;
  const found = new Map<string, Shaken>();
  const listen = (kinds: readonly string[], as: Trial): void => {
    const out = signals(run);
    for (const heard of byEar(run, out, 'cabin')) {
      if (!kinds.includes(heard.kind)) continue;
      const id = `${heard.kind}/${heard.beat}`;
      const same = found.get(id) ?? { heard, by: { bends: 0, bumps: 0, stopping: 0, speed: 0 }, hz: 0 };
      if (heard.loud >= same.heard.loud) {
        const most = out.noises.filter(({ kind }) => kind === heard.kind).reduce((a, b) => (b.loud > a.loud ? b : a));
        Object.assign(same, { heard, hz: most.hz });
      }
      same.by[as] += heard.loud;
      found.set(id, same);
    }
  };

  setOut(run);
  for (const { as, moments } of stretches) {
    settleDown(run);
    let struck = 0;
    moments.forEach((moment, i) => {
      const listens = i % LISTENS === 0;
      if (!strikes && !listens) return;
      at(run, moment);
      if (strikes) {
        const hit = looseStep(run, DT);
        // Each blow is listened to once, and what the bend before a place has done doesn't count for the place.
        if (hit > struck + 0.08 && moment.there) listen(['clunk'], as);
        struck = Math.max(hit, struck * 0.9);
      }
      if (!listens) return;
      const { rpm } = gearFor(run, moment.speed, moment.slope, revs);
      live.rpm = rpm;
      live.mean.rpm = rpm;
      if (tins.some((tin) => buzzes(run, tin) > 0.1)) listen(['rattle'], 'speed');
    });
  }
  return [...found.values()];
}
