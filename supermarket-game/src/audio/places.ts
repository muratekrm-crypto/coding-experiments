/** Where the people of the simulation make their sounds, and what is under their feet. */
import { floors, rooms } from '../data/index';
import type { WorldState } from '../sim/types';
import type { Ground } from './feet';
import type { Spot } from './space';

/** The hands of somebody: 0 is the player. null if they are not there any more, and then nothing is heard. */
export function spotOfBody({ player, bodies }: WorldState, id: number): Spot | null {
  const body = id === 0 ? player : bodies[id];
  return body ? { x: body.x, y: 1.1, z: body.z } : null;
}

/** Whether this place is under our roof. The line runs through the front door. */
export const isInside = (x: number, z: number): boolean => z < 0.25 && x < 21.5;

/**
 * Whether the front lies between us and the street: we are inside, and nobody is walking through the door. Then what
 * happens out there is lifted a little, because one wants to hear it; through an open door it is loud enough.
 */
export const isBehindGlass = ({ player, walking }: WorldState): boolean => isInside(player.x, player.z) && (walking.doors.shop_door?.open ?? 0) <= 0.3;

/** What one walks on there. */
export function groundAt({ shop }: WorldState, x: number, z: number): Ground {
  const room = rooms.all.find((r) => r.use !== 'outside' && x > r.x[0] - 0.25 && x < r.x[1] + 0.25 && z > r.z[0] - 0.25 && z < r.z[1] + 0.25);
  const floor = room && shop.rooms[room.id]?.floor;
  if (!floor) return 'pavement';
  const { material } = floors.get(floor);
  return material.startsWith('wood') ? 'wood' : material === 'brick' ? 'pavement' : 'terrazzo';
}
