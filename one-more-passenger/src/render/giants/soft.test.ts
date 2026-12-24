import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOLDED, REST, SoftBody, type Doorway, type Drive, type SoftSpec } from './soft.ts';

const twice = (...p: number[]): number[] => p.flatMap((_, i) => (i % 2 ? [] : [p[i]!, p[i + 1]!, p[i]!, p[i + 1]!]));
/** A line with points every few units, as the giants have it. */
const fine = (s: readonly number[]): number[] => {
  const out: number[] = [];
  for (let i = 0; i < s.length; i += 2) {
    const j = (i + 2) % s.length;
    const n = Math.max(1, Math.ceil(Math.hypot(s[j]! - s[i]!, s[j + 1]! - s[i + 1]!) / 20));
    for (let k = 0; k < n; k++) out.push(s[i]! + ((s[j]! - s[i]!) * k) / n, s[i + 1]! + ((s[j + 1]! - s[i + 1]!) * k) / n);
  }
  return out;
};
const BOAT: SoftSpec = { box: [-650, -560, 650, 40], outline: fine([-600, 0, -600, -300, -200, -240, -200, -440, 500, -440, 500, -240, 590, -240, 560, 0]) };
const TOWER: SoftSpec = { box: [-260, -1160, 260, 30], outline: fine([-192, 0, -192, -1070, 192, -1070, 192, 0]), upright: true, floors: 9, floor: 78 };
const WAY: Doorway = { x: 0, y: 740, angle: -1.05, half: 100 };
const STREET = 985;
const drive = (spec: SoftSpec, o: Partial<Drive> = {}): Drive => ({ ...REST, y: STREET, way: { ...WAY }, x: SoftBody.stand(spec, WAY, o.folds ?? 0), ...o });
const run = (b: SoftBody, d: Drive, seconds: number, dt = 1 / 60, each?: () => void): void => {
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    b.step(d, dt);
    each?.();
  }
};
const outline = (b: SoftBody, spec: SoftSpec): { x: number; y: number }[] => {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < spec.outline.length; i += 2) {
    const p = { x: 0, y: 0 };
    b.at(spec.outline[i]!, spec.outline[i + 1]!, p);
    out.push(p);
  }
  return out;
};
const lowest = (b: SoftBody, spec: SoftSpec): number => Math.max(...outline(b, spec).map((p) => p.y));
let seed = 1;
const dice = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;

for (const [name, spec] of [['boat', BOAT], ['tower', TOWER]] as const) {
  test(`${name}: stands where it is told to, as it is drawn`, () => {
    const b = new SoftBody(spec);
    const d = drive(spec, { x: 300 });
    b.settle(d);
    run(b, d, 1);
    for (const [i, p] of outline(b, spec).entries()) {
      assert.ok(Math.abs(p.x - 300 - spec.outline[i * 2]!) < 14, `x ${p.x}`);
      assert.ok(Math.abs(p.y - STREET - spec.outline[i * 2 + 1]!) < 16, `y ${p.y}`);
    }
  });

  test(`${name}: the same in every run, and at 30, 60 and 144 pictures a second`, () => {
    const at = [1 / 30, 1 / 60, 1 / 144, 1 / 60].map((dt) => {
      const b = new SoftBody(spec);
      const d = drive(spec);
      b.settle(d);
      b.kick(b.palm.x, b.palm.y, 900, 0);
      Object.assign(d, { door: 0.4, press: 1 });
      run(b, d, 1, dt);
      return b.now.slice();
    });
    assert.deepEqual(at[1], at[3]);
    for (const other of [at[0]!, at[2]!]) for (let i = 0; i < other.length; i++) assert.ok(Math.abs(other[i]! - at[1]![i]!) < 3, `${i}: ${other[i]} and ${at[1]![i]}`);
  });

  test(`${name}: half in, it has a waist no wider than the door, and a face outside`, () => {
    const b = new SoftBody(spec);
    const d = drive(spec, { press: 1 });
    b.settle(d);
    Object.assign(d, { door: 0.5 });
    run(b, d, 1.5);
    const [c, s] = [Math.cos(WAY.angle), Math.sin(WAY.angle)];
    const seen = outline(b, spec).map((p, i) => ({
      along: spec.outline[i * 2 + (spec.upright ? 1 : 0)]!,
      u: (p.x - WAY.x) * c + (p.y - WAY.y) * s,
      v: (p.y - WAY.y) * c - (p.x - WAY.x) * s,
    }));
    // The slice of the building that is just passing the door, on both sides, lies between the lips.
    const first = seen.filter((p) => Math.abs(p.v) < WAY.half).sort((p, q) => Math.abs(p.u) - Math.abs(q.u))[0]!;
    const slice = seen.filter((p) => Math.abs(p.along - first.along) < 24);
    assert.ok(slice.length >= 2);
    for (const p of slice) assert.ok(Math.abs(p.v) < WAY.half * 0.92, `the waist is ${p.v}`);
    assert.ok(seen.filter((p) => p.u > 60).length > 8 && seen.filter((p) => p.u < -60).length > 8);
  });

  test(`${name}: goes in altogether, the last bit by itself`, () => {
    const b = new SoftBody(spec);
    const d = drive(spec, { press: 1 });
    b.settle(d);
    for (const door of [0.3, 0.6, 0.85]) {
      d.door = door;
      run(b, d, 0.5);
      assert.equal(b.gone, -1);
    }
    d.door = 1;
    run(b, d, 0.6);
    assert.ok(b.gone > 0.2, `gone ${b.gone}`);
    d.door = 0;
    run(b, d, 1.5);
    assert.equal(b.gone, -1);
  });

  test(`${name}: a shove that fails throws it back to where it stood, and never under the street`, () => {
    const b = new SoftBody(spec);
    const d = drive(spec);
    b.settle(d);
    const before = outline(b, spec);
    Object.assign(d, { door: 0.45, press: 1 });
    run(b, d, 0.9);
    Object.assign(d, { door: 0, press: 0 });
    let far = 0;
    run(b, d, 3, 1 / 60, () => {
      far = Math.max(far, before[0]!.x - outline(b, spec)[0]!.x);
      assert.ok(lowest(b, spec) < STREET + 14, `${lowest(b, spec) - STREET} under the street`);
    });
    assert.ok(far > 12, `it swings back beyond its place: ${far}`);
    for (const [i, p] of outline(b, spec).entries()) assert.ok(Math.hypot(p.x - before[i]!.x, p.y - before[i]!.y) < 14);
  });

  test(`${name}: thrown out of the bus, it rolls and sits up at its place`, () => {
    for (const spin of [-9, -5, 3, 7]) {
      const b = new SoftBody(spec);
      const d = drive(spec, { way: null, x: -900 });
      b.settle(d);
      b.tumble(0, 700, -900, -1200, spin);
      assert.ok(b.tumbling);
      let t = 0;
      run(b, d, 5, 1 / 60, () => {
        if (b.tumbling) t += 1 / 60;
        assert.ok(lowest(b, spec) < STREET + 70, `${lowest(b, spec) - STREET} under the street`);
      });
      assert.ok(t > 0.5 && t < 2.8, `spin ${spin}: up after ${t} s`);
      assert.ok(b.thud > 300);
      const p = { x: 0, y: 0 };
      b.at(0, 0, p);
      assert.ok(Math.hypot(p.x + 900, p.y - STREET) < 14, `${p.x} ${p.y}`);
    }
  });

  test(`${name}: whatever one does to it, it stays in one piece`, () => {
    const b = new SoftBody(spec);
    const d = drive(spec);
    b.settle(d);
    for (let i = 0; i < 900; i++) {
      if (dice() < 0.06) {
        Object.assign(d, { door: dice() < 0.3 ? Math.round(dice()) : dice(), press: dice() * 1.2, breath: dice() * 2 - 1, lean: dice() * 2 - 1, folds: dice() * 9, slump: dice(), inside: 0.4 + dice() * 0.5, x: -900 + dice() * 600 });
        d.way = dice() < 0.1 ? null : { x: dice() * 60, y: 700 + dice() * 200, angle: -1.2 * dice(), half: 30 + dice() * 120 };
      }
      if (dice() < 0.03) b.kick(b.palm.x, b.palm.y, 3000 * (dice() - 0.5), 3000 * (dice() - 0.5));
      if (dice() < 0.004) b.tumble(0, 700, -1500 * dice(), -1500 * dice(), 20 * (dice() - 0.5));
      b.step(d, dice() < 0.05 ? 0.4 * dice() : 1 / 60);
      for (const v of b.now) assert.ok(Number.isFinite(v) && Math.abs(v) < 9000, `${i}: ${v}`);
      assert.ok(Number.isFinite(b.palm.angle));
    }
  });
}

test('the hand is always behind it', () => {
  for (const spec of [BOAT, TOWER]) {
    const b = new SoftBody(spec);
    const d = drive(spec, { press: 0.8 });
    b.settle(d);
    let last = b.palm.angle;
    for (let i = 0; i <= 120; i++) {
      d.door = Math.min(0.92, i / 120);
      b.step(d, 1 / 60);
      assert.ok(b.palm.x < WAY.x + 70 && b.palm.y < STREET + 5, `${b.palm.x} ${b.palm.y}`);
      assert.ok(b.palm.angle > -1.7 && b.palm.angle < 0.7, `door ${d.door}: ${b.palm.angle}`);
      assert.ok(Math.abs(b.palm.angle - last) < 0.35, `it does not jump: ${last} to ${b.palm.angle}`);
      last = b.palm.angle;
    }
  }
});

test('tower: every folded floor takes the same height away', () => {
  const high = (folds: number): number => {
    const b = new SoftBody(TOWER);
    const d = drive(TOWER, { way: null, x: 0, folds });
    b.settle(d);
    const p = { x: 0, y: 0 };
    b.at(0, -1070, p);
    return STREET - p.y;
  };
  const all = [0, 1, 2, 5, 9].map((f) => [f, high(f)] as const);
  for (const [f, h] of all) assert.ok(Math.abs(all[0]![1] - h - f * 78 * (1 - FOLDED)) < 12, `${f}: ${h}`);
});

test('a way in for corners: no part of the drawing is turned inside out half way in', () => {
  const b = new SoftBody({ ...BOAT, outline: twice(...Array.from(BOAT.outline)) });
  const d = drive(BOAT, { press: 1 });
  b.settle(d);
  for (const door of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) {
    d.door = door;
    run(b, d, 1);
    const { cols, rows, now } = b;
    let bad = 0;
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const o = (j * cols + i) * 2;
      const [ax, ay] = [now[o + 2]! - now[o]!, now[o + 3]! - now[o + 1]!];
      const [bx, by] = [now[o + cols * 2]! - now[o]!, now[o + cols * 2 + 1]! - now[o + 1]!];
      if (ax * by - ay * bx < 0) bad++;
    }
    assert.ok(bad <= (cols - 1) * (rows - 1) * 0.04, `door ${door}: ${bad} of ${(cols - 1) * (rows - 1)}`);
  }
});
