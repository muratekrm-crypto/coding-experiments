/** Whether one sees somebody's face from here: through panes, passages and open doors, not through walls. */
import { CEILING, rooms, walls } from '../../data/index';
import { openingArea, wallBlocks, type Block, type Owned } from '../../data/plot';
import type { Spot } from '../../audio/space';

interface Leaf {
  id: string;
  block: Block;
}

export interface Sight {
  /** `open` tells which doors to the outside stand open now. */
  sees(eye: Spot, at: Spot, open: (door: string) => boolean): boolean;
}

export function createSight(owned: Owned): Sight {
  const blocks = wallBlocks(owned);
  const leaves: Leaf[] = walls.all.flatMap((wall) =>
    wall.openings.filter(({ kind, joins }) => kind === 'door' && !joins.every((side) => rooms.has(side))).map((door) => ({ id: door.id, block: { ...openingArea(wall, door), y: [0, CEILING] } })),
  );
  return {
    sees: (eye, at, open) => !blocks.some((block) => crosses(eye, at, block)) && !leaves.some(({ id, block }) => !open(id) && crosses(eye, at, block)),
  };
}

/** Half as wide as somebody's shoulders, in metres, and how much higher than the eyes the hair is. */
const [BROAD, HAIR] = [0.19, 0.12];

/** Somebody stands right before this face: one would take the words for theirs. */
export function isCovered(eye: Spot, at: Spot, by: { x: number; z: number; eye: number }): boolean {
  const [dx, dz] = [at.x - eye.x, at.z - eye.z];
  const far = dx * dx + dz * dz;
  const share = far < 1e-6 ? 1 : ((by.x - eye.x) * dx + (by.z - eye.z) * dz) / far;
  // Whoever speaks, and who stands beside them, is not before them.
  if (share <= 0 || (1 - share) * Math.sqrt(far) < 0.35) return false;
  const beside = Math.hypot(eye.x + dx * share - by.x, eye.z + dz * share - by.z);
  return beside < BROAD && eye.y + (at.y - eye.y) * share < by.eye + HAIR;
}

function crosses(from: Spot, to: Spot, { x, y, z }: Block): boolean {
  let [first, last] = [0, 1];
  for (const [a, b, [low, high]] of [[from.x, to.x, x], [from.y, to.y, y], [from.z, to.z, z]] as const) {
    const way = b - a;
    if (Math.abs(way) < 1e-9) {
      if (a <= low || a >= high) return false;
      continue;
    }
    const [one, other] = [(low - a) / way, (high - a) / way];
    first = Math.max(first, Math.min(one, other));
    last = Math.min(last, Math.max(one, other));
  }
  return first < last;
}
