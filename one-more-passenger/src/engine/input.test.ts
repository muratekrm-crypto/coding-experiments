import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bus } from './bus.ts';
import { Input } from './input.ts';

function rig() {
  const element = Object.assign(new EventTarget(), { setPointerCapture: () => {}, focus: () => {} });
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), { hidden: false });
  const map = { scale: 0.5 };
  const input = new Input({ element, window, document, toDesign: (x, y) => ({ x: x / map.scale, y: y / map.scale }) });
  const log: string[] = [];
  input.events.on('down', () => log.push('down'));
  input.events.on('up', (e) => log.push(e.cancelled ? 'cancelled' : 'up'));
  input.events.on('move', (e) => log.push(`move ${e.x}`));
  input.events.on('leave', () => log.push('leave'));
  input.events.on('keydown', (e) => log.push(`+${e.code}`));
  input.events.on('keyup', (e) => log.push(`-${e.code}${e.cancelled ? '!' : ''}`));
  const send = (on: EventTarget, type: string, props: object = {}): Event => {
    const e = new Event(type, { cancelable: true });
    for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v });
    on.dispatchEvent(e);
    return e;
  };
  const mouse = (type: string, buttons: number, x = 100, extra: object = {}): Event =>
    send(type === 'pointerup' || type === 'pointercancel' ? window : element, type, {
      pointerId: 1, pointerType: 'mouse', buttons, button: type === 'pointermove' ? -1 : 0, clientX: x, clientY: 50, ...extra,
    });
  const key = (type: string, code: string, extra: object = {}): Event => send(window, type, { code, key: code, ...extra });
  return { input, log, send, mouse, key, element, window, document, map };
}

test('press, drag, release in design units', () => {
  const { input, log, mouse } = rig();
  mouse('pointerdown', 1);
  assert.equal(input.pointer.down, true);
  mouse('pointermove', 1, 110);
  mouse('pointerup', 0, 110);
  assert.deepEqual(log, ['down', 'move 220', 'up']);
  assert.equal(input.pointer.x, 220);
});

test('a hold always ends, exactly once', () => {
  const ends: [string, (r: ReturnType<typeof rig>) => void][] = [
    ['blur', (r) => r.send(r.window, 'blur')],
    ['pagehide', (r) => r.send(r.window, 'pagehide')],
    ['hidden', (r) => ((r.document.hidden = true), r.send(r.document, 'visibilitychange'))],
    ['pointercancel', (r) => r.mouse('pointercancel', 0)],
    ['lost capture', (r) => r.send(r.element, 'lostpointercapture', { pointerId: 1 })],
  ];
  for (const [name, end] of ends) {
    const r = rig();
    r.mouse('pointerdown', 1);
    end(r);
    assert.equal(r.input.pointer.down, false, name);
    r.mouse('pointerup', 0);
    r.send(r.element, 'lostpointercapture', { pointerId: 1 });
    assert.deepEqual(r.log, ['down', 'cancelled'], name);
  }
});

test('normal release followed by the lost capture that browsers always send', () => {
  const r = rig();
  r.mouse('pointerdown', 1);
  r.mouse('pointerup', 0);
  r.send(r.element, 'lostpointercapture', { pointerId: 1 });
  assert.deepEqual(r.log, ['down', 'up']);
});

test('released outside, and only a later move tells', () => {
  const r = rig();
  r.mouse('pointerdown', 1);
  r.mouse('pointermove', 0, 100);
  assert.deepEqual(r.log, ['down', 'up']);
});

test('after a cancelled hold, moving with the button still down does not press again', () => {
  const r = rig();
  r.mouse('pointerdown', 1);
  r.send(r.window, 'blur');
  r.mouse('pointermove', 1, 120);
  assert.deepEqual(r.log, ['down', 'cancelled', 'move 240']);
  r.mouse('pointerup', 0, 120);
  r.mouse('pointerdown', 1, 120);
  assert.equal(r.log.at(-1), 'down');
});

test('left button while right is held; right alone does nothing', () => {
  const r = rig();
  r.mouse('pointerdown', 2, 100, { button: 2 });
  assert.equal(r.input.pointer.down, false);
  r.log.length = 0;
  r.mouse('pointermove', 3, 100, { button: 0 });
  assert.equal(r.input.pointer.down, true);
  r.mouse('pointermove', 2, 100, { button: 0 });
  assert.deepEqual(r.log, ['down', 'up']);
});

test('a second finger neither moves nor ends the hold', () => {
  const r = rig();
  const touch = { pointerType: 'touch' };
  r.mouse('pointerdown', 1, 100, { ...touch, pointerId: 5 });
  r.mouse('pointerdown', 1, 700, { ...touch, pointerId: 6 });
  r.mouse('pointerup', 0, 700, { ...touch, pointerId: 6 });
  r.mouse('pointercancel', 0, 700, { ...touch, pointerId: 6 });
  assert.equal(r.input.pointer.down, true);
  assert.equal(r.input.pointer.x, 200);
  r.mouse('pointerup', 0, 100, { ...touch, pointerId: 5 });
  assert.equal(r.input.pointer.down, false);
});

test('capture refused: the hold still works and ends', () => {
  const r = rig();
  r.element.setPointerCapture = () => {
    throw new Error('NotFoundError');
  };
  r.mouse('pointerdown', 1);
  r.mouse('pointerup', 0);
  assert.deepEqual(r.log, ['down', 'up']);
});

test('keys: no repeats, always released, scrolling keys swallowed', () => {
  const r = rig();
  assert.equal(r.key('keydown', 'Space').defaultPrevented, true);
  assert.equal(r.key('keydown', 'Space', { repeat: true }).defaultPrevented, true);
  assert.equal(r.key('keydown', 'KeyA').defaultPrevented, false);
  assert.equal(r.input.isDown('Space'), true);
  r.key('keyup', 'KeyA');
  r.send(r.window, 'blur');
  r.key('keyup', 'Space');
  assert.equal(r.input.isDown('Space'), false);
  assert.deepEqual(r.log, ['+Space', '+KeyA', '-KeyA', '-Space!']);
});

test('keys: shortcuts and text fields are left alone; Cmd frees stuck keys', () => {
  const r = rig();
  r.key('keydown', 'KeyR', { ctrlKey: true });
  r.key('keydown', 'Space', { target: { tagName: 'TEXTAREA' } });
  assert.deepEqual(r.log, []);
  r.key('keydown', 'Space');
  r.send(r.window, 'keyup', { code: 'MetaLeft', key: 'Meta' });
  assert.deepEqual(r.log, ['+Space', '-Space!']);
});

test('refresh: the pointer keeps its place on the glass when the scale changes', () => {
  const r = rig();
  r.mouse('pointermove', 0, 100);
  r.map.scale = 1;
  r.input.refresh();
  assert.equal(r.input.pointer.x, 100);
});

test('bus: order, off, once, and listeners that leave while it rings', () => {
  const bus = new Bus<{ n: number; ping: void }>();
  const log: string[] = [];
  const offA = bus.on('n', (n) => {
    log.push(`a${n}`);
    offB();
  });
  const offB = bus.on('n', (n) => log.push(`b${n}`));
  bus.once('n', (n) => log.push(`c${n}`));
  bus.on('ping', () => log.push('ping'));
  bus.emit('n', 1);
  bus.emit('n', 2);
  offA();
  bus.emit('n', 3);
  bus.emit('ping');
  assert.deepEqual(log, ['a1', 'c1', 'a2', 'ping']);
});
