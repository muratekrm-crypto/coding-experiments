/**
 * Hoses, leads and cables: soft things with two ends that may move apart. One end shakes with the
 * engine, the other sits on the body, and what is between gives. Each has two bones, one per end,
 * and a smooth share of both along its way.
 */
import { Matrix4, Object3D, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { SlotId } from '../../sim/index.ts';
import type { Placed } from './batch.ts';
import type { Part, Rig } from './rig.ts';
import type { Steps } from './steps.ts';
import { smooth } from './sums.ts';
import { Tube } from './tube.ts';

/** What a hose is pushed onto at the end next to its node, and at the other. Null is the body. */
const ENDS: Readonly<Record<string, readonly [SlotId | null, SlotId | null]>> = {
  'slot:hose_top': ['thermostat_housing', 'radiator'],
  'slot:hose_bottom': ['water_pump', 'radiator'],
  'slot:hose_heater': ['head', null],
  'slot:lead_1': ['plug_1', 'dist_cap'],
  'slot:lead_2': ['plug_2', 'dist_cap'],
  'slot:lead_3': ['plug_3', 'dist_cap'],
  'slot:lead_4': ['plug_4', 'dist_cap'],
  'slot:coil_lead': ['dist_cap', 'coil'],
  'slot:earth_strap': ['block', null],
  'slot:throttle_cable': ['carb', null],
  'slot:choke_cable': ['carb', null],
  battery_cable_pos: ['clamp_pos', null],
  battery_cable_neg: ['clamp_neg', null],
};
/** Metres by which an end hangs down once nothing holds it. */
const DROOP = 0.022;

/** What one end is held by, and how it stands to that. */
interface End {
  readonly part: Part | null;
  /** From the thing it is pushed onto to the hose, on a finished car. */
  readonly from: Matrix4;
  readonly bone: Placed;
}

/** A soft thing as its model has it, the same on every car. */
export class Course {
  /** The node it is drawn for. */
  readonly name: string;
  readonly tube: Tube;
  /** Where it stands on the finished car. */
  readonly rest: Matrix4;

  constructor(name: string, tube: Tube, rest: Matrix4) {
    this.name = name;
    this.tube = tube;
    this.rest = rest;
  }

  /** How much a point belongs to the far end. */
  share(p: Vector3): number {
    // The first and the last bit sit tight on what they are pushed onto.
    return smooth(0.12, 0.88, this.tube.nearest(p).t);
  }
}

/** All of them that a model has. */
export function* coursesOf(rig: Rig, geometryOf: (name: string) => BufferGeometry | null): Steps<ReadonlyMap<string, Course>> {
  const all = new Map<string, Course>();
  for (const name of Object.keys(ENDS)) {
    const [node, geometry] = [rig.node(name), geometryOf(name)];
    if (node === null || geometry === null) continue;
    all.set(name, new Course(name, yield* Tube.found(geometry, new Vector3()), rig.rest(node)));
    yield;
  }
  return all;
}

export class Span {
  readonly node: Object3D;
  /** The part it is, or hangs on. */
  readonly part: Part | null;
  readonly ends: readonly [End, End];

  constructor(node: Object3D, { name, rest }: Course, rig: Rig) {
    this.node = node;
    this.part = rig.above(node);
    const end = (slot: SlotId | null): End => {
      const part = slot === null ? null : rig.parts.get(slot) ?? null;
      const from = part === null ? rest : rig.rest(part.home.node).clone().invert().multiply(rest);
      return { part, from, bone: { matrixWorld: new Matrix4() } };
    };
    const [near, far] = ENDS[name] as (typeof ENDS)[string];
    this.ends = [end(near), end(far)];
  }

  /** Off the car it moves as one. */
  get loose(): boolean {
    return this.part !== null && this.part.home.left && this.part.home.node === this.node;
  }

  place(body: Matrix4): void {
    if (this.loose) {
      for (const { bone } of this.ends) bone.matrixWorld.copy(this.node.matrixWorld);
      return;
    }
    const [a, b] = this.ends;
    const [aHolds, bHolds] = [holds(a), holds(b)];
    if (aHolds || !bHolds) put(a, body, aHolds);
    if (bHolds) put(b, body, true);
    if (!aHolds) hang(a, b);
    if (!bHolds) hang(b, a);
  }
}

const holds = ({ part }: End): boolean => part === null || (part.fitted && !part.home.left) || part.spec.kind === 'clamp';

function put({ part, from, bone }: End, body: Matrix4, held: boolean): void {
  if (part === null || !held) bone.matrixWorld.multiplyMatrices(body, from);
  else bone.matrixWorld.multiplyMatrices(part.home.node.matrixWorld, from);
}

/** An end that nothing holds goes where the other one goes, and a little down. */
function hang(free: End, other: End): void {
  free.bone.matrixWorld.copy(other.bone.matrixWorld);
  const { elements } = free.bone.matrixWorld;
  elements[13] = (elements[13] as number) - DROOP;
}

/** Works out all bones once the scene knows where everything is. Has to come before the batches. */
export class Spans extends Object3D {
  readonly all: ReadonlyMap<string, Span>;
  /** Whatever goes with a hose. */
  readonly riders: Rider[] = [];
  readonly #body: Object3D;

  constructor(rig: Rig, body: Object3D, courses: ReadonlyMap<string, Course>) {
    super();
    this.name = 'spans';
    this.#body = body;
    this.all = new Map([...courses].map(([name, course]) => [name, new Span(rig.node(name) as Object3D, course, rig)]));
  }

  /** `share`: how much it belongs to the far end. `node` is a child of the hose; without it the thing is in the space of the hose. */
  ride(name: string, share: number, node: Object3D | null): Rider {
    const rider = new Rider(this.all.get(name) as Span, share, node);
    this.riders.push(rider);
    return rider;
  }

  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    this.place();
  }

  place(): void {
    for (const one of this.all.values()) one.place(this.#body.matrixWorld);
    for (const one of this.riders) one.place();
  }
}

/** A clip on a hose, or a split in it: it goes with the hose where it sits. */
export class Rider implements Placed {
  readonly matrixWorld = new Matrix4();
  readonly #span: Span;
  readonly #share: number;
  readonly #node: Object3D | null;

  constructor(span: Span, share: number, node: Object3D | null) {
    this.#span = span;
    this.#share = share;
    this.#node = node;
  }

  place(): void {
    const { elements: to } = this.matrixWorld;
    const [{ bone: a }, { bone: b }] = this.#span.ends;
    const w = this.#share;
    for (let i = 0; i < 16; i++) to[i] = (a.matrixWorld.elements[i] as number) * (1 - w) + (b.matrixWorld.elements[i] as number) * w;
    if (this.#node !== null) this.matrixWorld.multiply(this.#node.matrix);
  }
}
