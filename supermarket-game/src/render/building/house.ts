/** The house as the builder needs it: rooms that belong to us, their sides, and every hole in a wall with what lies behind it. */
import { rooms, walls } from '../../data/index';
import { isThere, type Owned } from '../../data/plot';
import type { Opening, Outside, RoomId, RoomSpec, SurfaceSpec } from '../../data/types';
import { runsAlongX, type Rect, type Span } from '../../shared/grid';
import type { Axis } from './mesh';

export interface OurRoom {
  spec: RoomSpec;
  /** null outdoors. */
  floor: SurfaceSpec | null;
  wall: SurfaceSpec | null;
}

export interface House {
  rooms: OurRoom[];
  owned: Owned;
  front: SurfaceSpec;
  /** Openings whose door is a model. The others get a plain one. */
  doors: ReadonlySet<string>;
}

/** A hole in a wall: a window, a door or a passage. */
export interface Gap {
  opening: Opening;
  /** Runs along x (0) or z (2), and leads through the wall along the other one. */
  along: 0 | 2;
  through: 0 | 2;
  span: Span;
  /** The two faces of the wall, and what lies in front of each. */
  wall: Span;
  sides: [RoomId | Outside, RoomId | Outside];
}

/** One wall of a room, seen from inside. */
export interface Side {
  axis: 0 | 2;
  sign: 1 | -1;
  at: number;
  /** From and to along the other axis. */
  span: Span;
  gaps: Gap[];
}

export function gapsOf(owned: Owned): Gap[] {
  return walls.all.flatMap((wall) => {
    const isAlongX = runsAlongX(wall);
    const across = isAlongX ? wall.z : wall.x;
    return [...wall.openings, ...(wall.lights ?? [])].filter((opening) => isThere(opening, owned)).map((opening): Gap => {
      const [first, second] = opening.joins;
      const isFirstBelow = (isAlongX ? rooms.get(first).z : rooms.get(first).x)[1] <= across[0];
      return {
        opening, along: isAlongX ? 0 : 2, through: isAlongX ? 2 : 0, span: [opening.from, opening.to], wall: across,
        sides: isFirstBelow ? [first, second] : [second, first],
      };
    });
  });
}

export function sidesOf(room: Rect, gaps: readonly Gap[]): Side[] {
  const side = (axis: 0 | 2, sign: 1 | -1): Side => {
    const at = (axis === 0 ? room.x : room.z)[sign === 1 ? 0 : 1];
    const span = axis === 0 ? room.z : room.x;
    const touching = gaps.filter((gap) => gap.through === axis && gap.wall[sign === 1 ? 1 : 0] === at && gap.span[0] < span[1] && gap.span[1] > span[0]);
    return { axis, sign, at, span, gaps: touching };
  };
  return [side(2, 1), side(2, -1), side(0, 1), side(0, -1)];
}

export function isOutside(side: RoomId | Outside): side is Outside {
  return !rooms.has(side);
}

/** Spans along x, y and z of a block in or around a hole: along the wall, in height, and through the wall. */
export function blockAt(gap: Gap, along: Span, y: Span, through: Span): { x: Span; y: Span; z: Span } {
  return gap.along === 0 ? { x: along, y, z: through } : { x: through, y, z: along };
}

/** From two depths, counted from the outer face of the wall inwards, to places along the axis that leads through it. */
export function fromOutside(gap: Gap, from: number, to: number): Span {
  return isOutside(gap.sides[1]) ? [gap.wall[1] - to, gap.wall[1] - from] : [gap.wall[0] + from, gap.wall[0] + to];
}

/** The way out: along x or z, forwards or backwards. */
export function outwards(gap: Gap): { axis: Axis; sign: 1 | -1 } {
  return { axis: gap.through, sign: isOutside(gap.sides[1]) ? 1 : -1 };
}
