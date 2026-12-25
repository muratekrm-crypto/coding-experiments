/**
 * The way a bare hand gets somewhere nobody has thought of before: how its owner leans in, where the
 * elbow goes and from where the hand comes, so that the wrist is straight, the arm comes in from its
 * own side and nobody sees where it ends. Everything here is a right arm.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { armPose, elbowTo, palmAt, reachBare, wristBend } from './arm.ts';
import { leanBy } from './bay.ts';
import { AHEAD, RIGHT, STAND, whereverIStand } from './stand.ts';
import type { Metal } from './tris.ts';

export interface Reach {
  /** As in `Goal`. */
  readonly lean: Vector3;
  readonly elbow: number;
  /** From the finger to where the arm comes from. */
  readonly fore: Vector3;
  /** On how many of eight lines along the arm there is metal in the way. */
  readonly through: number;
}

const [NOSE, HIGH] = [new Vector3(), new Vector3()];
/** Half of the picture, a metre in front of the eye. */
let WIDE = 0;
whereverIStand(() => {
  NOSE.set(...STAND.at);
  HIGH.copy(RIGHT).cross(AHEAD);
  WIDE = Math.tan((STAND.fov * Math.PI) / 360);
});
const INS = [0, 0.12, 0.24, 0.36, 0.5];
const UPS = [0, 0.15, 0.3, 0.42];
/** The last ones are for what lies deep behind an edge: the arm comes down on it from above, with the elbow up. */
const ELBOWS = [-80, -50, -20, 10, 40, 60, 80];
/** So many of the best ones are asked whether they go through metal, and what each line that does costs. A wrist bent by 20 degrees costs one tenth. */
const [ASKED, METAL] = [60, 1.5];
/** Nobody holds an elbow up without a reason. */
const HIGHER = 0.015;
/** Round a sleeve. */
const ROUND = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const SLEEVE = 0.045;

/** Where something is in the picture, and how far ahead of the eye. */
export function seen(at: Vector3): { x: number; y: number; deep: number } {
  const from = at.clone().sub(NOSE);
  const deep = from.dot(AHEAD);
  return { x: from.dot(RIGHT) / Math.max(0.01, deep) / ((WIDE * 16) / 9), y: from.dot(HIGH) / Math.max(0.01, deep) / WIDE, deep };
}

/** How bad it looks when the arm leaves the picture there. */
export function leaves(wrist: Vector3, elbow: Vector3, shoulder: Vector3): number {
  for (let i = 0; i <= 24; i++) {
    const { x, y, deep } = seen(i <= 12 ? wrist.clone().lerp(elbow, i / 12) : elbow.clone().lerp(shoulder, i / 12 - 1));
    if (deep > 0.05 && Math.abs(x) < 1 && Math.abs(y) < 1) continue;
    return Math.abs(x) < y ? 6 : x < 0 ? 4 : Math.max(0, y - 0.1) * 3 + Math.max(0, y - 0.45) * 12;
  }
  return 8;
}

/** On how many of eight lines along an arm there is metal in the way. */
export function sleeveIn(metal: Metal, wrist: Vector3, elbow: Vector3, shoulder: Vector3): number {
  const across = elbow.clone().sub(wrist).cross(AHEAD).normalize().multiplyScalar(SLEEVE);
  const over = across.clone().cross(elbow.clone().sub(wrist).normalize());
  return ROUND.reduce((sum, [a, b]) => {
    const off = across.clone().multiplyScalar(a).addScaledVector(over, b);
    return sum + Number(metal.crosses(wrist.clone().add(off), elbow.clone().add(off))) + Number(metal.crosses(elbow.clone().add(off), shoulder.clone().add(off)));
  }, 0);
}

/**
 * `at`: where `part` of the hand has to be, `back`: the way its back faces, `shoulder`: where the arm begins
 * when nobody leans.
 */
export function reachFor(at: Vector3, part: Vector3, back: Vector3, shoulder: Vector3, metal: Metal): Reach {
  const pose = armPose();
  const place = { at: new Vector3(), out: new Vector3(), along: new Vector3() };
  const turned = new Quaternion();
  const found: { cost: number; reach: Omit<Reach, 'through'>; line: readonly [Vector3, Vector3, Vector3] }[] = [];
  for (const ahead of INS) for (const up of UPS) for (const elbow of ELBOWS) {
    // The further in, the further out to its side, or one would see where it ends.
    const lean = leanBy([0.1 + 0.4 * ahead, up, ahead], new Vector3());
    const from = shoulder.clone().add(lean);
    const end = seen(from);
    if (end.deep > 0.02 && Math.abs(end.x) < 1.2 && Math.abs(end.y) < 1.2) continue;
    const down = elbowTo(elbow);
    const fore = from.clone().sub(at).normalize();
    for (let i = 0; i < 3; i++) {
      palmAt(at, part, back, fore, place);
      turned.setFromRotationMatrix(new Matrix4().makeBasis(place.along, place.out, place.along.clone().cross(place.out)));
      reachBare(place.at, turned, from, down, pose);
      if (i < 2) fore.copy(pose.elbow).sub(at).normalize();
    }
    const bend = wristBend(pose);
    const strain = Math.max(0, Math.abs(bend.up) - 0.4) * 2 + Math.max(0, Math.abs(bend.side) - 0.25) * 3 + (Math.abs(bend.up) + Math.abs(bend.side)) * 0.3;
    const line = [pose.wrist.clone(), pose.elbow.clone(), from] as const;
    found.push({ cost: strain + leaves(...line) + (ahead + up) * 0.6 + Math.max(0, elbow - 40) * HIGHER, reach: { lean, elbow, fore }, line });
  }
  found.sort((a, b) => a.cost - b.cost);
  const best = found.slice(0, ASKED).map(({ cost, reach, line: [wrist, elbow, from] }) => {
    const through = sleeveIn(metal, wrist, elbow, from);
    return { cost: cost + through * METAL, reach: { ...reach, through } };
  });
  return best.reduce((least, one) => (one.cost < least.cost ? one : least)).reach;
}
