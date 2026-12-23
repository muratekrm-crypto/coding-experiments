/** The plan of the street is a contract between models, light, walking, people and sounds. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOMES } from '../../src/audio/street-habits.ts';
import { people } from '../../src/content/people/index.ts';
import { MARKS, SHOP, STREET } from '../../src/content/places/shop.ts';
import type { Area, Mark } from '../../src/content/places/shop.ts';
import { FRONTS, PARKED, PLOTS, STEPS, STREET_MARKS, TREE, WAYS } from '../../src/content/places/street.ts';
import type { Plot, WayId } from '../../src/content/places/street.ts';

const plots: [string, Plot][] = Object.entries(PLOTS);
const within = (x: number, z: number, [x0, x1, z0, z1]: Area): boolean => x >= x0 && x <= x1 && z >= z0 && z <= z1;

test('Every metre of both fronts belongs to somebody, and to one only', () => {
  for (const side of ['ours', 'theirs'] as const) {
    const row = plots.map(([, plot]) => plot).filter((plot) => plot.side === side).sort((a, b) => a.from - b.from);
    assert.equal(row[0]!.from, STREET.arch);
    assert.equal(row.at(-1)!.to, STREET.end);
    for (const [i, plot] of row.entries()) {
      if (i > 0) assert.ok(Math.abs(plot.from - row[i - 1]!.to - 0.2) < 1e-9, `a wall of 20 cm before x ${plot.from}`);
      assert.ok(plot.to - plot.from > 3);
      if (plot.door) assert.ok(plot.door[0] > plot.from && plot.door[1] < plot.to, `${plot.trade}: the door is in its own wall`);
    }
  }
});

test('What shop.ts says about our door and the rival is the same here', () => {
  assert.deepEqual([...PLOTS.shop.door], [SHOP.door.from, SHOP.door.to]);
  assert.deepEqual([PLOTS.rival.from, PLOTS.rival.to], [...STREET.rival]);
});

test('Rooms lie behind their fronts and in nobody else\'s way', () => {
  const rooms = plots.flatMap(([id, { inside }]) => (inside ?? []).map((area) => ({ id, area })));
  assert.equal(new Set(rooms.map(({ id }) => id)).size, 5);
  for (const { id, area } of rooms) assert.ok(area[2] > FRONTS.theirs, id);
  for (const a of rooms) for (const b of rooms) {
    if (a.id >= b.id) continue;
    const apart = a.area[1] <= b.area[0] || b.area[1] <= a.area[0] || a.area[3] <= b.area[2] || b.area[3] <= a.area[2];
    assert.ok(apart, `${a.id} and ${b.id} share a corner`);
  }
});

test('Everybody known by name has a place, inside or out, that isn\'t in a wall', () => {
  for (const { who } of plots.map(([, plot]) => plot)) if (who) assert.ok(people[who], who);
  const rooms = plots.flatMap(([, { inside }]) => inside ?? []);
  for (const [id, { at: [x, , z] }] of Object.entries<Mark>(STREET_MARKS)) {
    const outside = z > FRONTS.ours && z < FRONTS.theirs;
    assert.ok(outside || rooms.some((room) => within(x, z, room)), id);
  }
});

test('Nobody walks through a wall, a tree or a parked car, and everybody gets everywhere', () => {
  const doors = plots.map(([, plot]) => plot).filter(({ door }) => door !== undefined);
  // A tree is half a metre thick, a car four metres long and lies along the road.
  const things = [{ at: TREE, x: 0.3, z: 0.3 }, ...[...Object.values<Mark>(PARKED), MARKS['car.parked']].map(({ at }) => ({ at, x: 2.05, z: 0.85 }))];
  const near = new Map<WayId, WayId[]>();
  for (const [a, b] of STEPS) {
    near.set(a, [...(near.get(a) ?? []), b]);
    near.set(b, [...(near.get(b) ?? []), a]);
    const [[x0, z0], [x1, z1]] = [WAYS[a], WAYS[b]];
    for (let k = 0; k <= 200; k++) {
      const [x, z] = [x0 + ((x1 - x0) * k) / 200, z0 + ((z1 - z0) * k) / 200];
      for (const side of ['ours', 'theirs'] as const) {
        if (Math.abs(z - FRONTS[side]) > 0.12) continue;
        assert.ok(doors.some((plot) => plot.side === side && x > plot.door![0] + 0.25 && x < plot.door![1] - 0.25), `${a} to ${b} meets a wall`);
      }
      for (const { at, x: wide, z: deep } of things) {
        assert.ok(Math.abs(x - at[0]) > wide + 0.2 || Math.abs(z - at[2]) > deep + 0.2, `${a} to ${b} runs into something at ${at[0]}, ${at[2]}`);
      }
    }
  }
  const seen = new Set<WayId>(['apron']);
  for (const way of seen) for (const next of near.get(way) ?? []) seen.add(next);
  assert.deepEqual([...seen].sort(), (Object.keys(WAYS) as WayId[]).sort());
});

test('What is heard comes from where it is seen', () => {
  for (const id of ['panel', 'tyres', 'lathe', 'tea', 'rival'] as const) {
    const plot = PLOTS[id];
    const [x, , z] = HOMES[id];
    assert.ok(x > plot.from && x < plot.to && Math.abs(z - FRONTS[plot.side]) < 1.5, id);
  }
  assert.ok(Math.hypot(HOMES.tree[0] - TREE[0], HOMES.tree[2] - TREE[2]) < 2);
  const { at } = STREET_MARKS['dogs.gate'];
  assert.deepEqual([HOMES.gate[0], HOMES.gate[2]], [at[0], at[2]]);
});
