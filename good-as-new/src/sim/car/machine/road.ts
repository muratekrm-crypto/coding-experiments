/**
 * The car on the road: clutch, gears, hills, air, brakes. Good enough to load an engine with and to
 * drive to the bakery; the feel of the wheel belongs to whoever builds the driving.
 */
import { clamp, line } from '../../num.ts';
import { mend } from '../patch.ts';
import { part } from '../run.ts';
import type { CarRun } from '../run.ts';
import { TURN, omega, sound } from './system.ts';
import type { System } from './system.ts';

const GRAVITY = 9.81;
const AIR = 1.2;
const ROLLS = 0.014;
/** Share of the engine's pull that arrives at the wheels. */
const GEARS = 0.9;

/** Turns of the crank per turn of the wheels. 0 in neutral. */
function ratio(run: CarRun): number {
  const { gear } = run.live.controls;
  return gear > 0 ? (run.spec.road.gears[gear - 1] ?? 0) : 0;
}

/** Newtons that hold the car back at this speed, on this slope. */
export function resists(run: CarRun, speed: number, slope: number): number {
  const { mass, drag } = run.spec.road;
  const all = mass + run.live.world.cargo;
  return all * GRAVITY * (ROLLS + slope) + 0.5 * AIR * drag * speed * speed;
}

/** Nm at the crank that keep the car at this speed in this gear. */
export function crankLoad(run: CarRun, speed: number, slope: number, gear: number): number {
  const { gears, wheel } = run.spec.road;
  return Math.max(0, (resists(run, speed, slope) * wheel) / (gears[gear - 1]! * GEARS));
}

/** The gear somebody takes at this speed, who changes at so many revs. */
export function gearFor(run: CarRun, speed: number, slope: number, revs: number): { gear: number; rpm: number } {
  const { gears, wheel } = run.spec.road;
  const wants = 1500 + 1500 * revs + 9000 * Math.max(0, slope);
  let gear = 1;
  for (let next = 2; next <= gears.length; next++) {
    if ((speed / (wheel * TURN)) * gears[next - 1]! * 60 >= wants) gear = next;
  }
  return { gear, rpm: Math.max(900, (speed / (wheel * TURN)) * gears[gear - 1]! * 60) };
}

/** One step on the road. Returns the Nm the wheels put on the crank: below zero when it has to pull. */
export function roadStep(run: CarRun, dt: number): number {
  const { live, car, spec: { road, engine } } = run;
  const { controls, world } = live;
  const all = road.mass + world.cargo;
  const turns = ratio(run);
  const own = part(run, road.clutch);
  const carries = turns === 0 || !own.fitted ? 0
    : road.carries * line(controls.clutch, 0.85, 0.15) * (1 - 0.8 * line(own.wear, 0.75, 1)) * (1 - 0.6 * own.dirt);

  let atCrank = 0;
  if (carries > 0) {
    // What it would take to bring both sides to one speed within this step. The clutch gives that, or all it has.
    const wheels = (live.speed / road.wheel) * turns;
    const apart = omega(live.rpm) - wheels;
    const mass = (all * road.wheel ** 2) / turns ** 2;
    const meets = apart / (dt * (1 / engine.inertia + 1 / mass));
    atCrank = clamp(meets, -carries, carries);
  }

  const holds = (controls.brake * 0.9 + (controls.handbrake ? 0.45 : 0)) * all * GRAVITY;
  let speed = live.speed + (((atCrank * turns * GEARS) / road.wheel - all * GRAVITY * world.slope) / all) * dt;
  const stops = ((holds + resists(run, live.speed, 0)) / all) * dt;
  speed = Math.abs(speed) <= stops ? 0 : speed - Math.sign(speed) * stops;
  live.speed = speed;
  live.rolled = (live.rolled + (Math.abs(speed) / (road.wheel * TURN)) * dt) % 1000;
  car.odo += (Math.abs(speed) * dt) / 1000;
  return -atCrank;
}

export const road: System = {
  name: 'road',

  show(run, out) {
    const { live, spec } = run;
    out.speed = Math.abs(live.speed) * 3.6;
    out.gear = live.controls.gear;
    out.clutch = live.controls.clutch;
    out.wheels = live.rolled;
    out.needles.speed = clamp(out.speed / 160);
    out.needles.fuel = live.controls.key === 'off' ? 0 : clamp(run.car.fluids.fuel.level);
    if (out.speed < 5) return;
    for (const [slot, { node, kind }] of Object.entries(spec.slots)) {
      if (kind !== 'bearing') continue;
      const own = part(run, slot);
      const perSecond = Math.abs(live.speed) / (spec.road.wheel * TURN);
      sound(out, {
        id: slot, kind: 'hum', at: node, sync: 'wheel', phase: 0, rate: 5, hz: perSecond * 5,
        loud: (0.03 + 0.7 * own.damage * (1 - 0.8 * mend(run, slot, 'hush'))) * line(out.speed, 5, 90), bright: 0.2, rough: 0.2 + 0.6 * own.damage,
      });
    }
  },
};
