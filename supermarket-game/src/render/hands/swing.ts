/** Something heavy that hangs from a hand: it stays behind while that moves, and comes to rest under it. */
import { Quaternion, Vector3, type Matrix4 } from 'three';

/** Metres from the hand down to what is heavy, how fast it follows, per second, and the most it leans, as a tangent. */
const LONG = 0.3;
const FOLLOWS = 14;
const LEANS = 0.42;

const UP = new Vector3(0, 1, 0);
const [lean, tilt, one] = [new Vector3(), new Quaternion(), new Vector3(1, 1, 1)];
const turned = new Quaternion();

export interface Swing {
  /** The hand is there now, `dt` seconds after the last time. */
  follow(hand: Vector3, dt: number): void;
  /** Where the thing is, with its handles at `at`. `still`: 0 as it swings, 1 upright, for setting it down. */
  place(at: Vector3, still: number, into: Matrix4): Matrix4;
}

/** `from`, `to`: where its front looks at first and in the end, `time` seconds later. */
export function createSwing(hand: Vector3, from: number, to: number, time: number): Swing {
  const low = hand.clone();
  const turns = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  let passed = 0;
  return {
    follow(now, dt) {
      passed += dt;
      low.lerp(now, 1 - Math.exp(-FOLLOWS * dt));
    },
    place(at, still, into) {
      const t = Math.max(still, Math.min(1, passed / time));
      lean.subVectors(at, low).setY(0).multiplyScalar((1 - still) / LONG).clampLength(0, LEANS).setY(1).normalize();
      tilt.setFromUnitVectors(UP, lean).multiply(turned.setFromAxisAngle(UP, from + turns * t * t * (3 - 2 * t)));
      return into.compose(at, tilt, one);
    },
  };
}
