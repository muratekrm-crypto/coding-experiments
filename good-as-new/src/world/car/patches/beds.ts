/** Where on a car something can be put on, and what one finds there: read from the nodes `patch:<slot>` of its model. */
import { Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { PlaceKind, SlotId } from '../../../sim/index.ts';
import { Model } from '../../render/model.ts';
import type { CarView } from '../view.ts';
import { flatBed, rod, roundBed } from './bed.ts';
import type { Bed, Outline } from './bed.ts';
import { clamp, mix, smooth, wrap } from '../sums.ts';
import type { Way } from './handwork.ts';
import type { Wheel } from './strands.ts';

/** What a node of the pack says about itself. */
interface Mark {
  readonly kind: PlaceKind;
  readonly r?: number;
  readonly length?: number;
  readonly to?: readonly [number, number, number];
}

export interface Spot {
  readonly slot: SlotId;
  readonly place: PlaceKind;
  /** In the space of the part. */
  readonly at: Vector3;
  readonly turn: Quaternion;
  /** The way out of a hole, or along a hose. */
  readonly way: Vector3;
  readonly r: number;
  /** Where the other end is, of what ties two ends together. */
  readonly to: Vector3 | null;
}

/** Every place of a part that something can be put on, as the pack marks them. */
export function spotsOf(part: Object3D, slot: SlotId): Spot[] {
  const found: Spot[] = [];
  for (const node of part.children) {
    const [, of, kind] = /^patch:([^:]+)(?::(.+))?$/.exec(node.name) ?? [];
    if (of !== slot) continue;
    const mark = node.userData as Mark;
    found.push({
      slot, place: (kind as PlaceKind | undefined) ?? mark.kind, at: node.position.clone(), turn: node.quaternion.clone(),
      way: new Vector3(0, 1, 0).applyQuaternion(node.quaternion), r: mark.r ?? 0.005, to: mark.to === undefined ? null : new Vector3(...mark.to),
    });
  }
  return found;
}

/** From here on, in metres, what lies between two parts is a gasket and not a washer. */
const GASKET = 0.06;
const Y = new Vector3(0, 1, 0);

/** Half of what a part measures round its middle in the plane of a node, and where that middle is. */
function outlineOf(geometry: BufferGeometry, { at, turn, r }: Spot): { readonly at: Vector3; readonly outline: Outline } {
  if (r < GASKET) return { at: at.clone(), outline: [r, r, 2] };
  const position = geometry.getAttribute('position');
  const [low, high, one] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity), new Vector3()];
  const back = turn.clone().invert();
  for (let i = 0; i < position.count; i++) {
    one.fromBufferAttribute(position, i).sub(at).applyQuaternion(back);
    // Only where it is pressed together. What stands above that isn't its edge.
    if (Math.abs(one.y) > 0.012) continue;
    low.min(one);
    high.max(one);
  }
  if (!Number.isFinite(low.x)) return { at: at.clone(), outline: [r, r * 0.5, 5] };
  const middle = low.clone().add(high).multiplyScalar(0.5);
  middle.y = 0;
  return { at: middle.applyQuaternion(turn).add(at), outline: [(high.x - low.x) / 2, (high.z - low.z) / 2, 5] };
}

export interface Beds {
  readonly bed: Bed;
  /** Where on it water, gas or a spark comes out, or its middle. */
  readonly hurt: { readonly u: number; readonly v: number };
}

const [torn, wayOut, middle] = [new Vector3(), new Vector3(), new Vector3()];

/** Metres that the lips of a split stand up (`marks.ts`), and the scales of what has dried round it, and how far away the last of those lie. */
const [LIPS, SCALES, DRIED] = [0.0036, 0.0014, 0.1];
/** Places along and round something at which it is worked out how high all that stands. */
const [HERE, ROUND] = [33, 24];
const TAU = 2 * Math.PI;

/** Where a tear is and which way it looks, and how thick the hose was that it was made for. */
interface Torn {
  readonly at: Vector3;
  readonly out: Vector3;
  readonly radius: number;
}

/**
 * Metres that something round, on which a tear and its crust lie, stands above what is there now. A hose that has
 * lost its water falls in on itself and hangs. What lies on it stays where it was, and so it is in the air.
 */
function stood(bed: Bed, u: number, { at, out, radius }: Torn): (along: number, across: number) => number {
  const [point, off, core] = [new Vector3(), new Vector3(), new Vector3()];
  const middleAt = (along: number): Vector3 => {
    core.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      bed.on(along, (k / 4) * TAU, 0, point, off);
      core.addScaledVector(point, 0.25);
    }
    return core;
  };
  const moved = at.clone().addScaledVector(out, -radius).sub(middleAt(u));
  const high = Array.from({ length: HERE }, (_, i) => {
    const along = u + ((i / (HERE - 1)) * 2 - 1) * DRIED;
    const middle = middleAt(along).clone();
    return Array.from({ length: ROUND }, (__, k) => {
      bed.on(along, (k / ROUND) * TAU, 0, point, off);
      const now = point.sub(middle).length();
      const by = point.normalize().dot(moved);
      return Math.max(0, by + Math.sqrt(Math.max(0, by * by - moved.lengthSq() + radius * radius)) - now);
    });
  });
  return (along, across) => {
    const x = clamp(((along - u) / DRIED + 1) / 2) * (HERE - 1);
    const y = wrap(across / TAU) * ROUND;
    const [i, k] = [Math.min(HERE - 2, Math.floor(x)), Math.floor(y) % ROUND];
    const [one, two, next] = [high[i]!, high[i + 1]!, (k + 1) % ROUND];
    return mix(mix(one[k]!, one[next]!, y - Math.floor(y)), mix(two[k]!, two[next]!, y - Math.floor(y)), x - i);
  };
}

/** What it lies on is torn there and has crusted over. Whatever somebody puts on goes over all that, or both would look out of it. */
function overIt(bed: Bed, { u, v }: Beds['hurt'], torn: Torn): Bed {
  const { round, radius, low, high, outline, down } = bed;
  const stands = round ? stood(bed, u, torn) : () => 0;
  const rises = (along: number, across: number): number => {
    const x = Math.abs(along - u);
    const y = Math.abs(round ? Math.atan2(Math.sin(across - v), Math.cos(across - v)) * radius : across - v);
    const near = smooth(DRIED, 0.5 * DRIED, Math.hypot(x, y));
    // A crack in metal has no lips.
    const lips = round ? LIPS * smooth(2.4 * radius, 1.5 * radius, x) * smooth(1.15 * radius, 0.75 * radius, y) : 0;
    return near === 0 ? 0 : Math.max(lips, SCALES * near) + stands(along, across) * near;
  };
  return {
    round, radius, low, high, outline, down,
    on: (along, across, h, to, out) => bed.on(along, across, h + rises(along, across), to, out),
    find(point) {
      const spot = bed.find(point);
      return { ...spot, h: spot.h - rises(spot.u, spot.v) };
    },
  };
}

/** The way things fall, in the space of a part. */
export function downIn(part: Object3D): Vector3 {
  return new Vector3(0, -1, 0).applyQuaternion(part.getWorldQuaternion(new Quaternion()).invert());
}

/** Feels out one place of a car as it is right now. `part` is what the spot is in the space of. */
export function layBed(view: CarView, part: Object3D, spot: Spot, how: Way): Beds {
  const { slot, place, at, turn, way, r, to } = spot;
  part.updateWorldMatrix(true, false);
  const down = downIn(part);
  const leaks = view.leaksAt(slot, torn, wayOut);
  if (leaks) {
    part.worldToLocal(torn);
    wayOut.applyQuaternion(part.getWorldQuaternion(new Quaternion()).invert());
  }
  let twin;
  try {
    twin = view.twin(slot);
  } catch {
    // It isn't there: something else is strung where it was.
    twin = null;
  }
  try {
    const bed = ((): Bed => {
      if (to !== null) return rod({ at: at.clone().add(to).multiplyScalar(0.5), way: to.clone().sub(at), radius: 0.004 }, at.distanceTo(to), down);
      if (twin === null) return rod({ at, way, radius: r }, 0.1, down);
      const { geometry } = twin;
      if (place === 'tube') return roundBed(geometry, { at, way, radius: r }, down) ?? rod({ at, way, radius: r * 1.02 }, 0.1, down);
      if (place === 'joint' && how === 'stuff') {
        const { at: here, outline } = outlineOf(geometry, spot);
        return flatBed(geometry, here, turn, { reach: 0.03, hole: 1, outline }, down);
      }
      // Along a crack, one goes where it comes out.
      if (place === 'joint' && leaks) return flatBed(geometry, torn.clone(), new Quaternion().setFromUnitVectors(Y, wayOut), { reach: 0.045, hole: 0 }, down);
      return flatBed(geometry, at, turn, { reach: Math.min(0.05, Math.max(0.03, 2.4 * r)), hole: Math.min(r, 0.02) }, down);
    })();
    const found = leaks ? bed.find(torn) : null;
    // What drips there may come from somewhere else on the same part.
    const here = found !== null && (bed.round ? found.h < 0.03 && found.u > bed.low && found.u < bed.high : Math.hypot(found.u, found.v) < 0.8 * bed.radius);
    const { u, v } = here ? found : bed.round ? bed.find(middle.copy(at).addScaledVector(down, -0.02)) : { u: 0, v: 0 };
    return { bed: here ? overIt(bed, found, { at: torn, out: wayOut, radius: r }) : bed, hurt: { u, v } };
  } finally {
    twin?.geometry.dispose();
  }
}

/** What a node says about the pulleys a belt runs round. */
const wheelsIn = (part: Object3D): readonly (Wheel & { readonly slot: SlotId })[] | null =>
  (part.userData as { pulleys?: readonly (Wheel & { readonly slot: SlotId })[] }).pulleys ?? null;

/** Nodes that turn on a part and aren't called like it. */
const PULLEYS: Readonly<Record<SlotId, string>> = { water_pump: 'pump_pulley', alternator: 'alternator_pulley' };
/** Metres a pulley moves before anything strung round it has to follow. */
const SHIFTS = 0.0006;

/**
 * Where a link is strung. The old one may lie on the cloth or in the bin, and what does its work still belongs here:
 * so this is no node of the part, but one that stays behind in its place.
 */
export class Strung {
  readonly node = new Object3D();
  readonly #pulleys: readonly { readonly node: Object3D | null; readonly wheel: Wheel }[] | null;
  #wheels: readonly Wheel[] | null;

  constructor(view: CarView, slot: SlotId) {
    const name = `slot:${slot}`;
    let model: Model | null = null;
    view.root.traverse((one) => { if (one instanceof Model && one.mould.pack.nodes.some((node) => node.name === name)) model ??= one; });
    if (model === null) throw new Error(`Nothing can be strung at '${slot}': no model of this car has it`);
    const { mould: { pack: { nodes } } } = model as Model;
    const { parent, position, rotation, props } = nodes.find((node) => node.name === name)!;
    this.node.name = `strung ${slot}`;
    this.node.position.set(...position);
    this.node.quaternion.set(...rotation);
    this.node.userData = props;
    const on: Object3D = parent < 0 ? model : (model as Model).find(nodes[parent]!.name);
    on.add(this.node);
    this.#wheels = wheelsIn(this.node);
    this.#pulleys = this.#wheels === null ? null : wheelsIn(this.node)!.map((wheel) => ({ wheel, node: view.root.getObjectByName(PULLEYS[wheel.slot] ?? `slot:${wheel.slot}`) ?? null }));
  }

  /** The pulleys as they stand now, in the space of the node. Another list as soon as somebody has swung the alternator. Null where there are none. */
  get wheels(): readonly Wheel[] | null {
    if (this.#pulleys === null) return null;
    this.node.updateWorldMatrix(true, false);
    const now = this.#pulleys.map(({ node, wheel }) => {
      if (node === null) return wheel;
      node.updateWorldMatrix(true, false);
      const { x, y, z } = this.node.worldToLocal(node.getWorldPosition(new Vector3()));
      // Off its bolts, it is in somebody's hand.
      return Math.hypot(x - wheel.x, y - wheel.y) > 0.05 || Math.abs(z) > 0.1 ? wheel : { x, y, r: wheel.r };
    });
    if (now.some(({ x, y }, i) => Math.hypot(x - this.#wheels![i]!.x, y - this.#wheels![i]!.y) > SHIFTS)) this.#wheels = now;
    return this.#wheels;
  }
}
