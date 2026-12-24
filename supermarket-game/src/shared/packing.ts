/**
 * How goods stand on a shelf and lie in a carton. Simulation, renderer and hands all ask here,
 * so that what is counted, what is seen and what is grabbed are the same thing.
 */
import * as exact from './exact';

/** Inside of a slot in metres: width, depth, free height. */
export interface Space {
  w: number;
  d: number;
  h: number;
}

/** What matters here of a package; the shapes are in src/data/specs/packages.json. */
export interface Packable {
  w: number;
  d: number;
  h: number;
  /** How many may stand on top of each other. */
  stack: number;
  /** Degrees it leans back, as bags do. Leaning things are never stacked. */
  lean?: number;
  /** Extra metres between one row and the next, for flat things in a tray. */
  apart?: number;
}

/**
 * Bottom centre of one unit, seen from the front: x to the right, y up, z towards the viewer.
 * In a slot the origin is the middle of its front edge, in a carton the middle of its bottom.
 */
export interface Place {
  x: number;
  y: number;
  z: number;
}

export interface Packing {
  /** Side by side, that is: facings. */
  columns: number;
  /** One behind the other. */
  rows: number;
  /** On top of each other. */
  layers: number;
  /** 0 if the package does not fit at all. */
  capacity: number;
  /** Radians every unit leans back. */
  lean: number;
  /** In the order in which customers take them: front row first, a row from left to right, a stack from the top. */
  places: Place[];
}

/** Outer size of the carton and the places in it, the upper layer first. */
export interface CartonPacking extends Packing, Space {}

/** Metres between neighbours, on a shelf and in a carton. */
const GAP = 0.004;
const TIGHT = 0.002;
/** Metres of air above the goods. */
const AIR = 0.01;
const CARDBOARD = 0.006;
/** The largest carton: two stand side by side in a rack, and one can be carried. */
const LARGEST: Space = { w: 0.478, d: 0.46, h: 0.43 };
const EPSILON = 1e-6;

/** Inside of one of the equal slots of a board. */
export function slotSpace(board: Space & { slots?: number }): Space {
  return { w: board.w / (board.slots ?? 1), d: board.d, h: board.h };
}

export function pack(slot: Space, item: Packable): Packing {
  const lean = ((item.lean ?? 0) * Math.PI) / 180;
  // A leaning unit stands on its lower back edge and needs more depth than it is thick.
  const thick = item.d * exact.cos(lean);
  const height = item.h * exact.cos(lean) + item.d * exact.sin(lean);
  const depth = thick + item.h * exact.sin(lean);
  const step = (item.d + GAP + (item.apart ?? 0)) / exact.cos(lean);

  const columns = fit(slot.w, item.w, item.w + GAP);
  const rows = fit(slot.d, depth, step);
  const layers = Math.min(item.stack, Math.floor((slot.h - AIR) / height + EPSILON));
  const capacity = columns * rows * layers;
  if (capacity <= 0) return { columns: 0, rows: 0, layers: 0, capacity: 0, lean, places: [] };

  const places: Place[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      for (let layer = layers - 1; layer >= 0; layer--) {
        places.push({
          x: ((column + 0.5) / columns - 0.5) * slot.w,
          y: layer * item.h + (item.d / 2) * exact.sin(lean),
          z: -thick / 2 - row * step,
        });
      }
    }
  }
  return { columns, rows, layers, capacity, lean, places };
}

/** How many things of this size fit into the room if every further one needs `step`. */
function fit(room: number, size: number, step: number): number {
  return size > room + EPSILON ? 0 : 1 + Math.floor((room - size) / step + EPSILON);
}

/**
 * The places (as indices) that are taken when customers have pulled `pulled` units from the front and
 * `count` are left; the next one to go comes first. These are the places `pulled` to `pulled + count - 1`,
 * except that the units of an incomplete last stack stand on the shelf and not in the air.
 */
export function takenPlaces({ layers }: Packing, pulled: number, count: number): number[] {
  const end = pulled + count;
  const lastStack = Math.floor((end - 1) / layers) * layers;
  const missing = lastStack + layers - end;
  return Array.from({ length: count }, (_, i) => (pulled + i < lastStack ? pulled + i : pulled + i + missing));
}

/** The place the next unit poured into the slot will take, or -1 if there is no room behind the others. */
export function nextPlace({ layers, capacity }: Packing, pulled: number, count: number): number {
  const end = pulled + count;
  if (end >= capacity) return -1;
  const stack = Math.floor(end / layers) * layers;
  const standing = end - Math.max(pulled, stack);
  return stack + layers - 1 - standing;
}

/**
 * The carton for this many units: small, without empty places if possible. When `count` units are left,
 * they lie on the last `count` places.
 */
export function packCarton(item: Packable, units: number): CartonPacking {
  let best = { columns: units, rows: 1, layers: 1, cost: Infinity };
  for (let layers = 1; layers <= item.stack; layers++) {
    for (let rows = 1; rows * layers <= units; rows++) {
      const columns = Math.ceil(units / (rows * layers));
      const { w, d, h } = cartonSize(item, columns, rows, layers);
      const empty = columns * rows * layers - units;
      const tooLarge = w > LARGEST.w || d > LARGEST.d || h > LARGEST.h;
      const cost = w * d + w * h + d * h + empty * 0.05 + (tooLarge ? 10 : 0);
      if (cost < best.cost) best = { columns, rows, layers, cost };
    }
  }
  const { columns, rows, layers } = best;
  const places: Place[] = [];
  for (let layer = layers - 1; layer >= 0; layer--) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        places.push({
          x: (column - (columns - 1) / 2) * (item.w + TIGHT),
          y: CARDBOARD + layer * item.h,
          z: ((rows - 1) / 2 - row) * (item.d + TIGHT),
        });
      }
    }
  }
  return { ...cartonSize(item, columns, rows, layers), columns, rows, layers, capacity: places.length, lean: 0, places };
}

function cartonSize(item: Packable, columns: number, rows: number, layers: number): Space {
  return {
    w: columns * (item.w + TIGHT) + 2 * CARDBOARD,
    d: rows * (item.d + TIGHT) + 2 * CARDBOARD,
    h: layers * item.h + 2 * CARDBOARD,
  };
}
