/** Meshes built in code: every face looks to the side its normals say. */
import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { MeshBuilder } from '../../src/render/building/mesh';

const paint = { material: 'plaster', ink: 'oat' } as const;

/** For every triangle: its area, and how well its own direction agrees with the normals of its corners (1 is best). */
function faces(geometry: BufferGeometry) {
  const { position, normal } = geometry.attributes as Record<string, { getX(i: number): number; getY(i: number): number; getZ(i: number): number }>;
  const read = (list: typeof position, i: number) => [list!.getX(i), list!.getY(i), list!.getZ(i)] as [number, number, number];
  const index = geometry.getIndex()!;
  return Array.from({ length: index.count / 3 }, (_, face) => {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(face * 3 + k)) as [number, number, number];
    const [p, q, r] = [read(position, a), read(position, b), read(position, c)];
    const u = q.map((value, k) => value - p[k]!) as [number, number, number];
    const v = r.map((value, k) => value - p[k]!) as [number, number, number];
    const across = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...across);
    const mean = [0, 1, 2].map((k) => (read(normal, a)[k]! + read(normal, b)[k]! + read(normal, c)[k]!) / 3);
    const agreement = across.reduce((sum, value, k) => sum + (value / length) * mean[k]!, 0) / Math.hypot(...mean);
    return { area: length / 2, agreement };
  });
}

describe('MeshBuilder', () => {
  it('builds bars that are closed and look outwards', () => {
    const builder = new MeshBuilder();
    builder.bar({ x: [0, 1], y: [0, 0.1], z: [-0.05, 0.05], paint, bevel: 0.01 });
    expect([builder.vertices, builder.triangles]).toEqual([24, 44]);
    for (const { area, agreement } of faces(builder.build())) {
      expect(area).toBeGreaterThan(0);
      // Edges are shaded round: their corners belong to two faces.
      expect(agreement).toBeGreaterThan(0.94);
    }
  });

  it('cuts holes out of panels and keeps the rest', () => {
    const builder = new MeshBuilder();
    builder.panel({ at: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], size: [8, 3.2], paint, holes: [[1, 3, 0.5, 2.5], [5, 6, 0, 2]], rings: [0.1, 0.4] });
    const found = faces(builder.build());
    expect(found.every(({ agreement }) => agreement > 0.999)).toBe(true);
    expect(found.reduce((sum, { area }) => sum + area, 0)).toBeCloseTo(8 * 3.2 - 4 - 2, 3);
  });

  it('turns faces to the side one asks for, whichever way the grain runs', () => {
    const spans = { x: [1, 4], y: [0, 3], z: [-5, -1] } as const;
    for (const axis of [0, 1, 2] as const) {
      for (const sign of [1, -1] as const) {
        for (const grain of ([0, 1, 2] as const).filter((way) => way !== axis)) {
          const builder = new MeshBuilder();
          builder.face({ axis, sign, at: 2, ...spans, grain, paint, holes: [{ x: [1, 2], y: [0, 1], z: [-5, -4] }] });
          const geometry = builder.build();
          expect(geometry.attributes.normal!.getComponent(0, axis)).toBe(sign);
          expect(faces(geometry).every(({ agreement }) => agreement > 0.999)).toBe(true);
          geometry.computeBoundingBox();
          const { min, max } = geometry.boundingBox!;
          const expected = [spans.x, spans.y, spans.z].map((span, i) => (i === axis ? [2, 2] : span));
          expect([0, 1, 2].map((i) => [min.getComponent(i), max.getComponent(i)])).toEqual(expected);
          // The hole lies at the lower ends of all three.
          const places = Array.from({ length: geometry.attributes.position!.count }, (_, i) => [0, 1, 2].map((k) => geometry.attributes.position!.getComponent(i, k)));
          const lowest = [spans.x[0], spans.y[0], spans.z[0]].map((low, i) => (i === axis ? 2 : low));
          expect(places.some((place) => place.every((value, i) => value === lowest[i]))).toBe(false);
        }
      }
    }
  });
});
