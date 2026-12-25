/**
 * Cars as a module of the game: the commands everybody uses, the log every one of them leaves, the
 * tick of the live machine and the hours of all the others.
 */
import type { ClockEvent, ClockState } from '../clock.ts';
import type { Happening, Inside, Module } from '../game.ts';
import * as acts from './acts.ts';
import type { Outcome, Patching } from './acts.ts';
import { ageCar } from './age.ts';
import type { Trouble } from './age.ts';
import { build, fresh } from './build.ts';
import type { NewCar } from './build.ts';
import { drive } from './driver.ts';
import { ask, comeIn, setOut } from '../drive/trip.ts';
import { step, stop, wait } from './machine/index.ts';
import { afterTest, observe } from './observe/index.ts';
import type { Observation, Stop, Test } from './observe/index.ts';
import { Beside } from './observe/stops.ts';
import { HOSE } from './observe/trials.ts';
import { clamp } from '../num.ts';
import { clicks, fromShelf, lacks, quicker, shopOf } from '../trade/supply.ts';
import type { Shop } from '../trade/supply.ts';
import type { TradeContent, TradeState } from '../trade/types.ts';
import { bolt, runFor, slotSpec } from './run.ts';
import type { CarRun, Incident } from './run.ts';
import type {
  AtTheWheel, BoltId, CarContent, CarId, CarState, CauseId, Controls, DriverId, Fluid, Grade, Hold, LogLine, MaterialId,
  RegionId, SlotId, ThingId, Weather, Who,
} from './types.ts';

export interface CarsState {
  cars: Record<CarId, CarState>;
}

/** Something somebody does to a car. All of these end up in its log. */
export type Act =
  | { type: 'bolt.turn'; bolt: BoltId; to: number }
  | { type: 'bolt.fit'; bolt: BoltId }
  | { type: 'part.off'; slot: SlotId }
  | { type: 'part.on'; slot: SlotId }
  /** Which one from the shelf, or any one of that grade. Where there is no shelf there is always one. Without either it is an original. */
  | { type: 'part.fit'; slot: SlotId; grade?: Grade; thing?: number }
  /** It is off, and is carried away: from now on it is a thing of its own. */
  | { type: 'part.take'; slot: SlotId }
  | { type: 'part.swap'; slot: SlotId; with: SlotId }
  | { type: 'part.clean'; slot: SlotId; care: number }
  | { type: 'part.adjust'; slot: SlotId; to: number }
  | ({ type: 'patch.put'; slot: SlotId } & Patching)
  | { type: 'patch.off'; slot: SlotId }
  | { type: 'fluid.pour'; fluid: Fluid; amount: number }
  | { type: 'fluid.drain'; fluid: Fluid }
  | { type: 'fluid.stir'; fluid: Fluid; material: MaterialId }
  | { type: 'car.wipe'; region: RegionId; care: number }
  | { type: 'car.splash'; region: RegionId; amount: number }
  | { type: 'car.test'; test: Test }
  /** Hands and feet at the wheel, directly. */
  | { type: 'car.controls'; set: Partial<Controls> }
  /** Or: "Start it!", "Hold three thousand!" */
  | { type: 'car.wish'; wish: AtTheWheel['wish']; aim?: number }
  /** Something is put down in the car, or taken out of it. Whatever still lies there when it leaves goes with it. */
  | { type: 'tool.lay'; what: ThingId; where: RegionId }
  | { type: 'tool.take'; what: ThingId; where: RegionId }
  /** Something said about it, true or not. It changes nothing, but it is remembered. */
  | { type: 'car.note'; on?: SlotId; said: string };

export type CarCommand =
  | (Act & { car: CarId; by: Who })
  /** A car nobody has seen before. */
  | { type: 'car.arrive'; car: NewCar }
  | { type: 'car.leave'; car: CarId }
  | { type: 'car.wake'; car: CarId; awake: boolean }
  /** What is around it. */
  | { type: 'car.world'; car: CarId; ambient?: number; rain?: number; slope?: number; cargo?: number }
  | { type: 'car.break'; car: CarId; cause: CauseId }
  /** Out on the loop, round to go the other way, and home. Then what whoever drives asks for. */
  | { type: 'car.road'; car: CarId; by: Who; go: 'out' | 'back' | 'in' }
  | { type: 'car.hold'; car: CarId; hold: Partial<Hold> }
  /** A finger or a thumb that stays on something, a pinched pipe or a sheet of tin, until it is taken away. */
  | { type: 'car.finger'; car: CarId; on: SlotId | null }
  /**
   * Something one adjusts, while a hand still moves it or its own weight does. As long as it is `held` it stays there
   * without any bolts. It costs no time and nobody writes it down: what was done is said by `part.adjust`, once it has been let go.
   */
  | { type: 'car.lean'; car: CarId; slot: SlotId; to: number; held: boolean }
  | { type: 'car.age'; car: CarId; days: number; driver: DriverId; weather: readonly Weather[] };

type On<T> = T extends unknown ? T & { car: CarId; by?: Who; minutes?: number } : never;

export type CarEvent =
  | On<Outcome>
  | On<Incident>
  | On<{ type: 'car.arrived' | 'car.left' }>
  | On<{ type: 'car.aged'; troubles: Trouble[] }>
  | On<{ type: 'car.observed'; seen: Observation }>
  /** An engine nobody was watching has been turned off, because of this, so many minutes after it was left alone. */
  | On<{ type: 'car.stopped'; why: Stop; after: number }>;

export interface CarShape {
  state: CarsState & ClockState & TradeState;
  command: CarCommand;
  event: CarEvent;
  content: CarContent & Partial<TradeContent>;
}

type Here = Inside<CarShape>;

/** A log grows by a line per act, and nobody reads the oldest ones. */
const LOG = 600;

function carOf(game: Here, id: CarId): CarState {
  const car = game.state.cars[id];
  if (car === undefined) throw new Error(`There is no car '${id}'`);
  return car;
}

const runs = new WeakMap<CarState, CarRun>();

/** The machine of a car. Made when it is first asked for, and never saved. */
export function runOf(game: Here, id: CarId): CarRun {
  const car = carOf(game, id);
  let run = runs.get(car);
  if (run === undefined) {
    run = runFor(car, game.content, (incident) => {
      write(game, car, { by: 'car', act: incident.type, on: 'slot' in incident ? incident.slot : undefined });
      game.emit({ ...incident, car: id });
    });
    runs.set(car, run);
  }
  return run;
}

/** Somebody has a hand on it. From here on it lives by the clock on the wall again. */
function atHand(game: Here, id: CarId): CarRun {
  const run = runOf(game, id);
  delete run.live.ahead;
  return run;
}

/** Adds a line to the log. The same thing done again right away only counts up. */
function write(game: Here, car: CarState, line: Omit<LogLine, 'day' | 'minute'>): void {
  const { day, minute } = game.state.clock;
  const last = car.log.at(-1);
  const same = last !== undefined && (['by', 'act', 'on', 'with', 'said'] as const).every((key) => last[key] === line[key]);
  if (same) {
    Object.assign(last, { day, minute, times: (last.times ?? 1) + 1 });
    if (line.much !== undefined) last.much = line.much;
    return;
  }
  // JSON has no `undefined`, and a loaded log has to look like this one.
  car.log.push(Object.fromEntries(Object.entries({ day, minute, ...line }).filter(([, value]) => value !== undefined)) as unknown as LogLine);
  if (car.log.length > LOG) car.log.splice(0, car.log.length - LOG);
}

/** What the log remembers of an act: on what, how much, with what. */
function gist(act: Act, { car }: CarRun): Pick<LogLine, 'on' | 'much' | 'with' | 'said'> {
  switch (act.type) {
    case 'bolt.turn': return { on: act.bolt, much: act.to };
    case 'bolt.fit': return { on: act.bolt };
    case 'part.fit': return { on: act.slot, with: car.parts[act.slot]!.grade };
    case 'part.swap': return { on: act.slot, with: act.with };
    case 'part.clean': return { on: act.slot, much: act.care };
    case 'part.adjust': return { on: act.slot, much: act.to };
    case 'patch.put': return { on: act.slot, much: act.care, with: act.material };
    case 'part.off': case 'part.on': case 'part.take': case 'patch.off': return { on: act.slot };
    case 'fluid.pour': return { on: act.fluid, much: act.amount };
    case 'fluid.drain': return { on: act.fluid };
    case 'fluid.stir': return { on: act.fluid, with: act.material };
    case 'car.wipe': return { on: act.region, much: act.care };
    case 'car.splash': return { on: act.region, much: act.amount };
    case 'tool.lay': case 'tool.take': return { on: act.where, with: act.what };
    case 'car.test': return { with: act.test.kind };
    case 'car.controls': return { with: Object.keys(act.set).join(' ') };
    case 'car.wish': return { with: act.wish };
    case 'car.note': return { on: act.on, said: act.said };
  }
}

/** A part in place of another: a thing from the shelf, or one of those that are simply there. */
function fit(game: Here, run: CarRun, act: Extract<Act, { type: 'part.fit' }>, shop: Shop | null): Outcome[] {
  const { slot, grade = 'original' } = act;
  if (shop === null) return acts.fitPart(run, slot, (kind) => fresh(kind, run.kit.kinds[kind]!, grade, game.rng('shelf')));
  const one = fromShelf(shop, act, slotSpec(run, slot).kind);
  return one === null ? [{ type: 'act.blocked', on: slot, why: 'none', stops: [] }] : acts.fitPart(run, slot, () => one.part, one.thing);
}

/** A torque wrench lets go at the first click. Whoever wants more has to pull again. */
const stopsAt = (run: CarRun, id: BoltId, to: number, shop: Shop | null): number =>
  (to > 1 && shop !== null && bolt(run, id).turn < 1 && clicks(shop) ? 1 : to);

function perform(game: Here, run: CarRun, act: Act, by: Who, shop: Shop | null): Outcome[] {
  switch (act.type) {
    case 'bolt.turn': return acts.turnBolt(run, act.bolt, stopsAt(run, act.bolt, act.to, shop));
    case 'bolt.fit': return acts.fitBolt(run, act.bolt);
    case 'part.off': return acts.takeOff(run, act.slot);
    case 'part.on': return acts.putOn(run, act.slot);
    case 'part.fit': return fit(game, run, act, shop);
    case 'part.take': return acts.carryOff(run, act.slot);
    case 'part.swap': return acts.swapParts(run, act.slot, act.with);
    case 'part.clean': return acts.cleanPart(run, act.slot, act.care);
    case 'part.adjust': return acts.adjustPart(run, act.slot, act.to);
    case 'patch.put': return acts.putPatch(run, act.slot, act);
    case 'patch.off': return acts.peelPatch(run, act.slot);
    case 'fluid.pour': return acts.pour(run, act.fluid, act.amount);
    case 'fluid.drain': return acts.drain(run, act.fluid);
    case 'fluid.stir': return acts.stir(run, act.fluid, act.material);
    case 'car.wipe': return acts.wipe(run, act.region, act.care);
    case 'car.splash': return acts.splash(run, act.region, act.amount);
    case 'tool.lay': return acts.lay(run, act.what, act.where, by);
    case 'tool.take': return acts.take(run, act.what, act.where);
    case 'car.controls': return takeOver(run, act.set);
    case 'car.wish': return wish(run, act.wish, act.aim ?? 0);
    case 'car.test': case 'car.note': return [];
  }
}

/** A hand on the controls ends whatever the last one at the wheel had in mind. */
function takeOver(run: CarRun, set: Partial<Controls>): Outcome[] {
  const { wheel, controls, road } = run.live;
  // Somebody else holds the wheel out there, and says what they want with "hold".
  if (road === null) wheel.wish = 'nothing';
  Object.assign(controls, set);
  return [];
}

function wish(run: CarRun, what: AtTheWheel['wish'], aim: number): Outcome[] {
  const { wheel, controls, road, hold } = run.live;
  if (road !== null) {
    hold.engine = what !== 'stop' && what !== 'nothing';
    return [];
  }
  if (what === 'start') Object.assign(wheel, { time: 0, tries: 0, foot: 0 });
  if (what === 'rev' || what === 'drive') wheel.foot = controls.throttle;
  Object.assign(wheel, { wish: what, aim });
  return [];
}

/** Minutes of work. One way of testing takes a glance, another a night. */
function takes({ content: { minutes, materials } }: Here, act: Act): number | undefined {
  const usual = (act.type === 'car.test' ? minutes[`car.test.${act.test.kind}`] : act.type === 'patch.put' ? materials[act.material]?.takes : undefined) ?? minutes[act.type];
  // A quick wipe is quicker.
  return usual !== undefined && 'care' in act ? usual * (0.5 + 0.5 * clamp(act.care ?? 1)) : usual;
}

/** Minutes a test took: less than it might have, if there was something nobody would sit through. */
function took(seen: Observation, usual: number | undefined): number | undefined {
  if (seen.test === 'wait') return seen.minutes;
  // One that has just come in from the road is as good as warm.
  const cost = seen.test === 'warm' ? seen.minutes + HOSE : usual;
  if (!('stopped' in seen) || seen.stopped === null || cost === undefined) return cost;
  return Math.min(cost, Math.max(0.5, seen.stopped.after));
}

/** Minutes for which anybody leaves an engine alone while they do something else. */
const ALONE = 5;
/** Cars somebody stands beside while the clock moves on. What they have seen of it is what the test says. */
const watched = new WeakSet<CarState>();

/** Time passes for a car. An engine that is left alone for long is turned off by whoever walks past when it shows something new that nobody would sit through. */
function lives(game: Here, id: CarId, minutes: number): void {
  const run = runOf(game, id);
  if (!run.live.running || minutes <= ALONE || watched.has(run.car)) return wait(run, minutes * 60);
  const beside = new Beside(run, 'seen');
  beside.wait(minutes * 60);
  const { stopped } = beside;
  if (stopped !== null && stopped.by !== 'died') {
    stop(run);
    write(game, run.car, { by: 'car', act: 'car.stopped', with: stopped.by });
    game.emit({ type: 'car.stopped', why: stopped.by, after: stopped.after, car: id });
  }
  wait(run, minutes * 60 - beside.seconds);
}

/** Every act goes the same way: do it, tell everybody, write it down. */
function doIt(game: Here, command: Act & { car: CarId; by: Who }): void {
  const run = atHand(game, command.car);
  const { car: id, by } = command;
  const shop = shopOf(game.state, game.content);
  const missing = shop === null ? null : lacks(shop, command);
  if (missing !== null) {
    game.emit({ type: 'act.blocked', on: missing, why: 'none', stops: [], car: id, by });
    return;
  }
  let cost = takes(game, command);
  if (cost !== undefined && shop !== null) cost *= quicker(shop, command);
  if (command.type === 'car.test') {
    const seen = observe(run, command.test);
    write(game, run.car, { by, act: command.type, ...gist(command, run) });
    afterTest(run, command.test);
    cost = took(seen, cost);
    watched.add(run.car);
    game.emit({ type: 'car.observed', seen, car: id, by, ...(cost === undefined ? {} : { minutes: cost }) });
    watched.delete(run.car);
    return;
  }
  const outcomes = perform(game, run, command, by, shop);
  if (outcomes.some(({ type }) => type === 'act.blocked')) {
    for (const outcome of outcomes) game.emit({ ...outcome, car: id, by });
    return;
  }
  // How hard somebody meant to pull says nothing about what became of the thread.
  for (const outcome of outcomes) if (outcome.type === 'bolt.stripped') write(game, run.car, { by, act: outcome.type, on: outcome.bolt });
  write(game, run.car, { by, act: command.type, ...gist(command, run) });
  outcomes.forEach((outcome, i) => {
    // The clock is moved once, by the act itself and not by what spills on the way.
    game.emit({ ...outcome, car: id, by, ...(i === 0 && cost !== undefined ? { minutes: cost } : {}) });
  });
}

export const cars: Module<CarShape, CarsState> = {
  name: 'car',
  init: () => ({ cars: {} }),

  commands: {
    'car.arrive': (game, { car }) => {
      if (game.state.cars[car.id] !== undefined) throw new Error(`There already is a car '${car.id}'`);
      const seed = game.rng('cars').int(2 ** 31);
      game.state.cars[car.id] = build(game.content, car, seed);
      game.emit({ type: 'car.arrived', car: car.id });
    },
    'car.leave': (game, { car }) => {
      carOf(game, car);
      delete game.state.cars[car];
      game.emit({ type: 'car.left', car });
    },
    'car.wake': (game, { car, awake }) => {
      atHand(game, car).live.awake = awake;
    },
    'car.world': (game, { car, ambient, rain, slope, cargo }) => {
      const { heat, live } = carOf(game, car);
      heat.ambient = ambient ?? heat.ambient;
      live.world = { rain: rain ?? live.world.rain, slope: slope ?? live.world.slope, cargo: cargo ?? live.world.cargo };
    },
    'car.break': (game, { car, cause }) => {
      const breaks = game.content.causes[cause];
      if (breaks === undefined) throw new Error(`Nobody knows the cause '${cause}'`);
      breaks(carOf(game, car), game.rng('causes'));
    },
    'car.road': (game, { car, by, go }) => {
      const run = atHand(game, car);
      const { road } = run.live;
      if (go === 'out') {
        setOut(run);
        write(game, run.car, { by, act: 'car.road' });
      } else if (road === null) throw new Error(`The car '${car}' isn't on the road`);
      else if (go === 'in') comeIn(run);
      else if (road.turning === 0) road.turning = 1;
    },
    'car.finger': (game, { car, on }) => {
      const run = atHand(game, car);
      if (on !== null) slotSpec(run, on);
      run.live.finger = on;
    },
    'car.lean': (game, { car, slot, to, held }) => {
      const run = atHand(game, car);
      acts.adjustPart(run, slot, to);
      if (held) run.live.hand = slot;
      else delete run.live.hand;
    },
    'car.hold': (game, { car, hold }) => ask(atHand(game, car), hold),
    'car.age': (game, { car, days, driver, weather }) => {
      const who = game.content.drivers[driver];
      if (who === undefined) throw new Error(`Nobody knows the driver '${driver}'`);
      const { live } = carOf(game, car);
      const troubles = ageCar(carOf(game, car), game.content, days, who, weather);
      live.ahead = (live.ahead ?? 0) + days * 24 * 60;
      for (const { what } of troubles) write(game, carOf(game, car), { by: driver, act: what.type, on: 'slot' in what ? what.slot : undefined });
      game.emit({ type: 'car.aged', car, troubles });
    },
    'bolt.turn': doIt, 'bolt.fit': doIt,
    'part.off': doIt, 'part.on': doIt, 'part.fit': doIt, 'part.take': doIt, 'part.swap': doIt, 'part.clean': doIt, 'part.adjust': doIt,
    'patch.put': doIt, 'patch.off': doIt,
    'fluid.pour': doIt, 'fluid.drain': doIt, 'fluid.stir': doIt,
    'car.wipe': doIt, 'car.splash': doIt, 'tool.lay': doIt, 'tool.take': doIt, 'car.test': doIt, 'car.controls': doIt, 'car.wish': doIt, 'car.note': doIt,
  },

  tick(game, dt) {
    for (const [id, car] of Object.entries(game.state.cars)) {
      if (!car.live.awake) continue;
      const run = runOf(game, id);
      drive(run, dt);
      step(run, dt);
    }
  },

  /** When the clock on the wall moves, every car has stood that long, or run that long. */
  hear(game, event: Happening) {
    if (event.type !== 'clock.moved') return;
    const { passed } = event as ClockEvent;
    for (const [id, { live }] of Object.entries(game.state.cars)) {
      // Whoever is out driving lives through every second of it.
      if (live.road !== null) continue;
      const { ahead = 0 } = live;
      if (ahead > passed) live.ahead = ahead - passed;
      else {
        delete live.ahead;
        if (passed > ahead) lives(game, id, passed - ahead);
      }
    }
  },
};
