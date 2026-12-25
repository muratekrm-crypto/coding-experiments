/**
 * How a hand gets a spanner onto a bolt nobody has thought of: which way the handle points, how its owner
 * leans in and where the elbow goes. The rule is the one the first six bolts were set by, by hand and by eye:
 * handle, fist and sleeve stay out of the metal, the wrist is straight, the arm comes from its own side, and
 * the hand doesn't cover the bolt it works on.
 *
 * Asked once for a bolt, and again when something near it has come off: what is in the way changes.
 */
import { Quaternion, Vector3 } from 'three';
import { armPose, elbowTo, reachWith, rollAt, wristBend } from '../arm.ts';
import type { ArmPose } from '../arm.ts';
import { alongAt, leanBy } from '../bay.ts';
import type { Grip } from '../bay.ts';
import { MIRROR } from '../limb.ts';
import type { Side } from '../limb.ts';
import { gazed } from '../craning.ts';
import { leaves, seen, sleeveIn } from '../reach.ts';
import { FINGERS, LONG, PINCH, TUBE, gripOf, levers, ringOf, sizeOf } from '../spanner.ts';
import { DEEP, RIGHT, STAND } from '../stand.ts';
import type { Metal } from '../tris.ts';

export interface Found {
  readonly grip: Grip;
  /** How bad it is. Around nought nobody would do it otherwise. */
  readonly cost: number;
  /** Lines of handle, fist and sleeve that go through metal at three places of the arc. */
  readonly through: number;
}

/** Degrees between two handles that are looked at, and how far a stroke goes at most and at least. */
const [STEP, STROKE, LEAST] = [10, 50, 20];
const LEANS = [[0.1, 0, 0], [0.15, 0.1, 0.12], [0.2, 0, 0.24], [0.1, 0.3, 0], [0.15, 0.3, 0.12], [0.2, 0.3, 0.24], [0.2, 0.1, -0.1], [-0.1, 0.35, -0.1]] as const;
/** From this far on somebody leans over with everything they have. */
const DEEP_LEANS = { from: 1.02, leans: [[0.1, 0.1, 0.36], [0.2, 0.2, 0.36], [0.05, 0.3, 0.42]] } as const;
const ELBOWS = [-60, -30, 0, 35, 65];
/** So many of the best ones are asked whether they go through metal. */
const ASKED = 26;
/** What each line in the metal costs, and all the rest. From `bad` on a tube is tried, which costs a little itself: it has to be put on first. */
const COSTS = { bad: 2.5, tube: 0.5, handle: 5, fist: 1.6, sleeve: 1.1, covers: 3, short: 1.4, high: 0.015, across: 3.5 } as const;
/** So far beyond the middle of the picture, as share of half its width, an arm may go before it is the other one's work. */
const MIDDLE = 0.08;
/** Knuckles, finger joints and the heel of a fist, as seen from the wrist of a right hand, and the lines between them that say where it is. */
const FIST = [[0, 0, 0], [-0.036, 0, -0.088], [0.036, -0.006, -0.082], [-0.034, -0.05, -0.1], [0.032, -0.055, -0.088]].map((at) => new Vector3(...(at as [number, number, number])));
const BONES = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4]] as const;

/** Where the lines run that say whether there is room round a cap, and above a screw. */
const ROOM = { cap: 0.031, pinch: 0.014, high: 0.03, shaft: 0.006, haft: 0.02, from: 0.11, to: 0.245 } as const;

/** What is turned on the spot needs room all round, whichever way the hand points: lines of six. */
function roundIt(metal: Metal, at: Vector3, out: Vector3, tool: number): number {
  const lines: [Vector3, Vector3][] = [];
  for (let i = 0; i < 3; i++) {
    const side = alongAt(out, i * 120 + 30);
    const line = (r: number, from: number, to: number) => lines.push([at.clone().addScaledVector(side, r).addScaledVector(out, from), at.clone().addScaledVector(side, r).addScaledVector(out, to)]);
    if (tool >= FINGERS) line(tool >= PINCH ? ROOM.pinch : ROOM.cap, 0, ROOM.high);
    else {
      line(ROOM.shaft, 0.004, ROOM.from);
      line(ROOM.haft, ROOM.from, ROOM.to);
    }
  }
  return lines.filter(([a, b]) => metal.crosses(a, b)).length;
}

/** How far the handle and what holds it would be in metal at that angle: lines of five. */
function handleIn(metal: Metal, at: Vector3, out: Vector3, degrees: number, size: number): number {
  const along = alongAt(out, degrees);
  const across = out.clone().cross(along).multiplyScalar(0.007);
  const { lever } = ringOf(size);
  const scale = Math.sqrt(sizeOf(size) / 13);
  if (size > LONG) at = at.clone().addScaledVector(out, TUBE);
  const point = (far: number, high: number) => at.clone().addScaledVector(along, far).addScaledVector(out, high);
  const [neck, bent, end] = [point(0.018 * scale, 0.004), point(0.055 * scale, 0.026 * scale), point(lever + 0.06, 0.026 * scale)];
  const lines: [Vector3, Vector3][] = [[neck, bent], ...[1, -1].map((side): [Vector3, Vector3] => [bent.clone().addScaledVector(across, side), end.clone().addScaledVector(across, side)])];
  // Four fingers go under it.
  const under = 0.026 * scale - 0.024;
  lines.push([point(lever - 0.045, under), point(lever + 0.045, under)]);
  return lines.filter(([a, b]) => metal.crosses(a, b)).length;
}

const mirror = (at: Vector3, side: Side): Vector3 => (side === 'left' ? at.applyMatrix4(MIRROR) : at);
const mirrorWay = (way: Vector3, side: Side): Vector3 => (side === 'left' ? way.transformDirection(MIRROR) : way);

/** Angles at which a handle has room, in rows: from, and how many degrees it goes on. */
function rowsOf(free: readonly boolean[]): { from: number; long: number }[] {
  const n = free.length;
  if (free.every(Boolean)) return Array.from({ length: n / 2 }, (_, i) => ({ from: i * 2 * STEP, long: STROKE }));
  const rows: { from: number; long: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (!free[i] || free[(i + n - 1) % n]) continue;
    let far = 1;
    while (free[(i + far) % n]) far++;
    const long = (far - 1) * STEP;
    if (long <= STROKE) rows.push({ from: i * STEP, long });
    else for (let from = 0; from <= long - STROKE; from += 2 * STEP) rows.push({ from: i * STEP + from, long: STROKE });
  }
  return rows;
}

interface Bolted {
  /** The middle of the ring when it sits on the head, and the way out of the thread. */
  readonly at: Vector3;
  readonly out: Vector3;
  /** Of its spanner, or the number of another tool (`spanner.ts`). One with a tube is asked for nothing else. */
  readonly tool: number;
  /** Metres the head has gone to see it, and the shoulders with it. */
  readonly by?: Vector3;
}
const NOWHERE = new Vector3();

/** Something long that stops every millisecond or so, and goes on when it is asked again. */
export type Search<T> = Generator<undefined, T, undefined>;

export function finish<T>(search: Search<T>): T {
  for (;;) {
    const { done, value } = search.next();
    if (done === true) return value;
  }
}

/** The best that a hand can do there, with a ring or, where that is bad, with a tube. Null where nothing fits on. */
export function* gripFor(bolt: Bolted, side: Side, metal: Metal): Search<Found | null> {
  const { at, out, tool: size, by } = bolt;
  const own = yield* withTool(bolt, side, metal);
  const ring = own === null || size < LONG ? own : { ...own, grip: { ...own.grip, tool: size } };
  if (size >= LONG || (ring !== null && ring.cost < COSTS.bad)) return ring;
  const wide = out.clone().cross(alongAt(out, 0)).multiplyScalar(0.007);
  const [foot, top] = [at.clone().addScaledVector(out, 0.012), at.clone().addScaledVector(out, TUBE + 0.03)];
  if ([wide, wide.clone().negate()].some((side) => metal.crosses(foot.clone().add(side), top.clone().add(side)))) return ring;
  const tube = yield* withTool({ at, out, tool: size + LONG, ...(by === undefined ? {} : { by }) }, side, metal);
  if (tube === null || (ring !== null && ring.cost < tube.cost + COSTS.tube)) return ring;
  return { ...tube, grip: { ...tube.grip, tool: size + LONG }, cost: tube.cost + COSTS.tube };
}

function* withTool({ at, out, tool: size, by = NOWHERE }: Bolted, side: Side, metal: Metal): Search<Found | null> {
  const n = 360 / STEP;
  const handles: number[] = [];
  const all = levers(size) ? null : roundIt(metal, at, out, size);
  for (let i = 0; i < n; i++) {
    handles.push(all ?? handleIn(metal, at, out, i * STEP, size));
    if (i % 6 === 5) yield;
  }
  let rows = rowsOf(handles.map((lines) => lines === 0)).filter(({ long }) => long >= LEAST);
  if (rows.length === 0) {
    const least = Math.min(...handles);
    rows = rowsOf(handles.map((lines) => lines === least)).filter(({ long }) => long >= LEAST);
    if (rows.length === 0 || least > 2) return null;
  }
  const pose = armPose();
  // In the mirror of a left hand the head goes the other way.
  const bent = mirrorWay(by.clone(), side).setLength(by.length());
  const eye = new Vector3(...STAND.at).add(bent);
  const [own, back] = [new Vector3(...STAND.at), gazed(by, at).invert()];
  const stands = (point: Vector3) => mirror(mirror(point.clone(), side).sub(own).sub(by).applyQuaternion(back).add(own), side);
  const shows = (point: Vector3) => seen(stands(point));
  const asked: { cost: number; grip: Grip }[] = [];
  const [handle, turned] = [new Vector3(), new Quaternion()];
  const reach = (degrees: number, grip: Grip, into: ArmPose, roll: number | null): number => {
    const [p, along, axis] = [mirror(at.clone(), side), mirrorWay(alongAt(out, degrees), side), mirrorWay(out.clone(), side)];
    gripOf({ ring: p, out: axis, along, size, bend: 0 }, handle, turned);
    const shoulder = leanBy(grip.lean, new Vector3()).add(eye).addScaledVector(RIGHT, 0.2).setY(eye.y - 0.26 + grip.lean[1]).addScaledVector(DEEP, -0.03);
    const how = roll ?? rollAt(handle, turned, shoulder, elbowTo(grip.elbow));
    reachWith(handle, turned, how, shoulder, elbowTo(grip.elbow), into);
    return how;
  };
  const looks = () => leaves(stands(pose.wrist), stands(pose.elbow), stands(pose.shoulder));
  const leans = at.distanceTo(eye) > DEEP_LEANS.from ? [...LEANS, ...DEEP_LEANS.leans] : LEANS;
  for (const { from, long } of rows) for (const lean of leans) for (const elbow of ELBOWS) {
    if (elbow === ELBOWS[0]) yield;
    const arc = turns(from, long);
    const grip: Grip = { arc, lean, elbow };
    reach((arc[0] + arc[1]) / 2, grip, pose, null);
    const end = shows(pose.shoulder);
    if (end.deep > 0.02 && Math.abs(end.x) < 1.2 && Math.abs(end.y) < 1.2) continue;
    const bend = wristBend(pose);
    const strain = Math.max(0, Math.abs(bend.up) - 0.4) * 2 + Math.max(0, Math.abs(bend.side) - 0.25) * 3 + (Math.abs(bend.up) + Math.abs(bend.side)) * 0.3;
    const cost = strain + looks() + (Math.abs(lean[1]) + Math.abs(lean[2])) * 0.6
      + Math.max(0, elbow - 40) * COSTS.high + covers(pose, mirror(at.clone(), side), eye) + (1 - long / STROKE) * COSTS.short + Math.max(0, -MIDDLE - shows(pose.wrist).x) * COSTS.across;
    asked.push({ cost, grip });
  }
  asked.sort((a, b) => a.cost - b.cost);
  let best: Found | null = null;
  for (const { cost, grip } of asked.slice(0, ASKED)) {
    if (best !== null && cost >= best.cost) break;
    yield;
    const { arc } = grip;
    const roll = reach((arc[0] + arc[1]) / 2, grip, pose, null);
    let [all, through] = [cost, 0];
    for (const share of [0.5, 0, 1]) {
      const degrees = arc[0] + (arc[1] - arc[0]) * share;
      reach(degrees, grip, pose, roll);
      const bones = FIST.map((joint) => mirror(joint.clone().applyQuaternion(pose.hand).add(pose.wrist), side));
      const fist = BONES.filter(([a, b]) => metal.crosses(bones[a]!, bones[b]!)).length;
      const sleeve = sleeveIn(metal, ...([pose.wrist, pose.elbow, pose.shoulder].map((joint) => mirror(joint.clone(), side)) as [Vector3, Vector3, Vector3]));
      const lines = handles[((Math.round(degrees / STEP) % n) + n) % n]!;
      through += fist + sleeve + lines;
      // Its middle has been asked already. At its ends only an arm from above counts.
      all += (fist * COSTS.fist + sleeve * COSTS.sleeve + lines * COSTS.handle) / 3 + (share === 0.5 ? 0 : Math.max(0, looks() - 8));
      if (best !== null && all >= best.cost) break;
    }
    if (best === null || all < best.cost) best = { grip, cost: all, through };
  }
  return best;
}

/** What a hand hides of the bolt from the eye that looks at it. */
function covers({ wrist, hand, elbow }: ArmPose, at: Vector3, eye: Vector3): number {
  const way = at.clone().sub(eye);
  const far = way.length();
  way.divideScalar(far);
  const knuckles = new Vector3(0, -0.03, -0.09).applyQuaternion(hand).add(wrist);
  let near = Infinity;
  for (const point of [knuckles, wrist, wrist.clone().lerp(elbow, 0.35), wrist.clone().lerp(elbow, 0.7)]) {
    const along = point.clone().sub(eye).dot(way);
    if (along < far - 0.03) near = Math.min(near, point.distanceTo(eye.clone().addScaledVector(way, along)));
  }
  return COSTS.covers * Math.max(0, 1 - near / 0.07);
}

/** The same arc in the turn round nought, where every other sum about handles is done. */
function turns(from: number, long: number): readonly [number, number] {
  const low = from > 270 ? from - 360 : from;
  return [low, low + long];
}
