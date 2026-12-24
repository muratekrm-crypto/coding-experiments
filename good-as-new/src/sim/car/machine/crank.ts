/**
 * The engine at work: one crank, turned by whoever pushes. Squeezing takes energy and gives it back,
 * burning adds some, friction and everything hanging on the engine take it away. Counting energy
 * over the angle of each step keeps this right whether a step covers a tenth of a stroke, turning
 * over on the starter, or a stroke and a half, flat out.
 *
 * `turn` is the live engine, push by push. `settle` is the same engine averaged, for the days between
 * two visits. Both ask the same questions in `breath.ts` and `spark.ts`.
 */
import { clamp, line, toward } from '../../num.ts';
import { roll } from '../../rng.ts';
import { slotSpec } from '../run.ts';
import type { CarRun, Cylinder } from '../run.ts';
import { breathes, burns, flows, keeps, leaksAt, mixes, openings, shareOf, thin, vapour } from './breath.ts';
import { labours } from './cooling.ts';
import { wouldCrank } from './electric.ts';
import { drags } from './oil.ts';
import { catches, coilGives, lateness, sparkAt, timely } from './spark.ts';
import { TURN, omega, sound } from './system.ts';
import type { System } from './system.ts';

/** Joules of petrol in a full charge for each joule of `work` it can do. */
const PETROL = 2.65;
/** Nm it costs to suck against a shut throttle, per litre. */
const SUCKS = 8;
/** Petrol per air that can burn, whatever else is there. */
const BURNS = 1.05;
/** Below this many turns a minute an engine doesn't carry itself. */
const STALLS = 330;
/** Share of its push from which a cylinder counts as there, and seconds after which nobody takes it for a hiccup. */
const RUNS = 0.6;
const SURE = 5;
/** Stands for the seconds of a cylinder that hasn't run since the engine was started. */
const UNSEEN = -1;

/** Share of the squeezed energy still in there `away` turns from the top. */
function spring(away: number): number {
  if (away >= 0.5) return 0;
  const u = away * 2;
  return (1 - u) ** 3 * (1 + 3 * u);
}

/** Joules in a cylinder `x` turns after firing: squeezed gas, and what the burn has yet to give. */
function store({ gas, work }: Cylinder['now'], x: number): number {
  return x < 1 ? (gas + work) * spring(x) : gas * spring(2 - x);
}

/** How thick the oil is: 1 at working temperature, about 12 on a cold morning. */
export function treacle(run: CarRun): number {
  const { oil } = run.car.fluids;
  let stirred = 1;
  for (const [id, amount] of Object.entries(oil.stirred)) stirred += amount * (run.kit.materials[id]!.harms.thickens ?? 0);
  return 2 ** ((90 - run.car.heat.engine) / 22) * stirred * (1 - 0.7 * clamp(oil.foreign));
}

/** Nm it takes to turn the engine over when it pushes nothing. */
function friction(run: CarRun, rpm: number, manifold: number): number {
  const { drag, litres } = run.spec.engine;
  const rubs = drag.rub + (drag.speed * rpm) / 1000 + drag.thick * (treacle(run) ** 0.45 - 1);
  return rubs * stiff(run) + SUCKS * litres * (1 - manifold);
}

/** So many times as hard as it should be to turn. Pistons grow faster than the holes they run in, and without water they get stuck. */
const stiff = (run: CarRun): number => (1 + 9 * line(run.car.heat.engine, 140, 200)) * drags(run);

/** Joules of petrol in one cylinder: what burns if it is lit, vapour that can't, and what stays liquid. */
function petrol(run: CarRun, fill: number): { burnt: number; raw: number; drips: number } {
  const { film } = run.live;
  const all = run.spec.engine.work * PETROL * fill * film;
  const share = vapour(run);
  const burnt = film > 0 ? all * Math.min(share, BURNS / film) : 0;
  return { burnt, raw: all * share - burnt, drips: all * (1 - share) };
}

/** Suction behind the throttle, from what comes in and what the cylinders take. */
function suck(run: CarRun, dt: number): void {
  const { live, spec: { engine } } = run;
  const open = openings(run);
  const comes = engine.throat * (open.throttle + open.leaks) * flows(live.manifold);
  const goes = (engine.litres / 2) * (Math.max(0, live.rpm) / 60) * breathes(live.rpm);
  const room = engine.litres * 1.2;
  live.manifold = clamp((live.manifold + (dt * comes) / room) / (1 + (dt * goes) / room), 0.05, 1);
  // Petrol takes its time along the walls, and none comes along without air.
  if (live.rpm > 30) live.film += (mixes(run, open) - live.film) * Math.min(1, dt / 0.9);
}

/** The inlet valve shuts. This much is in, and has to be squeezed. */
function breathe(run: CarRun, cylinder: Cylinder): void {
  const { now, inlet } = cylinder;
  const lazy = 1 - 0.12 * clamp((inlet.adjust - 0.3) / 0.6);
  now.fill = run.live.manifold * breathes(run.live.rpm) * lazy;
  now.gas = run.spec.engine.squeeze * now.fill * keeps(run, cylinder);
  now.work = 0;
}

/** The top of the stroke: does it burn, and how well? */
function fire(run: CarRun, cylinder: Cylinder, gives: number): void {
  const { live, spec: { engine } } = run;
  const { now } = cylinder;
  const spark = sparkAt(run, cylinder, now.fill, gives);
  const burn = burns(live.film * vapour(run) * shareOf(run, cylinder, openings(run)));
  const holds = keeps(run, cylinder);
  const late = lateness(run);
  const lit = roll(live, 'dice') < spark.chance * burn.chance * catches(late, now.fill) && holds > 0.25;
  // No two pushes of an engine are quite alike.
  now.push = lit ? burn.push * holds * (0.95 + 0.1 * roll(live, 'dice')) : 0;
  now.work = engine.work * now.fill * thin(now.fill) * now.push * timely(late) * labours(run);
  now.mean += (now.push - now.mean) * 0.12;
  now.snap += ((roll(live, 'dice') < spark.leak ? 1 : 0) - now.snap) * 0.3;
  soak(now, lit ? 1 : 0, live.film, 1);

  const { burnt, raw, drips } = petrol(run, now.fill);
  live.mean.fuel += lit ? burnt : 0;
  live.mean.raw += lit ? raw : burnt + raw;
  live.mean.drips += drips;
  if (!lit) live.unburnt += burnt + raw;
}

/** Petrol that doesn't burn wets the plug, a burning cylinder dries it. */
function soak(now: Cylinder['now'], alive: number, film: number, firings: number): void {
  const wets = 0.004 * (1 - alive) * Math.min(2, film);
  const dries = 0.03 * alive;
  if (wets + dries > 0) now.soaked = toward(now.soaked, wets / (wets + dries), firings, 1 / (wets + dries));
}

/** 0 when all cylinders push alike, 1 when one of them does nothing. */
function unevenness(run: CarRun): number {
  let least = Infinity;
  let most = 0;
  for (const { now } of run.cylinders) {
    least = Math.min(least, now.mean);
    most = Math.max(most, now.mean);
  }
  return most > 0.05 ? 1 - least / most : 0;
}

/** One step of the live engine. `hangs`: Nm the belt takes. `drives`: Nm the wheels give or, below 0, take. */
export function turn(run: CarRun, dt: number, hangs: number, drives: number): void {
  const { live, spec: { engine } } = run;
  suck(run, dt);
  const gives = live.controls.key === 'off' ? 0 : coilGives(run);
  const still = Math.abs(live.rpm) < 0.01;
  const step = still ? 1e-5 : (live.rpm / 60) * dt;
  let given = 0;
  for (const cylinder of run.cylinders) {
    const { now } = cylinder;
    const x = (live.crank - cylinder.spec.fires + 2) % 2;
    let to = x + step;
    given += store(now, x);
    if (!still && step > 0) {
      if (x < 1.5 && to >= 1.5) breathe(run, cylinder);
      if (to >= 2) {
        fire(run, cylinder, gives);
        given += now.work;
      }
    } else if (to < 0) {
      now.work = 0;
    }
    to = (to + 2) % 2;
    given -= store(now, to);
    // Rings and valves are never quite tight, which is why a lazy starter gets no compression.
    now.gas -= now.gas * Math.min(1, 0.7 * dt);
  }

  const pushes = given / (step * TURN) + live.pull + drives;
  const resists = friction(run, Math.abs(live.rpm), live.manifold) + hangs;
  const before = live.rpm;
  let speed = omega(live.rpm) + (pushes * dt) / engine.inertia;
  // Friction can stop a crank but never turn it.
  const brakes = (resists * dt) / engine.inertia;
  speed = Math.abs(speed) <= brakes ? 0 : speed - Math.sign(speed) * brakes;
  if (!still) live.crank = (live.crank + step + 2) % 2;
  live.rpm = (speed / TURN) * 60;
  live.surge += ((live.rpm - before) / dt - live.surge) * Math.min(1, dt / 0.06);

  const { mean } = live;
  const share = Math.min(1, dt);
  mean.rpm += (Math.max(0, live.rpm) - mean.rpm) * share * 2;
  mean.fill += (run.cylinders[0]!.now.fill * line(live.rpm, 0, 200) - mean.fill) * share * 2;
  mean.fuel -= mean.fuel * share;
  mean.raw -= mean.raw * share;
  mean.drips -= mean.drips * share;
  mean.mixture += (live.film * vapour(run) - mean.mixture) * share;
  mean.uneven += (unevenness(run) - mean.uneven) * share * 2;
  notice(run);
}

function notice(run: CarRun): void {
  const { live } = run;
  if (!live.running && live.rpm > 480 && live.pull === 0) {
    live.running = true;
    // On the starter none of them had a chance. Who is missing is only known once the others have run.
    for (const { now } of run.cylinders) now.gone = UNSEEN;
    run.tell({ type: 'engine.started' });
  } else if (live.running && live.rpm < 120) {
    live.running = false;
    for (const { now } of run.cylinders) now.push = 0;
    if (live.controls.key !== 'off') run.tell({ type: 'engine.died' });
  }
}

/**
 * The averaged engine. Finds how full the cylinders have to be to give `asks` Nm at `rpm`, and writes
 * down what that does to every cylinder. Returns the share of the wish it can fulfil.
 */
export function settle(run: CarRun, dt: number, rpm: number, asks: number, hangs: number): number {
  const { live } = run;
  const most = breathes(rpm);
  const spark = coilGives(run);
  const holds = run.cylinders.map((cylinder) => keeps(run, cylinder));
  const best = { fill: clamp(live.mean.fill, 0.08, most), share: 0 };
  const tries = (fill: number): number => {
    live.controls.throttle = pedalFor(run, rpm, fill, most);
    live.film = mixes(run);
    const share = averagePush(run, fill, spark, holds) / (asks + hangs + friction(run, rpm, fill / most));
    if (Math.abs(share - 1) < Math.abs(best.share - 1)) Object.assign(best, { fill, share });
    return share;
  };
  let { fill } = best;
  for (let round = 0; round < 6; round++) {
    const share = tries(fill);
    if (Math.abs(share - 1) < 0.005) break;
    // A weak spark drowns in a full cylinder. Whoever has the pedal on the floor and feels that eases off.
    fill = fill === most && share < 1 ? 0.75 * most : clamp(fill * clamp(1 / Math.max(0.01, share), 0.4, 2.5) ** 0.85, 0.05, most);
  }
  if (fill !== best.fill) tries(best.fill);
  record(run, dt, rpm, best.fill, spark, holds);
  return clamp(best.share);
}

/** The averaged engine with nobody on the pedal. Returns the speed it finds for itself. */
export function idle(run: CarRun, dt: number, hangs: number): number {
  const { live, spec: { engine } } = run;
  live.controls.throttle = 0;
  live.film = mixes(run);
  const { throttle, leaks } = openings(run);
  const spark = coilGives(run);
  const holds = run.cylinders.map((cylinder) => keeps(run, cylinder));
  let rpm = 800;
  let fill = 0.2;
  for (let round = 0; round < 10; round++) {
    const most = breathes(rpm);
    fill = Math.min(most, (engine.throat * (throttle + leaks)) / ((engine.litres / 2) * (rpm / 60)));
    const has = averagePush(run, fill, spark, holds);
    const needs = hangs + friction(run, rpm, fill / most);
    rpm = clamp(rpm * clamp(has / needs, 0.6, 1.6) ** 0.6, STALLS * 0.8, 4000);
  }
  record(run, dt, rpm, fill, spark, holds);
  return rpm < STALLS ? 0 : rpm;
}

/** Whether the engine would catch if somebody turned the key now, with the choke where it belongs. */
export function wouldStart(run: CarRun): { cranks: boolean; catches: boolean } {
  const { live } = run;
  const { rpm, volts } = wouldCrank(run, friction(run, 200, 1) + 6);
  live.volts = volts;
  live.film = mixes(run);
  const holds = run.cylinders.map((cylinder) => keeps(run, cylinder));
  return { cranks: rpm > 60, catches: rpm > 60 && averagePush(run, breathes(200), coilGives(run), holds) > 45 };
}

/** Share of what an engine like this can do that this one still does with the foot down: 1 as it left the factory. */
export function strength(run: CarRun): number {
  const { live, spec: { engine } } = run;
  const rpm = 3000;
  const most = breathes(rpm);
  const holds = run.cylinders.map((cylinder) => keeps(run, cylinder));
  const spark = coilGives(run);
  const was = [live.controls.throttle, live.film] as const;
  live.controls.throttle = 1;
  live.film = mixes(run);
  const has = Math.max(...[1, 0.85, 0.7].map((share) => averagePush(run, share * most, spark, holds)));
  [live.controls.throttle, live.film] = was;
  return Math.max(0, has - (stiff(run) - 1) * engine.drag.rub) / ((run.cylinders.length * engine.work * most * thin(most)) / (2 * TURN));
}

/** Nm all cylinders together give on average when they are `fill` full. `holds`: what `keeps` says of each. */
function averagePush(run: CarRun, fill: number, spark: number, holds: readonly number[]): number {
  let sum = 0;
  const air = openings(run);
  const mixed = run.live.film * vapour(run);
  run.cylinders.forEach((cylinder, i) => {
    const burn = burns(mixed * shareOf(run, cylinder, air));
    const alive = holds[i]! > 0.25 ? sparkAt(run, cylinder, fill, spark).chance * burn.chance : 0;
    sum += alive * burn.push * holds[i]!;
  });
  return (sum * run.spec.engine.work * fill * thin(fill) * timely(lateness(run)) * labours(run)) / (2 * TURN);
}

/** How far down the pedal is for this much air. */
function pedalFor(run: CarRun, rpm: number, fill: number, most: number): number {
  const { engine } = run.spec;
  const air = ((engine.litres / 2) * (rpm / 60) * fill) / (engine.throat * Math.max(0.15, flows(fill / most)));
  return clamp((air - engine.idle) / (1 - engine.idle)) ** (1 / 1.8);
}

/** Leaves the car as if it had run like this for a while. */
function record(run: CarRun, dt: number, rpm: number, fill: number, gives: number, holds: readonly number[]): void {
  const { live } = run;
  const firings = (rpm / 120) * dt;
  const each = petrol(run, fill);
  live.mean.fuel = 0;
  live.mean.raw = 0;
  live.mean.drips = (each.drips * run.cylinders.length * rpm) / 120;
  const air = openings(run);
  run.cylinders.forEach((cylinder, i) => {
    const { now } = cylinder;
    const burn = burns(live.film * vapour(run) * shareOf(run, cylinder, air));
    const spark = sparkAt(run, cylinder, fill, gives);
    const alive = holds[i]! > 0.25 ? spark.chance * burn.chance : 0;
    now.fill = fill;
    now.push = now.mean = alive * burn.push * holds[i]!;
    now.snap = spark.leak;
    soak(now, alive, live.film, firings);
    live.mean.fuel += (alive * each.burnt * rpm) / 120;
    live.mean.raw += (((1 - alive) * each.burnt + each.raw) * rpm) / 120;
  });
  live.rpm = live.mean.rpm = rpm;
  live.surge = 0;
  live.running = true;
  live.manifold = clamp(fill / breathes(rpm));
  live.mean.fill = fill;
  live.mean.mixture = live.film * vapour(run);
  live.mean.uneven = unevenness(run);
}

export const engine: System = {
  name: 'crank',

  /** A cylinder that ran and has gone quiet is news, once it is more than a hiccup, and so is one that is back. */
  slow(run, dt) {
    // Whoever rolls along with the key off has asked for quiet.
    if (!run.live.running || (run.live.road !== null && !run.live.hold.engine)) return;
    for (const { n, now, spec } of run.cylinders) {
      if (now.gone === UNSEEN) {
        if (now.mean < RUNS) continue;
        now.gone = 0;
      }
      now.gone = (now.dead ? now.mean > RUNS : now.mean < 0.15) ? now.gone + dt : 0;
      if (now.gone < SURE) continue;
      now.gone = 0;
      now.dead = !now.dead;
      run.tell(now.dead ? { type: 'cylinder.dead', slot: spec.plug, cylinder: n } : { type: 'cylinder.back', cylinder: n });
    }
  },

  show(run, out) {
    const { live, car, spec } = run;
    const { exhaust } = spec;
    out.rpm = Math.max(0, live.rpm);
    out.crank = live.crank;
    out.cyl = run.cylinders.map(({ now }) => ({ push: now.push }));
    out.throttle = live.controls.throttle;
    out.load = live.rpm > 30 ? clamp(live.cylinders.reduce((sum, { fill }) => sum + fill, 0) / live.cylinders.length / 0.88) : 0;
    out.engine.heat = line(car.heat.engine, 20, 85);
    if (!live.running) return;
    for (const slot of [spec.engine.vacuum, spec.engine.intake]) {
      sound(out, {
        id: `sucks_${slot}`, kind: 'hiss', at: slotSpec(run, slot).node, sync: 'free', phase: 0, rate: 0, hz: 0,
        loud: 0.7 * line(leaksAt(run, slot), 0, 0.006) * (1 - live.manifold), bright: 0.92, rough: 0.08,
      });
    }
    for (const { n, now, spec: { fires } } of run.cylinders) {
      const missing = 1 - clamp(now.mean / 0.7);
      if (missing < 0.15) continue;
      out.noises.push({
        id: `miss_${n}`, kind: 'miss', at: exhaust.tail, sync: 'cam', phase: ((fires + 0.5) % 2) / 2, rate: 1,
        hz: live.rpm / 120, loud: 0.8 * missing, bright: 0.2, rough: 0.2,
      });
    }
  },
};
