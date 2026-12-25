/**
 * What one finds things out with, besides one's fingers: it stands beside the dish, a hand takes it, has it
 * for as long as it likes, and puts it back where it was. Nothing here comes flying, and nothing is ever lost.
 */
import { Box3, Matrix4, Mesh, Object3D, Quaternion, Ray, Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';
import type { Pointer } from '../../../input/pointer.ts';
import { Sparse } from '../../../world/fx/sparse.ts';
import type { Stage } from '../../../world/render/stage.ts';
import { clamp, soft } from '../../ease.ts';
import type { Hold } from '../../holds.ts';
import type { Goal, Hint, Job } from '../../job.ts';
import type { Limb } from '../../limb.ts';
import type { Model } from '../../model.ts';
import { AHEAD, RIGHT, whereverIStand } from '../../stand.ts';
import type { Work } from '../../work.ts';
import type { Doing, Under, Verb } from '../verb.ts';
import type { Verbs } from '../verbs.ts';
import type { Head } from './head.ts';
import { leansAt } from './place.ts';

/**
 * Middle along x and z of the car, turned by so many degrees. It stands on whatever is highest there, or so many
 * metres above that. Where one stands who has no such place it stays where it is in front.
 */
export type Home = readonly [x: number, z: number, turn: number, over?: number];

export interface PieceSpec {
  readonly name: string;
  readonly hold: Hold;
  /** Metres from its foot to its top, and from its middle to its side; `along` says it lies on its side, that long either way. */
  readonly tall: number;
  readonly wide: number;
  readonly along?: number;
  /** The way of the thing that looks away from the hand which holds it. It is put down so that a hand gets to it, whatever its homes say. */
  readonly faces?: Vector3;
  /** One for every place to stand, by its name. */
  readonly homes: Readonly<Record<string, Home>>;
  /** What it says when it is put down, by what it is made of. */
  readonly sounds: Parameters<Work['foley']['knock']>[0];
}

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
/** Metres above the floor that nothing one stands a bottle on reaches. The open bonnet hangs over that. */
export const ABOVE = 1.1;
/** Metres a hand waits in front of it, and beside it that still count for the pointer. */
const WAITS = 0.035;
const NEAR = 0.012;
/** Seconds: the fingers close, they open again, and what has been let go in a hurry settles. */
const [CLOSES, OPENS, SETTLES] = [0.13, 0.1, 0.16];
/** Metres from the shoulder to a wrist that still holds something with ease. */
const ARM = 0.66;
const THERE = 0.007;
/** Metres a simpler copy may be off, for the simplest quality. In a hand everything is whole. */
const SPARES = 0.0016;
const LATE = 0.6;

const [m, n] = [new Matrix4(), new Matrix4()];

/** Where a right hand looks that holds something upright: to the other side, and a little into the car. */
export const lookOut = (): Vector3 => RIGHT.clone().multiplyScalar(-0.86).add(AHEAD.clone().setY(0).normalize().multiplyScalar(0.5)).setY(0).normalize();

/** Upright, with that way of a thing turned to where a hand looks. */
export function towards(faces: Vector3, out = lookOut()): Quaternion {
  return new Quaternion().setFromAxisAngle(UP, Math.atan2(out.x, out.z) - Math.atan2(faces.x, faces.z));
}

/** The biggest mesh of a thing: its shadow does for all of it. */
function biggest(object: Object3D): Mesh<BufferGeometry> | null {
  let [best, size] = [null as Mesh<BufferGeometry> | null, -1];
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const long = new Box3().setFromBufferAttribute((child as Mesh<BufferGeometry>).geometry.getAttribute('position') as BufferAttribute).getSize(new Vector3()).length();
    if (long > size) [best, size] = [child as Mesh<BufferGeometry>, long];
  });
  return best;
}

/** Past the edge of the picture by this share of it a shoulder is out of it, and all the cloth round it. */
const PAST = 0.15;

/**
 * As much of a lean as keeps the shoulder out of the picture. The arm is stretched for the rest, and that nobody sees:
 * a sleeve that ends before one's eyes everybody does.
 */
function leansOut(shoulder: Vector3, lean: Vector3, pointer: Pointer): Vector3 {
  const { size } = pointer;
  for (let share = 1; share > 0; share -= 0.125) {
    const seen = pointer.screen(shoulder.clone().addScaledVector(lean, share));
    if (seen === null || seen.y > size.y * (1 + PAST) || seen.x > size.x * (1 + PAST) || seen.x < -size.x * PAST) return lean.multiplyScalar(share);
  }
  return lean.set(0, 0, 0);
}

export class Piece {
  readonly spec: PieceSpec;
  readonly object: Object3D;
  /** Where it stands when nobody has it. */
  readonly home = new Matrix4();
  /** Seen from it, where a hand takes it. */
  readonly #grip: Matrix4;
  readonly #pointer: Pointer;
  readonly #spare: Sparse | null;
  /** Seconds it has been on its way home alone, from there. */
  #alone: { t: number; readonly at: Vector3; readonly turned: Quaternion } | null = null;
  held = false;

  constructor(spec: PieceSpec, object: Object3D, grip: Matrix4, pointer: Pointer) {
    [this.spec, this.object, this.#grip, this.#pointer] = [spec, object, grip, pointer];
    object.matrixAutoUpdate = false;
    const shadow = biggest(object);
    this.#spare = shadow === null ? null : new Sparse(object, { off: SPARES, shadow });
  }

  /** Few triangles while it stands there, where there are few to spend. */
  spares(on: boolean): void {
    if (this.#spare !== null) this.#spare.on = on && !this.held;
  }

  /** The hand, as a goal, that has this piece there. `side` of the hand is the right one. */
  hand(limb: Limb, there: Matrix4, into: Goal, closed: number, where: string, leans = true): void {
    limb.hand.reachFor(m.multiplyMatrices(there, this.#grip), this.spec.hold.grip, n);
    into.at.setFromMatrixPosition(n);
    into.along.setFromMatrixColumn(n, 0);
    into.out.setFromMatrixColumn(n, 1);
    // An arm is only so long. For the rest the whole body leans over.
    // The head may have taken the shoulders along already.
    const shoulder = limb.shoulder().add(limb.aside);
    const far = into.at.clone().sub(shoulder);
    const more = Math.max(0, far.length() - ARM);
    far.setLength(more);
    // Somebody who only thinks about it stays where they are, and holds it as near as they get.
    if (leans) into.lean.copy(leansOut(shoulder, far, this.#pointer));
    else {
      into.lean.set(0, 0, 0);
      into.at.sub(far);
    }
    Object.assign(into, { hold: this.spec.hold, closed, where, elbow: 0 });
  }

  /** Where it is in the hand that has it. */
  inHand(limb: Limb, into: Matrix4): Matrix4 {
    const { hand } = limb;
    into.copy(hand.palm).multiply(hand.seat(this.spec.hold.grip, m)).multiply(m.copy(this.#grip).invert());
    // Hands and all that is in them sway together.
    return into.premultiply(hand.mesh.parent!.matrixWorld);
  }

  /** A hand has something better to do, and what it had goes the last bit by itself. */
  drop(): void {
    if (!this.held) return;
    this.held = false;
    const [at, turned] = [new Vector3(), new Quaternion()];
    this.object.matrix.decompose(at, turned, new Vector3());
    this.#alone = { t: 0, at, turned };
  }

  /** Nobody has it, and it isn't on its way anywhere. */
  stays(): void {
    this.held = false;
    this.#alone = null;
  }

  show(dt: number, limb: Limb): void {
    if (this.held) this.inHand(limb, this.object.matrix);
    else if (this.#alone !== null) {
      this.#alone.t += dt;
      const share = soft(this.#alone.t / SETTLES);
      const [at, turned] = [new Vector3(), new Quaternion()];
      this.home.decompose(at, turned, new Vector3());
      this.object.matrix.compose(this.#alone.at.clone().lerp(at, share), this.#alone.turned.clone().slerp(turned, share), ONE);
      if (share >= 1) this.#alone = null;
    } else this.object.matrix.copy(this.home);
    this.object.matrixWorldNeedsUpdate = true;
  }

  /** Whether it is meant where it stands. Metres along the ray, or null. */
  under({ origin, direction }: Ray): number | null {
    const { tall, wide, along } = this.spec;
    const half = along ?? tall / 2 - wide;
    const way = new Vector3(along === undefined ? 0 : 1, along === undefined ? 1 : 0, 0).transformDirection(this.home);
    const middle = new Vector3(0, along === undefined ? tall / 2 : wide, 0).applyMatrix4(this.home);
    // Nearest to each other: the ray and the line through the thing.
    const [w, b] = [origin.clone().sub(middle), direction.dot(way)];
    const [d, e] = [w.dot(direction), w.dot(way)];
    const on = clamp(Math.abs(1 - b * b) < 1e-6 ? 0 : (e - b * d) / (1 - b * b), -half, half);
    const at = middle.addScaledVector(way, on);
    const far = at.clone().sub(origin).dot(direction);
    return far > 0 && at.distanceTo(origin.clone().addScaledVector(direction, far)) < wide + NEAR ? far : null;
  }
}

/** Goes and gets it, or puts it back. */
class Way implements Job {
  readonly side = 'right';
  readonly #kit: Kit;
  readonly #piece: Piece;
  readonly #back: boolean;
  #time = 0;
  #there = false;

  constructor(kit: Kit, piece: Piece, back: boolean) {
    [this.#kit, this.#piece, this.#back] = [kit, piece, back];
  }

  step(dt: number, into: Goal): boolean {
    const { work } = this.#kit;
    const piece = this.#piece;
    this.#time += dt;
    const { right } = work.limbs;
    if (!this.#there) {
      piece.hand(right, piece.home, into, this.#back ? 1 : 0, this.#back ? `home ${piece.spec.name}` : `take ${piece.spec.name}`);
      if (!work.there(THERE) && this.#time < LATE) return true;
      [this.#there, this.#time] = [true, 0];
      const at = piece.home.elements.slice(12, 15) as [number, number, number];
      if (this.#back) {
        work.foley.part.set('car', 0.09, piece.spec.sounds, at);
        piece.held = false;
      } else work.foley.cloth(0.14, at);
    }
    piece.hand(right, piece.home, into, this.#back ? 0 : 1, this.#back ? `home ${piece.spec.name}` : `take ${piece.spec.name}`);
    if (this.#time < (this.#back ? OPENS : CLOSES)) return true;
    if (!this.#back) this.#kit.has(piece);
    return false;
  }

  leave(): void {
    if (this.#back) this.#piece.drop();
  }
}

export class Kit implements Verb {
  readonly id = 'kit';
  /** What stands in front of a part is meant before it. */
  readonly feels = true;
  readonly work: Work;
  /** Of whoever holds these things. */
  readonly head: Head;
  readonly pieces = new Map<string, Piece>();
  readonly #verbs: Verbs;
  readonly #stage: Stage;
  readonly #tools: Model;
  /** Whether there is a car to stand on. */
  #there = false;

  constructor(verbs: Verbs, stage: Stage, tools: Model, head: Head) {
    [this.#verbs, this.work, this.#stage, this.#tools, this.head] = [verbs, verbs.work, stage, tools, head];
    // Nobody means a bolt through a bottle that stands in front of it. Who goes along a row of them does.
    const { ways } = verbs;
    const [bolt, meant] = [ways.under.bind(ways), ways.meant.bind(ways)];
    ways.under = (ray, near, like = null) => (like === null && this.under(ray) !== null ? null : bolt(ray, near, like));
    ways.meant = (ray) => (this.under(ray) === null ? meant(ray) : null);
    whereverIStand(() => {
      if (this.#there) for (const piece of this.pieces.values()) this.#stands(piece);
    });
  }

  /** One more thing that stands there. `object` has its foot where it begins, as the pack has it. */
  add(spec: PieceSpec, object: Object3D, grip: Matrix4 = this.gripOf(spec.name)): Piece {
    const piece = new Piece(spec, object, grip, this.#verbs.player.pointer);
    this.pieces.set(spec.name, piece);
    object.visible = false;
    this.#stage.join(object);
    return piece;
  }

  gripOf(name: string): Matrix4 {
    const { position, quaternion } = this.#tools.node(`grip:${name}`);
    return new Matrix4().compose(position, quaternion, ONE);
  }

  #stands(piece: Piece): void {
    const { homes } = piece.spec;
    const [x, z, turn, over = 0] = homes[leansAt(this.#verbs) ?? ''] ?? homes['bay_front']!;
    const root = this.#verbs.view.root.matrixWorld;
    const under = (at: Vector3): Vector3 => at.setY(at.y - (this.#verbs.bench.tris.cast(at, new Vector3(0, -1, 0), 1.2) ?? 0.44) + over);
    const turned = piece.spec.faces !== undefined ? towards(piece.spec.faces)
      : new Quaternion().setFromRotationMatrix(root).multiply(new Quaternion().setFromAxisAngle(UP, (turn * Math.PI) / 180));
    const at = new Vector3(x, ABOVE, z).applyMatrix4(root);
    const { along } = piece.spec;
    if (along === undefined) return void piece.home.compose(under(at), turned, ONE);
    // What lies there lies on both its ends.
    const way = new Vector3(along * 0.8, 0, 0).applyQuaternion(turned);
    const [low, high] = [under(at.clone().sub(way)), under(at.clone().add(way))];
    const slope = new Quaternion().setFromUnitVectors(way.normalize(), high.clone().sub(low).normalize());
    piece.home.compose(low.lerp(high, 0.5), slope.multiply(turned), ONE);
  }

  /** The hand is round it. */
  has(piece: Piece): void {
    this.#verbs.take(piece.spec.name);
    piece.held = true;
    this.work.note('took', piece.spec.name);
  }

  get held(): Piece | null {
    for (const piece of this.pieces.values()) if (piece.held) return piece;
    return null;
  }

  /** What stands there. `homes`: the empty place of what is in the hand counts as well. */
  under(ray: Ray, homes = false): Piece | null {
    let [best, far] = [null as Piece | null, Infinity];
    for (const piece of this.pieces.values()) {
      if (piece.held && !homes) continue;
      const at = piece.under(ray);
      if (at !== null && at < far) [best, far] = [piece, at];
    }
    return best;
  }

  /** A press on one of these places: takes what stands there, or puts back what belongs there. */
  grab({ ray }: Under): Doing | null {
    const piece = this.under(ray, true);
    if (piece === null) return null;
    if (piece.held) this.#verbs.take(null);
    else {
      // One hand, one thing.
      if (this.#verbs.tool !== null) this.#verbs.take(null);
      this.work.start(new Way(this, piece, false));
    }
    return { click: { spec: { within: Infinity, slop: Infinity } } };
  }

  hover({ ray }: Under): Hint | null {
    const piece = this.under(ray);
    if (piece === null) return null;
    return (into) => {
      piece.hand(this.work.limbs.right, piece.home, into, 0, `at ${piece.spec.name}`);
      into.at.addScaledVector(into.out, WAITS);
    };
  }

  putDown(): boolean {
    const piece = this.held;
    if (piece === null) return false;
    this.work.start(new Way(this, piece, true));
    return true;
  }

  /** They stood on it. */
  leaves(): void {
    this.#there = false;
    for (const piece of this.pieces.values()) {
      piece.stays();
      piece.object.visible = false;
    }
  }

  /** Another car may stand elsewhere, and nothing flies there from the last one. */
  recall(): void {
    this.#there = true;
    for (const piece of this.pieces.values()) {
      piece.stays();
      piece.object.visible = true;
      this.#stands(piece);
    }
  }

  /** A place on it that nothing else stands in front of. */
  point(name: string): Vector3 | null {
    const piece = this.pieces.get(name);
    if (piece === undefined) return null;
    const { tall, wide, along } = piece.spec;
    const { eye } = this.#verbs.player.rig;
    const places = [0.55, 0.75, 0.35, 0.92].map((share) => new Vector3(0, along === undefined ? tall * share : wide, 0).applyMatrix4(piece.home));
    return places.find((at) => this.under(new Ray(eye.clone(), at.clone().sub(eye).normalize()), true) === piece) ?? places[0]!;
  }

  /** Every frame, in a hand or not. */
  shows(dt: number): void {
    for (const piece of this.pieces.values()) {
      piece.show(dt, this.work.limbs.right);
      piece.spares(this.#stage.quality === 'low');
    }
  }
}
