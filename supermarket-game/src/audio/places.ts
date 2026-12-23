/** Where the people of the simulation make their sounds. */
import type { WorldState } from '../sim/types';
import type { Spot } from './space';

/** The hands of somebody: 0 is the player. null if they are not there any more, and then nothing is heard. */
export function spotOfBody({ player, bodies }: WorldState, id: number): Spot | null {
  const body = id === 0 ? player : bodies[id];
  return body ? { x: body.x, y: 1.1, z: body.z } : null;
}
