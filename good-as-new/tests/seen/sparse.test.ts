/** On the simplest quality the box and the tea have few triangles, and still look like themselves. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Mesh, PerspectiveCamera, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { Scribbler } from '../../src/hands/scribbler.ts';
import { sparing } from '../../src/world/fx/sparse.ts';
import { Tea } from '../../src/world/fx/tea.ts';
import { CASTS } from '../../src/world/render/shadows.ts';
import { Thrower } from '../../src/world/render/thrower.ts';
import { table } from '../car-view/lab.ts';
import { idling, mould, outward, watch } from './lab.ts';

await sparing;
const kit = await mould('tools');
const { materials } = table().stage;
/** What `Stage.join` says about shadows, without a graphics card. */
function join(object: Object3D): void {
  object.traverse((child) => {
    if (child instanceof Thrower) child.suit('low');
    if (child.children.some((other) => other instanceof Thrower)) child.layers.disable(CASTS);
    else child.layers.enable(CASTS);
  });
}

interface Cost { drawn: number; shadow: number; throwers: number }
function cost(root: Object3D): Cost {
  const sum: Cost = { drawn: 0, shadow: 0, throwers: 0 };
  root.traverseVisible((child) => {
    if (!(child instanceof Mesh)) return;
    const { index } = child.geometry as BufferGeometry;
    if (!(child instanceof Thrower)) sum.drawn += index!.count / 3;
    if (!child.layers.isEnabled(CASTS)) return;
    sum.shadow += index!.count / 3;
    sum.throwers++;
  });
  return sum;
}
const meshes = (root: Object3D): Mesh<BufferGeometry>[] => {
  const all: Mesh<BufferGeometry>[] = [];
  root.traverseVisible((child) => { if (child instanceof Mesh && !(child instanceof Thrower)) all.push(child); });
  return all;
};

function set() {
  const run = idling('plug_fouled', true);
  const tools = kit.make();
  const box = new Scribbler(materials, tools, run);
  const tea = new Tea(materials, tools, run.spec.engine.cylinders);
  tea.root.add(tools.find('take:saucer'));
  box.rod = 'block';
  box.hold(new Vector3(0.6, 0.4, 0.3));
  box.cranking = 1;
  const live = (seconds: number) => watch(run, seconds, 1 / 60, (s, dt) => { box.step(dt, s, 80); tea.step(dt, s); });
  live(3);
  for (const { root } of [box, tea]) join(root);
  return { tools, box, tea, live };
}

test('box and tea together cost five thousand triangles, shadows included, and get all of them back', () => {
  const { tools, box, tea, live } = set();
  const roots = [box.root, tea.root];
  const before = roots.map(cost);
  const shapes = meshes(box.root).concat(meshes(tea.root)).map(({ geometry }) => [geometry, geometry.index] as const);
  box.sparse = tea.sparse = true;
  const all = () => roots.map(cost).reduce((sum, { drawn, shadow }) => sum + drawn + shadow, 0);
  assert.ok(all() <= 5000, `${all()} instead of ${before.reduce((sum, { drawn, shadow }) => sum + drawn + shadow, 0)}: ${JSON.stringify(roots.map(cost))}`);
  for (const { throwers } of roots.map(cost)) assert.equal(throwers, 1);
  live(1);
  // Put elsewhere it is joined anew.
  roots.forEach(join);
  box.sparse = tea.sparse = true;
  assert.ok(all() <= 5000);
  // The copies for a distance come and go beside it.
  const eye = new PerspectiveCamera(50, 1, 0.05, 50);
  for (const far of [9, 0.4]) {
    eye.position.set(0, 0.3, far);
    tools.refine(eye, 1080, 'low');
    box.sparse = tea.sparse = true;
    assert.ok(all() <= 5000);
  }
  box.sparse = tea.sparse = false;
  eye.position.set(0, 0.1, 0);
  tools.refine(eye, 9999, 'high');
  assert.deepEqual(roots.map(cost), before);
  meshes(box.root).concat(meshes(tea.root)).forEach(({ geometry }, i) => assert.ok(geometry === shapes[i]![0] && geometry.index === shapes[i]![1]));
});

test('a coarse copy is as big as the thing, and nothing of it is inside out', () => {
  const { box, tea } = set();
  const size = (mesh: Mesh<BufferGeometry>) => new Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as never);
  const fine = meshes(box.root).concat(meshes(tea.root)).map(size);
  box.sparse = tea.sparse = true;
  meshes(box.root).concat(meshes(tea.root)).forEach((mesh, i) => {
    assert.ok(outward(mesh.geometry) > 0.97, `${mesh.name || mesh.parent?.name}: ${outward(mesh.geometry)}`);
    const [a, b] = [fine[i]!, size(mesh)];
    // The box has lost its feet, which nobody sees.
    const off = Math.max(a.max.distanceTo(b.max), Math.abs(a.min.x - b.min.x), Math.abs(a.min.z - b.min.z));
    assert.ok(off < 0.005, `${mesh.name || mesh.parent?.name} is ${(off * 1000).toFixed(1)} mm smaller`);
  });
});
