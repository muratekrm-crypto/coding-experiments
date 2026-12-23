/**
 * From the light on six sides of each cell to what the shader reads: x, y, z and mean for each colour. Six values do not
 * fit into four numbers, so those count most that are looked at: in a cell next to a wall the light on that wall.
 */
import { CELL, OPEN, OUTSIDE, SIDES, SOLID, type Scene } from './scene';

/** Four half floats for every cell of the house and each colour: x fastest, then z, then y. */
export type Colours = [red: Uint16Array<ArrayBuffer>, green: Uint16Array<ArrayBuffer>, blue: Uint16Array<ArrayBuffer>];

/** `light` is what the kernel has kept. The street gets the twelve numbers of `outside`, or what shines out of the shop. */
export type Writer = (light: Float32Array, outside: readonly number[] | null) => Colours;

/** How much more a side counts if there is a surface. */
const LOOKED_AT = 14;
/** Metres in which the light out of a window ends before the box does. */
const ENDING = 1.2;
/** At night eyes in the street take the light of a shop window for more than it is. */
const OUTDOORS = 2.5;
/** Share of the mean that the darkest direction still has, as in lightFrom() of the shader. */
const LEAST = 0.12;
/** How bright red, green and blue look. */
const BRIGHT = [0.2126, 0.7152, 0.0722] as const;
/** The white paint around a window keeps this share of the colour of the sky: it is white by day, and by night the lamps make it warm. */
const REVEAL = 0.3;
/** Cells inside walls and furniture get the light in front of them, so many deep. */
const DEEP = 3;

export function createWriter({ size: [nx, ny, nz], kind, pass, mouths }: Scene): Writer {
  const count = nx * ny * nz;
  const steps = [1, nx, nx * ny] as const;
  const fills = findFills([nx, ny, nz], kind);
  const all = new Float32Array(count * 12);
  /** How much of the light out of the windows is shown in each column of cells. */
  const ends = Float32Array.from({ length: nx * nz }, (_, at) => {
    const [i, k] = [at % nx, Math.floor(at / nx)];
    const away = (Math.min(i, nx - 1 - i, nz - 1 - k) * CELL) / ENDING;
    return OUTDOORS * Math.min(1, away) ** 2 * (3 - 2 * Math.min(1, away));
  });

  /** Four numbers for each colour of one cell from the light on its sides, those next to a surface before all others. */
  function fit(light: Float32Array, at: number, times: number): void {
    for (let colour = 0; colour < 3; colour++) {
      const from = at * SIDES * 4 + colour;
      const to = at * 12 + colour * 4;
      let [sum, shares] = [0, 0];
      for (let axis = 0; axis < 3; axis++) {
        const a = 1 + LOOKED_AT * (1 - (pass[at * 4 + axis] as number));
        const b = 1 + LOOKED_AT * (1 - (pass[(at + (steps[axis] as number)) * 4 + axis] as number));
        const share = (a * b) / (a + b);
        sum += 0.5 * share * ((light[from + axis * 8] as number) + (light[from + axis * 8 + 4] as number));
        shares += share;
      }
      const mean = sum / shares;
      for (let axis = 0; axis < 3; axis++) {
        const a = 1 + LOOKED_AT * (1 - (pass[at * 4 + axis] as number));
        const b = 1 + LOOKED_AT * (1 - (pass[(at + (steps[axis] as number)) * 4 + axis] as number));
        const [ahead, behind] = [(light[from + axis * 8] as number) - mean, (light[from + axis * 8 + 4] as number) - mean];
        all[to + axis] = (times * (a * ahead - b * behind)) / (a + b);
      }
      all[to + 3] = times * mean;
    }
  }

  /** What a surface in a cell gets that looks along an axis, or against it. As in the shader it is never quite dark. */
  const toward = (list: ArrayLike<number>, at: number, axis: number, sign: 1 | -1) =>
    Math.max(sign * (list[at + axis] as number) + (list[at + 3] as number), LEAST * (list[at + 3] as number));

  /**
   * Daylight counts for more indoors, and somewhere it has to begin to: in the depth of the window. Its bars and all that
   * lies in front of them have the light of the street. Half way in it is as many times brighter than that as the room is
   * brighter than half way in, in every direction, so there is no line at which one light ends. The rooms lose nothing:
   * what is written here is what one sees, the light itself has passed.
   */
  function open(outside: readonly number[]): void {
    for (let m = 0; m < mouths.length; m += 3) {
      const [first, second, third] = [mouths[m], mouths[m + 1], mouths[m + 2]] as [number, number, number];
      if (first >= 0) all.set(outside, first * 12);
      if (second < 0) continue;
      const room = (third < 0 ? second : third) * 12;
      for (let colour = 0; colour < 12; colour += 4) {
        const between = (axis: number, sign: 1 | -1) => Math.sqrt(toward(outside, colour, axis, sign) * toward(all, room + colour, axis, sign));
        const middle = [0, 0, 0, 0];
        for (let axis = 0; axis < 3; axis++) {
          const [ahead, behind] = [between(axis, 1), between(axis, -1)];
          middle[axis] = (ahead - behind) / 2;
          middle[3] = (middle[3] as number) + (ahead + behind) / 6;
        }
        all.set(middle, second * 12 + colour);
      }
      for (let n = second * 12; n < second * 12 + 4; n++) {
        const grey = BRIGHT.reduce((sum, share, colour) => sum + share * (all[n + colour * 4] as number), 0);
        for (let colour = 0; colour < 12; colour += 4) all[n + colour] = grey + REVEAL * ((all[n + colour] as number) - grey);
      }
    }
  }

  return (light, outside) => {
    for (let at = 0; at < count; at++) {
      if (kind[at] === OPEN) fit(light, at, 1);
      else if (kind[at] === OUTSIDE && outside) all.set(outside, at * 12);
      else if (kind[at] === OUTSIDE) fit(light, at, ends[Math.floor(at / (nx * ny)) * nx + (at % nx)] as number);
    }
    if (outside) open(outside);
    for (let f = 0; f < fills.length; ) {
      const [at, from] = [(fills[f] as number) * 12, fills[f + 1] as number];
      for (let n = 0; n < 12; n++) {
        let sum = 0;
        for (let i = 0; i < from; i++) sum += all[(fills[f + 2 + i] as number) * 12 + n] as number;
        all[at + n] = sum / from;
      }
      f += 2 + from;
    }
    const layers = ny - 1;
    return [0, 1, 2].map((colour) => {
      const list = new Uint16Array(nx * layers * nz * 4);
      let to = 0;
      for (let j = 0; j < layers; j++) {
        for (let k = 0; k < nz; k++) {
          let from = (k * ny + j) * nx * 12 + colour * 4;
          for (let i = 0; i < nx; i++, from += 12, to += 4) for (let n = 0; n < 4; n++) list[to + n] = toHalf(all[from + n] as number);
        }
      }
      return list;
    }) as Colours;
  };
}

/** For solid cells near others: the cell, how many neighbours have light, and which. In an order in which each finds it done. */
function findFills([nx, ny, nz]: readonly [number, number, number], kind: Uint8Array): number[] {
  const count = nx * ny * nz;
  const known = Uint8Array.from(kind, (what) => (what === SOLID ? 0 : 1));
  const fills: number[] = [];
  let edge: number[] = Array.from({ length: count }, (_, at) => at).filter((at) => kind[at] === SOLID);
  for (let round = 0; round < DEEP; round++) {
    const done: number[] = [];
    const rest: number[] = [];
    for (const at of edge) {
      const [i, j, k] = [at % nx, Math.floor(at / nx) % ny, Math.floor(at / (nx * ny))];
      const near = [i > 0 && at - 1, i < nx - 1 && at + 1, j > 0 && at - nx, j < ny - 1 && at + nx, k > 0 && at - nx * ny, k < nz - 1 && at + nx * ny]
        .filter((other): other is number => other !== false && known[other] === 1);
      if (near.length === 0) rest.push(at);
      else {
        fills.push(at, near.length, ...near);
        done.push(at);
      }
    }
    for (const at of done) known[at] = 1;
    edge = rest;
  }
  return fills;
}

const float = new Float32Array(1);
const bits = new Uint32Array(float.buffer);

/** Half float. Everything here lies between −60000 and 60000, and what is smaller than 0.00006 is nothing. */
export function toHalf(value: number): number {
  float[0] = value;
  const x = bits[0] as number;
  const exponent = ((x >> 23) & 255) - 112;
  if (exponent <= 0) return 0;
  // Adding instead of setting: rounding up may carry over into the exponent, which is right.
  return ((x >> 16) & 0x8000) | (((exponent << 10) | ((x >> 13) & 1023)) + ((x >> 12) & 1));
}

export function fromHalf(value: number): number {
  const exponent = (value >> 10) & 31;
  return exponent === 0 ? 0 : (value & 0x8000 ? -1 : 1) * (1 + (value & 1023) / 1024) * 2 ** (exponent - 15);
}
