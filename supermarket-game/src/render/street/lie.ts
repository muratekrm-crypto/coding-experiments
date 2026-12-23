/** How the ground lies: Lantern Street is flat before our door, falls to the harbour on the left and climbs to the school behind the far row. */
import { street, walls } from '../../data/index';
import type { RowId } from '../../data/types';
import type { Frame } from './writer';

/** Where the street begins to fall, where it reaches the quay, and where the quay ends in the water. */
export const CREST = street.lanes.left.x[0];
export const QUAY = -46;
export const WATER = -58;
/** Height of the quay. The water is at SEA. */
export const LOW = -2.7;
/** Height of a kerb: cobbles lie so far below the pavement. */
export const KERB = 0.12;
/** The side street behind the far row: how steep it is, and where the school yard begins. */
const CLIMB = 0.11;
export const YARD = 30;

/** Height of the pavement at this place along the street. */
export function levelAt(x: number): number {
  if (x >= CREST) return 0;
  const share = Math.min(1, (CREST - x) / (CREST - QUAY));
  // It tips over the crest gently and runs out on the quay: both ends are bends of a seventh of the way.
  const bend = 0.15;
  const fallen = share < bend ? share ** 2 / (2 * bend) : share > 1 - bend ? 1 - bend - (1 - share) ** 2 / (2 * bend) : share - bend / 2;
  return (LOW * fallen) / (1 - bend);
}

/** Height of the side street behind the far row. */
export function climbAt(z: number): number {
  return Math.min(YARD - street.farFronts, Math.max(0, z - street.farFronts)) * CLIMB;
}

const [corner, opposite] = street.sideStreet;

/** The outer face of the wall in which our loading bay has its gate. */
const BACKS = walls.get('lane').z[0];

/** Where the rows stand: along them run the coordinates of the world. */
export const ROWS: Record<RowId, Frame> = {
  far: { at: [0, 0, street.farFronts], a: [1, 0, 0], y: [0, 1, 0], d: [0, 0, -1] },
  near: { at: [0, 0, street.pavement[0]], a: [1, 0, 0], y: [0, 1, 0], d: [0, 0, 1] },
  hill_left: { at: [corner, 0, 0], a: [0, 0, 1], y: [0, 1, 0], d: [1, 0, 0] },
  hill_right: { at: [opposite, 0, 0], a: [0, 0, 1], y: [0, 1, 0], d: [-1, 0, 0] },
  hill_end: { at: [0, 0, YARD + 4], a: [1, 0, 0], y: [0, 1, 0], d: [0, 0, -1] },
  side: { at: [opposite, 0, 0], a: [0, 0, 1], y: [0, 1, 0], d: [-1, 0, 0] },
  lane: { at: [0, 0, street.backLane[0]], a: [1, 0, 0], y: [0, 1, 0], d: [0, 0, 1] },
  backs: { at: [0, 0, BACKS], a: [1, 0, 0], y: [0, 1, 0], d: [0, 0, -1] },
  lane_end: { at: [-0.5, 0, 0], a: [0, 0, 1], y: [0, 1, 0], d: [1, 0, 0] },
  end: { at: [44, 0, 0], a: [0, 0, 1], y: [0, 1, 0], d: [-1, 0, 0] },
};

/** Rows that the sun of the far fronts lights: see Variant.across. */
export const ACROSS: ReadonlySet<RowId> = new Set(['far', 'hill_left', 'hill_right', 'hill_end']);
