import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../engine/rng.ts';
import { hits, INSIDE, LOOSE, OUTSIDE, RAYS, SqueezeWorld, traceOutline, type Bean, type SqueezeEvent } from './index.ts';
import { miniBus } from './testbus.ts';

const DT = 1 / 120;
const run = (w: SqueezeWorld, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds * 120); i++) w.step(DT);
};

function areaOf(b: Bean): number {
  let a = 0;
  for (let k = 0; k < RAYS; k++) a += b.ray[k]! * b.ray[(k + 1) % RAYS]!;
  return a * 0.5 * Math.sin((2 * Math.PI) / RAYS);
}

function crowd(n: number, opts: { seed?: number; open?: number; lo?: number; hi?: number } = {}): SqueezeWorld {
  const { seed = 3, open = 0, lo = 28, hi = 66 } = opts;
  const rng = new Rng(seed);
  const w = new SqueezeWorld({ container: miniBus(1, open), groundY: 960, minX: -200, maxX: 2100, seed });
  for (let i = 0; i < n; i++) w.add({ x: rng.range(700, 1700), y: rng.range(280, 740), rest: rng.range(lo, hi), layer: INSIDE });
  return w;
}

test('one person stands still and upright, a little flat below, at full area', () => {
  const w = new SqueezeWorld({ groundY: 960 });
  const b = w.add({ x: 300, y: 850, rest: 50, tilt: 0.8 });
  run(w, 4);
  assert.ok(Math.abs(b.tilt) < 0.01 && Math.hypot(b.vx, b.vy) < 0.5);
  assert.ok(Math.abs(areaOf(b) / (Math.PI * 2500) - 1) < 0.04, `area ${areaOf(b) / (Math.PI * 2500)}`);
  assert.ok(b.y + b.ray[RAYS / 4]! <= 961 && b.y + b.ray[RAYS / 4]! > 950, 'feet on the street');
  assert.ok(b.squeeze < 0.15, `squeeze ${b.squeeze}`);
});

test('two people pressed together share one line, without gap or overlap', () => {
  const w = new SqueezeWorld({ groundY: 960, minX: 100, maxX: 900 });
  const a = w.add({ x: 430, y: 900, rest: 60 });
  const b = w.add({ x: 520, y: 900, rest: 45 });
  const right = w.addPusher({ angle: Math.PI, half: 70, radius: 10, force: 1 });
  const left = w.addPusher({ angle: 0, half: 70, radius: 10, force: 1 });
  left.place(360, 890);
  right.place(590, 890);
  left.moveTo(395, 890);
  right.moveTo(555, 890);
  run(w, 3);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  let touching = 0;
  for (let k = 0; k < RAYS; k++) {
    // Follow a ray of a to its tip; the tip must lie on b's outline wherever they touch.
    const t = (k * 2 * Math.PI) / RAYS;
    if (Math.cos(t - angle) < 0.93) continue;
    const x = a.x + Math.cos(t) * a.ray[k]!;
    const y = a.y + Math.sin(t) * a.ray[k]!;
    let gap = -4;
    while (gap < 20 && !hits(b, x + ((b.x - x) / d) * gap, y + ((b.y - y) / d) * gap)) gap += 0.25;
    assert.ok(gap > -1 && gap < 6, `ray ${k}: gap ${gap}`);
    touching++;
  }
  assert.ok(touching >= 3);
});

test('a full bus comes to rest, keeps everybody in, and squeezes them', () => {
  const w = crowd(100);
  run(w, 9);
  const fastest = Math.max(...w.beans.map((b) => Math.hypot(b.vx, b.vy)));
  assert.ok(fastest < 8, `still moving at ${fastest}`);
  assert.equal(w.count(INSIDE), 100);
  const c = w.container!;
  assert.ok(w.pressure > 0.2 && Math.max(...c.bulge.subarray(0, c.n)) > 8, `pressure ${w.pressure}`);
});

test('outlines at rest do not shiver', () => {
  // A buzz shows in some crowds only, so look at several, for longer than one cycle of it.
  for (const seed of [1, 3, 5]) {
    const w = crowd(100, { seed });
    run(w, 12);
    let most = 0;
    for (let i = 0; i < 6; i++) {
      const before = w.beans.map((b) => [...b.ray]);
      w.step(DT);
      w.beans.forEach((b, n) => b.ray.forEach((r, k) => (most = Math.max(most, Math.abs(r - before[n]![k]!)))));
    }
    assert.ok(most < 0.05, `seed ${seed}: a ray moves ${most} per step`);
  }
});

test('the same seed gives the same future', () => {
  const play = (): number[] => {
    const w = crowd(60, { seed: 11, open: 1 });
    const out: number[] = [];
    run(w, 0.5);
    w.impulse(700, 700, 500, 1500);
    run(w, 0.5);
    w.burst(1);
    run(w, 1);
    for (const b of w.beans) out.push(b.x, b.y, b.tilt, b.ray[3]!);
    return out;
  };
  assert.deepEqual(play(), play());
});

test('breathing in presses, breathing out makes room', () => {
  const w = crowd(105);
  run(w, 5);
  const normal = w.pressure;
  w.breath = 1.1;
  run(w, 2);
  const full = w.pressure;
  w.breath = 0.88;
  run(w, 2);
  assert.ok(full > normal * 1.2 && w.pressure < normal * 0.8, `${w.pressure} < ${normal} < ${full}`);
});

test('a hand squashes somebody through the door: stuck, then a pop, and the others feel it', () => {
  const w = crowd(75, { open: 1 });
  run(w, 5);
  const door = w.container!.opening('door')!;
  const b = w.add({ x: door.cx - 100, y: door.cy, rest: 76, layer: OUTSIDE });
  const hand = w.addPusher({ force: 3, only: b.id });
  hand.place(door.cx - 220, door.cy);
  const events: SqueezeEvent[] = [];
  let strain = 0;
  let waist = Infinity;
  w.drain(() => {});
  let shaken = 0;
  for (let i = 0; i < 360; i++) {
    hand.moveTo(Math.min(door.cx - 20, hand.toX + 1.2), door.cy);
    w.step(DT);
    w.drain((e) => void events.push({ ...e }));
    if (door.guest === b.id) {
      strain = Math.max(strain, door.strain);
      if (Math.abs(door.through) < 0.1) waist = Math.min(waist, b.ray[7]! + b.ray[21]!);
    }
    if (events.some((e) => e.kind === 'pop')) {
      shaken = Math.max(shaken, ...w.beans.filter((q) => q !== b && Math.hypot(q.x - b.x, q.y - b.y) < 200).map((q) => Math.hypot(q.vx, q.vy)));
    }
  }
  const pop = events.find((e) => e.kind === 'pop');
  assert.ok(pop && pop.a === b.id && pop.inward && pop.opening === 'door', 'pop');
  assert.equal(b.layer, INSIDE);
  assert.ok(strain > 0.3, `strain ${strain}`);
  assert.ok(waist < door.gap + 4, `waist ${waist} in a gap of ${door.gap}`);
  assert.ok(shaken > 40, `neighbours move at ${shaken}`);
  run(w, 3);
  assert.equal(w.count(INSIDE), 76, 'they stay in, though the door is open');
});

test('a shut door holds against anything', () => {
  const w = crowd(110);
  const rng = new Rng(2);
  for (let i = 0; i < 600; i++) {
    if (i % 10 === 0) w.impulse(rng.range(700, 1700), rng.range(300, 800), 500, 3000);
    w.step(DT);
  }
  assert.equal(w.count(INSIDE), 110);
  for (const b of w.beans) assert.ok(w.container!.contains(b.x, b.y));
});

test('a door that shuts on somebody puts them on one side', () => {
  const w = crowd(20, { open: 1 });
  const door = w.container!.opening('door')!;
  const b = w.add({ x: door.cx - 5, y: door.cy, rest: 60, layer: OUTSIDE });
  run(w, 0.05);
  w.container!.setOpen('door', 0);
  run(w, 2);
  assert.equal(w.container!.contains(b.x, b.y), b.layer === INSIDE);
  assert.ok(Math.abs(b.x - door.cx) > 20);
});

test('a burst throws everybody out; they land, sit up and calm down', () => {
  const w = crowd(50);
  run(w, 2);
  w.burst(1);
  assert.equal(w.count(INSIDE), 0);
  let landed = 0;
  let rolled = 0;
  for (let i = 0; i < 9 * 120; i++) {
    w.step(DT);
    w.drain((e) => void (landed += e.kind === 'ground' ? 1 : 0));
    rolled = Math.max(rolled, ...w.beans.map((b) => Math.abs(b.tilt)));
  }
  assert.ok(landed > 25, `${landed} landings`);
  assert.ok(rolled > 2.5, 'nobody went head over heels');
  for (const b of w.beans) assert.ok(b.y < 960 && b.limp < 0.01 && Math.abs(b.tilt) < 1, `${b.id}: limp ${b.limp}, tilt ${b.tilt}`);
  w.mend();
  run(w, 1);
  assert.equal(w.count(INSIDE), 0);
  assert.ok(w.beans.every((b) => b.layer === LOOSE || !w.container!.contains(b.x, b.y)));
});

test('the bus can grow, shrink and move its door with people in it', () => {
  const w = crowd(60, { open: 1 });
  run(w, 2);
  const before = w.pressure;
  const c = w.container!;
  c.reshape(miniBus(0.8, 1), 0.5);
  run(w, 2);
  assert.ok(w.pressure > before);
  for (const b of w.beans) assert.ok(c.contains(b.x, b.y));
  c.reshape(miniBus(1.3, 0), 0.5);
  run(w, 2);
  assert.equal(w.count(INSIDE), 60);
  assert.equal(c.opening('door')!.open, 0);
  assert.ok(Math.abs(c.restArea / (1560 * 819) - 1) < 0.03);
});

test('grab, walk, resize, remove, pick', () => {
  const w = new SqueezeWorld({ groundY: 960 });
  const a = w.add({ x: 300, y: 900, rest: 50 });
  const b = w.add({ x: 700, y: 900, rest: 50 });
  w.grab(a.id, 300, 500);
  run(w, 1.5);
  assert.ok(Math.hypot(a.x - 300, a.y - 500) < 15, `held at ${a.x}, ${a.y}`);
  w.release(a.id);
  w.walk(b.id, 500);
  w.resize(b.id, 70);
  run(w, 3);
  assert.ok(a.y > 890 && Math.abs(b.x - 500) < 5 && b.rest === 70, `walked to ${b.x}`);
  assert.equal(w.pick(b.x, b.y), b);
  assert.equal(w.pick(1200, 200), undefined);
  w.remove(b.id);
  assert.equal(w.beans.length, 1);
  assert.equal(w.get(b.id), undefined);
});

test('the traced outline passes through the ray tips', () => {
  const w = new SqueezeWorld({ groundY: 960 });
  const b = w.add({ x: 300, y: 900, rest: 50 });
  run(w, 1);
  const pts: number[] = [];
  assert.equal(traceOutline(b, pts, 3), RAYS * 3);
  for (let k = 0; k < RAYS; k++) assert.ok(Math.abs(Math.hypot(pts[k * 6]! - b.x, pts[k * 6 + 1]! - b.y) - b.ray[k]!) < 1e-3);
});
