/** Hoses close up: rounder than their models, without a gap in them, and with nothing else changed. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry, Mesh, Object3D } from 'three';
import { rounder } from '../../src/world/car/rounder.ts';
import { Tube, netOf } from '../../src/world/car/tube.ts';
import { craftIndex } from '../../src/world/render/vertex.ts';
import { look } from './lab.ts';

const { view } = look();
const modelOf = (slot: string): BufferGeometry => (view.part(slot) as Object3D).children.find((child): child is Mesh<BufferGeometry> => 'geometry' in child)?.geometry as BufferGeometry;

/** Every edge with the triangles beside it, as the ways those look. */
function edges(geometry: BufferGeometry): Map<string, { ways: Vector3[]; middle: Vector3 }> {
  const { points, whose } = netOf(geometry);
  const index = geometry.index as BufferAttribute;
  const all = new Map<string, { ways: Vector3[]; middle: Vector3 }>();
  for (let c = 0; c < index.count; c += 3) {
    if (geometry.getAttribute('mat').getX(index.getX(c)) !== craftIndex('rubber')) continue;
    const three = [0, 1, 2].map((k) => whose[index.getX(c + k)] as number);
    const [a, b, d] = three.map((i) => points[i]) as [Vector3, Vector3, Vector3];
    const way = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    three.forEach((i, k) => {
      const j = three[(k + 1) % 3] as number;
      const name = `${Math.min(i, j)} ${Math.max(i, j)}`;
      const one = all.get(name) ?? { ways: [], middle: (points[i] as Vector3).clone().add(points[j] as Vector3).divideScalar(2) };
      all.set(name, one);
      one.ways.push(way);
    });
  }
  return all;
}

for (const slot of ['hose_top', 'hose_bottom', 'hose_heater']) {
  test(`${slot} has more than fourteen sides close up, and no gap between them`, () => {
    const model = modelOf(slot);
    const { geometry, error } = rounder(model);
    assert.ok(error > 0.0003 && error < 0.002, `${error * 1000} mm`);
    const tube = Tube.of(model, new Vector3());
    const folds: number[] = [];
    for (const { ways, middle } of edges(geometry).values()) {
      assert.equal(ways.length, 2, `an edge at ${middle.toArray()} has ${ways.length} sides`);
      const { t } = tube.nearest(middle);
      if (t > 0.2 && t < 0.8) folds.push((ways[0] as Vector3).angleTo(ways[1] as Vector3));
    }
    // Fourteen sides would turn 26 degrees from one to the next. Where the hose is moulded into a rib a few turn further.
    folds.sort((a, b) => a - b);
    const most = ((folds[Math.floor(folds.length * 0.97)] as number) * 180) / Math.PI;
    assert.ok(most < 26, `${most.toFixed(0)} degrees from side to side`);
  });
}

test('crust on a hose and the corners of the model stay what they are', () => {
  const model = modelOf('hose_top');
  const { geometry } = rounder(model);
  const craft = craftIndex('plaster');
  const lumps = (one: BufferGeometry) => {
    const [index, mat] = [one.index as BufferAttribute, one.getAttribute('mat')];
    return Array.from(index.array).filter((i) => mat.getX(i) === craft);
  };
  assert.ok(lumps(model).length > 0);
  assert.deepEqual(lumps(geometry), lumps(model));
  for (const name of ['position', 'normal', 'uv', 'mat', 'mask']) {
    const [was, now] = [model.getAttribute(name).array, geometry.getAttribute(name).array];
    assert.deepEqual(now.slice(0, was.length), was, name);
  }
});
