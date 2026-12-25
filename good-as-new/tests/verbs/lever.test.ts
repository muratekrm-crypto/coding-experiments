/** A bar behind the alternator, a finger on the belt: what one sees and hears is what the rules say, and friction has it afterwards. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { arrived, lab } from './lab.ts';
import type { Lab } from './lab.ts';

const ARM = 'alternator';
const adjust = (l: Lab) => l.rules.part(ARM).adjust;

/** A slack belt, and nuts that are no more than finger tight. */
async function slack(): Promise<Lab> {
  const l = await lab({ game: arrived('belt_slack') });
  for (const id of ['alt_arm', 'alt_pivot']) l.rules.turn(id, 0.3);
  return l;
}
/** With the bar behind it and the press held. */
function takes(l: Lab): { x: number; y: number } {
  l.go(ARM);
  l.step(0.3);
  const { x, y } = l.browser;
  l.browser.down();
  l.frame();
  l.until(() => l.work.notes.some(({ what, on }) => what === 'takes' && on === 'bar'), 3);
  return { x, y };
}

describe('the belt under a bar', () => {
  test('gets tighter as somebody pulls, a finger lies on it, and it stays where it is left', async () => {
    const l = await slack();
    const { x, y } = takes(l);
    let before = l.rules.give();
    for (let i = 1; i <= 4; i++) {
      l.moveTo(x + 14 * i, y, 0.2);
      const now = l.rules.give();
      assert.ok(now < before, `pull ${i}: it gives ${now.toFixed(1)} mm, before ${before.toFixed(1)}`);
      before = now;
    }
    assert.equal(l.rules.car.live.hand, ARM, 'the rules know that a hand holds it');
    assert.ok(l.work.notes.some(({ what, on }) => what === 'touch' && on === 'belt'));
    assert.ok(l.sounds.some(({ event }) => event.startsWith('belt')), 'and one hears it');
    const held = adjust(l);
    l.browser.up();
    l.step(1);
    assert.equal(l.rules.car.live.hand, undefined);
    assert.ok(adjust(l) > held * 0.95 && adjust(l) < held, `friction gives a little (${held.toFixed(2)}, then ${adjust(l).toFixed(2)})`);
  });

  test('without its nuts it falls back', async () => {
    const l = await slack();
    const { x, y } = takes(l);
    l.moveTo(x + 60, y, 0.3);
    l.browser.up();
    l.step(0.5);
    assert.ok(adjust(l) > 1);
    for (const id of ['alt_arm', 'alt_pivot']) l.rules.turn(id, 0);
    l.step(1);
    assert.ok(adjust(l) < 0.05);
  });

  test('a save in the middle of it has it where it was, and in nobody\'s hand', async () => {
    const l = await slack();
    const { x, y } = takes(l);
    l.moveTo(x + 50, y, 0.3);
    const held = adjust(l);
    l.reload();
    assert.equal(l.work.busy, false);
    assert.equal(l.rules.car.live.hand, undefined);
    assert.ok(Math.abs(adjust(l) - held) < 1e-6);
    l.browser.up();
    l.step(0.5);
  });

  test('as long as a nut holds it there is no bar', async () => {
    const l = await lab();
    l.go(ARM);
    l.browser.down();
    l.step(1);
    l.browser.up();
    l.step(1.5);
    assert.equal(l.work.notes.some(({ on }) => on === 'bar'), false);
    assert.equal(l.fitted(ARM), true);
  });
});
