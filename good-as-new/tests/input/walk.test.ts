import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Floor } from '../../src/world/camera/floor.ts';
import type { FloorPlan } from '../../src/world/camera/floor.ts';
import { Reach, Speed, Spring } from '../../src/world/camera/motion.ts';
import { PERSON, Walker } from '../../src/world/camera/walker.ts';
import { CAR, MOVE_WORLD, PIT } from '../../src/bench/move-room.ts';

const FRAMES = [1 / 30, 1 / 60, 1 / 144];
const plan = (solids: FloorPlan['solids'], ground: FloorPlan['ground'] = []): FloorPlan => ({ solids, ground });

/** Walks with a fixed look for some seconds and calls `each` after every frame. */
function go(walker: Walker, { seconds, ahead = 1, right = 0, yaw = 0, dt = 1 / 60, each }: {
  seconds: number; ahead?: number; right?: number; yaw?: number; dt?: number; each?: () => void;
}): void {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    walker.step(dt, ahead, right, yaw, yaw);
    each?.();
  }
}

test('springs, speeds and reaches end at the same place in any steps', () => {
  const ends = [[1], [0.5, 0.5], Array.from({ length: 144 }, () => 1 / 144)].map((steps) => {
    const [spring, speed] = [new Spring(0, 0.8), new Speed(0.8)];
    let way = 0;
    for (const dt of steps) {
      spring.step(dt, 3);
      way += speed.step(dt, 3);
    }
    return [spring.value, spring.velocity, speed.value, way];
  });
  for (const end of ends) end.forEach((value, i) => assert.ok(Math.abs(value - ends[0]![i]!) < 1e-9));
});

test('a reach begins with the movement there is and ends at rest', () => {
  const reach = new Reach(1, 4, 0.5, 2, -3);
  const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  close(reach.at(0), 1);
  close(reach.velocity(0), 2);
  close(reach.acceleration(0), -3);
  close(reach.at(0.5), 4);
  close(reach.velocity(0.5 - 1e-12), 0);
  close(reach.at(9), 4);
});

test('walks at 2.2 m/s, starts within a fifth of a second and stops within a step', () => {
  const walker = new Walker(new Floor(plan([])));
  go(walker, { seconds: 0.2 });
  assert.ok(-walker.body.vz > PERSON.speed * 0.95, `${walker.body.vz}`);
  go(walker, { seconds: 1 });
  const before = walker.body.z;
  go(walker, { seconds: 1 });
  assert.ok(Math.abs(before - walker.body.z - 2.2) < 1e-6);
  const stop = walker.body.z;
  go(walker, { seconds: 1, ahead: 0 });
  assert.ok(stop - walker.body.z < 0.15, `${stop - walker.body.z} m`);
  go(walker, { seconds: 1, right: 1 });
  assert.ok(Math.abs(Math.hypot(walker.body.vx, walker.body.vz) - 2.2) < 1e-6, 'not faster at an angle');
});

test('slides along a wall at any angle, never into it, and without trembling', () => {
  const floor = new Floor(plan([{ kind: 'wall', a: [-9, 0], b: [9, 0] }]));
  for (const yaw of [0.05, 0.4, 0.9, 1.3]) {
    const walker = new Walker(floor, 6, 1);
    const depths: number[] = [];
    go(walker, { seconds: 2, yaw, each: () => depths.push(walker.body.z) });
    assert.ok(Math.min(...depths) > PERSON.radius - 1e-9, `${Math.min(...depths)}`);
    for (let i = 1; i < depths.length; i++) assert.ok(depths[i]! <= depths[i - 1]! + 1e-9, 'never pushed back');
    assert.ok(6 - walker.body.x > Math.sin(yaw) * 2.2 * 1.75, 'keeps the speed along the wall');
  }
});

test('stands still in corners, wide and narrow', () => {
  for (const open of [0.5, 1, Math.PI / 2, 2.4]) {
    const floor = new Floor(plan([
      { kind: 'wall', a: [0, 0], b: [Math.sin(open / 2) * 9, Math.cos(open / 2) * 9] },
      { kind: 'wall', a: [0, 0], b: [-Math.sin(open / 2) * 9, Math.cos(open / 2) * 9] },
    ]));
    for (const yaw of [0, 0.2, -0.3]) {
      const walker = new Walker(floor, 0, 3);
      go(walker, { seconds: 12, yaw });
      let last = { ...walker.body };
      let far = 0;
      go(walker, { seconds: 1, yaw, each: () => {
        far = Math.max(far, Math.hypot(walker.body.x - last.x, walker.body.z - last.z));
        last = { ...walker.body };
      } });
      assert.ok(far < 1e-5, `corner of ${open.toFixed(1)}, looking ${yaw}: moves ${far} m in a frame`);
    }
  }
});

test('goes around a post instead of sticking to it', () => {
  const walker = new Walker(new Floor(plan([{ kind: 'circle', at: [0.05, 0], r: 0.15 }])), 0, 1);
  go(walker, { seconds: 2 });
  assert.ok(walker.body.z < -1, `${walker.body.z}`);
});

test('a turned box is where it seems to be', () => {
  // A plank from the near left to the far right: whoever walks into it is led to the right.
  const walker = new Walker(new Floor(plan([{ kind: 'box', at: [0, 0], size: [4, 0.2], turn: 0.6 }])), 0, 1.5);
  go(walker, { seconds: 1.5 });
  assert.ok(walker.body.x > 0.5, `${walker.body.x}`);
});

test('steps up a kerb softly, over a brick, and not up a wall or down a drop', () => {
  const kerb = new Walker(new Floor(plan([{ kind: 'box', at: [0, 1], size: [1, 0.1], from: 0, to: 0.12 }],
    [{ kind: 'level', at: [0, -2], size: [4, 4], y: 0.15 }])), 0, 2);
  let [last, steepest] = [kerb.eye(0).y, 0];
  go(kerb, { seconds: 1.8, each: () => {
    const { y } = kerb.eye(0);
    steepest = Math.max(steepest, y - last);
    last = y;
  } });
  assert.equal(kerb.feet, 0.15);
  assert.ok(steepest < 0.02, `the eye rises by ${steepest} m in one frame`);
  for (const y of [0.5, -0.5]) {
    const walker = new Walker(new Floor(plan([], [{ kind: 'level', at: [0, -2], size: [4, 4], y }])), 0, 2);
    go(walker, { seconds: 2 });
    assert.equal(walker.feet, 0);
    assert.ok(Math.abs(walker.body.z - PERSON.radius) < 1e-3);
  }
});

test('the pit: in by the stairs only, under the car, and out again', () => {
  const floor = new Floor(MOVE_WORLD.floor);
  const beside = new Walker(floor, 1.6, 2.2);
  go(beside, { seconds: 2, yaw: Math.PI / 2 });
  assert.equal(beside.feet, 0, 'nobody falls in from the side');
  assert.ok(beside.body.x > PIT.wide / 2 + PERSON.radius - 1e-6);

  const walker = new Walker(floor, 0.1, 5);
  const eyes: number[] = [];
  go(walker, { seconds: 6, each: () => eyes.push(walker.eye(0).y) });
  assert.equal(walker.feet, -PIT.deep);
  assert.ok(Math.abs(walker.body.z - (PIT.from + PERSON.radius)) < 1e-3, `as far as the end of the pit, ${walker.body.z}`);
  assert.ok(walker.eye(0).y < CAR.belly - 0.14);
  const steps = eyes.slice(1).map((y, i) => y - eyes[i]!);
  assert.ok(Math.max(...steps) <= 1e-9 && Math.min(...steps) > -0.02, 'down without a jolt');
  go(walker, { seconds: 6, ahead: -1 });
  assert.equal(walker.feet, 0);
});

test('the same walk ends within a centimetre at 30, 60 and 144 frames a second', () => {
  const ends = FRAMES.map((dt) => {
    const walker = new Walker(new Floor(MOVE_WORLD.floor), 0.9, -4.1);
    let time = 0;
    let yaw = Math.PI * 0.9;
    // Around the car while turning, along the post and the wall, and down the stairs.
    while (time < 13 - 1e-6) {
      const before = yaw;
      time += dt;
      const turning = (at: number, long: number, by: number) => by * Math.min(1, Math.max(0, (time - at) / long));
      yaw = Math.PI * 0.9 + turning(0, 1, 0.55) + turning(5, 1, 1.45) + turning(7, 0.5, 1.7);
      walker.step(dt, 1, Math.sin(time * 2) * 0.4, before, yaw);
    }
    return { ...walker.body, feet: walker.feet };
  });
  for (const end of ends) {
    assert.ok(Math.hypot(end.x - ends[1]!.x, end.z - ends[1]!.z) < 0.01, JSON.stringify(ends));
  }
});

test('no head bob unless asked for, and then a small one', () => {
  for (const [bob, least, most] of [[0, 0, 0], [1, 0.008, 0.015]] as const) {
    const walker = new Walker(new Floor(plan([])));
    const heights: number[] = [];
    for (let i = 0; i < 180; i++) {
      walker.step(1 / 60, 1, 0, 0, 0, bob);
      heights.push(walker.eye(0).y);
    }
    const range = Math.max(...heights) - Math.min(...heights);
    assert.ok(range >= least && range <= most, `${range}`);
  }
});
