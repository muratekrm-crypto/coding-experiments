/** A pull that goes on over other bolts, and one that doesn't. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;
type Rig = Awaited<ReturnType<typeof rig>>;

const ORDER = ['radiator_bolt_2', 'shield_screw_1', 'housing_bolt_1', 'alt_arm', 'alt_pivot', 'radiator_bolt_1'];
const turn = (r: Rig, id: string) => r.machine.bolt(id).turn;
/** The belt still pulls at the two of the alternator, so loose is as far as they come. */
const isOut = (r: Rig, id: string) => turn(r, id) === (id.startsWith('alt') ? 0.45 : 0);
const set = (r: Rig, id: string, to: number) => {
  r.machine.turn(id, to);
  r.bolt(id).thread.turn = to;
};

describe('a pull that goes on', { skip }, () => {
  for (const [who, done, slow] of [['the third bolt', 2, 1], ['fifty bolts later', 50, 0.62]] as const) {
    test(`${who}: one line takes six out, one runs them down, and the last nip is one's own`, async () => {
      for (const order of [ORDER, ORDER.toReversed()]) {
        const r = await rig('pull', done);
        const me = person(r, slow);
        const out = me.line(order);
        assert.ok(out.done < 5, `${out.done} s`);
        for (const id of order) assert.ok(isOut(r, id), `${id}: ${turn(r, id)}`);
        r.step(0.5);
        me.line(order, 'do up');
        for (const id of order) assert.ok(turn(r, id) > 0.7 && turn(r, id) < 0.85, `${id} is run down to ${turn(r, id)}`);
        for (const id of order) {
          me.doUp(id);
          assert.ok(turn(r, id) > 0.8 && turn(r, id) < 1.2, `${id} ends at ${turn(r, id)}`);
        }
      }
    });
  }

  test('the first pull says what is meant, however tight or tired that bolt is', async () => {
    for (const first of ['radiator_bolt_2', 'housing_bolt_1', 'alt_arm']) for (const tight of [0.6, 0.75, 0.9, 1.05]) for (const sense of ['undo', 'do up'] as const) {
      const r = await rig('pull', 2);
      const [second, third] = ['shield_screw_1', first === 'radiator_bolt_2' ? 'housing_bolt_1' : 'radiator_bolt_2'];
      set(r, first, tight);
      set(r, second!, 0.6);
      person(r).line([first, second!, third!], sense);
      const said = `${first} at ${tight}, ${sense}: ${[first, second!, third!].map((id) => turn(r, id).toFixed(2)).join(' ')}`;
      if (sense === 'undo') assert.ok([first, second!, third!].every((id) => isOut(r, id)), said);
      else assert.ok(turn(r, first) >= Math.max(0.75, tight) && turn(r, first) < 1.25 && turn(r, second!) > 0.75 && turn(r, second!) < 0.85 && turn(r, third!) > 0.9, said);
      assert.ok(r.hands.work.bolts.every(({ thread }) => !thread.stripped), said);
    }
  });

  test('a pull that stays a pull leaves the neighbours alone', async () => {
    // As far as anybody pulls, right over the next one in two cases.
    for (const { spot: { id } } of (await rig()).hands.work.bolts) {
      const r = await rig('pull', 50);
      const me = person(r);
      const before = Object.fromEntries(ORDER.map((one) => [one, turn(r, one)]));
      const others = () => ORDER.filter((one) => one !== id && turn(r, one) !== before[one]);
      me.go(id, 0.35);
      r.browser.down();
      r.frame();
      me.go(`${id}+0.17`, 0.4);
      r.step(1);
      r.browser.up();
      r.step(1);
      assert.ok(isOut(r, id), id);
      assert.deepEqual(others(), [], `with ${id}`);
      me.doUp(id, 0.075);
      assert.ok(turn(r, id) > 0.8, `${id}: ${turn(r, id)}`);
      assert.deepEqual(others(), [], `with ${id}`);
    }
  });

  test('a hand that shoots past the mark when a bolt gives takes nothing with it', async () => {
    // Not from alt_pivot: the next one sits just where the hand ends up, and that is a line.
    for (const id of ORDER.filter((one) => one !== 'alt_pivot')) {
      const r = await rig('pull', 50);
      const me = person(r);
      const before = Object.fromEntries(ORDER.map((one) => [one, turn(r, one)]));
      me.go(id, 0.35);
      r.browser.down();
      r.frame();
      me.go(`${id}+0.26`, 0.25);
      r.step(0.15);
      r.browser.up();
      r.step(2.5);
      assert.ok(turn(r, id) < 0.5, `${id}: ${turn(r, id)}`);
      assert.deepEqual(ORDER.filter((one) => one !== id && turn(r, one) !== before[one]), [], `with ${id}`);
    }
  });

  test('it opens with the third bolt', async () => {
    const r = await rig('pull', 0);
    const me = person(r);
    me.line(['housing_bolt_1', 'shield_screw_1']);
    assert.ok(turn(r, 'shield_screw_1') > 0.9);
    r.hands.practice = 2;
    me.line(['alt_arm', 'shield_screw_1', 'radiator_bolt_2']);
    assert.ok(['alt_arm', 'shield_screw_1', 'radiator_bolt_2'].every((id) => isOut(r, id)));
  });
});
