/**
 * How a car lies on its springs, and what whoever sits in it feels. Each axle carries its half of the
 * body on two springs and two tyres; braking pushes the front half down and lifts the rear one, a bend
 * leans it outwards. That is a small model, and it is enough: the lean, the dive and the jolt that
 * comes over the front wheels first are all in it.
 *
 * Everything that hangs, rolls or sits loose lives from what is worked out here, and so can tyres,
 * dampers and joints: they change the numbers of an `AxleSpec`, and the rest follows.
 */
import { clamp } from '../../num.ts';
import { ahead, along, lineOf, placeAt, pointAt, rough } from '../lane.ts';
import type { CarRun } from '../run.ts';
import { flat } from '../still.ts';
import type { AxleSpec, Bounce, Lane } from '../types.ts';
import type { System } from './system.ts';

const GRAVITY = 9.81;
/** Metres of grass beside the road before there is a hedge. */
const VERGE = 3.5;
/** Below this nothing moves any more: metres, and metres a second. */
const RESTS = 2e-5;

/** The lane a car is on, or null. */
export const laneOf = (run: CarRun): Lane | null =>
  (run.live.road === null ? null : run.kit.loop.lanes[run.live.road.way === 1 ? 0 : 1]);

/** One axle for one step. `load`: newtons that braking puts on its springs or takes off them. */
function bounce(now: Bounce, spec: AxleSpec, tyres: number, half: number, road: number, load: number, dt: number): void {
  const springs = spec.spring * (now.wheels - now.body) + spec.damper * (now.jumps - now.rises);
  // A tyre can push. It can't hold on to the road, so a wheel that is thrown up hard enough leaves it.
  const tyre = Math.max(-(half + spec.mass) * GRAVITY, tyres * (road - now.wheels));
  now.jumps += ((tyre - springs) / spec.mass) * dt;
  now.wheels += now.jumps * dt;
  now.bump = (springs + load) / half;
  now.rises += now.bump * dt;
  now.body += now.rises * dt;
}

const still = ({ body, rises, wheels, jumps }: Bounce): boolean =>
  Math.abs(body) + Math.abs(wheels) < RESTS && Math.abs(rises) + Math.abs(jumps) < RESTS;

/** One step of the body. `surge` and `sway` have been set by whatever moves the car. */
export function rideStep(run: CarRun, dt: number): void {
  const { live, spec: { road: { mass, ride: spec } } } = run;
  const { ride, road, world } = live;
  const { front, rear } = ride;
  if (live.speed === 0 && ride.surge === 0 && still(front) && still(rear) && Math.abs(ride.roll) + Math.abs(ride.rolls) < RESTS) {
    if (front.bump !== 0 || rear.bump !== 0 || ride.roll !== 0) live.ride = flat();
    return;
  }
  const body = mass + world.cargo - spec.front.mass - spec.rear.mass;
  const half = body / 2;
  let [before, behind, tilt] = [0, 0, 0];
  const lane = laneOf(run);
  if (road !== null && lane !== null) {
    const line = lineOf(run.kit.loop, lane);
    const grass = live.under === 'grass' ? run.kit.loop.surfaces.grass : null;
    before = rough(lane, line, road.along + spec.base, 0, grass);
    behind = rough(lane, line, road.along, 0, grass);
    // The two sides of a car never meet the same stone.
    tilt = rough(lane, line, road.along + spec.base, 71.3, grass) - before;
  }
  const dive = (body * ride.surge * spec.high) / spec.base;
  bounce(front, spec.front, spec.tyres, half, before, dive, dt);
  bounce(rear, spec.rear, spec.tyres, half, behind, -dive, dt);
  const leans = -body * ride.sway * spec.arm - spec.leans * (ride.roll - 0.35 * tilt) - spec.sways * ride.rolls;
  ride.rolls += (leans / spec.inertia) * dt;
  ride.roll += ride.rolls * dt;
}

/** Moves a car along its lane, and says how hard that pushes sideways. `bend`: 1/m to the left. */
export function moveAlong(run: CarRun, bend: number, dt: number): void {
  const { live, kit: { loop } } = run;
  const { road, speed } = live;
  const lane = laneOf(run);
  if (road === null || lane === null) return;
  const line = lineOf(loop, lane);
  const turns = along(line.bends, lane.step, road.along);
  const goes = (speed * Math.cos(road.nose)) / Math.max(0.3, 1 + road.aside * turns);
  road.along = ahead(line, 0, road.along + goes * dt);
  road.aside -= speed * Math.sin(road.nose) * dt;
  road.nose += (speed * bend - goes * turns) * dt;
  const { left, right } = pointAt(lane, road.along);
  // Nobody gets through the hedge. They come to stand along it.
  if (road.aside > right + VERGE || road.aside < -left - VERGE) {
    road.aside = clamp(road.aside, -left - VERGE, right + VERGE);
    road.nose *= Math.exp(-6 * dt);
  }
  road.driven += Math.abs(speed) * dt;
  live.ride.sway = -speed * speed * bend;
  live.world.slope = along(line.climbs, lane.step, road.along) * Math.cos(road.nose);
}

/** Radians its nose hangs lower than its tail. */
export const pitchOf = (run: CarRun): number => {
  const { ride } = run.live;
  return (ride.rear.body - ride.front.body) / run.spec.road.ride.base;
};

export const springs: System = {
  name: 'ride',
  show(run, out) {
    const { live } = run;
    const { ride, road } = live;
    out.ride = {
      bump: { front: ride.front.bump, rear: ride.rear.bump }, sway: ride.sway, surge: ride.surge,
      roll: ride.roll, pitch: pitchOf(run), lift: { front: ride.front.body, rear: ride.rear.body },
    };
    const lane = laneOf(run);
    if (road === null || lane === null) return;
    out.road = { place: placeAt(lane, road.along), under: live.under, steer: live.controls.steer, red: road.red > 0 };
  },
};
