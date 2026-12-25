/** Not everything is a bolt: a clip is slackened with a driver and stays, a cap and a plug are parts that are screwed in themselves. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Vector3 } from 'three';
import { DRIVER, FINGERS, LONG } from '../../src/hands/spanner.ts';
import { arrived, lab } from './lab.ts';
import type { Lab } from './lab.ts';

/** One good pull the way that undoes it. Gives the tool it was done with. */
function undo(l: Lab, id: string): number | null {
  l.go(id);
  l.until(() => l.work.over !== null, 2);
  const { size } = l.work;
  l.browser.down();
  l.frame();
  l.go(`${id}+0.15`, 0.45);
  l.step(0.5);
  l.browser.up();
  l.until(() => !l.work.busy, 2.5);
  return size;
}

describe('what is no bolt', () => {
  test('a hose clip gets a driver, lets go of its hose, and stays where it is', async () => {
    const l = await lab();
    assert.equal(undo(l, 'hose_top_clip_1'), DRIVER);
    assert.ok(l.turn('hose_top_clip_1') > 0 && l.turn('hose_top_clip_1') <= 0.15, `slack, but still there (${l.turn('hose_top_clip_1')})`);
    assert.equal(l.bolt('hose_top_clip_1').where, 'hole');
    assert.ok(l.work.notes.some(({ what, on }) => what === 'slack' && on === 'hose_top_clip_1'));
    assert.equal(l.rules.holds('hose_top_clip_1'), false);
  });

  test('a cap comes off with the fingers and is a part that has come off', async () => {
    const l = await lab();
    assert.equal(undo(l, 'oil_cap_thread'), FINGERS);
    assert.equal(l.fitted('oil_cap'), false, 'the rules say so');
    l.step(1);
    const cap = l.view.part('oil_cap')!.getWorldPosition(new Vector3());
    assert.ok(cap.distanceTo(l.bench.dish.position) < 0.1, 'it lies in the dish');
    l.reload();
    l.step(0.2);
    assert.ok(l.view.part('oil_cap')!.getWorldPosition(new Vector3()).distanceTo(l.bench.dish.position) < 0.1, 'and does so after a load');
    l.go('oil_cap_thread');
    l.browser.down();
    l.until(() => l.bolt('oil_cap_thread').where === 'hole', 3);
    l.browser.up();
    l.until(() => !l.work.busy, 1.5);
    assert.equal(l.fitted('oil_cap'), true, 'it is on again');
    assert.ok(l.turn('oil_cap_thread') > 0.4);
  });

  test('a plug needs a tube, and that its lead is off', async () => {
    const game = arrived();
    const l = await lab({ game, at: 'bay_left' });
    assert.equal(l.verbs.reaches(l.bolt('plug_2_thread')), false, 'under its lead nobody gets at it');
    assert.equal(l.rules.off('lead_2'), null);
    l.step(0.2);
    assert.equal(undo(l, 'plug_2_thread'), 21 + LONG);
    assert.equal(l.fitted('plug_2'), false);
    assert.equal(l.turn('plug_2_thread'), 0);
  });

  test('a plug out of the dish goes into the hole it is held over, and the other one lies there instead', async () => {
    const l = await lab({ at: 'bay_left' });
    const [three, four] = ['plug_3', 'plug_4'];
    Object.assign(l.rules.car.parts[three!]!, { dirt: 0.9 });
    Object.assign(l.rules.car.parts[four!]!, { dirt: 0.1 });
    for (const lead of ['lead_3', 'lead_4']) l.rules.off(lead);
    for (const plug of [three, four]) l.rules.turn(`${plug}_thread`, 0);
    l.verbs.recall();
    l.step(0.5);
    const { x, y } = l.seen(l.bolt('plug_3_thread').at);
    l.moveTo(x, y, 0.3);
    l.browser.down();
    l.until(() => l.bolt('plug_3_thread').where === 'ring');
    l.go('plug_4_thread');
    l.step(1);
    assert.equal(l.bolt('plug_4_thread').where, 'ring', 'it waits over that hole as long as it is held');
    l.browser.up();
    l.until(() => l.fitted(four!), 2);
    assert.deepEqual([l.fitted(three!), l.fitted(four!)], [false, true]);
    assert.ok(l.rules.part(four!).dirt > 0.8 && l.rules.part(three!).dirt < 0.2, 'the soot has gone along');
    assert.equal(l.bolt('plug_3_thread').where, 'loose');
    assert.ok(l.bolt('plug_3_thread').at.distanceTo(l.bench.dish.position) < 0.09, 'the other one lies in the dish');
  });
});
