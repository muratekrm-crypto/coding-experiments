/** The windows of all houses. The rooms behind them lie at smaller x or z, the street in front at greater ones. */
import { walls } from '../../data/index';
import { openingArea } from '../../data/plot';
import { runsAlongX, type Point, type Rect } from '../../shared/grid';
import type { WorldState } from '../types';

export interface WindowSpot {
  id: string;
  joins: readonly string[];
  /** The hole in the wall. */
  area: Rect;
  /** Runs along x, as those to Lantern Street do. */
  alongX: boolean;
  from: number;
  width: number;
}

export const windows: readonly WindowSpot[] = walls.all.flatMap((wall) =>
  wall.openings
    .filter(({ kind }) => kind === 'window')
    .map((opening) => ({ id: opening.id, joins: opening.joins, area: openingArea(wall, opening), alongX: runsAlongX(wall), from: opening.from, width: opening.to - opening.from })),
);

/** Those of rooms we have. */
export function ourWindows({ shop }: Pick<WorldState, 'shop'>): WindowSpot[] {
  return windows.filter(({ joins }) => joins.some((room) => room in shop.rooms));
}

/** A place on the glass: `part` of the way along it, so many metres in front of the wall; less than 0 is inside. */
export function atWindow({ area, alongX, from, width }: WindowSpot, part: number, before: number): Point {
  const along = from + width * part;
  const across = (before < 0 ? (alongX ? area.z : area.x)[0] : (alongX ? area.z : area.x)[1]) + before;
  return alongX ? { x: along, z: across } : { x: across, z: along };
}
