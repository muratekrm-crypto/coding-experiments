/** The house as solid blocks and holes, for everyone who walks, looks, lights or builds along its walls. */
import { runsAlongX, type Rect, type Span } from '../shared/grid';
import { CEILING, rooms, walls } from './index';
import type { Opening, RoomId, WallSpec } from './types';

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
export function openingArea(wall: WallSpec, opening: Opening): Rect {
  const along: Span = [opening.from, opening.to];
  return runsAlongX(wall) ? { x: along, z: wall.z } : { x: wall.x, z: along };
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
