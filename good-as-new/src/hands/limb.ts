/**
 * One of the two arms: a hand, its own set of spanners, and the way it gets to where it is wanted.
 * `work.ts` says where that is. The model is a right hand. The left one is the same hand in a
 * mirror that stands upright in front of the player's nose, so all sums are those of a right hand:
 * whatever goes in or out passes the mirror first.
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { Mesh } from 'three';
import type { Foley } from '../audio/foley.ts';
import type { Stage } from '../world/render/stage.ts';
import { armPose, handleIn, reachBare, reachWith, rollAt, wristBend } from './arm.ts';
import type { ArmPose } from './arm.ts';
import { AHEAD, EYE, RIGHT, leanBy } from './bay.ts';
import { Carried, Wobble, clamp } from './ease.ts';
import { HAND } from './feel.ts';
import type { Hand } from './hand.ts';
import type { Goal } from './job.ts';
import { gripOf, ringFrom } from './spanner.ts';
import type { Tris } from './tris.ts';
import type { Held, Spanner } from './spanner.ts';

export type Side = 'left' | 'right';

const UP = new Vector3(0, 1, 0);
const NOSE = new Vector3(...EYE.at);
/** Where the arm comes from, and which way its elbow hangs. */
const SHOULDER = NOSE.clone().addScaledVector(RIGHT, 0.36).add(new Vector3(0, -0.3, -0.05)).addScaledVector(AHEAD, -0.02);
/** Whoever leans over an engine lifts the elbow, or the sleeve ends up in it. */
const ELBOW = RIGHT.clone().multiplyScalar(0.5).add(UP).normalize();
const POCKET = NOSE.clone().addScaledVector(RIGHT, 0.62).addScaledVector(AHEAD, 0.42);

/** Where there is room to pass, upwards or past the outside, and how far a way may have to bow there. Not towards the eye: it would fill the picture. */
const ROOMS = [[1, 0], [1, 0.8], [1, -0.6]].map(([up, aside]) => UP.clone().multiplyScalar(up!).addScaledVector(RIGHT, aside!).normalize());
const BOWS = [0, 0.04, 0.08, 0.12].flatMap((much) => (much === 0 ? [new Vector3()] : ROOMS.map((room) => room.clone().multiplyScalar(much))));
const NEAR_EYE = 0.58;
/** Fist and ring of a hand with a spanner, wrist, palm and finger tips of a bare one, each seen from what `carried` speaks of. */
const FEELS = {
  tool: [new Vector3(0.02, 0, 0), new Vector3(0.13, -0.03, 0), new Vector3(0.18, 0.02, 0)],
  bare: [new Vector3(), new Vector3(0, -0.03, -0.08), new Vector3(0, -0.05, -0.15)],
} as const;

export interface Doing {
  /** Share of a beginner's time everything takes. */
  readonly quick: number;
  /** Metres pulled along the handle, which moves nothing. */
  readonly strain: number;
  /** How far the fingers have been shaken open. */
  readonly loosened: number;
}

const IDLE: Doing = { quick: 1, strain: 0, loosened: 0 };

export class Limb {
  readonly side: Side;
  readonly carried = new Carried();
  /** As a right hand would be. `seen` has it as it is. */
  readonly pose = armPose();
  readonly spanners: ReadonlyMap<number, Spanner>;
  readonly hand: Hand;
  /** Between the ring and the hand. */
  readonly bend = new Wobble();
  /** Size in the hand, or null for a bare one. */
  size: number | null = 13;
  /** What the hand is on its way to, to notice when that changes. */
  to = '';
  readonly #metal: Tris;
  readonly #foley: Foley;
  readonly #caught: (size: number) => void;
  readonly #mirror = new Matrix4();
  /** Everything that is drawn of it: the arm, in its mirror if it is the left one, and the tools. */
  readonly #arm = new Object3D();
  readonly #tools = new Object3D();
  /** What `carried` speaks of: the ring of this spanner, or the wrist. */
  #holds: number | null = 13;
  /** The way out of where the hand is now. */
  readonly #clear = new Vector3();
  readonly #swayed = new Quaternion();
  readonly #points = new Wobble();
  readonly #roll = new Wobble();
  readonly #lean = [new Wobble(), new Wobble(), new Wobble()] as const;
  readonly #sway = [new Wobble(), new Wobble()] as const;
  readonly #slide = new Wobble();
  /** Spanner being changed for another: 0 to 1. */
  #swap: { to: number | null; t: number } | null = null;

  constructor(side: Side, hand: Hand, spanners: ReadonlyMap<number, Spanner>, stage: Stage, metal: Tris, foley: Foley, caught: (size: number) => void) {
    this.side = side;
    this.hand = hand;
    this.spanners = spanners;
    this.#metal = metal;
    this.#foley = foley;
    this.#caught = caught;
    this.#arm.name = `${side} arm`;
    this.#tools.name = `${side} tools`;
    this.#arm.add(...hand.objects);
    this.#tools.add(...[...spanners.values()].map(({ object }) => object));
    if (side === 'left') {
      const { x, z } = RIGHT;
      const far = 2 * NOSE.dot(RIGHT);
      this.#mirror.set(1 - 2 * x * x, 0, -2 * x * z, far * x, 0, 1, 0, 0, -2 * x * z, 0, 1 - 2 * z * z, far * z, 0, 0, 0, 1);
    }
    for (const each of [this.#arm, this.#tools]) {
      each.matrixAutoUpdate = false;
      stage.join(each);
    }
    this.show(false, new Matrix4());
  }

  /** Whether there is anything to be seen of it, and by how much all of it is moved as one. */
  show(shown: boolean, moved: Matrix4): void {
    this.#arm.matrix.multiplyMatrices(moved, this.#mirror);
    this.#tools.matrix.copy(moved);
    for (const each of [this.#arm, this.#tools]) {
      each.visible = shown;
      each.matrixWorldNeedsUpdate = true;
    }
  }

  /** Where wrist, elbow and shoulder are in the picture, or null while there is nothing to be seen. */
  get drawn(): { readonly wrist: Vector3; readonly elbow: Vector3; readonly shoulder: Vector3 } | null {
    const { wrist, elbow, shoulder } = this.pose;
    const as = (at: Vector3) => at.clone().applyMatrix4(this.#arm.matrix);
    return this.#arm.visible ? { wrist: as(wrist), elbow: as(elbow), shoulder: as(shoulder) } : null;
  }

  /** Where a hand is, passed through the mirror. The same way goes back again. */
  #across(at: Vector3, turned: Quaternion): void {
    if (this.side === 'right') return;
    const along = new Vector3(1, 0, 0).applyQuaternion(turned).transformDirection(this.#mirror);
    const out = new Vector3(0, 1, 0).applyQuaternion(turned).transformDirection(this.#mirror);
    at.applyMatrix4(this.#mirror);
    turned.copy(frameOf(along, out));
  }

  /** Where the arm comes from when it leans by so much. The left one mirrors that, too. */
  shoulder(lean: readonly [number, number, number] = [0, 0, 0]): Vector3 {
    return leanBy(lean, new Vector3()).add(SHOULDER);
  }

  /** The same as it is in the shop, for a bare hand that has to come from there. */
  root(lean: Vector3): Vector3 {
    const at = SHOULDER.clone().add(lean);
    return this.side === 'left' ? at.applyMatrix4(this.#mirror) : at;
  }

  /** The most comfortable way to put the fist round a handle there. */
  rollFor({ at, out, along, lean }: Pick<Goal, 'at' | 'out' | 'along' | 'lean'>, size: number): number {
    const [p, turned] = [at.clone(), frameOf(along, out)];
    this.#across(p, turned);
    const [grip, held] = [new Quaternion(), heldAt(p, turned, size, 0)];
    gripOf(held, p, grip);
    return rollAt(p, grip, SHOULDER.clone().add(lean), ELBOW);
  }

  /** The tool that is wanted next. The hand changes it on the way. */
  tool(size: number | null): void {
    const now = this.#swap === null ? this.size : this.#swap.to;
    if (now === size) return;
    // An empty hand is had sooner: the spanner is simply let go.
    this.#swap = { to: size, t: Math.max(size === null ? 0.32 : 0, this.#swap === null || this.#swap.t > 0.5 ? 0 : this.#swap.t) };
  }

  /** At once, with the spanner of the size most bolts have: nobody has seen where it was before. */
  put(goal: Goal): void {
    this.size = this.#holds = 13;
    this.#swap = null;
    this.to = 'rest';
    for (const each of [this.bend, this.#slide, ...this.#sway]) each.value = each.velocity = 0;
    this.carried.put(goal.at, frameOf(goal.along, goal.out));
    this.#roll.value = goal.roll;
    this.#lean.forEach((lean, i) => { lean.value = goal.lean.getComponent(i); });
  }

  go(dt: number, to: Goal, where: string, { quick, strain, loosened }: Doing = IDLE): void {
    const { carried, pose } = this;
    const change = this.#stepSwap(dt, quick);
    if (this.#holds !== this.size) {
      // Another way to say where the hand is. The hand itself stays where it was.
      this.#holds = this.size;
      this.#say(pose, carried.at, carried.turned);
      carried.turned.premultiply(this.#swayed.clone().invert());
      this.to = '';
    }
    const goal = this.#goalFor(to);
    if (where !== this.to) {
      const far = carried.at.distanceTo(goal.at);
      const haste = where.startsWith('flick') ? 0.75 : where === 'rest' ? HAND.idles : 1;
      const settle = (HAND.least + HAND.further * Math.sqrt(far)) * haste * quick;
      const [from, on] = [this.to.split(' '), where.split(' ')];
      const stays = from[1] === on[1] && from[1] !== undefined;
      if (!(stays && on[0] === 'on')) {
        // From the middle of a way there is nothing to draw back from.
        const much = stays ? 0 : Math.min(1, far / 0.1);
        const still = carried.share < 0.3;
        const leaves = this.#clear.multiplyScalar(still ? much : 0);
        // With another tool since a moment ago the hand is still on the way it was on.
        const comes = to.clear.clone().multiplyScalar(this.to === '' ? 1 : much);
        if (far > 0.05) this.#findRoom(goal, still, leaves, comes);
        carried.send(settle, leaves, comes, settle * 1.15);
      }
      this.#clear.copy(to.clear);
      this.to = where;
    }
    carried.step(dt, goal.at, goal.turned);

    // The hand trails behind the wrist, more the faster it goes.
    const free = where.startsWith('on') || where.startsWith('job hold') ? 0 : 1;
    const { velocity } = carried;
    const sideways = this.#sway[0].step(dt, clamp(velocity.dot(RIGHT) * -0.16, -0.3, 0.3) * free, 4.2, 0.6);
    const forward = this.#sway[1].step(dt, clamp(velocity.dot(AHEAD) * 0.12, -0.2, 0.2) * free, 4.8, 0.6);
    this.#swayed.setFromAxisAngle(AHEAD, sideways).premultiply(new Quaternion().setFromAxisAngle(RIGHT, forward));

    const roll = this.#roll.step(dt, to.bare ? this.#roll.value : nearest(to.roll, this.#roll.value), 3.1 / quick, 0.95);
    const shoulder = SHOULDER.clone();
    (['x', 'y', 'z'] as const).forEach((axis, i) => { shoulder[axis] += this.#lean[i]!.step(dt, to.lean[axis], 3, 0.95); });
    const [own, turned] = [carried.at.clone(), this.turned];
    this.#across(own, turned);
    if (this.size === null) reachBare(own, turned, shoulder, ELBOW, pose);
    else {
      const held = heldAt(own, turned, this.size, this.side === 'right' ? this.bend.value : -this.bend.value);
      const [at, grip] = [new Vector3(), new Quaternion()];
      gripOf(held, at, grip);
      at.addScaledVector(held.along, this.#slide.step(dt, 0.012 * Math.tanh(strain / 0.05), 7, 0.6));
      reachWith(at, grip, roll, shoulder, ELBOW, pose);
    }
    this.hand.place(pose);
    this.hand.pointing = this.#points.step(dt, to.pointing, 5, 0.9);
    this.hand.fingers(dt, (to.closed - loosened) * (1 - 0.5 * Math.sin(Math.PI * change)), to.fingers);

    // On its way between pocket and fist it would go right through the wrist. It is seen from where the fingers close round it.
    for (const [each, { object }] of this.spanners) object.visible = each === this.size && (change < 0.16 || change > 0.84);
    if (this.size === null) return;
    const spanner = this.spanners.get(this.size)!;
    spanner.hold(heldAt(carried.at, this.turned, this.size, this.bend.value));
    if (change > 0) this.#fly(spanner.object, change);
  }

  /** The way the ring or the hand is turned, with everything that shakes it. */
  get turned(): Quaternion {
    return this.#swayed.clone().multiply(this.carried.turned);
  }

  /** Where wrist and elbow are, for tests. */
  get seen(): { wrist: Vector3; elbow: Vector3; bend: { up: number; side: number } } {
    const [wrist, elbow] = [this.pose.wrist.clone(), this.pose.elbow.clone()];
    if (this.side === 'left') for (const each of [wrist, elbow]) each.applyMatrix4(this.#mirror);
    return { wrist, elbow, bend: wristBend(this.pose) };
  }

  /** Everything that is drawn of the arm, without the tool. */
  get meshes(): readonly Mesh[] {
    return this.hand.meshes;
  }

  /** Bows a way out as little as it takes for the hand to pass over the metal in between, not through it. */
  #findRoom({ at, turned }: { at: Vector3; turned: Quaternion }, still: boolean, leaves: Vector3, comes: Vector3): void {
    const feels = FEELS[this.size === null ? 'bare' : 'tool'];
    let best = Infinity;
    let much: Vector3 = BOWS[0]!;
    for (const bow of BOWS) {
      const [out, back] = [still ? leaves.clone().add(bow) : leaves, comes.clone().add(bow)];
      const ways = feels.map((): Vector3[] => []);
      for (const place of this.carried.ahead(at, turned, out, back, 12)) {
        feels.forEach((feel, i) => ways[i]!.push(feel.clone().applyQuaternion(place.turned).add(place.at)));
      }
      // Both ends are at metal, because that's where the work is.
      const hits = ways.reduce((sum, way) => sum + way.filter((here, i) => i > 1 && i < 12 && this.#metal.crosses(way[i - 1]!, here)).length, 0);
      // A bow that comes close to the eye fills the picture, which is worse than a finger in the metal for a moment.
      const near = bow !== BOWS[0] && ways.some((way) => way.some((here) => here.distanceTo(NOSE) < NEAR_EYE));
      if (hits < best && !near) [best, much] = [hits, bow];
      if (best === 0) break;
    }
    if (still) leaves.add(much);
    comes.add(much);
  }

  /** The goal in the words that fit what is in the hand now. */
  #goalFor(to: Goal): { at: Vector3; turned: Quaternion } {
    const [at, turned] = [to.at.clone(), frameOf(to.along, to.out)];
    if (to.bare === (this.size === null)) return { at, turned };
    const pose = armPose();
    this.#across(at, turned);
    if (to.bare) reachBare(at, turned, SHOULDER, ELBOW, pose);
    else {
      const [p, grip] = [new Vector3(), new Quaternion()];
      gripOf(heldAt(at, turned, this.#swap?.to ?? 13, 0), p, grip);
      reachWith(p, grip, to.roll, SHOULDER, ELBOW, pose);
    }
    const there = { at: new Vector3(), turned: new Quaternion() };
    this.#say(pose, there.at, there.turned);
    return there;
  }

  /** Where a hand is, said by its ring or, when it's empty, by its wrist. */
  #say(pose: ArmPose, at: Vector3, turned: Quaternion): void {
    if (this.size === null) {
      at.copy(pose.wrist);
      turned.copy(pose.hand);
    } else {
      const [p, grip] = [new Vector3(), new Quaternion()];
      handleIn(pose, this.#roll.value, p, grip);
      ringFrom(p, grip, this.size, at, turned);
    }
    this.#across(at, turned);
  }

  /** One spanner leaves and another one comes. Gives how far that is, 0 when there is nothing to change. */
  #stepSwap(dt: number, quick: number): number {
    const swap = this.#swap;
    if (swap === null) return 0;
    const before = swap.t;
    swap.t = Math.min(1, swap.t + dt / (0.26 * quick));
    if (before < 0.5 && swap.t >= 0.5) this.size = swap.to;
    if (swap.t < 1) return swap.t;
    this.#swap = null;
    if (this.size !== null) {
      this.#foley.knock('steel', 0.12, this.seen.wrist.toArray());
      this.#caught(this.size);
    }
    return 0;
  }

  /** Off to the side, where a pocket might be, and from there back into the hand, turning over once. */
  #fly(object: Object3D, t: number): void {
    const away = t < 0.5 ? (2 * t) ** 2 : (2 - 2 * t) ** 1.7;
    const spin = new Quaternion().setFromAxisAngle(AHEAD, (t < 0.5 ? -1 : 1) * away * Math.PI * 1.4);
    object.position.lerp(this.side === 'right' ? POCKET : POCKET.clone().applyMatrix4(this.#mirror), away);
    object.quaternion.premultiply(spin);
  }
}

function heldAt(at: Vector3, turned: Quaternion, size: number, bend: number): Held {
  return { ring: at, out: new Vector3(0, 1, 0).applyQuaternion(turned), along: new Vector3(1, 0, 0).applyQuaternion(turned), size, bend };
}

function frameOf(along: Vector3, out: Vector3): Quaternion {
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, out, along.clone().cross(out)));
}

/** The same angle, whichever full turn is nearest to `other`. */
function nearest(angle: number, other: number): number {
  return angle - Math.PI * 2 * Math.round((angle - other) / (Math.PI * 2));
}
