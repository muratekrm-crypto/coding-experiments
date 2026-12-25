/**
 * One part of the car as the hands have it: on the car, where it can be rocked a little, in a hand, which feels
 * its weight, or lying somewhere until it goes back.
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { SlotId } from '../../sim/index.ts';
import type { CarView } from '../../world/car/view.ts';
import { Carried, Wobble, clamp, mix } from '../ease.ts';
import { PART } from '../feel.ts';
import type { Goal } from '../job.ts';
import { MIRROR } from '../limb.ts';
import { AHEAD, RIGHT } from '../stand.ts';
import { inTheMirror } from './hold.ts';
import type { Taking } from './hold.ts';
import type { Shape } from './shapes.ts';

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
/** Of what makes a thing heavy, as share of an alternator. */
const LIGHTER: Readonly<Record<string, number>> = { pinch: 0.45, tube: 0.5, over: 1 };
/** Degrees something hard still leans when it touches what it is put on, and how it falls over from there. */
const TIPS = { by: 11, swings: [2.1, 0.45], still: 0.05 } as const;
/** A thing that is let go of on the car swings back, times a second, and soon has enough of it. */
const SWINGS = [6.5, 0.22] as const;

/** A place, and a way to be turned there, for the middle of a thing. */
export interface Place {
  readonly at: Vector3;
  readonly turned: Quaternion;
}

export class Thing {
  readonly slot: SlotId;
  /** Its name on the cloth. Something that has only the looks of a part, the old one or one out of a box, has another than the part. */
  readonly key: string;
  readonly shape: Shape;
  /** It has no hard edge that anything rings on. */
  readonly soft: boolean;
  /** 1 is an alternator. */
  readonly weight: number;
  object: Object3D | null = null;
  place: 'on' | 'hand' | 'lies' = 'on';
  readonly way = new Carried();
  readonly #view: CarView;
  readonly #root: Matrix4;
  readonly #turns = new Wobble();
  readonly #tips = new Wobble();
  readonly #sinks = new Wobble();
  readonly #rolls = new Wobble();
  /** What a hand or a blow does to it while it is on: metres out and aside, and radians. */
  readonly out = new Wobble();
  readonly turn = new Wobble();
  /** Where that is meant to be just now, about what it turns, and which way out is, in the world. */
  readonly rocked = { out: 0, turn: 0, along: UP.clone(), axis: RIGHT.clone(), held: false };

  constructor(shape: Shape, view: CarView, root: Matrix4, soft: boolean, copy: { readonly key: string; readonly object: Object3D } | null = null) {
    [this.slot, this.shape, this.#view, this.#root, this.soft] = [shape.slot, shape, view, root, soft];
    [this.key, this.object] = [copy?.key ?? shape.slot, copy?.object ?? null];
    const [a, b, c] = shape.sides;
    this.weight = clamp(Math.cbrt(a * b * c) * 6.2 * LIGHTER[shape.way]!, 0.15, 1.6) * (soft ? 0.5 : 1);
  }

  /** Where its own node is now. */
  matrix(into = new Matrix4()): Matrix4 {
    const node = this.object ?? this.#view.part(this.slot)!;
    node.updateWorldMatrix(true, false);
    return into.copy(node.matrixWorld);
  }

  /** The same without what the hands do to it: where it belongs just now. */
  home(into: { at: Vector3; turned: Quaternion }): void {
    const slot = this.#view.part(this.slot)!;
    const m = new Matrix4();
    if (this.object === null) {
      slot.updateWorldMatrix(true, false);
      m.copy(slot.matrixWorld);
    } else m.multiplyMatrices(this.#root, this.shape.home);
    m.decompose(into.at, into.turned, new Vector3());
    into.at.add(this.shape.middle.clone().applyQuaternion(into.turned));
  }

  get middle(): Vector3 {
    return this.shape.middle.clone().applyMatrix4(this.matrix());
  }

  /** From the car into the hands. */
  take(): void {
    if (this.object === null) this.object = this.#view.take(this.slot);
    this.place = 'hand';
    const [at, turned] = [new Vector3(), new Quaternion()];
    this.matrix().decompose(at, turned, new Vector3());
    this.way.put(at.add(this.shape.middle.clone().applyQuaternion(turned)), turned);
    for (const each of [this.#turns, this.#tips, this.#sinks, this.out, this.turn]) each.value = each.velocity = 0;
    Object.assign(this.rocked, { out: 0, turn: 0, held: false });
  }

  /** Back where it belongs: from now on the car moves it. */
  put(): void {
    if (this.object !== null) this.#view.put(this.slot, this.object);
    this.object = null;
    this.place = 'on';
    this.still();
  }

  still(): void {
    for (const each of [this.#turns, this.#tips, this.#sinks]) each.value = each.velocity = 0;
  }

  /** It lies there, as if it had done so for long. */
  lie({ at, turned }: Place): void {
    this.object ??= this.#view.take(this.slot);
    this.place = 'lies';
    this.still();
    this.way.put(at, turned);
    this.carry(0, at, turned, 0);
  }

  /** Moves it through the world. `held`: how much of its weight hangs from the hand. */
  carry(dt: number, at: Vector3, turned: Quaternion, held: number): void {
    if (dt > 0) this.way.step(dt, at, turned);
    const { velocity } = this.way;
    const heavy = held * Math.min(1, this.weight);
    const [aside, on] = [velocity.dot(RIGHT), velocity.dot(AHEAD)];
    this.#turns.step(dt, (PART.turns * 0.4 + clamp(-aside * 0.3, -0.16, 0.16)) * heavy, 2.4, 0.3);
    this.#tips.step(dt, (PART.tips + clamp(on * -0.2, -0.06, 0.08)) * heavy, 2.8, 0.34);
    this.#sinks.step(dt, -PART.sinks * heavy, 2.2, 0.42);
    this.#show();
  }

  /** It has touched what it is put on, and tips over the last bit. `false` once it is still. */
  settle(dt: number, fresh: boolean, rest: Place): boolean {
    if (fresh) Object.assign(this.#rolls, { value: this.soft ? 0.25 : 1, velocity: 0 });
    const share = this.#rolls.step(dt, 0, ...TIPS.swings);
    const { at, turned } = this.touches(rest, Math.abs(share));
    this.way.put(at, turned);
    this.carry(dt, at, turned, 0);
    return Math.abs(share) > TIPS.still || Math.abs(this.#rolls.velocity) > 0.8;
  }

  /** How it is when it meets the ground: on the edge that is nearer to whoever holds it. */
  touches({ at, turned }: Place, share = this.soft ? 0.25 : 1): Place {
    const by = (share * TIPS.by * Math.PI) / 180 / (1 + this.shape.sides[0] * 3);
    const half = this.shape.sides[1] / 2;
    return {
      at: at.clone().addScaledVector(UP, Math.sin(by) * half * 0.7),
      turned: new Quaternion().setFromAxisAngle(RIGHT, by).multiply(turned),
    };
  }

  #show(): void {
    const { object, shape: { middle } } = this;
    if (object === null) return;
    const turned = new Quaternion().setFromAxisAngle(AHEAD, this.#turns.value)
      .multiply(new Quaternion().setFromAxisAngle(RIGHT, this.#tips.value)).multiply(this.way.turned);
    object.quaternion.copy(turned);
    object.position.copy(middle).applyQuaternion(turned).negate().add(this.way.at);
    object.position.y += this.#sinks.value;
    object.updateMatrixWorld(true);
  }

  /** What hands and blows do to it while it is on the car. */
  rock(dt: number): void {
    const { rocked } = this;
    if (rocked.held) {
      this.out.step(dt, rocked.out, 9, 0.6);
      this.turn.step(dt, rocked.turn, 9, 0.6);
    } else {
      this.out.step(dt, 0, ...SWINGS);
      this.turn.step(dt, 0, ...SWINGS);
    }
  }

  get rests(): boolean {
    return !this.rocked.held && [this.out, this.turn].every(({ value, velocity }) => Math.abs(value) < 1e-5 && Math.abs(velocity) < 1e-3);
  }

  /** Right after the car has moved by itself: that comes on top. */
  nudge(): void {
    if (this.object !== null || (this.out.value === 0 && this.turn.value === 0)) return;
    const node = this.#view.part(this.slot)!;
    const { along, axis } = this.rocked;
    node.updateWorldMatrix(true, false);
    const middle = this.shape.middle.clone().applyMatrix4(node.matrixWorld);
    const spin = new Quaternion().setFromAxisAngle(axis, this.turn.value);
    const by = new Matrix4().compose(middle.clone().addScaledVector(along, this.out.value), spin, ONE).multiply(new Matrix4().makeTranslation(-middle.x, -middle.y, -middle.z));
    by.multiply(node.matrixWorld);
    if (node.parent !== null) by.premultiply(node.parent.matrixWorld.clone().invert());
    by.decompose(node.position, node.quaternion, new Vector3());
    node.updateMatrixWorld(true);
  }

  /** A blow that sets it swinging, in metres a second. */
  knock(along: Vector3, much: number): void {
    this.rocked.along.copy(along);
    this.out.velocity += much;
    this.turn.velocity += much * 6;
  }
}

/** Puts a hand where it has something that is at `matrix` now, `off` metres clear of it. With `other` it is on its way from one hold to another. */
export function handOn(hold: Taking, matrix: Matrix4, into: Goal, off = 0, other: { readonly hold: Taking; readonly share: number } | null = null): void {
  const home = hold.side === 'left' ? inTheMirror(matrix) : matrix;
  const [at, turned, lean] = [hold.at.clone(), hold.turned.clone(), hold.lean.clone()];
  let { elbow } = hold;
  let shown = hold;
  if (other !== null && other.share > 0) {
    const { hold: next, share } = other;
    at.lerp(next.at, share);
    turned.slerp(next.turned, share);
    lean.lerp(next.lean, share);
    elbow = mix(elbow, next.elbow, share);
    if (share > 0.5) shown = next;
  }
  at.applyMatrix4(home);
  turned.premultiply(new Quaternion().setFromRotationMatrix(home));
  into.out.set(0, 1, 0).applyQuaternion(turned);
  into.along.set(1, 0, 0).applyQuaternion(turned);
  const back = new Vector3(0, 0, 1).applyQuaternion(turned);
  into.at.copy(at).addScaledVector(into.out, off * 0.8).addScaledVector(back, off * 0.6);
  into.lean.copy(lean);
  into.clear.copy(into.out).multiplyScalar(0.05).addScaledVector(back, 0.05);
  into.clear.y = Math.max(into.clear.y, 0.05);
  Object.assign(into, { hold: shown.hold, elbow });
  if (hold.side === 'right') return;
  into.at.applyMatrix4(MIRROR);
  for (const way of [into.out, into.along, into.clear]) {
    const long = way.length();
    way.transformDirection(MIRROR).multiplyScalar(long);
  }
}
