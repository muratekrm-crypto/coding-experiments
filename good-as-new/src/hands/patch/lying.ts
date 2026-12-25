/**
 * What somebody has fetched, on the cloth beside the engine. A roll or a packet stays there while a hand takes a
 * piece of it, and what there is only one of is gone when it has been used.
 */
import { Box3, Matrix4, Mesh, Quaternion, Raycaster, Vector3 } from 'three';
import type { Intersection, Object3D, Ray } from 'three';
import type { Pointer } from '../../input/pointer.ts';
import type { MaterialId } from '../../sim/index.ts';
import type { Stage } from '../../world/render/stage.ts';
import { elbowOf, elbowTo } from '../arm.ts';
import { soft } from '../ease.ts';
import { GRIPS } from '../grips.ts';
import type { GripName } from '../grips.ts';
import type { Hold } from '../holds.ts';
import type { Goal } from '../job.ts';
import type { Limb } from '../limb.ts';
import type { Model } from '../model.ts';
import { Piece } from '../verbs/feel/kit.ts';
import type { Verbs } from '../verbs/verbs.ts';
import { STUFFS, toolOf } from './stuffs.ts';

const ONE = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);
/** Metres round it that still mean it, and that a cloth is thick. */
const [NEAR, THICK] = [0.009, 0.002];
/** Metres beside something thin that still are on it. */
const SLIM = 0.008;
/** Metres over the ground from where somebody looks what is under it, the share of its half that it stands on, and how far it follows an edge down. */
const [ABOVE, SOLE, DROPS] = [1.4, 0.4, 0.012];
/** Metres by which something counts as further away that a ray only passes. */
const MISSED = 0.2;
/** Metres over the dish and under it where the car still is what it lies on. */
const CLOSE = 0.09;
/** Metres from the middle of the cloth to its ends and edges, how far something may stick out over them, and between two places that are tried. */
const [LONG, DEEP, HANGS, FINE] = [0.13, 0.066, 0.035, 0.01];
/** What a square metre costs on top of a part, on top of another thing, and in the air: nobody lays anything on a part if there is room beside it. */
const [ON_PART, ON_THING, IN_AIR] = [4, 1.5, 0.2];
/** Metres one thing lies higher than what is under it, and seconds in which somebody shoves it aside. */
const [HIGHER, SHOVES] = [0.012, 0.22];
/** Metres from a shoulder to a wrist that still holds something with ease, and that somebody leans over at most for the rest. */
const [ARM, LEANS] = [0.66, 0.3];
/** Degrees: it hangs, or the arm is in front of whatever the hand does. */
const ELBOW = -62;
const NOWHERE = new Vector3();
/** Radians a wrist is bent and still at ease. For more than that, somebody takes the thing another way. */
const EASE = 0.95;
/** Times one feels for the way that suits an elbow, which goes along with the hand. */
const FEELS = 4;
/** Seconds in which fingers roll something round to how it is to lie. */
const ROLLS = 0.09;
/** Radians nobody lays anything down straighter than. */
const ASKEW = 0.13;

/** Of its length and its breadth, for whoever looks for a corner of it. */
const SHARES = [0, 0.22, -0.22, 0.42, -0.42] as const;

/** What something takes up, seen from above, in the metres of the cloth: its middle, and how wide and deep it is. */
export interface Plot {
  readonly x: number;
  readonly z: number;
  readonly wide: number;
  readonly deep: number;
}

/** Square metres that both of them take up. */
export const shared = (a: Plot, b: Plot): number =>
  Math.max(0, Math.min(a.x + a.wide / 2, b.x + b.wide / 2) - Math.max(a.x - a.wide / 2, b.x - b.wide / 2))
  * Math.max(0, Math.min(a.z + a.deep / 2, b.z + b.deep / 2) - Math.max(a.z - a.deep / 2, b.z - b.deep / 2));

const CLOTH: Plot = { x: 0, z: 0, wide: 2 * LONG, deep: 2 * DEEP };

/** The best place there is for something of that size, straight or turned round. */
export function roomFor([long, short]: readonly [number, number], parts: readonly Plot[], things: readonly Plot[]): Plot & { readonly turned: boolean } {
  let [best, least] = [{ x: 0, z: 0, wide: long, deep: short, turned: false }, Infinity];
  for (const turned of [false, true]) {
    const [wide, deep] = turned ? [short, long] : [long, short];
    const [far, out] = [Math.max(0, LONG + HANGS - wide / 2), Math.max(0, DEEP + HANGS - deep / 2)];
    for (let x = far; x >= -far; x -= FINE) for (let z = -out; z <= out; z += FINE) {
      const plot = { x, z, wide, deep, turned };
      const on = (all: readonly Plot[]): number => all.reduce((sum, one) => sum + shared(plot, one), 0);
      const cost = ON_PART * on(parts) + ON_THING * on(things) + IN_AIR * (wide * deep - shared(plot, CLOTH));
      if (cost < least - 1e-9) [best, least] = [plot, cost];
    }
  }
  return best;
}

const [caster, down] = [new Raycaster(), new Vector3(0, -1, 0)];

/** How far a hand whose arm goes off towards `fore` has to turn, about `up` first and then over, so that its elbow can be towards `elbow`. */
function eased(fore: Vector3, elbow: Vector3, up: Vector3, into: Quaternion): Quaternion {
  const [level, there] = [fore, elbow].map((way) => way.clone().addScaledVector(up, -way.dot(up))) as [Vector3, Vector3];
  into.setFromAxisAngle(up, Math.atan2(up.dot(level.clone().cross(there)), level.dot(there)));
  const now = fore.clone().applyQuaternion(into);
  const over = now.angleTo(elbow) - EASE;
  return over > 0 ? into.premultiply(new Quaternion().setFromAxisAngle(now.cross(elbow).normalize(), over)) : into;
}

/** How high and how steep it is there, in the space of the cloth: on the cloth, or on the car where that ends. */
function restsOn({ x, z, wide, deep }: Plot, { cloth, dish, tris }: Verbs['bench']): { readonly high: number; readonly up: Vector3 } {
  const ground = cloth.getWorldPosition(new Vector3()).y;
  const high = [-1, 0, 1].map((i) => [-1, 0, 1].map((j) => {
    const from = new Vector3(x + i * SOLE * wide, 0, z + j * SOLE * deep).applyMatrix4(cloth.matrixWorld).setY(ground + ABOVE);
    caster.set(from, down);
    const [hit] = caster.intersectObject(cloth, false);
    if (hit !== undefined) return hit.point.y + THICK - ground;
    // Not from as high as that: the bonnet may be over it.
    const far = tris.cast(from.setY(dish.position.y + CLOSE), down, 2 * CLOSE);
    return far === null ? null : from.y - far - ground;
  }));
  const known = high.flat().filter((one) => one !== null);
  const middle = known.reduce((sum, one) => sum + one, 0) / Math.max(1, known.length);
  // What hangs over the edge of a wing has nothing under it there.
  const at = (i: number, j: number): number => Math.max(high[i + 1]![j + 1] ?? middle, middle - DROPS);
  const slope = (side: (n: number, k: number) => number, long: number): number => [-1, 0, 1].reduce((sum, k) => sum + side(1, k) - side(-1, k), 0) / 3 / (2 * SOLE * long);
  const [sx, sz] = [slope((n, k) => at(n, k), wide), slope((n, k) => at(k, n), deep)];
  const lift = Math.max(...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => at(i, j) - sx * i * SOLE * wide - sz * j * SOLE * deep)));
  return { high: lift, up: new Vector3(-sx, 1, -sz).normalize() };
}

/** Fingers that close on nothing in particular: a strip, a wad, a lump. */
const holdOf = (name: unknown): Hold => ({ grip: GRIPS[typeof name === 'string' && name in GRIPS ? name as GripName : 'nut'], round: null });

export class Lying {
  readonly stuff: MaterialId;
  /** What a hand has of it. */
  readonly piece: Piece;
  /** What stays there meanwhile, or null if that is all of it. */
  readonly rest: Mesh | null;
  /** What it takes up on the cloth, once it lies there. */
  plot: Plot | null = null;
  readonly #box: Box3;
  /** Seen from it, where a hand takes it. */
  readonly #grip: Matrix4;
  readonly #stage: Stage;
  /** How it lies on the cloth, wherever that is, and how it lay before somebody shoved it aside. */
  readonly #lies = { at: new Vector3(), turn: new Quaternion() };
  /** Its shape, for a ray that comes to where it lies. */
  readonly #probe = new Mesh();
  readonly #lay = { at: new Vector3(), turn: new Quaternion(), t: 1 };
  /** How far the hand is turned that has it, or goes there, seen from the thing: now, and when the fingers closed on it. */
  readonly #held = { now: new Quaternion(), since: new Quaternion() };

  constructor(stuff: MaterialId, stage: Stage, pack: Model, pointer: Pointer) {
    [this.stuff, this.#stage] = [stuff, stage];
    const { takes, sounds } = STUFFS[stuff]!;
    const whole = takes === 'take';
    const name = whole ? stuff : `piece_${stuff}`;
    const make = (which: string): Mesh => {
      const mesh = new Mesh(pack.geometry(which), stage.materials.set());
      mesh.name = `patching ${which}`;
      mesh.matrixAutoUpdate = false;
      stage.join(mesh);
      stage.scene.add(mesh);
      return mesh;
    };
    const { position, quaternion } = pack.node(`grip:${name}`);
    this.#grip = new Matrix4().compose(position, quaternion, ONE);
    const geometry = pack.geometry(`take:${stuff}`);
    geometry.computeBoundingBox();
    this.#box = geometry.boundingBox!;
    this.#probe.geometry = geometry;
    const size = this.#box.getSize(new Vector3());
    const object = make(whole ? `take:${stuff}` : name);
    this.piece = new Piece({ name: toolOf(stuff), hold: holdOf(pack.props(`grip:${name}`)['hold']), tall: size.y, wide: Math.max(size.x, size.z) / 2, homes: {}, sounds }, object, this.#grip, pointer);
    this.rest = whole ? null : make(`take:${stuff}`);
  }

  /** Metres it takes up, long side and short side. */
  get size(): readonly [number, number] {
    const { x, z } = this.#box.getSize(new Vector3());
    return [x, z];
  }

  /** Lies down there, on whatever lies there already. If it lay somewhere else, somebody shoves it over. */
  lies(plot: Plot & { readonly turned: boolean }, things: readonly Plot[], { bench }: Verbs): void {
    const { high, up } = restsOn(plot, bench);
    const at = new Vector3(plot.x, high + HIGHER * things.filter((one) => shared(plot, one) > 1e-4).length, plot.z);
    const turn = new Quaternion().setFromAxisAngle(UP, (plot.turned ? Math.PI / 2 : 0) + ASKEW * Math.sin(5 * this.stuff.length + this.stuff.charCodeAt(0)))
      .premultiply(new Quaternion().setFromUnitVectors(UP, up));
    Object.assign(this.#lay, { at: this.#lies.at.clone(), turn: this.#lies.turn.clone(), t: this.plot === null ? 1 : 0 });
    this.#lies.at.copy(at);
    this.#lies.turn.copy(turn);
    this.plot = plot;
  }

  /** Goes wherever the cloth goes. */
  #stays(dt: number, cloth: Object3D): void {
    this.#lay.t = Math.min(1, this.#lay.t + dt / SHOVES);
    const t = soft(this.#lay.t);
    this.piece.home.compose(this.#lay.at.clone().lerp(this.#lies.at, t), this.#lay.turn.clone().slerp(this.#lies.turn, t), ONE).premultiply(cloth.matrixWorld);
    if (this.rest === null) return;
    this.rest.matrix.copy(this.piece.home);
    this.rest.matrixWorldNeedsUpdate = true;
    this.rest.visible = cloth.visible;
  }

  /** Metres along a ray to it, where it lies. One that goes through the hole of a roll, or passes it by a little, still means it, unless there is something else that it hits. */
  under(ray: Ray): number | null {
    const own = ray.clone().applyMatrix4(this.piece.home.clone().invert());
    const near = own.intersectBox(this.#box.clone().expandByScalar(NEAR), new Vector3());
    if (near === null) return null;
    const hits: Intersection[] = [];
    caster.ray.copy(own);
    this.#probe.raycast(caster, hits);
    if (hits.length > 0) return Math.min(...hits.map(({ distance }) => distance));
    // Nobody hits a wire with a pointer. Whoever comes as close as that has meant it, even with something else behind it.
    const corners = this.#probe.geometry.getAttribute('position');
    let [far, off] = [0, SLIM ** 2];
    const [corner, along] = [new Vector3(), new Vector3()];
    for (let i = 0; i < corners.count; i++) {
      own.closestPointToPoint(corner.fromBufferAttribute(corners, i), along);
      const by = along.distanceToSquared(corner);
      if (by < off) [far, off] = [along.distanceTo(own.origin), by];
    }
    return far > 0 ? far : own.origin.distanceTo(near) + MISSED;
  }

  /** Its middle, and then more and more of its edges. */
  get places(): readonly Vector3[] {
    const [middle, size] = [this.#box.getCenter(new Vector3()), this.#box.getSize(new Vector3())];
    return SHARES.flatMap((x) => SHARES.map((z) => new Vector3(middle.x + x * size.x, middle.y, middle.z + z * size.z)))
      .sort((a, b) => a.distanceTo(middle) - b.distanceTo(middle)).concat(this.#corners(24)).map((at) => at.applyMatrix4(this.piece.home));
  }

  /** So many of its corners, from everywhere on it. A ring has nothing but these. */
  #corners(many: number): Vector3[] {
    const all = this.#probe.geometry.getAttribute('position');
    return Array.from({ length: many }, (_, i) => new Vector3().fromBufferAttribute(all, Math.floor((i / many) * all.count)));
  }

  /**
   * The hand of an arm, either of them, as a goal, that has this there. It comes from where its elbow is, whichever way
   * round the thing is: nobody reaches round behind something because it happens to lie that way.
   */
  hand(limb: Limb, there: Matrix4, into: Goal, { closed, where, leans = true }: { readonly closed: number; readonly where: string; readonly leans?: boolean }): void {
    const left = limb.side === 'left';
    const { grip } = this.piece.spec.hold;
    const { now } = this.#held;
    const [base, up] = [new Quaternion().setFromRotationMatrix(there), new Vector3().setFromMatrixColumn(there, 1).normalize()];
    const [middle, turn] = [new Vector3().setFromMatrixPosition(this.#grip).applyMatrix4(there), new Quaternion()];
    const straight = limb.hand.reachFor(there.clone().multiply(this.#grip), grip);
    const [from, fore] = [new Vector3().setFromMatrixPosition(straight).sub(middle), new Vector3().setFromMatrixColumn(straight, 2)];
    // An arm that would be a strange sight hangs down further than it was asked to (`limb.ts`). Whoever is there by now knows where it is.
    const { wrist, elbow: own } = limb.seen;
    const [mine, sure] = [own.sub(wrist).normalize(), limb.to.endsWith(where) ? 1 - soft(limb.carried.share) : 0];
    const [hangs, elbow, shoulder, lean] = [limb.mirror(elbowTo(ELBOW), true).setLength(elbowTo(ELBOW).length()), new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < FEELS; i++) {
      into.at.copy(from).applyQuaternion(turn).add(middle);
      // An arm is only so long. For the rest somebody leans over, or doesn't get there.
      shoulder.copy(limb.root(NOWHERE)).add(limb.aside);
      lean.copy(into.at).sub(shoulder);
      lean.setLength(Math.max(0, lean.length() - ARM));
      if (leans) shoulder.add(lean.clampLength(0, LEANS));
      else into.at.sub(lean);
      elbowOf(shoulder, into.at, fore.clone().applyQuaternion(turn), hangs, elbow);
      if (i < FEELS - 1) eased(fore, elbow.sub(into.at).normalize().lerp(mine, sure).normalize(), up, turn);
    }
    now.copy(base).invert().multiply(turn).multiply(base);
    // From thumb to little finger, which is the other way round.
    into.along.setFromMatrixColumn(straight, 0).multiplyScalar(left ? -1 : 1).applyQuaternion(turn);
    into.out.setFromMatrixColumn(straight, 1).applyQuaternion(turn);
    if (leans) into.lean.copy(limb.mirror(lean.clone(), true)).setLength(lean.length());
    else into.lean.set(0, 0, 0);
    Object.assign(into, { hold: this.piece.spec.hold, closed, where, elbow: ELBOW });
  }

  /** The fingers close on it as it lies there, or, bit by bit, turn it so that it can lie down like that. */
  settles(dt = Infinity): void {
    this.#held.since.slerp(this.#held.now, 1 - Math.exp(-dt / ROLLS));
  }

  /** Where it is in the hand of that arm. */
  #inHand(limb: Limb): Matrix4 {
    const round = new Vector3().setFromMatrixPosition(this.#grip);
    const back = this.#held.since.clone().invert();
    return this.piece.inHand(limb, new Matrix4()).multiply(new Matrix4().compose(round.clone().sub(round.clone().applyQuaternion(back)), back, ONE));
  }

  /** `from`: the other hand had it so shortly ago that it is still on its way, by that share. */
  show(dt: number, limb: Limb, left: number, cloth: Object3D, from: { readonly limb: Limb; readonly share: number } | null = null): void {
    this.#stays(dt, cloth);
    this.piece.show(dt, limb);
    if (this.piece.held) {
      const [at, turn, other, turned] = [new Vector3(), new Quaternion(), new Vector3(), new Quaternion()];
      this.piece.object.matrix.copy(this.#inHand(limb));
      if (from !== null) {
        this.piece.object.matrix.decompose(at, turn, new Vector3());
        this.#inHand(from.limb).decompose(other, turned, new Vector3());
        this.piece.object.matrix.compose(other.lerp(at, soft(from.share)), turned.slerp(turn, soft(from.share)), ONE);
      }
    }
    this.piece.spares(this.#stage.quality === 'low');
    // A piece of it is only there while somebody has it.
    this.piece.object.visible = this.piece.held ? this.rest === null || left > 0.02 : this.rest === null && cloth.visible;
    if (left < 1 && this.piece.held && this.rest !== null) this.piece.object.matrix.scale(new Vector3().setScalar(0.45 + 0.55 * left));
  }

  gone(): void {
    this.#stage.scene.remove(this.piece.object);
    if (this.rest !== null) this.#stage.scene.remove(this.rest);
  }
}
