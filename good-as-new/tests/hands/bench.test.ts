/** The whole bench, done by three kinds of mouse. Everything here is measured, not looked at. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Vector3 } from 'three';
import { crackLead } from '../../src/audio/foley.ts';
import type { WayName } from '../../src/hands/ways.ts';
import { clash } from './clearance.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;
const FRAME = 1 / 60;
const ORDER = ['radiator_bolt_2', 'shield_screw_1', 'housing_bolt_1', 'alt_arm', 'alt_pivot', 'radiator_bolt_1'] as const;

type Rig = Awaited<ReturnType<typeof rig>>;

const all = (r: Rig) => r.hands.work.bolts;
const first = (r: Rig, what: string, on?: string) => r.hands.work.notes.find((note) => note.what === what && (on === undefined || note.on === on))?.t;

describe('two ways over the same six bolts', { skip }, () => {
  for (const way of ['pull', 'turn'] as WayName[]) {
    test(`${way}: all six undone, and done up again until they are right`, async () => {
      const r = await rig(way);
      const me = person(r);
      const from = r.time;
      for (const { spot: { id } } of all(r)) {
        me.undo(id);
        r.step(0.35);
        assert.ok(r.machine.bolt(id).turn <= 0.45, `${id} is still tight`);
      }
      const undone = (r.time - from) / 6 - 0.35;
      assert.ok(undone < 1.8, `${undone} s for each`);
      for (const { spot: { id } } of all(r)) {
        me.doUp(id);
        const { turn, stripped } = r.machine.bolt(id);
        assert.ok(turn > 0.8 && turn < 1.2 && !stripped, `${id}: ${turn}`);
      }
    });
  }

  test('going round: a press beside the middle turns it no other way', async () => {
    for (const [x, y] of [[-14, 0], [14, 0], [0, -14], [0, 14]] as const) for (const id of ['shield_screw_1', 'housing_bolt_1']) {
      const r = await rig('turn');
      const me = person(r);
      r.machine.turn(id, 0.55);
      r.bolt(id).thread.turn = 0.55;
      const start = r.hands.work.gripOn(r.bolt(id)).arc[1] - 10;
      me.go(id, 0.35);
      me.by(x, y, 0.05);
      r.browser.down();
      r.step(0.5);
      me.go(`${id}@${start}`, 0.12);
      me.round(id, start, start - 45, 0.6, () => r.bolt(id).thread.load < -0.92);
      r.step(0.2);
      r.browser.up();
      r.step(0.15);
      const { turn } = r.machine.bolt(id);
      assert.ok(turn > 0.8 && turn < 1.2, `${id}, ${x} ${y} beside: ${turn}`);
    }
  });

  test('too little stays loose, one long pull gets it tight, and hanging on it after that strips it', async () => {
    const r = await rig('pull');
    const me = person(r);
    me.undo('housing_bolt_1');
    r.step(0.4);
    me.doUp('housing_bolt_1', 0.02);
    assert.ok(r.machine.bolt('housing_bolt_1').turn < 0.7);
    me.doUp('housing_bolt_1', 0.16, 1.4);
    const { turn, stripped } = r.machine.bolt('housing_bolt_1');
    assert.ok(!stripped && turn > 0.95 && turn < 1.2, `${turn}`);
    r.step(0.4);
    me.doUp('housing_bolt_1', 0.16, 3.2);
    assert.ok(r.machine.bolt('housing_bolt_1').stripped, `${r.machine.bolt('housing_bolt_1').turn}`);
  });

  test('who pulls before the bolt is in gets it tight, and not too tight', async () => {
    const r = await rig('pull');
    const me = person(r);
    me.undo('housing_bolt_1');
    r.step(0.6);
    me.go('housing_bolt_1', 0.3);
    r.browser.down();
    r.frame();
    me.go('housing_bolt_1-0.2', 0.3);
    r.step(1.6);
    r.browser.up();
    r.step(0.2);
    const { turn } = r.machine.bolt('housing_bolt_1');
    assert.ok(turn > 0.9 && turn < 1.1, `${turn}`);
  });
});

describe('the feel, to the frame', { skip }, () => {
  test('the hand moves in the frame of the input', async () => {
    const r = await rig('pull');
    person(r).go('housing_bolt_1', 0.3);
    r.step(0.5);
    const before = r.hands.work.measure().ring;
    r.frame();
    const idle = Math.hypot(...r.hands.work.measure().ring.map((x, i) => x - before[i]!));
    const still = r.hands.work.measure().ring;
    r.browser.down();
    r.frame();
    const moved = Math.hypot(...r.hands.work.measure().ring.map((x, i) => x - still[i]!));
    assert.ok(moved > 0.001 && moved > idle * 10, `${moved * 1000} mm against ${idle * 1000} mm`);
  });

  test('the crack is heard so long before the jump as it takes to break', async () => {
    const r = await rig('pull');
    person(r).undo('housing_bolt_1');
    r.step(1);
    const crack = r.sounds.find(({ event }) => event === 'bolt.crack')!;
    const jump = first(r, 'jump')! - first(r, 'crack')!;
    assert.ok(Math.abs(jump - crackLead(1)) <= FRAME * 1.5, `${jump} for ${crackLead(1)}`);
    // And everything in the order one feels it.
    const order = ['contact', 'load', 'crack', 'jump', 'rise', 'out', 'toss', 'rings'].map((what) => first(r, what)!);
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    const ring = r.sounds.find(({ event }) => event === 'bolt.tray')!;
    const heard = first(r, 'rings')! - first(r, 'crack')!;
    assert.ok(Math.abs(ring.t - crack.t - heard) < FRAME * 0.5);
  });

  test('nothing starts or stops like a machine', async () => {
    const r = await rig('pull');
    const me = person(r);
    const { limbs } = r.hands.work;
    const hands = [limbs.left, limbs.right].map((limb) => ({ limb, last: limb.seen.wrist, pace: new Vector3() }));
    let worst = 0;
    r.each.push(() => {
      // A crack is meant to be sudden.
      const cracked = r.hands.work.notes.some(({ t, what }) => (what === 'jump' || what === 'strip') && Math.abs(r.hands.work.time - t) < 0.1);
      for (const hand of hands) {
        const now = hand.limb.seen.wrist;
        const pace = now.clone().sub(hand.last).divideScalar(FRAME);
        if (!cracked) worst = Math.max(worst, pace.distanceTo(hand.pace) / FRAME);
        Object.assign(hand, { last: now, pace });
      }
    });
    for (const { spot: { id } } of all(r)) me.undo(id);
    assert.ok(worst < 400, `${worst} m/s²`);
  });

  test('it gets quicker with practice', async () => {
    const seconds = async (done: number) => {
      const r = await rig('pull', done);
      return person(r).line(ORDER).done;
    };
    const [young, old] = [await seconds(2), await seconds(50)];
    assert.ok(old < young * 0.85, `${young} ${old}`);
  });

  test('letting go at any moment leaves a hand that is free again', async () => {
    const r = await rig('pull');
    const me = person(r);
    for (let held = 1; held <= 40; held += 3) {
      me.go('housing_bolt_1', 0.1);
      r.browser.down();
      const { x, y } = r.seen(r.hands.point('housing_bolt_1+0.1')!);
      r.moveTo(x, y, held * FRAME);
      r.browser.up();
      r.step(1.3);
      assert.equal(r.hands.work.busy, false, `after ${held} frames`);
      const { where, thread } = r.bolt('housing_bolt_1');
      assert.ok(where === 'hole' || where === 'loose', where);
      if (where === 'hole') assert.ok(Math.abs(thread.turn - r.machine.bolt('housing_bolt_1').turn) < 1e-6);
    }
  });
});

describe('metal stays metal', { skip }, () => {
  test('neither hand nor spanner is in it while the ring is on a bolt', async () => {
    const r = await rig('pull');
    const me = person(r);
    for (const { spot: { id } } of all(r)) {
      me.go(id, 0.3);
      r.step(0.4);
      const { hand, spanner } = clash(r);
      assert.deepEqual([hand, spanner], [0, 0], `over ${id}`);
      r.browser.down();
      r.frame();
      me.go(`${id}+0.05`, 0.2);
      const on = clash(r);
      assert.deepEqual([on.hand, on.spanner], [0, 0], `on ${id}`);
      r.browser.up();
      r.step(0.3);
    }
  });
});

describe('belt and alternator', { skip }, () => {
  const loosen = (r: Rig) => {
    const me = person(r);
    for (const id of ['alt_arm', 'alt_pivot']) {
      me.undo(id);
      r.step(0.3);
    }
    return me;
  };

  test('too loose, right and too tight, all by leaning on it', async () => {
    const r = await rig('pull');
    assert.ok(Math.abs(r.machine.give() - 10) < 1.5);
    const me = person(r);
    me.drag('alternator', 80, 0);
    assert.ok(Math.abs(r.machine.give() - 10) < 1.5, 'It moved although it was bolted down');
    loosen(r);
    const pull = (pixels: number) => {
      me.drag('alternator', -200, 0);
      assert.ok(r.machine.give() > 40);
      me.drag('alternator', pixels, 0);
      return r.machine.give();
    };
    const [little, right, much] = [pull(45), pull(75), pull(150)];
    assert.ok(little > 14, `${little}`);
    assert.ok(right > 8 && right < 13, `${right}`);
    assert.ok(much < 6.5, `${much}`);
    // And it stays when the bolts are done up again.
    pull(75);
    for (const id of ['alt_arm', 'alt_pivot']) me.doUp(id, 0.056);
    assert.ok(r.machine.give() > 8 && r.machine.give() < 13, `${r.machine.give()}`);
  });

  test('it comes off, lies on the cloth, and goes back', async () => {
    const r = await rig('pull');
    const me = loosen(r);
    const { belting } = r.hands;
    me.drag('alternator', -200, 0);
    me.drag('belt', 60, -70);
    assert.equal(r.machine.part('belt').fitted, false);
    for (const id of ['alt_arm', 'alt_pivot']) {
      me.undo(id);
      r.step(1);
      assert.equal(r.bolt(id).where, 'loose');
    }
    me.go('alternator', 0.35);
    r.step(0.15);
    r.browser.down();
    r.step(0.25);
    for (const x of [70, -70, 70, -70]) me.by(x, 0, 0.14);
    me.go('cloth', 0.5);
    r.browser.up();
    r.step(1);
    assert.equal(belting.alternator.place, 'cloth');
    assert.equal(r.machine.part('alternator').fitted, false);

    me.go('cloth', 0.3);
    r.browser.down();
    r.step(0.3);
    me.go('bracket', 0.6);
    r.step(0.8);
    r.browser.up();
    r.step(0.5);
    assert.equal(belting.alternator.place, 'on');
    assert.equal(r.machine.part('alternator').fitted, true);
    for (const id of ['alt_arm', 'alt_pivot']) me.doUp(id, 0.02);
    me.go('belt', 0.3);
    r.browser.down();
    r.step(0.3);
    me.go('pulley', 0.5);
    r.step(0.3);
    r.browser.up();
    r.step(0.3);
    assert.equal(r.machine.part('belt').fitted, true);
  });

  test('the belt has it as long as it is on', async () => {
    const r = await rig('pull');
    const me = loosen(r);
    // One pull more lets each hang by its last threads, and only the next one has it out.
    for (const id of ['alt_arm', 'alt_pivot']) {
      for (const where of ['hole', 'loose']) {
        me.undo(id);
        r.step(1);
        assert.equal(r.bolt(id).where, where, id);
      }
    }
    me.go('alternator', 0.35);
    r.browser.down();
    r.step(0.3);
    for (const x of [70, -70, 70, -70, 70]) me.by(x, 0, 0.14);
    r.browser.up();
    r.step(0.5);
    assert.equal(r.hands.belting.alternator.place, 'on');
    assert.ok(first(r, 'refused', 'alternator') !== undefined);
  });
});
