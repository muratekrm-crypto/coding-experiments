/**
 * A hand for the bonnet. Coming down it is met by it where an arm gets that far, goes along at its
 * edge and lies flat on the sheet when it has fallen shut. Going up the fingers are under the edge
 * until it swings on by itself.
 */
import { Vector3 } from 'three';
import type { Act, Arm } from '../../../hands/elsewhere.ts';
import { FLAT, PALM, TIPS } from '../../../hands/holds.ts';
import type { Lid } from './lid.ts';
import { NOSE } from './places.ts';

/** Metres beside the middle of the edge, to the right of whoever stands before the car. */
const BESIDE = 0.17;
/** How far up the sheet is when the hand is on it, and when it lets go of one that goes up. The last hand's breadth it falls alone. */
const REACHED = 0.52;
const FALLS = 0.1;
/** Seconds after which the hand goes up to meet it. */
const LATER = 0.2;
/** No higher and no further away than this it waits for it: an arm has its length. */
const WAITS = { high: 1.37, far: -1.71 } as const;
/** Places on the sheet, which is bent down at its front, seen from `lid.edge`: metres behind it and above it. */
const [BENT, FLATTER, UNDER] = [[0.06, -0.046], [0.13, -0.026], [0.07, -0.088]] as const;
/** Somebody who bends forward for it. The shoulder stays below the picture. */
const SHOULDER = [0.36, -0.42, 0.42] as const;
/** Seconds it stays on it, when it is shut. */
const STAYS = 0.5;

abstract class AtEdge implements Act {
  readonly side = 'right';
  readonly stand = NOSE;
  protected readonly lid: Lid;
  protected time = 0;

  constructor(lid: Lid) {
    this.lid = lid;
  }

  /** One of them in the shop, and the way up from there. */
  protected spot([back, high]: readonly [number, number]): { at: Vector3; up: Vector3 } {
    const { edge } = this.lid;
    edge.updateWorldMatrix(true, false);
    const at = edge.localToWorld(new Vector3(0, high, back));
    at.x -= BESIDE;
    return { at, up: new Vector3(0, 1, 0).transformDirection(edge.matrixWorld) };
  }

  abstract step(dt: number, arm: Arm): boolean;
}

export class Lowering extends AtEdge {
  #still = 0;
  /** What that hand is still busy with. */
  #first: Act | null;

  constructor(lid: Lid, first: Act | null = null) {
    super(lid);
    this.#first = first;
  }

  step(dt: number, arm: Arm): boolean {
    const { lid } = this;
    const { sheet } = lid;
    if (!lid.shut && !lid.moves) return false;
    this.time += dt;
    if (this.#first !== null && !this.#first.step(dt, arm)) this.#first = null;
    if (this.#first !== null || this.time < LATER) return true;
    if (lid.shut) this.#still += dt;
    if (sheet > REACHED) {
      const { at } = this.spot(BENT);
      // Below it and before it, ready to take it.
      at.y = Math.min(at.y - 0.05, WAITS.high);
      at.z = Math.min(at.z - 0.09, WAITS.far);
      arm.puts({ where: 'waits', at, part: PALM, back: new Vector3(0, 0.55, -0.85), hold: FLAT, closed: 0.1, shoulder: SHOULDER, elbow: -40 });
      return true;
    }
    const lies = sheet < FALLS;
    const { at, up } = this.spot(lies ? FLATTER : BENT);
    arm.puts({ where: lies ? 'lies' : 'brings', at, part: PALM, back: up.multiplyScalar(lies ? 1 : 0.8).add(new Vector3(0, 0, lies ? 0 : -0.3)).normalize(), hold: FLAT, closed: lies ? 0 : 0.25, shoulder: SHOULDER, elbow: -40 });
    return this.#still < STAYS;
  }
}

export class Lifting extends AtEdge {
  step(dt: number, arm: Arm): boolean {
    this.time += dt;
    const { lid } = this;
    if (!lid.moves || lid.sheet > REACHED) return false;
    const { at, up } = this.spot(UNDER);
    arm.puts({ where: 'lifts', at, part: TIPS, back: up.negate().add(new Vector3(0, 0, -0.12)).normalize(), hold: FLAT, closed: 0.6, shoulder: SHOULDER, elbow: -40 });
    return true;
  }
}
