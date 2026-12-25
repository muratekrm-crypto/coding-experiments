/** What an action is made of: steps for one hand or both, and the few things they all ask for. */
import { Vector3, type Matrix4, type PerspectiveCamera } from 'three';
import type { Grab, Grabs, Thing } from '../grab';
import type { Socket } from '../grip';
import type { Size } from '../hold';
import type { Goal, Step } from '../limb';
import type { Side } from '../pack';
import type { Shape } from '../shape';
import type { Order, Target } from '../types';

export interface Work {
  steps: Partial<Record<Side, Step[]>>;
  /** The same action again while it lasts. False: it has to begin anew. */
  again?(order: Order): boolean;
  /** Before the hands move. */
  frame?(dt: number): void;
  /** For what lasts as long as somebody asks for it. The others end with their steps. */
  isOver?(): boolean;
  /** The last hand has left it, for whatever reason. */
  ends?(): void;
  /** The carton in the hands leans towards the shelf for it. */
  leans?: boolean;
  /** This hand does not wait in the picture for more to do. */
  leaves?: Side | 'both';
}

/** A target with its directions, looked up anew if it moves. */
export interface Spot {
  readonly at: Vector3;
  /** Out of it towards the player, and to the right of somebody who looks at it. Both level. */
  readonly out: Vector3;
  readonly right: Vector3;
  /** From it to the player, level: the way an arm comes. Mixed with `out`, as hands keep a little to the thing they touch. */
  readonly near: Vector3;
  aim(target: Target | undefined): void;
  read(): Spot;
  /** Goes after its target instead of jumping there. */
  glide(dt: number, rate: number): void;
}

/** Something that the right hand passes on, and the left one takes and puts down where it belongs. */
export interface Passed {
  readonly order: Order;
  /** How the left hand has it. */
  readonly grab: Grab;
  /** Seconds of `Tools.now` at which it changes hands and at which it lies there. */
  readonly passes: number;
  readonly lands: number;
  /** When the left hand sets off for it. */
  setsOff: number;
  /** It has it. */
  isTaken: boolean;
}

export interface Tools {
  eye: PerspectiveCamera;
  grabs: Grabs;
  /** Seconds since the shop has been opened, as the hands count them. */
  readonly now: number;
  spot(target: Target | undefined): Spot;
  /** The carton or tray in both hands, and where; also for a moment after it is gone. `isIn`: they have it. */
  readonly carton: { place: Matrix4; size: Size; isOpen: boolean; isTray: boolean; readonly isIn: boolean };
  /** The hand on its side of the carton at `place`, as it holds it now or would hold it. */
  onCarton(side: Side, goal: Goal, place?: Matrix4): void;
  /** The flat ones under the left arm: where the lowest is, and how many. */
  readonly cards: { readonly place: Matrix4; readonly count: number };
  /** The left hand on the outermost of them, or on others. */
  onCards(goal: Goal, cards?: { readonly place: Matrix4; readonly count: number }): void;
  /** The right hand goes on with this step, for actions that decide while they last. */
  go(step: Step): void;
  /** Whatever this hand holds, or down out of the picture. */
  home(side: Side): Step;
  /** The left hand with its palm up, where coins are put. */
  palmUp(goal: Goal): void;
  /** How this hand holds it. */
  grabOf(order: Order, side?: Side): Grab;
  /** What the simulation has put into the right hand already still stands there until the hand carries it. */
  fetch(place: Matrix4): void;
  /**
   * The thing of the order goes with the right hand from now on, or with this one: held as this package is, or as it lies at
   * this spot. `lands`: it is laid down at `to`, not dropped. `hangs`: from the hand, straight down.
   */
  carry(order: Order, how: Grab | Spot, as?: 'lands' | 'hangs', side?: Side): void;
  /** It stays there, or falls to where it should go within so many seconds. */
  letGo(falls?: number, side?: Side): void;
  /** Whether the left hand has time to take what the right one passes on. */
  readonly isLeftFree: boolean;
  /** What is on its way through both hands, in the order in which it comes. What the left one has not taken in time flies on by itself. */
  readonly passed: readonly Passed[];
  pass(one: Passed): void;
  /** The left hand takes it, from the right one or out of the air. */
  take(one: Passed): void;
  /** A lever or a drawer goes the rest of its way without the hand. */
  runOut(moves: (share: number) => void, from: number, to: number, seconds: number): void;
}

export type Maker = (tools: Tools, order: Order, hand: Side) => Work;

/** Something of the size of a tin, if nobody says what is held. */
export const SOME: Thing = { w: 0.074, h: 0.11, d: 0.074, round: true };

const UP = new Vector3(0, 1, 0);

/** To the right, up and out of the spot, written into `into`. */
export function way({ right, out }: Spot, r: number, u: number, o: number, into: Vector3): Vector3 {
  return into.copy(right).multiplyScalar(r).addScaledVector(UP, u).addScaledVector(out, o);
}

type Three = readonly [right: number, up: number, out: number];

/** The same for directions of the hand, which go by where the player stands. */
function wayOfHand({ near }: Spot, [r, u, o]: Three, into: Vector3): Vector3 {
  return into.set(near.z * r + near.x * o, u, -near.x * r + near.z * o);
}

/** A part of the hand at a place near the spot. */
export function put(goal: Goal, spot: Spot, { socket, at, fingers, palm, shape, depth = 1 }: { socket: Socket; at: Three; fingers: Three; palm: Three; shape: Shape; depth?: number }): void {
  goal.socket = socket;
  way(spot, ...at, goal.at).add(spot.at);
  wayOfHand(spot, fingers, goal.fingers);
  wayOfHand(spot, palm, goal.palm);
  goal.shape = shape;
  goal.depth = depth;
}

/** The place of a package that stands upright there with its front to the player. */
export function standing({ out, right }: Spot, at: Vector3, into: Matrix4): Matrix4 {
  return into.makeBasis(right, UP, out).setPosition(at);
}

export const ease = (t: number): number => {
  const at = Math.min(1, Math.max(0, t));
  return at * at * (3 - 2 * at);
};

/** What weighs more for a hand: that it comes from the player. For somebody a metre away; straight below it does not matter. */
const NEAR = 2.6;

export function createSpot(eye: PerspectiveCamera, target: Target | undefined): Spot {
  const [at, out, right, near, goal] = [new Vector3(), new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(0, 0, 1), new Vector3()];
  let now: Target | undefined;
  let isGliding = false;

  function look(into: Vector3): void {
    if (now === undefined) {
      // Nobody has said where: in front of the player, as far as an arm reaches without stretching.
      into.set(0.04, -0.16, -0.62).applyMatrix4(eye.matrixWorld);
      out.set(0, 0, 1).transformDirection(eye.matrixWorld);
    } else {
      const place = typeof now === 'function' ? now() : now;
      into.set(place.x, place.y, place.z);
      if (place.heading === undefined) out.subVectors(eye.position, into);
      else out.set(Math.sin(place.heading), 0, Math.cos(place.heading));
    }
    out.y = 0;
    if (out.lengthSq() < 1e-8) out.set(0, 0, 1);
    out.normalize();
    right.set(out.z, 0, -out.x);
    near.subVectors(eye.position, into).setY(0).multiplyScalar(NEAR).add(out).normalize();
  }

  const spot: Spot = {
    at, out, right, near,
    aim(next) {
      now = next;
      if (!isGliding) look(at);
    },
    read() {
      if (typeof now === 'function' && !isGliding) look(at);
      return spot;
    },
    glide(dt, rate) {
      isGliding = true;
      look(goal);
      at.lerp(goal, 1 - Math.exp(-rate * dt));
    },
  };
  spot.aim(target);
  return spot;
}
