/**
 * One of the two arms: a hand, its own set of spanners, and the way it gets to where it is wanted.
 * `work.ts` says where that is. All sums are those of a right hand. For the left one they are done in
 * a mirror that stands upright in front of the player's nose: whatever goes in or out passes it first.
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { Mesh } from 'three';
import type { Foley } from '../audio/foley.ts';
import type { Stage } from '../world/render/stage.ts';
import { armPose, elbowTo, handleIn, reachBare, reachWith, rollAt, wristBend } from './arm.ts';
import type { ArmPose } from './arm.ts';
import { leanBy } from './bay.ts';
import { Carried, Wobble, clamp } from './ease.ts';
import { HAND } from './feel.ts';
import { OPEN, holding } from './holds.ts';
import type { Goal } from './job.ts';
import type { LivingHand } from './living.ts';
import { isStrange } from './reach.ts';
import { FINGERS, gripOf, levers, ringFrom } from './spanner.ts';
import { AHEAD, DEEP, RIGHT, STAND, whereverIStand } from './stand.ts';
import type { Metal } from './tris.ts';
import type { Held, Tool } from './spanner.ts';

export type Side = 'left' | 'right';

const UP = new Vector3(0, 1, 0);
const NOSE = new Vector3();
/** One's own shoulder: beside the eye and below it. Everything an arm does begins there, or it is somebody else's. */
const SHOULDER = new Vector3();
/** What sees the sleeve get slimmer on its way past. */
const LOOK = { at: NOSE, ahead: AHEAD } as const;

/** Where there is room to pass, upwards or past the outside, and how far a way may have to bow there. Not towards the eye: it would fill the picture. */
const ROOMS = [[1, 0], [1, 0.8], [1, -0.6]] as const;
const BOWS = [{ much: 0, up: 0, aside: 0, way: new Vector3() }, ...[0.04, 0.08, 0.12].flatMap((much) => ROOMS.map(([up, aside]) => ({ much, up, aside, way: new Vector3() })))];
/** What a left arm is seen in: it stands upright in front of the nose. */
export const MIRROR = new Matrix4();
whereverIStand(() => {
  NOSE.set(...STAND.at);
  SHOULDER.copy(NOSE).addScaledVector(RIGHT, 0.2).addScaledVector(UP, -0.26).addScaledVector(DEEP, -0.03);
  for (const { much, up, aside, way } of BOWS) way.copy(UP).multiplyScalar(up).addScaledVector(RIGHT, aside).setLength(much);
  const { x, z } = RIGHT;
  const far = 2 * NOSE.dot(RIGHT);
  MIRROR.set(1 - 2 * x * x, 0, -2 * x * z, far * x, 0, 1, 0, 0, -2 * x * z, 0, 1 - 2 * z * z, far * z, 0, 0, 0, 1);
});
const NEAR_EYE = 0.58;
/** Ways an elbow hangs, the first of them if it can be, and how fast it goes up again, in shares a second. */
const HANGS = { elbows: [-60, -90, -25, 10], lifts: 3 } as const;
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
  /** How hard it holds on, 0 to 1. */
  readonly tight?: number;
  /** Metres the arm goes after what the hand pulls at, or trembles. */
  readonly after?: Vector3;
  /** Nothing of the engine is in the way there. */
  readonly open?: boolean;
}

const IDLE: Doing = { quick: 1, strain: 0, loosened: 0 };

export class Limb {
  readonly side: Side;
  readonly carried = new Carried();
  /** As a right hand would be. `seen` has it as it is. */
  readonly pose = armPose();
  readonly spanners: ReadonlyMap<number, Tool>;
  readonly hand: LivingHand;
  /** Between the ring and the hand. */
  readonly bend = new Wobble();
  /** Size in the hand, or null for a bare one. */
  size: number | null = 13;
  /** What the hand is on its way to, to notice when that changes. */
  to = '';
  readonly #metal: Metal;
  readonly #foley: Foley;
  readonly #caught: (size: number) => void;
  /** The same arm as it is in the shop. */
  readonly #own = armPose();
  /** Everything that is drawn of it. */
  readonly #drawn = new Object3D();
  /** What `carried` speaks of: the ring of this spanner, or the wrist. */
  #holds: number | null = 13;
  /** The way out of where the hand is now. */
  readonly #clear = new Vector3();
  /** The way out of where the way it is on began. */
  readonly #from = new Vector3();
  readonly #swayed = new Quaternion();
  readonly #elbow = new Wobble();
  readonly #roll = new Wobble();
  readonly #lean = [new Wobble(), new Wobble(), new Wobble()] as const;
  readonly #sway = [new Wobble(), new Wobble()] as const;
  readonly #slide = new Wobble();
  /** How much of the way elbow and shoulder have gone to where they are when nobody lifts them. */
  #hangs = 0;
  #hanging: number = HANGS.elbows[0];
  /** Spanner being changed for another: 0 to 1. */
  #swap: { to: number | null; t: number } | null = null;

  constructor(side: Side, hand: LivingHand, spanners: ReadonlyMap<number, Tool>, stage: Stage, metal: Metal, foley: Foley, caught: (size: number) => void) {
    this.side = side;
    this.hand = hand;
    this.spanners = spanners;
    this.#metal = metal;
    this.#foley = foley;
    this.#caught = caught;
    this.#drawn.name = `${side} arm`;
    this.#drawn.matrixAutoUpdate = false;
    // Its bones are where the work is. What moves the arm as a whole comes on top of that.
    hand.mesh.bindMode = 'detached';
    this.#drawn.add(hand.mesh, ...[...spanners.values()].map(({ object }) => object));
    stage.join(this.#drawn);
    this.show(false, new Matrix4());
  }

  /** Where head and shoulders have gone, in metres from where they lean in. */
  readonly aside = new Vector3();
  /** And how that head is turned, against one that stands. */
  readonly gaze = new Quaternion();

  /** Whether there is anything to be seen of it, and by how much all of it is moved as one. */
  show(shown: boolean, moved: Matrix4): void {
    this.#drawn.matrix.copy(moved);
    this.#drawn.visible = shown;
    this.#drawn.matrixWorldNeedsUpdate = true;
  }

  /** Where wrist, elbow and shoulder are in the picture, or null while there is nothing to be seen. */
  get drawn(): { readonly wrist: Vector3; readonly elbow: Vector3; readonly shoulder: Vector3 } | null {
    const { wrist, elbow, shoulder } = this.#own;
    const as = (at: Vector3) => at.clone().applyMatrix4(this.#drawn.matrix);
    return this.#drawn.visible ? { wrist: as(wrist), elbow: as(elbow), shoulder: as(shoulder) } : null;
  }

  /** A place, or a way, as a right hand would have it, and the same way back. */
  mirror(at: Vector3, way = false): Vector3 {
    if (this.side === 'right') return at;
    return way ? at.transformDirection(MIRROR) : at.applyMatrix4(MIRROR);
  }

  /** Where a hand is, passed through the mirror. The same way goes back again. */
  #across(at: Vector3, turned: Quaternion): void {
    if (this.side === 'right') return;
    const along = new Vector3(1, 0, 0).applyQuaternion(turned).transformDirection(MIRROR);
    const out = new Vector3(0, 1, 0).applyQuaternion(turned).transformDirection(MIRROR);
    at.applyMatrix4(MIRROR);
    turned.copy(frameOf(along, out));
  }

  /** Where the arm comes from when it leans by so much. The left one mirrors that, too. */
  shoulder(lean: readonly [number, number, number] = [0, 0, 0]): Vector3 {
    return leanBy(lean, new Vector3()).add(SHOULDER);
  }

  /** The same as it is in the shop, for a bare hand that has to come from there. */
  root(lean: Vector3): Vector3 {
    const at = SHOULDER.clone().add(lean);
    return this.side === 'left' ? at.applyMatrix4(MIRROR) : at;
  }

  /** The most comfortable way to put the fist round a handle there. */
  rollFor({ at, out, along, lean, elbow }: Pick<Goal, 'at' | 'out' | 'along' | 'lean' | 'elbow'>, size: number): number {
    // What is turned on the spot is held one way only: the arc has the turn in it.
    if (!levers(size)) return 0;
    const [p, turned] = [at.clone(), frameOf(along, out)];
    this.#across(p, turned);
    const [handle, grip] = [new Vector3(), new Quaternion()];
    gripOf(heldAt(p, turned, size, 0), handle, grip);
    return rollAt(handle, grip, SHOULDER.clone().add(lean), elbowTo(elbow));
  }

  /** The tool that is wanted next. The hand changes it on the way. */
  tool(size: number | null): void {
    const now = this.#swap === null ? this.size : this.#swap.to;
    if (now === size) return;
    // An empty hand is had sooner: the spanner is simply let go.
    this.#swap = { to: size, t: Math.max(size === null ? 0.32 : 0, this.#swap === null || this.#swap.t > 0.5 ? 0 : this.#swap.t) };
  }

  /** At once, where nobody sees it: a hand in a pocket. */
  has(size: number): void {
    this.#swap = null;
    this.size = size;
    this.#foley.knock('steel', 0.08, this.seen.wrist.toArray());
    this.#caught(size);
  }

  /** At once, with the spanner of the size most bolts have: nobody has seen where it was before. */
  put(goal: Goal, size: number | null = 13): void {
    this.size = this.#holds = size;
    this.#swap = null;
    this.to = 'rest';
    for (const each of [this.bend, this.#slide, ...this.#sway]) each.value = each.velocity = 0;
    this.carried.put(goal.at, frameOf(goal.along, goal.out));
    this.#roll.value = goal.roll;
    this.#elbow.value = goal.elbow;
    this.#lean.forEach((lean, i) => { lean.value = goal.lean.getComponent(i); });
    this.#hangs = 0;
  }

  go(dt: number, to: Goal, where: string, { quick, strain, loosened, tight = 0, after, open = false }: Doing = IDLE): void {
    const { carried, pose } = this;
    this.hand.tight = tight;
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
      const haste = where.startsWith('flick') ? 0.75 : where === 'rest' || where === 'pocket' ? HAND.idles : 1;
      const settle = (HAND.least + HAND.further * Math.sqrt(far)) * haste * quick;
      const [from, on] = [this.to.split(' '), where.split(' ')];
      const stays = from[1] === on[1] && from[1] !== undefined;
      if (!(stays && on[0] === 'on')) {
        // From the middle of a way there is nothing to draw back from.
        const much = stays ? 0 : Math.min(1, far / 0.1);
        const settled = carried.share < 0.3;
        if (settled) this.#from.copy(this.#clear);
        // One that has only just set out, and has put its tool away since, hasn't got out of there yet.
        const still = settled || (this.to === '' && carried.share > 0.6);
        const leaves = this.#from.clone().multiplyScalar(still ? much : 0);
        // With another tool since a moment ago the hand is still on the way it was on.
        const comes = to.clear.clone().multiplyScalar(this.to === '' ? 1 : much);
        if (far > 0.05 && !open) this.#findRoom(goal, still, leaves, comes);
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
    for (const way of [after, this.aside]) if (way !== undefined && way.lengthSq() > 0) shoulder.add(this.mirror(way.clone(), true).setLength(way.length()));
    const elbow = this.#elbow.step(dt, to.elbow, 3, 0.95);
    const [own, turned] = [carried.at.clone(), this.turned];
    this.#across(own, turned);
    if (this.size === null) this.#hang(dt, shoulder, elbow, (from, down) => reachBare(own, turned, from, down, pose));
    else {
      const held = heldAt(own, turned, this.size, this.side === 'right' ? this.bend.value : -this.bend.value);
      const [at, grip] = [new Vector3(), new Quaternion()];
      gripOf(held, at, grip);
      at.addScaledVector(held.along, this.#slide.step(dt, 0.012 * Math.tanh(strain / 0.05), 7, 0.6));
      this.#hang(dt, shoulder, elbow, (from, down) => reachWith(at, grip, roll, from, down, pose));
    }
    this.#settle(dt, to, roll, loosened);

    const shows = this.#shows(change);
    for (const [each, { object }] of this.spanners) object.visible = each === this.size && shows > 0;
    if (this.size !== null) this.spanners.get(this.size)!.hold(heldAt(carried.at, this.turned, this.size, this.bend.value), shows);
  }

  /**
   * The hand is where it is, and the arm goes there as it was asked to. On the way from one thing to the next it
   * might come from above for a moment, as if it were somebody else's: then it hangs down as far as it takes.
   */
  #hang(dt: number, shoulder: Vector3, elbow: number, reach: (from: Vector3, down: Vector3) => void): void {
    const { pose } = this;
    const head = this.aside.lengthSq() > 0 ? this.mirror(this.aside.clone(), true).setLength(this.aside.length()) : this.aside;
    const rests = SHOULDER.clone().add(head);
    const by = (share: number) => reach(shoulder.clone().lerp(rests, share), elbowTo(elbow + (this.#hanging - elbow) * share));
    const [eye, back] = [new Vector3(...STAND.at), this.gaze.clone().invert()];
    // Seen by a head that leans over, as one that stands would see it.
    const shown = (joint: Vector3) => this.mirror(this.mirror(joint.clone()).sub(eye).sub(this.aside).applyQuaternion(back).add(eye));
    const strange = (share: number) => {
      by(share);
      return isStrange(shown(pose.wrist), shown(pose.elbow), shown(pose.shoulder));
    };
    let [low, high] = [0, 0];
    if (strange(0)) {
      high = 1;
      if (strange(1)) this.#hanging = HANGS.elbows.find((way) => ((this.#hanging = way), !strange(1))) ?? HANGS.elbows[0];
      for (let i = 0; i < 5; i++) {
        const middle = (low + high) / 2;
        if (strange(middle)) low = middle;
        else high = middle;
      }
    }
    this.#hangs = Math.max(high, this.#hangs - dt * HANGS.lifts);
    if (this.#hangs === 0) this.#hanging = HANGS.elbows[0];
    if (high > 0 || this.#hangs > 0) by(this.#hangs);
  }

  /** Fingers, and the arm as it is in the shop. */
  #settle(dt: number, to: Goal, roll: number, loosened: number): void {
    const { hand, pose } = this;
    const next = this.#swap === null ? this.size : this.#swap.to;
    // Fingers are ahead of what they are going to hold: they close for a spanner that is still to come, and let go of one before it is gone.
    if (next === null) hand.hold((to.hold ?? OPEN).grip, (to.hold ?? OPEN).round);
    else hand.hold(holding(next, roll).grip, holding(next, roll).round);
    hand.closed = next === null && !to.bare ? 0 : to.closed - loosened;
    hand.step(dt);
    const own = this.#own;
    for (const [mine, theirs] of [[own.wrist, pose.wrist], [own.elbow, pose.elbow], [own.shoulder, pose.shoulder]] as const) {
      mine.copy(theirs);
      if (this.side === 'left') mine.applyMatrix4(MIRROR);
    }
    own.hand.copy(pose.hand);
    if (this.side === 'left') {
      const [back, fore] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map((way) => way.applyQuaternion(pose.hand).transformDirection(MIRROR)) as [Vector3, Vector3];
      own.hand.setFromRotationMatrix(new Matrix4().makeBasis(back.clone().cross(fore), back, fore));
    }
    hand.place(own, LOOK);
  }

  /** How much there is of the spanner: it slips into a fist that is closed, and out of it before that opens. */
  #shows(change: number): number {
    if (this.#swap === null) return 1;
    return change < 0.5 ? clamp((0.5 - change) / 0.18, 0, 1) : clamp((change - 0.5) / 0.3, 0, 1);
  }

  /** The way the ring or the hand is turned, with everything that shakes it. */
  get turned(): Quaternion {
    return this.#swayed.clone().multiply(this.carried.turned);
  }

  /** Where wrist and elbow are, for tests. */
  get seen(): { wrist: Vector3; elbow: Vector3; bend: { up: number; side: number } } {
    const [wrist, elbow] = [this.pose.wrist.clone(), this.pose.elbow.clone()];
    if (this.side === 'left') for (const each of [wrist, elbow]) each.applyMatrix4(MIRROR);
    return { wrist, elbow, bend: wristBend(this.pose) };
  }

  /** Everything that is drawn of the arm, without the tool. */
  get meshes(): readonly Mesh[] {
    return [this.hand.mesh];
  }

  /** Bows a way out as little as it takes for the hand to pass over the metal in between, not through it. */
  #findRoom({ at, turned }: { at: Vector3; turned: Quaternion }, still: boolean, leaves: Vector3, comes: Vector3): void {
    const feels = FEELS[this.size === null ? 'bare' : 'tool'];
    let best = Infinity;
    let much: Vector3 = BOWS[0]!.way;
    for (const { much: far, way: bow } of BOWS) {
      const [out, back] = [still ? leaves.clone().add(bow) : leaves, comes.clone().add(bow)];
      const ways = feels.map((): Vector3[] => []);
      for (const place of this.carried.ahead(at, turned, out, back, 12)) {
        feels.forEach((feel, i) => ways[i]!.push(feel.clone().applyQuaternion(place.turned).add(place.at)));
      }
      // Both ends are at metal, because that's where the work is.
      const hits = ways.reduce((sum, way) => sum + way.filter((here, i) => i > 1 && i < 12 && this.#metal.crosses(way[i - 1]!, here)).length, 0);
      // A bow that comes close to the eye fills the picture, which is worse than a finger in the metal for a moment.
      const near = far > 0 && ways.some((way) => way.some((here) => here.distanceTo(NOSE) < NEAR_EYE));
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
    if (to.bare) reachBare(at, turned, SHOULDER, elbowTo(to.elbow), pose);
    else {
      const [p, grip] = [new Vector3(), new Quaternion()];
      gripOf(heldAt(at, turned, this.#swap?.to ?? 13, 0), p, grip);
      reachWith(p, grip, to.roll, SHOULDER, elbowTo(to.elbow), pose);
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
      if (this.size < FINGERS) this.#foley.knock('steel', 0.12, this.seen.wrist.toArray());
      this.#caught(this.size);
    }
    return 0;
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
