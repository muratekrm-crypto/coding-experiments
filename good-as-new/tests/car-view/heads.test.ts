/** Simpler copies of bolts. Whoever stands at the engine must not see that they are copies. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { headOnly } from '../../src/world/car/marks.ts';
import { look, spec } from './lab.ts';

/** Every face that rises above the metal, with all that is known about its corners. */
function faces(geometry: BufferGeometry): string[] {
  const { index, attributes } = geometry;
  const position = geometry.getAttribute('position');
  const corners = Array.from(index?.array ?? []);
  const told = (i: number) => Object.entries(attributes).map(([name, own]) => `${name} ${Array.from({ length: own.itemSize }, (_, c) => own.getComponent(i, c))}`).join(' ');
  return Array.from({ length: corners.length / 3 }, (_, k) => corners.slice(3 * k, 3 * k + 3))
    .filter((face) => face.some((i) => position.getY(i) > 0.0005))
    .map((face) => face.map(told).join(' | '));
}

test('without its shank a bolt still has every face one can see, exactly as the model has it', () => {
  const { view } = look();
  let [bolts, before, after] = [0, 0, 0];
  for (const [id, { head }] of Object.entries(spec.bolts)) {
    if (head === 'clip' || head === 'hand') continue;
    const own = view.bolt(id)?.children.find((child: Object3D): child is Mesh<BufferGeometry> => 'geometry' in child);
    if (own === undefined) continue;
    const short = headOnly(own.geometry);
    assert.deepEqual(faces(short), faces(own.geometry), id);
    bolts++;
    before += own.geometry.index?.count ?? 0;
    after += short.index?.count ?? 0;
  }
  assert.ok(bolts > 60, `only ${bolts} bolts`);
  assert.ok(after < 0.7 * before, `it saves only ${Math.round(100 * (1 - after / before))} %`);
});
