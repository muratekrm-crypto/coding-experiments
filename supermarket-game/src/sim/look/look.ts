/** One look round: what somebody has in sight from where they stand, and how much each thing draws the eye. */
import { eyes as rules, height, nearness as nearRules, points } from '../../data/attention';
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { keep } from '../nav/floor';
import { cellAt, heightsNow, lowestInSight, middleOf, type World } from './heights';
import { lightFactorsNow } from './light';
import { facesIn, shelvesOf, type Face, type Row, type Shelf } from './shelves';

/** A pair of eyes. */
export interface Eyes {
  /** Metres above the floor. */
  y: number;
  /** The height they see best at. */
  best: number;
}

/** The slots of one row that are in sight. */
interface InSight {
  row: Row;
  shelves: Shelf[];
}

/** Eyes that are so close in height see the same. */
const EYE_STEP = 0.15;
/** Further than anybody looks from the middle of their cell. */
const FAR = rules.far + 0.2;
const RADIANS = Math.PI / 180;

/**
 * Every slot one could see from here if one turned round, near enough and with nothing in the way. It is the same for
 * everybody whose eyes are in the same cell at about the same height.
 */
export function inSightFrom(world: World, { x, z }: Point, eyeHeight: number): readonly InSight[] {
  const views = keep(world.derived.walkFloor, 'views', () => new Map<number, InSight[]>());
  const level = Math.round(eyeHeight / EYE_STEP);
  const cell = cellAt(x, z);
  const key = cell * 32 + level;
  let view = views.get(key);
  if (!view) {
    view = lookFrom(world, middleOf(cell), level * EYE_STEP);
    views.set(key, view);
  }
  return view;
}

function lookFrom(world: World, from: Point, y: number): InSight[] {
  const heights = heightsNow(world);
  const rows = new Map<Row, InSight>();
  /** What stands above each other is seen along the same line, so one look tells how low one sees there. */
  const lowest = new Map<number, number>();
  for (const shelf of shelvesOf(world).all) {
    const [dx, dz] = [shelf.x - from.x, shelf.z - from.z];
    if (dx * dx + dz * dz > FAR * FAR || dx * shelf.outX + dz * shelf.outZ >= 0) continue;
    const upright = shelf.side * 64 + shelf.place.index;
    let low = lowest.get(upright);
    if (low === undefined) {
      // To a point just in front of the goods, or the shelf would hide them itself.
      low = lowestInSight(heights, from.x, y, from.z, shelf.x + shelf.outX * 0.06, shelf.z + shelf.outZ * 0.06);
      lowest.set(upright, low);
    }
    if (shelf.y < low) continue;
    const known = rows.get(shelf.row);
    if (known) known.shelves.push(shelf);
    else rows.set(shelf.row, { row: shelf.row, shelves: [shelf] });
  }
  return [...rows.values()];
}

/** Told about one slot: `draw` is the product of all factors but appetite and doorway, `near` the part of it that is distance and angle, `light` another. */
type See = (shelf: Shelf, face: Face | null, draw: number, near: number, light: number) => void;

/**
 * Calls `see` for everything that is in sight for somebody who stands here and faces this way. Empty places are passed
 * with a face of null. `searches`: they turn their head.
 */
export function lookRound(world: World, at: Point & { heading: number }, eyes: Eyes, see: See, searches = false): void {
  const { x, z, heading } = at;
  const lightOn = lightFactorsNow(world);
  const [aheadX, aheadZ] = [exact.sin(heading), exact.cos(heading)];
  const turn = searches ? rules.turns * RADIANS : 0;
  const [turnCos, turnSin] = [exact.cos(turn), exact.sin(turn)];
  for (const { row, shelves } of inSightFrom(world, at, eyes.y)) {
    const faces = facesIn(world, row);
    for (const shelf of shelves) {
      const [dx, dz] = [shelf.x - x, shelf.z - z];
      const square = dx * dx + dz * dz;
      if (square > rules.far * rules.far) continue;
      const metres = Math.sqrt(square);
      const straight = metres < 0.05 ? 1 : (dx * aheadX + dz * aheadZ) / metres;
      const ahead = straight >= turnCos ? 1 : straight * turnCos + Math.sqrt(1 - straight * straight) * turnSin;
      const front = metres < 0.05 ? 1 : -(dx * shelf.outX + dz * shelf.outZ) / metres;
      if (ahead < rules.wide || front <= 0) continue;
      const face = faces[shelf.at] ?? null;
      const near = nearFactor(metres, ahead, front);
      const light = face ? lightOn(shelf) : 1;
      see(shelf, face, face ? drawOf(shelf, face, eyes, light) * near : 0, near, light);
    }
  }
}

/** What does not depend on where one stands: height, facings, light, order and display. `light` is the factor, not the level. */
export function drawOf(shelf: Shelf, face: Face, eyes: Eyes, light: number): number {
  return heightFactor(shelf.y, eyes) * face.facings * face.order * shelf.display * light;
}

export function heightFactor(y: number, { best }: Eyes): number {
  const { least, above, below } = height;
  const off = y - best;
  const part = off / (off > 0 ? above : below);
  const square = part * part;
  return square >= 1 ? least : least + (1 - least) * (1 - square) * (1 - square);
}

/** `ahead` and `front` are cosines: how far to the side it is, and how much one sees of its front. */
export function nearFactor(metres: number, ahead: number, front: number): number {
  const { half, along, least } = nearRules;
  const part = metres / half;
  return Math.max(least, (ahead * (along + (1 - along) * front)) / (1 + part * part));
}

/** How much is seen of goods one stands right before. */
export const BEFORE_IT = nearFactor(0.95, 1, 1);

/** How much more than in passing somebody sees of the goods they stand before and look for: these have so many `facings` and so much `light`. */
export function closerLook(facings: number, light: number): number {
  const { times, row, lamp } = points.closer;
  return (times * exact.pow(facings, row) * exact.pow(Math.min(1, light), lamp)) / (facings * light);
}
