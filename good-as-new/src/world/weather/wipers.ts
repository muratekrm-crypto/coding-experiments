/**
 * The two arms on the windscreen of a Keklik. The glass is bent, so each of them turns round an axis of its own,
 * leaned a little out of the glass's own way, and its rubber stays on it from one end to the other.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { SlotId } from '../../sim/index.ts';

/** From the car to the metres of its windscreen: across, down from its upper edge, and out of it. */
export const SCREEN = new Matrix4().set(
  1, 0, 0, 0,
  0, -0.84, -0.543, 1.052,
  0, 0.543, -0.84, -0.99,
  0, 0, 0, 1,
);

interface Arm {
  readonly slot: SlotId;
  /** Where it turns, on the pane. */
  readonly at: readonly [x: number, y: number];
  /** What round, in the car. */
  readonly round: Vector3;
}

export const ARMS: readonly Arm[] = [
  { slot: 'wiper_l', at: [-0.4, 0.61], round: new Vector3(-0.087, 0.496, -0.864).normalize() },
  { slot: 'wiper_r', at: [0.1, 0.605], round: new Vector3(0, 0.483, -0.876).normalize() },
];
/** Metres, radians from lying flat to the other end, and seconds there and back. */
export const [LONG, SWEEP, BEAT] = [0.44, 98 * (Math.PI / 180), 1.25] as const;

const turn = new Quaternion();
/** How each of them lies when nothing moves it. */
const rests = new WeakMap<Object3D, Quaternion>();

/** Puts an arm where it is after so many seconds; `null` where it rests. */
export function wipes(arm: Object3D, { round }: Arm, time: number | null): void {
  let rest = rests.get(arm);
  if (rest === undefined) {
    if (time === null) return;
    rests.set(arm, (rest = arm.quaternion.clone()));
  }
  arm.quaternion.copy(rest);
  if (time !== null) arm.quaternion.premultiply(turn.setFromAxisAngle(round, -SWEEP * (0.5 - 0.5 * Math.cos((time / BEAT) * Math.PI * 2))));
}
