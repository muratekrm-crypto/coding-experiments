/** A car as it rolls into the street: every slot filled, every bolt done up, as worn as its odometer says. */
import { clamp } from '../num.ts';
import { stream } from '../rng.ts';
import type { Rng } from '../rng.ts';
import type { CarContent, CarSpec, CarState, KindSpec, LiveState, PartState, Who } from './types.ts';

export interface NewCar {
  id: string;
  model: string;
  owner: Who;
  colour?: string;
  plate?: string;
  /** km */
  odo?: number;
}

export function build(kit: CarContent, { id, model, owner, colour = 'white', plate = '', odo = 60_000 }: NewCar, seed: number): CarState {
  const spec = kit.cars[model];
  if (spec === undefined) throw new Error(`Nobody knows the model '${model}'`);
  const memory = { build: seed };
  const roll = stream(memory, 'build');
  const parts: Record<string, PartState> = {};
  for (const [slot, { kind }] of Object.entries(spec.slots)) {
    const about = kit.kinds[kind];
    if (about === undefined) throw new Error(`${slot} of the ${spec.name} is a '${kind}', and nobody knows what that is`);
    parts[slot] = used(kind, about, odo, roll);
  }
  // Whoever fitted this belt set it properly, and it has stretched a little since.
  parts[spec.belt.arm]!.adjust += 1.5 * parts[spec.belt.slot]!.wear * 0.75;
  return {
    id, model, owner, colour, plate, odo,
    parts,
    bolts: Object.fromEntries(Object.keys(spec.bolts).map((bolt) =>
      [bolt, { turn: roll.range(0.92, 1.06), stripped: false, missing: false }])),
    fluids: {
      coolant: { level: roll.range(0.92, 1), age: odo % 40_000, foreign: 0, stirred: {} },
      oil: { level: roll.range(0.75, 0.98), age: odo % 7500, foreign: 0, stirred: {} },
      fuel: { level: roll.range(0.3, 0.8), age: 0, foreign: 0, stirred: {} },
      brake: { level: roll.range(0.85, 1), age: odo % 50_000, foreign: 0, stirred: {} },
    },
    heat: { engine: 18, rad: 18, exhaust: 18, soak: 0, ambient: 18 },
    battery: { charge: roll.range(0.85, 0.97), health: roll.range(0.8, 0.98) },
    grime: Object.fromEntries(Object.keys(spec.regions).map((region) =>
      [region, { oil: roll.range(0, 0.08), dust: roll.range(0.1, 0.35), soot: 0, crust: 0, wet: 0 }])),
    strangers: [],
    log: [],
    live: still(spec, odo, memory.build),
  };
}

/** A part somewhere in its life. Things that wear out get replaced on the way, mostly in time. */
function used(kind: string, { life, adjust }: KindSpec, odo: number, roll: Rng): PartState {
  const lived = (odo * roll.range(0.7, 1.1)) / life;
  const wear = clamp(lived < 0.4 ? lived : 0.1 + ((lived * 7.3) % 0.3));
  return {
    kind, grade: 'original', wear, damage: 0, dirt: roll.range(0, 0.12), adjust: adjust?.right ?? 0, fitted: true, patch: null,
  };
}

/** A new part off the shelf. */
export function fresh(kind: string, { adjust }: KindSpec, grade: PartState['grade'], roll: Rng): PartState {
  return {
    kind, grade, wear: grade === 'used' ? roll.range(0.25, 0.55) : 0, damage: 0, dirt: 0, adjust: adjust?.right ?? 0, fitted: true, patch: null,
  };
}

/** A machine at rest. */
function still(spec: CarSpec, odo: number, dice: number): LiveState {
  return {
    awake: false,
    controls: { key: 'off', throttle: 0, clutch: 0, brake: 0, choke: 0, gear: 0, handbrake: true, lights: false },
    wheel: { wish: 'nothing', aim: 0, time: 0, tries: 0, foot: 0 },
    world: { rain: 0, slope: 0, cargo: 0 },
    running: false, rpm: 0, crank: 0.27, surge: 0,
    cylinders: spec.engine.cylinders.map(() => ({ fill: 0, gas: 0, work: 0, push: 0, mean: 1, snap: 0, soaked: 0, dead: false })),
    manifold: 1, film: 0, bowl: 1, unburnt: 0, pop: 0,
    volts: 12.4, amps: 0, polar: 0, magnet: 0, drops: false, clicks: 0, pull: 0,
    slip: 0, belt: 0,
    water: 0, vents: 0, boiling: false, oil: 0,
    speed: 0, rolled: 0,
    mean: { rpm: 0, fill: 0, fuel: 0, raw: 0, drips: 0, mixture: 0, uneven: 0 },
    smell: { rubber: 0, petrol: 0, sweet: 0, oil: 0, exhaust: 0 },
    due: 0, worn: odo, dice,
  };
}
