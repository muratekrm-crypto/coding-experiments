/** Flat things that are screwed or pinned to a wall: enamel signs, cards, paper. */
import type { MeshBuilder, Paint, Shade, Vec3 } from './mesh';
import { cross } from './mesh';
import type { Surface } from '../writing/onsurface';

export interface Plate {
  /** Width and height; `at` of the surface is its middle. */
  size: readonly [wide: number, high: number];
  paint: Paint;
  /** Radius of its corners. */
  round?: number;
  thick?: number;
  /** A painted line along its edge. */
  line?: { paint: Paint; inset: number; wide: number };
  screws?: Paint;
  shade?: Shade;
}

/** Where a point of a surface lies: so far along it, up, and in front of it. */
export function on({ at, along, up }: Surface, x: number, y: number, high: number): Vec3 {
  const out = cross(along, up);
  const coordinate = (i: 0 | 1 | 2) => at[i] + along[i] * x + up[i] * y + out[i] * high;
  return [coordinate(0), coordinate(1), coordinate(2)];
}

/** Points of a rectangle with round corners, counter-clockwise. */
function outline([wide, high]: readonly [number, number], round: number, steps = 4): [number, number][] {
  const [a, b] = [wide / 2 - round, high / 2 - round];
  return ([[1, -1, -0.5], [1, 1, 0], [-1, 1, 0.5], [-1, -1, 1]] as const).flatMap(([sx, sy, turn]) =>
    Array.from({ length: round > 0 ? steps + 1 : 1 }, (_, i): [number, number] => {
      const angle = (turn + (i / steps) * 0.5) * Math.PI;
      return [sx * a + round * Math.cos(angle), sy * b + round * Math.sin(angle)];
    }));
}

export function buildPlate(mesh: MeshBuilder, surface: Surface, { size, paint, round = 0.012, thick = 0.006, line, screws, shade }: Plate): void {
  const front = cross(surface.along, surface.up);
  const point = (x: number, y: number, high: number, normal: Vec3, how: Paint) => {
    const where = on(surface, x, y, high);
    return mesh.vertex(where, normal, shade?.(...where) ?? 1, [x, y], how);
  };
  const ring = outline(size, round);
  const soft = Math.min(0.003, thick * 0.6);
  const inner = outline([size[0] - 2 * soft, size[1] - 2 * soft], Math.max(0, round - soft));
  const face = inner.map(([x, y]) => point(x, y, thick, front, paint));
  for (let k = 2; k < face.length; k++) mesh.triangle(face[0] as number, face[k - 1] as number, face[k] as number);
  // The rim: a soft edge, and down to the wall.
  const sideways = ring.map(([x, y], k): Vec3 => {
    const [a, b] = [ring[(k + ring.length - 1) % ring.length], ring[(k + 1) % ring.length]] as [[number, number], [number, number]];
    const [dx, dy] = round > 0 ? [b[0] - a[0], b[1] - a[1]] : [-y, x];
    const length = Math.hypot(dx, dy);
    return [0, 1, 2].map((i) => (surface.along[i] as number) * (dy / length) - (surface.up[i] as number) * (dx / length)) as unknown as Vec3;
  });
  const edge = ring.map(([x, y], k) => point(x, y, thick - soft, sideways[k] as Vec3, paint));
  const foot = ring.map(([x, y], k) => point(x, y, -0.002, sideways[k] as Vec3, paint));
  for (let k = 0; k < ring.length; k++) {
    const next = (k + 1) % ring.length;
    mesh.quad(edge[k] as number, edge[next] as number, face[next] as number, face[k] as number);
    mesh.quad(foot[k] as number, foot[next] as number, edge[next] as number, edge[k] as number);
  }
  if (line) buildRing(mesh, surface, [size[0] - 2 * line.inset, size[1] - 2 * line.inset], Math.max(0, round - line.inset * 0.6), line.wide, thick + 0.0006, line.paint, shade);
  if (!screws) return;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      buildHead(mesh, surface, [sx * (size[0] / 2 - 0.018), sy * (size[1] / 2 - 0.018)], 0.0055, thick + 0.0018, screws, shade);
    }
  }
}

/** The flat head of a screw or a nail: there are hundreds, so it has as few corners as will do. */
export function buildHead(mesh: MeshBuilder, surface: Surface, [x, y]: readonly [number, number], radius: number, high: number, paint: Paint, shade?: Shade): void {
  const front = cross(surface.along, surface.up);
  const corners = Array.from({ length: 6 }, (_, i) => {
    const turn = (i / 6) * 2 * Math.PI;
    const at = on(surface, x + radius * Math.cos(turn), y + radius * Math.sin(turn), high);
    return mesh.vertex(at, front, shade?.(...at) ?? 1, [x, y], paint);
  });
  for (let k = 2; k < 6; k++) mesh.triangle(corners[0] as number, corners[k - 1] as number, corners[k] as number);
}

/** A line painted along the edge of a rectangle. */
export function buildRing(mesh: MeshBuilder, surface: Surface, size: readonly [number, number], round: number, wide: number, high: number, paint: Paint, shade?: Shade): void {
  const front = cross(surface.along, surface.up);
  const [outer, inner] = [outline(size, round), outline([size[0] - 2 * wide, size[1] - 2 * wide], Math.max(0, round - wide))].map((points) =>
    points.map(([x, y]) => {
      const where = on(surface, x, y, high);
      return mesh.vertex(where, front, shade?.(...where) ?? 1, [x, y], paint);
    })) as [number[], number[]];
  // Round corners may have become sharp ones on the inside: then several points share one.
  const count = outer.length;
  for (let k = 0; k < count; k++) {
    const next = (k + 1) % count;
    const at = (list: number[], i: number) => (list.length === count ? list[i] : list[Math.floor((i / count) * list.length)]) as number;
    const [a, b] = [at(inner, k), at(inner, next)];
    if (a !== b) mesh.quad(outer[k] as number, outer[next] as number, b, a);
    else mesh.triangle(outer[k] as number, outer[next] as number, a);
  }
}
