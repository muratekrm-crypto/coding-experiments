/** What a finger on the belt says to the eye: slack, right and too tight are three pictures, and nothing stands in front of them. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Vector2, Vector3 } from 'three';
import type { Mesh } from 'three';
import { CarMachine } from '../../src/hands/machine.ts';
import { CAR, newGame } from '../../src/world/scenes/onebolt/car.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;

/** The car of the one-bolt build with its belt that tight, and an eye that may lean in. */
async function slackened(tension: number, calm = false) {
  const game = newGame(0);
  const machine = new CarMachine(game, CAR);
  const r = await rig('pull', 0, machine);
  r.player.rig.settings = { ...r.player.rig.settings, cuts: false };
  const { belting } = r.hands;
  belting.calm = calm;
  const { alternator, belt } = game.state.cars[CAR]!.parts;
  alternator!.adjust = tension + 1.5 * belt!.wear;
  r.hands.recall();
  r.step(1);
  const line = (t: number) => r.seen(belting.world(belting.belt.top(t)));
  /** How far the upper piece is from straight, in pixels of a window 720 high. Towards the engine is more than 0. */
  const bend = () => {
    const [from, to] = [line(0), line(1)];
    const across = to.clone().sub(from).normalize();
    const up = new Vector2(across.y, -across.x);
    const all = Array.from({ length: 101 }, (_, i) => line(i / 100).sub(from).dot(up));
    return all.reduce((most, one) => (Math.abs(one) > Math.abs(most) ? one : most));
  };
  const press = () => {
    const at = r.seen(r.hands.point('belt')!);
    r.moveTo(at.x, at.y, 0.4);
    r.step(0.5);
    r.browser.down();
    r.step(0.75);
  };
  return { r, machine, belting, bend, line, press };
}

describe('a finger on the belt', { skip }, () => {
  for (const calm of [false, true]) {
    test(`slack, right and tight are three pictures${calm ? ', in a calm one too' : ''}`, async () => {
      for (const [tension, gives, least, most] of [[0.296, 25, 30, 40], [0.78, 12, 13, 19], [3.4, 4, 3, 6]] as const) {
        const { r, machine, belting, bend, press } = await slackened(tension, calm);
        assert.ok(Math.abs(machine.give() - gives) < 0.3, `${machine.give()} mm`);
        const fov = r.player.rig.fov;
        press();
        const much = bend();
        assert.ok(much > least && much < most, `${gives} mm bend it by ${much} pixels`);
        // Leaned in one sees the truth. A calm picture shows more of it instead.
        assert.ok(Math.abs(belting.depth * 1000 - machine.give() * (calm ? 1.5 : 1)) < 0.6, `${belting.depth}`);
        const narrower = Math.tan((r.player.rig.fov * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360);
        assert.ok(Math.abs(narrower - (calm ? 1 : 2 / 3)) < 0.01, `${narrower}`);
        r.browser.up();
        r.step(0.35);
        assert.equal(r.player.rig.fov, fov, 'the eye is back in a quarter of a second');
      }
    });
  }

  test('without a finger a slack one hangs, and one that is right or tight is straight', async () => {
    assert.ok((await slackened(0)).bend() < -10);
    assert.ok((await slackened(0.3)).bend() < -6);
    for (const tension of [0.8, 1, 1.8]) assert.ok(Math.abs((await slackened(tension)).bend()) < 0.5, `${tension}`);
  });

  test('a tight one trembles for a moment when it is let go, and then it is still', async () => {
    const { r, line, press } = await slackened(1.8);
    press();
    r.browser.up();
    const moves = (seconds: number) => {
      let [least, most] = [Infinity, -Infinity];
      for (let t = 0; t < seconds; t += 1 / 60) {
        r.frame();
        const y = line(0.5).y - (line(0).y + line(1).y) / 2;
        [least, most] = [Math.min(least, y), Math.max(most, y)];
      }
      return most - least;
    };
    r.step(0.1);
    assert.ok(moves(0.15) > 1.5);
    r.step(1);
    assert.ok(moves(0.3) < 0.2);
  });

  test('the finger pushes across the view and away from the player, and the hand is on the far side', async () => {
    const { r, belting, line, press } = await slackened(0.3);
    press();
    const { way, where } = belting;
    const ahead = where.clone().sub(r.player.rig.eye).normalize();
    assert.ok(Math.abs(way.dot(ahead)) < 0.05 && way.z > 0.5, `${way.toArray()}`);
    const run = line(1).sub(line(0)).normalize();
    const pushed = r.seen(where.clone().addScaledVector(way, 0.02)).sub(r.seen(where)).normalize();
    assert.ok(Math.abs(run.dot(pushed)) < 0.1, 'at a right angle to the belt, as the eye sees it');
    const wrist = r.hands.work.limb.seen.wrist;
    assert.ok(r.seen(wrist).sub(r.seen(where)).dot(pushed) > 60, 'the wrist is beyond it');
    assert.ok(r.seen(where).distanceTo(line(0.52)) < 16, 'the tip is on it');
  });

  test('pressing a little beside it is no pull, though the eye leans in under the cursor', async () => {
    // Without any tension a real pull walks it off its pulley.
    const { r, machine, belting } = await slackened(0);
    const at = r.seen(r.hands.point('belt')!);
    for (const [x, y] of [[-22, 14], [18, 16], [0, -20]] as const) {
      r.moveTo(at.x + x, at.y + y, 0.3);
      r.step(0.4);
      r.browser.down();
      r.step(1.2);
      assert.ok(belting.depth > 0.03, `${x} ${y}: the finger is on it`);
      r.browser.up();
      r.step(0.6);
      assert.ok(machine.part('belt').fitted);
    }
  });

  test('one sees its outside, not its inside', async () => {
    const { geometry } = (await slackened(0.8)).belting.belt.mesh;
    const [at, normal, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getIndex()!];
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, index.getX(t + k))) as [Vector3, Vector3, Vector3];
      assert.ok(b.sub(a).cross(c.sub(a)).dot(new Vector3().fromBufferAttribute(normal, index.getX(t))) > 0, `face ${t / 3}`);
    }
  });

  test('the dish stands beside it: neither belt nor fan is hidden, and no bolt lies under it', async () => {
    const { r, belting } = await slackened(0.3);
    const { bay } = r.hands;
    const { x, y, z } = bay.dish.position;
    const { eye } = r.player.rig;
    const hidden = (point: Vector3) => {
      const way = point.clone().sub(eye);
      return [0, 0.0214].some((rim) => {
        const at = eye.clone().addScaledVector(way, (y + rim - eye.y) / way.y);
        return Math.hypot(at.x - x, at.z - z) < 0.0755;
      });
    };
    for (let t = 0; t <= 1; t += 0.05) assert.ok(!hidden(belting.world(belting.belt.top(t))), `the belt at ${t}`);
    const fan = bay.turning.get('slot:fan') as Mesh;
    fan.updateWorldMatrix(true, false);
    const at = fan.geometry.getAttribute('position');
    let behind = 0;
    for (let i = 0; i < at.count; i++) if (hidden(new Vector3().fromBufferAttribute(at, i).applyMatrix4(fan.matrixWorld))) behind++;
    assert.ok(behind / at.count < 0.12, `${behind} of ${at.count} points of the fan`);
    for (const bolt of r.hands.work.bolts) assert.ok(Math.hypot(bolt.ring(0).x - x, bolt.ring(0).z - z) > 0.0755 + 0.012, bolt.spot.id);
  });
});
