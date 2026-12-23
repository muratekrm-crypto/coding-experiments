import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTION_NAMES } from '../../src/input/actions.ts';
import { Bindings } from '../../src/input/bindings.ts';
import type { BindingStore, SavedBindings } from '../../src/input/bindings.ts';
import { KeyNames } from '../../src/input/keynames.ts';
import { DEFAULT_SETTINGS, readSettings, verticalFov } from '../../src/input/settings.ts';

function memory(first: unknown = null): BindingStore & { saved: unknown } {
  return {
    saved: first,
    load() {
      return this.saved;
    },
    save(bindings: SavedBindings) {
      this.saved = JSON.parse(JSON.stringify(bindings));
    },
  };
}

test('the defaults give every action a key and have no conflict', () => {
  const bindings = new Bindings();
  for (const action of ACTION_NAMES) assert.ok(bindings.keys(action).length > 0, action);
  assert.deepEqual(bindings.conflicts(), []);
});

test('walking and leaning in may share a key, two things at once may not', () => {
  const bindings = new Bindings();
  assert.deepEqual([...bindings.actions('KeyA')].sort(), ['dock.left', 'walk.left']);
  assert.deepEqual(bindings.bind('putdown', 'KeyA'),
    { ok: true, conflicts: [{ binding: 'KeyA', actions: ['walk.left', 'dock.left', 'putdown'] }] });
  assert.equal(bindings.conflicts().length, 1);
  bindings.unbind('putdown', 'KeyA');
  assert.deepEqual(bindings.conflicts(), []);
});

test('replacing a key moves the action and leaves the others alone', () => {
  const bindings = new Bindings();
  assert.deepEqual(bindings.replace('walk.forward', 'KeyW', 'Mouse3'), { ok: true, conflicts: [] });
  assert.deepEqual(bindings.keys('walk.forward'), ['Mouse3']);
  assert.deepEqual(bindings.actions('KeyW'), []);
  bindings.reset('walk.forward');
  assert.deepEqual(bindings.keys('walk.forward'), ['KeyW']);
});

test('Escape stays with the pause, and what the game needs keeps a key', () => {
  const bindings = new Bindings();
  assert.deepEqual(bindings.bind('book', 'Escape'), { ok: false, why: 'reserved' });
  assert.deepEqual(bindings.unbind('act', 'Mouse0'), { ok: false, why: 'last key' });
  assert.deepEqual(bindings.unbind('book', 'Tab'), { ok: true, conflicts: [] });
  assert.deepEqual(bindings.keys('book'), []);
  assert.deepEqual(bindings.bind('book', ''), { ok: false, why: 'unknown key' });
  assert.deepEqual(bindings.bind('book', 'Mouse9'), { ok: false, why: 'unknown key' });
});

test('only changes are saved, and they come back', () => {
  const store = memory();
  const first = new Bindings(store);
  first.replace('lean', 'KeyF', 'KeyE');
  first.unbind('book', 'Tab');
  assert.deepEqual(store.saved, { lean: ['Mouse2', 'KeyE'], book: [] });
  const second = new Bindings(store);
  assert.deepEqual(second.keys('lean'), ['Mouse2', 'KeyE']);
  assert.deepEqual(second.keys('book'), []);
  assert.deepEqual(second.keys('act'), ['Mouse0']);
});

test('a damaged save costs nothing but the damaged part', () => {
  for (const nonsense of [null, 7, 'x', [], { act: 'Mouse0' }]) {
    assert.deepEqual(new Bindings(memory(nonsense)).saved(), {});
  }
  const bindings = new Bindings(memory({ act: [], pause: ['KeyP'], book: ['Escape', 5], putdown: ['KeyX', 'KeyX'], gone: ['KeyG'] }));
  assert.deepEqual(bindings.saved(), { pause: ['KeyP'], putdown: ['KeyX'] });
});

test('keys are named as on the keyboard of the player', async () => {
  const press = (code: string, key: string) => ({ code, key, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false });
  const names = new KeyNames();
  assert.equal(names.label('KeyQ'), 'Q');
  assert.equal(names.label('Semicolon'), ';');
  assert.equal(names.label('ShiftLeft'), 'Shift');
  for (const drawn of ['Mouse0', 'WheelUp', 'Space']) assert.equal(names.label(drawn), null);

  await names.ask({ getLayoutMap: async () => new Map([['KeyQ', 'a'], ['KeyW', 'z']]) });
  assert.equal(names.label('KeyQ'), 'A', 'French, from the browser');

  const turkish = new KeyNames();
  await turkish.ask({ getLayoutMap: () => Promise.reject(new Error('not in a frame')) });
  turkish.learn(press('Quote', 'i'));
  turkish.learn(press('KeyI', 'ı'));
  turkish.learn({ ...press('KeyS', 'ß'), altKey: true });
  assert.deepEqual([turkish.label('Quote'), turkish.label('KeyI'), turkish.label('KeyS')], ['İ', 'I', 'S']);
});

test('settings survive nonsense, and the field of view fits the window', () => {
  assert.deepEqual(readSettings('?'), DEFAULT_SETTINGS);
  const read = readSettings({ fov: 400, invertY: true, cuts: 1, sensitivity: Number.NaN });
  assert.deepEqual([read.fov, read.invertY, read.cuts, read.sensitivity], [100, true, false, 1]);
  assert.ok(Math.abs(verticalFov(90, 16 / 9) - 58.7) < 0.1);
  assert.equal(verticalFov(90, 21 / 9), verticalFov(90, 16 / 9), 'a wide window sees more at the sides');
  assert.ok(verticalFov(90, 1) > verticalFov(90, 16 / 9), 'a narrow one more above and below');
});
