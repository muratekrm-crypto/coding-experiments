/** What a car that has left was worth, and what a save remembers of the day. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { FAREWELL } from '../../src/content/ui.ts';
import { inTheTin, readBook, thanked, worth } from '../../src/world/scenes/onebolt/ledger.ts';
import type { Entry } from '../../src/world/scenes/onebolt/ledger.ts';

describe('the book of the day', () => {
  test('quiet is worth most, nobody pays for a noise, and each time it had to come back costs petrol', () => {
    assert.ok(worth('quiet', 0, false) > worth('chirps', 0, false) && worth('chirps', 0, false) > 0);
    for (const how of ['squeals', 'whines', 'belt', 'bolt', 'still'] as const) assert.equal(worth(how, 0, false), 0);
    for (let again = 0; again < 4; again++) assert.equal(worth('quiet', again, false) - worth('quiet', again + 1, false), 10);
    assert.ok(worth('quiet', 40, true) > 0, 'nobody leaves without paying anything');
  });
  test('a thread that has gone isn’t heard, and is paid for all the same', () => {
    assert.equal(worth('quiet', 0, false) - worth('quiet', 0, true), 20);
    assert.equal(thanked('quiet', 0, 0, true), FAREWELL.thanks.spoilt);
    assert.equal(worth('squeals', 0, true), 0);
  });
  test('what was right is told by those it happened to, and nobody says the same as the one before', () => {
    const said = Array.from({ length: 12 }, (_, nth) => thanked('quiet', nth, 0, false));
    assert.deepEqual(said.slice(0, 4), FAREWELL.thanks.first);
    said.forEach((words, i) => assert.ok(words.length > 10 && words !== said[i + 1]));
    assert.match(thanked('quiet', 3, 1, false), /quiet/);
    assert.notEqual(thanked('quiet', 3, 1, false), thanked('quiet', 3, 2, false));
    assert.ok((FAREWELL.thanks.chirps as readonly string[]).includes(thanked('chirps', 5, 1, false)), 'a chirp isn’t called quiet, however often it came');
  });
  test('it survives a save, and rubbish in it doesn’t', () => {
    const book: Entry[] = [{ plate: '91 KL 407', day: 1, minute: 500, how: 'squeals', paid: 0 }, { plate: '91 KL 407', day: 1, minute: 540, how: 'quiet', paid: 40 }];
    assert.deepEqual(readBook(JSON.parse(JSON.stringify(book))), book);
    assert.equal(inTheTin(book), 40);
    for (const rubbish of [undefined, null, 'x', {}, [null], [{ plate: 1 }], [{ ...book[0], how: 'sideways' }], [{ ...book[0], paid: null }]]) assert.deepEqual(readBook(rubbish), []);
  });
});
