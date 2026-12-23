import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approachHole, FAR, lens } from './approach.ts';
import { fold, LANDS, NO_FOLD, parcelWay, POP } from './fold.ts';
import { Body, tumble } from './react.ts';
import { layersOf, MOST, packed, slotOf } from './stack.ts';

test('the pile is tidy: no two parcels in one place, and each lies on two others', () => {
  const taken = new Set<string>();
  for (let i = 0; i < MOST; i++) {
    const { x, row } = slotOf(i);
    const key = `${x},${row}`;
    assert.ok(!taken.has(key), `${i} lies in another`);
    taken.add(key);
    if (row > 0) for (const d of [-0.5, 0.5]) assert.ok(taken.has(`${x + d},${row - 1}`), `${i} hangs in the air`);
  }
});

test('a pile of more parcels is higher, but never larger than the background has room for', () => {
  let was = 9;
  for (const n of [1, 5, 20, 60, 120, MOST]) {
    const k = packed(n);
    assert.ok(k > 0 && k <= was);
    was = k;
    assert.ok(layersOf(n) >= 1);
  }
  assert.ok(layersOf(MOST) * 74 * packed(MOST) < 1000);
});

test('a fold begins and ends with a bus as it always was', () => {
  assert.equal(fold(0), NO_FOLD);
  assert.equal(fold(1), NO_FOLD);
  const [a, b] = [fold(1e-6), fold(1 - 1e-6)];
  for (const f of [a, b]) for (const v of [f.sx - 1, f.sy - 1, f.rot, f.hop]) assert.ok(Math.abs(v) < 0.02, String(v));
});

test('a fold squeezes in three heaves, empties the bus at the pop, and nothing jumps meanwhile', () => {
  const tight = fold(POP - 1e-4);
  assert.ok(tight.sx < 0.6 && tight.sy > 1.05 && !tight.empty && tight.lace >= 4.9);
  assert.ok(fold(POP).empty);
  for (let t = 0.001; t < 1; t += 0.001) {
    if (Math.abs(t - POP) < 0.002) continue;
    const [f, g] = [fold(t), fold(t + 0.001)];
    if (f.phase === 'none' || g.phase === 'none') continue;
    assert.ok(Math.abs(f.sx - g.sx) < 0.03, `sx jumps at ${t}`);
  }
});

test('the parcel leaves with the pop and has arrived when it lands', () => {
  assert.equal(parcelWay(POP - 0.01), 0);
  assert.equal(parcelWay(LANDS), 3);
  let was = 0;
  for (let t = 0; t <= 1; t += 0.01) {
    const way = parcelWay(t);
    assert.ok(way >= was);
    was = way;
  }
});

test('after a burst everything lies where it was', () => {
  for (let n = 0; n < 40; n++) {
    const still = tumble(4, n * 90, n, 1, 3);
    assert.deepEqual(still, { y: 0, rot: 0, flat: 0 });
    for (let t = 0; t < 2; t += 1 / 60) assert.ok(tumble(t, n * 90, n, 1, 3).y <= 1e-9, 'nothing goes through the floor');
  }
});

test('a body at rest comes to rest', () => {
  const b = new Body();
  b.burst(300);
  b.shock(1);
  b.sigh();
  for (let i = 0; i < 60 * 12; i++) b.step(1 / 60, { press: 0, outer: 0, inner: 0, dice: () => 0.5 });
  for (const v of [b.rise.value, b.swing.value, b.slide.value, b.quake, b.flash, b.press]) assert.ok(Math.abs(v) < 0.01, String(v));
});

test('things slide forward when the big bus brakes, and back when it pulls away', () => {
  const go = (from: number, to: number): number => {
    const b = new Body();
    let peak = 0;
    for (let i = 0; i < 40; i++) {
      b.step(1 / 60, { press: 0, outer: from + ((to - from) * Math.min(i, 30)) / 30, inner: 0, dice: () => 0.5 });
      if (i > 2 && Math.abs(b.slide.value) > Math.abs(peak)) peak = b.slide.value;
    }
    return peak;
  };
  assert.ok(go(0, 1) < -5);
});

test('the flight through the window only ever goes forward', () => {
  assert.ok(Math.abs(approachHole(0) - FAR) < 1e-9);
  assert.ok(Math.abs(approachHole(1)) < 1e-9);
  let was = 0;
  for (let t = 0; t <= 1; t += 0.02) {
    const k = lens(approachHole(t), 0.1);
    assert.ok(k > was);
    was = k;
  }
});
