/** What lies about in the shop lies on something, and in nothing else. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { materials } from '../../src/content/materials.ts';
import { Model } from '../../src/hands/model.ts';
import { roomFor, shared } from '../../src/hands/patch/lying.ts';
import type { Plot } from '../../src/hands/patch/lying.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { LIES } from '../../src/world/scenes/shop/patches.ts';

const read = async (name: string): Promise<Model> => new Model(await parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url)))));
/** Metres it may float or sink, and places along each side of it where somebody looks. */
const [OFF, LOOKS] = [0.004, 7];
/** Metres from it, for whoever looks for it. */
const STANDS = 0.9;
const DOWN = new Vector3(0, -1, 0);

test('each of them rests on what is under it, and stands in nothing', async () => {
  const own = await read('materials');
  const plain = new MeshBasicMaterial({ side: DoubleSide });
  const shop: Mesh[] = [];
  for (const name of ['shop_building', 'shop_things', 'shop_small']) {
    const model = await read(name);
    model.pack.nodes.forEach((node, i) => {
      if (node.mesh === null) return;
      const mesh = new Mesh(model.geometry(node.name), plain);
      mesh.name = node.name;
      mesh.matrixWorld.copy(model.nodes[i]!.matrixWorld);
      shop.push(mesh);
    });
  }
  const caster = new Raycaster();
  const wrong: string[] = [];
  for (const [stuff, [x, y, z, turn]] of Object.entries(LIES)) {
    const geometry = own.geometry(`take:${stuff}`);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    let [highest, what] = [-Infinity, 'nothing'];
    for (let i = 0; i <= LOOKS; i++) for (let j = 0; j <= LOOKS; j++) {
      const from = new Vector3(min.x + ((max.x - min.x) * i) / LOOKS, 0, min.z + ((max.z - min.z) * j) / LOOKS).applyAxisAngle(new Vector3(0, 1, 0), (turn * Math.PI) / 180);
      caster.set(from.add(new Vector3(x, y + max.y + 0.02, z)), DOWN);
      caster.far = max.y + 0.2;
      const [first] = caster.intersectObjects(shop, false);
      if (first !== undefined && first.point.y > highest) [highest, what] = [first.point.y, first.object.name];
    }
    if (Math.abs(highest - y) > OFF) wrong.push(`${stuff} lies at ${y}, and ${what} is at ${highest.toFixed(4)}`);
    // Whoever walks round it finds it from more than one side.
    const top = new Vector3(x, y + max.y, z);
    const seen = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).filter((way) => {
      const eye = new Vector3(x + STANDS * Math.cos(way), 1.6, z + STANDS * Math.sin(way));
      caster.set(eye, top.clone().sub(eye).normalize());
      caster.far = eye.distanceTo(top) - 0.01;
      return caster.intersectObjects(shop, false).length === 0;
    }).length;
    if (seen < 2) wrong.push(`${stuff} is seen from ${seen} of 16 sides`);
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(Object.keys(LIES).sort(), Object.keys(materials).sort());
});

test('on the cloth there is room for three of them, and for what comes off the car', () => {
  const clamp: Plot = { x: 0.07, z: 0, wide: 0.06, deep: 0.05 };
  const things: Plot[] = [];
  for (const size of [[0.11, 0.11], [0.09, 0.09], [0.07, 0.03]] as const) {
    const plot = roomFor(size, [clamp], things);
    assert.equal(shared(plot, clamp), 0, 'nothing lies on a part');
    for (const other of things) assert.ok(shared(plot, other) < 4e-4, 'they hardly touch');
    things.push(plot);
  }
});
