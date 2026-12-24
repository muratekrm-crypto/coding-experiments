/** What it is like at each place in the car right now: how hot, how wet, how much it shakes. */
import { clamp, line } from '../num.ts';
import { part, slotSpec } from './run.ts';
import type { CarRun } from './run.ts';
import type { SlotId, Surroundings } from './types.ts';

/** Share of the thermostat's opening that lets water through to the radiator. */
export function thermostatOpen(run: CarRun): number {
  const thermostat = part(run, run.spec.cooling.thermostat);
  if (!thermostat.fitted) return 1;
  const should = line(run.car.heat.engine, 82, 92);
  return should + (thermostat.adjust - should) * clamp(thermostat.damage);
}

/** °C of a thing at this place that makes no heat of its own. */
export function heatAt(run: CarRun, { heat }: Surroundings): number {
  const { engine, rad, exhaust, ambient } = run.car.heat;
  let above = 0;
  if (heat.engine !== undefined) above += heat.engine * (engine - ambient);
  if (heat.rad !== undefined) above += heat.rad * (rad - ambient);
  if (heat.exhaust !== undefined) above += heat.exhaust * (exhaust - ambient);
  // The first hot water that gets past the thermostat already warms the whole top hose.
  if (heat.top !== undefined) above += heat.top * (rad + (engine - rad) * Math.min(1, 15 * thermostatOpen(run)) - ambient);
  return ambient + above;
}

/** By how many °C a dry bearing warms its own housing. */
export function rubbing(run: CarRun, slot: SlotId): number {
  const drive = run.spec.belt.drives.find((one) => one.slot === slot);
  if (drive === undefined) return 0;
  return 60 * part(run, slot).damage ** 1.5 * line(run.live.mean.rpm * drive.ratio * (1 - run.live.slip), 0, 4000);
}

/** °C to the touch. */
export function tempOf(run: CarRun, slot: SlotId): number {
  return heatAt(run, slotSpec(run, slot).around) + rubbing(run, slot);
}

export function wetAt(run: CarRun, slot: SlotId): number {
  return clamp(run.car.grime[slotSpec(run, slot).region]!.wet);
}

/** How hard the road shakes a car, against an ordinary one. */
export const jolts = (run: CarRun): number => run.kit.loop.surfaces[run.live.under].shakes;

/** How much the engine shakes its mounts: 0 still, 1 a teaspoon jumps out of the glass. */
export function shaking(run: CarRun): number {
  const { rpm, uneven } = run.live.mean;
  if (rpm < 30) return 0;
  const roll = 0.16 + 0.1 * line(rpm, 1500, 6000);
  // Below about a thousand the engine rocks on its rubbers; faster, it hasn't got the time.
  return clamp(roll + uneven * (1.5 - 0.9 * line(rpm, 700, 3000)));
}
