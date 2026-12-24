/** Profiles pulled along a line: skirting, rails, cornices, the frames of doors. */
import { ShapeUtils, Vector2 } from 'three';
import { cross, dot, thinned, type MeshBuilder, type Paint, type Shade, type Vec3, type Wear } from './mesh';

/** Points of a cross-section, from its lower to its upper edge as one looks at the finished piece: out of the wall, and up. */
export type Outline = readonly (readonly [out: number, up: number])[];

interface Point {
  out: number;
  up: number;
  /** Where the surface looks here, in the plane of the cross-section. */
  normal: readonly [out: number, up: number];
  /** Length of the outline up to here: its place across the grain. */
  way: number;
}

export interface Profile {
  outline: Outline;
  /** Two points per flat part. */
  parts: readonly (readonly [Point, Point])[];
}

/** Corners flatter than this are round: their two sides share a normal. */
const SOFT = Math.cos((38 * Math.PI) / 180);

export function profile(outline: Outline): Profile {
  const flat = outline.slice(1).map(([out, up], i) => {
    const [fromOut, fromUp] = outline[i] as readonly [number, number];
    const length = Math.hypot(out - fromOut, up - fromUp);
    return { length, normal: [(up - fromUp) / length, (fromOut - out) / length] as const };
  });
  const between = (i: number, other: number): readonly [number, number] => {
    const [a, b] = [flat[i], flat[other]];
    if (!a) throw new Error('A profile needs two points');
    if (!b || a.normal[0] * b.normal[0] + a.normal[1] * b.normal[1] < SOFT) return a.normal;
    const sum = [a.normal[0] + b.normal[0], a.normal[1] + b.normal[1]] as const;
    const length = Math.hypot(...sum);
    return [sum[0] / length, sum[1] / length];
  };
  let way = 0;
  const parts = flat.map(({ length }, i): [Point, Point] => {
    const [from, to] = [outline[i], outline[i + 1]] as [readonly [number, number], readonly [number, number]];
    const start = way;
    way += length;
    return [
      { out: from[0], up: from[1], normal: between(i, i - 1), way: start },
      { out: to[0], up: to[1], normal: between(i, i + 1), way },
    ];
  });
  return { outline, parts };
}

/** Where along its line a moulding is cut: straight across, or at a place that depends on the point of the outline, for a mitre. */
export type Cut = number | ((out: number, up: number) => number);

/** How a cross-section stands in the room: along the line, out of the wall, and up. */
export interface Course {
  /** Any point of the line, and the three directions, each of length 1. */
  at: Vec3;
  along: Vec3;
  out: Vec3;
  up: Vec3;
}

export interface Pull {
  course: Course;
  /** In order: both ends, and whatever lies between them where the shade is worked out. */
  cuts: readonly Cut[];
  paint: Paint;
  shade?: Shade;
  wear?: Wear;
  /** Closes the ends. Only where nothing else covers them. */
  capped?: boolean;
}

export function pull(mesh: MeshBuilder, { outline, parts }: Profile, { course: { at, along, out, up }, cuts, paint, shade, wear, capped = false }: Pull): void {
  const place = (cut: Cut, o: number, u: number): { point: Vec3; long: number } => {
    const long = typeof cut === 'number' ? cut : cut(o, u);
    const coordinate = (i: 0 | 1 | 2) => at[i] + along[i] * long + out[i] * o + up[i] * u;
    return { point: [coordinate(0), coordinate(1), coordinate(2)], long };
  };
  // Whether out, up and along turn to the right decides which way round the corners go.
  const isTurned = dot(cross(out, up), along) > 0;
  // Only the cuts between which the shade does not go on straight. All parts share them, or a seam would open.
  const places = cuts.map((cut) => place(cut, 0, 0).long);
  const isEven = shade || wear;
  const needed = cuts.length < 3 ? cuts : thinned(places, (i) => (isEven ? outline.flatMap(([o, u]) => {
    const { point } = place(cuts[i] as Cut, o, u);
    return [shade?.(...point) ?? 1, wear?.(...point) ?? 0];
  }) : []), () => false).map((i) => cuts[i] as Cut);
  for (const [a, b] of parts) {
    const rows = needed.map((cut) =>
      [a, b].map(({ out: o, up: u, normal, way }) => {
        const { point, long } = place(cut, o, u);
        const direction: Vec3 = [
          out[0] * normal[0] + up[0] * normal[1], out[1] * normal[0] + up[1] * normal[1], out[2] * normal[0] + up[2] * normal[1],
        ];
        return mesh.vertex(point, direction, shade?.(...point) ?? 1, [long, way], paint, wear?.(...point));
      }) as [number, number]);
    for (let k = 1; k < rows.length; k++) {
      const [low, high] = rows[k - 1] as [number, number];
      const [nextLow, nextHigh] = rows[k] as [number, number];
      if (isTurned) mesh.quad(low, high, nextHigh, nextLow);
      else mesh.quad(low, nextLow, nextHigh, high);
    }
  }
  if (!capped) return;
  const corners = ShapeUtils.triangulateShape(outline.map(([o, u]) => new Vector2(o, u)), []);
  for (const isEnd of [false, true]) {
    const cut = (isEnd ? cuts.at(-1) : cuts[0]) as Cut;
    const normal = along.map((share) => (isEnd ? share : -share)) as unknown as Vec3;
    const numbers = outline.map(([o, u]) => {
      const { point } = place(cut, o, u);
      return mesh.vertex(point, normal, shade?.(...point) ?? 1, [o, u], paint, wear?.(...point));
    });
    for (const [a, b, c] of corners as [number, number, number][]) {
      const area = turnOf(outline, a, b, c);
      const isForward = area > 0 === (isTurned === isEnd);
      mesh.triangle(numbers[a] as number, numbers[isForward ? b : c] as number, numbers[isForward ? c : b] as number);
    }
  }
}

function turnOf(outline: Outline, a: number, b: number, c: number): number {
  const [p, q, r] = [outline[a], outline[b], outline[c]] as [readonly [number, number], readonly [number, number], readonly [number, number]];
  return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
}
