/** Hands belong to somebody: nobody ever sees where an arm ends, however one comes and goes. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Vector3 } from 'three';
import { BLOCKS, DOCKS, FLOOR, START, WINDOW } from '../../src/world/scenes/onebolt/places.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;

/** Somebody who walks about, with a picture in every frame. */
async function visitor() {
  const r = await rig('pull');
  const { player, player: { rig: eye }, hands: { work }, camera } = r;
  player.change({ floor: FLOOR, docks: DOCKS, blocks: BLOCKS });
  /** What is wrong with the picture, and what was to be seen of the hands in it. */
  const wrong: string[] = [];
  const frames: { way: number | null; dock: string | null; left: Vector3 | null; right: Vector3 | null }[] = [];
  r.each.push(() => {
    const seen = { left: null as Vector3 | null, right: null as Vector3 | null };
    for (const side of ['left', 'right'] as const) {
      const drawn = work.limbs[side].drawn;
      if (drawn === null) continue;
      seen[side] = drawn.wrist.clone().project(camera);
      const deep = drawn.shoulder.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const { x, y } = drawn.shoulder.clone().project(camera);
      if (deep < -0.02 && Math.abs(x) < 1.1 && Math.abs(y) < 1.1) wrong.push(`${side} arm ends at ${x.toFixed(2)} ${y.toFixed(2)}, ${eye.dock?.id} ${eye.way?.toFixed(2)}`);
    }
    frames.push({ way: eye.way, dock: eye.dock?.id ?? null, ...seen });
  });
  /** Out, somewhere else on the floor, and the head turned to what one means. */
  const stand = (x: number, z: number, cuts = false) => {
    player.leave();
    r.step(1.2);
    eye.walker.put(x, z);
    Object.assign(eye.look, { yaw: Math.PI + (x * 0.25), pitch: -0.25 });
    Object.assign(eye.settings, { cuts });
    r.step(0.2);
    frames.length = 0;
  };
  return { ...r, eye, work, wrong, frames, stand };
}

const PLACES = [[START.at[0], START.at[2]], [-0.8, -3.4], [0.3, -2.7], [1.5, -2.2], [-1.5, -1.5]] as const;

describe('hands and the eye they belong to', { skip }, () => {
  test('they come up from below at their own edges when one is nearly there, whatever they did last', async () => {
    const r = await visitor();
    const me = person(r);
    for (const [i, [x, z]] of PLACES.entries()) {
      r.stand(x, z);
      r.player.goTo('bay_front');
      r.step(1.6);
      const first = r.frames.findIndex(({ left }) => left !== null);
      const { way, left, right } = r.frames[first]!;
      assert.ok(way === null || way >= 0.6, `${way} of the way`);
      assert.ok(left!.y < -1 && right!.y < -1, `they are there at ${left!.y} and ${right!.y}`);
      for (const one of r.frames.slice(first)) assert.ok(one.left!.x < 0 && one.right!.x > 0, `${one.left!.x} ${one.right!.x}`);
      const up = r.frames.findIndex((one, n) => n > first && Math.abs(one.left!.y - r.frames.at(-1)!.left!.y) < 0.05);
      assert.ok((up - first) / 60 < 0.4, `${(up - first) / 60} s to come up`);
      // Something else each time, and gone in the middle of it.
      const id = ['alt_arm', 'shield_screw_1', 'housing_bolt_1', 'alt_pivot', 'radiator_bolt_2'][i]!;
      me.go(id, 0.3);
      r.browser.down();
      r.step(0.1 + i * 0.06);
      const at = r.seen(r.hands.point(`${id}+0.12`)!);
      r.moveTo(at.x, at.y, 0.15);
      r.frames.length = 0;
      r.player.leave();
      r.step(1.2);
      r.browser.up();
      const gone = r.frames.findIndex((one) => one.left === null && one.right === null);
      assert.ok(r.frames[gone]!.way! < 0.25, `gone at ${r.frames[gone]!.way}`);
      assert.ok(r.frames.slice(gone).every((one) => one.left === null && one.right === null), 'and they stay away');
      const last = r.frames[gone - 1]!;
      assert.ok(last.left!.y < -1 && last.right!.y < -1, `they vanish at ${last.left!.y} and ${last.right!.y}`);
    }
    assert.deepEqual(r.wrong, []);
  });

  test('from window to bay and back, for those who change their mind, and with cuts instead of ways', async () => {
    const r = await visitor();
    r.stand(-0.9, -3.7);
    r.player.goTo(WINDOW.id);
    r.step(1.5);
    r.player.goTo('bay_front');
    r.step(1.5);
    assert.ok(r.frames.at(-1)!.left !== null);
    r.player.goTo(WINDOW.id);
    r.step(1.5);
    assert.ok(r.frames.at(-1)!.left === null);
    // Out and in again at every moment of the way, and in and out.
    for (let t = 0.05; t < 1; t += 0.11) {
      r.player.goTo('bay_front');
      r.step(1.4);
      r.player.leave();
      r.step(t);
      r.player.goTo('bay_front');
      r.step(t);
      r.player.leave();
      r.step(1.2);
    }
    r.stand(0, -2.6, true);
    r.player.goTo('bay_front');
    r.step(0.5);
    const first = r.frames.find(({ left }) => left !== null)!;
    assert.ok(first.left!.y < -1 && first.right!.y < -1);
    r.player.leave();
    r.step(0.05);
    assert.equal(r.frames.at(-1)!.left, null);
    assert.deepEqual(r.wrong, []);
  });
});
