/** Somebody who does anything at all to a car, in any order and without any sense. */
import assert from 'node:assert/strict';
import { cars } from '../../src/content/cars/index.ts';
import type { Act, CarState, Command, Fluid, Game, Test } from '../../src/sim/index.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { TRIALS } from '../../tools/sim/fair.ts';
import { stand } from './finite.ts';

const { slots, bolts, regions } = cars.cars['keklik']!;
const names = {
  slot: Object.keys(slots), bolt: Object.keys(bolts), region: Object.keys(regions),
  thing: Object.keys(cars.things), material: Object.keys(cars.materials), cause: Object.keys(cars.causes), driver: Object.keys(cars.drivers),
};
const FLUIDS: readonly Fluid[] = ['coolant', 'oil', 'fuel', 'brake'];
const TESTS: readonly Test[] = TRIALS.flatMap(({ tests }) => tests);

/** Every kind of act there is. A new one that is missing here doesn't get past the compiler. */
const ACTS: { [T in Act['type']]: (rng: Rng) => Extract<Act, { type: T }> } = {
  'bolt.turn': (rng) => ({ type: 'bolt.turn', bolt: rng.pick(names.bolt), to: rng.range(-0.2, 1.6) }),
  'bolt.fit': (rng) => ({ type: 'bolt.fit', bolt: rng.pick(names.bolt) }),
  'part.off': (rng) => ({ type: 'part.off', slot: rng.pick(names.slot) }),
  'part.on': (rng) => ({ type: 'part.on', slot: rng.pick(names.slot) }),
  'part.fit': (rng) => ({ type: 'part.fit', slot: rng.pick(names.slot), grade: rng.pick(['original', 'copy', 'used'] as const) }),
  'part.take': (rng) => ({ type: 'part.take', slot: rng.pick(names.slot) }),
  'part.swap': (rng) => ({ type: 'part.swap', slot: `plug_${1 + rng.int(4)}`, with: `plug_${1 + rng.int(4)}` }),
  'part.clean': (rng) => ({ type: 'part.clean', slot: rng.pick(names.slot), care: rng.range(-0.5, 1.5) }),
  'part.adjust': (rng) => ({ type: 'part.adjust', slot: rng.pick(names.slot), to: rng.range(-30, 60) }),
  'patch.put': (rng) => {
    const slot = rng.pick(names.slot);
    const { places } = slots[slot]!;
    return {
      type: 'patch.put', slot, material: rng.pick(names.material), care: rng.range(-0.5, 1.5),
      ...(places.length > 0 ? { place: rng.pick(places) } : {}), ...(rng.chance(0.5) ? { tie: rng.pick(names.material) } : {}),
    };
  },
  'patch.off': (rng) => ({ type: 'patch.off', slot: rng.pick(names.slot) }),
  'fluid.pour': (rng) => ({ type: 'fluid.pour', fluid: rng.pick(FLUIDS), amount: rng.range(-1, 2) }),
  'fluid.drain': (rng) => ({ type: 'fluid.drain', fluid: rng.pick(FLUIDS) }),
  'fluid.stir': (rng) => ({ type: 'fluid.stir', fluid: rng.pick(FLUIDS), material: rng.pick(names.material) }),
  'car.wipe': (rng) => ({ type: 'car.wipe', region: rng.pick(names.region), care: rng.range(-0.5, 1.5) }),
  'car.splash': (rng) => ({ type: 'car.splash', region: rng.pick(names.region), amount: rng.range(-0.5, 1.5) }),
  'tool.lay': (rng) => ({ type: 'tool.lay', what: rng.pick(names.thing), where: rng.pick(names.region) }),
  'tool.take': (rng) => ({ type: 'tool.take', what: rng.pick(names.thing), where: rng.pick(names.region) }),
  'car.test': (rng) => ({ type: 'car.test', test: rng.pick(TESTS) }),
  'car.controls': (rng) => ({
    type: 'car.controls',
    set: {
      key: rng.pick(['off', 'on', 'start'] as const), throttle: rng.next(), clutch: rng.next(), brake: rng.next(), choke: rng.next(),
      gear: rng.int(5), handbrake: rng.chance(0.5), lights: rng.chance(0.5),
    },
  }),
  'car.wish': (rng) => {
    const wish = rng.pick(['start', 'idle', 'rev', 'drive', 'stop'] as const);
    return { type: 'car.wish', wish, aim: wish === 'drive' ? rng.range(0, 140) : rng.range(500, 7000) };
  },
  'car.note': (rng) => ({ type: 'car.note', on: rng.pick(names.slot), said: rng.pick(['Good as new.', 'It makes a sound.']) }),
};
const KINDS = Object.keys(ACTS) as Act['type'][];
/** Acts that take a mechanic seconds, and the engine is more fun to run than to empty. */
const RARE: ReadonlySet<string> = new Set(['fluid.drain', 'car.test', 'part.off']);

/** Something to do. Mostly to one car, now and then to the world around it. */
export function whim(rng: Rng, car = 'car'): Command {
  if (rng.chance(0.06)) return { type: 'car.world', car, ambient: rng.range(-15, 42), rain: rng.next(), slope: rng.range(-0.2, 0.2), cargo: rng.range(0, 700) };
  if (rng.chance(0.04)) return { type: 'car.break', car, cause: rng.pick(names.cause) };
  if (rng.chance(0.06)) return { type: 'clock.wait', minutes: rng.range(0, 90) };
  let kind = rng.pick(KINDS);
  if (RARE.has(kind) && rng.chance(0.8)) kind = 'car.wish';
  return { ...ACTS[kind](rng), car, by: 'somebody' };
}

/** Somebody at the wheel who has never seen one. The bonnet is open and other people work on it all the while. */
function wheel(game: Game, rng: Rng): Command {
  if (game.state.drive === null) return { type: 'drive.begin', car: 'car', by: 'somebody', with: rng.chance(0.3) ? ['somebody else'] : [] };
  if (rng.chance(0.1)) return { type: 'drive.end' };
  if (rng.chance(0.15)) return { type: 'drive.back' };
  return {
    type: 'drive.hold', gas: rng.range(-1, 2), brake: rng.chance(0.3) ? rng.next() : 0, steer: rng.chance(0.4) ? rng.range(-2, 2) : 0,
    clutch: rng.chance(0.2) ? rng.next() : 0, gear: rng.chance(0.6) ? null : rng.int(6) - 1, engine: rng.chance(0.9), lights: rng.chance(0.5),
  };
}

/** So many whims, with a little time after each. */
export function abuse(game: Game, rng: Rng, times: number): void {
  for (let i = 0; i < times; i++) {
    if (rng.chance(0.03)) game.dispatch({ type: 'car.finger', car: 'car', on: rng.chance(0.5) ? rng.pick(names.slot) : null });
    game.dispatch(rng.chance(game.state.drive === null ? 0.05 : 0.4) ? wheel(game, rng) : whim(rng));
    game.tick(rng.range(0, 1.5));
  }
}

/** Days with some owner in some weather. */
export function away(game: Game, rng: Rng, days: number): void {
  const weather = Array.from({ length: days }, () => {
    const day = rng.range(-8, 40);
    return { day, night: day - rng.range(3, 14), rain: rng.chance(0.4) ? rng.next() : 0 };
  });
  game.dispatch({ type: 'car.age', car: 'car', days, driver: rng.pick(names.driver), weather });
}

/** Everything as good as new, by magic. A wreck that never starts again has nothing left to go wrong. */
export function heal({ parts, bolts: screws, fluids, battery, grime }: CarState): void {
  for (const part of Object.values(parts)) {
    Object.assign(part, { wear: 0, damage: 0, dirt: 0, adjust: cars.kinds[part.kind]!.adjust?.right ?? 0, fitted: true, patch: null });
    delete part.away;
  }
  for (const bolt of Object.values(screws)) Object.assign(bolt, { turn: 1, stripped: false, missing: false });
  for (const fluid of Object.values(fluids)) Object.assign(fluid, { level: 1, age: 0, foreign: 0, stirred: {} });
  for (const at of Object.values(grime)) Object.assign(at, { oil: 0, dust: 0, soot: 0, crust: 0, wet: 0 });
  Object.assign(battery, { charge: 0.9, health: 0.95 });
}

/** Whatever happened to it, a car stays a car: plain numbers, and none beyond what there is. */
export function sound(car: CarState, when: string): void {
  stand(car, when);
  const beyond: string[] = [];
  const within = (what: string, value: number, low: number, high: number) => {
    if (value < low || value > high) beyond.push(`${what} is ${value}`);
  };
  for (const [slot, { kind, wear, damage, dirt, adjust, patch }] of Object.entries(car.parts)) {
    within(`${slot}.wear`, wear, 0, 1);
    within(`${slot}.damage`, damage, 0, 1);
    within(`${slot}.dirt`, dirt, 0, 1);
    const set = cars.kinds[kind]!.adjust;
    if (set !== undefined) within(`${slot}.adjust`, adjust, Math.min(0, set.low), set.high * 2);
    if (patch !== null) for (const key of ['care', 'clean', 'life'] as const) within(`${slot}.patch.${key}`, patch[key], 0, 1);
  }
  for (const [id, { turn }] of Object.entries(car.bolts)) within(id, turn, 0, 1.4);
  for (const [id, { level, foreign, age }] of Object.entries(car.fluids)) {
    within(`${id}.level`, level, 0, 1.5);
    within(`${id}.foreign`, foreign, 0, 1);
    within(`${id}.age`, age, 0, 1e6);
  }
  for (const [region, grime] of Object.entries(car.grime)) {
    for (const [key, value] of Object.entries(grime)) within(`${region}.${key}`, value, 0, 1);
  }
  const { heat, battery, live } = car;
  within('engine', heat.engine, -30, 400);
  within('rad', heat.rad, -30, 400);
  within('exhaust', heat.exhaust, -30, 1100);
  within('soak', heat.soak, -30, 400);
  within('charge', battery.charge, 0, 1);
  within('health', battery.health, 0, 1);
  within('rpm', live.rpm, -8000, 8500);
  within('crank', live.crank, 0, 2);
  within('volts', live.volts, 0, 17);
  within('slip', live.slip, 0, 1);
  within('water', live.water, 0, 3);
  within('oil', live.oil, 0, 8);
  within('speed', live.speed, -60, 70);
  assert.deepEqual(beyond, [], when);
}
