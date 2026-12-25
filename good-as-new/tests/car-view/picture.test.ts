/** What is drawn of a car is chosen for the picture that somebody sees, and only once. */
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { signals } from '../../src/sim/index.ts';
import { Batch } from '../../src/world/car/batch.ts';
import { unseen } from '../../src/world/render/unseen.ts';
import { arrive, coldIdle, machine } from '../../tools/sim/lab.ts';
import { frame, look } from './lab.ts';

const run = machine(arrive(3));
const seen = look();
const { view, scene, stage, batches } = seen;
view.sync(run.car);
frame(seen, run, 0);

/** How often a list of triangles is thought over. */
let thought = 0;
const { choose } = Batch.prototype;
Batch.prototype.choose = function (this: Batch, ...from: Parameters<typeof choose>) {
  thought++;
  return choose.apply(this, from);
};
afterEach(() => { unseen.on = false; });

/** So many frames on, and what is in the picture then. */
function after(frames: number, picture: (one: typeof seen) => void = () => {}): number {
  for (let i = 0; i < frames; i++) frame(seen, run);
  picture(seen);
  return view.triangles;
}

test('once for every picture, and not at all for a frame that nobody sees', () => {
  thought = 0;
  after(10);
  assert.equal(thought, 10 * batches.length);
  unseen.on = true;
  thought = 0;
  after(10);
  assert.equal(thought, 0);
  view.root.visible = unseen.on = false;
  after(10);
  assert.equal(thought, 0, 'nobody sees a car that is hidden');
  view.root.visible = true;
});

test('the first picture after frames that nobody has seen is as good as if somebody had looked all the time', () => {
  const { camera } = stage;
  const goes = (x: number, y: number, z: number): void => {
    camera.position.set(x, y, z);
    camera.lookAt(0, 0.7, -1);
    camera.updateMatrixWorld();
  };
  const { quality, renderer: { domElement: picture } } = stage;
  const { height } = picture;
  Object.assign(stage, { quality: 'low' });
  picture.height = 1080;
  goes(3, 1.6, 5);
  after(60);
  goes(0.1, 1.5, -2.6);
  const first = after(1);
  const looked = after(90);
  assert.ok(first > 1.1 * looked, `${first} at first and ${looked} later: this is no place where there is too much to see`);
  goes(3, 1.6, 5);
  after(60);
  goes(0.1, 1.5, -2.6);
  unseen.on = true;
  after(90);
  unseen.on = false;
  const missed = after(1);
  assert.ok(Math.abs(missed - looked) < 0.2 * looked, `${missed} triangles, and ${looked} for whoever has looked`);
  Object.assign(stage, { quality });
  picture.height = height;
});

test('whoever brakes dives, and wheels turn and steer, before anybody asks where something is', () => {
  const [wheel, sprung] = [view.part('wheel_fl') as Object3D, scene.getObjectByName('sprung') as Object3D];
  const now = signals(coldIdle(run));
  const still = { rest: wheel.quaternion.clone(), up: 0 };
  view.update(run.car, now, 0);
  still.up = sprung.position.y;
  view.roll(1.2, 0.3);
  view.update(run.car, { ...now, ride: { ...now.ride, pitch: 0.02, lift: { front: -0.03, rear: 0.01 } } }, 0);
  assert.ok(Math.abs(sprung.position.y - still.up + 0.01) < 1e-9);
  assert.ok(Math.abs(sprung.rotation.x + 0.02) < 2e-3, `it leans ${sprung.rotation.x}`);
  const like = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.3)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -1.2)).multiply(still.rest);
  assert.ok(wheel.quaternion.angleTo(like) < 1e-6);
  const seenAt = new Quaternion().setFromRotationMatrix(wheel.matrixWorld);
  assert.ok(seenAt.angleTo(like) < 1e-3, 'the wheel is somewhere else than it says');
});
