/**
 * What somebody has fetched, on the cloth beside the engine. A roll or a packet stays there while a hand takes a
 * piece of it, and what there is only one of is gone when it has been used.
 */
import { Box3, Matrix4, Mesh, Quaternion, Ray, Vector3 } from 'three';
import type { Pointer } from '../../input/pointer.ts';
import type { MaterialId } from '../../sim/index.ts';
import type { Stage } from '../../world/render/stage.ts';
import { GRIPS } from '../grips.ts';
import type { GripName } from '../grips.ts';
import type { Hold } from '../holds.ts';
import type { Model } from '../model.ts';
import type { Layout } from '../tray.ts';
import { Piece } from '../verbs/feel/kit.ts';
import type { Verbs } from '../verbs/verbs.ts';
import { STUFFS, toolOf } from './stuffs.ts';

const ONE = new Vector3(1, 1, 1);
const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
/** Metres round it that still mean it, above the cloth where it is looked for, and that a cloth is thick. */
const [NEAR, OVER, THICK] = [0.009, 0.25, 0.002];
/** What this has in the plan of the cloth: nothing of the car is called that. */
const NAME = 'old:patch ';

/** Of its length and its breadth, for whoever looks for a corner of it. */
const SHARES = [0, 0.22, -0.22, 0.42, -0.42] as const;

/** Fingers that close on nothing in particular: a strip, a wad, a lump. */
const holdOf = (name: unknown): Hold => ({ grip: GRIPS[typeof name === 'string' && name in GRIPS ? name as GripName : 'nut'], round: null });

export class Lying {
  readonly stuff: MaterialId;
  /** What a hand has of it. */
  readonly piece: Piece;
  /** What stays there meanwhile, or null if that is all of it. */
  readonly rest: Mesh | null;
  readonly #box: Box3;
  readonly #stage: Stage;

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

  /** Lies down where the plan has room for it. */
  lies(layout: Layout, verbs: Verbs): void {
    const { on, x, z, spin, over } = layout.of(NAME + this.stuff) ?? layout.place(NAME + this.stuff, this.size, { hangs: true });
    const place = verbs.surface(on);
    const at = new Vector3(x, OVER, z).applyMatrix4(place);
    const far = verbs.bench.tris.cast(at, DOWN, OVER * 2);
    at.y -= far === null ? OVER : far - THICK;
    // One more on top of what lies there already.
    at.y += 0.012 * over;
    const turned = new Quaternion().setFromRotationMatrix(place).multiply(new Quaternion().setFromAxisAngle(UP, spin));
    this.piece.home.compose(at, turned, ONE);
    this.rest?.matrix.copy(this.piece.home);
    if (this.rest !== null) this.rest.matrixWorldNeedsUpdate = true;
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

  show(dt: number, limb: Parameters<Piece['show']>[1], left: number): void {
    this.piece.show(dt, limb);
    // A piece of it is only there while somebody has it.
    this.piece.object.visible = this.rest === null || (this.piece.held && left > 0.02);
    if (left < 1 && this.piece.held && this.rest !== null) this.piece.object.matrix.scale(new Vector3().setScalar(0.45 + 0.55 * left));
  }

  gone(layout: Layout): void {
    layout.take(NAME + this.stuff);
    this.#stage.scene.remove(this.piece.object);
    if (this.rest !== null) this.#stage.scene.remove(this.rest);
  }
}
