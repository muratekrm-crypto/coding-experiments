import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NODES as FEEL } from '../crowd/floor.ts';
import { Net } from '../crowd/net.ts';
import { BellyBody, VENTS, type Drive } from './body.ts';
import { CAB_TALL, RING, SIZE, sizeFor } from './shape.ts';

const DT = 1 / 60;
const rest = (size: number, strain: number, more: Partial<Drive> = {}): BellyBody => {
  const b = new BellyBody();
  b.settle({ size, strain, ...more });
  return b;
};
const run = (b: BellyBody, d: Drive, seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) b.step(d, DT);
};
const topOf = (p: ArrayLike<number>): number => {
  let y = 0;
  for (let i = 1; i < p.length; i += 2) y = Math.min(y, p[i]!);
  return -y;
};
const area = (p: ArrayLike<number>): number => {
  let a = 0;
  for (let i = 0, n = p.length; i < n; i += 2) a += p[i]! * p[(i + 3) % n]! - p[(i + 2) % n]! * p[i + 1]!;
  return Math.abs(a / 2);
};
/** Even-odd: is the place inside the ring? */
const inside = (p: ArrayLike<number>, x: number, y: number): boolean => {
  let odd = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
};
const crossings = (p: ArrayLike<number>, x: number): number => {
  let n = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i]! > x !== p[j]! > x) n++;
  return n;
};
/** The same numbers every time, without Math.random. */
const dice = (seed: number): (() => number) => {
  let s = seed;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
};

test('people make size: tin at a hundred, dough at two thousand, thirty cabs at a million', () => {
  assert.ok(Math.abs(sizeFor(100) - SIZE.tin) < 0.01);
  assert.ok(Math.abs(sizeFor(2000) - SIZE.dough) < 0.01);
  assert.ok(Math.abs(sizeFor(1e6) - SIZE.all) < 0.1);
  for (let n = 1; n < 1e6; n *= 1.7) assert.ok(sizeFor(n * 1.7) >= sizeFor(n));
});

test('it is as tall as it was asked to be, at any size and strain', () => {
  for (const size of [1.43, 2, 2.7, 3.5, 6, 11, 30]) for (const strain of [0, 0.3, 0.6, 1]) {
    const tall = topOf(rest(size, strain).skin) / CAB_TALL / size;
    assert.ok(tall > 0.8 && tall < 1.13, `size ${size}, strain ${strain}: ${tall.toFixed(2)}`);
  }
});

test('the window lies inside the skin and above the street', () => {
  for (const size of [1.43, 2, 2.7, 3.5, 6, 11, 30]) for (const strain of [0, 0.5, 1]) {
    const b = rest(size, strain);
    for (let i = 0; i < RING; i += 2) {
      assert.ok(inside(b.skin, b.pane[i * 2]!, b.pane[i * 2 + 1]!), `size ${size}, strain ${strain}, place ${i}`);
      assert.ok(b.pane[i * 2 + 1]! < 0 && b.skin[i * 2 + 1]! < 0);
    }
  }
});

test('the crowd can stand in it: lines straight up meet the window twice', () => {
  for (const size of [1.43, 2, 2.7, 3.5, 11, 30]) for (const strain of [0.2, 0.6, 0.95]) {
    const b = rest(size, strain);
    const { w } = b.m;
    for (let u = 0.03; u < 0.97; u += 0.02) {
      assert.equal(crossings(b.pane, -u * w), 2, `size ${size}, strain ${strain}, ${u.toFixed(2)} behind the cab`);
    }
  }
});

// One and not none: at 2,000 people and strain 0.8 or 0.9 number 1702 stands right behind a neighbour, in the middle of the crowd.
test('everybody finds a place in the window; at most one is hidden by a neighbour', () => {
  const feel = new Float32Array(FEEL * 4);
  for (const n of [100, 300, 800, 2000, 20_000]) for (const strain of [0.2, 0.6, 0.8, 0.95]) {
    const c = new Net();
    c.n = n;
    c.floor.set(rest(sizeFor(n), strain).pane, n, 'left');
    c.lay();
    c.write(feel);
    assert.ok(c.census().missing.length <= 1, `${n} people, strain ${strain}`);
  }
});

test('the same pushes give the same belly, and frames may be of any length', () => {
  const play = (dt: number): BellyBody => {
    const b = rest(2.7, 0.5);
    b.shove(b.door().i, -400, 1500, -200, 200);
    const n = Math.round(1.5 / dt);
    for (let i = 0; i < n; i++) b.step({ size: 2.9, strain: 0.7, ax: -900 }, dt);
    return b;
  };
  assert.deepEqual([...play(DT).skin], [...play(DT).skin]);
  const [a, b] = [play(1 / 60), play(1 / 30)];
  for (let i = 0; i < RING * 2; i++) assert.ok(Math.abs(a.skin[i]! - b.skin[i]!) < 3, `place ${i}: ${a.skin[i]! - b.skin[i]!}`);
});

test('nothing makes it explode, and it comes to rest again', () => {
  const next = dice(7);
  const b = rest(3.2, 0.6);
  const d: Drive = { size: 3.2, strain: 0.6 };
  const blow = new Float64Array(VENTS.length);
  for (let i = 0; i < 1500; i++) {
    if (i % 40 === 0) b.shove(-next() * 2600, -next() * 1900, (next() - 0.5) * 6000, (next() - 0.5) * 6000, 100 + 300 * next());
    if (i % 90 === 0) {
      blow[Math.floor(next() * 5)] = next();
      d.press = next() < 0.5 ? null : { x: -next() * 2600, y: -next() * 1900, r: 100 + 200 * next(), force: next() };
      d.size = 1.4 + next() * 4;
      d.strain = next();
      d.ax = (next() - 0.5) * 5000;
    }
    b.step({ ...d, blow }, next() < 0.1 ? 0.05 : DT);
    for (const v of b.skin) assert.ok(Number.isFinite(v) && Math.abs(v) < 12000, `frame ${i}: ${v}`);
  }
  run(b, { size: 3.2, strain: 0.6 }, 14);
  const calm = rest(3.2, 0.6);
  for (let i = 0; i < RING * 2; i++) assert.ok(Math.abs(b.skin[i]! - calm.skin[i]!) < 4, `place ${i}: ${b.skin[i]! - calm.skin[i]!}`);
});

test('a dent here is a bulge there', () => {
  const b = rest(2.7, 0.4);
  const before = b.skin.slice();
  const i = Math.round(b.roofAt(0.5));
  run(b, { size: 2.7, strain: 0.4, press: { x: before[i * 2]!, y: before[i * 2 + 1]!, r: 190, force: 1 } }, 3);
  const out = (k: number): number => (b.skin[k * 2]! - before[k * 2]!) * b.nx[k]! + (b.skin[k * 2 + 1]! - before[k * 2 + 1]!) * b.ny[k]!;
  assert.ok(out(i) < -60, `dent ${out(i)}`);
  const rear = Math.round(RING * 0.04);
  assert.ok(out(rear) > 6, `bulge ${out(rear)}`);
  // What goes in at one place comes out at the others: most of the air stays.
  assert.ok(area(b.skin) > area(before) * 0.93);
});

test('an open neck sucks the skin in around it, and only there', () => {
  const b = rest(2.7, 0.7);
  const before = b.skin.slice();
  const blow = new Float64Array(VENTS.length);
  blow[1] = 1;
  run(b, { size: 2.7, strain: 0.7, blow }, 1.5);
  const moved = (u: number): number => {
    const k = Math.round(u * RING) % RING;
    return (b.skin[k * 2]! - before[k * 2]!) * b.nx[k]! + (b.skin[k * 2 + 1]! - before[k * 2 + 1]!) * b.ny[k]!;
  };
  assert.ok(moved(VENTS[1]) < -30, `at the neck ${moved(VENTS[1])}`);
  assert.ok(Math.abs(moved(0.42)) < Math.abs(moved(VENTS[1])) * 0.6);
});

test('a shove at the tail runs round as a wave: the roof moves later than the door', () => {
  const b = rest(2.7, 0.5);
  const calm = b.skin.slice();
  b.shove(b.skin[0]!, b.skin[1]!, 2400, 0, 200);
  const first = [0, 0];
  const places = [2, Math.round(RING * 0.2)];
  for (let f = 1; f < 120; f++) {
    b.step({ size: 2.7, strain: 0.5 }, DT);
    places.forEach((k, j) => {
      if (!first[j] && Math.hypot(b.skin[k * 2]! - calm[k * 2]!, b.skin[k * 2 + 1]! - calm[k * 2 + 1]!) > 14) first[j] = f;
    });
  }
  assert.ok(first[0]! > 0 && first[1]! > first[0]!, `door ${first[0]}, roof ${first[1]}`);
});

test('the split begins on the walls of the cabin and ends as a belly', () => {
  const tin = [-1206, -740, -900, -790, -300, -790, -26, -740, -26, -200, -1206, -200];
  const b = new BellyBody();
  const d: Drive = { size: 1.6, strain: 0.4 };
  b.start(tin, d);
  for (let i = 0; i < RING; i++) {
    const [x, y] = [b.pane[i * 2]!, b.pane[i * 2 + 1]!];
    let near = 1e9;
    for (let j = 0, k = tin.length - 2; j < tin.length; k = j, j += 2) {
      const [ax, ay, ex, ey] = [tin[k]!, tin[k + 1]!, tin[j]! - tin[k]!, tin[j + 1]! - tin[k + 1]!];
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
      near = Math.min(near, Math.hypot(x - ax - ex * t, y - ay - ey * t));
    }
    assert.ok(near < 2, `place ${i} is ${near} from the tin`);
  }
  run(b, d, 12);
  const calm = rest(1.6, 0.4);
  for (let i = 0; i < RING * 2; i++) assert.ok(Math.abs(b.skin[i]! - calm.skin[i]!) < 3);
});

test('door and necks sit on the skin, at the tail and in the air', () => {
  for (const size of [1.43, 2.7, 3.5, 11, 30]) {
    const b = rest(size, 0.6);
    const d = b.door();
    const p = { x: 0, y: 0, angle: 0 };
    b.at(d.i, 0, p);
    assert.ok(p.x < -0.8 * b.m.w && p.y < -40, `door of size ${size} at ${p.x}, ${p.y}`);
    for (let v = 0; v < VENTS.length; v++) {
      b.vent(v, 50 * b.m.g, p);
      assert.ok(!inside(b.skin, p.x, p.y), `neck ${v} of size ${size} ends inside`);
      assert.ok(p.y < 0, `neck ${v} of size ${size} ends in the street`);
    }
  }
});

test('the weight behind it lifts the cab off its wheel, and only then', () => {
  assert.equal(Math.round(rest(3.5, 0.2).build.lift), 0);
  assert.ok(rest(3.5, 0.95).build.lift > 100);
  assert.ok(rest(3.5, 0.95).cab.y < rest(3.5, 0.2).cab.y - 60);
});
