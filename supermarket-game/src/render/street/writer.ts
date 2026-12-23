/**
 * Writes the houses of the street into one mesh, in the vertex layout of docs/architecture.md 7.2. Every front is built on a
 * plane of its own: `a` runs along it (the world's x or z, so numbers in the data are places in the world), `y` is up and `d`
 * comes out of the wall towards the street. What nobody can see, backs and undersides, is left out by whoever builds.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { materials } from '../../data/index';
import type { Ink, MaterialName } from '../../data/types';
import { inkNumber, NO_INK } from '../material/inks';
import { nth } from './nth';

export type Point = readonly [a: number, y: number, d: number];
export type Range = readonly [from: number, to: number];
/** A value for a whole face, or one for each of its points. */
export type Field = number | ((a: number, y: number, d: number) => number);

/** What `mat.w` can say, see docs/architecture.md 7.2. */
const LAMP = 2;
const FADED = 16;
const BLOWN = 64;
const WORN = 128;

export interface Paint {
  material: MaterialName;
  ink?: Ink;
  /** The other ink of a pattern, or what shows where it is worn or dirty. */
  second?: Ink | ((a: number, y: number, d: number) => Ink);
  /** How much of the surface has gone over to `second`, 0 to 1: in runs, blotches or chips. Not for patterns. */
  worn?: Field;
  /** The same as an even mixture of both inks: bleached, greyed, or a colour between two. Instead of `worn`. */
  faded?: Field;
  /** How far the wind moves it: 1 is about a third of a metre in a fresh breeze. */
  blown?: Field;
  /** Takes the pattern of this material instead of its own grain. */
  pattern?: MaterialName;
  /** Shines when its mesh is told to. */
  isLit?: boolean;
  /** How open its points are: 1 unless given, 0 in a corner that no light reaches. */
  open?: Field;
  /** The direction of the grain, unless along the longest side. */
  grain?: 'a' | 'y' | 'd';
}

/** Where a front stands: its origin, and its three directions in the world. */
export interface Frame {
  at: readonly [number, number, number];
  a: readonly [number, number, number];
  y: readonly [number, number, number];
  d: readonly [number, number, number];
}

/** Vertices as numbers: position 3, normal and openness 4, uv 2, material 4, inks 4. */
const PER_VERTEX = 17;
/** What a paint says at one place. */
export const fieldAt = (field: Field | undefined, [a, y, d]: Point, otherwise: number) => (field === undefined ? otherwise : typeof field === 'number' ? field : field(a, y, d));
export const inkAt = (ink: Exclude<Paint['second'], undefined>, [a, y, d]: Point): Ink => (typeof ink === 'function' ? ink(a, y, d) : ink);

export interface SheetOptions {
  /** Openings: along a, along y. */
  holes?: readonly { a: Range; y: Range }[];
  /** Further places at which dirt and shade are worked out. */
  cuts?: { a?: readonly number[]; y?: readonly number[] };
}

export interface RingOptions {
  /** Depth of its back and of its face. */
  d: Range;
  /** Width of the frame, or of its left, lower, right and upper side. */
  width: number | readonly [number, number, number, number];
  /** Leave out the sides that look to its middle, or those that look away. */
  noInner?: boolean;
  noOuter?: boolean;
}

export class Writer {
  private points = new Float32Array(4096 * PER_VERTEX);
  private readonly corners: number[] = [];
  private count = 0;
  private frame: Frame = { at: [0, 0, 0], a: [1, 0, 0], y: [0, 1, 0], d: [0, 0, 1] };
  /** Whether the frame is a mirrored one, so that triangles have to turn the other way. */
  private isTurned = false;
  /** For what nobody ever comes near: boxes without softened edges, cloth with half the folds. */
  isCoarse = false;

  get vertices(): number {
    return this.count;
  }

  get triangles(): number {
    return this.corners.length / 3;
  }

  /** Everything `build` writes is on this plane; afterwards the one before counts again. */
  on(frame: Frame, build: () => void): void {
    const [before, turned] = [this.frame, this.isTurned];
    this.frame = frame;
    this.isTurned = dot(cross(frame.a, frame.y), frame.d) < 0;
    build();
    this.frame = before;
    this.isTurned = turned;
  }

  /** The same on a plane that is given in the present one: moved to a point, and turned about its three axes, in degrees. */
  turned(point: Point, [aboutA, aboutY, aboutD]: readonly [number, number, number], build: () => void): void {
    const turn = ([a, y, d]: Point): Point => {
      const [ca, sa] = [Math.cos(aboutA * DEGREE), Math.sin(aboutA * DEGREE)];
      const [cy, sy] = [Math.cos(aboutY * DEGREE), Math.sin(aboutY * DEGREE)];
      const [cd, sd] = [Math.cos(aboutD * DEGREE), Math.sin(aboutD * DEGREE)];
      const [a1, y1] = [a * cd - y * sd, a * sd + y * cd];
      const [y2, d2] = [y1 * ca - d * sa, y1 * sa + d * ca];
      return [a1 * cy + d2 * sy, y2, d2 * cy - a1 * sy];
    };
    this.on({ at: this.world(point), a: this.way(turn([1, 0, 0])), y: this.way(turn([0, 1, 0])), d: this.way(turn([0, 0, 1])) }, build);
  }

  /** A point of the present plane in the world. */
  world([a, y, d]: Point): [number, number, number] {
    const { frame } = this;
    return [0, 1, 2].map((i) => nth(frame.at, i) + nth(frame.a, i) * a + nth(frame.y, i) * y + nth(frame.d, i) * d) as [number, number, number];
  }

  private way([a, y, d]: Point): [number, number, number] {
    const { frame } = this;
    return [0, 1, 2].map((i) => nth(frame.a, i) * a + nth(frame.y, i) * y + nth(frame.d, i) * d) as [number, number, number];
  }

  /** `uv` in metres. */
  vertex(point: Point, normal: Point, uv: readonly [number, number], paint: Paint): number {
    const start = this.count * PER_VERTEX;
    if (start === this.points.length) {
      const more = new Float32Array(start * 2);
      more.set(this.points);
      this.points = more;
    }
    const { points } = this;
    const { material, ink, worn, faded, blown, isLit, open, pattern } = paint;
    const second = paint.second && inkAt(paint.second, point);
    const flags = (isLit ? LAMP : 0) + (blown !== undefined ? BLOWN : faded !== undefined ? FADED : worn !== undefined ? WORN : 0);
    const edge = fieldAt(blown ?? faded ?? worn, point, 0);
    points.set(this.world(point), start);
    points.set(this.way(normal), start + 3);
    points[start + 6] = clamp(fieldAt(open, point, 1));
    points[start + 7] = uv[0];
    points[start + 8] = uv[1];
    points[start + 9] = materials.get(material).number;
    points[start + 10] = ink || second ? 1 : 0;
    points[start + 11] = Math.round(clamp(edge) * 255);
    points[start + 12] = flags;
    points[start + 13] = ink ? inkNumber(ink) : NO_INK;
    points[start + 14] = second ? inkNumber(second) : NO_INK;
    points[start + 15] = NO_INK;
    points[start + 16] = pattern ? materials.get(pattern).number : 0;
    return this.count++;
  }

  triangle(a: number, b: number, c: number): void {
    if (this.isTurned) this.corners.push(a, c, b);
    else this.corners.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /**
   * A flat, convex shape. Its corners run counter-clockwise, seen from the side it shows. `normals` for a rounded look, `uv`
   * in metres for something that is printed or drawn.
   */
  shape(corners: readonly Point[], paint: Paint, { normals, uv: own }: { normals?: readonly Point[]; uv?: (point: Point) => readonly [number, number] } = {}): void {
    const [first, second, third] = corners as [Point, Point, Point];
    const normal = unit(cross(minus(second, first), minus(third, first)));
    const uv = own ?? this.coordinates(normal, paint.grain ?? longest(corners));
    const numbers = corners.map((corner, i) => this.vertex(corner, normals?.[i] ?? normal, uv(corner), paint));
    for (let i = 2; i < numbers.length; i++) this.triangle(nth(numbers, 0), nth(numbers, i - 1), nth(numbers, i));
  }

  private coordinates(normal: Point, grain: 'a' | 'y' | 'd'): (point: Point) => [number, number] {
    const g = 'ayd'.indexOf(grain);
    const flat = normal.map(Math.abs);
    // The other axis is the one that is neither the grain nor what the shape looks along.
    const others = [0, 1, 2].filter((i) => i !== g).toSorted((i, j) => nth(flat, i) - nth(flat, j));
    const h = nth(others, 0);
    // On a slope the way up is longer than its height.
    const lean = Math.max(0.2, Math.hypot(...[0, 1, 2].filter((i) => i !== h).map((i) => nth(normal, i))));
    return (point) => [nth(point, g), nth(point, h) / lean];
  }

  /** A wall: flat, at depth d, looking to the street, with openings. */
  sheet(a: Range, y: Range, d: number, paint: Paint, { holes = [], cuts = {} }: SheetOptions = {}): void {
    const along = sorted([...a, ...(cuts.a ?? []), ...holes.flatMap((hole) => hole.a)], a);
    const up = sorted([...y, ...(cuts.y ?? []), ...holes.flatMap((hole) => hole.y)], y);
    this.surface(along.length, up.length, (i, j) => [nth(along, i), nth(up, j), d], paint, {
      normal: () => [0, 0, 1],
      uv: ([pa, py]) => (paint.grain === 'y' ? [py, pa] : [pa, py]),
      skip: (i, j) => {
        const [ma, my] = [(nth(along, i) + nth(along, i + 1)) / 2, (nth(up, j) + nth(up, j + 1)) / 2];
        return holes.some((hole) => ma > hole.a[0] && ma < hole.a[1] && my > hole.y[0] && my < hole.y[1]);
      },
    });
  }

  /** Any surface from a grid of points: i to the right and j up, seen from the side it shows. */
  surface(columns: number, rows: number, pointAt: (i: number, j: number) => Point, paint: Paint, options: {
    normal?: (point: Point, i: number, j: number) => Point;
    uv?: (point: Point, i: number, j: number) => readonly [number, number];
    skip?: (i: number, j: number) => boolean;
  } = {}): void {
    const numbers = new Map<number, number>();
    const number = (i: number, j: number): number => {
      const key = j * columns + i;
      const known = numbers.get(key);
      if (known !== undefined) return known;
      const point = pointAt(i, j);
      const normal = options.normal?.(point, i, j) ?? this.normalAt(columns, rows, pointAt, i, j);
      const made = this.vertex(point, normal, options.uv?.(point, i, j) ?? this.coordinates(normal, paint.grain ?? 'a')(point), paint);
      numbers.set(key, made);
      return made;
    };
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < columns - 1; i++) {
        if (options.skip?.(i, j)) continue;
        this.quad(number(i, j), number(i + 1, j), number(i + 1, j + 1), number(i, j + 1));
      }
    }
  }

  private normalAt(columns: number, rows: number, pointAt: (i: number, j: number) => Point, i: number, j: number): Point {
    const u = minus(pointAt(Math.min(columns - 1, i + 1), j), pointAt(Math.max(0, i - 1), j));
    const v = minus(pointAt(i, Math.min(rows - 1, j + 1)), pointAt(i, Math.max(0, j - 1)));
    return unit(cross(u, v));
  }

  /** A box that comes out of the wall from d[0] to d[1]; its back is left out unless asked for. `chamfer` softens the edges of its face. */
  box(a: Range, y: Range, d: Range, paint: Paint, { chamfer = 0, back = false, bottom = true, top = true, ends = true }: { chamfer?: number; back?: boolean; bottom?: boolean; top?: boolean; ends?: boolean } = {}): void {
    const c = this.isCoarse ? 0 : Math.min(chamfer, (a[1] - a[0]) / 2.1, (y[1] - y[0]) / 2.1, d[1] - d[0]);
    const front = d[1];
    const grain = paint.grain ?? (a[1] - a[0] >= y[1] - y[0] ? 'a' : 'y');
    const own = { ...paint, grain };
    const face: Point[] = [[a[0] + c, y[0] + c, front], [a[1] - c, y[0] + c, front], [a[1] - c, y[1] - c, front], [a[0] + c, y[1] - c, front]];
    const rim: Point[] = [[a[0], y[0], front - c], [a[1], y[0], front - c], [a[1], y[1], front - c], [a[0], y[1], front - c]];
    const base: Point[] = [[a[0], y[0], d[0]], [a[1], y[0], d[0]], [a[1], y[1], d[0]], [a[0], y[1], d[0]]];
    this.shape(face, own);
    const has = [bottom, ends, top, ends];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      if (c > 0) this.shape([nth(rim, i), nth(rim, j), nth(face, j), nth(face, i)], own);
      if (has[i]) this.shape([nth(base, i), nth(base, j), nth(rim, j), nth(rim, i)], own);
    }
    if (back) this.shape([nth(base, 1), nth(base, 0), nth(base, 3), nth(base, 2)], own);
  }

  /** A box in any direction: its middle, its size along its own axes, and how it is turned, in degrees about a, y and d. */
  block(middle: Point, [wide, high, deep]: readonly [number, number, number], angles: readonly [number, number, number], paint: Paint, chamfer = 0): void {
    this.turned(middle, angles, () => this.box([-wide / 2, wide / 2], [-high / 2, high / 2], [-deep / 2, deep / 2], paint, { chamfer, back: true }));
  }

  /** A frame around an opening: `a` and `y` are its outer edges. */
  ring(a: Range, y: Range, { d: [back, front], width, noInner, noOuter }: RingOptions, paint: Paint): void {
    const [left, low, right, high] = typeof width === 'number' ? [width, width, width, width] : width;
    const [a0, a1, y0, y1] = [a[0] + left, a[1] - right, y[0] + low, y[1] - high];
    const outer: [number, number][] = [[a[0], y[0]], [a[1], y[0]], [a[1], y[1]], [a[0], y[1]]];
    const inner: [number, number][] = [[a0, y0], [a1, y0], [a1, y1], [a0, y1]];
    const wide = [low, right, high, left];
    for (let i = 0; i < 4; i++) {
      if (wide[i] === 0) continue;
      const j = (i + 1) % 4;
      const [o0, o1, i0, i1] = [nth(outer, i), nth(outer, j), nth(inner, i), nth(inner, j)];
      const own = { ...paint, grain: paint.grain ?? (i % 2 === 0 ? 'a' : 'y') } as const;
      this.shape([[...o0, front], [...o1, front], [...i1, front], [...i0, front]], own);
      if (!noInner) this.shape([[...i0, front], [...i1, front], [...i1, back], [...i0, back]], own);
      if (!noOuter) this.shape([[...o1, front], [...o0, front], [...o0, back], [...o1, back]], own);
    }
  }

  /** The inner faces of an opening in the wall, from its face back to d. */
  reveal(a: Range, y: Range, d: Range, paint: Paint, below: Paint = paint): void {
    const [back, front] = d;
    this.shape([[a[0], y[0], front], [a[0], y[0], back], [a[0], y[1], back], [a[0], y[1], front]], { ...paint, grain: 'y' });
    this.shape([[a[1], y[0], back], [a[1], y[0], front], [a[1], y[1], front], [a[1], y[1], back]], { ...paint, grain: 'y' });
    this.shape([[a[0], y[1], back], [a[1], y[1], back], [a[1], y[1], front], [a[0], y[1], front]], { ...paint, grain: 'a' });
    this.shape([[a[0], y[0], front], [a[1], y[0], front], [a[1], y[0], back], [a[0], y[0], back]], { ...below, grain: 'a' });
  }

  /** An outline of depth and height, from below upwards, pulled along the wall: cornices, gutters, bands. `ends` closes it. */
  profile(outline: readonly (readonly [d: number, y: number])[], a: Range, paint: Paint, { ends = true, round = false }: { ends?: boolean; round?: boolean } = {}): void {
    const own = { ...paint, grain: 'a' } as const;
    const normals = outline.map((_, i) => {
      const [before, after] = [nth(outline, Math.max(0, i - 1)), nth(outline, Math.min(outline.length - 1, i + 1))];
      return unit([0, before[0] - after[0], after[1] - before[1]]);
    });
    for (let i = 0; i < outline.length - 1; i++) {
      const [[d0, y0], [d1, y1]] = [nth(outline, i), nth(outline, i + 1)];
      const smooth = round ? [nth(normals, i), nth(normals, i), nth(normals, i + 1), nth(normals, i + 1)] : undefined;
      this.shape([[a[0], y0, d0], [a[1], y0, d0], [a[1], y1, d1], [a[0], y1, d1]], own, { normals: smooth });
    }
    if (!ends) return;
    const middle: [number, number] = [nth(outline, 0)[0], (nth(outline, 0)[1] + nth(outline, outline.length - 1)[1]) / 2];
    for (let i = 0; i < outline.length - 1; i++) {
      const [[d0, y0], [d1, y1]] = [nth(outline, i), nth(outline, i + 1)];
      this.shape([[a[1], middle[1], middle[0]], [a[1], y1, d1], [a[1], y0, d0]], own);
      this.shape([[a[0], middle[1], middle[0]], [a[0], y0, d0], [a[0], y1, d1]], own);
    }
  }

  /** A pipe, a wire, a rail. The radius may change from point to point. `isClosed` puts a lid on its end. */
  tube(path: readonly Point[], radius: number | readonly number[], sides: number, paint: Paint, isClosed = false): void {
    const rings: number[][] = [];
    let last: Point = [0, 0, 1];
    let length = 0;
    let rim: Point[] = [];
    path.forEach((point, i) => {
      const along = unit(minus(nth(path, Math.min(path.length - 1, i + 1)), nth(path, Math.max(0, i - 1))));
      let side = cross(last, along);
      if (Math.hypot(...side) < 0.1) side = cross(Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], along);
      side = unit(side);
      last = unit(cross(along, side));
      if (i > 0) length += Math.hypot(...minus(point, nth(path, i - 1)));
      const r = typeof radius === 'number' ? radius : nth(radius, i);
      rim = [];
      rings.push(Array.from({ length: sides + 1 }, (_, k) => {
        const angle = (k / sides) * 2 * Math.PI;
        const normal = [0, 1, 2].map((n) => nth(side, n) * Math.cos(angle) + nth(last, n) * Math.sin(angle)) as unknown as Point;
        const place: Point = [point[0] + normal[0] * r, point[1] + normal[1] * r, point[2] + normal[2] * r];
        if (k < sides) rim.push(place);
        return this.vertex(place, normal, [length, angle * Math.max(r, 0.01)], paint);
      }));
    });
    // Around the pipe the points turn counter-clockwise, seen against its direction.
    for (let i = 1; i < rings.length; i++) {
      for (let k = 0; k < sides; k++) this.quad(nth(nth(rings, i - 1), k), nth(nth(rings, i - 1), k + 1), nth(nth(rings, i), k + 1), nth(nth(rings, i), k));
    }
    if (isClosed) this.shape(rim, paint);
  }

  /**
   * A shape of a pack, painted and shaded as it was made: its origin at this point, its back to the wall, turned in degrees
   * like `turned`. It is never mirrored, so what is written on it can be read.
   */
  stamp({ position, normal, uv, mat, index }: Stamp, point: Point, { turn = [0, 0, 0], size = 1, inks = [], blown }: { turn?: readonly [number, number, number]; size?: number; inks?: readonly (Ink | null)[]; blown?: Field } = {}): void {
    const numbers = inks.map((ink) => (ink ? inkNumber(ink) : NO_INK));
    const write = () => {
      const first = this.count;
      for (let i = 0; i < position.length / 3; i++) {
        const place: Point = [nth(position, i * 3) * size, nth(position, i * 3 + 1) * size, nth(position, i * 3 + 2) * size];
        const number = this.vertex(place, unit([nth(normal, i * 4), nth(normal, i * 4 + 1), nth(normal, i * 4 + 2)]), [nth(uv, i * 2) * size, nth(uv, i * 2 + 1) * size], STAMP);
        const row = this.points.subarray(number * PER_VERTEX, (number + 1) * PER_VERTEX);
        row[6] = nth(normal, i * 4 + 3) / 32767;
        for (let k = 0; k < 4; k++) row[9 + k] = nth(mat, i * 4 + k);
        for (let k = 0; k < 3; k++) row[13 + k] = numbers[k] ?? NO_INK;
        if (blown === undefined) continue;
        row[11] = Math.round(clamp(fieldAt(blown, place, 0)) * 255);
        row[12] = nth(row, 12) + BLOWN;
      }
      for (let i = 0; i < index.length; i += 3) this.triangle(first + nth(index, i), first + nth(index, i + 1), first + nth(index, i + 2));
    };
    const { frame } = this;
    const upright: Frame = { ...frame, at: this.world(point), a: this.isTurned ? [-frame.a[0], -frame.a[1], -frame.a[2]] : frame.a };
    this.on(upright, () => this.turned([0, 0, 0], turn, write));
  }

  build(): BufferGeometry {
    const { count } = this;
    const position = new Float32Array(count * 3);
    const normal = new Int16Array(count * 4);
    const uv = new Float32Array(count * 2);
    const mat = new Uint8Array(count * 4);
    const inks = new Int16Array(count * 4);
    for (let i = 0; i < count; i++) {
      const row = this.points.subarray(i * PER_VERTEX, (i + 1) * PER_VERTEX);
      position.set(row.subarray(0, 3), i * 3);
      for (let k = 0; k < 4; k++) normal[i * 4 + k] = Math.round(nth(row, 3 + k) * 32767);
      uv.set(row.subarray(7, 9), i * 2);
      mat.set(row.subarray(9, 13), i * 4);
      inks.set(row.subarray(13, 17), i * 4);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setAttribute('mat', new BufferAttribute(mat, 4));
    geometry.setAttribute('iInks', new BufferAttribute(inks, 4));
    geometry.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(this.corners) : new Uint16Array(this.corners), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** The points of a shape as they lie in a pack. */
export interface Stamp {
  position: ArrayLike<number>;
  normal: ArrayLike<number>;
  uv: ArrayLike<number>;
  mat: ArrayLike<number>;
  index: ArrayLike<number>;
}

const STAMP: Paint = { material: 'plaster' };
const DEGREE = Math.PI / 180;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Point, b: Point): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function unit(a: Point): Point {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}

/** The axis along which these points lie furthest apart. */
function longest(points: readonly Point[]): 'a' | 'y' | 'd' {
  const size = [0, 1, 2].map((i) => Math.max(...points.map((point) => nth(point, i))) - Math.min(...points.map((point) => nth(point, i))));
  return nth(['a', 'y', 'd'] as const, size.indexOf(Math.max(...size)));
}

/** In order, within the range, and places that nearly fall together only once. */
function sorted(places: number[], [from, to]: Range): number[] {
  return places.filter((place) => place >= from - 1e-6 && place <= to + 1e-6).toSorted((a, b) => a - b).filter((place, i, all) => i === 0 || place - nth(all, i - 1) > 1e-3);
}
