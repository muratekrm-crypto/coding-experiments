/**
 * What somebody hears who takes a car round the loop, place by place. Driven on a copy, with the same
 * machine and the same hands and feet as the real thing, so it is a real drive that nobody has to
 * wait for.
 */
import { lineOf, placeAt } from '../car/lane.ts';
import { gearFor } from '../car/machine/road.ts';
import { signals, step } from '../car/machine/index.ts';
import { drive } from '../car/driver.ts';
import { byEar } from '../car/observe/ears.ts';
import { Beside } from '../car/observe/stops.ts';
import type { Stopped } from '../car/observe/stops.ts';
import type { Heard } from '../car/observe/types.ts';
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { PlaceId } from '../car/types.ts';
import { drivePace } from './pace.ts';
import { setOut } from './trip.ts';

const DT = 1 / 120;
/** Steps between two looks at the road, and between two moments of listening. A blow has died away after ten of the latter. */
const THINKS = 12;
const LISTENS = 4;
/** Steps between two looks at the dials and out over the bonnet. */
const GLANCES = 240;
const A_SECOND = 1 / (LISTENS * DT);
/**
 * Seconds, all the way round, after which one has heard something that goes on. What only rings at one speed is
 * gone again in a moment at every place, and whoever drove has heard it all the same, where it was there longest.
 */
const HEARD = 0.2;
/** Seconds after which somebody gives up on a car that doesn't get round. */
const PATIENCE = 260;
/** m/s² sideways from which one would say that one is in a bend. */
const BENDS = 1.2;
/** Metres before a place at which one is up to speed. */
const RUN_UP = 45;

/** A noise at one place of the loop. */
export interface OnTheWay extends Heard {
  /** How often it struck, for something that strikes. 0 for something that goes on. */
  times: number;
  /** Share of the time one was there that it could be heard. */
  share: number;
  /** Revs and km/h between which it was heard, if it was gone below and above. */
  between: { rpm: [number, number] | null; kmh: [number, number] | null };
}

export interface Lap {
  places: Record<PlaceId, OnTheWay[]>;
  /** m/s² with the foot down on the straight, over a second. 0 if nobody got there. */
  pulls: number;
  /** Whether it got to the end by itself. */
  home: boolean;
  seconds: number;
  /** What made whoever drove pull over. */
  stopped: Stopped | null;
}

/** One noise at one place, while it is being listened to. */
interface Trace {
  heard: Heard;
  looks: number;
  loud: number;
  peak: number;
  last: number;
  times: number;
}

/** Everything one noise has done over the whole lap: at which revs and speeds it was there, and at which it wasn't. */
interface Band {
  there: [number, number][];
  gone: [number, number][];
}

const nameOf = ({ kind, beat, from }: Heard): string => `${kind}/${beat}/${from}`;

/** The narrowest band of revs or speed that holds all of what was heard, or null when it was heard just as well outside. */
function bandOf({ there, gone }: Band, of: 0 | 1, widest: number): [number, number] | null {
  if (there.length < 3) return null;
  const all = there.map((one) => one[of]).sort((a, b) => a - b);
  // One look in ten at each end may be a leftover from a moment ago.
  const [low, high] = [all[Math.floor(all.length * 0.1)]!, all[Math.ceil(all.length * 0.9) - 1]!];
  if (high - low > widest) return null;
  const inside = gone.filter((one) => one[of] >= low && one[of] <= high).length;
  return gone.length > there.length && inside < 2 * there.length ? [low, high] : null;
}

/** Drives once round, or only over one place, and tells what there was to hear at the wheel. */
export function lap(from: CarRun, only: PlaceId | null = null, on = false): Lap {
  const run = fork(from);
  const { live, kit: { loop }, spec: { road: spec } } = run;
  setOut(run);
  const lane = loop.lanes[0];
  const line = lineOf(loop, lane);
  const road = live.road!;
  if (only !== null) {
    const place = lane.places[only];
    if (place === undefined) throw new Error(`Nobody knows a place called '${only}'`);
    road.along = (place.from - RUN_UP + line.long) % line.long;
    // Already rolling, in the gear one would be in.
    live.speed = Math.sqrt(line.easy[Math.floor(road.along / lane.step)]!);
    const { gear, rpm } = gearFor(run, live.speed, 0, 0.3);
    Object.assign(live.controls, { gear, clutch: 0 });
    if (live.running) live.rpm = Math.min(rpm, 60 * (live.speed / (spec.wheel * 2 * Math.PI)) * spec.gears[gear - 1]!);
  }

  const traces = new Map<string, Map<string, Trace>>();
  const bands = new Map<string, Band>();
  const looks = new Map<string, number>();
  const speeds: number[] = [];
  let pulls = 0;
  let been = false;
  let home = false;
  let steps = 0;
  const beside = new Beside(run, on ? 'on' : 'fresh');
  for (; steps < PATIENCE / DT; steps++) {
    if (steps % THINKS === 0) drivePace(run, THINKS * DT);
    drive(run, DT);
    step(run, DT);
    if (steps % GLANCES === 0) {
      beside.seconds = steps * DT;
      if (live.running && !beside.look()) break;
    }
    // It has died, and won't have it any more.
    if (!live.running && !live.hold.engine && live.speed < 0.1) break;
    if (steps % LISTENS !== 0) continue;
    const named = placeAt(lane, road.along);
    const place = named ?? (Math.abs(live.ride.sway) > BENDS ? 'bends' : null);
    if (only !== null && been && place !== only) home = true;
    if (only === null && road.driven > line.long) home = true;
    if (home) break;
    been ||= place === only;
    speeds.push(live.speed);
    if (place === 'straight' && live.hold.gas > 0.6 && speeds.length > A_SECOND) pulls = Math.max(pulls, live.speed - speeds.at(-1 - A_SECOND)!);
    if (place === null || (only !== null && place !== only)) continue;
    looks.set(place, (looks.get(place) ?? 0) + 1);
    const here = traces.get(place) ?? new Map<string, Trace>();
    traces.set(place, here);
    const now: [number, number] = [live.rpm, live.speed * 3.6];
    const all = new Map(byEar(run, signals(run), 'cabin').map((heard) => [nameOf(heard), heard]));
    for (const [name, heard] of all) {
      const trace = here.get(name) ?? { heard, looks: 0, loud: 0, peak: 0, last: 0, times: 0 };
      if (heard.loud > trace.last + 0.06) trace.times++;
      Object.assign(trace, { looks: trace.looks + 1, loud: trace.loud + heard.loud, peak: Math.max(trace.peak, heard.loud) });
      here.set(name, trace);
      if (!bands.has(name)) bands.set(name, { there: [], gone: [] });
    }
    for (const [name, trace] of here) trace.last = all.get(name)?.loud ?? 0;
    for (const [name, band] of bands) band[all.has(name) ? 'there' : 'gone'].push(now);
  }

  const all = new Map<string, { looks: number; most: number }>();
  for (const here of traces.values()) {
    for (const [name, { looks: much }] of here) {
      const so = all.get(name) ?? { looks: 0, most: 0 };
      all.set(name, { looks: so.looks + much, most: Math.max(so.most, much) });
    }
  }
  const places: Record<PlaceId, OnTheWay[]> = {};
  for (const [place, here] of traces) {
    places[place] = [...here].flatMap(([name, { heard, looks: much, loud, peak, times }]) => {
      const once = heard.beat === 'once';
      const share = much / looks.get(place)!;
      const { looks: together, most } = all.get(name)!;
      if (!once && share < 0.05 && (much < most || together < HEARD * A_SECOND)) return [];
      const band = bands.get(name)!;
      const turns = heard.beat !== 'steady' && heard.beat !== 'rapid';
      return [{
        ...heard, loud: once ? peak : loud / much, times: once ? Math.max(1, times) : 0, share,
        between: heard.beat === 'with the wheels' ? { rpm: null, kmh: bandOf(band, 1, 18) }
          : { rpm: once || !turns ? null : bandOf(band, 0, 700), kmh: null },
      }];
    }).sort((a, b) => b.loud - a.loud);
  }
  return { places, pulls, home, seconds: steps * DT, stopped: beside.stopped };
}
