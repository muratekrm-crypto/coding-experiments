/** A slap on the roof sends the car home, and it has to land on the roof: a hand's width lower it opens a door. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Mesh, MeshBasicMaterial, Ray, Vector3 } from 'three';
import type { Object3D } from 'three';
import { farewell } from '../../src/world/scenes/shop/farewell.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { boxIn, Things } from '../../src/world/shop/things.ts';
import { Mould } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';

const file = readFileSync(new URL('../../public/assets/packs/keklik_body.wasm', import.meta.url));
const plain = new Proxy({}, { get: () => () => new MeshBasicMaterial() });
const root = new Mould(await parsePack(new Uint8Array(file)), plain as never, {} as never, () => null).make();
root.updateMatrixWorld(true);

/** Every corner of the sheet above the doors, and which way its wall of the car is. */
function sheet(): Vector3[] {
  const corners: Vector3[] = [];
  root.traverse((one: Object3D) => {
    if (!(one instanceof Mesh)) return;
    const { position } = one.geometry.attributes as Record<string, { count: number }>;
    for (let i = 0; i < position!.count; i++) {
      const at = new Vector3().fromBufferAttribute(position as never, i).applyMatrix4(one.matrixWorld);
      if (at.y > 1.43 && at.y < 1.5 && Math.abs(at.x) < 0.6 && at.z > -0.3 && at.z < 1.05) corners.push(at);
    }
  });
  return corners;
}

function shop() {
  const things = new Things();
  const given: string[] = [];
  farewell({
    things, foley: { knock() {} }, note() {}, done() {}, day: { give: (car: string) => given.push(car) > 0 },
    cars: { bay: { id: 'cream', view: { isOpen: () => 0 } } },
  } as unknown as Shop);
  for (const name of ['fl', 'fr', 'rl', 'rr']) {
    const on = root.getObjectByName(`door:${name}`)!;
    things.add({ name, box: boxIn(on), on, use() {} });
  }
  return { things, given };
}

const EYES = 1.6;
const PLACES = [[1.3, -0.1], [1.3, 0.8], [1.85, 0.4], [1.8, 1.2], [-1.3, 0.3], [-1.8, 0.9]] as const;
const from = (x: number, z: number, to: Vector3): Ray => {
  const eye = new Vector3(x, EYES, z);
  return new Ray(eye, to.clone().sub(eye).normalize());
};

test('wherever one sees the roof, one hits the roof', () => {
  const { things, given } = shop();
  const corners = sheet();
  assert.ok(corners.length > 50, `the roof has ${corners.length} corners`);
  for (const [x, z] of PLACES) {
    // What one reaches with an arm and a step: the half on this side.
    const near = corners.filter((one) => Math.sign(one.x) === Math.sign(x) && one.distanceTo(new Vector3(x, EYES, z)) < 1.9);
    assert.ok(near.length > 10, `${near.length} from ${x}, ${z}`);
    for (const one of near) assert.equal(things.under(from(x, z, one))?.name, 'roof', `from ${x}, ${z} at ${one.toArray().map((v) => v.toFixed(2)).join(', ')}`);
  }
  things.get('roof')!.use(from(1.3, 0.3, corners[0]!));
  assert.deepEqual(given, ['cream']);
});

test('the glass under it belongs to the door', () => {
  const { things } = shop();
  for (const [x, z] of PLACES) {
    for (const [name, at] of [['f', -0.1], ['r', 0.5]] as const) {
      const pane = new Vector3(Math.sign(x) * 0.68, 1.2, at);
      assert.equal(things.under(from(x, z, pane))?.name, `${name}${x > 0 ? 'r' : 'l'}`, `from ${x}, ${z}`);
    }
  }
});

test('where a script is told the roof is, there is the roof', () => {
  const { things } = shop();
  for (const [x, z] of PLACES) assert.equal(things.under(from(x, z, things.middle('roof')!))?.name, 'roof', `from ${x}, ${z}`);
});
