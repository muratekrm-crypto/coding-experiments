import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { DISH_RADIUS, Dish, Loose, ballsOf } from '../../src/hands/dish.ts';

const FRAME = 1 / 60;

test('six bolts thrown in stay in, come to rest and lie on, not in, each other', () => {
  const dish = new Dish();
  const sizes = [[0.0075, 0.0065, 0.018, 0.003], [0.0075, 0.0065, 0.018, 0.003], [0.01, 0.008, 0.025, 0.004], [0.0075, 0.006, 0.014, 0.003], [0.01, 0.009, 0, 0], [0.013, 0.01, 0.112, 0.005]] as const;
  sizes.forEach(([wide, high, long, thick], i) => {
    const bolt = new Loose(ballsOf(wide, high, long, thick));
    bolt.put(new Vector3(0.05 * Math.sin(i), 0.12, 0.03 * Math.cos(i)), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), i));
    bolt.velocity.set(-0.3 * Math.sin(i), 0, 0.1);
    bolt.spin.set(5 * Math.cos(i), 1, 5 * Math.sin(i));
    dish.things.add(bolt);
    for (let t = 0; t < 0.5; t += FRAME) dish.step(FRAME);
  });
  let quiet = 0;
  while (!dish.quiet && quiet < 3) {
    dish.step(FRAME);
    quiet += FRAME;
  }
  assert.ok(quiet < 1.5, `They were still rattling after ${quiet} s`);
  const all = [...dish.things].map((one) => one.balls.map(({ at, r }) => ({ at: at.clone().applyQuaternion(one.turned).add(one.at), r })));
  all.forEach((balls, i) => {
    for (const { at, r } of balls) {
      assert.ok(at.y > r - 0.0012, `Bolt ${i} is ${r - at.y} m in the tin`);
      // The long one may lean out over the rim, as a long one would.
      if (balls.length < 12) assert.ok(Math.hypot(at.x, at.z) < DISH_RADIUS + 0.01, `Bolt ${i} has left`);
      for (const other of all.slice(i + 1).flat()) assert.ok(at.distanceTo(other.at) > (r + other.r) * 0.75, 'Two bolts in one place');
    }
  });
});

test('what flies up from below passes the tin by', () => {
  const dish = new Dish();
  const bolt = new Loose(ballsOf(0.01, 0.008, 0.02, 0.004));
  bolt.put(new Vector3(0, -0.1, 0), new Quaternion());
  bolt.velocity.set(0, 2, 0);
  dish.things.add(bolt);
  let most = 0;
  for (let t = 0; t < 0.2; t += FRAME) {
    dish.step(FRAME);
    most = Math.max(most, bolt.at.y);
  }
  assert.ok(most > 0.05, `${most}`);
});
