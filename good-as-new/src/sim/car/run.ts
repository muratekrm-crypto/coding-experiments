/**
 * A car in motion: its state, its model, and shortcuts between the two. Nothing in here is saved.
 * Every number that matters from one step to the next lies in the `CarState`, so a run can be
 * thrown away and made again at any moment.
 */
import { line } from '../num.ts';
import { cool, offTheRoad } from './still.ts';
import type {
  BoltId, BoltState, CarContent, CarSpec, CarState, CylinderSpec, CylinderState, Fluid, Limit, LiveState, MaterialId,
  NodeId, PartState, RegionId, SlotId, SlotSpec, ThingId,
} from './types.ts';

/** Something the machine does on its own, that somebody would tell you about. */
export type Incident =
  | { type: 'engine.started' }
  | { type: 'engine.died' }
  | { type: 'engine.boiled'; slot: SlotId }
  /** Iron that no water cools: it ticks and smells of hot paint. Then the engine labours. After that something gives. */
  | { type: 'engine.baked'; slot: SlotId }
  | { type: 'engine.laboured'; slot: SlotId }
  | { type: 'gasket.blown'; slot: SlotId }
  | { type: 'hose.burst'; slot: SlotId }
  | { type: 'belt.thrown'; slot: SlotId }
  /** One that ran has been gone for a while, and one that was gone is there again. */
  | { type: 'cylinder.dead'; slot: SlotId; cylinder: number }
  | { type: 'cylinder.back'; cylinder: number }
  /** Water runs out in a stream. So many litres by now. */
  | { type: 'fluid.runs'; slot: SlotId; fluid: Fluid; litres: number }
  | { type: 'patch.failed'; slot: SlotId; material: MaterialId; why: Limit }
  /** Something that lay about has got into something that turns, or has gone overboard. */
  | { type: 'thing.struck'; slot: SlotId; what: ThingId }
  | { type: 'thing.lost'; what: ThingId };

/** One cylinder with everything that belongs to it. */
export interface Cylinder {
  readonly n: number;
  readonly spec: CylinderSpec;
  readonly now: CylinderState;
  readonly plug: PartState;
  readonly lead: PartState;
  readonly inlet: PartState;
  readonly outlet: PartState;
  readonly inletValve: PartState;
  readonly outletValve: PartState;
  readonly nuts: readonly BoltState[];
}

/** What follows from a model alone. Worked out once per model. */
export interface Plan {
  readonly bolts: ReadonlyMap<SlotId, readonly BoltId[]>;
  /** How much of a sound at the first node is felt at the second. */
  readonly reach: ReadonlyMap<NodeId, ReadonlyMap<NodeId, number>>;
  /** Every region, where its drips land, and how much rain gets there. */
  readonly regions: readonly { id: RegionId; below: RegionId | null; exposed: number }[];
  /** The wheel bearings. */
  readonly bearings: readonly SlotId[];
}

export interface CarRun {
  readonly car: CarState;
  readonly live: LiveState;
  readonly spec: CarSpec;
  readonly kit: CarContent;
  readonly plan: Plan;
  readonly cylinders: readonly Cylinder[];
  /** The bolts of each slot. Bolts and parts are changed in place and never replaced, so these stay true. */
  readonly bolts: ReadonlyMap<SlotId, readonly BoltState[]>;
  /** The same for parts: they are looked up a million times a day, and `car.parts` is slow at that. */
  readonly parts: ReadonlyMap<SlotId, PartState>;
  /** Slots that carry a patch. Whoever puts one on or takes one off calls `refresh`. */
  patched: readonly SlotId[];
  tell(incident: Incident): void;
}

export function part(run: CarRun, slot: SlotId): PartState {
  const found = run.parts.get(slot);
  if (found === undefined) throw new Error(`A ${run.spec.name} has no slot '${slot}'`);
  return found;
}

export function slotSpec(run: CarRun, slot: SlotId): SlotSpec {
  const found = run.spec.slots[slot];
  if (found === undefined) throw new Error(`A ${run.spec.name} has no slot '${slot}'`);
  return found;
}

export function bolt(run: CarRun, id: BoltId): BoltState {
  const found = run.car.bolts[id];
  if (found === undefined) throw new Error(`A ${run.spec.name} has no bolt '${id}'`);
  return found;
}

/** 0 not held at all, 1 as tight as it should be. A stripped thread holds a third. */
export function grip(one: BoltState): number {
  if (one.missing) return 0;
  return Math.min(1, one.turn) * (one.stripped ? 0.35 : 1);
}

/** How firmly a part sits, over all its bolts. 0 when it's off. */
export function held(run: CarRun, slot: SlotId): number {
  if (!part(run, slot).fitted) return 0;
  const bolts = run.bolts.get(slot);
  if (bolts === undefined) return 1;
  let sum = 0;
  for (const one of bolts) sum += grip(one);
  return sum / bolts.length;
}

/**
 * Whether something that one adjusts stays where it is left, from 0 to 1. A little friction in all
 * of its bolts is enough for that. Without one of them the others have to be tight.
 */
export function stays(grips: readonly number[]): number {
  if (grips.length === 0) return 1;
  const mean = grips.reduce((sum, one) => sum + one, 0) / grips.length;
  return Math.max(line(Math.min(...grips), 0.1, 0.2), line(mean, 0.3, 0.45));
}

export function refresh(run: CarRun): void {
  run.patched = Object.keys(run.car.parts).filter((slot) => run.car.parts[slot]!.patch !== null);
}

const plans = new WeakMap<CarSpec, Plan>();

function planOf(spec: CarSpec): Plan {
  let plan = plans.get(spec);
  if (plan === undefined) {
    plan = {
      bolts: boltsBySlot(spec), reach: reach(spec), regions: regions(spec),
      bearings: Object.keys(spec.slots).filter((slot) => spec.slots[slot]!.kind === 'bearing'),
    };
    plans.set(spec, plan);
  }
  return plan;
}

function boltsBySlot(spec: CarSpec): Map<SlotId, BoltId[]> {
  const bolts = new Map<SlotId, BoltId[]>();
  for (const [id, { holds }] of Object.entries(spec.bolts)) {
    for (const slot of holds) bolts.set(slot, [...(bolts.get(slot) ?? []), id]);
  }
  return bolts;
}

/** The best way through the metal: shares multiply along it, and the loudest way wins. */
function reach(spec: CarSpec): Map<NodeId, Map<NodeId, number>> {
  const all = new Map<NodeId, Map<NodeId, number>>();
  for (const start of Object.keys(spec.nodes)) {
    const best = new Map<NodeId, number>([[start, 1]]);
    const open = [start];
    for (let from = open.shift(); from !== undefined; from = open.shift()) {
      for (const [a, b, share] of spec.links) {
        const to = a === from ? b : b === from ? a : null;
        if (to === null) continue;
        const arrives = best.get(from)! * share;
        if (arrives <= (best.get(to) ?? 0)) continue;
        best.set(to, arrives);
        open.push(to);
      }
    }
    all.set(start, best);
  }
  return all;
}

/** A region gets as much rain as what sits in it, on average. */
function regions(spec: CarSpec): Plan['regions'] {
  return Object.entries(spec.regions).map(([id, { below }]) => {
    const slots = Object.values(spec.slots).filter((slot) => slot.region === id);
    return { id, below, exposed: slots.reduce((sum, { around }) => sum + around.wet, 0) / Math.max(1, slots.length) };
  });
}

/** Makes a run for a car. `tell` hears what happens to it on its own. */
export function runFor(car: CarState, kit: CarContent, tell: (incident: Incident) => void = () => {}): CarRun {
  const spec = kit.cars[car.model];
  if (spec === undefined) throw new Error(`Nobody knows the model '${car.model}'`);
  const of = (slot: SlotId): PartState => {
    const found = car.parts[slot];
    if (found === undefined) throw new Error(`A ${spec.name} has no slot '${slot}'`);
    return found;
  };
  // A car from an old save has never been on the loop.
  if (car.live.ride === undefined) Object.assign(car.live, offTheRoad());
  car.live.controls.steer ??= 0;
  // Nor has it ever been told apart whether its iron bakes, or how long a cylinder has been gone.
  if (car.live.bakes === undefined) {
    Object.assign(car.live, cool());
    car.live.smell.paint = 0;
    for (const now of car.live.cylinders) now.gone = 0;
  }
  const plan = planOf(spec);
  const run: CarRun = {
    car,
    live: car.live,
    spec,
    kit,
    plan,
    parts: new Map(Object.entries(car.parts)),
    bolts: new Map([...plan.bolts].map(([slot, ids]) => [slot, ids.map((id) => car.bolts[id]!)])),
    cylinders: spec.engine.cylinders.map((one, i) => ({
      n: i + 1,
      spec: one,
      now: car.live.cylinders[i]!,
      plug: of(one.plug),
      lead: of(one.lead),
      inlet: of(one.inlet),
      outlet: of(one.outlet),
      inletValve: of(one.inletValve),
      outletValve: of(one.outletValve),
      nuts: one.nuts.map((id) => car.bolts[id]!),
    })),
    patched: [],
    tell,
  };
  refresh(run);
  return run;
}

/** The same car a second time, to try something out on. What happens to it happens to nobody. */
export function fork(run: CarRun): CarRun {
  return runFor(structuredClone(run.car), run.kit);
}
