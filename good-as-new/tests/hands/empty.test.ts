/** Over a hole whose bolt is out the pull says what is meant as well: up means looser, and that brings nothing back. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 ? `no packs: ${missing.join(', ')}` : false;

/** A bench with these bolts in the dish, and what happens to one of them from now on. */
async function without(...ids: string[]) {
  const r = await rig();
  for (const id of ids) r.machine.turn(id, 0);
  r.hands.recall();
  r.step(0.3);
  const said = (id: string) => r.hands.work.notes.filter(({ on }) => on === id).map(({ what }) => what);
  const times = (what: string, id: string) => said(id).filter((one) => one === what).length;
  return { r, me: person(r), times };
}

describe('over an empty hole', { skip }, () => {
  for (const id of ['alt_arm', 'alt_pivot', 'radiator_bolt_2']) {
    for (const [name, waits, seconds] of [
      ['at once', 0, 0.3], ['while its bolt is on the way', 0.35, 0.3], ['with its bolt held over the hole', 1.6, 0.3], ['so slowly that it is going in already', 1.6, 1.2],
    ] as const) {
      test(`${id}, ${name}: a pull that undoes brings nothing, and the ring ticks once on the bare hole`, async () => {
        const { r, me, times } = await without(id);
        me.go(id, 0.3);
        r.step(waits);
        const [from, knocks] = [r.sounds.length, () => r.sounds.slice(from).filter(({ event }) => event === 'knock').length];
        r.browser.down();
        r.frame();
        me.go(`${id}+0.09`, seconds);
        r.step(0.2);
        r.browser.up();
        r.step(2);
        assert.equal(r.bolt(id).where, 'loose', 'it lies in the dish');
        assert.ok(r.bolt(id).at.distanceTo(r.hands.point('dish')!) < 0.09, 'really in the dish');
        assert.equal(r.machine.bolt(id).turn, 0);
        assert.equal(times('seated', id), 0);
        assert.equal(times('empty', id), 1);
        assert.ok(knocks() >= 1);
        assert.ok(!r.hands.work.busy);
      });
    }

    test(`${id}: a press alone, or a pull that does up, brings its bolt as ever`, async () => {
      for (const metres of [0, 0.06]) for (const waits of [0, 1.6]) {
        const { r, me, times } = await without(id);
        me.go(id, 0.3);
        r.step(waits);
        r.browser.down();
        r.frame();
        if (metres > 0) me.go(`${id}-${metres}`, 0.3);
        r.step(1.8);
        r.browser.up();
        r.step(0.5);
        assert.equal(r.bolt(id).where, 'hole', `${metres} ${waits}`);
        assert.ok(r.machine.bolt(id).turn > 0.4);
        assert.equal(times('empty', id), 0);
      }
    });
  }

  test('the first clear pull counts: down and then back over the hole still brings the bolt', async () => {
    for (const waits of [0, 1.6]) {
      const { r, me, times } = await without('alt_arm');
      me.go('alt_arm', 0.3);
      r.step(waits);
      r.browser.down();
      r.frame();
      me.go('alt_arm-0.05', 0.15);
      me.go('alt_arm+0.05', 0.2);
      r.browser.up();
      r.step(2);
      assert.equal(r.bolt('alt_arm').where, 'hole', `after ${waits} s`);
      assert.equal(times('empty', 'alt_arm'), 0);
    }
  });

  test('one that this press has run in comes out again when the pull goes on upwards', async () => {
    for (const id of ['radiator_bolt_1', 'alt_arm'] as const) {
      const { r, me, times } = await without(id);
      me.go(id, 0.3);
      r.browser.down();
      me.until(() => r.bolt(id).where === 'hole', 3);
      r.step(0.3);
      me.go(`${id}+0.1`, 0.4);
      r.step(0.8);
      r.browser.up();
      r.step(1.5);
      assert.equal(times('seated', id), 1, id);
      // The belt pulls at the alternator, so that one keeps its last threads until somebody pulls once more.
      if (id === 'alt_arm') assert.ok(r.bolt(id).hangs, r.bolt(id).where);
      else assert.equal(r.bolt(id).where, 'loose');
    }
  });

  test('carrying a bolt from the dish up to its hole is the way back, and no pull', async () => {
    const { r } = await without('alt_arm');
    const at = r.seen(r.bolt('alt_arm').at);
    r.moveTo(at.x, at.y, 0.3);
    r.browser.down();
    r.frame();
    const to = r.seen(r.hands.point('alt_arm')!);
    r.moveTo(to.x, to.y, 0.5);
    r.step(2);
    r.browser.up();
    r.step(0.4);
    assert.equal(r.bolt('alt_arm').where, 'hole');
  });

  test('a line that undoes ticks on it and goes on, whether it passes over or begins there', async () => {
    for (const order of [['radiator_bolt_2', 'shield_screw_1', 'housing_bolt_1'], ['shield_screw_1', 'radiator_bolt_2', 'housing_bolt_1']]) {
      const { r, me, times } = await without('shield_screw_1');
      r.hands.practice = 5;
      me.line(order);
      r.step(1);
      assert.equal(r.bolt('shield_screw_1').where, 'loose');
      assert.equal(times('empty', 'shield_screw_1'), 1, order.join());
      for (const id of ['radiator_bolt_2', 'housing_bolt_1']) assert.equal(r.machine.bolt(id).turn, 0, `${order.join()}: ${id}`);
    }
  });
});
