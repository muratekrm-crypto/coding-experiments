import assert from 'node:assert/strict';
import { test } from 'node:test';
import { disc, fur, inside, Pen, pictures, random, stroke, sway, wool, type PictureName, type Pt } from '../../src/ink/index.ts';
import { flat, notebook } from './paper.ts';

const drawn = (name: PictureName, seed: number, frame = 0, scale = 170) => {
  const { ctx, log } = notebook();
  const pen = new Pen(ctx, flat(), { scale, seed, frame });
  pictures[name].draw(pen);
  pen.lift();
  return { log, strokes: pen.strokes };
};

test('the same seed gives the same strokes', () => {
  for (const name of ['oak', 'cottageThatch', 'cloud1', 'help'] as const) assert.deepEqual(drawn(name, 5), drawn(name, 5));
});

test('another seed gives another tree', () => {
  const oaks = [1, 2, 3, 4, 5, 6].map((seed) => drawn('oak', seed).log.join());
  assert.equal(new Set(oaks).size, oaks.length);
});

test('another frame is the same drawing by a hand that trembles otherwise', () => {
  for (const name of ['oak', 'willow', 'mill', 'letterbox', 'hills2', 'seal'] as const) {
    const [a, b] = [drawn(name, 3, 0), drawn(name, 3, 1)];
    assert.equal(a.strokes, b.strokes, name);
    assert.notDeepEqual(a.log, b.log, name);
    // Colour lies nearly still: washes would flicker.
    const styles = (log: string[]) => log.filter((l) => l.startsWith('fillStyle'));
    assert.deepEqual(styles(a.log), styles(b.log), name);
  }
});

test('the tremble stays small', () => {
  const at = (frame: number) => {
    const { ctx, points } = notebook();
    stroke(ctx, [[10, 10], [90, 40], [200, 20]], { paints: flat(), seed: 1, frame });
    return points;
  };
  const [a, b] = [at(0), at(1)];
  const far = Math.max(...a.map(([x, y]) => Math.min(...b.map(([u, v]) => Math.hypot(x - u, y - v)))));
  assert.ok(far > 0.2 && far < 5, `${far} px`);
});

test('a line swells and tapers', () => {
  const wide = (line: Parameters<typeof stroke>[2]) => {
    const { ctx, points } = notebook();
    stroke(ctx, [[0, 0], [100, 0]], line);
    const at = (x: number) => {
      const near = points.filter((p) => Math.abs(p[0] - x) < 6).map((p) => p[1]);
      return Math.max(...near) - Math.min(...near);
    };
    return [at(4), at(50), at(96)];
  };
  const base = { paints: flat(), seed: 4, w: 6, tremble: 0 };
  const [start, middle, end] = wide({ ...base, press: (t) => Math.sin(Math.PI * t) });
  assert.ok(middle > 2 * start && middle > 2 * end, `${start} ${middle} ${end}`);
});

test('a broad nib is thick across its angle and thin along it', () => {
  const wide = (to: Pt) => {
    const { ctx, points } = notebook();
    stroke(ctx, [[0, 0], to], { paints: flat(), seed: 2, w: 8, tremble: 0, nib: { angle: Math.PI / 4, thin: 0.15 } });
    const long = Math.hypot(...to);
    // how far the outline reaches to both sides of the line
    const off = points.map(([x, y]) => (x * to[1] - y * to[0]) / long);
    return Math.max(...off) - Math.min(...off);
  };
  assert.ok(wide([70, -70]) > 4 * wide([70, 70]), `${wide([70, -70])} px and ${wide([70, 70])} px`);
});

test('hatching fills the whole shape and nothing else', () => {
  const { ctx, points } = notebook();
  const pen = new Pen(ctx, flat(), { scale: 100, seed: 1 });
  const shape = disc(random(1), 0, 0, 50);
  pen.hatch(shape, { gap: 4, dark: () => 0.8 });
  pen.lift();
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    assert.ok(points.filter(([x, y]) => x * sx > 5 && y * sy > 5).length > points.length / 8, `quarter ${sx} ${sy}`);
  }
  const wider = shape.map(([x, y]): Pt => [x * 1.09, y * 1.09]);
  assert.deepEqual(points.filter(([x, y]) => !inside(wider, x, y)), []);
});

test('light leaves the paper bare and shade is ruled close', () => {
  const { ctx, points } = notebook();
  const pen = new Pen(ctx, flat(), { scale: 100, seed: 1 });
  pen.hatch([[0, 0], [100, 0], [100, 40], [0, 40]], { gap: 4, dark: (x) => x / 100 });
  assert.equal(points.filter(([x]) => x < 4).length, 0);
  assert.ok(points.filter(([x]) => x > 60).length > 0);
});

test('fur and wool are ragged outside and repeat for the same seed', () => {
  const body = disc(random(1), 0, 0, 30, 20);
  for (const coat of [fur, wool]) {
    const once = () => {
      const { ctx, log } = notebook();
      const pen = new Pen(ctx, flat(), { scale: 170, seed: 9 });
      const edge = coat(pen, body, { pigment: 'hair' });
      pen.lift();
      return { edge, log };
    };
    const { edge, log } = once();
    assert.deepEqual(log, once().log);
    assert.ok(edge.filter(([x, y]) => !inside(body, x, y)).length > edge.length / 4);
  }
});

test('noise is smooth and stays between -1 and 1', () => {
  for (let x = -30; x < 2000; x += 0.37) {
    assert.ok(Math.abs(sway(x)) <= 1);
    assert.ok(Math.abs(sway(x) - sway(x + 0.01)) < 0.05);
  }
});
