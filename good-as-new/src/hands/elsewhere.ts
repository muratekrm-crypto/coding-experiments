/**
 * An arm somewhere else than over the engine: at the wheel, at the edge of the bonnet. All sums of
 * an arm are those of somebody who leans over the front of the car. So the place is brought to
 * them: everything is worked out as if they still stood there, and what comes out is drawn as they
 * stand now.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { aimAt } from '../world/camera/docks.ts';
import type { Dock } from '../world/camera/docks.ts';
import type { Rig } from '../world/camera/rig.ts';
import { palmAt } from './arm.ts';
import { AHEAD, RIGHT, STAND, whereverIStand } from './stand.ts';
import { clamp } from './ease.ts';
import type { Hold } from './holds.ts';
import { goal } from './job.ts';
import type { Goal } from './job.ts';
import type { Limb, Side } from './limb.ts';
import { EARLY, SINKS } from './presence.ts';

/** From where somebody does something, and what they look at. */
export type Stand = Pick<Dock, 'at' | 'to'>;

/** Something an arm does there. */
export interface Act {
  readonly side: Side;
  readonly stand: Stand;
  /** Says where the hand should be, by `arm.puts`. `false` when it is done. */
  step(dt: number, arm: Arm): boolean;
}

/** How a hand is put to something, all of it as the world counts. */
export interface Put {
  /** A new name is a new way, with its own beginning and end. */
  readonly where: string;
  readonly at: Vector3;
  /** What of the hand is there, seen from its wrist. */
  readonly part: Vector3;
  /** The way its back faces. */
  readonly back: Vector3;
  readonly hold: Hold;
  readonly closed: number;
  /** The way out of there. */
  readonly clear?: Vector3;
  /** Where the shoulder is, seen from the eye: metres to its own side, up and ahead in the picture. */
  readonly shoulder?: readonly [number, number, number];
  /** Of the time a hand takes to get there, 1 if nobody is in a hurry. */
  readonly quick?: number;
  /** Where the elbow goes, see `elbowTo`. */
  readonly elbow?: number;
}

export interface Arm {
  puts(put: Put): void;
  /** Metres the hand still has to go. */
  readonly left: number;
}

/** Out of the picture, below its own corner: to the side, up and ahead of the eye. */
const POCKET = [0.24, -0.42, 0.42] as const;
/** Where a shoulder is that doesn't lean: to its own side, up and ahead of the eye. */
const SHOULDER = [0.2, -0.18, 0.19] as const;
/** Seconds after which nobody waits for a hand any more that is on its way back there. */
const GONE = 0.7;

function from({ at, to }: Stand): Matrix4 {
  const { yaw, pitch } = aimAt(at, to);
  return new Matrix4().makeRotationFromEuler(new Euler(pitch, yaw, 0, 'YXZ')).setPosition(...at);
}

const HOME = new Matrix4();
whereverIStand(() => { HOME.copy(from(STAND)).invert(); });

class Visit implements Arm {
  /** What this does to everything that belongs to the arm. */
  readonly moved = new Matrix4();
  readonly limb: Limb;
  readonly #goal = goal();
  /** From the world to where the sums are done. */
  readonly #back = new Matrix4();
  act: Act | null = null;
  /** Whether it can be seen there. */
  out = false;
  /** Where the hand has gone, and how the arm lies in front of the eye since that has gone away from there. */
  #stand: Stand | null = null;
  #along: Matrix4 | null = null;
  #time = 0;
  #quick = 1;

  constructor(limb: Limb) {
    this.limb = limb;
  }

  get left(): number {
    return this.limb.carried.left;
  }

  /** The hand comes from its pocket, or from what it has just done. `eye`: where that is, if it isn't there yet. */
  start(act: Act, eye: Matrix4 | null): void {
    if (!this.out) {
      this.#before(eye ?? from(act.stand));
      this.out = true;
      this.#pocket();
      this.limb.put(this.#goal, null);
    }
    this.act = act;
    this.#stand = act.stand;
    this.#along = null;
    this.#time = 0;
  }

  /** It belongs to somebody who has their eye there. */
  #before(eye: Matrix4): void {
    this.moved.copy(eye).multiply(HOME);
    this.#back.copy(this.moved).invert();
  }

  /**
   * An arm comes along with whoever is still on their way there. Whoever goes away takes it with them,
   * and it sinks out of the picture before anybody could see that there is nobody behind it.
   * `was` and `is`: the eye a frame ago and now.
   */
  goes({ dock, way }: Pick<Rig, 'dock' | 'way'>, was: Matrix4, is: Matrix4): void {
    if (!this.out) return;
    if (this.#along === null) {
      if (this.#stand!.at === dock?.at) {
        if (way !== null) this.#before(is);
        return;
      }
      this.act = null;
      this.#along = was.clone().invert().multiply(this.moved);
    }
    const gone = way === null ? 1 : clamp(way / EARLY, 0, 1);
    if (gone === 1) return this.stop();
    this.moved.copy(is).multiply(new Matrix4().makeTranslation(0, -SINKS * gone ** 1.5, 0)).multiply(this.#along);
  }

  /** Away at once. */
  stop(): void {
    this.act = null;
    this.out = false;
  }

  step(dt: number): void {
    const { limb } = this;
    if (!this.out) return;
    if (this.act !== null) {
      if (!this.act.step(dt, this)) this.act = null;
    } else {
      this.#time += dt;
      this.#pocket();
      if (this.#time > 0.1 && (limb.carried.left < 0.05 || this.#time > GONE)) return this.stop();
    }
    limb.go(dt, this.#goal, this.#goal.where, { quick: this.#quick, strain: 0, loosened: 0, open: true });
  }

  puts({ where, at, part, back, hold, closed, clear, shoulder = SHOULDER, elbow = -50, quick = 1 }: Put): void {
    this.#quick = quick;
    const into = this.#goal;
    Object.assign(into, { where: `job ${where}`, bare: true, hold, closed, elbow });
    const [right, high, ahead] = shoulder.map((metres, i) => metres - SHOULDER[i]!) as [number, number, number];
    into.lean.set(0, 0, 0).addScaledVector(RIGHT, right).addScaledVector(RIGHT.clone().cross(AHEAD), high).addScaledVector(AHEAD, ahead);
    const here = at.clone().applyMatrix4(this.#back);
    const way = back.clone().transformDirection(this.#back);
    const root = this.limb.root(into.lean);
    palmAt(here, part, way, root.sub(here).normalize(), into, this.limb.side === 'left' ? -1 : 1);
    if (clear === undefined) into.clear.set(0, 0, 0);
    else into.clear.copy(clear).transformDirection(this.#back).setLength(clear.length());
  }

  #pocket(): void {
    this.#quick = 1;
    const side = this.limb.side === 'left' ? -1 : 1;
    const into: Goal = this.#goal;
    const [right, high, ahead] = POCKET;
    const up = RIGHT.clone().cross(AHEAD);
    Object.assign(into, { where: 'pocket', bare: true, hold: null, closed: 0.4, elbow: -50 });
    into.lean.set(0, 0, 0);
    into.clear.set(0, 0, 0);
    const at = new Vector3(...STAND.at).addScaledVector(RIGHT, side * right).addScaledVector(up, high).addScaledVector(AHEAD, ahead);
    palmAt(at, new Vector3(), up.clone().addScaledVector(AHEAD, -0.4), up.clone().multiplyScalar(-0.7).addScaledVector(AHEAD, -0.7), into, side);
  }
}

/** Both arms, each with a place and a job of its own. */
export class Elsewhere {
  readonly arms: Readonly<Record<Side, Visit>>;
  readonly #eye = new Matrix4();
  /** It is still going somewhere. */
  #goes = false;

  constructor(limbs: Readonly<Record<Side, Limb>>) {
    this.arms = { left: new Visit(limbs.left), right: new Visit(limbs.right) };
  }

  /** Whether any of them can be seen there. */
  get out(): boolean {
    return this.arms.left.out || this.arms.right.out;
  }

  start(act: Act): void {
    this.arms[act.side].start(act, this.#goes ? this.#eye : null);
  }

  /** Right after the eye. */
  frame(rig: Pick<Rig, 'dock' | 'way' | 'eye' | 'yaw' | 'pitch'>): void {
    const is = new Matrix4().makeRotationFromEuler(new Euler(rig.pitch, rig.yaw, 0, 'YXZ')).setPosition(rig.eye);
    for (const arm of Object.values(this.arms)) arm.goes(rig, this.#eye, is);
    this.#eye.copy(is);
    this.#goes = rig.way !== null;
  }

  stop(): void {
    for (const arm of Object.values(this.arms)) arm.stop();
  }

  step(dt: number): void {
    for (const arm of Object.values(this.arms)) arm.step(dt);
  }
}

/** The way something is turned about an axis, as a hand that turns it goes along. */
export function turnedBy(way: Vector3, axis: Vector3, radians: number): Vector3 {
  return way.clone().applyQuaternion(new Quaternion().setFromAxisAngle(axis, radians));
}
