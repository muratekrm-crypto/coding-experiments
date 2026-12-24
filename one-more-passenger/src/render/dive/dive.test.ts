import assert from 'node:assert/strict';
import { test } from 'node:test';
import { after, backOff, beyond, PANE, type Place, RIM, rim, sight, undo } from './lens.ts';
import { GRIP, gripOf, SECONDS, Way } from './way.ts';

const DT = 1 / 60;
const run = (way: Way, seconds: number, each: () => void = () => {}): void => {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    way.step(DT);
    each();
  }
};
const close = (a: number, b: number, by: number, what = ''): void => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);

test('in and out: the first frame answers, a small overshoot, and there in time', () => {
  const way = new Way(3);
  way.go(1);
  way.step(DT);
  assert.ok(way.gate(1).at > 0.02, 'nothing to be seen in the first frame');
  let most = 0;
  run(way, SECONDS.in, () => (most = Math.max(most, way.gate(1).at)));
  assert.ok(most > 1.02 && most < 1.12, `swings to ${most}`);
  close(way.gate(1).at, 1, 0.05, 'after the time that the rules give');
  run(way, 0.6);
  assert.ok(way.still);
  way.go(0);
  way.step(DT);
  assert.ok(way.gate(1).at < 0.985);
  run(way, SECONDS.out);
  close(way.gate(1).at, 0, 0.05, 'out again');
});

test('the rules say how long it takes, and a burst does not ask', () => {
  const till = (to: number, seconds: number): number => {
    const way = new Way(3);
    way.set(1 - to);
    way.go(to, seconds);
    let t = 0;
    while (Math.abs(way.gate(1).at - to) > 0.12 && t < 5) (way.step(DT), (t += DT));
    return t;
  };
  assert.ok(till(1, 0.45) < 0.62 * till(1, 0.9));
  assert.ok(till(0, 0) < 0.25);
  assert.ok(till(0, 0) < till(0, 0.35));
});

test('nothing ever jumps, whatever the player does and whenever', () => {
  let seed = 7;
  const dice = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const way = new Way(3);
  let was = way.gates.map((g) => g.at);
  for (let i = 0; i < 6000; i++) {
    if (dice() < 0.06) way.go(Math.floor(dice() * 4), [undefined, 0, 0.35, 0.9][Math.floor(dice() * 4)]);
    if (dice() < 0.03) way.lean(dice() * 4 - 2);
    way.step(DT);
    way.gates.forEach((g, k) => {
      assert.ok(Number.isFinite(g.at) && Math.abs(g.at - was[k]!) < 0.2, `gate ${k} from ${was[k]} to ${g.at}`);
      assert.ok(g.at >= -0.05 && g.at <= 1.2);
    });
    was = way.gates.map((g) => g.at);
  }
  way.go(2);
  run(way, 4);
  assert.deepEqual(way.gates.map((g) => Math.round(g.at * 100) / 100), [1, 1, 0]);
  assert.ok(way.still);
});

test('who turns round halfway never sees the other side', () => {
  const way = new Way(3);
  way.go(1);
  run(way, 0.25);
  const { at } = way.gate(1);
  way.go(0);
  let most = 0;
  run(way, 1.2, () => (most = Math.max(most, way.gate(1).at)));
  assert.ok(most < at + 0.12, `went on from ${at} to ${most}`);
  assert.ok(way.still);
  assert.ok(!way.news.some((n) => n.what === 'pop'));
});

test('two windows, one after the other, in both directions', () => {
  const way = new Way(3);
  way.go(2);
  run(way, 2.4, () => assert.ok(way.gate(2).at < 0.06 || way.gate(1).at > 0.9, 'in the second before one is through the first'));
  assert.ok(way.still);
  assert.deepEqual(way.news.filter((n) => n.what === 'pop').map((n) => n.level), [1, 2]);
  way.news.length = 0;
  way.go(0);
  run(way, 2.4, () => assert.ok(way.gate(1).at > 0.9 || way.gate(2).at < 0.3, 'out of the first while one hangs in the second'));
  assert.deepEqual(way.news.filter((n) => n.what === 'pop').map((n) => n.level), [2, 1]);
});

test('before a window with nothing behind it one waits, and goes on when it is there', () => {
  const way = new Way(3);
  let there = false;
  way.open = () => there;
  way.go(1);
  run(way, 2);
  assert.ok(way.gate(1).at > 0.2 && way.gate(1).at < 0.5);
  there = true;
  run(way, 1.6);
  close(way.gate(1).at, 1, 0.01);
});

test('a lean comes back by itself', () => {
  const way = new Way(3);
  let most = 0;
  way.lean(1.9);
  run(way, 1.2, () => (most = Math.max(most, way.gate(1).at)));
  assert.ok(most > 0.03 && most < 0.2, `${most}`);
  close(way.gate(1).at, 0, 0.01);
});

test('the rubber holds on only while one is in it', () => {
  assert.equal(gripOf({ at: 0.3, speed: 3 }), 0);
  assert.equal(gripOf({ at: 0.9, speed: 0 }), 0);
  assert.equal(gripOf({ at: 1.05, speed: 1 }), 0);
  assert.ok(gripOf({ at: GRIP.to, speed: 1 }) > 0.9);
});

const BOXES = [[1920, 1080], [1440, 1080], [2560, 1080], [1920, 1440], [1920, 822]].map(([width, height]) => ({ x: 960 - width! / 2, y: 540 - height! / 2, width: width!, height: height! }));
const PLACES: Place[] = [{ x: 1207, y: 490, size: 0.3 }, { x: 1210, y: 410, size: 0.21, turn: 0.04 }, { x: 420, y: 760, size: 0.14 }];

test('it begins as the window in the skin and ends as the picture itself', () => {
  for (const box of BOXES) for (const p of PLACES) {
    const a = sight(0, p, box, -9);
    close(a.x, p.x, 0.01, 'x');
    close(a.y, p.y, 0.01, 'y');
    close(a.w, PANE.w * p.size, 0.01, 'w');
    close(a.h, PANE.h * p.size, 0.01, 'h');
    close(a.outside.k, 1, 1e-6, 'the world outside');
    close(a.turn, p.turn ?? 0, 1e-9, 'turn');
    const z = sight(1, p, box, -9);
    close(z.inside.k, 1, 1e-6, 'the world inside');
    close(z.inside.x, 0, 0.01, 'its place');
    close(z.inside.y, 0, 0.01, 'its place');
    close(z.zoom, 1, 1e-6, 'its camera');
    close(z.w, box.width / 2 + 9, 0.01, 'the rubber stands outside of the picture');
    close(z.h, box.height / 2 + 9, 0.01, 'the rubber stands outside of the picture');
  }
});

test('on the way there is never an empty corner: outside fills the picture, inside fills the hole', () => {
  for (const box of BOXES) for (const p of PLACES) for (let at = 0; at <= 1.0001; at += 0.02) {
    const q = sight(at, p, box, 20);
    const [r, b] = [box.x + box.width, box.y + box.height];
    const o = q.outside;
    assert.ok(o.k * box.x + o.x <= box.x + 0.01 && o.k * r + o.x >= r - 0.01 && o.k * box.y + o.y <= box.y + 0.01 && o.k * b + o.y >= b - 0.01, `outside at ${at}`);
    const i = q.inside;
    const [left, right] = [Math.max(box.x, q.x - q.w), Math.min(r, q.x + q.w)];
    const [top, bottom] = [Math.max(box.y, q.y - q.h), Math.min(b, q.y + q.h)];
    assert.ok(i.k * box.x + i.x <= left + 0.5 && i.k * r + i.x >= right - 0.5 && i.k * box.y + i.y <= top + 0.5 && i.k * b + i.y >= bottom - 0.5, `inside at ${at}`);
  }
});

test('every moment grows by nearly the same factor: no jump in scale at any place of the way', () => {
  for (const p of PLACES) {
    let was = sight(0, p, BOXES[0]!, -9);
    for (let at = 0.01; at <= 1.2; at += 0.01) {
      const q = sight(at, p, BOXES[0]!, -9);
      for (const [a, b] of [[was.w, q.w], [was.outside.k, q.outside.k], [was.inside.k * was.zoom, q.inside.k * q.zoom]] as const) assert.ok(b / a > 0.999 && b / a < 1.05, `${b / a} at ${at}`);
      was = q;
    }
  }
  assert.equal(backOff(0), 1);
  assert.equal(backOff(0.4), 1);
  assert.ok(backOff(-0.05) > 0.85 && backOff(-0.05) < 1);
});

test('moves can be undone', () => {
  const a = { k: 2.5, x: 30, y: -7 };
  const back = after(undo(a), a);
  close(back.k, 1, 1e-9);
  close(back.x, 0, 1e-9);
  close(back.y, 0, 1e-9);
});

test('the rim lies on its rounded rectangle, all the way round, and looks outwards', () => {
  const o = { x: new Float32Array(RIM), y: new Float32Array(RIM), nx: new Float32Array(RIM), ny: new Float32Array(RIM) };
  rim(400, 250, 90, o);
  let turn = 0;
  for (let i = 0; i < RIM; i++) {
    close(beyond(o.x[i]!, o.y[i]!, 400, 250, 90), 0, 0.01, `point ${i}`);
    close(Math.hypot(o.nx[i]!, o.ny[i]!), 1, 1e-4, `way out ${i}`);
    assert.ok(beyond(o.x[i]! + o.nx[i]! * 5, o.y[i]! + o.ny[i]! * 5, 400, 250, 90) > 4.9);
    const k = (i + 1) % RIM;
    const step = o.x[i]! * o.y[k]! - o.x[k]! * o.y[i]!;
    assert.ok(step >= -0.01, `goes back at ${i}`);
    turn += step;
  }
  close(turn / 2, 4 * 400 * 250 - (4 - Math.PI) * 90 * 90, 200, 'its area');
});
