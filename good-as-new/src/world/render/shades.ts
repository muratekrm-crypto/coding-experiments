/**
 * What moving things keep away from baked light. A car in the shop has to darken the floor beneath
 * it and throw a soft shadow away from the door, but the floor's light was baked without the car.
 * Every such thing is a box with very round edges: a point is a ball, a line is a person.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { MAX_SHADES } from './shared.ts';
import type { SharedUniforms } from './shared.ts';
import type { Point } from './place.ts';

export interface Shade {
  /** The thing it belongs to; it moves along. */
  object: Object3D;
  /** Middle in the object's own coordinates. */
  at: Point;
  /** Half lengths of the inner box, without the round rim. Zero makes a line or a point. */
  half: Point;
  /** Radius of the rim, metres. */
  radius: number;
  /** 0..1 */
  strength?: number;
}

export class Shades {
  readonly #shared: SharedUniforms;
  readonly #all = new Set<Shade>();
  readonly #at = new Vector3();
  readonly #turn = new Quaternion();
  readonly #scale = new Vector3();
  readonly #matrix = new Matrix4();
  /** How many of them the current quality draws. */
  limit = MAX_SHADES;

  constructor(shared: SharedUniforms) {
    this.#shared = shared;
  }

  add(shade: Shade): () => void {
    this.#all.add(shade);
    return () => this.#all.delete(shade);
  }

  /** Hands the nearest ones to the shaders. Invisible things don't count. */
  update(eye: Vector3): void {
    const near: { shade: Shade; distance: number }[] = [];
    for (const shade of this.#all) {
      if (!isShown(shade.object)) continue;
      this.#at.set(...shade.at).applyMatrix4(shade.object.matrixWorld);
      near.push({ shade, distance: this.#at.distanceTo(eye) - shade.radius - Math.hypot(...shade.half) });
    }
    near.sort((a, b) => a.distance - b.distance);
    const data = this.#shared.uShade.value;
    const count = Math.min(near.length, this.limit);
    for (let i = 0; i < count; i++) {
      const { shade } = near[i] as { shade: Shade };
      this.#matrix.copy(shade.object.matrixWorld).decompose(this.#at, this.#turn, this.#scale);
      this.#at.set(...shade.at).applyMatrix4(shade.object.matrixWorld);
      const scale = this.#scale.x;
      data.set([
        this.#at.x, this.#at.y, this.#at.z, shade.radius * scale,
        shade.half[0] * scale, shade.half[1] * scale, shade.half[2] * scale, shade.strength ?? 1,
        this.#turn.x, this.#turn.y, this.#turn.z, this.#turn.w,
      ], i * 12);
    }
    this.#shared.uShadeCount.value = count;
  }
}

function isShown(object: Object3D): boolean {
  for (let o: Object3D | null = object; o !== null; o = o.parent) if (!o.visible) return false;
  return true;
}
