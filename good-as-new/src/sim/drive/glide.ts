/**
 * What the road alone shakes out of a car: a few stretches of the loop at the pace everybody takes
 * them, with the springs and whatever hangs, rolls or sits loose at work, and the engine only turning
 * as fast as it would have to. A whole lap on the real machine says the same and costs fifty times as
 * much, so this is what an owner remembers of a week of driving.
 */
import { ahead, along, lineOf, placeAt, surfaceAt } from '../car/lane.ts';
import { byEar } from '../car/observe/ears.ts';
import type { Heard } from '../car/observe/types.ts';
import { buzzes, looseStep, settleDown } from '../car/machine/loose.ts';
import { signals } from '../car/machine/index.ts';
import { moveAlong, rideStep } from '../car/machine/ride.ts';
import { gearFor } from '../car/machine/road.ts';
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import { flat } from '../car/still.ts';
import type { PlaceId } from '../car/types.ts';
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

/** `revs`: how high whoever drives it lets the engine turn. */
export function glide(from: CarRun, revs: number): Shaken[] {
  const run = fork(from);
  const { live, kit: { loop } } = run;
  const [lane] = loop.lanes;
  const line = lineOf(loop, lane);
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
  for (const { place, as, most } of STRETCHES) {
    const there = lane.places[place];
    if (there === undefined) continue;
    const road = live.road!;
    Object.assign(road, { along: ahead(line, BEFORE, there.from), aside: 0, nose: 0 });
    live.ride = flat();
    settleDown(run);
    live.speed = Math.sqrt(along(line.easy, lane.step, road.along));
    let left = BEFORE + Math.min(most, ahead(line, there.from, there.to));
    let halted = as !== 'stopping';
    let struck = 0;
    for (let i = 0; left > 0; i++) {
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
      const hit = looseStep(run, DT);
      // Each blow is listened to once, and what the bend before a place has done doesn't count for the place.
      if (hit > struck + 0.08 && placeAt(lane, road.along) === place) listen(['clunk'], as);
      struck = Math.max(hit, struck * 0.9);
      if (i % LISTENS !== 0) continue;
      const { rpm } = gearFor(run, live.speed, live.world.slope, revs);
      live.rpm = rpm;
      live.mean.rpm = rpm;
      if (run.spec.tins.some((tin) => buzzes(run, tin) > 0.1)) listen(['rattle'], 'speed');
    }
  }
  return [...found.values()];
}
