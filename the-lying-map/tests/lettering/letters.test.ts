import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { charsOf, lay, measure, PEOPLE, set, type Setting, type StyleName } from '../../src/lettering/index.ts';
import { flat, notebook } from '../ink/paper.ts';

const STYLES = ['engraver', 'open', 'italic', 'pencil', 'plain', 'sign', 'stone', ...Object.keys(PEOPLE)] as StyleName[];
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
/** All of Latin-1 that leaves a mark, the Turkish letters, and the points a writer uses */
const CHARS = [...range(0x21, 0x7e), ...range(0xa1, 0xac), ...range(0xae, 0xff), ...'ğĞşŞıİ‘’“”„‚–—…•€œŒ'];
/** What a player may type though nobody thought of it */
const STRANGERS = [...'жщЯ水한שא★♥→😀', 'e\u0301', '👩\u200d🚀', 'ŝ', 'ẞ', 'ạ', 'ﬁ', 'Ħ', '⅓', '№'];

const drawn = (s: Setting) => {
  const { ctx, points } = notebook();
  lay(ctx, flat(), s);
  return points;
};
const bounds = (points: [number, number][]) => ({
  left: Math.min(...points.map((p) => p[0])), right: Math.max(...points.map((p) => p[0])),
  top: Math.min(...points.map((p) => p[1])), bottom: Math.max(...points.map((p) => p[1])),
});

for (const style of STYLES) {
  test(`${style}: every character is there, and of a size with the others`, () => {
    for (const char of [...CHARS, ...STRANGERS]) {
      const s = set(char, { style, size: 100, seed: 1 });
      assert.ok(s.strokes.length > 0, `${char} is empty`);
      const b = bounds(drawn(s));
      assert.ok(Object.values(b).every(Number.isFinite), `${char} is not a number`);
      assert.ok(b.top > -165 && b.bottom < 90, `${char} stands from ${b.top} to ${b.bottom}`);
      assert.ok(b.right - b.left < 230, `${char} is ${b.right - b.left} wide`);
      assert.ok(b.right - b.left > 1 && b.bottom - b.top > 1, `${char} is a speck`);
    }
  });

  test(`${style}: what is measured is what is drawn`, () => {
    for (const size of [14, 33, 90]) {
      for (const text of ['Wayfarer’s Rest, 1794', 'Ağrı & Çeşme!', '“Joss?”']) {
        const o = { style, size, seed: 5 };
        const m = measure(text, o);
        const b = bounds(drawn(set(text, o)));
        // The box may leave room for a round end that points another way, never too little.
        const nose = size * 0.12;
        for (const side of ['left', 'top'] as const) assert.ok(b[side] >= m[side] - 0.02 && b[side] <= m[side] + nose, `${text} ${size} ${side}: ${m[side]} measured, ${b[side]} drawn`);
        for (const side of ['right', 'bottom'] as const) assert.ok(b[side] <= m[side] + 0.02 && b[side] >= m[side] - nose, `${text} ${size} ${side}: ${m[side]} measured, ${b[side]} drawn`);
        assert.equal(m.width, m.right - m.left);
      }
    }
  });
}

test('strangers get a letter of their own, always the same one, and never each other’s', () => {
  const shape = (char: string) => JSON.stringify(set(char, { style: 'engraver', size: 50, seed: 1, tremble: 0 }).strokes);
  assert.equal(shape('水'), shape('水'));
  assert.notEqual(shape('水'), shape('火'));
  // Letters that look the same are the same: А is not A for a computer, and is for everybody else.
  assert.equal(shape('А'), shape('A'));
});

test('small dotted i loses its dot under an accent, ı never had one', () => {
  const n = (char: string, style: StyleName) => set(char, { style, size: 50, seed: 1 }).strokes.length;
  for (const style of ['plain', 'pencil', 'italic'] as const) {
    assert.equal(n('ı', style), n('i', style) - 1, style);
    assert.equal(n('í', style), n('i', style), style);
  }
});

test('a letter and its accents count as one, however they were typed', () => {
  assert.deepEqual(charsOf('e\u0301a'), ['é', 'a']);
  assert.deepEqual(charsOf('👩\u200d🚀'), ['👩', '🚀']);
  assert.deepEqual(charsOf('q\u0301'), ['q\u0301']);
});

test('every string that stands in the source can be set', () => {
  const src = join(import.meta.dirname, '../../src');
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f: string) => f.endsWith('.ts'));
  assert.ok(files.length > 10);
  const strings = new Set<string>(files.flatMap((f: string) => [...readFileSync(join(src, f), 'utf8').matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map((m) => (m[1] ?? m[2]).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1').slice(0, 160))));
  assert.ok(strings.size > 100);
  let i = 0;
  for (const text of strings) {
    const style = STYLES[i++ % STYLES.length];
    const s = set(text, { style, size: 20 });
    assert.ok(!text.trim() || s.strokes.length > 0, `nothing drawn for "${text}"`);
    assert.ok(Number.isFinite(s.width) && Number.isFinite(s.height), text);
    assert.equal(s.letters.length, charsOf(text.replace(/\s+/g, '')).length, text);
  }
});
