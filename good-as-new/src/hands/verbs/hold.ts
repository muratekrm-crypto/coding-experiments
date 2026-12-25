/**
 * How a hand takes hold of a part nobody has thought of: between two fingers what is thin, in a fist what is
 * a tube, and under the palm, fingers down its far side, whatever is as big as a hand. Which way the hand
 * comes there follows the same rule as for a spanner (`grip.ts`): a straight wrist, an arm from its own side,
 * and nothing through metal.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { SlotId } from '../../sim/index.ts';
import { HANDLE, armPose, elbowTo, reachBare, wristBend } from '../arm.ts';
import { leanBy } from '../bay.ts';
import { GRIPS } from '../grips.ts';
import type { Grip } from '../grips.ts';
import { PALM } from '../part.ts';
import { ROUNDS } from '../rounds.ts';
import type { Hold } from '../holds.ts';
import { PINCH } from '../holds.ts';
import { JOINTS } from '../pose.ts';
import { MIRROR } from '../limb.ts';
import type { Side } from '../limb.ts';
import { leaves, seen, sleeveIn } from '../reach.ts';
import { AHEAD, DEEP, RIGHT, STAND } from '../stand.ts';
import type { Metal } from '../tris.ts';
import type { Search } from './grip.ts';

/** Millimetres between two fingers, across a palm and through a fist for which `rounds.ts` knows how a hand lies. */
export const PINCHES = [1, 4, 8, 14, 22, 32] as const;
export const OVERS = [30, 45, 60, 80, 105] as const;
export const TUBES = [10, 18, 28, 40, 54] as const;
/** Where a tube touches the palm, and the way from there to its middle. */
export const TUBE = { at: new Vector3(...GRIPS.hose.at).divideScalar(100), out: new Vector3(...GRIPS.hose.out).normalize() } as const;

export type Way = 'pinch' | 'over' | 'tube';

const FAMILIES: Readonly<Record<Way, { readonly sizes: readonly number[]; readonly grip: Grip }>> = {
  pinch: { sizes: PINCHES, grip: GRIPS.nut }, over: { sizes: OVERS, grip: GRIPS.heavy }, tube: { sizes: TUBES, grip: GRIPS.hose },
};

/** The hand round something so many metres thick. */
export function roundIt(way: Way, thick: number): Hold {
  const { sizes, grip } = FAMILIES[way];
  const mm = Math.min(sizes[sizes.length - 1]!, Math.max(sizes[0]!, thick * 1000));
  const i = Math.max(1, sizes.findIndex((size) => size >= mm));
  const [a, b] = [ROUNDS[`${way} ${sizes[i - 1]}`], ROUNDS[`${way} ${sizes[i]}`]];
  if (a === undefined || b === undefined) return { grip, round: null };
  const t = (mm - sizes[i - 1]!) / (sizes[i]! - sizes[i - 1]!);
  const row = Float64Array.from(a, (v, k) => v + (b[k]! - v) * t);
  return { grip, round: { open: row.slice(0, JOINTS), joints: row.slice(JOINTS), gaps: NOTHING } };
}
const NOTHING = { thumb: 0, index: 0, middle: 0, ring: 0, little: 0, palm: 0 } as const;

/** One hand on a part, seen from the part itself, so it goes wherever that goes. */
export interface Taking {
  readonly side: Side;
  readonly way: Way;
  readonly hold: Hold;
  /** Wrist and hand, as a right one would have them. For a left one the part is seen in the mirror. */
  readonly at: Vector3;
  readonly turned: Quaternion;
  readonly lean: Vector3;
  readonly elbow: number;
  readonly cost: number;
}

/** What a hand asks of a thing it wants to take: how thick it is somewhere, and which way it runs there. */
export interface Solid {
  readonly slot: SlotId;
  /** Points of its skin, where it is now. */
  readonly points: readonly Vector3[];
  /** Metres from outside to its skin along a way, or null. */
  meets(from: Vector3, way: Vector3, most: number): number | null;
}

const LEANS = [[0.1, 0, 0], [0.15, 0.12, 0.12], [0.2, 0.05, 0.24], [0.1, 0.3, 0], [0.15, 0.3, 0.12], [0.2, 0.3, 0.3], [0.1, 0.2, 0.38]] as const;
const ELBOWS = [-60, -25, 10, 45];
const [ASKED, TURNS] = [28, 16];
const COSTS = { fist: 1.4, sleeve: 0.9, twist: 0.5, under: 1.6, high: 0.015 } as const;
/** The way two finger tips close, and the way a wire runs between them, as the hand has it. */
const CLOSES = new Vector3(...GRIPS.nut.aim).normalize();
/** Knuckles, finger joints and the heel of a right hand, seen from its wrist. */
const BONES = [[0, 0, 0], [-0.034, -0.012, -0.085], [0.034, -0.016, -0.08]].map((at) => new Vector3(...(at as [number, number, number])));

/** Which ways a part goes near a point: where it is longest, and where it is thinnest. */
function runsAt({ points }: Pick<Solid, 'points'>, at: Vector3, within: number): { along: Vector3; thin: Vector3; flat: number } {
  const near = points.filter((point) => point.distanceTo(at) < within);
  if (near.length < 6) return { along: new Vector3(0, 1, 0), thin: AHEAD.clone(), flat: 1 };
  const middle = near.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(near.length);
  const m = [0, 0, 0, 0, 0, 0];
  for (const point of near) {
    const [x, y, z] = [point.x - middle.x, point.y - middle.y, point.z - middle.z];
    [x * x, x * y, x * z, y * y, y * z, z * z].forEach((v, i) => { m[i]! += v / near.length; });
  }
  const times = ({ x, y, z }: Vector3): Vector3 => new Vector3(m[0]! * x + m[1]! * y + m[2]! * z, m[1]! * x + m[3]! * y + m[4]! * z, m[2]! * x + m[4]! * y + m[5]! * z);
  // The longest way of a heap comes out when it is asked for often enough; the thinnest is what the other two leave.
  const longest = (but: Vector3 | null): Vector3 => {
    let v = new Vector3(0.53, 0.61, 0.59);
    for (let i = 0; i < 24; i++) {
      if (but !== null) v.addScaledVector(but, -v.dot(but));
      v = times(v);
      if (v.lengthSq() < 1e-24) return new Vector3(0.6, 0.64, 0.48).cross(but ?? UP).normalize();
      v.normalize();
    }
    return v;
  };
  const along = longest(null);
  const wide = longest(along);
  const thin = along.clone().cross(wide).normalize();
  const spread = (way: Vector3) => Math.sqrt(Math.max(1e-12, times(way).dot(way)));
  return { along, thin, flat: spread(wide) / spread(thin) };
}
const UP = new Vector3(0, 1, 0);

/** How thick it is there, and where its middle is. Null where it is hollow or not there at all. */
function thickAt(solid: Solid, at: Vector3, way: Vector3, most: number): { middle: Vector3; thick: number } | null {
  const [one, other] = [way, way.clone().negate()].map((from) => solid.meets(at.clone().addScaledVector(from, most), from.clone().negate(), most * 2));
  if (one === null || other === null || one === undefined || other === undefined) return null;
  const [a, b] = [most - one, other - most];
  return { middle: at.clone().addScaledVector(way, (a + b) / 2), thick: Math.max(0.0005, a - b) };
}

/** A place for the hand and all it takes to get there, before anybody has asked for metal. */
interface Try {
  readonly way: Way;
  readonly thick: number;
  /** Where `part` of the hand goes, and how the hand is turned there. */
  readonly at: Vector3;
  readonly part: Vector3;
  readonly turned: Quaternion;
  readonly extra: number;
}

const frame = (a: Vector3, b: Vector3): Quaternion => {
  const x = a.clone().normalize();
  const y = b.clone().addScaledVector(x, -b.dot(x)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
};
/** Turns a hand so that `own` of it points along `to`, and by `angle` about that. */
const turnedTo = (own: Vector3, to: Vector3, angle: number): Quaternion => {
  const side = Math.abs(to.y) > 0.9 ? new Vector3(0, 0, 1) : UP;
  const inner = Math.abs(own.y) > 0.9 ? new Vector3(0, 0, 1) : UP;
  return new Quaternion().setFromAxisAngle(to, angle).multiply(frame(to, side)).multiply(frame(own, inner).invert());
};

/** Every way that hand could go about it there. All of it is that of a right hand; a left one has everything in the mirror. */
function* tries(solid: Solid, way: Way, at: Vector3): Search<Try[]> {
  const found: Try[] = [];
  const turn = (i: number) => (i / TURNS) * Math.PI * 2;
  if (way === 'over') {
    // Down on it, from straight above or a little from where one stands.
    for (const back of [UP, UP.clone().addScaledVector(AHEAD, -0.45), UP.clone().addScaledVector(AHEAD, -0.9), UP.clone().addScaledVector(RIGHT, 0.5)]) {
      yield;
      back.normalize();
      const far = solid.meets(at.clone().addScaledVector(back, 0.3), back.clone().negate(), 0.6);
      if (far === null) continue;
      const top = at.clone().addScaledVector(back, 0.3 - far);
      for (let i = 0; i < TURNS; i++) {
        const turned = turnedTo(new Vector3(0, 1, 0), back, turn(i));
        const fingers = new Vector3(0, 0, -1).applyQuaternion(turned);
        const wide = thickAt(solid, top.clone().addScaledVector(back, -0.022), fingers, 0.14);
        if (wide === null) continue;
        const middle = wide.middle.addScaledVector(back, 0.022);
        found.push({ way, thick: wide.thick, at: middle, part: PALM, turned, extra: Math.max(0, wide.thick - 0.1) * 40 + Math.max(0, 0.03 - wide.thick) * 60 + Math.max(0, middle.distanceTo(top) - 0.03) * 20 });
      }
    }
    return found;
  }
  const { along, thin, flat } = runsAt(solid, at, way === 'tube' ? 0.045 : 0.022);
  yield;
  if (way === 'tube') {
    const across = along.clone().cross(AHEAD).normalize();
    const { middle, thick } = thickAt(solid, at, across, 0.06) ?? { middle: at, thick: 0.03 };
    const deep = thickAt(solid, middle, along.clone().cross(across), 0.06);
    const part = TUBE.at.clone().addScaledVector(TUBE.out, thick / 2);
    for (const axis of [along, along.clone().negate()]) for (let i = 0; i < TURNS; i++) {
      found.push({ way, thick, at: deep?.middle ?? middle, part, turned: turnedTo(HANDLE, axis, turn(i)), extra: 0 });
    }
    return found;
  }
  // A plate is taken by its faces. A wire has no face: from wherever that is easiest.
  const faces = flat > 1.6 ? [thin] : Array.from({ length: 4 }, (_, i) => thin.clone().applyAxisAngle(along, (i * Math.PI) / 4));
  for (const face of faces) {
    yield;
    const { middle, thick } = thickAt(solid, at, face, 0.05) ?? { middle: at, thick: 0.004 };
    for (const axis of [face, face.clone().negate()]) for (let i = 0; i < TURNS; i++) {
      found.push({ way, thick, at: middle, part: PINCH, turned: turnedTo(CLOSES, axis, turn(i)), extra: Math.max(0, thick - 0.03) * 60 });
    }
  }
  return found;
}

const mirrored = (at: Vector3): Vector3 => at.clone().applyMatrix4(MIRROR);
const mirroredWay = (way: Vector3): Vector3 => way.clone().transformDirection(MIRROR);

/** The same thing as a left hand sees it, which is a right one in the mirror. */
function inMirror(solid: Solid): Solid {
  return { slot: solid.slot, points: solid.points.map(mirrored), meets: (from, way, most) => solid.meets(mirrored(from), mirroredWay(way), most) };
}

/**
 * The best way for one hand to take a part at a point. `moved`: where the part is, for what is kept is seen
 * from there. `metal`: all that is in the way, without the part itself.
 */
export function* takeAt(solid: Solid, way: Way, point: Vector3, side: Side, moved: Matrix4, metal: Pick<Metal, 'crosses'>): Search<Taking | null> {
  const left = side === 'left';
  const own = left ? inMirror(solid) : solid;
  const at = left ? mirrored(point) : point;
  const list = yield* tries(own, way, at);
  const pose = armPose();
  const eye = new Vector3(...STAND.at);
  const asked: { cost: number; one: Try; lean: readonly [number, number, number]; elbow: number }[] = [];
  const reach = ({ at, part, turned }: Try, lean: readonly [number, number, number], elbow: number) => {
    const shoulder = leanBy(lean, new Vector3()).add(eye).addScaledVector(RIGHT, 0.2).setY(eye.y - 0.26 + lean[1]).addScaledVector(DEEP, -0.03);
    reachBare(part.clone().applyQuaternion(turned).negate().add(at), turned, shoulder, elbowTo(elbow), pose);
  };
  const far = at.distanceTo(eye);
  for (const [k, one] of list.entries()) {
    if (k % 12 === 0) yield;
    // A forearm that goes off away from its owner belongs to somebody else.
    const fore = new Vector3(0, 0, 1).applyQuaternion(one.turned);
    if (fore.dot(eye.clone().addScaledVector(RIGHT, 0.2).setY(eye.y - 0.2).sub(one.at).normalize()) < 0.15) continue;
    for (const lean of LEANS) {
      if (lean[2] > 0.3 && far < 0.85) continue;
      for (const elbow of ELBOWS) {
        reach(one, lean, elbow);
        const end = seen(pose.shoulder);
        if (end.deep > 0.02 && Math.abs(end.x) < 1.2 && Math.abs(end.y) < 1.2) continue;
        const bend = wristBend(pose);
        const strain = Math.max(0, Math.abs(bend.up) - 0.5) * 2 + Math.max(0, Math.abs(bend.side) - 0.3) * 3 + (Math.abs(bend.up) + Math.abs(bend.side)) * COSTS.twist;
        // From below only where there is no other way.
        const under = Math.max(0, -new Vector3(0, 1, 0).applyQuaternion(one.turned).y) * COSTS.under;
        asked.push({ cost: one.extra + strain + under + leaves(pose.wrist, pose.elbow, pose.shoulder) + (lean[1] + lean[2]) * 0.6 + Math.max(0, elbow - 40) * COSTS.high, one, lean, elbow });
      }
    }
  }
  asked.sort((a, b) => a.cost - b.cost);
  let best: { cost: number; one: Try; lean: readonly [number, number, number]; elbow: number } | null = null;
  const real = (joint: Vector3) => (left ? mirrored(joint) : joint.clone());
  for (const { cost, one, lean, elbow } of asked.slice(0, ASKED)) {
    if (best !== null && cost >= best.cost) break;
    yield;
    reach(one, lean, elbow);
    const bones = BONES.map((joint) => real(joint.clone().applyQuaternion(pose.hand).add(pose.wrist)));
    const fist = [[0, 1], [0, 2], [1, 2]].filter(([a, b]) => metal.crosses(bones[a!]!, bones[b!]!)).length;
    const sleeve = sleeveIn(metal as Metal, real(pose.wrist), real(pose.elbow), real(pose.shoulder));
    const all = cost + fist * COSTS.fist + sleeve * COSTS.sleeve;
    if (best === null || all < best.cost) best = { cost: all, one, lean, elbow };
  }
  if (best === null) return null;
  const { one, lean, elbow, cost } = best;
  reach(one, lean, elbow);
  // Seen from the part, in the mirror for a left hand.
  const home = left ? inTheMirror(moved) : moved;
  const inside = home.clone().invert();
  const turn = new Quaternion().setFromRotationMatrix(inside);
  return {
    side, way, hold: roundIt(way, one.thick), cost, elbow, lean: leanBy(lean, new Vector3()),
    at: pose.wrist.clone().applyMatrix4(inside), turned: turn.multiply(one.turned),
  };
}

/** Where a thing is and how it is turned, as one has it who only knows right hands. The turn stays a turn. */
export function inTheMirror(moved: Matrix4): Matrix4 {
  return MIRROR.clone().multiply(moved).multiply(FLIP);
}
const FLIP = new Matrix4().makeScale(-1, 1, 1);
