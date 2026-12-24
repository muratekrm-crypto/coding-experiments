/** Leaning on an alternator that is still bolted down: iron answers where it is held, for the ear and for the eye. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Quaternion } from 'three';
import { TIP } from '../../src/hands/holds.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 ? `no packs: ${missing.join(', ')}` : false;
const FRAME = 1 / 60;

describe('a held alternator says what holds it', { skip }, () => {
  for (const holding of [['alt_arm', 'alt_pivot'], ['alt_pivot'], ['alt_arm']]) {
    test(`held by ${holding.join(' and ')}`, async () => {
      const r = await rig();
      for (const id of ['alt_arm', 'alt_pivot']) r.machine.turn(id, holding.includes(id) ? 1 : 0.45);
      r.hands.recall();
      r.step(0.4);
      const { work, belting: { alternator }, bay } = r.hands;
      const both = ['alt_arm', 'alt_pivot'].map((id) => r.bolt(id));
      /** Crumbs that fall, by the bolt they fall from. */
      const crumbs: Record<string, number> = { alt_arm: 0, alt_pivot: 0 };
      const fall = work.crumbs.bind(work);
      work.crumbs = (at, count, coarse, out) => {
        assert.ok(out !== undefined && out !== null, 'towards whoever looks');
        assert.ok(coarse !== undefined && coarse > 1.5, 'as coarse as somebody sees who hears nothing');
        const from = both.find((bolt) => bolt.ring(0).distanceTo(at) < 1e-6);
        if (from !== undefined) crumbs[from.spot.id]! += count;
        fall(at, count, coarse, out);
      };
      // Seen from the alternator, which turns by a hair, on an engine that nods.
      const heads = () => both.map(({ part: { object } }) => alternator.object.getWorldQuaternion(new Quaternion()).invert().multiply(object.quaternion));
      const start = heads();
      const turned = () => heads().map((head, i) => [both[i]!.spot.id, (head.angleTo(start[i]!) * 180) / Math.PI] as const);
      /** Two places on the alternator, at either bolt, in the space of the engine. */
      const spots = both.map((bolt) => r.hands.belting.from(bolt).add(bay.pivot).sub(alternator.object.position).applyQuaternion(alternator.object.quaternion.clone().invert()));
      const places = () => spots.map((at) => at.clone().applyQuaternion(alternator.object.quaternion).add(alternator.object.position));
      const before = places();

      const at = r.seen(r.hands.point('alternator')!);
      r.moveTo(at.x, at.y, 0.4);
      r.step(0.4);
      const from = r.sounds.length;
      r.browser.down();
      r.step(0.3);
      const most = { alt_arm: 0, alt_pivot: 0 };
      const loads: Record<string, number[]> = { alt_arm: [], alt_pivot: [] };
      const [x, y] = [r.browser.x, r.browser.y];
      const far = [0, 0];
      const lost = () => work.notes.some(({ what }) => what === 'slipped');
      let t = 0;
      for (; t < 1.6 && !lost(); t += FRAME) {
        r.move(x + Math.min(1, t / 0.7) * 100, y);
        r.frame();
        for (const [id, degrees] of turned()) most[id as 'alt_arm'] = Math.max(most[id as 'alt_arm'], degrees);
        if (!lost()) places().forEach((at, i) => { far[i] = Math.max(far[i]!, at.distanceTo(before[i]!) * 1000); });
      }
      for (const { event, args } of r.sounds.slice(from)) {
        if (event !== 'bolt.creak') continue;
        loads[args[1] === 17 ? 'alt_pivot' : 'alt_arm']!.push(args[0] as number);
      }

      // Whoever goes on hanging on it slips off, and sees it swing about what holds it, with nothing in front of it.
      assert.ok(t > 0.7 && t < 1.5, `it takes ${t} s until the hand has had enough`);
      const swings: number[] = [];
      for (let i = 0; i < 24; i++) {
        r.frame();
        swings.push(alternator.rock.value);
      }
      assert.ok(work.limb.carried.at.distanceTo(alternator.middle) > 0.1, 'the hand is beside it');
      assert.ok(Math.max(...swings) > 0 && Math.min(...swings) < 0, `from one side to the other: ${swings.map((one) => one.toFixed(2)).join(' ')}`);
      r.step(1);
      assert.ok(work.limb.carried.left < 0.01 && work.notes.filter(({ what }) => what === 'slipped').length === 1, 'and it takes hold again, and waits for another pull');
      r.browser.up();
      // And then the hand goes to what holds it, one after the other, without anybody asking for it.
      const fingers = Object.fromEntries(both.map(({ spot: { id } }) => [id, 1]));
      let turns = 0;
      for (let i = 0; i < 2.6 / FRAME; i++) {
        r.frame();
        for (const bolt of both) if (work.limb.to === `job find ${bolt.spot.id}`) fingers[bolt.spot.id] = Math.min(fingers[bolt.spot.id]!, TIP.clone().applyQuaternion(work.limb.carried.turned).add(work.limb.carried.at).distanceTo(bolt.ring(0)));
        turns = Math.max(turns, ...turned().map(([, degrees]) => degrees));
      }
      assert.deepEqual(work.notes.filter(({ what }) => what === 'found').map(({ on }) => on), holding, 'the upper one first, and none that is loose');
      for (const id of holding) assert.ok(fingers[id]! < 0.02, `a finger on ${id}: ${fingers[id]}`);
      assert.ok(turns > 3 && turns < 12, `and its head gives a little: ${turns}`);

      for (const id of ['alt_arm', 'alt_pivot'] as const) {
        const heard = loads[id]!;
        if (!holding.includes(id)) {
          assert.equal(heard.length, 0, `${id} is loose and has nothing to say`);
          assert.equal(crumbs[id], 0);
          assert.ok(most[id] < 0.2, `its head turns by ${most[id]}`);
          continue;
        }
        assert.ok(heard.length > 30 && heard.at(-1)! > 0.8 && heard[0]! < 0.3, `${id} creaks, and more with the pull: ${heard[0]} to ${heard.at(-1)}`);
        for (let i = 1; i < heard.length; i++) assert.ok(heard[i]! >= heard[i - 1]! - 1e-6);
        assert.ok(crumbs[id]! >= (id === 'alt_pivot' ? 40 : 20) && crumbs[id]! < 110, `${crumbs[id]} crumbs from ${id}`);
        assert.ok(most[id] > 3 && most[id] < 10, `the head of ${id} gives by ${most[id]} degrees`);
      }
      if (holding.length === 2) assert.ok(crumbs['alt_pivot']! > crumbs['alt_arm']! * 1.5, 'the one that has rusted in most of all');
      assert.ok(turned().every(([, degrees]) => degrees < 0.1), 'and afterwards all of it is as it was');
      assert.ok(places().every((at, i) => at.distanceTo(before[i]!) < 1e-4));
      assert.equal(work.notes.filter(({ what }) => what === 'refused').length, 1);

      const [arm, pivot] = far as [number, number];
      if (holding.length === 2) assert.ok(arm < 1.2 && pivot < 0.8, `hardly anything: ${arm} and ${pivot} mm`);
      else if (holding[0] === 'alt_pivot') assert.ok(arm > 5 && arm < 20 && pivot < 0.05, `its top moves and its foot doesn't: ${arm} and ${pivot} mm`);
      else assert.ok(pivot > 5 && pivot < 20 && arm < 0.05, `its foot moves and its top doesn't: ${arm} and ${pivot} mm`);
    });
  }
});
