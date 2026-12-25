/** What every part of a car is like as a thing one holds: how big, where its middle is, how it lies when nobody holds it. */
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import type { BoltId, CarSpec, SlotId } from '../../sim/index.ts';
import type { CarModels } from '../../world/car/view.ts';
import { SHOWN_LATER } from '../../world/render/model.ts';
import type { Mould } from '../../world/render/model.ts';
import type { Way } from './hold.ts';
import { above, placesOf } from './metal.ts';

export interface Shape {
  readonly slot: SlotId;
  /** Where it belongs, in the space of the car with its bonnet up. */
  readonly home: Matrix4;
  /** Points of its skin and the middle of its box, seen from its own node. */
  readonly points: readonly Vector3[];
  readonly middle: Vector3;
  /** Metres, the longest side first. */
  readonly sides: readonly [number, number, number];
  readonly way: Way;
  /** It takes both hands. */
  readonly both: boolean;
  /** Which way it comes off, in the space of the car: along what holds it, or else up. */
  readonly out: Vector3;
  /** Turned like that it lies by itself, and so high is its node over what it lies on. */
  readonly lies: { readonly turned: Quaternion; readonly high: number };
}

/** So many points are enough to know a thing by. */
const POINTS = 420;
/** Metres: from here on a thing is no longer picked up with two fingers, and from here on it takes two hands. */
const BIG = { hand: 0.066, both: 0.27, thin: 0.03 } as const;
/** Where a rule about sizes says something nobody would do. */
const WAYS: Readonly<Record<string, Way>> = {
  hose: 'tube', fuel_hose: 'pinch', lead: 'pinch', cable: 'pinch', vac_pipe: 'pinch', strap: 'pinch', dipstick: 'pinch', gasket: 'pinch', shield: 'pinch', fan: 'pinch',
  tappet: 'pinch', clamp: 'pinch', belt: 'pinch', fuel_filter: 'pinch', dist_cap: 'over', plug: 'pinch',
};
/** One hand is enough for these, however long they are. */
const LIGHT = new Set(['hose', 'lead', 'cable', 'vac_pipe', 'strap', 'dipstick', 'fuel_hose', 'belt', 'fan', 'shield']);

function shapeOf(mould: Mould, places: readonly Matrix4[], slot: SlotId, spec: CarSpec, outs: ReadonlyMap<BoltId, Vector3>): Shape | null {
  const { nodes } = mould.pack;
  const at = nodes.findIndex(({ name }) => name === `slot:${slot}`);
  const home = places[at]!;
  const inside = home.clone().invert();
  const all: Vector3[] = [];
  nodes.forEach((node, i) => {
    if (i < at || node.mesh === null || node.draw === 'decal' || SHOWN_LATER.test(node.name)) return;
    if (above(nodes, i, 'slot:') !== slot || above(nodes, i, 'bolt:') !== null) return;
    const position = mould.geometry(node.mesh).getAttribute('position');
    const own = inside.clone().multiply(places[i]!);
    for (let k = 0; k < position.count; k++) all.push(new Vector3().fromBufferAttribute(position, k).applyMatrix4(own));
  });
  if (all.length === 0) return null;
  const step = Math.max(1, all.length / POINTS);
  const points = Array.from({ length: Math.min(all.length, POINTS) }, (_, i) => all[Math.floor(i * step)]!);
  // The outermost ones have to be among them, or it would sink into what it lies on.
  for (const axis of ['x', 'y', 'z'] as const) {
    const sorted = all.reduce(([low, high], p) => [p[axis] < low[axis] ? p : low, p[axis] > high[axis] ? p : high] as [Vector3, Vector3], [all[0]!, all[0]!] as [Vector3, Vector3]);
    points.push(...sorted);
  }
  const box = new Box3().setFromPoints(all);
  const middle = box.getCenter(new Vector3());
  const sides = box.getSize(new Vector3()).toArray().sort((a, b) => b - a) as [number, number, number];
  const { kind } = spec.slots[slot]!;
  const both = sides[0] > BIG.both && !LIGHT.has(kind) && sides[2] > 0.01;
  const way = WAYS[kind] ?? (sides[0] < BIG.hand || (sides[2] < BIG.thin && !both) ? 'pinch' : 'over');
  const out = new Vector3();
  for (const [id, bolt] of Object.entries(spec.bolts)) if (bolt.holds.includes(slot) && bolt.head !== 'clip') out.add(outs.get(id) ?? out);
  if (out.length() < 0.3) out.set(0, 1, 0);
  return { slot, home, points, middle, sides, way, both, out: out.normalize(), lies: liesOf(all, home) };
}

/** It lies on its broadest side, and of those that are as broad on the one that is reached with the least turning. */
function liesOf(points: readonly Vector3[], home: Matrix4): Shape['lies'] {
  const stands = new Quaternion().setFromRotationMatrix(home);
  let best: { cost: number; turned: Quaternion; high: number } | null = null;
  for (const axis of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
    const up = new Vector3(...axis);
    const now = up.clone().applyQuaternion(stands);
    const turned = new Quaternion().setFromUnitVectors(now, UP).multiply(stands);
    let [low, high] = [Infinity, -Infinity];
    for (const point of points) {
      const y = point.dot(up);
      [low, high] = [Math.min(low, y), Math.max(high, y)];
    }
    const cost = high - low + now.angleTo(UP) * 0.012;
    if (best === null || cost < best.cost) best = { cost, turned, high: -low };
  }
  return best!;
}
const UP = new Vector3(0, 1, 0);

const all = new WeakMap<CarModels, Shapes>();

/** The parts of one kind of car. Every car of that kind has the same ones. */
export function shapesFor(models: CarModels, spec: CarSpec): Shapes {
  let shapes = all.get(models);
  if (shapes === undefined) all.set(models, (shapes = new Shapes(models, spec)));
  return shapes;
}

/** Every part these models have, worked out when it is asked for the first time. */
export class Shapes {
  readonly #moulds: readonly { readonly mould: Mould; readonly places: readonly Matrix4[] }[];
  readonly #spec: CarSpec;
  readonly #outs = new Map<BoltId, Vector3>();
  readonly #known = new Map<SlotId, Shape | null>();

  constructor({ bay, body }: CarModels, spec: CarSpec) {
    this.#spec = spec;
    this.#moulds = [bay, body].map((mould) => ({ mould, places: placesOf(mould) }));
    for (const { mould, places } of this.#moulds) mould.pack.nodes.forEach(({ name }, i) => {
      if (name.startsWith('bolt:')) this.#outs.set(name.slice(5), new Vector3(0, 1, 0).transformDirection(places[i]!));
    });
  }

  of(slot: SlotId): Shape | null {
    let shape = this.#known.get(slot);
    if (shape === undefined) {
      const own = this.#moulds.find(({ mould }) => mould.pack.nodes.some(({ name }) => name === `slot:${slot}`));
      shape = own === undefined || this.#spec.slots[slot] === undefined ? null : shapeOf(own.mould, own.places, slot, this.#spec, this.#outs);
      this.#known.set(slot, shape);
    }
    return shape;
  }
}
