/**
 * One hand on its way. It is always going somewhere: to the goal of the present step, which may move, in so many seconds.
 * A new step begins from where the hand is and with the speed it has, at any moment, so nothing ever jumps. Everything is
 * worked out as the eye sees it, and the left hand as if it were a right one.
 */
import { Quaternion, Vector3, type Matrix4, type PerspectiveCamera } from 'three';
import { socketOf, type Socket } from './grip';
import type { Side } from './pack';
import type { Rig } from './rig';
import { SHAPES, SHAPE_SIZE, type Shape } from './shape';

/** Where a hand should be. Directions and places are those of the world, or of the eye if `isSeen`. */
export interface Goal {
  isSeen: boolean;
  /** The part of the hand that goes there. */
  socket: Socket;
  at: Vector3;
  /** Where straight fingers would point. */
  fingers: Vector3;
  /** Where the palm looks. */
  palm: Vector3;
  shape: Shape;
  /**
   * 1 for a hand among the things of the world. A little less draws it nearer to the eye by this factor, and smaller by
   * the same: it looks the same, but nothing in front of the thing it touches hides it.
   */
  depth: number;
  /** It lies on something that is in both hands: then it is never too far away, and the arm is where it is drawn. */
  isHeld: boolean;
  /** Where the thing is that the hand has there, always at the same spot of it. */
  on: Matrix4 | null;
  /** How far the elbow may be above the hand, as a sine. Nobody lifts it to hold something, but one reaches into a carton from above. */
  rise: number;
}

export interface Step {
  /** Fills in the goal, `seconds` after the step began. Called more than once for a picture, so it only looks. */
  aim(goal: Goal, seconds: number): void;
  /** Seconds until the hand is there. Afterwards it stays with the goal. */
  takes: number;
  /** Seconds until the fingers are as the goal has them; as long as the way unless given. */
  shapes?: number;
  /** Seconds until the next step; without it this one lasts. */
  lasts?: number;
  /** A bow on the way, in metres: up, and away from the other hand. */
  bow?: readonly [up: number, out: number];
  /** It meets something hard at the end of its way: it is quickest there and stops at once. */
  hits?: boolean;
  /** The hand still has the thing that it goes to: it stays with it, wherever that is in the next picture. */
  keeps?: boolean;
  /** In the picture in which the step begins. */
  begins?(): void;
}

export interface Limb {
  readonly side: Side;
  /** As the eye sees it, mirrored for the left one. */
  readonly wrist: Vector3;
  readonly hand: Quaternion;
  readonly shape: Shape;
  readonly depth: number;
  /** 1 while the arm goes over things that are nearer than the hand, so that it is not drawn inside of them. */
  readonly over: number;
  readonly rise: number;
  /** How long it has been where its last step goes to. */
  readonly rested: number;
  /** Leaves what it does. The last of the steps lasts. */
  go(steps: readonly Step[]): void;
  /** `eye` has its matrix already. */
  frame(eye: PerspectiveCamera, dt: number): void;
  /** Is at once where it is going to. */
  settle(): void;
}

/** The rest of a way after this share of the time: quick to set off, soft to arrive. */
const left = (u: number) => (1 - u) ** 3 * (1 + 3 * u);
/** What remains of the speed it had. */
const swung = (u: number) => u * (1 - u) ** 3;
/** The same for a hand that hits. */
const leftOfHit = (u: number) => 1 - u * u * (1.6 - 0.6 * u);
const swungOfHit = (u: number) => u * (1 - u) ** 2;
const bowed = (u: number) => 16 * u * u * (1 - u) * (1 - u);
/** How quickly all of these change. */
const leftRate = (u: number) => -12 * u * (1 - u) ** 2;
const swungRate = (u: number) => (1 - u) ** 2 * (1 - 4 * u);
const leftOfHitRate = (u: number) => -u * (3.2 - 1.8 * u);
const swungOfHitRate = (u: number) => (1 - u) * (1 - 3 * u);
const bowedRate = (u: number) => 32 * u * (1 - u) * (1 - 2 * u);
/** Elbows hang, as a rule. */
const LOW = -0.12;
/** Seconds over which the speed of a moving goal is measured. */
const GLIMPSE = 1 / 240;
/** What is carried on of the speed of something that moves by itself: metres and radians per second. */
const CARRIED = { far: 1.6, wide: 7 };
/**
 * Metres from the eye. What is further away than an arm is long, the hand touches where it is seen: it goes there along
 * the line of sight, but no further than the second number.
 */
const REACH = { free: 0.8, most: 0.98 };

function reachTo(far: number): number {
  const { free, most } = REACH;
  return far <= free ? far : free + (most - free) * (1 - Math.exp((free - far) / (most - free)));
}

/** Where the hand touches something that is there in the world. */
export function touchOf({ position }: PerspectiveCamera, at: Vector3, into: Vector3): Vector3 {
  const far = into.subVectors(at, position).length();
  return into.multiplyScalar(reachTo(far) / Math.max(far, 1e-6)).add(position);
}

const axes = { x: new Vector3(), y: new Vector3(), z: new Vector3() };
const [turning, turned, inverse, size] = [new Quaternion(), new Quaternion(), new Quaternion(), new Vector3()];

/** The turn as an axis times an angle. */
function logOf({ x, y, z, w }: Quaternion, into: Vector3): Vector3 {
  const sign = w < 0 ? -1 : 1;
  const sine = Math.hypot(x, y, z);
  const factor = sine < 1e-9 ? 2 : (2 * Math.atan2(sine, w * sign)) / sine;
  return into.set(x, y, z).multiplyScalar(factor * sign);
}

function turnOf(vector: Vector3, factor: number, into: Quaternion): Quaternion {
  const angle = vector.length() * factor;
  if (Math.abs(angle) < 1e-9) return into.identity();
  const sine = Math.sin(angle / 2) / vector.length();
  return into.set(vector.x * sine, vector.y * sine, vector.z * sine, Math.cos(angle / 2));
}

interface Place {
  wrist: Vector3;
  hand: Quaternion;
  shape: Shape;
  depth: number;
  over: number;
  rise: number;
}
const createPlace = (): Place => ({ wrist: new Vector3(), hand: new Quaternion(), shape: SHAPES.loose.slice(), depth: 1, over: 1, rise: LOW });

/** Per second. */
interface Speeds {
  wrist: Vector3;
  turn: Vector3;
  shape: Float64Array;
}
const createSpeeds = (): Speeds => ({ wrist: new Vector3(), turn: new Vector3(), shape: new Float64Array(SHAPE_SIZE) });

/** What a goal belongs to: the eye, the world, or the thing in both hands. All of them move by themselves. */
type Belongs = 'eye' | 'world' | 'held';

export function createLimb(side: Side, rig: Rig): Limb {
  const now = createPlace();
  /** Where the goal is, and where it will be a moment later. */
  const [there, soon] = [createPlace(), createPlace()];
  const goal: Goal = { isSeen: false, socket: 'wrist', at: new Vector3(), fingers: new Vector3(0, 0, -1), palm: new Vector3(0, -1, 0), shape: SHAPES.loose, depth: 1, isHeld: false, on: null, rise: LOW };
  /** What lay between hand and goal when the step began, and the speeds of the hand against it. */
  const away = { wrist: new Vector3(), turn: new Vector3(), shape: new Float64Array(SHAPE_SIZE), depth: 0, over: 0, rise: 0 };
  const speed = createSpeeds();
  /**
   * How fast the hand is right now, against what its goal belongs to. Worked out and not measured from picture to picture:
   * in a long picture a hand comes from far away and is at rest at the end of it.
   */
  const moves = createSpeeds();
  /** How fast the goal itself has moved since the last picture, as the eye sees it, and how fast the world has because the eye moves. */
  const [drift, turns] = [{ wrist: new Vector3(), turn: new Vector3() }, { wrist: new Vector3(), turn: new Vector3() }];
  const before = { eye: new Vector3(), look: new Quaternion(), isKnown: false };
  /** What the hand has been on in the last picture, and how fast its goal goes there. */
  const [held, along] = [{ at: new Vector3(), turn: new Quaternion(), is: false }, { wrist: new Vector3(), turn: new Vector3() }];
  let belongs: Belongs = 'eye';
  const last = createPlace();
  const [v, socket] = [new Vector3(), new Vector3()];
  let steps: Step[] = [];
  let passed = 0;
  let isNew = false;
  let hasHit = false;
  let rested = 0;

  function look(step: Step, seconds: number, eye: PerspectiveCamera, into: Place): void {
    Object.assign(goal, { isSeen: false, isHeld: false, on: null, socket: 'wrist', depth: 1, shape: SHAPES.loose, rise: LOW });
    step.aim(goal, seconds);
    const { at, fingers, palm } = goal;
    if (!goal.isSeen) {
      inverse.copy(eye.quaternion).invert();
      at.sub(eye.position).applyQuaternion(inverse);
      fingers.applyQuaternion(inverse);
      palm.applyQuaternion(inverse);
    }
    if (side === 'left') for (const one of [at, fingers, palm]) one.x *= -1;
    const { x, y, z } = axes;
    z.copy(fingers).negate().normalize();
    y.copy(palm).negate().addScaledVector(z, palm.dot(z)).normalize();
    x.crossVectors(y, z);
    turnFromAxes(x, y, z, into.hand);
    if (into.shape !== goal.shape) into.shape.set(goal.shape);
    if (!goal.isSeen && !goal.isHeld) {
      const far = at.length();
      at.multiplyScalar(reachTo(far) / Math.max(far, 1e-6));
    }
    into.wrist.copy(at).sub(socketOf(rig, goal.socket, goal.shape, socket).applyQuaternion(into.hand));
    into.depth = goal.depth;
    into.over = goal.isHeld ? 0 : 1;
    into.rise = goal.rise;
  }

  const whereBelongs = (): Belongs => (goal.isHeld ? 'held' : goal.isSeen ? 'eye' : 'world');

  /** From where the hand was in the last picture to the same spot of the thing where that is now. */
  function goAlong(on: Matrix4, eye: PerspectiveCamera): void {
    mirror(v.copy(now.wrist), turned.copy(now.hand));
    v.applyQuaternion(before.look).add(before.eye).sub(held.at).applyQuaternion(turning.copy(held.turn).invert());
    turned.premultiply(before.look).premultiply(turning);
    on.decompose(held.at, held.turn, size);
    v.applyQuaternion(held.turn).add(held.at).sub(eye.position).applyQuaternion(inverse.copy(eye.quaternion).invert());
    turned.premultiply(held.turn).premultiply(inverse);
    mirror(v, turned);
    now.wrist.copy(v);
    now.hand.copy(turned);
  }

  function mirror(at: Vector3, turn: Quaternion): void {
    if (side !== 'left') return;
    at.x *= -1;
    turn.set(turn.x, -turn.y, -turn.z, turn.w);
  }

  /** From here on the difference to the new goal melts away. `isLate`: the hand is where it was in the last picture. */
  function setOff(step: Step, eye: PerspectiveCamera, isLate: boolean): void {
    look(step, 0, eye, there);
    const isWithIt = step.keeps && isLate && held.is && before.isKnown && goal.on !== null;
    if (isWithIt && goal.on) goAlong(goal.on, eye);
    look(step, GLIMPSE, eye, soon);
    away.wrist.subVectors(now.wrist, there.wrist);
    logOf(turning.copy(there.hand).invert().premultiply(now.hand), away.turn);
    away.depth = now.depth - there.depth;
    away.over = now.over - there.over;
    away.rise = now.rise - there.rise;
    const next = whereBelongs();
    speed.wrist.copy(moves.wrist);
    speed.turn.copy(moves.turn);
    // From the carton to the carton it does not matter how that moves.
    if (next !== 'held' || belongs !== 'held') {
      speed.wrist.add(drift.wrist);
      speed.turn.add(drift.turn);
      if (next === 'world') {
        speed.wrist.sub(turns.wrist);
        speed.turn.sub(turns.turn);
      }
    }
    for (const one of [drift.wrist, drift.turn]) one.set(0, 0, 0);
    belongs = next;
    if (hasHit) for (const one of [speed.wrist, speed.turn]) one.set(0, 0, 0);
    if (isWithIt) {
      speed.wrist.sub(along.wrist);
      speed.turn.sub(along.turn);
    } else {
      speed.wrist.addScaledVector(v.subVectors(soon.wrist, there.wrist), -1 / GLIMPSE);
      speed.turn.addScaledVector(logOf(turning.copy(there.hand).invert().premultiply(soon.hand), v), -1 / GLIMPSE);
    }
    for (let i = 0; i < SHAPE_SIZE; i++) {
      away.shape[i] = (now.shape[i] as number) - (there.shape[i] as number);
      speed.shape[i] = (moves.shape[i] as number) - ((soon.shape[i] as number) - (there.shape[i] as number)) / GLIMPSE;
    }
    hasHit = false;
    isNew = false;
    step.begins?.();
  }

  /** Steps that take no time are none. */
  function nextStep(): Step {
    while (steps.length > 1 && steps[0]?.lasts === 0) steps.shift()?.begins?.();
    return steps[0] as Step;
  }

  function moveOn(step: Step, eye: PerspectiveCamera): void {
    look(step, passed, eye, there);
    held.is = goal.on !== null;
    goal.on?.decompose(held.at, held.turn, size);
    const { takes, shapes = takes, bow, hits } = step;
    const u = takes > 0 ? Math.min(1, passed / takes) : 1;
    const [far, fast] = hits ? [leftOfHit(u), swungOfHit(u) * takes] : [left(u), swung(u) * takes];
    now.wrist.copy(there.wrist).addScaledVector(away.wrist, far).addScaledVector(speed.wrist, fast);
    if (bow && u < 1) now.wrist.add(v.set(bow[1], bow[0], 0).multiplyScalar(bowed(u)));
    v.copy(away.turn).multiplyScalar(far).addScaledVector(speed.turn, fast);
    now.hand.copy(turnOf(v, 1, turning)).multiply(there.hand).normalize();
    now.depth = there.depth + away.depth * far;
    now.over = there.over + away.over * far;
    now.rise = there.rise + away.rise * far;
    const f = shapes > 0 ? Math.min(1, passed / shapes) : 1;
    const [open, quick] = [left(f), swung(f) * shapes];
    for (let i = 0; i < SHAPE_SIZE; i++) now.shape[i] = (there.shape[i] as number) + (away.shape[i] as number) * open + (speed.shape[i] as number) * quick;
    rested = u === 1 && f === 1 && steps.length === 1 ? rested : 0;
  }

  /** The speeds at the moment that `moveOn` has just worked out. */
  function tellSpeeds(step: Step, eye: PerspectiveCamera): void {
    const { takes, shapes = takes, bow, hits } = step;
    look(step, passed + GLIMPSE, eye, soon);
    moves.wrist.subVectors(soon.wrist, there.wrist).divideScalar(GLIMPSE);
    logOf(turning.copy(there.hand).invert().premultiply(soon.hand), moves.turn).divideScalar(GLIMPSE);
    along.wrist.copy(moves.wrist);
    along.turn.copy(moves.turn);
    for (let i = 0; i < SHAPE_SIZE; i++) moves.shape[i] = ((soon.shape[i] as number) - (there.shape[i] as number)) / GLIMPSE;
    // A hand that hits is quickest at the end.
    const u = passed / takes;
    if (takes > 0 && (hits ? u <= 1 : u < 1)) {
      const [far, fast] = hits ? [leftOfHitRate(u) / takes, swungOfHitRate(u)] : [leftRate(u) / takes, swungRate(u)];
      moves.wrist.addScaledVector(away.wrist, far).addScaledVector(speed.wrist, fast);
      moves.turn.addScaledVector(away.turn, far).addScaledVector(speed.turn, fast);
      if (bow) moves.wrist.add(v.set(bow[1], bow[0], 0).multiplyScalar(bowedRate(u) / takes));
    }
    const f = passed / shapes;
    if (shapes > 0 && f < 1) {
      const [open, quick] = [leftRate(f) / shapes, swungRate(f)];
      for (let i = 0; i < SHAPE_SIZE; i++) moves.shape[i] = (moves.shape[i] as number) + (away.shape[i] as number) * open + (speed.shape[i] as number) * quick;
    }
  }

  /** What the goal has moved since the last picture, apart from what it does with its time. */
  function tellDrift(step: Step, eye: PerspectiveCamera, dt: number): void {
    look(step, Math.max(0, passed - dt), eye, soon);
    drift.wrist.subVectors(soon.wrist, last.wrist).divideScalar(dt).clampLength(0, CARRIED.far);
    logOf(turning.copy(last.hand).invert().premultiply(soon.hand), drift.turn).divideScalar(dt).clampLength(0, CARRIED.wide);
  }

  /** Where something that stands still in the world, and was at the hand in the last picture, is seen now. */
  function tellTurns(eye: PerspectiveCamera, dt: number): void {
    inverse.copy(eye.quaternion).invert();
    turning.copy(inverse).multiply(before.look);
    mirror(v.copy(now.wrist), turned);
    v.applyQuaternion(before.look).add(before.eye).sub(eye.position).applyQuaternion(inverse);
    mirror(v, turning);
    turns.wrist.subVectors(v, now.wrist).divideScalar(dt).clampLength(0, CARRIED.far);
    logOf(turning, turns.turn).divideScalar(dt).clampLength(0, CARRIED.wide);
  }

  return {
    side,
    get wrist() { return now.wrist; },
    get hand() { return now.hand; },
    get shape() { return now.shape; },
    get depth() { return now.depth; },
    get over() { return now.over; },
    get rise() { return now.rise; },
    get rested() { return rested; },
    go(next) {
      steps = [...next];
      passed = 0;
      isNew = true;
      rested = 0;
    },
    settle() {
      passed = 1e6;
      const step = steps.at(-1);
      steps = step ? [step] : [];
      isNew = false;
      for (const one of [moves.wrist, moves.turn, drift.wrist, drift.turn, along.wrist, along.turn]) one.set(0, 0, 0);
      moves.shape.fill(0);
      before.isKnown = false;
    },
    frame(eye, dt) {
      if (steps.length === 0) return;
      let step = isNew ? nextStep() : (steps[0] as Step);
      // Where the goal was in the last picture, if it is still the same one.
      let isSame = !isNew && before.isKnown;
      if (dt > 0 && before.isKnown) tellTurns(eye, dt);
      last.wrist.copy(there.wrist);
      last.hand.copy(there.hand);
      if (isNew) setOff(step, eye, true);
      passed += dt;
      rested += dt;
      while (step.lasts !== undefined && passed >= step.lasts && steps.length > 1) {
        const over = passed - step.lasts;
        // As it was at the very moment, so that the length of a picture makes no difference.
        passed = step.lasts;
        moveOn(step, eye);
        tellSpeeds(step, eye);
        isSame = false;
        if (step.hits) hasHit = true;
        steps.shift();
        step = nextStep();
        passed = 0;
        setOff(step, eye, false);
        passed = over;
      }
      moveOn(step, eye);
      if (dt <= 0) return;
      tellSpeeds(step, eye);
      if (isSame) tellDrift(step, eye, dt);
      before.eye.copy(eye.position);
      before.look.copy(eye.quaternion);
      before.isKnown = true;
    },
  };
}

function turnFromAxes(x: Vector3, y: Vector3, z: Vector3, into: Quaternion): Quaternion {
  // The columns of a matrix, turned into a quaternion without making the matrix.
  const [a, b, c] = [x.x, y.y, z.z];
  const trace = a + b + c;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    return into.set((y.z - z.y) * s, (z.x - x.z) * s, (x.y - y.x) * s, 0.25 / s);
  }
  if (a > b && a > c) {
    const s = 2 * Math.sqrt(1 + a - b - c);
    return into.set(0.25 * s, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s);
  }
  if (b > c) {
    const s = 2 * Math.sqrt(1 + b - a - c);
    return into.set((y.x + x.y) / s, 0.25 * s, (z.y + y.z) / s, (z.x - x.z) / s);
  }
  const s = 2 * Math.sqrt(1 + c - a - b);
  return into.set((z.x + x.z) / s, (z.y + y.z) / s, 0.25 * s, (x.y - y.x) / s);
}
