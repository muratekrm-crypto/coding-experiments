/** The ground every verb stands on: one car, hands that know all its bolts, and a press that is never swallowed. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Matrix4, Object3D, Vector3 } from 'three';
import { STANDS } from '../../src/hands/verbs/places.ts';
import { lab } from './lab.ts';
import type { Lab } from './lab.ts';

const place = (object: Object3D | null): Vector3 => object!.getWorldPosition(new Vector3());

/** Pulls a bolt the way that undoes it until it is out. */
function undo(l: Lab, id: string): void {
  l.go(id);
  l.browser.down();
  l.frame();
  l.go(`${id}+0.15`, 0.45);
  l.until(() => l.turn(id) === 0, 2);
  l.browser.up();
  l.until(() => !l.work.busy, 2);
}

function doUp(l: Lab, id: string): void {
  l.go(id);
  l.browser.down();
  l.until(() => l.bolt(id).where === 'hole', 3);
  l.go(`${id}-0.06`, 0.3);
  l.step(0.25);
  l.browser.up();
  l.until(() => !l.work.busy, 1);
}

describe('one car, not two', () => {
  test('a bolt of the car comes out under a real mouse, lies in the dish, and goes home again', async () => {
    const l = await lab();
    const [bolt, own] = ['housing_bolt_1', l.view.bolt('housing_bolt_1')!];
    const home = place(own);
    undo(l, bolt);
    assert.equal(l.turn(bolt), 0, 'the rules say it is out');
    assert.ok(l.events.some((event) => event.type === 'bolt.cracked' && event.bolt === bolt));
    l.step(1.2);
    assert.ok(place(own).distanceTo(l.bench.dish.position) < 0.09, 'the very bolt one saw on the engine lies in the dish');
    doUp(l, bolt);
    l.step(0.6);
    assert.ok(Math.abs(l.turn(bolt) - 1) < 0.16, `it is tight again (${l.turn(bolt)})`);
    assert.ok(place(own).distanceTo(home) < 1e-4, 'and where it was');
    assert.equal(own.parent?.name.startsWith('slot:'), true, 'the car has it back');
  });

  test('whoever goes round to the wing takes hands, dish and cloth along', async () => {
    const l = await lab();
    const front = l.bench.dish.position.clone();
    l.player.goTo('bay_left');
    l.step(2);
    assert.ok(l.work.here && l.work.out, 'the hands are there');
    assert.ok(l.bench.dish.position.distanceTo(front) > 0.5, 'and the dish is, too');
    undo(l, 'intake_nut_4');
    assert.equal(l.turn('intake_nut_4'), 0, 'and what one sees from here comes off here');
  });

  test('the cloth lies flat at every stand, and hangs on nothing that sticks up there', async () => {
    const l = await lab();
    for (const { id } of STANDS) {
      l.begin(l.game, id, 0);
      const { geometry } = l.bench.cloth;
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      assert.ok(max.y - min.y < 0.05, `${id}: ${max.y - min.y}`);
    }
  });

  test('what has come off is in nobody\'s way', async () => {
    const l = await lab();
    const at = l.verbs.point('fan')!;
    const eye = l.player.rig.eye.clone();
    assert.equal(l.bench.tris.crosses(eye, at.clone().addScaledVector(at.clone().sub(eye).normalize(), 0.01)), true);
    for (const id of [1, 2, 3, 4]) l.rules.turn(`fan_bolt_${id}`, 0);
    assert.equal(l.rules.off('fan'), null);
    l.frame();
    assert.notEqual(l.verbs.under(l.player.pointer.ray()).slot, 'fan');
    assert.equal(l.bench.tris.whose(eye, at.clone().sub(eye).normalize(), 2) === 'fan', false);
  });

  test('the stand-ins of the bolts stand where the car has its own', async () => {
    const l = await lab();
    for (const { spot: { id }, hole, keeps } of l.bench.bolts) {
      hole.updateWorldMatrix(true, false);
      const far = new Vector3().setFromMatrixPosition(new Matrix4().copy(hole.matrixWorld)).distanceTo(place(l.view.bolt(id)));
      // A driver sits on the screw of a clip, which is beside its middle.
      assert.ok(far < (keeps === undefined ? 2e-3 : 0.045), `${id} is ${(far * 1000).toFixed(1)} mm off`);
    }
  });
});

describe('no press is swallowed', () => {
  test('wherever somebody presses, something answers in the same frame and is heard soon after', async () => {
    const l = await lab();
    const deaf: string[] = [];
    for (let i = 0; i < 24; i++) {
      const [x, y] = [60 + ((i * 337) % 1160), 40 + ((i * 193) % 640)];
      l.moveTo(x, y, 0.2);
      l.until(() => !l.work.busy, 1.5);
      const heard = l.sounds.length;
      l.browser.down();
      l.frame();
      if (!l.work.busy) deaf.push(`${x},${y}: nothing begins`);
      l.step(0.1);
      l.browser.up();
      l.until(() => l.sounds.length > heard, 1.4);
      if (l.sounds.length === heard) deaf.push(`${x},${y}: nothing is heard, over ${l.verbs.under(l.player.pointer.ray()).slot}`);
      l.until(() => !l.work.busy, 1.5);
    }
    assert.deepEqual(deaf, []);
  });
});

describe('a save in the middle', () => {
  test('of a bolt that is half out: it is found in the dish or in its hole, never both and never neither', async () => {
    const l = await lab();
    l.go('shield_screw_1');
    l.browser.down();
    l.frame();
    l.go('shield_screw_1+0.15', 0.4);
    for (let i = 0; i < 8; i++) {
      l.step(0.05);
      l.reload();
      const bolt = l.bolt('shield_screw_1');
      assert.equal(bolt.where === 'hole', l.turn('shield_screw_1') > 0);
      assert.equal(l.work.busy, false);
    }
    l.browser.up();
  });
});
