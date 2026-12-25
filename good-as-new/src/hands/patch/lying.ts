/**
 * What somebody has fetched, on the cloth beside the engine. A roll or a packet stays there while a hand takes a
 * piece of it, and what there is only one of is gone when it has been used.
 */
import { Box3, Matrix4, Mesh, Quaternion, Ray, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Pointer } from '../../input/pointer.ts';
import type { MaterialId } from '../../sim/index.ts';
import type { Stage } from '../../world/render/stage.ts';
import { soft } from '../ease.ts';
import { GRIPS } from '../grips.ts';
import type { GripName } from '../grips.ts';
import type { Hold } from '../holds.ts';
import type { Model } from '../model.ts';
import { Piece } from '../verbs/feel/kit.ts';
import type { Verbs } from '../verbs/verbs.ts';
import { STUFFS, toolOf } from './stuffs.ts';

const ONE = new Vector3(1, 1, 1);
const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
/** Metres round it that still mean it, above the cloth where it is looked for, and that a cloth is thick. */
const [NEAR, OVER, THICK] = [0.009, 0.25, 0.002];
/** Metres from the middle of the cloth to its ends and edges, how far something may stick out over them, and between two places that are tried. */
const [LONG, DEEP, HANGS, FINE] = [0.13, 0.066, 0.035, 0.01];
/** What a square metre costs on top of a part, on top of another thing, and in the air: nobody lays anything on a part if there is room beside it. */
const [ON_PART, ON_THING, IN_AIR] = [4, 1.5, 0.2];
/** Metres one thing lies higher than what is under it, and seconds in which somebody shoves it aside. */
const [HIGHER, SHOVES] = [0.012, 0.22];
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
  readonly #stage: Stage;
  /** How it lies on the cloth, wherever that is, and how it lay before somebody shoved it aside. */
  readonly #lies = { at: new Vector3(), turn: new Quaternion() };
  readonly #lay = { at: new Vector3(), turn: new Quaternion(), t: 1 };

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
    const grip = new Matrix4().compose(position, quaternion, ONE);
    const geometry = pack.geometry(`take:${stuff}`);
    geometry.computeBoundingBox();
    this.#box = geometry.boundingBox!;
    const size = this.#box.getSize(new Vector3());
    const object = make(whole ? `take:${stuff}` : name);
    this.piece = new Piece({ name: toolOf(stuff), hold: holdOf(pack.props(`grip:${name}`)['hold']), tall: size.y, wide: Math.max(size.x, size.z) / 2, homes: {}, sounds }, object, grip, pointer);
    this.rest = whole ? null : make(`take:${stuff}`);
  }

  /** Metres it takes up, long side and short side. */
  get size(): readonly [number, number] {
    const { x, z } = this.#box.getSize(new Vector3());
    return [x, z];
  }

  /** Lies down there, on whatever lies there already. If it lay somewhere else, somebody shoves it over. */
  lies(plot: Plot & { readonly turned: boolean }, things: readonly Plot[], { bench }: Verbs): void {
    const { matrixWorld } = bench.cloth;
    const at = new Vector3(plot.x, 0, plot.z).applyMatrix4(matrixWorld);
    at.y += OVER;
    const far = bench.tris.cast(at, DOWN, OVER * 2);
    at.y -= far === null ? OVER : far - THICK;
    at.applyMatrix4(matrixWorld.clone().invert());
    at.y += HIGHER * things.filter((one) => shared(plot, one) > 1e-4).length;
    const turn = new Quaternion().setFromAxisAngle(UP, (plot.turned ? Math.PI / 2 : 0) + ASKEW * Math.sin(5 * this.stuff.length + this.stuff.charCodeAt(0)));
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

  /** Metres along a ray to it, where it lies. */
  under(ray: Ray): number | null {
    const back = this.piece.home.clone().invert();
    const hit = ray.clone().applyMatrix4(back).intersectBox(this.#box.clone().expandByScalar(NEAR), new Vector3());
    return hit === null ? null : hit.applyMatrix4(this.piece.home).distanceTo(ray.origin);
  }

  /** Its middle, and then more and more of its edges. */
  get places(): readonly Vector3[] {
    const [middle, size] = [this.#box.getCenter(new Vector3()), this.#box.getSize(new Vector3())];
    return SHARES.flatMap((x) => SHARES.map((z) => new Vector3(middle.x + x * size.x, middle.y, middle.z + z * size.z)))
      .sort((a, b) => a.distanceTo(middle) - b.distanceTo(middle)).map((at) => at.applyMatrix4(this.piece.home));
  }

  show(dt: number, limb: Parameters<Piece['show']>[1], left: number, cloth: Object3D): void {
    this.#stays(dt, cloth);
    this.piece.show(dt, limb);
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
