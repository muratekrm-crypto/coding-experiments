/** Where people are between two ticks: the picture shows them on the way from the last place to this one. */
import type { People } from '../../render/people/types';
import type { Point } from '../../shared/grid';
import type { Body } from '../../sim/state/people';
import type { Someone } from './walk';

interface Way {
  /** A tick ago. */
  x: number;
  z: number;
  /** At the last tick. */
  toX: number;
  toZ: number;
}
export type Crowd = Map<number, Way>;

/** After each tick. */
export function remember(crowd: Crowd, bodies: Readonly<Record<number, Body>>): void {
  for (const id of crowd.keys()) if (!bodies[id]) crowd.delete(id);
  for (const { id, x, z } of Object.values(bodies)) {
    const way = crowd.get(id);
    if (way) [way.x, way.z, way.toX, way.toZ] = [way.toX, way.toZ, x, z];
    else crowd.set(id, { x, z, toX: x, toZ: z });
  }
}

/** Who draws people knows best where they are to be seen: `ctx.view.people`. */
export type Drawn = Pick<People, 'place'>;

/** A step of more than this is no step but another place. */
const JUMP = 1;

export function placeOf(crowd: Crowd, { id, x, z }: Pick<Body, 'id' | 'x' | 'z'>, alpha: number, drawn?: Drawn): Readonly<Point> {
  const shown = drawn?.place(id);
  if (shown) return shown;
  const before = crowd.get(id);
  if (!before || Math.abs(x - before.x) + Math.abs(z - before.z) > JUMP) return { x, z };
  return { x: before.x + (x - before.x) * alpha, z: before.z + (z - before.z) * alpha };
}

/** Those in whose way the player could be, for walk(). The list is reused. */
export function peopleNear(crowd: Crowd, bodies: Readonly<Record<number, Body>>, { x, z }: Point, alpha: number, near: Someone[], drawn?: Drawn): readonly Someone[] {
  near.length = 0;
  for (const id in bodies) {
    const body = bodies[id] as Body;
    if (Math.abs(body.x - x) > 1.5 || Math.abs(body.z - z) > 1.5) continue;
    const at = placeOf(crowd, body, alpha, drawn);
    near.push({ x: at.x, z: at.z, radius: body.radius });
  }
  return near;
}
