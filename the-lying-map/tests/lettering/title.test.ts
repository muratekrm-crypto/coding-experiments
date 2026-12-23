import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flourish, quills, title, type Setting } from '../../src/lettering/index.ts';

const SHAPES = ['wide', 'tall', 'line'] as const;
const middle = (s: Setting) => (s.box.left + s.box.right) / 2;

test('the title is one stem and the rest', () => {
  for (const shape of SHAPES) {
    for (const living of [0, 0.4, 1]) {
      const t = title({ size: 100, living, shape });
      assert.equal(t.stem.strokes.length + t.rest.strokes.length, t.whole.strokes.length);
      assert.ok(t.stem.strokes.length > 3);
      assert.ok(Math.abs(middle(t.stem) - t.at.x) < 2);
      assert.ok(Math.abs(t.stem.box.bottom - t.at.y) < 2);
      assert.ok(Math.abs(middle(t.rest)) < 14, `${shape} is off the middle by ${middle(t.rest)}`);
    }
  }
});

test('the stem carries the V as long as the map lies, and stands on its own when it lives', () => {
  for (const shape of SHAPES) {
    const lying = title({ size: 100, living: 0, shape });
    const living = title({ size: 100, living: 1, shape });
    assert.ok(Math.abs(lying.at.x - lying.at.lying) < 0.01 && Math.abs(living.at.x - living.at.living) < 0.01);
    assert.ok(lying.at.top - lying.at.y > -60, 'half a stem under the V');
    assert.ok(living.at.top - living.at.y < -99, 'a whole I');
    assert.ok(living.at.x < lying.at.x);
  }
});

test('from the lie to the truth nothing jumps', () => {
  const steps = 200;
  for (const shape of SHAPES) {
    let before = title({ size: 100, living: 0, shape });
    for (let i = 1; i <= steps; i++) {
      const now = title({ size: 100, living: i / steps, shape });
      assert.ok(Math.abs(now.at.x - before.at.x) < 1.2 && Math.abs(now.at.top - before.at.top) < 3.5, `the stem at ${i / steps}`);
      for (const side of ['left', 'right', 'top', 'bottom'] as const) assert.ok(Math.abs(now.whole.box[side] - before.whole.box[side]) < 1);
      before = now;
    }
  }
});

test('the letters keep their distance in both words', () => {
  for (const living of [0, 1]) {
    const t = title({ size: 100, living });
    const edges = t.whole.letters.map((_, n) => {
      const xs = t.whole.strokes.filter((_, i) => t.whole.of[i] === n).flatMap(({ a, b }) => [...a, ...b].filter((_, i) => i % 2 === 0));
      return { char: t.whole.letters[n].char, x0: Math.min(...xs), x1: Math.max(...xs) };
    });
    const word = edges.slice(3, 9).sort((a, b) => a.x0 - b.x0);
    let end = word[0].x1;
    for (const { char, x0, x1 } of word.slice(1)) {
      // The stem of the Y stands inside it.
      const inside = !living && char === 'I' && x1 < end;
      if (!inside) assert.ok(x0 - end > 5 && x0 - end < 40, `${x0 - end} before ${char}`);
      end = Math.max(end, x1);
    }
  }
});

test('the ornament is the same on both sides, and leaves room for its word', () => {
  const f = flourish({ size: 100 });
  assert.ok(Math.abs(f.box.left + f.box.right) < 3);
  const bare = flourish({ size: 100, rose: false });
  assert.ok(bare.strokes.length < f.strokes.length && bare.height < f.height);
  const q = quills(100, 160);
  for (const { a, b } of q.strokes) for (const e of [a, b]) for (let i = 0; i < e.length; i += 2) assert.ok(Math.abs(e[i]) > 90);
});
