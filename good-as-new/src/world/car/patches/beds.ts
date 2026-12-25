/** Where on a car something can be put on, and what one finds there: read from the nodes `patch:<slot>` of its model. */
import { Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import type { PlaceKind, SlotId } from '../../../sim/index.ts';
import type { CarView } from '../view.ts';
import { flatBed, rod, roundBed } from './bed.ts';
import type { Bed, Outline } from './bed.ts';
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

/** The way things fall, in the space of a part. */
export function downIn(part: Object3D): Vector3 {
  return new Vector3(0, -1, 0).applyQuaternion(part.getWorldQuaternion(new Quaternion()).invert());
}

/** Feels out one place of a car as it is right now. */
export function layBed(view: CarView, spot: Spot, how: Way): Beds {
  const { slot, place, at, turn, way, r, to } = spot;
  const part = view.part(slot)!;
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
    const { u, v } = found !== null && (bed.round ? found.h < 0.03 && found.u > bed.low && found.u < bed.high : Math.hypot(found.u, found.v) < 0.8 * bed.radius) ? found : bed.round ? bed.find(middle.copy(at).addScaledVector(down, -0.02)) : { u: 0, v: 0 };
    return { bed, hurt: { u, v } };
  } finally {
    twin?.geometry.dispose();
  }
}

/** The pulleys a belt runs round, in its own space. Null for everything that isn't one. */
export function wheelsOf(part: Object3D): readonly Wheel[] | null {
  return (part.userData as { pulleys?: readonly Wheel[] }).pulleys ?? null;
}
