/** Places to lean in: where the eye goes, what it looks at, and which one is meant. */
import { Object3D, Vector3 } from 'three';
import type { Ray } from 'three';
import type { Point } from './space.ts';

export interface Dock {
  readonly id: string;
  /** Where the eye is and what it looks at. */
  readonly at: Point;
  readonly to: Point;
  /** Vertical field of view in degrees. */
  readonly fov?: number;
  /** How far the view may lean after the cursor to each side, in degrees. */
  readonly limits?: { readonly yaw: number; readonly pitch: number };
  /** The dock you get to by going left or right from here. */
  readonly left?: string;
  readonly right?: string;
  /** From how far away the eye can come here, in metres. */
  readonly reach?: number;
  /** How much of a landing it is: a seat 1, a bonnet about a third, 0 for none. */
  readonly settle?: number;
}

export const DOCK_FOV = 46;
export const DOCK_LIMITS = { yaw: 6, pitch: 4.5 };
export const DOCK_SETTLE = 0.35;
const REACH = 2.3;

/**
 * Docks of a model. A node `dock:<id>` sits where the eye goes and looks along its −z axis, or at
 * `target` ([x, y, z] in the space of the node's parent) if it has that property. The other fields
 * of `Dock` can be given as properties, too.
 */
export function docksOf(model: Object3D): Dock[] {
  const docks: Dock[] = [];
  model.updateWorldMatrix(true, true);
  model.traverse((node) => {
    if (!node.name.startsWith('dock:')) return;
    const { target, ...rest } = node.userData as Partial<Dock> & { target?: Point };
    const at = node.getWorldPosition(new Vector3());
    const to = target === undefined ? node.localToWorld(new Vector3(0, 0, -1))
      : new Vector3(...target).applyMatrix4(node.parent?.matrixWorld ?? node.matrixWorld.clone().identity());
    docks.push({ ...rest, id: node.name.slice('dock:'.length), at: at.toArray(), to: to.toArray() });
  });
  return docks;
}

/** Yaw and pitch of an eye at `at` that looks at `to`. */
export function aimAt(at: Point, to: Point): { yaw: number; pitch: number } {
  const [x, y, z] = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
  return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

const FIT = (32 * Math.PI) / 180;
const GLANCE = (42 * Math.PI) / 180;

/**
 * The docks somebody may mean, best first. With `point` (what the pointer is on), those that show
 * it well; without, those in the direction of the look. Nobody leans in further than they reach.
 */
export function chooseDocks(docks: readonly Dock[], look: Ray, point: Vector3 | null): Dock[] {
  const found: { dock: Dock; cost: number }[] = [];
  for (const dock of docks) {
    const [at, to] = [new Vector3(...dock.at), new Vector3(...dock.to)];
    const far = at.distanceTo(look.origin);
    if (far > (dock.reach ?? REACH)) continue;
    const seen = to.clone().sub(at);
    let cost = far * 0.35;
    if (point !== null) {
      const angle = seen.angleTo(point.clone().sub(at));
      if (angle > FIT) continue;
      cost += angle / FIT + point.distanceTo(to) * 1.2;
    } else {
      const angle = look.direction.angleTo(to.clone().sub(look.origin));
      if (angle > GLANCE) continue;
      cost += (2 * angle) / GLANCE;
    }
    found.push({ dock, cost });
  }
  return found.sort((a, b) => a.cost - b.cost).map(({ dock }) => dock);
}
