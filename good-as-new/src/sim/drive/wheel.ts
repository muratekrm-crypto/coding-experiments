/**
 * Hands and feet on the loop. Whoever drives asks for something (`Hold`): more gas, a little to the
 * right, third gear. Here it is turned into what a hand does with a lever and a foot with a pedal.
 * Left alone, it keeps the car in its lane, changes gears by itself and slips the clutch as it should
 * be slipped. All of that ends where somebody wants to do it themselves.
 */
import { clamp, line, toward } from '../num.ts';
import { ahead, along, lineOf, pointAt, turned } from '../car/lane.ts';
import type { CarRun } from '../car/run.ts';
import type { Lane, OnTheRoad } from '../car/types.ts';

const GRAVITY = 9.81;
/** Seconds a hand takes to turn the wheel. */
const TURNS = 0.12;
/** Metres in which it brings a car back into its lane, metres off it that still count, and m/s² that takes at most. */
const BACK = 9;
const FAR = 5;
const GENTLY = 2.5;
/** Share of its weight a car turns with when somebody pulls the wheel as far as they dare, and how far it swings round. */
const DARES = 0.4;
const SWINGS = 0.5;

/** Seconds from the foot off the gas to the gear out, and to the clutch home again. */
const OUT = 0.14;
const HOME = 0.5;
/** Pedals a second: nobody lets a clutch jump home. */
const UP = 2.2;
/** Between these rpm the clutch comes home when a car moves off. */
const BITES = [950, 1900] as const;

/** Metres before a traffic light at which it turns red, and seconds it stays so: at most, and once somebody has stopped. */
const SEES = 60;
const LONG = 25;
const WAITS = 5;
/** Metres before the line within which one has stopped at it. */
const AT_IT = 12;

/** Turning round: m/s, and the angle at which nose and lane look the same way again. */
const CREEPS = 2;
const ALIGNED = 0.5;
/** Metres a car reaches beyond its rear axle, to the front and to the back, and how much it leaves to the edge. */
const NOSE = 3.1;
const TAIL = 0.9;
const LEAVES = 0.4;

/** rpm the engine would have in this gear, clutch home. */
function rpmIn(run: CarRun, gear: number): number {
  const { gears, wheel } = run.spec.road;
  return (Math.abs(run.live.speed) / (wheel * 2 * Math.PI)) * gears[Math.max(0, gear - 1)]! * 60;
}

/** The gear for this moment. Between up and down lies enough that it never hunts. */
function gearWanted(run: CarRun, now: number, gas: number): number {
  const { gears } = run.spec.road;
  const uphill = 6000 * Math.max(0, run.live.world.slope);
  const rpm = rpmIn(run, now);
  if (now < 1) return 1;
  if (now < gears.length && rpm > 2300 + 2300 * gas ** 2 + uphill) return now + 1;
  // Nobody forces first in while the car still rolls, unless they want to get away again.
  const below = now === 2 ? 700 + 2000 * gas : 1900 + 1700 * gas ** 2;
  if (now > 1 && rpmIn(run, now - 1) < below + uphill) return now - 1;
  return now;
}

/** Left foot, right hand. Returns how much of the gas gets through while they are at it. */
function shift(run: CarRun, road: OnTheRoad, wants: number, gas: number, dt: number): number {
  const { controls, hold, running } = run.live;
  if (road.shifts > 0) {
    road.shifts += dt;
    if (road.shifts > OUT) controls.gear = road.into;
    if (road.shifts > HOME) road.shifts = 0;
  } else if (wants !== controls.gear) {
    road.into = wants;
    road.shifts = dt;
  }
  const busy = road.shifts === 0 ? 0 : road.shifts < OUT ? 1 : line(road.shifts, HOME, OUT);
  // From a standstill the engine has to be kept above the wheels until they have caught up.
  const crawls = line(rpmIn(run, controls.gear), 1100, 850);
  const bites = running ? 0.85 - 0.7 * line(run.live.rpm, ...BITES) : 0;
  const foot = Math.max(busy, controls.gear === 0 ? 0 : crawls * bites);
  controls.clutch = Math.max(hold.clutch, foot, Math.min(1, controls.clutch) - dt * UP);
  return gas * (1 - busy);
}

/** The wheel as it has to stand for this bend, given in 1/m to the left. */
const steerFor = (run: CarRun, bend: number): number => clamp(-bend * run.spec.road.ride.circle, -1, 1);

/** Follows the lane, and comes back to it if somebody has been elsewhere. */
function keepLane(run: CarRun, road: OnTheRoad, lane: Lane): number {
  const { bends } = lineOf(run.kit.loop, lane);
  const comes = along(bends, lane.step, road.along + run.live.speed * TURNS * 1.2);
  if (run.live.hold.steer !== 0) {
    const most = Math.min(1 / run.spec.road.ride.circle, (DARES * GRAVITY) / Math.max(1, run.live.speed ** 2));
    const { steer } = run.live.hold;
    return comes - steer * most * line(-Math.sign(steer) * road.nose, SWINGS, SWINGS / 2);
  }
  const most = Math.min(FAR / BACK ** 2, GENTLY / Math.max(1, run.live.speed ** 2));
  return comes + clamp(road.aside / BACK ** 2, -most, most) - (2 * Math.sin(road.nose)) / BACK;
}

/**
 * Whoever leaves the steering to the car leaves it the bends as well: it goes into none faster than it
 * gets out of. Returns how hard that has to be braked for, 0 while there is no need.
 */
function tooFast(run: CarRun, road: OnTheRoad, lane: Lane): number {
  const { speed, hold, world } = run.live;
  if (hold.steer !== 0 || speed < 3) return 0;
  const most = along(lineOf(run.kit.loop, lane).most, lane.step, road.along + 0.2 * speed) * (1 - 0.3 * world.rain);
  return clamp((speed - Math.sqrt(most) + 0.5) * 0.35, 0, 0.6);
}

/** Turning round in a street too narrow for it: left as far as it goes, back the other way, and left again. */
function turnRound(run: CarRun, road: OnTheRoad, lane: Lane): { gas: number; brake: number; gear: number; bend: number } {
  const { live } = run;
  const tight = 1 / run.spec.road.ride.circle;
  const forward = road.turning % 2 === 1;
  const goes = forward ? live.speed : -live.speed;
  const { left, right } = pointAt(lane, road.along);
  const over = forward
    ? left + road.aside - NOSE * Math.sin(road.nose) - LEAVES
    : right - road.aside - TAIL * Math.sin(road.nose) - LEAVES;
  const stop = { gas: 0, brake: 0.5, gear: forward ? 1 : -1, bend: 0 };
  if (forward && road.nose > Math.PI - ALIGNED) {
    Object.assign(road, turned(run.kit.loop, road), { turning: 0 });
    return { ...stop, brake: 0, bend: 0 };
  }
  // On the way in it rolls to a stop first. After that it goes from edge to edge.
  if (road.turning === 1 && live.speed > 1.5 * CREEPS && road.nose < 0.1) return stop;
  if (over < 0) {
    if (Math.abs(live.speed) < 0.05) road.turning++;
    return stop;
  }
  // A foot that comes down as the edge comes near.
  const wants = CREEPS * Math.min(1, 0.35 + over);
  return {
    gas: clamp(0.18 + 0.3 * (wants - goes)), brake: clamp(0.4 * (goes - wants - 0.2)), gear: forward ? 1 : -1,
    bend: forward ? tight : -tight,
  };
}

/** A light that has turned red for somebody, and goes green once they have stood there for a bit. */
function trafficLight(run: CarRun, road: OnTheRoad, lane: Lane, dt: number): void {
  const away = ahead(lineOf(run.kit.loop, lane), road.along, lane.light);
  const step = run.live.speed * dt;
  if (away <= SEES && away + step > SEES && step > 0) road.red = LONG;
  if (road.red === 0) return;
  const stopped = Math.abs(run.live.speed) < 0.3 && away < AT_IT;
  road.red = Math.max(0, (stopped ? Math.min(road.red, WAITS) : road.red) - dt);
}

/** One step of whoever drives. Choke and key are looked after elsewhere, see `driver.ts`. */
export function atTheWheel(run: CarRun, dt: number): void {
  const { live } = run;
  const { controls, hold, road } = live;
  if (road === null) return;
  const lane = run.kit.loop.lanes[road.way === 1 ? 0 : 1];
  trafficLight(run, road, lane, dt);
  controls.handbrake = false;
  const round = road.turning === 0 ? null : turnRound(run, road, lane);
  const slows = round === null ? tooFast(run, road, lane) : 0;
  const gas = (round?.gas ?? hold.gas) * line(slows, 0.12, 0);
  controls.brake = Math.max(round?.brake ?? 0, hold.brake, slows > 0.12 ? slows : 0);
  const wants = round?.gear ?? hold.gear ?? gearWanted(run, road.shifts > 0 ? road.into : controls.gear, gas);
  controls.throttle = shift(run, road, wants, gas, dt);
  controls.steer = toward(controls.steer, steerFor(run, round?.bend ?? keepLane(run, road, lane)), dt, TURNS);
}
