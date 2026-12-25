/** What moves and glows inside: the door cards, the roof lamp, the wireless, the counter, the thermometer. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import type { Object3D } from 'three';
import { signals } from '../../src/sim/index.ts';
import { arrive, machine } from '../../tools/sim/lab.ts';
import { look, worldOf } from './lab.ts';
import type { Seen } from './lab.ts';

const DOORS = ['fl', 'fr', 'rl', 'rr'] as const;

/** To put one together takes seconds, so they share it, and each finds it with its doors shut. */
const built = new Map<string, Seen>();

function sitting(wears: readonly string[] = []) {
  const key = wears.join();
  const seen = built.get(key) ?? look([], false, wears, true);
  built.set(key, seen);
  for (const door of DOORS) seen.view.open(door, 0, true);
  const run = machine(arrive(1));
  seen.view.sync(run.car);
  const show = (dt = 0) => {
    seen.view.update(run.car, signals(run), dt);
    seen.scene.updateMatrixWorld(false);
  };
  show();
  return { ...seen, run, show, find: (name: string) => named(seen, name) };
}

function named({ scene }: Pick<Seen, 'scene'>, name: string): Object3D {
  const node = scene.getObjectByName(name);
  assert.ok(node !== undefined, `there is no ${name}`);
  return node;
}

test('a door takes its card, its winder and its handle along', () => {
  const { view, show, find } = sitting();
  for (const door of DOORS) {
    const [tin, card, winder] = [find(`slot:door_${door}`), find(`card_${door}`), find(`winder_${door}`)];
    const seat = new Matrix4().copy(tin.matrixWorld).invert().multiply(winder.matrixWorld);
    const shut = worldOf(winder);
    view.open(door, 1, true);
    show();
    assert.ok(worldOf(winder).distanceTo(shut) > 0.3, `${door}: the winder stays behind`);
    const now = new Matrix4().copy(tin.matrixWorld).invert().multiply(winder.matrixWorld);
    seat.elements.forEach((x, i) => assert.ok(Math.abs(x - (now.elements[i] as number)) < 1e-5, `${door}: it slips on the tin`));
    assert.equal(view.whose(card).slot, `door_${door}`);
    view.open(door, 0, true);
  }
});

test('the lamp in the roof is on while somebody has a door open and the battery has something left', () => {
  const { view, run, show, scene } = sitting();
  const lamp = named({ scene }, 'lit cabin');
  const lit = () => {
    view.sync(run.car);
    show();
    return lamp.visible;
  };
  assert.equal(lit(), false);
  view.open('boot', 1, true);
  assert.equal(lit(), false, 'nobody gets in through the boot');
  for (const door of DOORS) {
    view.open(door, 0.5, true);
    assert.equal(lit(), true, `${door} is open`);
    view.open(door, 0, true);
    assert.equal(lit(), false, `${door} is shut again`);
  }
  view.open('fl', 1, true);
  run.car.live.volts = 2.5;
  assert.equal(lit(), false, 'a flat battery makes no light');
});

test('the wireless glows while it plays, and its hand goes where somebody turns it', () => {
  const { view, show, find, scene } = sitting();
  const hand = find('needle:radio');
  const { slides, ends } = hand.userData as { slides: [number, number, number]; ends: [number, number] };
  const way = new Vector3(...slides).applyQuaternion(hand.quaternion);
  const middle = hand.position.clone();
  const at = () => hand.position.clone().sub(middle).dot(way);
  const lamp = named({ scene }, 'lit radio');
  assert.equal(lamp.visible, false);
  view.light('radio', 1);
  view.tune(1);
  show(1 / 60);
  assert.ok(at() > 0 && at() < 0.5 * ends[1], 'a hand on a string doesn\'t jump');
  for (let i = 0; i < 60; i++) show(1 / 60);
  assert.ok(Math.abs(at() - ends[1]) < 1e-4);
  assert.equal(lamp.visible, true);
  view.tune(0);
  for (let i = 0; i < 60; i++) show(1 / 60);
  assert.ok(Math.abs(at() - ends[0]) < 1e-4);
});

test('the counter shows what the car has run', () => {
  const { run, show, find } = sitting();
  const drums = [1, 2, 3, 4, 5].map((k) => find(`kilometres_${k}`));
  run.car.odo = 0;
  show();
  const rest = drums.map(({ quaternion }) => quaternion.clone());
  /** Which number is in front, with what it has turned of the way to the next one. */
  const reads = (odo: number) => {
    run.car.odo = odo;
    show();
    return drums.map((drum, i) => {
      const { step, axis } = drum.userData as { step: number; axis: [number, number, number] };
      const turned = (rest[i] as typeof drum.quaternion).clone().invert().multiply(drum.quaternion);
      const angle = (360 / Math.PI) * Math.atan2(new Vector3(turned.x, turned.y, turned.z).dot(new Vector3(...axis)), turned.w);
      return Math.round((((angle / step) % 10) + 10) * 100) / 100 % 10;
    });
  };
  assert.deepEqual(reads(86_409), [8, 6, 4, 0, 9]);
  assert.deepEqual(reads(38_212.25), [3, 8, 2, 1, 2.25]);
  assert.deepEqual(reads(12_999.5), [1, 2.5, 9.5, 9.5, 9.5], 'whoever stands at nine takes the next one along');
  assert.deepEqual(reads(100_007), [0, 0, 0, 0, 7], 'it has five drums, and nobody knows how often it has been round');
});

test('the thread in the thermometer stands where the air is, and only one of them has one', () => {
  const { run, show, find } = sitting(['hayri']);
  const thread = find('thermometer_thread');
  const { ends } = thread.userData as { ends: [number, number] };
  const at = (degrees: number, seconds: number) => {
    run.car.heat.ambient = degrees;
    for (let t = 0; t < seconds; t += 2) show(2);
    return (thread.scale.z - ends[0]) / (ends[1] - ends[0]);
  };
  assert.ok(Math.abs(at(20, 60) - 0.5) < 0.01);
  assert.ok(at(40, 2) < 0.65, 'mercury takes its time');
  assert.ok(Math.abs(at(40, 60) - 0.75) < 0.01);
  assert.ok(Math.abs(at(-45, 90)) < 1e-9, 'it can\'t fall out of its bulb');
  assert.equal(sitting(['taxi']).find('thermometer_thread').scale.z, 1, 'nobody moves what isn\'t there');
});

test('each of them has the levers of the heater where he likes them', () => {
  const stands = (wears: string[]) => {
    const { find } = sitting(wears);
    return ['heater_heat', 'heater_fan', 'heater_screen'].map((name) => find(name).position.x);
  };
  const [hayri, taxi] = [stands(['hayri']), stands(['taxi'])];
  hayri.forEach((x, i) => assert.ok(Math.abs(x - (taxi[i] as number)) > 0.03, `lever ${i}`));
});

test('from across the street the inside costs little', () => {
  // Which copies are shown depends on what a view has gone through, so both are new and have seen the same.
  const run = machine(arrive(1));
  const [whole, hollow] = [look([], false, ['taxi'], true), look([], false, ['taxi'])];
  for (const { view, scene } of [whole, hollow]) {
    view.sync(run.car);
    view.update(run.car, signals(run), 0);
    scene.updateMatrixWorld(false);
  }
  const from = (x: number, z: number) => {
    const [all, less] = [whole, hollow].map(({ view, scene, stage: { camera } }) => {
      camera.position.set(x, 1.4, z);
      camera.lookAt(0, 0.9, 0.2);
      camera.updateMatrixWorld();
      view.update(run.car, signals(run), 0);
      scene.updateMatrixWorld(false);
      return view.triangles;
    }) as [number, number];
    return all - less;
  };
  const [near, far] = [from(-2.4, 0.4), from(-13, 0.4)];
  assert.ok(far < 0.5 * near, `${far} from the other side, ${near} beside it`);
});
