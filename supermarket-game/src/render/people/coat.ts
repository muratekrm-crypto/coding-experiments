/**
 * How much room somebody takes up between the knees and the ribs, coat, skirt and satchel included: what hangs on an arm hangs
 * outside of that. The points that stick out furthest are looked up once for each body, and follow its joints in every picture.
 */
/** Points of a body in the rest pose, and what they hang on: four joints each, with their shares. */
export interface Coat {
  readonly points: Float32Array;
  readonly joints: Uint8Array;
  readonly shares: Float32Array;
  /** How many of them say well enough how far it goes to all sides as a whole: the first ones. */
  readonly edge: number;
}

/** Metres in the rest pose between which it is looked for, and the cells of which each gives one point: radians and metres. */
const FROM = 0.4;
const TO = 1.2;
const CELL = { round: Math.PI / 14, high: 0.045 };
/** The points of the edge: the furthest to each of so many sides, in each of these heights and up to so many metres more. */
const SIDES = 16;
const BANDS = [0.4, 0.68, 0.94];
const BAND = 0.28;
/** Metres that a layer is high in which one asks how far a body goes, and how many there are. */
const LAYER = 0.07;
const LAYERS = 20;
/** Directions from straight ahead to the left, in which there may be room between a body and what hangs beside it. */
const WAYS = 16;
const [WAY_X, WAY_Z] = [Math.sin, Math.cos].map((share) => Float32Array.from({ length: WAYS }, (_, k) => share((-30 + k * 10) * (Math.PI / 180)))) as [Float32Array, Float32Array];

interface Mesh {
  position: Float32Array;
  joints: Uint8Array;
  weights: Uint8Array;
}

/** `spans`: first corner and number of corners of everything that is worn. `counts` says of which joints. */
export function readCoat({ position, joints, weights }: Mesh, spans: readonly (readonly [number, number])[], counts: (joint: number) => boolean): Coat {
  const furthest = new Map<number, [far: number, corner: number]>();
  for (const [first, long] of spans) {
    for (let corner = first; corner < first + long; corner++) {
      const [x, y, z] = [position[corner * 3], position[corner * 3 + 1], position[corner * 3 + 2]] as [number, number, number];
      if (y < FROM || y > TO || !counts(joints[corner * 4] as number)) continue;
      const cell = Math.floor((y - FROM) / CELL.high) * 100 + Math.floor((Math.atan2(x, z) + Math.PI) / CELL.round);
      const far = Math.hypot(x, z);
      if (far > (furthest.get(cell)?.[0] ?? 0)) furthest.set(cell, [far, corner]);
    }
  }
  const edge = new Set<number>();
  for (const from of BANDS) {
    for (let k = 0; k < SIDES; k++) {
      const [wayX, wayZ] = [Math.sin, Math.cos].map((of) => of((k * 2 * Math.PI) / SIDES)) as [number, number];
      let [most, best] = [0, -1];
      for (const [, corner] of furthest.values()) {
        const [x, y, z] = [position[corner * 3], position[corner * 3 + 1], position[corner * 3 + 2]] as [number, number, number];
        const far = x * wayX + z * wayZ;
        if (y >= from && y < from + BAND && far > most) [most, best] = [far, corner];
      }
      if (best >= 0) edge.add(best);
    }
  }
  const corners = [...edge, ...[...furthest.values()].map(([, corner]) => corner).filter((corner) => !edge.has(corner))];
  const all = <T>(size: number, from: ArrayLike<T>) => corners.flatMap((corner) => Array.from({ length: size }, (_, k) => from[corner * size + k] as T));
  return { points: Float32Array.from(all(3, position)), joints: Uint8Array.from(all(4, joints)), shares: Float32Array.from(all(4, weights), (share) => share / 255), edge: edge.size };
}

/** How far a body goes in its present pose, seen from above, layer by layer. */
export class Outline {
  private readonly most = new Float32Array(LAYERS * WAYS);
  private readonly within = new Float32Array(WAYS);
  private first = -1;
  private last = -1;

  /** `matrices`: what puppet.ts writes, twelve numbers for each joint from `at` on. */
  measure({ points, joints, shares }: Coat, matrices: Float32Array, at: number): void {
    const { most } = this;
    most.fill(-9);
    this.first = -1;
    for (let k = 0; k < points.length / 3; k++) {
      const [x, y, z] = [points[k * 3], points[k * 3 + 1], points[k * 3 + 2]] as [number, number, number];
      let [toX, toY, toZ] = [0, 0, 0];
      for (let i = k * 4; i < k * 4 + 4; i++) {
        const share = shares[i] as number;
        if (share === 0) continue;
        const m = at + (joints[i] as number) * 12;
        toX += share * ((matrices[m] as number) * x + (matrices[m + 1] as number) * y + (matrices[m + 2] as number) * z + (matrices[m + 3] as number));
        toY += share * ((matrices[m + 4] as number) * x + (matrices[m + 5] as number) * y + (matrices[m + 6] as number) * z + (matrices[m + 7] as number));
        toZ += share * ((matrices[m + 8] as number) * x + (matrices[m + 9] as number) * y + (matrices[m + 10] as number) * z + (matrices[m + 11] as number));
      }
      const layer = layerAt(toY) * WAYS;
      for (let i = 0; i < WAYS; i++) {
        const far = toX * (WAY_X[i] as number) + toZ * (WAY_Z[i] as number);
        if (far > (most[layer + i] as number)) most[layer + i] = far;
      }
    }
  }

  /** From now on it is asked about what is between these heights, in metres over the soles. */
  between(low: number, high: number): void {
    const [first, last] = [layerAt(low), layerAt(high)];
    if (first === this.first && last === this.last) return;
    [this.first, this.last] = [first, last];
    const { most, within } = this;
    within.fill(-9);
    for (let k = first * WAYS; k < (last + 1) * WAYS; k++) within[k % WAYS] = Math.max(within[k % WAYS] as number, most[k] as number);
  }

  /** Metres between the body and a box with its middle there that is turned like this, half as `wide` and `deep`. Below 0 it is inside. */
  roomFor(x: number, z: number, facing: number, wide: number, deep: number): number {
    const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
    let room = -9;
    for (let i = 0; i < WAYS; i++) {
      const [wayX, wayZ] = [WAY_X[i] as number, WAY_Z[i] as number];
      const near = x * wayX + z * wayZ - wide * Math.abs(cos * wayX - sin * wayZ) - deep * Math.abs(sin * wayX + cos * wayZ);
      room = Math.max(room, near - (this.within[i] as number));
    }
    return room;
  }
}

const layerAt = (y: number) => Math.max(0, Math.min(LAYERS - 1, Math.floor(y / LAYER)));
