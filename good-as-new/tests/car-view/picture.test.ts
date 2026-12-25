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
function after(frames: number): number {
  for (let i = 0; i < frames; i++) frame(seen, run);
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

/** Stands there and looks into the bay. */
function goes(x: number, y: number, z: number): void {
  const { camera } = stage;
  camera.position.set(x, y, z);
  camera.lookAt(0, 0.7, -1);
  camera.updateMatrixWorld();
}
/** The same car in the simplest quality, on a screen with so many lines. */
function onLow(lines: number, looks: () => void): void {
  const { quality, renderer: { domElement: screen } } = stage;
  const { height } = screen;
  Object.assign(stage, { quality: 'low' });
  screen.height = lines;
  looks();
  Object.assign(stage, { quality });
  screen.height = height;
}

test('the first picture after frames that nobody has seen is as good as if somebody had looked all the time', () => onLow(2160, () => {
  goes(3, 1.6, 5);
  after(30);
  goes(0.1, 1.5, -2.6);
  const first = after(1);
  const looked = after(40);
  assert.ok(first > 1.3 * looked, `${first} at first and ${looked} later: this is no place where there is too much to see`);
  goes(3, 1.6, 5);
  after(30);
  goes(0.1, 1.5, -2.6);
  unseen.on = true;
  after(40);
  unseen.on = false;
  const missed = after(1);
  assert.ok(Math.abs(missed - looked) < 0.2 * looked, `${missed} triangles, and ${looked} for whoever has looked`);
}));

test('whoever leans over the engine gets more of it, and gives it back', () => onLow(1080, () => {
  goes(0.3, 1.6, -3.7);
  const stands = after(40);
  goes(0.05, 1.4, -2.2);
  const leans = after(40);
  assert.ok(leans > 1.5 * stands, `${stands} for whoever stands there, and ${leans} for whoever leans in`);
  goes(0.3, 1.6, -3.7);
  const back = after(40);
  assert.ok(back < 55_000, `${back} are still there`);
}));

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
