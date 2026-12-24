/**
 * Somebody who drives the loop the way people here do: as fast as each stretch is usually taken, off
 * the gas in good time, and standing at a red light. For tests, tools, and an owner on their way home.
 */
import { clamp } from '../num.ts';
import { ahead, along, lineOf } from '../car/lane.ts';
import type { CarRun } from '../car/run.ts';

/** m/s² the engine slows a car with once the foot is off, and that all four brakes make at full pedal. */
const ENGINE = 0.6;
const BRAKES = 8.8;
/** m/s² for a red light, and the metres one leaves to the line. */
const FIRMLY = 2.4;
const SHORT = 2;
/** Metres from which one sees that it is red. */
const SEES = 60;
/** Nobody floors it on the way to the baker's. */
const FOOT = 0.75;

/** What they ask of the car right now. Called as often as somebody thinks of it, ten times a second is plenty. */
export function drivePace(run: CarRun, dt: number): void {
  const { live } = run;
  const { road, hold, wheel, speed } = live;
  if (road === null || !live.running) return;
  const lane = run.kit.loop.lanes[road.way === 1 ? 0 : 1];
  const line = lineOf(run.kit.loop, lane);
  const square = along(line.easy, lane.step, road.along + 0.3 * speed);
  let wants = Math.sqrt(square);
  // How fast that changes on the way is the braking it takes.
  let slows = Math.max(0, square - along(line.easy, lane.step, road.along + 0.3 * speed + 2)) / 4;
  const light = ahead(line, road.along, lane.light) - SHORT;
  if (road.red > 0 && light < SEES) {
    const stops = Math.sqrt(2 * FIRMLY * Math.max(0, light));
    if (stops < wants) [wants, slows] = [stops, FIRMLY];
  }
  const off = wants - speed;
  const brakes = slows - ENGINE - 0.8 * off;
  hold.brake = off < 0.3 && brakes > 0.2 ? clamp(brakes / BRAKES, 0, 0.7) : 0;
  wheel.foot = hold.brake > 0 ? 0.6 * wheel.foot : clamp(wheel.foot + 0.06 * off * dt, 0, FOOT);
  hold.gas = hold.brake > 0 ? 0 : clamp(wheel.foot + 0.16 * off, 0, FOOT);
  if (wants < 1 && speed < 1) Object.assign(hold, { gas: 0, brake: 0.35 });
}
