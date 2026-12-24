import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOAD, TURN } from '../../src/hands/feel.ts';
import { Thread } from '../../src/hands/thread.ts';
import type { Kind } from '../../src/hands/thread.ts';

const FRAME = 1 / 60;

/** Pulls evenly and gives the seconds until something is said. */
function until(thread: Thread, what: string, metresPerSecond: number, most = 4): number | null {
  for (let t = 0; t < most; t += FRAME) if (thread.step(FRAME, metresPerSecond * t) === what) return t;
  return null;
}

const plain: Kind = { size: 13 };

test('a tight bolt holds on for a moment and then lets go', () => {
  const slow = until(new Thread(plain, 1), 'crack', 0.2)!;
  const quick = until(new Thread(plain, 1), 'crack', 2)!;
  assert.ok(slow > quick, `${slow} ${quick}`);
  assert.ok(quick > 0.15 && quick < 0.32, `${quick}`);
});

test('a loose one just comes along, a seized one wants longer', () => {
  assert.ok(new Thread(plain, TURN.loose).hold < 0.2);
  const rusty = until(new Thread({ size: 17, seized: true }, 1), 'crack', 1)!;
  assert.ok(rusty > 0.7 && rusty < 1, `${rusty}: nobody should have to hold on for more than a second`);
});

test('rust gives in bit by bit: a pull that was broken off counts', () => {
  const thread = new Thread({ size: 17, seized: true }, 1);
  for (let pull = 0; pull < 3; pull++) {
    for (let t = 0; t < 0.4; t += FRAME) if (thread.step(FRAME, 0.2) === 'crack') return assert.equal(pull, 2);
    for (let t = 0; t < 0.3; t += FRAME) thread.rest(FRAME);
  }
  assert.fail('It never came');
});

test('one pull, however long and hard, ends where the bolt is tight', () => {
  const thread = new Thread(plain, TURN.seated);
  for (let t = 0; t < 4; t += FRAME) assert.notEqual(thread.step(FRAME, -1), 'strip', `after ${t}`);
  assert.ok(thread.turn > 0.95 && thread.turn <= LOAD.enough + 1e-3, `${thread.turn}`);
});

test('whoever hangs on it once more ruins it, and has had a second to notice', () => {
  const thread = new Thread(plain, TURN.seated);
  for (let t = 0; t < 0.7; t += FRAME) thread.step(FRAME, -1);
  for (let t = 0; t < 0.3; t += FRAME) thread.rest(FRAME);
  let warned: number | null = null;
  for (let t = 0; t < 4; t += FRAME) {
    const news = thread.step(FRAME, -1);
    if (warned === null && thread.turn >= TURN.warning) warned = t;
    if (news === 'strip') return assert.ok(t - warned! >= 0.9, `${t - warned!}`);
  }
  assert.fail('It never stripped');
});

test('stopping early leaves it loose, stopping in time leaves it right', () => {
  const pull = (metres: number, seconds = 0.7) => {
    const thread = new Thread(plain, TURN.seated);
    for (let t = 0; t < seconds; t += FRAME) thread.step(FRAME, -metres * Math.min(1, t / 0.25));
    return thread.turn;
  };
  assert.ok(pull(0.03) < 0.8, `${pull(0.03)}`);
  assert.ok(Math.abs(pull(0.056) - 1) < 0.06, `${pull(0.056)}`);
  assert.ok(pull(0.3, 2) < TURN.warning + 0.1, `${pull(0.3, 2)}`);
});

test('a pull the wrong way does no harm to a bolt that is tight, unless somebody hangs on it', () => {
  const thread = new Thread(plain, 0.95);
  for (let t = 0; t < 0.8; t += FRAME) thread.step(FRAME, -0.3);
  for (let t = 0; t < 0.2; t += FRAME) thread.rest(FRAME);
  assert.ok(thread.turn <= LOAD.enough + 1e-3 && !thread.stripped, `${thread.turn}`);
  for (let t = 0; t < 2.6 && !thread.stripped; t += FRAME) thread.step(FRAME, -0.3);
  assert.ok(thread.stripped, `${thread.turn}`);
});

test('a tired thread never gets hard, and gives up without a warning in the hand', () => {
  const [good, tired] = [new Thread(plain, TURN.seated), new Thread({ size: 10, tired: true }, TURN.seated)];
  let [most, stripped] = [0, false];
  for (let t = 0; t < 2 && !stripped; t += FRAME) {
    good.step(FRAME, -0.1 * t);
    stripped = tired.step(FRAME, -0.1 * t) === 'strip';
    most = Math.max(most, -tired.load);
  }
  assert.ok(stripped);
  assert.ok(most < 0.97 && -good.load > most, `${most} ${good.load}`);
});

test('the load never jumps, however hard somebody pulls', () => {
  const thread = new Thread(plain, 1);
  let last = 0;
  for (let t = 0; t < 0.15; t += FRAME) {
    thread.step(FRAME, 0.4);
    assert.ok(thread.load - last <= LOAD.climb * FRAME + 1e-6);
    last = thread.load;
  }
});
