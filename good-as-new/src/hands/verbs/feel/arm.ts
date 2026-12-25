/** One arm on its way to one place: whose it is, how its owner leans for it, and where the wrist belongs. */
import { Vector3 } from 'three';
import { palmAt } from '../../arm.ts';
import type { Goal } from '../../job.ts';
import type { Hold } from '../../holds.ts';
import type { Side } from '../../limb.ts';
import { reachFor } from '../../reach.ts';
import { RIGHT, STAND } from '../../stand.ts';
import type { Metal } from '../../tris.ts';
import type { Work } from '../../work.ts';

/** Metres past the middle, to the left, where the other hand has the shorter way. */
const OVER = 0.02;
/** Metres to either side of the middle where both are as good, and the one that has room gets it. */
const EITHER = 0.16;
/** Radians round a pipe at which a hand may come to it, the best first. */
const ROUND = [0, 0.45, -0.45, 0.9, -0.9];

export const sideFor = (at: Vector3): Side => (at.clone().sub(new Vector3(...STAND.at)).dot(RIGHT) < -OVER ? 'left' : 'right');

export interface Put {
  readonly hold: Hold;
  readonly closed: number;
  readonly where: string;
}

export class Arm {
  readonly side: Side;
  /** From the thing to where the arm comes from, in the world. */
  readonly fore: Vector3;
  /** The way the back of the hand faces, in the world. */
  readonly back: Vector3;
  readonly #part: Vector3;
  readonly #lean: Vector3;
  readonly #elbow: number;

  /** On how many of eight lines along it there is metal in the way. */
  readonly through: number;

  /**
   * The hand that gets there without going through the engine. What runs along a line, `round`, one can take hold of from
   * several sides; whatever else there is has the back of the hand where it is said to be.
   */
  static either(work: Work, at: Vector3, part: Vector3, back: Vector3, round: Vector3 | null = null): Arm {
    const side = sideFor(at);
    const both = Math.abs(at.clone().sub(new Vector3(...STAND.at)).dot(RIGHT)) <= EITHER;
    const sides: readonly Side[] = both ? [side, side === 'left' ? 'right' : 'left'] : [side];
    let best: Arm | null = null;
    for (const turn of round === null ? [0] : ROUND) for (const one of sides) {
      const arm = new Arm(work, at, part, round === null ? back : back.clone().applyAxisAngle(round, turn), one);
      if (arm.through === 0) return arm;
      if (best === null || arm.through < best.through) best = arm;
    }
    return best!;
  }

  /** `part` of the hand has to be at `at`, its back faces `back`, in the world. */
  constructor(work: Work, at: Vector3, part: Vector3, back: Vector3, side = sideFor(at)) {
    const limb = work.limbs[side];
    // A left arm is a right one in the mirror, and so is all that is in its way.
    const { tris } = work.bay;
    const metal: Metal = side === 'right' ? tris : {
      cast: (from, way, most) => tris.cast(limb.mirror(from.clone()), limb.mirror(way.clone(), true), most),
      meets: (from, way, most) => tris.meets(limb.mirror(from.clone()), limb.mirror(way.clone(), true), most),
      crosses: (from, to) => tris.crosses(limb.mirror(from.clone()), limb.mirror(to.clone())),
    };
    const { lean, elbow, fore, through } = reachFor(limb.mirror(at.clone()), part, limb.mirror(back.clone(), true), limb.shoulder(), metal);
    this.through = through;
    [this.side, this.#part, this.#lean, this.#elbow] = [side, part, lean, elbow];
    this.fore = limb.mirror(fore, true);
    this.back = back.clone();
  }

  put(into: Goal, at: Vector3, { hold, closed, where }: Put, back = this.back, fore = this.fore, part = this.#part): void {
    palmAt(at, part, back, fore, into, this.side === 'left' ? -1 : 1);
    into.lean.copy(this.#lean);
    Object.assign(into, { hold, closed, where, elbow: this.#elbow });
  }
}
