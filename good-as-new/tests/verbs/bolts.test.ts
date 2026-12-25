/** Bolts by the dozen: lines over what belongs together, one that misses the dish, and those nobody sees. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Slipping } from '../../src/hands/verbs/slipping.ts';
import { lab } from './lab.ts';
import type { Lab } from './lab.ts';

const FAN = ['fan_bolt_1', 'fan_bolt_2', 'fan_bolt_3', 'fan_bolt_4'];
const COVER = ['cover_nut_1', 'cover_nut_2', 'cover_nut_3', 'cover_nut_4'];

const turns = (l: Lab, ids: readonly string[]) => ids.map((id) => l.turn(id));

/** Takes hold of the first one, pulls, and draws on over the others without letting go. */
function draw(l: Lab, [first, ...others]: readonly string[], pull: number): void {
  l.go(first!);
  l.browser.down();
  l.frame();
  if (pull < 0) l.until(() => l.bolt(first!).where === 'hole', 3);
  l.go(`${first}${pull < 0 ? pull : `+${pull}`}`, 0.3);
  for (const id of others) l.go(id, 0.25);
  l.browser.up();
  l.until(() => !l.work.busy, 6);
}

const undo = (l: Lab, id: string) => {
  l.go(id);
  l.browser.down();
  l.frame();
  l.go(`${id}+0.15`, 0.45);
  l.until(() => l.turn(id) === 0, 2);
  l.browser.up();
  l.until(() => !l.work.busy, 2);
};

describe('a line', () => {
  test('goes over what holds the same part, and leaves alone whatever else is on its way', async () => {
    const l = await lab({ done: 5 });
    const before = Object.entries(l.rules.car.bolts).map(([id, { turn }]) => [id, turn] as const);
    draw(l, COVER, 0.1);
    assert.deepEqual(turns(l, COVER), [0, 0, 0, 0], 'the cover is free with one pull');
    // Between those nuts lies the cap for the oil, and a hand's breadth away what holds the intake.
    for (const [id, turn] of before) if (!COVER.includes(id)) assert.equal(l.turn(id), turn, `${id} was only on the way`);
  });

  test('reaches neighbours that stand close by on its way back, out and in', async () => {
    const l = await lab({ done: 5 });
    draw(l, FAN, 0.1);
    assert.deepEqual(turns(l, FAN), [0, 0, 0, 0]);
    l.step(0.6);
    draw(l, FAN, -0.06);
    const [first, ...others] = turns(l, FAN);
    assert.ok(first! > 0.9, 'the first one is pulled tight by whoever pulls');
    for (const turn of others) assert.ok(Math.abs(turn - 0.8) < 0.03, `the others are run down and wait for their last bit (${turn})`);
    // And whoever comes back with a hand that has done few of them does one at a time.
    draw(l, FAN, -0.06);
    assert.deepEqual(turns(l, FAN).slice(1), others);
  });

  test('of an old hand does the last bit, too, each a little differently', async () => {
    const l = await lab({ done: 40 });
    for (const id of FAN) l.rules.turn(id, 0.8);
    l.verbs.recall();
    l.step(0.3);
    draw(l, FAN, -0.06);
    const others = turns(l, FAN).slice(1);
    for (const turn of others) assert.ok(turn > 0.92 && turn < 1.1, `${turn} is tight`);
    assert.ok(Math.max(...others) - Math.min(...others) > 0.01, 'and no two are quite alike');
  });

  test('is for those who have done two of a kind', async () => {
    const l = await lab();
    draw(l, FAN, 0.1);
    assert.ok(l.turn(FAN[0]!) < 0.6);
    assert.ok(turns(l, FAN).slice(1).every((turn) => turn > 0.9));
  });
});

describe('a bolt that misses the dish', () => {
  test('happens once in a hundred, and never to somebody who has just begun', async () => {
    const l = await lab();
    const { work, verbs } = l;
    const bolt = l.bolt(FAN[0]!);
    const slips = Array.from({ length: 300 }, (_, i) => {
      work.done = i;
      const slipped = work.slips(bolt);
      if (slipped) verbs.recall();
      return slipped;
    });
    assert.equal(slips.slice(0, 12).filter(Boolean).length, 0);
    assert.equal(slips.slice(100, 200).filter(Boolean).length, 1);
    assert.equal(slips.slice(200, 300).filter(Boolean).length, 1);
  });

  test('is heard where it hits, lies where it has got to, and is brought back from there', async () => {
    const l = await lab();
    const id = 'radiator_bolt_1';
    (l.verbs.verb('slip') as Slipping).next = true;
    undo(l, id);
    l.step(1.2);
    const { at } = l.bolt(id);
    assert.ok(at.distanceTo(l.bench.dish.position) > 0.15, 'it is not in the dish');
    assert.equal(l.turn(id), 0, 'and to the rules it is out like any other');
    const from = l.sounds.findLastIndex(({ event }) => event === 'bolt.spin');
    const hits = l.sounds.slice(from).filter((sound) => sound.event === 'knock' && sound.at !== null && sound.at.distanceTo(at) < 0.06);
    assert.ok(hits.length >= 2, 'one hears what it has hit, and where');
    const lies = at.clone();
    l.step(1);
    assert.ok(l.bolt(id).at.distanceTo(lies) < 1e-6, 'it lies there quite still');
    l.go(id);
    l.browser.down();
    l.until(() => l.bolt(id).where === 'ring', 2);
    assert.ok(l.bolt(id).at.distanceTo(lies) < 0.03, `a hand has gone there for it (${l.bolt(id).at.toArray().map((v) => v.toFixed(3)).join()} instead of ${lies.toArray().map((v) => v.toFixed(3)).join()}, ${l.bolt(id).where})`);
    l.until(() => l.bolt(id).where === 'hole', 2);
    l.browser.up();
    assert.ok(l.turn(id) > 0.4);
  });

  test('where nobody gets at it any more is gone, and the next one comes out of the tin', async () => {
    const l = await lab();
    const id = FAN[0]!;
    (l.verbs.verb('slip') as Slipping).next = true;
    undo(l, id);
    l.step(1.2);
    const { at, lost } = l.bolt(id);
    assert.ok(lost && at.y < 0.3, `it lies under the engine (${at.y.toFixed(2)})`);
    assert.ok(l.sounds.some((sound) => sound.event === 'knock' && sound.at !== null && sound.at.distanceTo(at) < 0.1), 'one hears where');
    l.go(id);
    l.browser.down();
    l.until(() => l.bolt(id).where === 'hole', 3);
    l.browser.up();
    l.until(() => !l.work.busy, 2);
    assert.ok(l.turn(id) > 0.4);
  });

  test('lies in the dish for whoever opens the save', async () => {
    const l = await lab();
    const id = FAN[0]!;
    (l.verbs.verb('slip') as Slipping).next = true;
    undo(l, id);
    l.reload();
    l.step(0.2);
    assert.ok(l.bolt(id).at.distanceTo(l.bench.dish.position) < 0.09);
  });
});

describe('a bolt nobody sees', () => {
  test('is found by a finger, the head goes after it, and then it is one like any other', async () => {
    const l = await lab({ cuts: false });
    const [slot, id] = ['mount_l', 'mount_l_bolt_2'];
    assert.equal(l.verbs.hides(l.bolt(id)), true);
    const eye = l.player.rig.eye.clone();
    l.go(slot);
    const { x, y } = l.browser;
    l.browser.down();
    l.frame();
    l.moveTo(x + 60, y - 50, 0.25);
    l.step(0.2);
    l.browser.up();
    assert.ok(l.until(() => l.work.notes.some(({ what, on }) => what === 'found' && on === id), 4), 'the finger goes from one to the next');
    l.step(1);
    assert.ok(l.player.rig.eye.distanceTo(eye) > 0.1, 'one leans over');
    assert.equal(l.verbs.hides(l.bolt(id)), false);
    undo(l, id);
    assert.equal(l.turn(id), 0);
  });

  test('is undone by the pull that would have undone it before the head went there, even if one looks straight down at it', async () => {
    const l = await lab({ cuts: false });
    const { rig } = l.player;
    for (const id of ['radiator_bolt_4', 'mount_l_bolt_2', 'rad_cap_thread']) {
      l.verbs.finds(l.bolt(id));
      l.verbs.craning.stop();
      l.go(id);
      l.step(1);
      const now = l.seen(l.verbs.point(id)!);
      assert.ok(Math.hypot(now.x - l.browser.x, now.y - l.browser.y) < 25, `${id} stays under a cursor that waits`);
      const [yaw, { x, y }] = [rig.yaw, l.seen(l.verbs.point(`${id}+0.17`)!)];
      l.browser.down();
      l.frame();
      l.moveTo(x, y, 0.4);
      l.until(() => l.turn(id) === 0, 2);
      assert.equal(l.turn(id), 0, id);
      assert.ok(Math.abs(rig.yaw - yaw) < 0.5, `the picture swings by ${rig.yaw - yaw}`);
      l.browser.up();
      l.until(() => !l.work.busy, 2);
    }
  });
});
