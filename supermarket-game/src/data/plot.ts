/** The house as solid blocks and holes, for everyone who walks, looks, lights or builds along its walls. */
import { runsAlongX, type Rect, type Span } from '../shared/grid';
import { CEILING, rooms, walls } from './index';
import type { Opening, RoomId } from './types';

/** A solid part of a wall. `y` is its range of heights. */
export interface Block extends Rect {
  y: Span;
}

export type Owned = (room: RoomId) => boolean;

/** Windows and doors are always there; a passage only between two rooms that belong to the player. */
export function isThere(opening: Opening, owned: Owned): boolean {
  return opening.kind !== 'passage' || opening.joins.every((side) => rooms.has(side) && owned(side as RoomId));
}

/** The floor area of an opening, right through the wall. */
export function openingArea(wall: Rect, opening: Opening): Rect {
  const along: Span = [opening.from, opening.to];
  return runsAlongX(wall) ? { x: along, z: wall.z } : { x: wall.x, z: along };
}

/** Metres that stay free on both sides of a door. */
const DOORWAY = 1;

/** The door and the floor before and behind it, where nothing may stand. */
export function doorZone(wall: Rect, door: Opening): Rect {
  const { x, z } = openingArea(wall, door);
  return runsAlongX(wall) ? { x, z: [z[0] - DOORWAY, z[1] + DOORWAY] } : { x: [x[0] - DOORWAY, x[1] + DOORWAY], z };
}

/** All walls with their openings cut out: full height between them, and the parts below and above each one. */
export function wallBlocks(owned: Owned): Block[] {
  return walls.all.flatMap((wall) => {
    const along = runsAlongX(wall) ? wall.x : wall.z;
    const block = (from: number, to: number, y: Span): Block =>
      runsAlongX(wall) ? { x: [from, to], z: wall.z, y } : { x: wall.x, z: [from, to], y };

    const blocks: Block[] = [];
    let from = along[0];
    const openings = wall.openings.filter((opening) => isThere(opening, owned)).toSorted((a, b) => a.from - b.from);
    for (const opening of openings) {
      if (opening.from > from) blocks.push(block(from, opening.from, [0, CEILING]));
      if (opening.sill > 0) blocks.push(block(opening.from, opening.to, [0, opening.sill]));
      if (opening.top < CEILING) blocks.push(block(opening.from, opening.to, [opening.top, CEILING]));
      from = opening.to;
    }
    if (from < along[1]) blocks.push(block(from, along[1], [0, CEILING]));
    return blocks;
  });
}
