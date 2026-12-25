/** Two arms in front of one's own nose: what they hide, which of them does what, and where they wait. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Vector3 } from 'three';
import { hidden } from '../../src/bench/cover.ts';
import type { Hidden } from '../../src/bench/cover.ts';
import { Touch, whatIs } from '../../src/hands/touch.ts';
import { clash } from './clearance.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;
type Rig = Awaited<ReturnType<typeof rig>>;

/** Looks at every third frame from now on. */
function watch(r: Rig): Hidden[] {
  const seen: Hidden[] = [];
  let n = 0;
  r.each.push(() => {
    if (n++ % 3 === 0) seen.push(hidden(r.hands, r.camera));
  });
  return seen;
}

const share = (seen: readonly Hidden[], what: (one: Hidden) => boolean) => seen.filter(what).length / seen.length;

describe('two arms', { skip }, () => {
  test('hands and sleeves leave the picture to the car', async () => {
    const r = await rig('pull');
    const me = person(r);
    const seen = watch(r);
    for (const { spot: { id } } of r.hands.work.bolts) {
      me.undo(id);
      r.step(0.35);
    }
    for (const { spot: { id } } of r.hands.work.bolts) me.doUp(id);
    assert.ok(share(seen, (one) => one.share > 0.15) < 0.02, `${share(seen, (one) => one.share > 0.15)}`);
    // But for a frame or two in passing.
    assert.ok(share(seen, (one) => one.share > 0.18) < 0.005, `${Math.max(...seen.map((one) => one.share))}`);
    // Only while something is taken out of it.
    assert.ok(share(seen, ({ tray }) => tray > 0.25) < 0.04, `${share(seen, ({ tray }) => tray > 0.25)}`);
    assert.ok(share(seen, ({ belt }) => belt) < 0.02);
    assert.ok(share(seen, ({ bolts }) => bolts.length > 0) < 0.06, `${share(seen, ({ bolts }) => bolts.length > 0)}`);
  });

  test('a line across the middle changes hands once, and the second one is waiting already', async () => {
    const r = await rig('pull', 2);
    const { work } = r.hands;
    const sides: string[] = [];
    let waited = Infinity;
    r.each.push(() => {
      if (work.task === null || work.limb.side === sides.at(-1)) return;
      if (sides.length > 0) waited = work.limb.carried.left;
      sides.push(work.limb.side);
    });
    person(r).line(['radiator_bolt_2', 'shield_screw_1', 'housing_bolt_1', 'alt_arm', 'alt_pivot', 'radiator_bolt_1']);
    assert.deepEqual(sides, ['left', 'right']);
    assert.ok(waited < 0.03, `${waited} m away from its bolt`);
    const at = (what: string, on: string) => work.notes.find((note) => note.what === what && note.on === on)!.t;
    const pause = at('contact', 'housing_bolt_1') - at('rise', 'shield_screw_1');
    assert.ok(pause > 0 && pause < 0.2, `${pause} s`);
  });

  test('with nothing to do they rest low, at the edges, and small', async () => {
    const r = await rig('pull');
    person(r).go('dish', 0.3);
    r.step(2);
    for (const { side, carried } of Object.values(r.hands.work.limbs)) {
      const { x, y } = carried.at.clone().project(r.camera);
      assert.ok((side === 'right' ? x : -x) > 0.4 && y < -0.4, `${side}: ${x} ${y}`);
    }
    const { share: much, tray, bolts } = hidden(r.hands, r.camera);
    assert.ok(much < 0.05, `${much}`);
    assert.deepEqual([tray, bolts], [0, []]);
  });

  test('an arm comes from its own lower corner or its own side, whatever it does', async () => {
    const r = await rig('pull');
    const me = person(r);
    const { work, bay } = r.hands;
    /** Where it leaves the picture, seen from its own side: 1 is the edge there, or the upper one. */
    const leaves = () => {
      const { wrist, elbow, shoulder } = work.limb.drawn!;
      for (let i = 0; i <= 80; i++) {
        const at = i <= 40 ? wrist.clone().lerp(elbow, i / 40) : elbow.clone().lerp(shoulder, i / 40 - 1);
        const deep = -at.clone().applyMatrix4(r.camera.matrixWorldInverse).z;
        const { x, y } = at.project(r.camera);
        if (deep < 0.03 || Math.abs(x) > 1 || Math.abs(y) > 1) return { x: work.limb.side === 'left' ? -x : x, y };
      }
      return assert.fail('One sees where it ends');
    };
    const right = (what: string, high = 0.25) => {
      const { x, y } = leaves();
      assert.ok(x > 0.5 && y < high, `${what}: ${x.toFixed(2)} ${y.toFixed(2)}`);
    };
    for (const id of [...work.bolts.map(({ spot }) => spot.id), 'alternator', 'belt']) {
      me.go(id, 0.35);
      r.step(0.5);
      right(`over ${id}`);
      r.browser.down();
      r.step(0.4);
      right(`on ${id}`);
      r.browser.up();
      r.step(0.3);
    }
    // Anything else one may put a finger on, as far as an arm can go.
    for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) for (const y of [0.5, 0.1, -0.4]) {
      r.moveTo((x + 1) * 640, (1 - y) * 360, 0.2);
      work.start(new Touch(work, whatIs(bay, r.player.pointer.ray())));
      me.until(() => work.limb.to === 'job touch', 1.5);
      // Past the front panel it reaches in from above, so it comes in over the wing, but never from the ceiling.
      right(`a finger at ${x} ${y}`, 0.6);
      r.step(0.5);
    }
  });

  test('a cursor that wanders over everything never makes a hand jump', async () => {
    const r = await rig('pull');
    const me = person(r);
    const { limbs } = r.hands.work;
    const last = { left: limbs.left.seen.wrist, right: limbs.right.seen.wrist };
    let most = 0;
    r.each.push(() => {
      for (const side of ['left', 'right'] as const) {
        const now = limbs[side].seen.wrist;
        most = Math.max(most, now.distanceTo(last[side]));
        last[side].copy(now);
      }
    });
    const names = ['alternator', 'housing_bolt_1', 'belt', 'alt_arm', 'radiator_bolt_2', 'shield_screw_1', 'alternator', 'radiator_bolt_1', 'housing_bolt_1', 'belt', 'dish'];
    // At all speeds, so that it leaves things while a hand is still being given another tool.
    for (let i = 0; i < 45; i++) {
      me.go(names[(i * 7) % names.length]!, 0.08 + 0.4 * ((i * 0.618) % 1));
      r.step(0.02 + 0.5 * ((i * 0.382) % 1));
    }
    // At the far end of a handle a hand goes further than its ring.
    assert.ok(most < 0.08, `${most} m from one frame to the next`);
  });

  test('a hand that lets go draws back, and the belt takes it along without a jump', async () => {
    const r = await rig('pull');
    const me = person(r);
    const { work } = r.hands;
    for (const id of ['alt_arm', 'alt_pivot']) {
      me.undo(id);
      r.step(0.4);
    }
    const last = work.limbs.right.seen.wrist;
    let most = 0;
    r.each.push(() => {
      const now = work.limbs.right.seen.wrist;
      most = Math.max(most, now.distanceTo(last));
      last.copy(now);
    });
    me.drag('alternator', -200, 0);
    const still = clash(r);
    assert.ok(still.hand + still.part < 150, JSON.stringify(still));
    me.drag('belt', 60, -70);
    assert.ok(!r.machine.part('belt').fitted);
    assert.ok(most < 0.06, `${most} m from one frame to the next`);
  });

  test('the alternator is held by all fingers, hangs in the hand, rolls over on the cloth, and only then is let go', async () => {
    const r = await rig('pull');
    const me = person(r);
    const { work, belting: { alternator } } = r.hands;
    const loosen = () => {
      for (const id of ['alt_arm', 'alt_pivot']) {
        me.undo(id);
        r.step(0.6);
      }
    };
    loosen();
    me.drag('alternator', -200, 0);
    me.drag('belt', 60, -70);
    loosen();
    me.go('alternator', 0.35);
    r.step(0.15);
    const { hand } = work.limb;
    const laid = hand.curl('middle');
    assert.ok(laid < 0.9, 'The hand is laid round it, and no more');
    r.browser.down();
    r.step(0.4);
    assert.ok(hand.curl('middle') > laid + 0.1, 'The hand has not closed');
    for (const x of [70, -70, 70, -70]) me.by(x, 0, 0.14);
    me.go('cloth', 0.5);
    r.browser.up();
    const note = (what: string) => work.notes.findLast((one) => one.what === what && one.on === 'alternator')?.t;
    me.until(() => note('laid') !== undefined, 3);
    const touched = alternator.middle;
    me.until(() => (note('lets go') ?? 0) > note('laid')!, 3);
    const rolled = alternator.middle.distanceTo(touched);
    assert.ok(rolled > 0.012 && rolled < 0.03, `${rolled} m`);
    assert.ok(note('lets go')! - note('laid')! > 0.2);
    // The hand is still on it then, and gone a second later.
    const far = () => work.limb.seen.wrist.distanceTo(alternator.middle);
    assert.ok(far() < 0.18, `${far()}`);
    const lies = alternator.middle;
    me.go('dish', 0.3);
    r.step(1.2);
    assert.ok(far() > 0.25, `${far()}`);
    assert.ok(alternator.middle.distanceTo(lies) < 0.002);
  });
});

test('every bolt lands in the dish, however it is thrown', { skip }, async () => {
  const r = await rig('pull');
  const { work: { bolts }, bay } = r.hands;
  const { Dish, DISH_RADIUS } = await import('../../src/hands/dish.ts');
  for (const bolt of bolts) {
    const { object, long } = bolt.part;
    const from = object.position.clone().addScaledVector(bolt.out(), Math.min(bolt.travel, 0.05));
    const turned = object.quaternion.clone();
    for (let n = 0; n < 24; n++) {
      const dish = new Dish();
      const a = n * 2.39996;
      object.position.copy(from);
      object.quaternion.copy(turned);
      const to = new Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(long > 0.05 ? 0.008 : 0.026).setY(0.012);
      bolt.toss(dish, bay.dish.position, to, 0.075, new Vector3(Math.sin(n * 1.7), 0.3 * Math.cos(n), Math.cos(n * 2.3)).multiplyScalar(long > 0.05 ? 4 : 13));
      for (let i = 0; i < 120; i++) dish.step(1 / 60);
      const out = Math.hypot(bolt.loose.at.x, bolt.loose.at.z);
      assert.ok(out < DISH_RADIUS, `${bolt.spot.id}, throw ${n}: ${out} m from the middle`);
    }
  }
});
