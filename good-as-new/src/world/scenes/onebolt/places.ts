/**
 * Where one can go in the one-bolt build, and what a look or a click means from there. Plain
 * numbers and sums without a scene, so that a test can stand anywhere and point at everything.
 */
import { Box3, Matrix4, Vector3 } from 'three';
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
export const DOCKS: readonly Dock[] = [{ ...DOCK, right: WINDOW.id }, WINDOW, MAN];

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
export const BLOCKS: readonly Block[] = [{ at: [0, 1.38, -0.99], size: [1.42, 0.05, 1.12], tilt: 0.995 }];

/** What a look or a click can mean from where one stands, and where that brings one. Near ones hide far ones. */
const MEANS: readonly { readonly box: Box3; readonly lean: string | false }[] = ([
  [[-0.82, 0.3, -2.08], [0.82, 0.97, -0.68], DOCK.id],
  // Below the window, and the window itself behind the slope of the windscreen.
  [[-0.95, 0.25, -0.66], [-0.2, 0.97, 0.8], WINDOW.id],
  [[-0.8, 0.97, -0.36], [-0.2, 1.41, 0.8], WINDOW.id],
  // The open door is what one sees of that from the back of the shop.
  [[-1.5, 0.2, -0.62], [-0.78, 1.45, -0.1], WINDOW.id],
  // Nobody climbs onto an old man's lap. He looks up when somebody wants something.
  [[1.45, 0, 0.1], [2.4, 1.45, 1.15], false],
] as [P3, P3, string | false][]).map(([low, high, lean]) => ({ box: new Box3(new Vector3(...low), new Vector3(...high)), lean }));

/** The open bonnet: a tilted sheet as thick as its frame. A box that stands upright would hold a lot of air, and whoever is behind that. */
const LID = new Box3(new Vector3(-0.695, -0.045, -0.62), new Vector3(0.695, 0.045, 0.58));
const LID_AT = new Matrix4().makeRotationX(0.945).setPosition(0, 1.385, -1.035);
const TO_LID = LID_AT.clone().invert();

function onBonnet(ray: Ray): Vector3 | null {
  return ray.clone().applyMatrix4(TO_LID).intersectBox(LID, new Vector3())?.applyMatrix4(LID_AT) ?? null;
}

/** What somebody means who looks or clicks there. */
export function meant(ray: Ray): Aim | null {
  let best: { far: number; aim: Aim } | null = null;
  const offer = (point: Vector3 | null, lean: string | false): void => {
    if (point === null) return;
    const far = point.distanceTo(ray.origin);
    if (best === null || far < best.far) best = { far, aim: { point, lean } };
  };
  for (const { box: where, lean } of MEANS) offer(ray.intersectBox(where, new Vector3()), lean);
  offer(onBonnet(ray), DOCK.id);
  return (best as { aim: Aim } | null)?.aim ?? null;
}
