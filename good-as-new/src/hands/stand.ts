/**
 * Where the one pair of hands there is leans over something: the eye, the way it looks and the way to
 * its right. An arm begins beside this eye, a pull means what it means from here, and every sum about
 * hands is done in these terms. Whoever goes round to the wing takes all of it along (`standAt`).
 *
 * The vectors stay the same objects for good, so whoever has one always has the one that counts.
 */
import { Vector3 } from 'three';

type Triple = readonly [number, number, number];

export interface Eye {
  readonly at: Triple;
  readonly to: Triple;
  readonly fov: number;
}

/** In front of the open bonnet: where everything here was measured first. */
export const EYE = { at: [0, 1.34, -2.08], to: [-0.1, 0.68, -1.6], fov: 46 } as const;

/** Where the player stands now. */
export const STAND: { at: Triple; to: Triple; fov: number } = { ...EYE };
/** Where they look, and where their right goes in the world. */
export const AHEAD = new Vector3();
export const RIGHT = new Vector3();
/** Level and into the car, as `leanBy` counts it. In front of the car that is along its length, to the centimetre. */
export const DEEP = new Vector3();

const UP = new Vector3(0, 1, 0);
const told = new Set<() => void>();

/** Does it now, and again whenever somebody stands somewhere else, for good. For sums that are too long for every frame. */
export function whereverIStand(sum: () => void): void {
  told.add(sum);
  sum();
}

/** How many there are. Hands that go from car to car bring theirs along, so it never grows. */
export const sums = (): number => told.size;

const same = (a: Eye, b: Eye): boolean => a.fov === b.fov && (['at', 'to'] as const).every((end) => a[end].every((v, i) => Math.abs(v - b[end][i]!) < 1e-6));

function look(): void {
  AHEAD.set(...STAND.to).sub(new Vector3(...STAND.at)).normalize();
  RIGHT.copy(AHEAD).cross(UP).normalize();
}
look();
const first = Math.atan2(RIGHT.z, RIGHT.x);
/** Radians the player has gone round the car since. */
let round = 0;
DEEP.set(0, 0, 1);

/** A way as it was measured in front of the car, and as it is from wherever one stands. The same object for good. */
export function asSeen(x: number, y: number, z: number): Vector3 {
  const way = new Vector3();
  whereverIStand(() => way.set(x, y, z).applyAxisAngle(UP, round));
  return way;
}

/** Goes and stands there. Nobody may see a hand while this happens: it is somewhere else at once. */
export function standAt(eye: Eye): void {
  if (same(eye, STAND)) return;
  Object.assign(STAND, { at: [...eye.at], to: [...eye.to], fov: eye.fov });
  look();
  round = first - Math.atan2(RIGHT.z, RIGHT.x);
  DEEP.set(0, 0, 1).applyAxisAngle(UP, round);
  for (const sum of told) sum();
}
