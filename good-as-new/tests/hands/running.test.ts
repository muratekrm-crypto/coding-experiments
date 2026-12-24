/** Hands and a running engine: what one pulls at is what one hears, and nothing one presses stays silent. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Ray, Vector3 } from 'three';
import { TURN } from '../../src/hands/feel.ts';
import { CarMachine } from '../../src/hands/machine.ts';
import { signals, runFor } from '../../src/sim/index.ts';
import { CAR, contentFor, newGame } from '../../src/world/scenes/onebolt/car.ts';
import { Listener } from '../../src/world/scenes/onebolt/listener.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;
const FRAME = 1 / 60;

/** The car of the one-bolt build, and its engine lives as long as the hands do. */
async function shop() {
  const game = newGame(0);
  const machine = new CarMachine(game, CAR);
  const r = await rig('pull', 0, machine);
  r.hands.recall();
  const ear = new Listener();
  const heard = () => signals(runFor(game.state.cars[CAR]!, contentFor(0)));
  const loud = (kind: string) => Math.max(0, ...heard().noises.filter((one) => one.kind === kind && one.at === 'belt').map((one) => one.loud));
  let was = NaN;
  r.each.push(() => {
    game.tick(FRAME);
    ear.hear(FRAME, heard());
    const { adjust } = machine.part('alternator');
    if (Math.abs(adjust - was) > 1e-6) ear.touch();
    was = adjust;
  });
  const start = () => {
    game.dispatch({ type: 'car.controls', car: CAR, by: 'you', set: { lights: true } });
    game.dispatch({ type: 'car.wish', car: CAR, by: 'you', wish: 'start' });
    r.step(4);
  };
  const lines = () => game.state.cars[CAR]!.log.length;
  return { r, me: person(r), game, machine, ear, loud, start, lines };
}

describe('with the engine running', { skip }, () => {
  test('a slow pull on the alternator goes from squeal to quiet to whine, while one pulls', async () => {
    const { r, me, game, ear, loud, start, lines } = await shop();
    for (const id of ['alt_arm', 'alt_pivot']) me.undo(id);
    r.step(0.5);
    start();
    assert.ok(loud('squeal') > 0.2, `it squeals: ${loud('squeal')}`);
    assert.equal(ear.verdict, 'squeals');
    me.go('alternator', 0.4);
    r.step(0.15);
    r.browser.down();
    r.step(0.3);
    const [before, clock] = [lines(), game.state.clock.minute];
    const [from, order] = [r.browser.x, [] as string[]];
    let late = 0;
    for (let t = 0; t < 7; t += FRAME) {
      r.move(from + (t / 7) * 130, r.browser.y);
      r.frame();
      // The engine breathes, and the whine with it: whoever has heard one goes on hearing it until it is half as loud.
      const now = loud('squeal') > 0.05 ? 'squeal' : loud('whine') > (order.at(-1) === 'whine' ? 0.01 : 0.02) ? 'whine' : 'quiet';
      if (order.at(-1) !== now) order.push(now);
      const behind = Math.abs(r.hands.belting.adjust - r.machine.part('alternator').adjust);
      late = behind > 0.021 ? late + FRAME : 0;
      assert.ok(late < 0.1, `the rules are ${late} s behind`);
    }
    assert.deepEqual(order, ['squeal', 'quiet', 'whine']);
    assert.equal(lines(), before, 'nothing of it is written down');
    assert.ok(game.state.clock.minute - clock < 0.2, 'nor does it take minutes');
    r.browser.up();
    r.step(0.2);
    assert.equal(lines(), before + 1);
  });

  test('whoever makes it quiet under his hands is believed after two and a half seconds', async () => {
    const { r, me, ear, start } = await shop();
    for (const id of ['alt_arm', 'alt_pivot']) me.undo(id);
    r.step(0.5);
    start();
    me.go('alternator', 0.4);
    r.step(0.15);
    r.browser.down();
    r.step(0.3);
    me.by(44, 0, 1);
    r.step(1.5);
    assert.equal(ear.verdict, 'squeals');
    r.step(2);
    assert.equal(ear.verdict, 'eased');
    me.by(60, 0, 0.5);
    r.step(1.5);
    assert.equal(ear.verdict, 'whines');
    r.browser.up();
  });

  test('with its upper bolt out it is right for as long as a hand holds it, and one run in by hand keeps it and still lets it move', async () => {
    const { r, me, game, machine, ear, loud, start } = await shop();
    const kind = () => (loud('squeal') > 0.05 ? 'squeal' : loud('whine') > 0.02 ? 'whine' : 'quiet');
    const { live } = game.state.cars[CAR]!;
    me.undo('alt_pivot');
    me.undo('alt_arm');
    start();
    /** As far as somebody pulls who has seen that it gives. */
    const away = () => {
      me.go('alt_arm', 0.35);
      r.browser.down();
      r.frame();
      me.go('alt_arm+0.15', 0.45);
      r.step(0.3);
      r.browser.up();
      r.step(0.6);
    };
    // The belt pulls at it, so it doesn't jump out at somebody who wants it a little looser still: first it runs out to its last threads.
    const bolt = r.bolt('alt_arm');
    const seated = bolt.at.clone();
    away();
    assert.equal(bolt.where, 'hole');
    assert.ok(bolt.hangs);
    const stands = bolt.at.clone().sub(seated).dot(bolt.out());
    assert.ok(stands > 0.003, `one sees that it stands off: ${stands}`);
    assert.equal(machine.bolt('alt_arm').turn, TURN.hangs);
    away();
    assert.equal(r.bolt('alt_arm').where, 'loose');
    assert.equal(kind(), 'squeal');
    /** Slowly outwards by so many pixels, and what one hears on the way. */
    const pull = (pixels: number, seconds: number) => {
      me.go('alternator', 0.4);
      r.step(0.15);
      r.browser.down();
      r.step(0.3);
      const [from, order] = [r.browser.x, [] as string[]];
      for (let t = 0; t < seconds; t += FRAME) {
        r.move(from + (t / seconds) * pixels, r.browser.y);
        r.frame();
        if (order.at(-1) !== kind()) order.push(kind());
      }
      return order;
    };
    assert.deepEqual(pull(140, 7), ['squeal', 'quiet', 'whine']);
    assert.equal(live.hand, 'alternator');
    r.browser.up();
    r.step(1);
    assert.equal(live.hand, undefined);
    assert.equal(kind(), 'squeal', 'let go of it falls back');
    assert.ok(machine.part('alternator').adjust < 0.05);

    // Fetched by hovering, and run in by a gentle pull that does up and goes on for much longer than that takes.
    const { x, y } = r.seen(r.hands.point('alt_arm')!);
    r.moveTo(x, y, 0.4);
    r.step(1);
    r.browser.down();
    me.by(10, 60, 1.2);
    r.step(0.5);
    r.browser.up();
    r.step(0.4);
    const snug = machine.bolt('alt_arm').turn;
    assert.ok(snug >= 0.2 && snug <= 0.5, `${snug}`);
    assert.deepEqual(pull(75, 4), ['squeal', 'quiet']);
    const set = r.hands.belting.adjust;
    r.browser.up();
    r.step(1);
    assert.equal(kind(), 'quiet', 'it stays where one leaves it');
    assert.ok(Math.abs(machine.part('alternator').adjust - set * 0.97) < 0.01);

    for (const id of ['alt_arm', 'alt_pivot']) {
      me.doUp(id);
      assert.ok(machine.bolt(id).turn > 0.8 && machine.bolt(id).turn < 1.2, `${id} ${machine.bolt(id).turn}`);
    }
    r.step(2.6);
    assert.equal(kind(), 'quiet');
    assert.equal(ear.verdict, 'eased');
  });

  test('nobody holds it any more in a game that is opened', async () => {
    const { r, me, game, machine } = await shop();
    me.undo('alt_pivot');
    me.undo('alt_arm');
    me.go('alternator', 0.4);
    r.browser.down();
    r.step(0.4);
    me.by(60, 0, 0.4);
    assert.equal(machine.hand, 'alternator');
    r.hands.recall();
    assert.equal(machine.hand, null);
    assert.ok(!game.save().includes('"hand"'));
    r.browser.up();
    r.step(0.3);
    assert.equal(machine.hand, null);
    // Walking away with it does the same.
    me.go('alternator', 0.4);
    r.browser.down();
    r.step(0.4);
    me.by(60, 0, 0.4);
    assert.equal(machine.hand, 'alternator');
    r.player.leave();
    r.step(0.05);
    assert.equal(machine.hand, null);
  });

  test('an alternator that has fallen back stays there when its bolt goes in again', async () => {
    const { r, me, machine } = await shop();
    for (const id of ['alt_arm', 'alt_pivot']) me.undo(id);
    me.drag('alternator', 80, 0);
    const pulled = machine.part('alternator').adjust;
    assert.ok(pulled > 0.8, `${pulled}`);
    r.step(1);
    assert.equal(machine.part('alternator').adjust, pulled, 'two loose bolts hold it');
    machine.turn('alt_arm', 0);
    const bolt = r.bolt('alt_arm');
    bolt.recall(0, false, r.hands.work.dish, r.hands.bay.dish.position.clone().sub(r.hands.bay.dish.position).setY(0.03));
    r.step(0.5);
    assert.ok(machine.part('alternator').adjust < 0.05, `${machine.part('alternator').adjust}`);
    me.doUp('alt_arm');
    me.doUp('alt_pivot');
    assert.ok(machine.part('alternator').adjust < 0.05 && r.hands.belting.tension === 0);
  });
});

test('nobody gets a finger between the blades of a fan that goes round, however they stand just then', { skip }, async () => {
  const { r } = await shop();
  const { bay } = r.hands;
  const { eye } = r.player.rig;
  const fan = [...bay.turning].find(([name]) => /fan/.test(name))![1];
  const middle = fan.getWorldPosition(new Vector3());
  let hits = 0;
  for (let i = 0; i < 40; i++) {
    const [angle, far] = [i * 2.4, 0.14 * Math.sqrt((i + 0.5) / 40)];
    const at = middle.clone().add(new Vector3(Math.cos(angle) * far, Math.sin(angle) * far, 0));
    const ray = new Ray(eye.clone(), at.clone().sub(eye).normalize());
    const said = [0, 0.4, 0.9, 1.7].map((turn) => {
      fan.rotation.z = turn;
      fan.updateMatrixWorld(true);
      return r.hands.whirl(ray) !== null;
    });
    assert.equal(new Set(said).size, 1, `${i}: ${said}`);
    // No hose hangs in front of its right half, as one sees it, and above its middle that is fan up to the rim.
    if (at.x < middle.x - 0.01 && at.y > middle.y + 0.02) assert.ok(said[0], `${i}: ${[at.x - middle.x, at.y - middle.y]}`);
    if (said[0]) hits++;
  }
  // The radiator stands in front of its lower half.
  assert.ok(hits > 12, `${hits} of 40`);
  assert.equal(r.hands.whirl(new Ray(eye.clone(), new Vector3(0.5, 0.86, -1.2).sub(eye).normalize())), null, 'and a wing is a wing');
});

test('a press on anything in the bay is answered with a sound', { skip }, async () => {
  const { r } = await shop();
  for (let i = 0; i < 60; i++) {
    const [x, y] = [((i * 0.6180339887) % 1) * 1240 + 20, ((i * 0.7548776662) % 1) * 680 + 20];
    r.moveTo(x, y, 0.2);
    r.step(0.3);
    const before = r.sounds.length;
    const { gestures } = r.player;
    r.browser.down();
    r.frame();
    if (!gestures.busy) r.hands.touch(r.hands.under(r.player.pointer.ray()));
    r.step(1);
    r.browser.up();
    r.step(0.5);
    assert.ok(r.sounds.length > before, `silent at ${Math.round(x)}, ${Math.round(y)}`);
  }
});
