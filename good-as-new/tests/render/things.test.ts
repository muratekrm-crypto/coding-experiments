import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { Book, MAX_SCHEMES } from '../../src/world/render/book.ts';
import { cells, mergeStill } from '../../src/world/render/merge.ts';
import { FIRST_SLOT, PALETTE, colourIndex, linear } from '../../src/world/render/palette.ts';
import { Regions } from '../../src/world/render/regions.ts';

/** One triangle in the vertex layout, facing +Z. */
function triangle(colour: number, lit = false): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2));
  if (lit) g.setAttribute('uv1', new BufferAttribute(new Float32Array([0.1, 0.1, 0.2, 0.1, 0.1, 0.2]), 2));
  g.setAttribute('mat', new BufferAttribute(new Uint8Array([3, colour, 128, 0, 3, colour, 128, 0, 3, colour, 128, 0]), 4));
  g.setAttribute('mask', new BufferAttribute(new Uint8Array(12).fill(200), 4, true));
  g.setIndex([0, 1, 2]);
  return g;
}

/** The way a triangle faces by the order of its corners. */
function facing(g: BufferGeometry, first: number): Vector3 {
  const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(g.getAttribute('position'), g.index?.getX(first + k) ?? 0)) as [Vector3, Vector3, Vector3];
  return b.sub(a).cross(c.sub(a)).normalize();
}

test('merging moves, turns and keeps the triangles the right way round', () => {
  const book = new Book();
  const merged = mergeStill([
    { geometry: triangle(4) },
    { geometry: triangle(4), matrix: new Matrix4().makeRotationY(Math.PI / 2).setPosition(5, 0, 0) },
    { geometry: triangle(4), matrix: new Matrix4().makeScale(-1, 1, 1) },
  ], book);
  assert.equal(merged.getAttribute('position').count, 9);
  assert.equal(merged.getAttribute('position').getX(3), 5);
  for (const first of [0, 3, 6]) {
    const normal = new Vector3().fromBufferAttribute(merged.getAttribute('normal'), first).normalize();
    assert.ok(facing(merged, first).dot(normal) > 0.99, `triangle ${first / 3}`);
  }
  assert.ok(Math.abs(merged.getAttribute('mask').getX(0) - 200 / 255) < 1e-6);
});

test('merged things keep their own slot colours as ordinary palette numbers', () => {
  const book = new Book();
  const slot = colourIndex('paint_a');
  const merged = mergeStill([
    { geometry: triangle(slot), slots: { paint_a: 'tomato' } },
    { geometry: triangle(slot), slots: { paint_a: '#123456' } },
    { geometry: triangle(slot), slots: { paint_a: '#123456' } },
    { geometry: triangle(colourIndex('red')) },
  ], book);
  const colour = (part: number) => merged.getAttribute('mat').getY(part * 3);
  assert.equal(colour(0), colourIndex('tomato'));
  assert.equal(colour(1), colour(2), 'the same colour twice is one entry');
  assert.equal(colour(3), colourIndex('red'));
  assert.ok(colour(1) < FIRST_SLOT);
  book.colour(colour(1)).forEach((c, i) => assert.ok(Math.abs(c - (linear('123456')[i] as number)) < 1e-6));
  book.setPalette({ tomato: '000000' });
  assert.ok(book.colour(colour(1))[2] > 0, 'a new palette leaves own colours alone');
});

test('uv1 survives only when every part has it', () => {
  const book = new Book();
  assert.ok(mergeStill([{ geometry: triangle(1, true) }, { geometry: triangle(1, true) }], book).hasAttribute('uv1'));
  assert.ok(!mergeStill([{ geometry: triangle(1, true) }, { geometry: triangle(1) }], book).hasAttribute('uv1'));
});

test('colour schemes are given back and used again', () => {
  const book = new Book();
  const first = book.addScheme({ paint_a: 'red' });
  book.addScheme({ paint_a: 'blue' });
  book.removeScheme(first);
  assert.equal(book.addScheme({ paint_a: 'green' }), first);
  for (let i = 3; i < MAX_SCHEMES; i++) book.addScheme({});
  assert.throws(() => book.addScheme({}), /removeScheme/);
  assert.ok(PALETTE.red.length === 6);
});

const camera = (at: [number, number, number], to: [number, number, number]) => {
  const c = new PerspectiveCamera(60, 16 / 9, 0.05, 100);
  c.position.set(...at);
  c.lookAt(...to);
  c.updateMatrixWorld();
  return c;
};

/** Shop, a street before its door at z = 3, and a yard that is reached from the street at x = 10. */
const town = () => new Regions([
  { name: 'shop', low: [-3, 0, -3], high: [3, 3, 3] },
  { name: 'street', low: [-10, 0, 3], high: [10, 9, 12] },
  { name: 'yard', low: [10, 0, 3], high: [20, 9, 12] },
], [
  { between: ['shop', 'street'], low: [-1, 0, 2.9], high: [1, 2.4, 3.1] },
  { between: ['street', 'yard'], low: [9.9, 0, 5], high: [10.1, 3, 8] },
]);

test('one sees as far as doors allow', () => {
  const regions = town();
  assert.deepEqual([...regions.seen(camera([0, 1.6, -2], [0, 1.6, -3]))], ['shop'], 'back to the door');
  assert.deepEqual([...regions.seen(camera([0, 1.6, -2], [0, 1.6, 3]))], ['shop', 'street'], 'through the door, but not round the corner');
  assert.deepEqual([...regions.seen(camera([5, 1.6, 6], [10, 1.6, 6.5]))].sort(), ['street', 'yard']);
  assert.ok(regions.seen(camera([0, 1.6, 2.8], [0.4, 1.6, -3])).has('street'), 'standing in the doorway');
  assert.equal(regions.seen(camera([0, 50, 0], [0, 0, 0])).size, 3, 'from outside of everything nothing is hidden');
});

test('a shut door hides what is behind it', () => {
  const regions = new Regions([{ name: 'a', low: [0, 0, 0], high: [1, 1, 1] }, { name: 'b', low: [1, 0, 0], high: [2, 1, 1] }],
    [{ between: ['a', 'b'], low: [1, 0, 0], high: [1, 1, 1], shut: true }]);
  assert.deepEqual([...regions.seen(camera([0.2, 0.5, 0.5], [2, 0.5, 0.5]))], ['a']);
});

test('hidden things stay in shadows and reflections, and come back when they are let go', () => {
  const regions = town();
  const car = new Mesh();
  car.layers.enable(1);
  const undo = regions.put('street', car);
  regions.update(camera([0, 1.6, -2], [0, 1.6, -3]));
  assert.ok(!car.layers.isEnabled(0) && car.layers.isEnabled(1));
  undo();
  assert.ok(car.layers.isEnabled(0));
  assert.throws(() => regions.put('moon', car), /no region "moon"/);
});

test('cells hold every triangle once, right way round, and know how far they reach', () => {
  const book = new Book();
  const parts = [0, 1, 2, 9].map((x) => ({ geometry: triangle(4), matrix: new Matrix4().makeRotationY(x).setPosition(x, -x, 0.5 * x) }));
  const merged = mergeStill(parts, book);
  const found = cells(merged, 2);
  assert.ok(found.length > 1 && found.length < 4, `${found.length} cells`);
  const names = found.flatMap((cell) => {
    const corners = [...(cell.index as BufferAttribute).array];
    assert.equal(cell.getAttribute('position'), merged.getAttribute('position'), 'the vertices are shared');
    for (const i of corners) {
      const point = new Vector3().fromBufferAttribute(merged.getAttribute('position'), i);
      assert.ok(cell.boundingSphere?.containsPoint(point) || Math.abs(cell.boundingSphere?.distanceToPoint(point) ?? 1) < 1e-5);
    }
    assert.ok((cell.boundingSphere?.radius ?? 99) < 3, 'a cell does not reach as far as the whole mesh');
    return [0, 1, 2].slice(0, corners.length / 3).map((k) => corners.slice(k * 3, k * 3 + 3).join());
  });
  const all = [0, 3, 6, 9].map((first) => [0, 1, 2].map((k) => merged.index?.getX(first + k)).join());
  assert.deepEqual(names.sort(), all.sort());
});
