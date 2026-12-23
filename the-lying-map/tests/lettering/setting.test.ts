import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PEOPLE, set, setAlong, setSpread, Writings, type Setting, type StyleName } from '../../src/lettering/index.ts';
import type { Sheet2D } from '../../src/ink/index.ts';
import { flat, notebook } from '../ink/paper.ts';

const STYLES = ['engraver', 'open', 'italic', 'pencil', 'plain', 'sign', 'stone', ...Object.keys(PEOPLE)] as StyleName[];
const NOTE = 'You never could wait for a ferry.';
const ink = (s: Setting) => JSON.stringify(s.strokes);

test('the same seed writes the same strokes, another seed other ones', () => {
  for (const style of STYLES) {
    const o = { style, size: 24, seed: 7 };
    assert.equal(ink(set(NOTE, o)), ink(set(NOTE, o)), style);
    assert.notEqual(ink(set(NOTE, o)), ink(set(NOTE, { ...o, seed: 8 })), style);
  }
  assert.equal(ink(set(NOTE, { style: 'pencil', size: 24 })), ink(set(NOTE, { style: 'pencil', size: 24 })), 'without a seed the text is the seed');
});

test('another frame only trembles', () => {
  const a = set(NOTE, { style: 'pencil', size: 24 });
  const b = set(NOTE, { style: 'pencil', size: 24, frame: 1 });
  assert.notEqual(ink(a), ink(b));
  a.strokes.forEach((s, i) => s.a.forEach((v, j) => assert.ok(Math.abs(v - b.strokes[i].a[j]) < 1.6)));
});

test('two letters side by side are never the same drawing in a running hand', () => {
  const s = set('eennttaa', { style: 'pencil', size: 100, seed: 3, tremble: 0 });
  const shape = (n: number) => {
    const all = s.strokes.filter((_, i) => s.of[i] === n).flatMap(({ a }) => a);
    return JSON.stringify(all.map((v, i) => Math.round((v - all[i % 2]) * 2)));
  };
  for (let n = 0; n < 8; n += 2) assert.notEqual(shape(n), shape(n + 1));
});

test('letters stand by the paper between them, not by their boxes', () => {
  const gap = (pair: string, style: StyleName = 'engraver') => {
    const own = (n: number) => {
      const xs = s.strokes.filter((_, i) => s.of[i] === n).flatMap(({ a, b }) => [...a, ...b].filter((_, i) => i % 2 === 0));
      return [Math.min(...xs), Math.max(...xs)];
    };
    const s = set(pair, { style, size: 100, tremble: 0, seed: 1 });
    return own(1)[0] - own(0)[1];
  };
  for (const pair of ['AV', 'WA', 'LT', 'To', 'LY']) assert.ok(gap(pair) < gap('HI') - 8, `${pair} ${gap(pair)}, HI ${gap('HI')}`);
  for (const pair of ['AV', 'WA', 'LT', 'To', 'r.']) assert.ok(gap(pair, 'plain') < gap('HI', 'plain') - 4, `${pair} ${gap(pair, 'plain')}, HI ${gap('HI', 'plain')}`);
  assert.ok(gap('OO', 'plain') < gap('HI', 'plain'), 'round letters stand closer than straight ones');
});

test('writing grows without a jump, and the nib never leaps', () => {
  for (const style of STYLES) {
    const s = set('Joss, by the water.', { style, size: 40, seed: 2 });
    const steps = 600;
    let before = s.nib(0);
    let done = 0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const nib = s.nib(t);
      // In the air it is quicker than on the paper, in hatching quicker still.
      const far = Math.hypot(nib.x - before.x, nib.y - before.y);
      assert.ok(far <= (s.way / steps) * (style === 'open' ? 28 : 11.5) + 0.01, `${style} leaps ${far} at ${t}`);
      before = nib;
      const now = s.strokes.reduce((sum, k, n) => sum + Math.min(s.reached(n, t), k.a.length / 2 - 1), 0);
      assert.ok(now >= done - 1e-9, `${style} takes ink back at ${t}`);
      done = now;
    }
    s.strokes.forEach((_, n) => {
      assert.equal(s.reached(n, 0), 0);
      assert.equal(s.reached(n, 1), Infinity);
    });
  }
});

test('lines break at the width and lie where they are told', () => {
  for (const style of ['pencil', 'plain', 'grand'] as const) {
    const o = { style, size: 20, width: 260, seed: 1 };
    const s = set('It was never deeper than I drew it, and I did not press hard.', o);
    assert.ok(s.lines > 1);
    // Letters lean out over the edge a little; words do not.
    for (const l of s.letters) assert.ok(l.right <= 262, `${l.char} ends at ${l.right}`);
    const right = set('One wet foot is an accident.\nTwo is a habit.', { ...o, width: undefined, align: 'right' });
    const middle = set('One wet foot is an accident.\nTwo is a habit.', { ...o, width: undefined, align: 'middle' });
    for (const row of [0, 1]) {
      assert.ok(Math.abs(Math.max(...right.letters.filter((l) => l.line === row).map((l) => l.right))) < 1);
      const line = middle.letters.filter((l) => l.line === row);
      assert.ok(Math.abs(line[0].left + line[line.length - 1].right) < 1);
    }
  }
  const even = set('Winter goes where it is told, which is more than I can say for some.', { style: 'pencil', size: 20, width: 420, even: true });
  const long = Array.from({ length: even.lines }, (_, n) => Math.max(...even.letters.filter((l) => l.line === n).map((l) => l.right)));
  assert.ok(Math.min(...long) > Math.max(...long) * 0.6, long.join(' '));
});

test('letterspacing moves letters, not their shapes', () => {
  const close = set('LAKE', { style: 'engraver', size: 40, seed: 1 });
  const wide = set('LAKE', { style: 'engraver', size: 40, seed: 1, spacing: 0.5 });
  assert.ok(Math.abs(wide.width - close.width - 3 * 20) < 1.5);
});

test('names follow a river', () => {
  const line = Array.from({ length: 40 }, (_, i): [number, number] => [i * 12, 60 * Math.sin(i / 8)]);
  for (const style of ['engraver', 'italic', 'pencil'] as const) {
    const s = setAlong('MILL BROOK', line, { style, size: 20, fill: 0.8 });
    assert.ok(s.box.left >= -5 && s.box.right <= 39 * 12 + 5);
    for (const { x, y } of s.letters) {
      const near = Math.min(...line.map(([a, b]) => Math.hypot(a - x, b - y)));
      assert.ok(near < 9, `${style}: ${near} from the line`);
    }
  }
  const s = setAlong('MILL BROOK', line, { style: 'engraver', size: 20, fill: 0.8 });
  const long = line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - line[i][0], y - line[i][1]), 0);
  assert.ok(Math.abs(s.letters[8].right - s.letters[0].left - long * 0.8) < 4, 'it fills the share it was given');
});

test('NOWHERE puts a letter in each cell', () => {
  const spots = [...'NOWHERE'].map((_, i) => ({ x: 100 * i, y: 40 * (i % 2) }));
  const s = setSpread('NOWHERE', spots, { style: 'engraver', size: 60 });
  spots.forEach(({ x, y }, n) => {
    const own = s.strokes.filter((_, i) => s.of[i] === n).flatMap(({ a, b }) => [...a, ...b]);
    const xs = own.filter((_, i) => i % 2 === 0);
    assert.ok(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - x) < 4);
    assert.ok(Math.abs(Math.max(...own.filter((_, i) => i % 2)) - y) < 4);
  });
});

test('nothing to write is no trouble', () => {
  for (const text of ['', ' ', '\n\n', '\u200d']) {
    const s = set(text, { style: 'pencil', size: 20 });
    assert.equal(s.strokes.length, 0);
    assert.deepEqual([s.width, s.height, s.nib(0.5).down], [0, 0, false]);
  }
});

test('words are drawn once and kept, until there are too many', () => {
  let made = 0;
  const make = (width: number, height: number) => {
    made++;
    return { width, height, getContext: () => notebook().ctx } as unknown as Sheet2D;
  };
  const words = new Writings(flat(), { make, room: 60_000 });
  const o = { style: 'engraver', size: 40 } as const;
  const lake = words.get('LAKE', o);
  assert.equal(words.get('LAKE', { ...o }), lake);
  assert.equal(made, 1);
  assert.ok(lake.sheet.width >= lake.setting.width && lake.left < lake.setting.box.left && lake.top < lake.setting.box.top);
  assert.notEqual(words.get('LAKE', { ...o, ink: 'river' }), lake);
  for (let i = 0; i < 30; i++) words.get('WINTER', { ...o, seed: i });
  assert.notEqual(words.get('LAKE', o), lake, 'the oldest went first');
});
