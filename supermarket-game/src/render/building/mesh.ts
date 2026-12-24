/** Builds meshes in code, in the vertex layout of docs/architecture.md 7.2: flat panels with holes, and bars with soft edges. */
import { BufferAttribute, BufferGeometry } from 'three';
import { materials } from '../../data/index';
import type { Ink, MaterialName } from '../../data/types';
import { inkNumber, NO_INK } from '../material/inks';

export type Vec3 = readonly [x: number, y: number, z: number];

/** A material, in its own ink unless others are given. `second` is the other ink of a pattern. */
export interface Paint {
  material: MaterialName;
  ink?: Ink;
  second?: Ink;
  /** So much of the second ink is stirred into it, everywhere: 0 none, 1 nothing else. */
  mix?: number;
  /** Shines when its mesh is told to: windows somebody sits behind. */
  isLit?: boolean;
  /** Its varnish has gone and its second ink shows where it is worn: see Wear. */
  isWorn?: boolean;
  /** A lamp of the building shines on it when it is dark: its light is painted here, as strong as `wear` says. */
  isLamplit?: boolean;
}

/** For paint that is worn: 0 as it was, 1 down to the second ink. For paint that is lamplit: how much light arrives. */
export type Wear = (x: number, y: number, z: number) => number;

/** How open a point is: 1 in the open, 0 in a corner that no light reaches. */
export type Shade = (x: number, y: number, z: number) => number;

export interface Panel {
  /** One corner. The panel faces u × v. */
  at: Vec3;
  /** Directions of its edges, length 1. The grain runs along u. */
  u: Vec3;
  v: Vec3;
  size: readonly [number, number];
  paint: Paint;
  /** Parts left out: from and to along u, from and to along v. */
  holes?: readonly (readonly [number, number, number, number])[];
  /** Distances from its edges at which the shade is worked out, for soft corners. None for plain panels. */
  rings?: readonly number[];
  /** Further places along u and v at which the shade is worked out. */
  cuts?: readonly [alongU: readonly number[], alongV: readonly number[]];
  shade?: Shade;
  wear?: Wear;
}

export type Axis = 0 | 1 | 2;
export type Range = readonly [from: number, to: number];

/** A flat rectangle that looks along x, y or z. */
export interface Face {
  /** The way it looks, forwards (1) or backwards (-1) along this axis, and where it lies on it. */
  axis: Axis;
  sign: 1 | -1;
  at: number;
  /** Its extent along x, y and z. That along its own axis is not read. */
  x?: Range;
  y?: Range;
  z?: Range;
  paint: Paint;
  /** Direction of the grain. */
  grain?: Axis;
  /** Rectangles left out, given like the face itself. */
  holes?: readonly { x?: Range; y?: Range; z?: Range }[];
  /** Distances from its edges at which the shade is worked out, for soft corners. */
  rings?: readonly number[];
  /** Further places along x, y and z where it is worked out. */
  cuts?: { x?: readonly number[]; y?: readonly number[]; z?: readonly number[] };
  shade?: Shade;
  wear?: Wear;
}

export interface Bar {
  x: readonly [number, number];
  y: readonly [number, number];
  z: readonly [number, number];
  paint: Paint;
  /** Width of the soft edge. */
  bevel?: number;
  /** Direction of the grain; the longest side unless given. */
  along?: Axis;
  shade?: Shade;
  wear?: Wear;
}

/** Vertices as numbers: position 3, normal and openness 4, uv 2, material 4, inks 4. */
const PER_VERTEX = 17;
/** Flags of a point, as the vertex shader reads them. */
const LAMP = 2;
const WORN = 16;
const LAMPLIT = 32;

export class MeshBuilder {
  private points = new Float32Array(1024 * PER_VERTEX);
  private readonly corners: number[] = [];
  private count = 0;
  /** The paint of the last vertex and its eight numbers: most have the same as the one before. */
  private paint: Paint | null = null;
  private readonly row = new Float32Array(8);

  get vertices(): number {
    return this.count;
  }

  get triangles(): number {
    return this.corners.length / 3;
  }

  vertex(at: Vec3, normal: Vec3, open: number, uv: readonly [number, number], paint: Paint, wear = 0): number {
    const start = this.count * PER_VERTEX;
    if (start === this.points.length) {
      const more = new Float32Array(start * 2);
      more.set(this.points);
      this.points = more;
    }
    if (paint !== this.paint) this.mix(paint);
    const { points } = this;
    for (let i = 0; i < 3; i++) {
      points[start + i] = at[i] as number;
      points[start + 3 + i] = normal[i] as number;
    }
    points[start + 6] = open;
    points[start + 7] = uv[0];
    points[start + 8] = uv[1];
    points.set(this.row, start + 9);
    if (wear > 0) points[start + 11] = Math.min(1, wear) * 255;
    return this.count++;
  }

  private mix(paint: Paint): void {
    const { material, ink, second, mix = 0, isLit, isWorn = mix > 0, isLamplit } = paint;
    this.paint = paint;
    this.row.set([
      materials.get(material).number, ink ? 1 : 0, mix * 255, (isLit ? LAMP : 0) + (isWorn ? WORN : 0) + (isLamplit ? LAMPLIT : 0),
      ink ? inkNumber(ink) : NO_INK, second ? inkNumber(second) : NO_INK, NO_INK, 0,
    ]);
  }

  triangle(a: number, b: number, c: number): void {
    this.corners.push(a, b, c);
  }

  /** Corners counter-clockwise, seen from the side it faces. */
  quad(a: number, b: number, c: number, d: number): void {
    this.corners.push(a, b, c, a, c, d);
  }

  face({ axis, sign, at, grain, holes = [], paint, rings, cuts = {}, shade, wear, ...extent }: Face): void {
    const others = ([0, 1, 2] as const).filter((i) => i !== axis) as [Axis, Axis];
    const g = grain ?? others[0];
    const h = others[0] === g ? others[1] : others[0];
    // g, h and the axis in this order turn to the right or to the left.
    const turn = (h - g + 3) % 3 === 1 ? 1 : -1;
    const isForward = turn === sign;
    const rangeOf = (part: { x?: Range; y?: Range; z?: Range }, i: Axis): Range => {
      const range = [part.x, part.y, part.z][i];
      if (!range) throw new Error(`A face across ${'xyz'[i]} needs its extent there`);
      return range;
    };
    const [alongG, alongH] = [rangeOf(extent, g), rangeOf(extent, h)];
    const corner: [number, number, number] = [0, 0, 0];
    corner[axis] = at;
    corner[g] = alongG[0];
    corner[h] = isForward ? alongH[0] : alongH[1];
    const unit = (i: Axis, length: number): Vec3 => [i === 0 ? length : 0, i === 1 ? length : 0, i === 2 ? length : 0];
    const cutsAlong = (i: Axis) => [cuts.x, cuts.y, cuts.z][i] ?? [];
    this.panel({
      cuts: [
        cutsAlong(g).map((place) => place - alongG[0]),
        cutsAlong(h).map((place) => (isForward ? place - alongH[0] : alongH[1] - place)),
      ],
      at: corner, u: unit(g, 1), v: unit(h, isForward ? 1 : -1), size: [alongG[1] - alongG[0], alongH[1] - alongH[0]], paint, rings, shade, wear,
      holes: holes.map((hole) => {
        const [a, b] = [rangeOf(hole, g), rangeOf(hole, h)];
        const [from, to] = isForward ? [b[0] - alongH[0], b[1] - alongH[0]] : [alongH[1] - b[1], alongH[1] - b[0]];
        return [a[0] - alongG[0], a[1] - alongG[0], from, to] as const;
      }),
    });
  }

  panel({ at, u, v, size, paint, holes = [], rings = [], cuts: extra, shade, wear }: Panel): void {
    const normal = cross(u, v);
    const placeOf = (a: number, b: number): Vec3 => [at[0] + u[0] * a + v[0] * b, at[1] + u[1] * a + v[1] * b, at[2] + u[2] * a + v[2] * b];
    const cuts = (length: number, from: 0 | 2) => {
      const fixed = [0, length, ...holes.flatMap((hole) => [hole[from], hole[from + 1] as number])];
      const all = sorted([...fixed, ...(extra?.[from / 2] ?? []), ...rings.flatMap((ring) => (ring < length / 2 ? [ring, length - ring] : []))].filter((place) => place >= 0 && place <= length));
      return { all, isFixed: (place: number) => fixed.some((one) => Math.abs(one - place) < 1e-4) };
    };
    const [first, second] = [cuts(size[0], 0), cuts(size[1], 2)];
    const values = first.all.map((a) => second.all.map((b): readonly [number, number] => {
      const place = placeOf(a, b);
      return [shade?.(...place) ?? 1, wear?.(...place) ?? 0];
    }));
    const columns = thinned(first.all, (i) => values[i]?.flat() ?? [], first.isFixed);
    const lines = thinned(second.all, (j) => columns.flatMap((i) => values[i]?.[j] ?? []), second.isFixed);
    const [along, up] = [columns.map((i) => first.all[i] as number), lines.map((j) => second.all[j] as number)];
    const numbers = new Int32Array(along.length * up.length).fill(-1);
    const pointAt = (i: number, j: number): number => {
      const key = j * along.length + i;
      const known = numbers[key] as number;
      if (known >= 0) return known;
      const place = placeOf(along[i] as number, up[j] as number);
      const uv = [dot(place, u), dot(place, v)] as const;
      return (numbers[key] = this.vertex(place, normal, shade?.(...place) ?? 1, uv, paint, wear?.(...place)));
    };
    for (let j = 0; j < up.length - 1; j++) {
      for (let i = 0; i < along.length - 1; i++) {
        const a = ((along[i] as number) + (along[i + 1] as number)) / 2;
        const b = ((up[j] as number) + (up[j + 1] as number)) / 2;
        if (holes.some((hole) => a > hole[0] && a < hole[1] && b > hole[2] && b < hole[3])) continue;
        this.quad(pointAt(i, j), pointAt(i + 1, j), pointAt(i + 1, j + 1), pointAt(i, j + 1));
      }
    }
  }

  /** A box whose edges are drawn in, with normals that go round them: 44 triangles that look sanded. */
  bar({ x, y, z, paint, bevel = 0.008, along, shade, wear }: Bar): void {
    const spans = [x, y, z] as const;
    const lengths = spans.map(([from, to]) => to - from) as [number, number, number];
    const grain = along ?? (lengths.indexOf(Math.max(...lengths)) as Axis);
    const inset = Math.min(bevel, ...lengths.map((length) => length / 2.01));
    /** Number of the vertex at a corner (bits: x, y, z at their far end) on the face of an axis. */
    const numbers: number[][] = [];
    for (let axis = 0; axis < 3; axis++) {
      const row: number[] = [];
      for (let corner = 0; corner < 8; corner++) {
        const place = spans.map(([from, to], i) => {
          const isFar = ((corner >> i) & 1) === 1;
          const pulled = i === axis ? 0 : inset;
          return isFar ? to - pulled : from + pulled;
        }) as [number, number, number];
        const normal: [number, number, number] = [0, 0, 0];
        normal[axis] = ((corner >> axis) & 1) === 1 ? 1 : -1;
        const across = ([0, 1, 2] as const).find((i) => i !== grain && i !== axis) ?? ((grain + 1) % 3);
        const uv = [place[grain] as number, place[across] as number] as const;
        row.push(this.vertex(place, normal, shade?.(...place) ?? 1, uv, paint, wear?.(...place)));
      }
      numbers.push(row);
    }
    const at = (axis: number, corner: number) => (numbers[axis] as number[])[corner] as number;
    const facing = (axis: number, isFar: boolean, a: number, b: number, c: number, d: number) => {
      // Corners in the order that turns counter-clockwise around the outward normal.
      if (isFar) this.quad(at(axis, a), at(axis, b), at(axis, c), at(axis, d));
      else this.quad(at(axis, a), at(axis, d), at(axis, c), at(axis, b));
    };
    for (let axis = 0; axis < 3; axis++) {
      const p = 1 << ((axis + 1) % 3);
      const q = 1 << ((axis + 2) % 3);
      const far = 1 << axis;
      facing(axis, true, far, far + p, far + p + q, far + q);
      facing(axis, false, 0, p, p + q, q);
      // The four soft edges between the faces of the two other axes, which run along this one.
      const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
        const corner = a * p + b * q;
        const isTurned = a !== b;
        const [m, n] = isTurned ? [j, i] : [i, j];
        this.quad(at(m, corner), at(n, corner), at(n, corner + far), at(m, corner + far));
      }
    }
    for (let corner = 0; corner < 8; corner++) {
      const ends = ((corner & 1) + ((corner >> 1) & 1) + (corner >> 2)) % 2 === 1;
      if (ends) this.triangle(at(0, corner), at(1, corner), at(2, corner));
      else this.triangle(at(0, corner), at(2, corner), at(1, corner));
    }
  }

  build(): BufferGeometry {
    const count = this.vertices;
    const position = new Float32Array(count * 3);
    const normal = new Int16Array(count * 4);
    const uv = new Float32Array(count * 2);
    const mat = new Uint8Array(count * 4);
    const inks = new Int16Array(count * 4);
    for (let i = 0; i < count; i++) {
      const p = i * PER_VERTEX;
      const value = (at: number) => this.points[p + at] as number;
      for (let k = 0; k < 3; k++) position[i * 3 + k] = value(k);
      for (let k = 0; k < 4; k++) normal[i * 4 + k] = Math.round(value(3 + k) * 32767);
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = value(7 + k);
      for (let k = 0; k < 4; k++) mat[i * 4 + k] = Math.round(value(9 + k));
      for (let k = 0; k < 4; k++) inks[i * 4 + k] = value(13 + k);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setAttribute('mat', new BufferAttribute(mat, 4));
    geometry.setAttribute('iInks', new BufferAttribute(inks, 4));
    geometry.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(this.corners) : new Uint16Array(this.corners), 1));
    return geometry;
  }
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** In order, and places that nearly fall together only once. */
function sorted(places: number[]): number[] {
  return places.toSorted((a, b) => a - b).filter((place, i, all) => i === 0 || place - (all[i - 1] as number) > 1e-4);
}

/** Less than this nobody sees in the shade or the wear between two points. */
const UNSEEN = 0.022;

/**
 * Which of these places along a line are needed: those between which shade and wear do not simply go on straight. Surfaces are
 * cut wherever something might change; in most places nothing does, and a triangle that changes nothing is one too many.
 */
export function thinned(places: readonly number[], valuesAt: (i: number) => readonly number[], isFixed: (place: number) => boolean): number[] {
  const last = places.length - 1;
  const kept = [0];
  const values = places.map((_, i) => valuesAt(i));
  const goesOn = (from: number, to: number) => {
    const [a, b] = [values[from] as readonly number[], values[to] as readonly number[]];
    const long = (places[to] as number) - (places[from] as number);
    for (let i = from + 1; i < to; i++) {
      const share = long > 0 ? ((places[i] as number) - (places[from] as number)) / long : 0;
      const here = values[i] as readonly number[];
      for (let k = 0; k < here.length; k++) if (Math.abs((here[k] as number) - (a[k] as number) * (1 - share) - (b[k] as number) * share) > UNSEEN) return false;
    }
    return true;
  };
  for (let i = 1; i <= last; i++) {
    if (i === last || isFixed(places[i] as number) || !goesOn(kept.at(-1) as number, i + 1)) kept.push(i);
  }
  return kept;
}
