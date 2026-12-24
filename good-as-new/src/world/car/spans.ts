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
  /** Where the end is, in the hose's own space. */
  readonly at: Vector3;
  readonly bone: Placed;
}

export class Span {
  readonly node: Object3D;
  readonly tube: Tube;
  /** The part it is, or hangs on. */
  readonly part: Part | null;
  readonly ends: readonly [End, End];
  readonly #rest: Matrix4;

  constructor(node: Object3D, geometry: BufferGeometry, rig: Rig, ends: readonly [SlotId | null, SlotId | null]) {
    this.node = node;
    this.part = rig.above(node);
    this.tube = Tube.of(geometry, new Vector3());
    this.#rest = rig.rest(node);
    const end = (slot: SlotId | null, t: number): End => {
      const part = slot === null ? null : rig.parts.get(slot) ?? null;
      const from = part === null ? this.#rest.clone() : rig.rest(part.home.node).clone().invert().multiply(this.#rest);
      return { part, from, at: this.tube.at(t, new Vector3()), bone: { matrixWorld: new Matrix4() } };
    };
    this.ends = [end(ends[0], 0), end(ends[1], 1)];
  }

  /** How much a point belongs to the far end. */
  share(p: Vector3): number {
    // The first and the last bit sit tight on what they are pushed onto.
    return smooth(0.12, 0.88, this.tube.nearest(p).t);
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
  readonly all: readonly Span[];
  /** Whatever goes with a hose. */
  readonly riders: Rider[] = [];
  readonly #body: Object3D;

  constructor(rig: Rig, body: Object3D, geometryOf: (name: string) => BufferGeometry | null) {
    super();
    this.name = 'spans';
    this.#body = body;
    this.all = Object.entries(ENDS).flatMap(([name, ends]) => {
      const [node, geometry] = [rig.node(name), geometryOf(name)];
      return node === null || geometry === null ? [] : [new Span(node, geometry, rig, ends)];
    });
  }

  of(node: Object3D): Span | undefined {
    return this.all.find((one) => one.node === node);
  }

  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    this.place();
  }

  place(): void {
    for (const one of this.all) one.place(this.#body.matrixWorld);
    for (const one of this.riders) one.place();
  }
}

/** A clip on a hose, or a split in it: it goes with the hose where it sits. */
export class Rider implements Placed {
  readonly matrixWorld = new Matrix4();
  readonly #span: Span;
  readonly #share: number;
  readonly #node: Object3D | null;

  /** `node` is a child of the hose; without it the thing is in the space of the hose. */
  constructor(span: Span, at: Vector3, node: Object3D | null) {
    this.#span = span;
    this.#share = span.share(at);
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
