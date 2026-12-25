import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHOP, STREET } from '../../src/content/places/shop.ts';
import { poseAt, wayIn, waysOut } from '../../src/world/scenes/shop/way.ts';
import type { Pose, Way } from '../../src/world/scenes/shop/way.ts';

/** Half as wide and half as long as a Keklik. */
const [WIDE, LONG] = [0.87, 1.97];
const corners = ({ x, z, turn }: Pose): [number, number][] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const [u, v] = [a! * WIDE, b! * LONG];
    return [x + Math.cos(turn) * u + Math.sin(turn) * v, z - Math.sin(turn) * u + Math.cos(turn) * v];
  });

/** How near a car comes to the posts of the door, and to the kerb across the road. */
function room(way: Way): { door: number; kerb: number } {
  let [door, kerb] = [Infinity, Infinity];
  for (let s = 0; s <= way.long; s += 0.05) {
    const all = corners(way.at(s));
    all.forEach(([x0, z0], i) => {
      const [x1, z1] = all[(i + 1) % 4]!;
      for (let t = 0; t <= 1; t += 0.05) {
        const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
        if (z > 4.9 && z < 5.35) door = Math.min(door, x - SHOP.door.from, SHOP.door.to - x);
        kerb = Math.min(kerb, STREET.lanes.to - z);
      }
    });
  }
  return { door, kerb };
}

test('a car comes in along the far lane and ends on the hook, straight', () => {
  const way = wayIn();
  const [first, last] = [way.at(0), way.at(way.long)];
  assert.ok(first.x < STREET.arch && Math.abs(first.z - STREET.lanes.theirs) < 1e-6);
  assert.ok(Math.hypot(last.x, last.z) < 0.05 && Math.abs(last.turn) < 1e-3, JSON.stringify(last));
  const { door, kerb } = room(way);
  assert.ok(door > 0.45, `passes the post of the door by ${door}`);
  assert.ok(kerb > 0.3, `passes the kerb by ${kerb}`);
});

test('it leaves backwards and then by the arch, from the bay, from the apron, from the kerb and from the wall', () => {
  for (const mark of ['car.hook', 'car.apron', 'car.kerb', 'car.parked'] as const) {
    const ways = waysOut(poseAt(mark));
    ways.forEach((way, i) => {
      const { door, kerb } = room(way);
      assert.ok(door > 0.4 && kerb > 0.1, `${mark} ${i}: door ${door}, kerb ${kerb}`);
      const before = i === 0 ? poseAt(mark) : ways[i - 1]!.at(Infinity);
      assert.ok(Math.hypot(way.at(0).x - before.x, way.at(0).z - before.z) < 0.01, `${mark} jumps`);
    });
    const end = ways.at(-1)!.at(Infinity);
    assert.ok(end.x < STREET.arch && Math.abs(end.z - STREET.lanes.ours) < 0.25, `${mark} ends at ${end.x}, ${end.z}`);
  }
});

test('nothing on it jumps', () => {
  for (const way of [wayIn(), ...waysOut(poseAt('car.hook'))]) {
    for (let s = 0.05; s <= way.long; s += 0.05) {
      const [a, b] = [way.at(s - 0.05), way.at(s)];
      assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < 0.09 && Math.abs(b.turn - a.turn) < 0.02 && Math.abs(b.bend - a.bend) < 0.02, `${s}`);
    }
  }
});
