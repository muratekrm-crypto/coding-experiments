/** Hayri Bey's hand. Whether what stands there is true is in tests/people/notes.test.ts. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page } from '../../src/content/words/index.ts';
import type { Row } from '../../src/sim/index.ts';

const NONE = { sign: null, began: null, gone: null, place: null, water: 0 } as const;
const squeal = { what: 'noise', when: ['cold'], noise: { kind: 'squeal', beat: 'even', rhythm: 'even', rate: 4, loud: 0.6, bright: 0.8, from: 'the front' } } as const;
const row = (day: number, more: object = {}): Row => ({ date: { day, month: 10, weekday: day % 7 }, sky: 'grey', degrees: 12, ...NONE, ...more }) as unknown as Row;
const aside = (n: number): Row => ({ date: { day: 4, month: 10, weekday: 4 }, aside: n });
/** Without the date and the weather. */
const said = (rows: readonly Row[], who = 'hayri'): string[] => page(rows, who).map((line) => line.replace(/^.*?°, \w+\. /, ''));

test('what was different stands out, and what was the same is short', () => {
  const lines = said([row(1), row(2), row(3, { sign: squeal, began: 0, gone: 3, place: "the baker's" }), aside(2), row(5, { sign: squeal, began: 0, gone: 3, place: "the baker's" }), row(6, { sign: squeal, began: 0, gone: 1, place: 'the school' })]);
  assert.equal(lines[0], 'Nothing.');
  assert.ok(lines[1]!.length < 12 && lines[4]!.length < 12, lines.join('\n'));
  assert.match(lines[2]!, /From my door\. Gone at the baker's, 3 min out\.$/);
  assert.match(lines[5]!, /Gone at the school, 1 min out\.$/);
});

test('when it began, how long it stayed and how much water it cost', () => {
  assert.match(said([row(1, { sign: squeal, began: 0 })])[0]!, /From door to door\.$/);
  assert.match(said([row(1, { sign: { what: 'steam', when: ['warm'] }, began: 3, place: "the baker's", water: 2.1 })])[0]!, /^Steam.* Began at the baker's, 3 min out\. Put in 2\.1 l of water\.$/);
  // How long it stayed, and not once more how far they had come.
  assert.match(said([row(1, { sign: squeal, began: 1, gone: 3, place: 'the school' })])[0]!, /Began at the school, 1 min out\. Gone 2 min later\.$/);
  assert.match(said([row(1, { sign: { what: 'start', when: ['start'], key: 'clicks' } })])[0]!, /^Turned the key\. Click\.$/);
});

test('every hand has something for a day on which there was nothing to write', () => {
  for (const who of ['hayri', 'suat']) {
    const all = Array.from({ length: 40 }, (_, n) => page([aside(n)], who)[0]!);
    assert.ok(new Set(all).size >= 5);
    for (const line of all) assert.ok(line.endsWith('.') && line.split(' ').length <= 14, line);
  }
});
