import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D, Ray, Vector3 } from 'three';
import { forward } from '../../src/input/pointer.ts';
import { chooseDocks, docksOf } from '../../src/world/camera/docks.ts';
import type { Player } from '../../src/world/camera/player.ts';
import { MOVE_WORLD } from '../../src/bench/move-room.ts';
import { makePlayer, settle } from './host.ts';
import type { FakeBrowser } from './host.ts';

const FRAME = 1 / 60;
const NEAR = 0.07; // Closer than this the picture would cut into things.

function run(player: Player, seconds: number, each?: () => void, dt = FRAME): void {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    player.frame(dt);
    each?.();
  }
}

const key = (browser: FakeBrowser, code: string, player: Player, seconds = 0.1) => {
  browser.key('keydown', code);
  run(player, seconds);
  browser.key('keyup', code);
  player.frame(FRAME);
};

/** Follows the eye frame by frame and says how rough the ride was. */
function ride(player: Player) {
  const { rig } = player;
  let eye = rig.eye.clone();
  let velocity: Vector3 | null = null;
  let view = forward(rig.yaw, rig.pitch);
  let turning: number | null = null;
  const worst = { clear: Infinity, jerk: 0, speed: 0, turnJerk: 0 };
  return {
    worst,
    look: () => {
      const now = rig.eye.clone().sub(eye).divideScalar(FRAME);
      const seen = forward(rig.yaw, rig.pitch);
      const turned = seen.angleTo(view) / FRAME;
      worst.clear = Math.min(worst.clear, rig.space.clearance(rig.eye));
      worst.speed = Math.max(worst.speed, now.length());
      if (velocity !== null) worst.jerk = Math.max(worst.jerk, now.distanceTo(velocity));
      if (turning !== null) worst.turnJerk = Math.max(worst.turnJerk, Math.abs(turned - turning));
      [eye, velocity, view, turning] = [rig.eye.clone(), now, seen, turned];
    },
  };
}

/** Standing places around the car from which each dock can be reached. */
const PLACES = [
  { dock: 'bay_front', x: 0, z: -3 }, { dock: 'bay_front', x: -1.4, z: -2.9 }, { dock: 'bay_front', x: 1.5, z: -2.6 },
  { dock: 'bay_front', x: -1.25, z: -1.5 }, { dock: 'bay_right', x: 1.6, z: -1.2 }, { dock: 'bay_right', x: 1.3, z: -2.8 },
  { dock: 'bay_right', x: 1.2, z: 0.4 }, { dock: 'wheel_right', x: 1.9, z: -1.8 }, { dock: 'wheel_right', x: 1.5, z: 0.2 },
  { dock: 'pit_front', x: 0, z: -1.2 }, { dock: 'pit_front', x: 0.1, z: 0.8 },
];

test('every way in and back is smooth, clear of everything and about half a second long if it is short', () => {
  for (const { dock, x, z } of PLACES) {
    const [tx, , tz] = MOVE_WORLD.docks.find(({ id }) => id === dock)!.to;
    const yaw = Math.atan2(x - tx, z - tz);
    const { player } = makePlayer({ start: { x, z, yaw } });
    const name = `${dock} from ${x}, ${z}`;
    const before = { eye: player.rig.eye.clone(), yaw: player.rig.yaw };
    const { look, worst } = ride(player);
    assert.ok(player.goTo(dock), name);
    let time = 0;
    run(player, 1.2, () => {
      look();
      if (player.rig.way !== null) time += FRAME;
    });
    const { eye, yaw: end } = player.rig;
    const usual = eye.distanceTo(before.eye) < 1.5 && Math.cos(end - before.yaw) > 0.5;
    assert.ok(time > 0.4 && time < (usual ? 0.55 : 0.96), `${name} takes ${time} s`);
    player.leave();
    run(player, 1.2, look);
    assert.ok(worst.clear > NEAR, `${name} comes as close as ${worst.clear}`);
    // Least jerk over a way of two metres in half a second changes speed by about 0.7 m/s per frame at most.
    assert.ok(worst.jerk < 1.1, `${name} changes speed by ${worst.jerk} m/s in a frame`);
    assert.ok(worst.speed < 8, `${name} reaches ${worst.speed} m/s`);
    assert.ok(player.rig.eye.distanceTo(before.eye) < 1e-6, `${name}: back where one stood`);
    assert.ok(Math.abs(player.rig.yaw - before.yaw) < 1e-6);
  }
});

test('neighbouring docks lead to each other on clear ways', () => {
  const { player, browser } = makePlayer({ start: { x: 0, z: -3, yaw: Math.PI } });
  player.goTo('bay_front');
  run(player, 1);
  const { look, worst } = ride(player);
  for (const [code, dock] of [['KeyA', 'bay_right'], ['KeyA', 'wheel_right'], ['KeyA', 'wheel_right'], ['KeyD', 'bay_right'], ['ArrowRight', 'bay_front']] as const) {
    browser.key('keydown', code);
    browser.key('keyup', code);
    run(player, 1.2, look);
    assert.equal(player.rig.dock?.id, dock);
  }
  assert.ok(worst.clear > NEAR, `${worst.clear}`);
  assert.ok(worst.jerk < 1.1, `${worst.jerk}`);
});

test('breaking off at any moment is as smooth as finishing', () => {
  for (let frames = 1; frames < 30; frames += 2) {
    for (const then of ['leave', 'bay_right'] as const) {
      const { player } = makePlayer({ start: { x: 0.5, z: -3.2, yaw: Math.PI } });
      const { look, worst } = ride(player);
      player.goTo('bay_front');
      run(player, frames * FRAME, look);
      if (then === 'leave') player.leave();
      else player.goTo(then);
      run(player, 1.2, look);
      const name = `${then} after ${frames} frames`;
      assert.ok(worst.jerk < 1.2, `${name}: ${worst.jerk} m/s in a frame`);
      assert.ok(worst.turnJerk < 1.3, `${name}: ${worst.turnJerk} rad/s in a frame`);
      assert.ok(worst.clear > NEAR, `${name}: ${worst.clear}`);
      if (then === 'leave') assert.ok(Math.hypot(player.rig.eye.x - 0.5, player.rig.eye.z + 3.2) < 1e-6);
    }
  }
});

test('leaning in while walking keeps the momentum', () => {
  const { player, browser } = makePlayer({ start: { x: 0, z: -4.6, yaw: Math.PI } });
  browser.key('keydown', 'KeyW');
  run(player, 0.6);
  const { look, worst } = ride(player);
  run(player, 0.05, look);
  player.goTo('bay_front');
  run(player, 1, look);
  assert.ok(worst.jerk < 1, `${worst.jerk}`);
  player.leave();
  run(player, 1.2);
  const { x, z } = player.rig.walker.body;
  run(player, 0.5);
  assert.deepEqual([player.rig.walker.body.x, player.rig.walker.body.z], [x, z], 'a key held since before does not walk');
  browser.key('keyup', 'KeyW');
  browser.key('keydown', 'KeyW');
  run(player, 0.2);
  assert.ok(player.rig.walker.body.z > z + 0.1, 'pressed again it does');
});

test('walking and looking work at once on the way back', () => {
  const { player, browser } = makePlayer({ start: { x: 0, z: -3, yaw: Math.PI } });
  player.goTo('bay_front');
  run(player, 1);
  key(browser, 'KeyS', player);
  const { look, worst } = ride(player);
  browser.key('keydown', 'KeyS');
  run(player, 0.6, look);
  assert.ok(player.rig.walker.body.z < -3.8, `${player.rig.walker.body.z}`);
  assert.ok(worst.jerk < 1.1, `${worst.jerk}`);
  assert.equal(player.rig.way, null);
});

test('cuts: there in one frame, back in one frame, nothing in between', () => {
  const { player } = makePlayer({ settings: { cuts: true }, start: { x: 0, z: -3, yaw: Math.PI } });
  player.goTo('bay_front');
  player.frame(FRAME);
  assert.ok(player.rig.eye.distanceTo(new Vector3(0, 1.44, -2.18)) < 1e-9);
  player.leave();
  player.frame(FRAME);
  assert.ok(player.rig.eye.distanceTo(new Vector3(0, 1.61, -3)) < 1e-9);
});

test('nothing shakes the camera further than the setting allows', () => {
  for (const shake of [0, 0.5, 1]) {
    const { player } = makePlayer({ settings: { shake } });
    const still = player.rig.eye.clone();
    player.rig.shake.set(0.5, 0.2, -0.3);
    for (let i = 0; i < 20; i++) player.rig.jolt(1);
    let far = 0;
    run(player, 1, () => far = Math.max(far, player.rig.eye.distanceTo(still)));
    assert.ok(far <= 0.03 * shake + 1e-9, `${far}`);
    assert.ok(shake === 0 || far > 0.01);
  }
});

test('the view leans after the cursor, not in the middle, and holds still while the hand works', () => {
  const { player, browser } = makePlayer({ start: { x: 0, z: -3, yaw: Math.PI } });
  player.goTo('bay_front');
  run(player, 1);
  const straight = player.rig.yaw;
  browser.moveTo(700, 380);
  run(player, 1);
  assert.equal(player.rig.yaw, straight, 'steady where the fine work is');
  browser.moveTo(1240, 360);
  run(player, 1);
  const leant = ((straight - player.rig.yaw) * 180) / Math.PI;
  assert.ok(leant > 4 && leant <= 6, `${leant} degrees to the right`);

  player.gestures.on('pull', { grab: () => ({}) });
  browser.down();
  player.frame(FRAME);
  const held = player.rig.yaw;
  browser.moveTo(200, 360);
  run(player, 0.5);
  assert.ok(Math.abs(player.rig.yaw - held) < 1e-3);
});

test('acting on a part picks the dock that shows it, pressing lean the one in sight', () => {
  const from = (x: number, z: number, to: [number, number, number], y = 1.61) =>
    new Ray(new Vector3(x, y, z), new Vector3(...to).sub(new Vector3(x, y, z)).normalize());
  const best = (look: Ray, point: Vector3 | null) => chooseDocks(MOVE_WORLD.docks, look, point)[0]?.id;
  const wheel = new Vector3(0.84, 0.35, -1.2);
  assert.equal(best(from(1.8, -2.2, [0.84, 0.35, -1.2]), wheel), 'wheel_right');
  assert.equal(best(from(0.9, -3.1, [0, 0.75, -1.4]), new Vector3(0, 0.75, -1.4)), 'bay_front');
  assert.equal(best(from(1.7, -1, [0.3, 0.8, -1.3]), new Vector3(0.4, 0.85, -1.2)), 'bay_right');
  assert.equal(best(from(0.2, -3.2, [0, 0.8, -1.4]), null), 'bay_front');
  assert.equal(best(from(0, -0.6, [0, 0.2, -1.2], 0.01), null), 'pit_front');
  assert.equal(best(from(0, -3.2, [0, 1.6, -5]), null), undefined, 'nothing there');
  assert.equal(best(from(-2.5, 4, [0, 0.8, -1.4]), null), undefined, 'too far');
});

test('without the lock: dragging looks around, a click leans in at what is under the cursor', () => {
  const asked: Ray[] = [];
  const { player, browser } = makePlayer({
    start: { x: 0, z: -3, yaw: Math.PI, pitch: -0.4 },
    aim: (ray) => {
      asked.push(ray);
      return { point: new Vector3(0, 0.78, -1.36), lean: true };
    },
  });
  const docked = () => player.rig.dock?.id;
  browser.moveTo(640, 360);
  browser.down();
  player.frame(FRAME);
  browser.move(-100, 0);
  run(player, 0.1);
  browser.up();
  run(player, 0.1);
  assert.ok(Math.abs(player.rig.yaw - Math.PI - 0.22) < 1e-9);
  assert.equal(docked(), undefined, 'that was no click');
  browser.move(30, 0);
  player.frame(FRAME);
  assert.ok(Math.abs(player.rig.yaw - Math.PI - 0.22) < 1e-9, 'without the button the head stays');

  browser.moveTo(900, 500);
  browser.down();
  run(player, 0.08);
  assert.equal(docked(), undefined);
  browser.up();
  player.frame(FRAME);
  assert.equal(docked(), 'bay_front');
  assert.ok(asked.at(-1)!.direction.angleTo(forward(player.rig.look.yaw, player.rig.look.pitch)) > 0.2, 'the ray goes through the cursor');
  assert.equal(player.pointer.mode, 'hand');
  browser.down(2);
  browser.up(2);
  player.frame(FRAME);
  assert.equal(player.rig.dock, null);
});

test('without the lock: the edge of the window turns the view slowly, unless switched off', () => {
  for (const edgeTurn of [true, false]) {
    const { player, browser } = makePlayer({ settings: { edgeTurn } });
    const { yaw } = player.rig;
    browser.moveTo(1277, 360);
    run(player, 0.1);
    assert.equal(player.rig.yaw, yaw, 'passing is not enough');
    let fastest = 0;
    let last = yaw;
    run(player, 1, () => {
      fastest = Math.max(fastest, (last - player.rig.yaw) / FRAME);
      last = player.rig.yaw;
    });
    assert.equal(yaw - player.rig.yaw > 0.5, edgeTurn);
    assert.ok(fastest < 1.3, 'slowly');
    browser.send(browser.window, 'mouseout', { relatedTarget: null });
    run(player, 0.5);
    const { yaw: stopped } = player.rig;
    run(player, 0.5);
    assert.ok(Math.abs(player.rig.yaw - stopped) < 1e-2, 'outside the window it stops');
  }
});

test('with the lock: the mouse turns the head by itself and moves a cursor while leaning in', async () => {
  const { player, browser } = makePlayer({ manner: 'grant', start: { x: 0, z: -3, yaw: Math.PI, pitch: -0.3 } });
  browser.down();
  browser.up();
  await settle();
  player.frame(FRAME);
  browser.move(-100, 50);
  player.frame(FRAME);
  assert.ok(Math.abs(player.rig.yaw - Math.PI - 0.22) < 1e-9);
  assert.ok(Math.abs(player.rig.pitch + 0.3 + 0.11) < 1e-9);
  assert.deepEqual(player.pointer.at.toArray(), [640, 360], 'the pointer is the middle of the picture');
  browser.move(100, 0);
  key(browser, 'KeyF', player);
  assert.equal(player.rig.dock?.id, 'bay_front');
  browser.move(200, -100);
  run(player, 1);
  assert.deepEqual(player.pointer.at.toArray(), [840, 260]);

  // Pushing against the left edge goes on to the next dock, once.
  browser.move(-600, 0);
  browser.move(-240, 0);
  player.frame(FRAME);
  assert.equal(player.rig.dock?.id, 'bay_front', 'reaching the edge is not pushing');
  for (let i = 0; i < 20; i++) {
    browser.move(-20, 0);
    player.frame(FRAME);
  }
  assert.equal(player.rig.dock?.id, 'bay_right');
  for (let i = 0; i < 90; i++) {
    browser.move(-20, 0);
    player.frame(FRAME);
  }
  assert.equal(player.rig.dock?.id, 'bay_right', 'not two at once');

  // Escape in the middle of a pull: nothing stays held, and the free cursor goes on.
  let cancelled = false;
  player.gestures.on('pull', { grab: () => ({}), cancel: () => cancelled = true });
  browser.down();
  browser.move(30, 0);
  player.frame(FRAME);
  browser.endLock();
  player.frame(FRAME);
  assert.ok(cancelled && player.input.pressed('pause') && !player.input.held('act'));
  assert.equal(player.pointer.locked, false);
  browser.moveTo(400, 300);
  player.frame(FRAME);
  assert.deepEqual(player.pointer.at.toArray(), [400, 300]);
  player.leave();
  assert.equal(player.pointer.mode, 'look');
});

test('without the lock, resting at the edge goes on to the next dock', () => {
  const { player, browser } = makePlayer({ start: { x: 0, z: -3, yaw: Math.PI } });
  browser.moveTo(500, 300);
  player.goTo('bay_front');
  run(player, 1);
  browser.moveTo(3, 300);
  run(player, 0.2);
  assert.equal(player.rig.dock?.id, 'bay_front', 'passing is not enough');
  run(player, 0.4);
  assert.equal(player.rig.dock?.id, 'bay_right');

  // Leaving with the cursor still there must not set the view turning.
  player.leave();
  run(player, 1.5);
  assert.ok(Math.abs(player.rig.yaw - Math.PI) < 1e-3);
  browser.moveTo(300, 300);
  player.frame(FRAME);
  browser.moveTo(3, 300);
  run(player, 0.6);
  assert.ok(player.rig.yaw > Math.PI + 0.2);
});

test('the right button takes back what the hand does before it leaves', () => {
  const { player, browser } = makePlayer({ start: { x: 0, z: -3, yaw: Math.PI } });
  let cancelled = 0;
  player.gestures.on('pull', { grab: () => ({}), cancel: () => cancelled++ });
  player.goTo('bay_front');
  run(player, 1);
  browser.down();
  browser.move(40, 0);
  player.frame(FRAME);
  browser.down(2);
  browser.up(2);
  player.frame(FRAME);
  assert.deepEqual([cancelled, player.rig.dock?.id], [1, 'bay_front']);
  browser.up();
  browser.down(2);
  player.frame(FRAME);
  assert.equal(player.rig.dock, null);
});

test('while walking with the lock, a hand that holds something keeps the head still', async () => {
  const { player, browser } = makePlayer({ manner: 'grant' });
  browser.down();
  browser.up();
  await settle();
  player.frame(FRAME);
  let far = 0;
  player.gestures.on('pull', { grab: () => ({}), move: ({ offset }) => far = offset.x });
  const { yaw } = player.rig;
  browser.down();
  browser.move(80, 0);
  player.frame(FRAME);
  assert.deepEqual([far, player.rig.yaw], [80, yaw]);
  browser.up();
  browser.move(80, 0);
  player.frame(FRAME);
  assert.ok(player.rig.yaw < yaw);
  assert.deepEqual(player.pointer.at.toArray(), [640, 360]);
});

test('the same input gives the same path, and nearly the same at any frame rate', () => {
  const play = (dt: number) => {
    const { player, browser } = makePlayer();
    // Everything happens at sixths of a second, which all three frame rates can hit.
    const script: Record<number, () => void> = {
      0: () => browser.key('keydown', 'KeyW'),
      3: () => browser.key('keydown', 'KeyA'),
      5: () => browser.key('keyup', 'KeyA'),
      6: () => browser.key('keydown', 'ArrowLeft'),
      8: () => browser.key('keyup', 'ArrowLeft'),
      9: () => browser.key('keyup', 'KeyW'),
      12: () => browser.moveTo(1100, 200),
      13: () => player.goTo('bay_front'),
      16: () => browser.moveTo(300, 600),
      20: () => {
        browser.key('keydown', 'KeyS');
        browser.key('keyup', 'KeyS');
      },
      22: () => browser.key('keydown', 'KeyD'),
      26: () => browser.key('keyup', 'KeyD'),
    };
    const path: number[][] = [];
    for (let i = 0; i < 30; i++) {
      script[i]?.();
      run(player, 1 / 6, undefined, dt);
      path.push([...player.rig.eye.toArray(), player.rig.yaw, player.rig.pitch]);
    }
    return path;
  };
  const usual = play(1 / 60);
  assert.deepEqual(play(1 / 60), usual);
  for (const dt of [1 / 30, 1 / 144]) {
    const other = play(dt);
    const end = other.at(-1)!.map((value, i) => Math.abs(value - usual.at(-1)![i]!));
    assert.ok(Math.hypot(end[0]!, end[1]!, end[2]!) < 0.01, `${dt}: the eye is off by ${end.slice(0, 3)}`);
    assert.ok(Math.max(end[3]!, end[4]!) < 0.002, `${dt}: the look is off by ${end.slice(3)}`);
  }
});

test('docks come out of a model', () => {
  const car = new Object3D();
  car.position.set(1, 0, 0);
  const plain = Object.assign(new Object3D(), { name: 'dock:cabin' });
  plain.position.set(0, 1.2, 0);
  plain.rotation.y = Math.PI / 2;
  const aimed = Object.assign(new Object3D(), { name: 'dock:boot', userData: { target: [0, 0.6, 1.5], fov: 50, left: 'cabin' } });
  aimed.position.set(0, 1.4, 2.4);
  car.add(plain, aimed);
  const [cabin, boot] = docksOf(car);
  assert.equal(cabin!.id, 'cabin');
  assert.ok(new Vector3(...cabin!.to).distanceTo(new Vector3(0, 1.2, 0)) < 1e-9, 'along its −z axis');
  assert.deepEqual(boot, { id: 'boot', at: [1, 1.4, 2.4], to: [1, 0.6, 1.5], fov: 50, left: 'cabin' });
});
