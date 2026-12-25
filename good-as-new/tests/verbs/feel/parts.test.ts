/** One hand feels a part and takes it off: a press asks, and whoever pulls in earnest has it. Nobody chooses anything for that. */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { Ray } from 'three';
import { ACTS } from './acts.ts';
import { arrived, lab } from './lab.ts';
import type { Lab } from './lab.ts';

let l: Lab;
before(async () => { l = await lab(); });

const heard = (what: string): boolean => l.work.notes.some((note) => note.what === what);
function presses(place: string): void {
  l.go(place);
  l.step(0.3);
  // One looks where one points, and then it is no longer quite there.
  l.go(place, 0.1);
  l.step(0.1);
  l.work.notes.length = 0;
  l.browser.down();
  l.step(0.8);
}
function lets(): void {
  l.browser.up();
  l.until(() => !l.work.busy, 3);
}

test('a press on the thin pipe pinches it, and a pull takes it off', () => {
  l.swap(arrived(null));
  presses('on:vac_pipe');
  assert.ok(heard('holds'));
  assert.equal(l.rules.car.live.finger, 'vac_pipe');
  lets();
  assert.equal(l.fitted('vac_pipe'), true, 'who only feels it takes nothing off');
  presses('on:vac_pipe');
  l.moveTo(l.browser.x + 40, l.browser.y - 170, 0.5);
  assert.equal(l.rules.car.live.finger ?? null, null, 'no finger stays on it');
  l.go('cloth', 0.6);
  lets();
  assert.equal(l.fitted('vac_pipe'), false);
});

test('a fan is rocked as long as it is held, and comes off when it is not', () => {
  l.swap(arrived(null));
  presses('rim:fan');
  l.moveTo(l.browser.x, l.browser.y + 26, 0.3);
  l.step(0.3);
  lets();
  assert.ok(heard('rocked'));
  presses('rim:fan');
  l.moveTo(l.browser.x, l.browser.y + 150, 0.4);
  l.step(0.3);
  lets();
  assert.equal(l.fitted('fan'), true);
  for (const id of l.rules.boltsOf('fan')) l.rules.turn(id, 0);
  l.step(0.3);
  presses('rim:fan');
  l.go('cloth', 0.6);
  lets();
  assert.equal(l.fitted('fan'), false);
});

test('a cable is drawn along its way, and comes off across it', () => {
  l.leansIn('bay_left');
  l.swap(arrived(null, { runs: 5 }));
  const { rpm } = l.rules.car.live;
  presses('on:throttle_cable');
  l.moveTo(l.browser.x + 90, l.browser.y, 0.4);
  l.step(0.8);
  assert.ok(l.rules.car.live.rpm > rpm * 1.4, `it went from ${rpm.toFixed(0)} to ${l.rules.car.live.rpm.toFixed(0)}`);
  lets();
  assert.equal(l.fitted('throttle_cable'), true);
  presses('on:throttle_cable');
  l.moveTo(l.browser.x, l.browser.y - 160, 0.4);
  l.go('cloth', 0.5);
  lets();
  assert.equal(l.fitted('throttle_cable'), false);
  assert.equal(l.rules.car.live.controls.throttle, 0);
});

test('a distributor is turned by its cap while the clips hold it, and without them the cap comes off', () => {
  l.leansIn('bay_left');
  l.swap(arrived(null));
  l.rules.turn('dist_clamp', 0.2);
  presses('turn:dist');
  const { adjust } = l.rules.part('dist_body');
  l.moveTo(l.browser.x - 60, l.browser.y, 0.5);
  l.step(0.5);
  lets();
  assert.notEqual(l.rules.part('dist_body').adjust, adjust);
  assert.equal(l.fitted('dist_cap'), true);
  for (const id of l.rules.boltsOf('dist_cap')) l.rules.turn(id, 0);
  for (const lead of ['coil_lead', 'lead_1', 'lead_2', 'lead_3', 'lead_4']) l.rules.off(lead);
  l.step(0.3);
  presses('on:dist_cap');
  l.go('cloth', 0.6);
  lets();
  assert.equal(l.fitted('dist_cap'), false);
});

test('a bottle that stands in front of something is what one takes', () => {
  l.leansIn('bay_left');
  l.swap(arrived(null));
  for (const { spec: { name } } of l.senses.kit.pieces.values()) {
    if (l.senses.kit.under(l.player.pointer.rayAt(...Object.values(l.seen(l.verbs.point(name)!)) as [number, number])) === null) continue;
    presses(name);
    lets();
    assert.equal(l.verbs.tool, name);
    l.verbs.take(null);
    l.step(0.8);
  }
});

test('nothing that stands there stands in the way', () => {
  l.swap(arrived(null));
  const { kit } = l.senses;
  for (const dock of ['bay_front', 'bay_left', 'bay_right']) {
    l.leansIn(dock);
    const { eye } = l.player.rig;
    const hidden = l.work.bolts.filter((bolt) => {
      const { x = -1, y = -1 } = l.player.pointer.screen(bolt.ring(0)) ?? {};
      if (x < 0 || x > 1280 || y < 0 || y > 720 || l.work.hides(bolt) || l.work.away(bolt)) return false;
      return kit.under(new Ray(eye.clone(), bolt.ring(0).sub(eye).normalize())) !== null;
    });
    assert.deepEqual(hidden.map(({ spot: { id } }) => id), [], dock);
    // Nor in front of what one asks from there.
    for (const { act, place, dock: from = 'bay_front' } of ACTS) {
      if (from === dock) assert.equal(kit.under(new Ray(eye.clone(), l.verbs.point(place)!.clone().sub(eye).normalize())), null, act);
    }
  }
});

test('an alternator whose nuts are slack gets a bar, and one that is tight a hand', () => {
  l.leansIn('bay_front');
  l.swap(arrived('belt_slack'));
  presses('alternator');
  assert.ok(!heard('takes'));
  lets();
  for (const id of ['alt_arm', 'alt_pivot']) l.rules.turn(id, 0.3);
  l.step(1);
  presses('alternator');
  assert.ok(l.until(() => heard('takes'), 2), 'the bar goes behind it');
  lets();
});
