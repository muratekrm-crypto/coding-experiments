/** Leaning on an alternator that is still bolted down: iron answers where it is held, for the ear and for the eye. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Quaternion } from 'three';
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
      work.crumbs = (at, count, coarse) => {
        assert.ok(coarse !== undefined && coarse > 1.5, 'as coarse as somebody sees who hears nothing');
        const from = both.find((bolt) => bolt.ring(0).distanceTo(at) < 1e-6);
        if (from !== undefined) crumbs[from.spot.id]! += count;
        fall(at, count, coarse);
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
      for (let t = 0; t < 1.2; t += FRAME) {
        r.move(x + Math.min(1, t / 0.7) * 100, y);
        r.frame();
        for (const [id, degrees] of turned()) most[id as 'alt_arm'] = Math.max(most[id as 'alt_arm'], degrees);
      }
      const moved = places().map((at, i) => at.distanceTo(before[i]!) * 1000);
      for (const { event, args } of r.sounds.slice(from)) {
        if (event !== 'bolt.creak') continue;
        loads[args[1] === 17 ? 'alt_pivot' : 'alt_arm']!.push(args[0] as number);
      }
      r.browser.up();
      r.step(1.5);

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
        assert.ok(crumbs[id]! >= (id === 'alt_pivot' ? 10 : 4) && crumbs[id]! < 40, `${crumbs[id]} crumbs from ${id}`);
        assert.ok(most[id] > 1 && most[id] < 4.5, `the head of ${id} gives by ${most[id]} degrees`);
      }
      if (holding.length === 2) assert.ok(crumbs['alt_pivot']! > crumbs['alt_arm']! * 1.5, 'the one that has rusted in most of all');
      assert.ok(turned().every(([, degrees]) => degrees < 0.1), 'and afterwards all of it is as it was');
      assert.ok(places().every((at, i) => at.distanceTo(before[i]!) < 1e-4));
      assert.equal(work.notes.filter(({ what }) => what === 'refused').length, 1);

      const [arm, pivot] = moved as [number, number];
      if (holding.length === 2) assert.ok(arm < 0.5 && pivot < 0.5, `hardly anything: ${arm} and ${pivot} mm`);
      else if (holding[0] === 'alt_pivot') assert.ok(arm > 1.5 && pivot < 0.05, `its top moves and its foot doesn't: ${arm} and ${pivot} mm`);
      else assert.ok(pivot > 1.5 && arm < 0.05, `its foot moves and its top doesn't: ${arm} and ${pivot} mm`);
    });
  }
});
