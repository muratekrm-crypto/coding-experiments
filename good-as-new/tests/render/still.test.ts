/** Things that stand still aren't worked out again, and nobody who has moved is forgotten. */
import '../../src/world/render/still.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Object3D, Quaternion, Scene, Vector3 } from 'three';

/** Which of them are worked out while something is done. */
function worked(things: readonly Object3D[], act: () => void): boolean[] {
  const seen = new Set<Object3D>();
  for (const thing of things) {
    thing.matrixWorld.multiplyMatrices = function (a, b) {
      seen.add(thing);
      return Matrix4.prototype.multiplyMatrices.call(this, a, b);
    };
  }
  act();
  return things.map((thing) => seen.has(thing));
}

function street(): { scene: Scene; car: Object3D; door: Object3D; handle: Object3D; lamp: Object3D } {
  const scene = new Scene();
  scene.matrixWorldAutoUpdate = false;
  const [car, door, handle, lamp] = [new Object3D(), new Object3D(), new Object3D(), new Object3D()];
  scene.add(car, lamp);
  car.add(door);
  door.add(handle);
  car.position.set(1, 0, 0);
  door.position.set(0, 1, 0);
  handle.position.set(0, 0, 1);
  scene.updateMatrixWorld(false);
  return { scene, car, door, handle, lamp };
}

test('whatever stands where it stood is passed over, and what has moved takes along what hangs on it', () => {
  const { scene, car, door, handle, lamp } = street();
  assert.deepEqual(new Vector3().setFromMatrixPosition(handle.matrixWorld).toArray(), [1, 1, 1]);
  const all = [car, door, handle, lamp];
  assert.deepEqual(worked(all, () => scene.updateMatrixWorld(false)), [false, false, false, false], 'nothing has moved');
  door.rotation.y = Math.PI / 2;
  assert.deepEqual(worked(all, () => scene.updateMatrixWorld(false)), [false, true, true, false]);
  assert.deepEqual(worked(all, () => scene.updateMatrixWorld()), [true, true, true, true], 'without a word all of them are worked out');
});

test('somebody who asks where one of them is hides nothing from the others', () => {
  const { scene, car, door, handle } = street();
  const mirror = new Object3D();
  car.add(mirror);
  scene.updateMatrixWorld(false);
  car.position.x = 5;
  assert.equal(handle.getWorldPosition(new Vector3()).x, 5);
  scene.updateMatrixWorld(false);
  assert.equal(new Vector3().setFromMatrixPosition(mirror.matrixWorld).x, 5, 'nobody had asked for the mirror');
  // The car alone has been brought up to date, and then somebody wants the door without asking for the car.
  car.position.x = 6;
  car.updateWorldMatrix(true, false);
  door.updateWorldMatrix(false, true);
  assert.equal(new Vector3().setFromMatrixPosition(handle.matrixWorld).x, 6);
  car.position.x = 7;
  car.updateWorldMatrix(true, false);
  door.updateMatrixWorld();
  assert.equal(new Vector3().setFromMatrixPosition(handle.matrixWorld).x, 7);
});

test('what is hung up elsewhere is elsewhere, and what is placed by hand is looked at every time', () => {
  const { scene, car, door, handle, lamp } = street();
  lamp.position.x = -3;
  lamp.add(handle);
  scene.updateMatrixWorld(false);
  assert.equal(new Vector3().setFromMatrixPosition(handle.matrixWorld).x, -3);
  handle.removeFromParent();
  handle.updateMatrixWorld(false);
  assert.equal(new Vector3().setFromMatrixPosition(handle.matrixWorld).x, 0);

  door.add(handle);
  door.matrixAutoUpdate = false;
  door.matrix.makeTranslation(0, 9, 0);
  scene.updateMatrixWorld(false);
  assert.equal(new Vector3().setFromMatrixPosition(handle.matrixWorld).y, 9);
  car.matrixAutoUpdate = car.matrixWorldAutoUpdate = false;
  car.matrixWorld.makeTranslation(0, 20, 0);
  scene.updateMatrixWorld(false);
  assert.equal(new Vector3().setFromMatrixPosition(handle.matrixWorld).y, 29);
});

/** Whatever is done to a tree of things, afterwards everything is where it would be if one worked out all of it. */
test('nobody is forgotten, whatever is done and asked in whatever order', () => {
  let seed = 7;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const [place, turn, size] = [new Vector3(), new Quaternion(), new Vector3()];
  for (let round = 0; round < 40; round++) {
    const scene = new Scene();
    scene.matrixWorldAutoUpdate = false;
    const things: Object3D[] = [scene];
    const pick = (): Object3D => things[Math.floor(random() * things.length)]!;
    for (let i = 0; i < 40; i++) {
      const thing = new Object3D();
      pick().add(thing);
      things.push(thing);
    }
    const hangsOn = (one: Object3D | null, other: Object3D): boolean => one !== null && (one === other || hangsOn(one.parent, other));
    for (let step = 0; step < 60; step++) {
      for (let acts = 0; acts < 4; acts++) {
        const [thing, other] = [things[1 + Math.floor(random() * 40)]!, pick()];
        switch (Math.floor(random() * 9)) {
          case 0: thing.position.set(random(), random(), random()); break;
          case 1: thing.rotation.set(random(), random(), random()); break;
          case 2: thing.scale.setScalar(0.5 + random()); break;
          case 3: if (!hangsOn(other, thing)) other.add(thing); break;
          case 4: if (!hangsOn(other, thing)) other.attach(thing); break;
          case 5: thing.updateWorldMatrix(true, random() < 0.5); break;
          case 6: thing.updateWorldMatrix(false, random() < 0.5); break;
          case 7: thing.updateMatrixWorld(random() < 0.5 ? undefined : random() < 0.5); break;
          case 8: thing.applyMatrix4(new Matrix4().makeRotationX(random())); break;
        }
      }
      scene.updateMatrixWorld(false);
      const check = (thing: Object3D, on: Matrix4): void => {
        const own = thing === scene ? new Matrix4() : new Matrix4().compose(thing.position, thing.quaternion, thing.scale).premultiply(on);
        const off = Math.max(...own.elements.map((value, i) => Math.abs(value - thing.matrixWorld.elements[i]!)));
        assert.ok(off < 1e-6, `round ${round}, step ${step}: off by ${off}`);
        own.decompose(place, turn, size);
        for (const child of thing.children) check(child, own);
      };
      check(scene, new Matrix4());
    }
  }
});
