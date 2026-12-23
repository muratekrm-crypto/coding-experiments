import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Signal } from '../../src/input/input.ts';
import { makeInput, settle } from './host.ts';

const FRAME = 1 / 60;
const told = (signals: readonly Signal[]) => signals.map((signal) => ('action' in signal ? `${signal.type} ${signal.action}`
  : signal.type === 'cancel' ? `cancel ${signal.why}` : signal.type));

test('a tap between two frames is a press, and only for one frame', () => {
  const { browser, input } = makeInput();
  browser.key('keydown', 'KeyQ');
  browser.key('keyup', 'KeyQ');
  assert.deepEqual(told(input.frame(FRAME)), ['press putdown', 'release putdown']);
  assert.ok(input.pressed('putdown'));
  assert.ok(!input.held('putdown'));
  input.frame(FRAME);
  assert.ok(!input.pressed('putdown'));
});

test('an action with two keys begins with the first and ends with the last', () => {
  const { browser, input } = makeInput();
  browser.key('keydown', 'KeyF');
  browser.down(2);
  browser.key('keyup', 'KeyF');
  assert.ok(input.held('lean'));
  browser.up(2);
  assert.deepEqual(told(input.frame(FRAME)).filter((text) => text !== 'move'), ['press lean', 'release lean']);
});

test('keys released outside the window are released when the window loses the keyboard', () => {
  const { browser, input } = makeInput();
  browser.key('keydown', 'KeyW');
  input.frame(FRAME);
  assert.ok(input.held('walk.forward'));
  browser.send(browser.window, 'blur');
  assert.deepEqual(told(input.frame(FRAME)), ['cancel blur', 'release walk.forward']);
  // Back again with the key still down: the keyboard only repeats it, and that starts nothing.
  browser.key('keydown', 'KeyW', { repeat: true });
  assert.ok(!input.held('walk.forward'));
  browser.key('keyup', 'KeyW');
  browser.key('keydown', 'KeyW');
  assert.ok(input.held('walk.forward'));
});

test('a hidden page lets go as well', () => {
  const { browser, input } = makeInput();
  browser.key('keydown', 'KeyD');
  browser.document.visibilityState = 'hidden';
  browser.send(browser.document, 'visibilitychange');
  assert.ok(!input.held('walk.right'));
});

test('a mouse button released where the page could not see it is noticed at the next movement', () => {
  const { browser, input } = makeInput();
  browser.down(0);
  assert.ok(input.held('act'));
  browser.buttons = 0;
  browser.move(4, 0);
  assert.ok(!input.held('act'));
});

test('macOS never says when a key goes up beside Cmd, so Cmd takes them all along', () => {
  const { browser, input } = makeInput();
  browser.key('keydown', 'KeyW');
  browser.key('keyup', 'MetaLeft');
  assert.ok(!input.held('walk.forward'));
});

test('shortcuts of the browser and typing are left alone', () => {
  const { browser, input } = makeInput();
  assert.ok(!browser.key('keydown', 'KeyS', { ctrlKey: true }).defaultPrevented);
  assert.ok(!input.held('walk.back'));
  assert.ok(browser.key('keydown', 'Tab').defaultPrevented, 'Tab must not move the focus away');
  assert.ok(!browser.key('keydown', 'F5').defaultPrevented);
  const field = Object.assign(new EventTarget(), { tagName: 'INPUT' });
  const typed = Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyQ', key: 'q' });
  Object.defineProperty(typed, 'target', { value: field });
  input.frame(FRAME);
  browser.window.dispatchEvent(typed);
  assert.deepEqual(told(input.frame(FRAME)), []);
});

test('the wheel gives one action a notch, for any kind of mouse, and never a flood', () => {
  const { browser, input } = makeInput();
  const count = () => told(input.frame(FRAME)).filter((text) => text === 'press tool.next').length;
  browser.wheel(100);
  assert.equal(count(), 1);
  browser.wheel(3, 1);
  assert.equal(count(), 1, 'three lines are a notch too');
  for (let i = 0; i < 10; i++) browser.wheel(12);
  assert.equal(count(), 1, 'a trackpad collects its small steps');
  browser.wheel(5000);
  assert.equal(count(), 3);
});

test('pointer lock granted: asked for without options, used, and Escape means pause', async () => {
  const { browser, input } = makeInput('grant');
  browser.down();
  browser.up();
  assert.equal(browser.asked.length, 0, 'nobody wanted it yet');
  input.wantsLock = () => true;
  browser.down();
  browser.up();
  await settle();
  assert.deepEqual(browser.asked, [[]]);
  assert.equal(input.lock.state, 'held');
  input.frame(FRAME);
  browser.move(-30, 5);
  assert.deepEqual(input.frame(FRAME), [{ type: 'move', x: null, y: null, dx: -30, dy: 5 }]);
  browser.move(900, 0);
  assert.deepEqual(input.frame(FRAME), [], 'a wild jump is thrown away');

  browser.key('keydown', 'KeyW');
  browser.down();
  input.frame(FRAME);
  browser.endLock();
  assert.equal(input.lock.state, 'lost');
  assert.deepEqual(told(input.frame(FRAME)),
    ['cancel lock', 'release walk.forward', 'release act', 'press pause', 'release pause']);
  browser.key('keydown', 'Escape');
  assert.deepEqual(told(input.frame(FRAME)), [], 'a browser that also sends the key does not pause twice');
});

test('a refusal is final, except shortly after Escape', async () => {
  const { browser, input } = makeInput('grant');
  input.wantsLock = () => true;
  browser.down();
  browser.up();
  browser.endLock();
  input.frame(0.1);
  browser.manner = 'refuse';
  browser.down();
  browser.up();
  await settle();
  assert.equal(input.lock.state, 'lost', 'browsers refuse for a second after Escape');
  for (let i = 0; i < 30; i++) input.frame(0.1);
  browser.down();
  browser.up();
  await settle();
  assert.equal(input.lock.state, 'refused');
  const { length } = browser.asked;
  browser.down();
  assert.equal(browser.asked.length, length, 'not asked again, since every refusal writes to the console');
  browser.manner = 'grant';
  input.lock.forgive();
  browser.up();
  browser.down();
  assert.equal(input.lock.state, 'held');
});

for (const manner of ['refuse', 'throw', 'missing', 'silent'] as const) {
  test(`pointer lock that answers with "${manner}" leaves the cursor working`, async () => {
    const { browser, input } = makeInput(manner);
    input.wantsLock = () => true;
    browser.moveTo(100, 100);
    browser.down();
    await settle();
    assert.equal(input.lock.held, false);
    input.frame(FRAME);
    browser.move(7, 3);
    assert.deepEqual(input.frame(FRAME), [{ type: 'move', x: 107, y: 103, dx: 7, dy: 3 }]);
  });
}

test('a menu gets silence, the pointer and no pause of its own', async () => {
  const { browser, input } = makeInput('grant');
  input.wantsLock = () => true;
  browser.key('keydown', 'KeyW');
  browser.down();
  input.frame(FRAME);
  input.suspend(true);
  assert.equal(input.lock.state, 'none');
  assert.deepEqual(told(input.frame(FRAME)), ['cancel suspended', 'release walk.forward', 'release act']);
  browser.key('keydown', 'KeyQ');
  browser.down();
  browser.move(5, 5);
  assert.deepEqual(input.frame(FRAME), []);
  input.suspend(false);
  browser.key('keydown', 'KeyQ', { repeat: false });
  assert.ok(input.held('putdown'));
});

test('"press a key" takes keys, buttons and the wheel, and Escape means none', async () => {
  const { browser, input } = makeInput();
  const ask = async (act: () => void) => {
    const key = input.nextKey();
    input.frame(FRAME);
    act();
    assert.deepEqual(told(input.frame(FRAME)), [], 'it does nothing else');
    return key;
  };
  assert.equal(await ask(() => browser.key('keydown', 'KeyW')), 'KeyW');
  assert.equal(await ask(() => browser.down(3)), 'Mouse3');
  assert.equal(await ask(() => browser.wheel(-100)), 'WheelUp');
  assert.equal(await ask(() => browser.key('keydown', 'Escape')), null);
});

test('rebinding lets go of the old key', () => {
  const { browser, input } = makeInput();
  browser.key('keydown', 'KeyW');
  input.bindings.replace('walk.forward', 'KeyW', 'KeyI');
  assert.ok(!input.held('walk.forward'));
  browser.key('keydown', 'KeyI');
  assert.ok(input.held('walk.forward'));
});
