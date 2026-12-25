/** Hands on what an engine listens to: it follows while they still move, and nothing is held that nobody holds. */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { Vector3 } from 'three';
import { Sitting } from '../../../src/hands/verbs/start.ts';
import type { Dash } from '../../../src/hands/verbs/start.ts';
import type { Game } from '../../../src/sim/index.ts';
import { arrived, lab } from './lab.ts';
import type { Lab } from './lab.ts';

let l: Lab;
before(async () => { l = await lab({ at: 'bay_left', game: arrived(null, { runs: 5 }) }); });

const minutes = (): number => l.rules.game.state.clock.day * 1440 + l.rules.game.state.clock.minute;
const loose = (game: Game): Game => {
  game.state.cars['car']!.bolts['dist_clamp']!.turn = 0.2;
  return game;
};
/** Takes hold there and draws so many pixels, without letting go. */
const draws = (place: string, x: number, y: number, seconds: number): void => {
  l.go(place);
  l.step(0.3);
  l.browser.down();
  l.step(0.25);
  l.moveTo(l.browser.x + x, l.browser.y + y, seconds);
};

test('two fingers on the throttle cable rev it, and it falls back when they let go', () => {
  l.step(0.5);
  const idles = l.rules.car.live.rpm;
  draws('on:throttle_cable', 60, 0, 0.5);
  l.step(0.8);
  const revs = l.rules.car.live.rpm;
  l.browser.up();
  l.step(3);
  assert.ok(revs > idles * 1.4, `${idles.toFixed(0)} rpm, and ${revs.toFixed(0)} with the cable drawn`);
  assert.ok(l.rules.car.live.rpm < idles * 1.2, `${l.rules.car.live.rpm.toFixed(0)} rpm afterwards`);
  assert.equal(l.rules.car.live.controls.throttle, 0);
});

test('whoever saves with the cable drawn finds it let go', () => {
  draws('on:throttle_cable', 60, 0, 0.5);
  assert.ok(l.rules.car.live.controls.throttle > 0.05);
  l.reload();
  l.browser.up();
  l.step(0.2);
  assert.equal(l.rules.car.live.controls.throttle, 0);
});

test('a loose distributor is heard while it turns, and paid for once, where it is left', () => {
  l.swap(loose(arrived('points_worn', { runs: 6 })));
  const [from, slow] = [minutes(), l.rules.car.live.mean.rpm];
  draws('turn:dist', -36, 0, 0.8);
  l.step(1.2);
  const [turned, fast] = [l.rules.part('dist_body').adjust, l.rules.car.live.mean.rpm];
  assert.ok(turned < -4, `it has been turned to ${turned.toFixed(1)}°`);
  assert.ok(fast > slow + 30, `${slow.toFixed(0)} rpm before, ${fast.toFixed(0)} with the hand still on it`);
  assert.equal(minutes(), from, 'nothing is paid for while it is still being looked for');
  l.browser.up();
  l.step(0.6);
  assert.ok(Math.abs(minutes() - from - 2) < 0.01, `it took ${(minutes() - from).toFixed(2)} minutes`);
  assert.ok(Math.abs(l.rules.part('dist_body').adjust - turned) < 0.5, 'it stays where it was left');
});

test('one that is clamped tight only makes the knuckles pale', () => {
  l.swap(arrived('points_worn', { runs: 4 }));
  const from = minutes();
  draws('turn:dist', -36, 0, 0.6);
  l.step(0.4);
  const pale = Math.max(...Object.values(l.work.limbs).map(({ hand }) => hand.tight));
  l.browser.up();
  l.step(0.5);
  assert.equal(l.rules.part('dist_body').adjust, 0);
  assert.equal(minutes(), from);
  assert.ok(pale > 0.6, `as pale as ${pale.toFixed(2)}`);
});

test('a save with the hand on the distributor leaves it where the hand had it', () => {
  l.swap(loose(arrived('points_worn', { runs: 4 })));
  draws('turn:dist', -36, 0, 0.6);
  l.step(0.3);
  const at = l.rules.part('dist_body').adjust;
  assert.ok(at < -3);
  l.reload();
  l.browser.up();
  l.step(0.3);
  assert.equal(l.rules.car.live.hand, undefined);
  assert.ok(Math.abs(l.rules.part('dist_body').adjust - at) < 0.5);
});

test('from the seat: the key starts it and springs back, the horn sounds, the lights stay on', () => {
  l.swap(arrived());
  // Somebody's dashboard, wherever no bolt is in the way.
  const free = (x: number, y: number): Vector3 | null => {
    const none = [-36, 0, 36].every((right) => [-36, 0, 36].every((down) => {
      const ray = l.player.pointer.rayAt(x + right, y + down);
      return l.verbs.ways.meant(ray) === null && l.senses.kit.under(ray) === null;
    }));
    return none ? l.player.pointer.rayAt(x, y).at(0.6, new Vector3()) : null;
  };
  const places: Vector3[] = [];
  for (let y = 60; y < 700; y += 40) for (let x = 100; x < 1200 && places.length < 3; x += 20) {
    const at = free(x, y);
    if (at !== null && places.every((other) => other.distanceTo(at) > 0.08)) places.push(at);
  }
  const axis = l.player.pointer.rayAt(640, 360).direction.clone().negate();
  const [key, horn, lights] = places.map((at) => ({ at, axis })) as [Dash['key'], Dash['key'], Dash['key']];
  const toots: Vector3[] = [];
  const sitting = new Sitting(l.verbs, l.senses.ask, { dash: () => ({ key, horn, lights }), toot: (at) => toots.push(at) });
  l.verbs.add(sitting);
  l.each.push(() => sitting.frame());

  const { live } = l.rules.car;
  draws('dash:key', 90, 0, 0.4);
  assert.equal(live.controls.key, 'start');
  // It is a cold morning for it, too.
  assert.ok(l.until(() => live.running, 8), 'it starts for as long as the key is held');
  l.browser.up();
  l.step(0.2);
  assert.equal(live.controls.key, 'on', 'the spring has turned it back');

  for (const place of ['dash:horn', 'dash:lights']) {
    l.go(place);
    l.browser.down();
    l.frame();
    if (place === 'dash:horn') assert.equal(toots.length, 1, 'in the frame of the press');
    l.browser.up();
    l.step(0.2);
  }
  assert.equal(live.controls.lights, true);
});
