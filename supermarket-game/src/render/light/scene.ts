/**
 * The house as light meets it: a grid of cells that are open, solid or out of doors, and between every two of them a face
 * that lets light through, stops it, or does some of both. Boards and panels are faces, so they may be as thin as they are.
 * Everything in the shop stands square to the walls, which is why a grid is enough.
 */

export type Triple = readonly [x: number, y: number, z: number];
export type Rgb = readonly [red: number, green: number, blue: number];
/** Lower and upper corner in metres. */
export type Box = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];

/** Metres. Two cells make a wall, so that each side of it has light of its own; slots of a shelf are two wide, two deep. */
export const CELL = 0.25;
/** Boards of nearly every shelf are 0.38 m apart: two cells for each level, if the lowest layer begins under the floor. */
export const UP = 0.19;
export const BOTTOM = -0.05;
/** Up to the ceiling at 3.2 m. The solver adds one more for what lies above it. */
export const LAYERS = 17;

/** Six per cell, by the way a surface looks: to +x, −x, +y, −y, +z, −z. */
export const SIDES = 6;

/**
 * Things that stop light, ten numbers for each: a box (thinner than half a cell it is a panel, otherwise a block), its
 * colour, and the share of its surface that stops light: 1 for a board, little for a rack of wire. In a shop there are
 * thousands, and in one list they are at the worker in no time.
 */
export type Things = Float32Array<ArrayBuffer>;
export const THING = 10;

/** Air indoors: a room, a doorway, the depth of a window. */
export interface Space {
  box: Box;
  /** The colours of what lies around it. */
  wall: Rgb;
  /** The lower part of the walls, if it is another colour, and how high it goes. */
  low?: { ink: Rgb; up: number };
  floor: Rgb;
  roof: Rgb;
}

/** A flat hole in the outer face of a wall, or a roof of glass. */
export interface Pane {
  box: Box;
  /** Share of light its glass and bars let through. */
  clear: number;
}

/** What the solver is told, in plain numbers, so that it can be sent to a worker. */
export interface Plan {
  /** Lower corner, and cells along x and z. */
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Everything out of doors. */
  outside: Box[];
  spaces: Space[];
  panes: Pane[];
  things: Things;
}

export const SOLID = 0;
export const OPEN = 1;
export const OUTSIDE = 2;

export interface Scene {
  readonly min: Triple;
  /** Cells each way, one layer more than the volume has: above it lies the sky over roofs of glass. */
  readonly size: Triple;
  readonly kind: Uint8Array;
  /** Four per cell: the shares of light that pass its lower faces along x, y and z, and nothing. */
  readonly pass: Float32Array;
  /** Colours of the surfaces around each cell, as places in `inks`, by the way they look. */
  readonly ink: Uint8Array;
  readonly inks: Rgb[];
  /**
   * Where light comes in, three numbers for each: the cells one meets on the way in from the glass. The first lies in front
   * of the pane and among its bars, the second between them and the room, the third in the room, or −1 if a wall or a
   * piece of furniture stands there. A roof of glass has no depth, so there the first is −1.
   */
  readonly mouths: Int32Array;
}

/** Pavement, kerb and house fronts: what gets light from a shop window at night. */
const STREET: Rgb = [0.34, 0.31, 0.28];
/**
 * Eyes get used to the colour of a room, a picture does not: what surfaces throw onto each other has this share of the
 * colour it should have. Otherwise a wooden floor turns the whole shop orange.
 */
const TINT = 0.45;

export function createScene({ x, z, nx, nz, outside, spaces, panes, things }: Plan): Scene {
  const ny = LAYERS + 1;
  const count = nx * ny * nz;
  const kind = new Uint8Array(count);
  const pass = new Float32Array((count + nx * ny) * 4);
  const ink = new Uint8Array(count * SIDES);
  const inks: Rgb[] = [];
  const names = new Map<string, number>();
  const numberOf = (colour: Rgb) => {
    const name = colour.join();
    let number = names.get(name);
    if (number === undefined) {
      const grey = 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2];
      number = inks.push([grey + TINT * (colour[0] - grey), grey + TINT * (colour[1] - grey), grey + TINT * (colour[2] - grey)]) - 1;
      names.set(name, number);
    }
    return number;
  };
  numberOf(STREET);
  const steps = [1, nx, nx * ny] as const;
  const cell = [CELL, UP, CELL] as const;
  const size = [nx, ny, nz] as const;
  const min = [x, BOTTOM, z] as const;

  /** Cells between two places on an axis. */
  const cut = (axis: number, from: number, to: number): [number, number] => {
    const at = (place: number) => Math.min(size[axis] as number, Math.max(0, Math.round((place - (min[axis] as number)) / (cell[axis] as number))));
    return [at(from), at(to)];
  };
  const each = ([ax, ay, az, bx, by, bz]: Box, call: (at: number) => void) => {
    const [[x0, x1], [y0, y1], [z0, z1]] = [cut(0, ax, bx), cut(1, ay, by), cut(2, az, bz)];
    for (let k = z0; k < z1; k++) for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) call((k * ny + j) * nx + i);
  };
  /** The cells right above a flat box, so that it lies on their lower faces. */
  const above = (box: Box, axis: number): Box => {
    const cells = [...box] as [number, number, number, number, number, number];
    cells[axis + 3] = (box[axis] as number) + (cell[axis] as number);
    return cells;
  };

  for (const box of outside) each(box, (at) => (kind[at] = OUTSIDE));
  for (const { box } of panes) if (thinnest(box) === 1) each(above(box, 1), (at) => (kind[at] = OUTSIDE));
  for (const { box } of spaces) each(box, (at) => (kind[at] = OPEN));

  // Faces between two open cells are free, those next to something solid are its surface.
  for (let k = 0, at = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++, at++) {
        if (kind[at] === SOLID) continue;
        if (i > 0 && kind[at - 1] !== SOLID) pass[at * 4] = 1;
        if (j > 0 && kind[at - nx] !== SOLID) pass[at * 4 + 1] = 1;
        if (k > 0 && kind[at - nx * ny] !== SOLID) pass[at * 4 + 2] = 1;
      }
    }
  }
  for (const { box, wall, low, floor, roof } of spaces) {
    const [onFloor, onRoof] = [numberOf(floor), numberOf(roof)];
    const paint = (part: Box, onWall: number) => each(part, (at) => ink.set([onWall, onWall, onFloor, onRoof, onWall, onWall], at * SIDES));
    paint(box, numberOf(wall));
    if (low) paint([...box.slice(0, 4), Math.min(box[4], low.up), box[5]] as unknown as Box, numberOf(low.ink));
  }
  for (const { box, clear } of panes) {
    const axis = thinnest(box);
    each(above(box, axis), (at) => {
      if (pass[at * 4 + axis]) pass[at * 4 + axis] = clear;
    });
  }

  for (let thing = 0; thing < things.length; thing += THING) {
    const [ax, ay, az, bx, by, bz, red, green, blue, cover] = things.subarray(thing, thing + THING) as unknown as [number, number, number, number, number, number, number, number, number, number];
    const number = numberOf([red, green, blue]);
    const spans = [cut(0, ax, bx), cut(1, ay, by), cut(2, az, bz)] as const;
    for (let axis = 0; axis < 3; axis++) {
      const [from, to] = spans[axis] as [number, number];
      const [b, c] = [(axis + 1) % 3, (axis + 2) % 3];
      const [step, stepB, stepC] = [steps[axis], steps[b], steps[c]] as [number, number, number];
      const [[p0, p1], [q0, q1]] = [spans[b], spans[c]] as [[number, number], [number, number]];
      for (const plane of from === to ? [from] : [from, to]) {
        if (plane <= 0 || plane >= (size[axis] as number)) continue;
        for (let p = p0; p < p1; p++) {
          for (let q = q0; q < q1; q++) {
            const at = plane * step + p * stepB + q * stepC;
            const before = pass[at * 4 + axis] as number;
            // Next to a wall the wall is what one sees.
            if (before === 0) continue;
            pass[at * 4 + axis] = before * (1 - cover);
            ink[at * SIDES + axis * 2] = number;
            ink[(at - step) * SIDES + axis * 2 + 1] = number;
          }
        }
      }
    }
    if (cover > 0.99) each([ax, ay, az, bx, by, bz], (at) => (kind[at] = SOLID));
  }

  // A door has two panes, one above the other for a part of it, so each place counts once.
  const mouths = new Map<number, readonly number[]>();
  for (const { box } of panes) {
    const axis = thinnest(box);
    const step = steps[axis] as number;
    each(above(box, axis), (at) => {
      const [first, way] = kind[at] === OPEN ? [at, step] : [at - step, -step];
      if (kind[first] !== OPEN || kind[first - way] !== OUTSIDE) return;
      const orNone = (place: number) => (kind[place] === OPEN ? place : -1);
      mouths.set(first, axis === 1 ? [-1, first, orNone(first + way)] : [first, orNone(first + way), orNone(first + 2 * way)]);
    });
  }
  return { min, size, kind, pass, ink, inks, mouths: Int32Array.from([...mouths.values()].flat()) };
}

/** The axis a flat box looks along. */
function thinnest(box: Box): number {
  const thick = [0, 1, 2].map((axis) => (box[axis + 3] as number) - (box[axis] as number));
  return thick.indexOf(Math.min(...thick));
}
