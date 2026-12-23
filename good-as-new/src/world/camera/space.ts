/**
 * Solid things in the way of the camera, and curves that go around them. Rough shapes are enough:
 * a car is four or five blocks.
 */
import { CubicBezierCurve3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Floor, FloorPlan } from './floor.ts';

export type Point = readonly [number, number, number];

/** A box with its middle at `at`. `turn` is around the vertical, `tilt` then lifts its −z end. In radians. */
export interface Block {
  readonly at: Point;
  readonly size: Point;
  readonly turn?: number;
  readonly tilt?: number;
}

type Distance = (point: Vector3) => number;

function blockDistance({ at, size, turn = 0, tilt = 0 }: Block): Distance {
  const inverse = new Matrix4().compose(
    new Vector3(...at), new Quaternion().setFromEuler(new Euler(tilt, turn, 0, 'YXZ')), new Vector3(1, 1, 1)).invert();
  const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const p = new Vector3();
  return (point) => {
    p.copy(point).applyMatrix4(inverse);
    const [x, y, z] = [Math.abs(p.x) - w, Math.abs(p.y) - h, Math.abs(p.z) - d];
    return Math.hypot(Math.max(0, x), Math.max(0, y), Math.max(0, z)) + Math.min(0, Math.max(x, y, z));
  };
}

/** What stops feet stops the head as well, as long as it's as high. */
function fromPlan({ solids }: FloorPlan): Distance[] {
  return solids.map((solid) => {
    const [low, high] = [solid.from ?? -10, solid.to ?? 10];
    const [y, tall] = [(low + high) / 2, high - low];
    if (solid.kind === 'box') {
      return blockDistance({ at: [solid.at[0], y, solid.at[1]], size: [solid.size[0], tall, solid.size[1]], turn: solid.turn ?? 0 });
    }
    if (solid.kind === 'wall') {
      const [dx, dz] = [solid.b[0] - solid.a[0], solid.b[1] - solid.a[1]];
      return blockDistance({
        at: [solid.a[0] + dx / 2, y, solid.a[1] + dz / 2],
        size: [Math.hypot(dx, dz), tall, solid.thick ?? 0], turn: Math.atan2(-dz, dx),
      });
    }
    return (point) => {
      const out = Math.hypot(point.x - solid.at[0], point.z - solid.at[1]) - solid.r;
      const up = Math.abs(point.y - y) - tall / 2;
      return Math.hypot(Math.max(0, out), Math.max(0, up)) + Math.min(0, Math.max(out, up));
    };
  });
}

/** How close the eye may come to things on its way. Nearer than about 6 cm the picture would cut them open. */
export const CLEAR = 0.14;
const LOOKS = 28;

/** Ways round something: over it, beside it, or a step back first. */
const DETOURS = ((): readonly Vector3[] => {
  const ways: Vector3[] = [];
  for (const far of [0.3, 0.6, 1, 1.5, 2.2, 3]) {
    for (const up of [0, 0.5, 1]) {
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const flat = Math.sqrt(1 - up * up);
        if (up === 1 && i > 0) continue;
        ways.push(new Vector3(Math.cos(angle) * flat, up, Math.sin(angle) * flat).multiplyScalar(far));
      }
    }
  }
  return ways;
})();

export class Space {
  readonly #floor: Floor;
  readonly #things: readonly Distance[];

  constructor(floor: Floor, blocks: readonly Block[] = []) {
    this.#floor = floor;
    this.#things = [...fromPlan(floor.plan), ...blocks.map(blockDistance)];
  }

  /** Metres from a point to the nearest surface, negative inside of something. */
  clearance(point: Vector3): number {
    let least = Infinity;
    for (const thing of this.#things) least = Math.min(least, thing(point));
    // The floor, and the side of a pit, which is a floor that begins beside you.
    for (const [x, z] of [[0, 0], [CLEAR, 0], [-CLEAR, 0], [0, CLEAR], [0, -CLEAR]] as const) {
      least = Math.min(least, point.y - this.#floor.height(point.x + x, point.z + z));
    }
    return least;
  }

  /**
   * The shortest smooth curve that keeps clear of everything, or null. `start` is how fast the eye
   * is moving already, times the time the whole way takes; the curve leaves in that direction.
   */
  route(from: Vector3, to: Vector3, start = new Vector3()): CubicBezierCurve3 | null {
    // Somebody may stand closer to a wall than a camera should pass one.
    const [here, there] = [from, to].map((end) => Math.max(0, this.clearance(end)) * 0.9) as [number, number];
    const middle = (share: number) => new Vector3().lerpVectors(from, to, share);
    // With a run-up of a third of this there is room to slow down before turning elsewhere.
    const lead = start.length() > 1e-3 ? from.clone().addScaledVector(start, 1 / 3) : null;
    let best: { curve: CubicBezierCurve3; cost: number } | null = null;
    const consider = (detour: Vector3 | null) => {
      const [c1, c2] = [lead?.clone() ?? middle(1 / 3), middle(2 / 3)];
      if (detour !== null) {
        if (lead === null) c1.add(detour);
        c2.add(detour);
      }
      const curve = new CubicBezierCurve3(from.clone(), c1, c2, to.clone());
      let length = 0;
      let last = from;
      for (let i = 1; i <= LOOKS; i++) {
        const point = curve.getPoint(i / LOOKS);
        length += point.distanceTo(last);
        last = point;
        // Going up and over takes more out of the stomach than going around.
        if (best !== null && length + (detour?.y ?? 0) * 0.3 >= best.cost) return;
        const need = Math.min(CLEAR, here + point.distanceTo(from) / 2, there + point.distanceTo(to) / 2);
        if (i < LOOKS && this.clearance(point) < need) return;
      }
      best = { curve, cost: length + (detour?.y ?? 0) * 0.3 };
    };
    consider(null);
    if (best === null) for (const detour of DETOURS) consider(detour);
    return (best as { curve: CubicBezierCurve3 } | null)?.curve ?? null;
  }
}
