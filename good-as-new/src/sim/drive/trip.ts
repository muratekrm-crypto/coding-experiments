/** Setting out on the loop, and coming home from it. */
import { lineOf } from '../car/lane.ts';
import { stop } from '../car/machine/index.ts';
import { settleDown } from '../car/machine/loose.ts';
import type { CarRun } from '../car/run.ts';
import { flat, offTheRoad } from '../car/still.ts';
import type { Hold } from '../car/types.ts';

/** From the kerb in our street, with the nose towards the arch. */
export function setOut(run: CarRun, way: 1 | -1 = 1): void {
  const { live, spec, kit: { loop } } = run;
  const lane = loop.lanes[way === 1 ? 0 : 1];
  // The place of a car in the street is that of its middle, and the lane knows its rear axle.
  live.road = {
    way, along: lineOf(loop, lane).long - spec.road.ride.base / 2, aside: 0, nose: 0, driven: 0, red: 0, turning: 0, shifts: 0, into: 1,
  };
  live.hold = offTheRoad().hold;
  live.wheel = { wish: 'road', aim: 0, time: 0, tries: 0, foot: 0 };
  Object.assign(live.controls, { gear: 0, clutch: 1, brake: 0, throttle: 0, steer: 0, handbrake: false });
}

/** Back at the kerb. If the engine was running, it still is. */
export function comeIn(run: CarRun): void {
  const { live } = run;
  Object.assign(live, { road: null, under: 'asphalt', speed: 0, ride: flat() });
  live.world.slope = 0;
  live.wheel.wish = live.running ? 'idle' : 'nothing';
  Object.assign(live.controls, { key: live.running ? 'on' : 'off', gear: 0, clutch: 0, brake: 0, throttle: 0, steer: 0, handbrake: true });
  settleDown(run);
}

/**
 * Somebody has got to where they were going, and turned the key back. Nobody watches an engine that isn't
 * in the shop, so one that was still turning in the books would turn until the tank is dry.
 */
export function park(run: CarRun): void {
  comeIn(run);
  stop(run);
  run.live.controls.lights = false;
  run.live.finger = null;
}

/** What whoever drives asks for from now on. Whatever is left out stays as it was. */
export function ask(run: CarRun, { gas, brake, steer, clutch, gear, engine }: Partial<Hold>): void {
  const { hold } = run.live;
  const between = (low: number, x: number | undefined, was: number): number => (x === undefined ? was : Math.min(1, Math.max(low, x)));
  Object.assign(hold, {
    gas: between(0, gas, hold.gas), brake: between(0, brake, hold.brake), steer: between(-1, steer, hold.steer),
    clutch: between(0, clutch, hold.clutch), engine: engine ?? hold.engine,
    gear: gear === undefined ? hold.gear : gear === null ? null : Math.min(run.spec.road.gears.length, Math.max(-1, Math.round(gear))),
  });
}
