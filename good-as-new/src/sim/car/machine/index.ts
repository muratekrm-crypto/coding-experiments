/**
 * The whole machine. `step` is one tick of a live car, `cruise` a stretch of a journey nobody
 * watches, `rest` time spent standing with the engine off. `signals` says what comes out of it.
 */
import { toward } from '../../num.ts';
import { chokeFor } from '../driver.ts';
import { shaking, tempOf, wetAt } from '../places.ts';
import { wearPatches } from '../patch.ts';
import type { CarRun } from '../run.ts';
import type { Signals } from '../signals.ts';
import { flat } from '../still.ts';
import { air, fuel, mileage, wetness } from './dirt.ts';
import { belt, beltDrive, beltMean } from './belt.ts';
import { cooling, ticksAway } from './cooling.ts';
import { engine, idle, settle, turn } from './crank.ts';
import { electric, electrics } from './electric.ts';
import { exhaust, goesOff } from './exhaust.ts';
import { loose, looseStep, settleDown } from './loose.ts';
import { oil, oilPressure, seized } from './oil.ts';
import { rideStep, springs } from './ride.ts';
import { crankLoad, gearFor, road, roadStep } from './road.ts';
import { ignition } from './spark.ts';
import type { System } from './system.ts';
import { valves } from './valves.ts';

/** The order they are worked out in: from what drives to what is driven. */
const SYSTEMS: readonly System[] = [
  electrics, engine, ignition, valves, beltDrive, oil, exhaust, cooling, fuel, road, springs, loose, wetness, mileage, air,
];

/** Seconds between two looks at things that change slowly. */
const OFTEN = 0.1;

function slowly(run: CarRun, dt: number): void {
  for (const system of SYSTEMS) system.slow?.(run, dt);
  wearPatches(run, dt);
}

/** One tick of a live car. `dt` is the fixed step of the game. */
export function step(run: CarRun, dt: number): void {
  const { live } = run;
  electric(run, dt);
  const hangs = belt(run, dt);
  turn(run, dt, hangs, roadStep(run, dt));
  rideStep(run, dt);
  looseStep(run, dt);
  goesOff(run, dt);
  live.oil = toward(live.oil, oilPressure(run), dt, 0.35);
  if (live.bakes > 0) ticksAway(run, dt);
  if (live.soap !== null && (live.soap.left -= dt) <= 0) live.soap = null;
  live.due += dt;
  if (live.due < OFTEN) return;
  slowly(run, live.due);
  live.due = 0;
}

/**
 * A stretch on the road or standing with the engine on. Returns the speed that came of it, in m/s,
 * and whether the engine is still running.
 */
export function cruise(run: CarRun, dt: number, speed: number, slope: number, revs: number): { speed: number; runs: boolean } {
  const { live } = run;
  if (seized(run)) return { speed: 0, runs: false };
  live.world.slope = slope;
  // Whoever sits inside pushes the choke in as it warms up.
  if (live.wheel.wish !== 'nothing') live.controls.choke = chokeFor(run.car.heat.engine);
  const hangs = beltMean(run, dt);
  electric(run, dt);
  let made = speed;
  if (speed <= 0) {
    if (idle(run, dt, hangs) === 0) return { speed: 0, runs: false };
    live.controls.gear = 0;
  } else {
    // Whoever can't hold the speed goes slower until it can be held.
    for (let tries = 0; tries < 6; tries++) {
      const { gear, rpm } = gearFor(run, made, slope, revs);
      live.controls.gear = gear;
      const has = settle(run, dt, rpm, crankLoad(run, made, slope, gear), hangs);
      if (has > 0.97) break;
      if (made < 2.5) return { speed: 0, runs: false };
      made *= Math.max(0.7, has);
    }
  }
  live.speed = made;
  live.oil = oilPressure(run);
  run.car.odo += (made * dt) / 1000;
  slowly(run, dt);
  return { speed: made, runs: true };
}

/** Time that passes while nobody looks, whatever the car is doing. */
export function wait(run: CarRun, seconds: number): void {
  let left = seconds;
  while (left > 0 && run.live.running) {
    const dt = Math.min(left, 15);
    if (!cruise(run, dt, 0, run.live.world.slope, 0).runs) {
      stop(run);
      run.tell({ type: 'engine.died' });
    }
    left -= dt;
  }
  if (left <= 0) return;
  // Whoever was still holding the key has let go of it.
  if (run.live.controls.key === 'start') run.live.controls.key = 'on';
  rest(run, left);
}

/** Time with the engine off. Any length: it is lived through in bigger and bigger steps. */
export function rest(run: CarRun, seconds: number): void {
  stand(run);
  let left = seconds;
  for (let dt = 5; left > 0; dt = Math.min(1800, dt * 1.5)) {
    const now = Math.min(left, dt);
    electric(run, now);
    slowly(run, now);
    left -= now;
  }
}

/** Key off, and everything that turned has come to rest. */
export function stop(run: CarRun): void {
  Object.assign(run.live.controls, { key: 'off', throttle: 0, choke: 0, gear: 0 });
  Object.assign(run.live, { road: null, under: 'asphalt' });
  run.live.wheel.wish = 'nothing';
  stand(run);
}

/** Everything that turned has come to rest. */
function stand(run: CarRun): void {
  const { live } = run;
  Object.assign(live, {
    running: false, rpm: 0, surge: 0, manifold: 1, slip: 0, oil: 0, speed: 0, unburnt: 0, pop: 0,
    magnet: 0, drops: false, clicks: 0, pull: 0, ride: flat(),
  });
  settleDown(run);
  Object.assign(live.mean, { rpm: 0, fill: 0, fuel: 0, raw: 0, drips: 0, uneven: 0 });
  for (const now of live.cylinders) Object.assign(now, { gas: 0, work: 0, push: 0, snap: 0 });
}

/** What the car gives off right now. */
export function signals(run: CarRun): Signals {
  const { live } = run;
  const out: Signals = {
    rpm: 0, crank: 0, cyl: [], throttle: 0, load: 0, speed: 0, gear: 0, clutch: 0,
    noises: [],
    smoke: { white: 0, blue: 0, black: 0, steam: [] },
    shake: { amp: shaking(run), uneven: live.running ? live.mean.uneven : 0 },
    needles: { temp: 0, charge: 0, oil: 0, fuel: 0, speed: 0 },
    heater: 0,
    lamps: { charge: 0, oil: 0, hand: 0, head: 0 },
    slotTemp: (slot) => tempOf(run, slot),
    slotWet: (slot) => wetAt(run, slot),
    engine: { spark: 0, heat: 0, gap: [], hole: 0, oil: 1, starter: 0, lash: [], fan: 0 },
    belt: { slip: 0, load: 0, wet: 0, tension: 0, turns: 0 },
    wheels: 0,
    ride: { bump: { front: 0, rear: 0 }, sway: 0, surge: 0, roll: 0, pitch: 0, lift: { front: 0, rear: 0 } },
    road: null,
    sparks: [],
    smells: { rubber: 0, petrol: 0, sweet: 0, oil: 0, exhaust: 0, paint: 0 },
  };
  for (const system of SYSTEMS) system.show?.(run, out);
  return out;
}
