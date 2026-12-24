/** What a click from anywhere on the floor means: whatever one sees there, and not the air in front of it. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { DoubleSide, Mesh, MeshBasicMaterial, Ray, Raycaster, Vector3 } from 'three';
import type { Object3D } from 'three';
import { DOCK } from '../../src/hands/hands.ts';
import { Model } from '../../src/hands/model.ts';
import { SABRI } from '../../src/world/corner/set.ts';
import { Book } from '../../src/world/render/book.ts';
import { mergeStill } from '../../src/world/render/merge.ts';
import { Models, SHOWN_LATER } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Materials } from '../../src/world/render/materials.ts';
import { Floor } from '../../src/world/camera/floor.ts';
import { Walker } from '../../src/world/camera/walker.ts';
import { FLOOR, START, WINDOW, meant } from '../../src/world/scenes/onebolt/places.ts';
import { missing } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;
const pack = (name: string) => parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
const material = new MeshBasicMaterial({ side: DoubleSide });

/** The car as it stands there, the bonnet for itself, and the old man on his stool. */
async function shop() {
  const book = new Book();
  const [body, bay] = await Promise.all(['keklik_body', 'keklik_bay'].map(async (name) => new Model(await pack(name))));
  const seen = (name: string) => !SHOWN_LATER.test(name);
  const lid = body!.below('slot:bonnet').filter(seen);
  const names = body!.pack.nodes.map(({ name }) => name).filter((name) => seen(name) && name !== 'glass_fl' && !lid.includes(name));
  const parts = (model: Model, which: readonly string[]) => new Mesh(mergeStill(model.parts(which, null), book), material);
  const bonnet = parts(body!, lid);
  const panes = new Mesh(mergeStill(body!.parts(names, null, 'glass'), book), material);
  const rest = parts(body!, names);
  const car = [bonnet, rest, panes, parts(bay!, bay!.pack.nodes.map(({ name }) => name))];
  const materials = new Proxy({}, { get: () => () => material }) as Materials;
  const sabri = new Models(materials, book).of(await pack('sabri_first')).make();
  sabri.position.set(...SABRI.at);
  sabri.rotation.y = (SABRI.turn * Math.PI) / 180;
  sabri.pose('calm');
  sabri.updateMatrixWorld(true);
  /** Every so manieth corner of something. */
  const corners = (object: Object3D, every: number): Vector3[] => {
    const found: Vector3[] = [];
    object.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const { count } = child.geometry.getAttribute('position');
      for (let i = 0; i < count; i += every) found.push(child.localToWorld(child.getVertexPosition(i, new Vector3())));
    });
    return found;
  };
  const him = ['head', 'cardigan', 'overalls'].flatMap((name) => corners(sabri.meshOf(name)!, 97)).filter(({ y }) => y > 0.7);
  // Doors, roof and glass, but neither wheels nor what is under the car.
  const cabin = corners(rest, 211).concat(corners(panes, 37)).filter(({ y, z }) => y > 0.4 && z > -0.3 && z < 1.5);
  return { car, bonnet, him, sheet: corners(bonnet, 61), cabin };
}

/** Where one can stand, all over the floor. */
function* places(): Generator<Vector3> {
  const floor = new Floor(FLOOR);
  for (const [x, z] of [[START.at[0], START.at[2]], [-0.9, -3.75], [0, -3.4], [0.8, -3], [1.6, -2.6], [1.5, -1.2], [0, -2.4], [-1.3, -2.9], [-1.6, -1.6], [-1.7, 0.6], [-1.3, 2.6], [0, 2.9], [1.5, 2.4], [1.3, 3.9]] as const) {
    const walker = new Walker(floor, x, z);
    walker.step(1 / 60, 0, 0, 0, 0, 0);
    yield walker.eye(0);
  }
}

describe('what is meant', { skip }, () => {
  test('from anywhere on the floor the radio can be reached, and the bonnet is for one thing at a time', async () => {
    const { car, bonnet, sheet } = await shop();
    const caster = new Raycaster();
    const dial = new Vector3(2.68, 0.99, -0.95);
    let [heard, closed] = [0, 0];
    for (const eye of places()) {
      const seen = (at: Vector3): Object3D | null => {
        const way = at.clone().sub(eye);
        caster.set(eye, way.clone().normalize());
        caster.far = way.length() - 0.02;
        return caster.intersectObjects(car, false)[0]?.object ?? null;
      };
      const at = (point: Vector3): Ray => new Ray(eye, point.clone().sub(eye).normalize());
      // From the door he sits in front of it.
      if (seen(dial) === null && eye.z < 1) {
        heard++;
        for (const state of ['lean', 'done', 'shut'] as const) assert.equal(meant(at(dial), state)?.what, 'radio', eye.toArray().join());
      }
      // Its hinges are down in the bay.
      for (const point of sheet.filter(({ y }) => y > 1)) {
        caster.set(eye, at(point).direction);
        caster.far = 9;
        if (caster.intersectObjects(car, false)[0]?.object !== bonnet || eye.z > -0.7) continue;
        closed++;
        // Done or not is the only thing that decides, and not where on it somebody clicks.
        assert.deepEqual((['lean', 'done'] as const).map((state) => meant(at(point), state)?.what), ['bay', 'bonnet'], `from ${eye.toArray()} at ${point.toArray()}`);
      }
    }
    assert.ok(heard >= 6 && closed > 150, `${heard}, ${closed}`);
  });

  test('wherever one sees the old man, a click means him, on the bonnet the engine, and behind it the seat', async () => {
    const { car, bonnet, him, sheet, cabin } = await shop();
    const caster = new Raycaster();
    let [clicks, lids, seats] = [0, 0, 0];
    for (const eye of places()) {
      const from = eye.toArray().map((x) => x.toFixed(2)).join();
      const first = (way: Vector3, far: number) => {
        caster.set(eye, way);
        caster.far = far;
        return caster.intersectObjects(car, false)[0]?.object ?? null;
      };
      for (const at of him) {
        const way = at.clone().sub(eye);
        const far = way.length();
        if (first(way.normalize(), far) !== null) continue;
        clicks++;
        assert.equal(meant(new Ray(eye, way))?.lean, false, `from ${from} to him at ${at.toArray().map((x) => x.toFixed(2))}`);
      }
      for (const at of sheet) {
        const way = at.clone().sub(eye).normalize();
        if (first(way, 9) !== bonnet) continue;
        lids++;
        const { lean } = meant(new Ray(eye, way)) ?? {};
        // Whoever sees its hinge through the driver's window is at the window already.
        assert.ok(lean === DOCK.id || (eye.z > -0.7 && lean === WINDOW.id), `from ${from} to the bonnet at ${at.toArray().map((x) => x.toFixed(2))}`);
      }
      for (const at of cabin) {
        const way = at.clone().sub(eye).normalize();
        caster.set(eye, way);
        caster.far = 9;
        const [hit] = caster.intersectObjects(car, false);
        // Only what is seen from outside, and not by looking through the open bay.
        if (hit === undefined || hit.object === bonnet || hit.point.distanceTo(at) > 0.03) continue;
        seats++;
        assert.equal(meant(new Ray(eye, way))?.lean, WINDOW.id, `from ${from} to the cabin at ${at.toArray().map((x) => x.toFixed(2))}`);
      }
    }
    assert.ok(clicks > 200 && lids > 200 && seats > 200, `${clicks}, ${lids} and ${seats}`);
    for (const eye of [new Vector3(-1.7, 1.61, 0.6), new Vector3(-1.6, 1.61, -1), new Vector3(...START.at)]) {
      const way = new Vector3(-0.8, 1.1, 0.1).sub(eye).normalize();
      assert.equal(meant(new Ray(eye, way))?.lean, WINDOW.id);
    }
  });
});
