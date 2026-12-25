/** One place somebody works at, as the eye and the pointer have it: where on a hose a circle is drawn, which side of it looks here, how far a pixel is there. */
import { Vector2, Vector3 } from 'three';
import type { Object3D, Ray } from 'three';
import type { PlaceKind, SlotId } from '../../sim/index.ts';
import type { Pointer } from '../../input/pointer.ts';
import type { Spot } from '../../world/car/patches/bed.ts';
import type { Where } from '../../world/car/patches/shape.ts';
import { clamp } from '../../world/car/sums.ts';

/** Metres from one place along a hose to the next at which it is looked up. */
const APART = 0.005;
const TAU = Math.PI * 2;

export class Site {
  readonly slot: SlotId;
  readonly place: PlaceKind;
  readonly part: Object3D;
  readonly where: Where;
  readonly #pointer: Pointer;
  readonly #eye: Vector3;
  /** The middle of it at so many places along, in the world, and how far along that is. */
  readonly #line: { readonly u: number; readonly at: Vector3 }[] = [];

  constructor({ slot, place }: { readonly slot: SlotId; readonly place: PlaceKind }, part: Object3D, where: Where, pointer: Pointer, eye: Vector3) {
    [this.slot, this.place, this.part, this.where, this.#pointer, this.#eye] = [slot, place, part, where, pointer, eye];
    part.updateWorldMatrix(true, false);
    const { bed } = where;
    const count = Math.max(1, Math.ceil((bed.high - bed.low) / APART));
    const [a, b, o] = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i <= count; i++) {
      const u = bed.low + ((bed.high - bed.low) * i) / count;
      bed.on(u, 0, 0, a, o);
      if (bed.round) bed.on(u, Math.PI, 0, b, o);
      else b.copy(a);
      this.#line.push({ u, at: part.localToWorld(a.clone().add(b).multiplyScalar(0.5)) });
    }
  }

  /** A place on it, in the world, and the way out there. */
  on(u: number, v: number, h: number, out = new Vector3()): Vector3 {
    const at = new Vector3();
    this.where.bed.on(u, v, h, at, out);
    out.transformDirection(this.part.matrixWorld);
    return this.part.localToWorld(at);
  }

  /** The middle of it that far along. */
  middle(u: number): Vector3 {
    const { bed } = this.where;
    const x = clamp((u - bed.low) / (bed.high - bed.low)) * (this.#line.length - 1);
    const i = Math.min(Math.floor(x), this.#line.length - 2);
    return i < 0 ? this.#line[0]!.at.clone() : this.#line[i]!.at.clone().lerp(this.#line[i + 1]!.at, x - i);
  }

  /** The way it runs there. */
  along(u: number): Vector3 {
    const { low, high } = this.where.bed;
    return this.middle(Math.min(high, u + 0.012)).sub(this.middle(Math.max(low, u - 0.012))).normalize();
  }

  /** How far along a ray goes by nearest. */
  passes(ray: Ray): number {
    let [best, far] = [0, Infinity];
    this.#line.forEach(({ at }, i) => {
      const away = ray.distanceSqToPoint(at);
      if (away < far) [best, far] = [i, away];
    });
    const [one, two] = [this.#line[Math.max(0, best - 1)]!, this.#line[Math.min(this.#line.length - 1, best + 1)]!];
    // Between two places it is as far as the two neighbours say.
    const [a, b] = [ray.distanceSqToPoint(one.at), ray.distanceSqToPoint(two.at)];
    const { u } = this.#line[best]!;
    if (one === two || a + b - 2 * far < 1e-12) return u;
    return clamp(u + (0.5 * (two.u - one.u) * 0.5 * (a - b)) / (a + b - 2 * far), this.where.bed.low, this.where.bed.high);
  }

  /** Where on its skin a ray comes down, or passes it by nearest. */
  touches(ray: Ray): Spot {
    const { bed } = this.where;
    const at = new Vector3();
    if (!bed.round) {
      const out = new Vector3();
      const middle = this.on(0, 0, 0, out);
      const down = ray.direction.dot(out);
      if (Math.abs(down) > 0.05) ray.at(clamp(middle.sub(ray.origin).dot(out) / down, 0.05, 3), at);
      else ray.closestPointToPoint(middle, at);
    } else {
      const middle = this.middle(this.passes(ray));
      ray.closestPointToPoint(middle, at);
      const off = at.distanceTo(middle);
      // As far before that as the skin is, on the side that looks here.
      if (off < bed.radius) at.addScaledVector(ray.direction, -Math.sqrt(bed.radius ** 2 - off ** 2));
    }
    return bed.find(this.part.worldToLocal(at));
  }

  /** Metres of a pixel there. */
  pixel(at: Vector3): number {
    const { x, y } = this.#pointer.screen(at) ?? this.#pointer.at;
    const far = at.distanceTo(this.#eye);
    return this.#pointer.rayAt(x + 50, y).direction.distanceTo(this.#pointer.rayAt(x, y).direction) * (far / 50);
  }

  /** On the picture: the way it runs there, and the way across it, y down. */
  axes(u: number): { readonly at: Vector2; readonly along: Vector2; readonly across: Vector2 } {
    const middle = this.middle(u);
    const at = this.#pointer.screen(middle) ?? this.#pointer.at.clone();
    const next = this.#pointer.screen(middle.clone().addScaledVector(this.along(u), 0.02)) ?? at.clone().add(new Vector2(1, 0));
    const along = next.clone().sub(at);
    if (along.lengthSq() < 1) along.set(1, 0);
    along.normalize();
    return { at, along, across: new Vector2(along.y, -along.x) };
  }

  /** Radians round it at which its skin looks that way, in the world. */
  facing(u: number, way: Vector3): number {
    return this.where.bed.find(this.part.worldToLocal(this.middle(u).addScaledVector(way, this.where.bed.radius))).v;
  }

  /** The way to the eye from there. */
  toEye(at: Vector3): Vector3 {
    return this.#eye.clone().sub(at).normalize();
  }

  /** A place on the picture as deep in the world as something else, moved to the eye by so many metres. */
  under({ x, y }: { readonly x: number; readonly y: number }, as: Vector3, nearer = 0): Vector3 {
    const ray = this.#pointer.rayAt(x, y);
    return ray.at(as.clone().sub(ray.origin).dot(ray.direction) - nearer, new Vector3());
  }
}

/** The shorter way from one angle to another. */
export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export { TAU };
