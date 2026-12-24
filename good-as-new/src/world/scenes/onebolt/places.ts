/**
 * Where one can go in the one-bolt build, and what a look or a click means from there. Plain
 * numbers and sums without a scene, so that a test can stand anywhere and point at everything.
 */
import { Box3, Matrix4, Plane, Vector3 } from 'three';
import type { Ray } from 'three';
import { DOCK } from '../../../hands/hands.ts';
import type { Dock } from '../../camera/docks.ts';
import type { FloorPlan, Solid } from '../../camera/floor.ts';
import type { Aim } from '../../camera/player.ts';
import type { Block } from '../../camera/space.ts';
import { ROOM } from '../../corner/set.ts';

type P3 = readonly [number, number, number];

/** Where one stands when the shutter goes up, and what one sees first. */
export const START = { at: [-0.95, 1.61, -4.35], to: [0.42, 0.98, 0.2] } as const;
/** At the open window of the driver's door. */
export const WINDOW: Dock = {
  id: 'driver_window', at: [-1.04, 1.21, 0.13], to: [-0.48, 0.835, -0.34], fov: 40, limits: { yaw: 5, pitch: 4 }, left: DOCK.id,
};
export const MAN: Dock = { id: 'man', at: [1.12, 1.42, -0.72], to: [1.93, 1.0, 0.62], fov: 44, limits: { yaw: 6, pitch: 4 } };
/** A step back from the bumper, where one has to stand for the bonnet to come down. Whoever lifts it is brought closer after that. */
export const NOSE: Dock = { id: 'nose', at: [-0.12, 1.57, -2.86], to: [-0.02, 0.98, -1.3], fov: 48, limits: { yaw: 4, pitch: 3 }, right: WINDOW.id, reach: 3.2 };

const box = (x0: number, x1: number, z0: number, z1: number, to = 2, from = 0.25): Solid =>
  ({ kind: 'box', at: [(x0 + x1) / 2, (z0 + z1) / 2], size: [x1 - x0, z1 - z0], from, to });
const round = (x: number, z: number, r: number, to = 1): Solid => ({ kind: 'circle', at: [x, z], r, from: 0, to });

export const FLOOR: FloorPlan = {
  solids: [
    box(-0.8, 0.8, -1.92, 2.1, 0.95), box(-0.7, 0.7, -0.35, 1.6, 1.42),
    { kind: 'wall', a: [ROOM.left, ROOM.back], b: [ROOM.right, ROOM.back] }, { kind: 'wall', a: [ROOM.left, ROOM.back], b: [ROOM.left, ROOM.front] },
    { kind: 'wall', a: [ROOM.right, ROOM.back], b: [ROOM.right, ROOM.front] },
    // The open door of the driver.
    { kind: 'wall', a: [-0.8, -0.54], b: [-1.42, -0.2] },
    // The street is still asleep, and there is a car to be looked at.
    { kind: 'wall', a: [ROOM.left, 4.75], b: [ROOM.right, 4.75] },
    box(2.05, 2.95, -3.65, -0.6, 0.95, 0), round(1.9, 0.6, 0.42, 1.35), round(2.36, 0.06, 0.24, 0.6),
    round(2.71, 3.78, 0.3), round(2.32, 3.42, 0.2), round(2.3, 4.42, 0.32), box(-2.6, -1.95, -1.95, -0.85, 0.95, 0), round(-2.24, 0.3, 0.42),
    round(-2.26, 1.52, 0.32), box(-2.6, -2.05, 1.9, 2.95, 1, 0), round(-2.2, 3.3, 0.25, 2.5), round(-2.35, 4.1, 0.2, 1.6), round(-2.3, 4.72, 0.2),
    round(-1.33, -2, 0.3, 0.7), round(-1.5, -1.05, 0.2, 0.5),
  ],
  ground: [],
};
/** The open bonnet hangs in the air on its hinges, and its stay in front of it. */
const RAISED: readonly Block[] = [{ at: [0, 1.38, -0.99], size: [1.42, 0.05, 1.12], tilt: 0.995 }];

/** Where one can go, and what is in the way, with the bonnet up and with the bonnet shut. */
export const WORLDS = {
  open: { floor: FLOOR, docks: [{ ...DOCK, right: WINDOW.id }, WINDOW, MAN] as readonly Dock[], blocks: RAISED },
  shut: { floor: FLOOR, docks: [NOSE, { ...WINDOW, left: NOSE.id }, MAN] as readonly Dock[], blocks: [] as readonly Block[] },
} as const;

/**
 * What a click on the bonnet is for. `lean`: it is up, and whoever clicks on it for the first time
 * wants to see what is under it. `done`: they have been in there. From then on the bonnet is the bonnet
 * and the engine the engine, so it comes down, wherever they take hold of it, right or wrong as things
 * are in there. `shut`: it is down, and a click lifts it.
 */
export type Sheet = 'lean' | 'done' | 'shut';
export type What = 'bay' | 'window' | 'man' | 'bonnet' | 'radio';
export interface Meant extends Aim {
  readonly what: What;
}

/** What a look or a click can mean from where one stands, and where that brings one. Near ones hide far ones. */
const MEANS: readonly { readonly box: Box3; readonly what: What }[] = ([
  [[-0.78, 0.3, -2.06], [0.78, 0.95, -0.7], 'bay'],
  // Everything behind the bonnet means the seat, from whichever side: that is where one goes in a car.
  [[-0.86, 0.25, -0.66], [0.84, 0.92, 1.75], 'window'],
  // The open door is what one sees of that from the back of the shop.
  [[-1.5, 0.2, -0.62], [-0.78, 1.45, -0.1], 'window'],
  // Nobody climbs onto an old man's lap. He looks up when somebody wants something.
  [[1.45, 0, 0.1], [2.4, 1.45, 1.15], 'man'],
  // On the bench, between the lamp and the basil, with room for a finger all round.
  [[2.58, 0.84, -1.14], [2.88, 1.12, -0.76], 'radio'],
] as [P3, P3, What][]).map(([low, high, what]) => ({ box: new Box3(new Vector3(...low), new Vector3(...high)), what }));
/** Where that brings one. */
const LEANS: Readonly<Record<What, string | false>> = { bay: DOCK.id, window: WINDOW.id, man: false, bonnet: false, radio: false };

/** Windows and roof, which lean in on all sides. A box round them would hold a lot of air, and whoever is behind that. Sides that look out, as x, y, z, and a point on each. */
const HOUSE: readonly Plane[] = ([
  [[0, 0.42, -0.5], [0, 0.93, -0.7]], [[0, 0.34, 1], [0, 1.05, 1.12]], [[1, 0.3, 0], [0.76, 1, 0]], [[-1, 0.3, 0], [-0.77, 1, 0]],
  [[0, 1, 0], [0, 1.46, 0]], [[0, -1, 0], [0, 0.85, 0]],
] as [P3, P3][]).map(([out, on]) => new Plane().setFromNormalAndCoplanarPoint(new Vector3(...out).normalize(), new Vector3(...on)));

/** Where a ray enters something that has these sides, or null. */
function enters(ray: Ray, sides: readonly Plane[]): Vector3 | null {
  let [from, to] = [0, Infinity];
  for (const side of sides) {
    const [off, along] = [side.distanceToPoint(ray.origin), side.normal.dot(ray.direction)];
    if (Math.abs(along) < 1e-9) {
      if (off > 0) return null;
    } else if (along < 0) from = Math.max(from, -off / along);
    else to = Math.min(to, -off / along);
  }
  return from < to ? ray.at(from, new Vector3()) : null;
}

/** The open bonnet: a tilted sheet as thick as its frame. A box that stands upright would hold a lot of air, and whoever is behind that. */
const LID = new Box3(new Vector3(-0.695, -0.045, -0.6), new Vector3(0.695, 0.055, 0.595));
const LID_AT = new Matrix4().makeRotationX(0.92).setPosition(0, 1.377, -1.04);
const TO_LID = LID_AT.clone().invert();

/** Where on the open bonnet somebody points, whatever they mean by it. */
export function onLid(ray: Ray): Vector3 | null {
  return ray.clone().applyMatrix4(TO_LID).intersectBox(LID, new Vector3())?.applyMatrix4(LID_AT) ?? null;
}

/** Its front edge, a hand wide: what one takes hold of a bonnet by to pull it down, whatever a click on it means. */
export function onEdge(ray: Ray): boolean {
  const at = onLid(ray);
  return at !== null && at.applyMatrix4(TO_LID).z < LID.min.z + 0.13;
}

/** What somebody means who looks or clicks there. */
export function meant(ray: Ray, sheet: Sheet = 'lean'): Meant | null {
  let best: { far: number; aim: Meant } | null = null;
  const offer = (point: Vector3 | null, what: What): void => {
    if (point === null) return;
    const far = point.distanceTo(ray.origin);
    if (best === null || far < best.far) best = { far, aim: { point, what, lean: LEANS[what] } };
  };
  for (const { box: where, what } of MEANS) offer(ray.intersectBox(where, new Vector3()), what === 'bay' && sheet === 'shut' ? 'bonnet' : what);
  offer(enters(ray, HOUSE), 'window');
  if (sheet !== 'shut') offer(onLid(ray), sheet === 'done' ? 'bonnet' : 'bay');
  return (best as { aim: Meant } | null)?.aim ?? null;
}
