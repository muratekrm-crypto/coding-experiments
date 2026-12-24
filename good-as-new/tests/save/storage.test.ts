/** The text of a save, and the settings beside it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Settings, SmallStore, open, pack, seal, trim, unpack } from '../../src/app/storage.ts';
import type { Head } from '../../src/app/storage.ts';
import { FakeStorage } from './host.ts';

const head: Head = { v: 1, at: 5, day: 2, minute: 480.5, money: 120, picture: null, packed: false };

test('no change of a single letter goes unnoticed', () => {
  const text = seal(head, 'the whole {"state":1} of a game');
  assert.deepEqual(open(text), { is: 'whole', head, body: 'the whole {"state":1} of a game' });
  for (let i = 0; i < text.length; i++) {
    for (const letter of ['0', 'x', '.', '']) {
      if (text[i] === letter) continue;
      assert.notEqual(open(text.slice(0, i) + letter + text.slice(i + 1)).is, 'whole', `letter ${i} became '${letter}'`);
    }
    assert.notEqual(open(text.slice(0, i)).is, 'whole', `cut after ${i}`);
  }
});

test('a game without a tin says so, and nothing else becomes a number that is none', () => {
  const kept = (money: unknown) => {
    const opened = open(seal({ ...head, money } as Head, ''));
    return opened.is === 'whole' ? opened.head.money : 'lost';
  };
  assert.deepEqual([null, 0, 12.5, '7', undefined].map(kept), [null, 0, 12.5, 0, 0]);
});

test('a picture from a stranger can only be a picture', () => {
  const kept = (picture: string) => {
    const opened = open(seal({ ...head, picture }, ''));
    return opened.is === 'whole' && opened.head.picture;
  };
  assert.equal(kept('data:image/webp;base64,AAAA'), 'data:image/webp;base64,AAAA');
  for (const picture of ['https://example.com/a.png', 'data:image/svg+xml;base64,AAAA', 'javascript:alert(1)', `data:image/png;base64,${'A'.repeat(50_000)}`]) {
    assert.equal(kept(picture), null, picture.slice(0, 40));
  }
});

test('packing gives back every letter', async () => {
  for (const text of ['', 'ı İ ş ğ 🔧', '{"a":0.1}'.repeat(50_000)]) {
    const packed = await pack(text);
    assert.equal(await unpack(packed!), text);
  }
  await assert.rejects(unpack('AAAA'));
});

test('a text that unpacks without end is refused', async () => {
  const huge = await pack('0'.repeat(33e6));
  await assert.rejects(unpack(huge!), RangeError);
});

test('a save is found in any letter around it', () => {
  const text = seal(head, 'e30K');
  assert.equal(trim(` "${text}" thanks`), text);
  assert.equal(trim('no organ here'), '');
});

test('settings are kept apart, and hold for this visit when nothing can be written', () => {
  const small = new FakeStorage();
  const settings = () => new Settings(new SmallStore(small.find));
  assert.equal(settings().read('controls'), undefined);
  assert.equal(settings().write('controls', { fov: 95 }), true);
  assert.deepEqual(settings().read('controls'), { fov: 95 });
  small.texts.set('good-as-new/settings/controls', '{"fov":');
  assert.equal(settings().read('controls'), undefined, 'broken settings are no settings');
  for (const trouble of ['blocked', 'full', 'forgetful'] as const) {
    small.trouble = trouble;
    const here = settings();
    assert.equal(here.write('controls', { fov: 70 }), false);
    assert.deepEqual(here.read('controls'), { fov: 70 });
  }
});
