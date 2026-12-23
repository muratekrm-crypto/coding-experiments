// The game must run without sound and never notice: no context, or a refused one. (One that never wakes: graph.test.ts.)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sounds } from '../../src/audio/effects/sounds.ts';

/** Everything the game may call, at the worst moment. */
async function everything(sounds: Sounds): Promise<void> {
  sounds.tick();
  sounds.play('postmark');
  sounds.play('riverRuns', { at: 1, x: 0.2, to: { x: 0.8, depth: 0.1 }, length: 6 }).stop();
  sounds.play('boot', { ground: 'ice', at: NaN });
  sounds.pen('draw', { speed: 4, angle: 1 });
  sounds.penUp();
  sounds.room({ air: 1, lake: { level: 0.5, x: 0.3, depth: 0.2 } });
  sounds.hush('land');
  sounds.volume('all', 0.4);
  sounds.volume('music', NaN);
  sounds.tune([60, 64, 67]);
  sounds.warm(1);
  assert.equal(sounds.sounding(), 0);
  sounds.pause();
  await sounds.resume();
  sounds.engine.whenLive(() => {});
  assert.ok(Number.isFinite(sounds.now));
}

test('without a context', async () => {
  const sounds = new Sounds(); // there is none in Node, so making it throws
  await everything(sounds);
  assert.equal(await sounds.wake(), false);
  await everything(sounds);
  await sounds.engine.close();
  await everything(sounds);
});

test('with one that is refused', async () => {
  let asked = 0;
  const sounds = new Sounds({ make: () => { asked++; throw new Error('not allowed'); } });
  const target = new EventTarget();
  const forget = sounds.wakeOn(target);
  await everything(sounds);
  target.dispatchEvent(new Event('pointerdown'));
  await everything(sounds);
  assert.ok(asked > 0);
  forget();
  const before = asked;
  target.dispatchEvent(new Event('pointerdown'));
  assert.equal(asked, before);
  assert.equal(sounds.play('undo').until, 0);
});
