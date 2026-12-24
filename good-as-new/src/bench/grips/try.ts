/** Two living hands in front of the engine, and whatever they are given to hold. */
import { Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { armPose, reachBare, wristBend } from '../../hands/arm.ts';
import type { ArmPose } from '../../hands/arm.ts';
import { AHEAD, EYE, RIGHT, SPOTS, alongAt, leanBy } from '../../hands/bay.ts';
import type { Bay } from '../../hands/bay.ts';
import { Around, closeRound } from '../../hands/closing.ts';
import type { Closed } from '../../hands/closing.ts';
import { plastersIn, sleep, soil, wash } from '../../hands/days.ts';
import { GRIPS, GRIP_NAMES } from '../../hands/grips.ts';
import type { Grip, GripName } from '../../hands/grips.ts';
import { LivingHand } from '../../hands/living.ts';
import type { Eye, PlasterName } from '../../hands/living.ts';
import type { Model } from '../../hands/model.ts';
import type { Side } from '../../hands/pose.ts';
import { PLACES, cleanWear } from '../../hands/skin.ts';
import type { FreeCam } from '../../test/api.ts';
import type { Stage } from '../../world/render/stage.ts';
import { Acts } from './acts.ts';
import type { ActName } from './acts.ts';
import { SHOWN } from './shown.ts';

export const WEARS = ['clean', 'day', 'month'] as const;
export type WearName = (typeof WEARS)[number];

const NOSE = new Vector3(...EYE.at);
const UP = new Vector3().crossVectors(RIGHT, AHEAD).normalize();
export const LOOK: Eye = { at: NOSE, ahead: AHEAD };
/** From the middle of a palm to the wrist, as a grip sees it. */
const PALM = new Vector3(0, -0.03, -0.075);
/** The ring of the spanner in `hand_things`, seen from its `grip:`: middle, and it turns about z. */
const RING = new Vector3(0.127, 0.0108, 0.008);

type Triple = readonly [number, number, number];
/** From the eye's directions to the world's. A left hand sees them in a mirror. */
export const seen = ([x, y, z]: Triple, side: Side = 'r'): Vector3 =>
  new Vector3().addScaledVector(RIGHT, side === 'l' ? -x : x).addScaledVector(UP, y).addScaledVector(AHEAD, z);

export function shoulderOf(side: Side): Vector3 {
  return NOSE.clone().addScaledVector(RIGHT, side === 'l' ? -0.30 : 0.30).add(new Vector3(0, -0.34, -0.06)).addScaledVector(AHEAD, -0.04);
}

/**
 * Where an elbow belongs: out to its own side and low, so that the arm comes in at the lower corner and
 * nobody ever takes it for somebody else's. As strong as this it overrules where the hand points.
 */
export function outwards(side: Side, way = ELBOWS[side]): Vector3 {
  return seen(way, side).multiplyScalar(7);
}

/** The usual one for each side: on the left the front of the car is nearer, and the arm has to come over it. */
const ELBOWS: Readonly<Record<Side, Triple>> = { r: [1, -0.62, -0.1], l: [1, -0.85, -0.9] };

/** To the side, up and ahead, as far as one can without losing the picture. */
const LEANS: readonly Triple[] = [[0, 0, 0], [0.05, 0.12, 0.08], [0.10, 0.22, 0.14], [0.16, 0.10, 0.20]];

/** A hand whose fingers point along `fingers` with its back to `back`, wrist and all. */
export function turnedTo(fingers: Vector3, back: Vector3): Quaternion {
  const z = fingers.clone().normalize().negate();
  const y = back.clone().addScaledVector(z, -back.dot(z)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z));
}

/** Turns a hand towards its own arm as far as it is bent more than `most` degrees. */
function straighter(turned: Quaternion, { elbow, wrist }: ArmPose, most: number): void {
  const arm = elbow.clone().sub(wrist).normalize();
  const hand = new Vector3(0, 0, 1).applyQuaternion(turned);
  const bend = hand.angleTo(arm);
  const over = bend - (most * Math.PI) / 180;
  if (over > 0) turned.premultiply(new Quaternion().setFromAxisAngle(hand.cross(arm).normalize(), over));
}

export class Try {
  readonly hands: readonly [LivingHand, LivingHand];
  readonly #things: Model;
  readonly #bay: Bay;
  readonly #objects = new Map<string, Mesh>();
  readonly #around = new Map<string, Around>();
  readonly #closed = new Map<string, Closed>();
  readonly #acts: Acts;
  #still: (() => void) | null = null;

  constructor(stage: Stage, hands: Model, things: Model, bay: Bay) {
    this.#things = things;
    this.#bay = bay;
    this.hands = [new LivingHand(hands, 'r', stage.materials.set()), new LivingHand(hands, 'l', stage.materials.set())];
    for (const { mesh } of this.hands) stage.join(mesh);
    const material = stage.materials.set({ slots: things.pack.slots });
    for (const { name, mesh } of things.pack.nodes) {
      if (mesh === null) continue;
      const object = new Mesh(things.geometry(name), material);
      object.name = name;
      object.matrixAutoUpdate = false;
      object.visible = false;
      this.#objects.set(name, object);
      stage.join(object);
    }
    this.#acts = new Acts(this);
    this.wear('clean');
  }

  thing(name: string): Mesh {
    const object = this.#objects.get(name);
    if (object === undefined) throw new Error(`The hands have no "${name}" to try, only ${[...this.#objects.keys()].join(', ')}`);
    return object;
  }

  /** Where a thing wants to be held, seen from its own middle. The left hand may have a place of its own. */
  #handle(name: string, side: Side): Matrix4 {
    const both = this.#things.pack.nodes.some((node) => node.name === `grip:${name}_left`);
    const node = this.#things.node(side === 'l' && both ? `grip:${name}_left` : `grip:${name}`);
    return new Matrix4().copy(this.#things.node(name).matrixWorld).invert().multiply(node.matrixWorld);
  }

  /** How a hand closes round a thing: worked out once. */
  round(hand: LivingHand, name: string, grip: Grip): Closed {
    const key = `${hand.side} ${name} ${GRIP_NAMES.find((each) => GRIPS[each] === grip)}`;
    let closed = this.#closed.get(key);
    if (closed === undefined) {
      let around = this.#around.get(name);
      if (around === undefined) this.#around.set(name, (around = new Around([{ geometry: this.#things.geometry(name) }])));
      closed = closeRound(hand.fingers, hand.pads, around, hand.seat(grip).invert().premultiply(this.#handle(name, hand.side)), grip);
      this.#closed.set(key, closed);
    }
    return closed;
  }

  /** The middle of what hands there are. */
  get middle(): Vector3 {
    const seen = this.hands.filter(({ mesh }) => mesh.visible);
    return seen.reduce((sum, { palm }) => sum.add(new Vector3(0, -0.02, -0.07).applyMatrix4(palm)), new Vector3()).divideScalar(Math.max(1, seen.length));
  }

  put(name: string, at: Matrix4): void {
    const object = this.thing(name);
    object.visible = true;
    object.matrix.copy(at);
    object.updateMatrixWorld(true);
  }

  /** Clears the table. */
  clear(): void {
    this.#still = null;
    for (const object of this.#objects.values()) object.visible = false;
    for (const hand of this.hands) hand.mesh.visible = false;
  }

  /** `spanner`, `spanner.side`, `spanner.left`, `bolt.alt_arm`, `act`. Returns where to look from. */
  show(name: string): FreeCam {
    this.clear();
    if (name === 'act') return { p: EYE.at, t: EYE.to, fov: EYE.fov };
    const [first, ...more] = name.split('.') as [string, ...string[]];
    if (first === 'bolt') return this.#onBolt(more[0]!, more.includes('side'));
    if (!(first in GRIPS)) throw new Error(`There is no grip "${first}", only ${GRIP_NAMES.join(', ')}`);
    return this.#inFront(first as GripName, more.includes('left') ? 'l' : 'r', more.includes('side'), more.includes('open') ? 0 : 1);
  }

  /** How many of a few lines along an arm go through metal. */
  #blocked({ wrist, elbow, shoulder }: ArmPose): number {
    let count = 0;
    const aside = new Vector3().subVectors(elbow, wrist).cross(new Vector3().subVectors(shoulder, elbow)).normalize();
    const over = new Vector3().subVectors(elbow, wrist).cross(aside).normalize();
    for (const off of [new Vector3(), aside, aside.clone().negate(), over, over.clone().negate()].map((one) => one.clone().multiplyScalar(0.05))) {
      const [a, b, c] = [wrist, elbow, shoulder].map((point, i) => off.clone().multiplyScalar(i === 0 ? 0.6 : 1).add(point)) as [Vector3, Vector3, Vector3];
      count += (this.#bay.tris.crosses(a, b) ? 1 : 0) + (this.#bay.tris.crosses(b, c) ? 1 : 0);
    }
    return count;
  }

  /** The arm down to a wrist in the engine, with its elbow wherever it is least in the way. Returns how bad that is. */
  #reach(wrist: Vector3, turned: Quaternion, side: Side, shoulder: Vector3, pose: ArmPose): number {
    let [best, least] = [ELBOWS[side], Infinity];
    const cost = (way: Triple) => {
      reachBare(wrist, turned, shoulder, outwards(side, way), pose);
      const bend = wristBend(pose);
      // An arm that comes from the top of the picture is somebody else's.
      const high = Math.max(0, new Vector3().subVectors(pose.elbow, wrist).dot(UP));
      const broken = Math.max(0, Math.hypot(bend.up, bend.side) - 0.9) * 5;
      return this.#blocked(pose) * 0.5 + Math.abs(bend.up) + Math.abs(bend.side) * 1.4 + broken + high * 14;
    };
    for (let turn = -0.4; turn <= 2.4; turn += 0.2) {
      const way: Triple = [Math.cos(turn), -0.62 * Math.cos(turn) - 0.2 * Math.sin(turn), -Math.sin(turn)];
      const now = cost(way);
      if (now < least) [best, least] = [way, now];
    }
    cost(best);
    return least;
  }

  #inFront(name: GripName, side: Side, beside: boolean, closed: number): FreeCam {
    const { thing, fingers, back } = SHOWN[name];
    const both = name === 'heavy';
    const [x, y, z] = SHOWN[name].at;
    const at: Triple = side === 'l' ? [x + 0.03, y, z * 0.86] : [x, y, z];
    const middle = NOSE.clone().add(seen(at, side));
    const grip = GRIPS[name];
    const lies = new Matrix4();
    for (const hand of both ? this.hands : this.hands.filter((one) => one.side === side)) {
      hand.mesh.visible = true;
      hand.hold(grip, thing === undefined || grip.round.length + grip.tips.length === 0 ? null : this.round(hand, thing, grip));
      hand.closed = closed;
      hand.settle();
      const pose = armPose();
      const [wrist, turned] = [new Vector3(), turnedTo(seen(fingers, hand.side), seen(back, hand.side))];
      if (both && hand.side === 'l') hand.reachFor(lies.multiply(this.#handle(thing!, 'l')), grip).decompose(wrist, turned, new Vector3());
      // An arm is no stick: where the wrist would have to bend too far, the hand comes along.
      for (let i = 0; i < 5; i++) {
        if (!both || hand.side === 'r') wrist.copy(NOSE).add(seen(at, hand.side)).sub(PALM.clone().applyQuaternion(turned));
        reachBare(wrist, turned, shoulderOf(hand.side), outwards(hand.side), pose);
        if (!both) straighter(turned, pose, 14);
      }
      if (thing !== undefined && hand.side === (both ? 'r' : side)) {
        lies.compose(wrist, turned, new Vector3(1, 1, 1)).multiply(hand.seat());
        this.put(thing, lies.multiply(this.#handle(thing, hand.side).invert()));
      }
      this.#keep(() => hand.place(pose, LOOK));
    }
    if (!beside) return { p: EYE.at, t: EYE.to, fov: EYE.fov };
    const from = middle.clone().addScaledVector(RIGHT, side === 'l' ? 0.36 : -0.36).addScaledVector(AHEAD, -0.12).addScaledVector(UP, 0.10);
    return { p: from.toArray(), t: middle.toArray(), fov: 34 };
  }

  /** The 13 mm spanner on a real bolt, wherever its room begins. */
  #onBolt(id: string, beside: boolean): FreeCam {
    const bolt = this.#bay.bolts.find(({ spot }) => spot.id === id);
    if (bolt === undefined) throw new Error(`There is no bolt "${id}", only ${SPOTS.map((spot) => spot.id).join(', ')}`);
    const hand = this.hands[bolt.spot.grips.right === undefined ? 1 : 0];
    const [low, high] = (bolt.spot.grips.right ?? bolt.spot.grips.left)!.arc;
    const out = new Vector3(0, 1, 0).applyQuaternion(bolt.object.quaternion);
    const middle = bolt.object.position.clone().addScaledVector(out, bolt.head * 0.55);
    const grip = GRIPS.spanner;
    const round = this.round(hand, 'spanner', grip);
    // Which way round the spanner lies, where in its stroke, and how far one leans over it, is up to the arm.
    let best = { at: new Matrix4(), pose: armPose(), much: Infinity };
    for (const lean of LEANS) for (const angle of [0.5, 0.15, 0.85]) for (const sign of [1, -1]) {
      const shoulder = shoulderOf(hand.side).add(leanBy([hand.side === 'l' ? -lean[0] : lean[0], lean[1], lean[2]], new Vector3()));
      const way = alongAt(out, low + (high - low) * angle);
      const [x, z] = [way.clone().negate(), out.clone().multiplyScalar(sign)];
      const at = new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z);
      at.setPosition(middle.clone().sub(RING.clone().applyMatrix4(at)));
      const pose = armPose();
      const [wrist, turned] = [new Vector3(), new Quaternion()];
      hand.reachFor(at, grip).decompose(wrist, turned, new Vector3());
      const much = this.#reach(wrist, turned, hand.side, shoulder, pose);
      if (much < best.much) best = { at, pose, much };
    }
    hand.mesh.visible = true;
    hand.hold(grip, round);
    hand.closed = 1;
    hand.settle();
    this.#keep(() => {
      hand.place(best.pose, LOOK);
      this.put('spanner', best.at);
    });
    if (!beside) return { p: EYE.at, t: EYE.to, fov: EYE.fov };
    const from = middle.clone().addScaledVector(RIGHT, -0.32).addScaledVector(AHEAD, -0.1).addScaledVector(UP, 0.12);
    return { p: from.toArray(), t: middle.toArray(), fov: 40 };
  }

  #keep(hold: () => void): void {
    const before = this.#still;
    this.#still = () => { before?.(); hold(); };
    hold();
  }

  /** Clean, or as many days of work as it takes: the last one hasn't been washed off yet. */
  wear(name: WearName): void {
    const days = { clean: 0, day: 1, month: 24 }[name];
    for (const hand of this.hands) {
      Object.assign(hand.wear, cleanWear());
      for (let day = 1; day <= days; day++) {
        wash(hand.wear, 0.95, false);
        this.#work(hand);
        if (day < days) sleep(hand.wear);
      }
      hand.plasters.clear();
      for (const plaster of plastersIn(name === 'month' ? 3 : 0, hand.side)) hand.plasters.add(plaster);
      hand.dress();
    }
  }

  /** A day under a bonnet, not the same for both hands. */
  #work({ side, wear }: LivingHand): void {
    const right = side === 'r';
    for (let i = 0; i < 5; i++) {
      soil(wear, ['thumb', 'index', 'middle'], right ? 0.30 : 0.16);
      soil(wear, ['ring', 'little', 'palm'], right ? 0.17 : 0.13);
      soil(wear, right ? ['back'] : ['index', 'palm'], 0.07);
      soil(wear, PLACES, right ? 0.10 : 0.12, 'soot');
    }
    wear.dust = 0.15;
  }

  stick(names: readonly string[]): void {
    for (const hand of this.hands) {
      hand.plasters.clear();
      for (const name of names) if (name.startsWith(`${hand.side}_`)) hand.plasters.add(name.slice(2) as PlasterName);
      hand.dress();
    }
  }

  act(name: ActName): void {
    this.clear();
    this.#acts.begin(name);
  }

  get stages(): readonly string[] {
    return this.#acts.stages;
  }

  /** Millimetres between each finger that was closed round something and the thing. */
  get gaps(): Readonly<Record<string, Record<string, number>>> {
    return Object.fromEntries([...this.#closed].map(([key, { gaps }]) => [key, Object.fromEntries(Object.entries(gaps).map(([finger, gap]) => [finger, Math.round(gap * 1e4) / 10]))]));
  }

  step(dt: number): void {
    if (this.#acts.step(dt)) return;
    for (const hand of this.hands) if (hand.mesh.visible) hand.step(dt);
    this.#still?.();
  }
}
