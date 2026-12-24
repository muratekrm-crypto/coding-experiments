/** Goods in a basket and in a paper bag: src/render/people/contents.ts. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { packages } from '../../src/data/index';
import { BAG, bagShape, BASKET, Contents, isInside } from '../../src/render/people/contents';

/** The box a package takes in the basket: from the matrix that draws it. */
function boxOf({ w, h, d }, { x, y, z, turn }) {
  const matrix = new Matrix4().makeRotationFromQuaternion(new Quaternion(...turn)).setPosition(x, y, z);
  const [low, high] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)];
  for (const [a, b, c] of [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1, (k >> 1) & 1, k >> 2])) {
    const corner = new Vector3((a - 0.5) * w, b * h, (c - 0.5) * d).applyMatrix4(matrix);
    low.min(corner);
    high.max(corner);
  }
  return { low, high };
}

const all = packages.all;
const LITRES = 1000;
/** Shopping of up to nine units of very different size, always the same for one number, but no more than half of what the basket holds. */
function shopping(seed, most = 10) {
  const sizes = [];
  let litres = 0;
  for (let k = 0; k < 9; k++) {
    const size = all[(seed * 7 + k * (seed + 3) * 5) % all.length];
    litres += size.w * size.h * size.d * LITRES;
    if (litres > most) break;
    sizes.push(size);
  }
  return sizes;
}

describe('nine units in a basket', () => {
  it('are inside the wire, above the floor, clear of the arm, and not in each other', () => {
    let [placed, wanted] = [0, 0];
    for (let seed = 0; seed < 80; seed++) {
      const contents = new Contents();
      const boxes = [];
      for (const size of shopping(seed)) {
        wanted++;
        const lying = contents.add(size);
        if (!lying) continue;
        placed++;
        const { low, high } = boxOf(size, lying);
        const [w, h, d] = [high.x - low.x, high.y - low.y, high.z - low.z];
        expect(low.y).toBeGreaterThan(BASKET.floor - 1e-4);
        expect(isInside((low.x + high.x) / 2, (low.z + high.z) / 2, w - 0.002, d - 0.002, low.y, size.round && h > size.h - 0.001)).toBe(true);
        if (low.x < 0.05 && high.x > -0.05) expect(high.y).toBeLessThan(0.24);
        for (const other of boxes) {
          const into = ['x', 'y', 'z'].map((axis) => Math.min(high[axis], other.high[axis]) - Math.max(low[axis], other.low[axis]));
          // Two may share a cell of the grid.
          expect(Math.min(...into)).toBeLessThan(0.0125);
        }
        boxes.push({ low, high });
      }
    }
    expect(wanted).toBeGreaterThan(250);
    expect(placed / wanted).toBeGreaterThan(0.95);
  });

  it('keep their places when something is added', () => {
    const sizes = shopping(4);
    const [few, more] = [new Contents(), new Contents()];
    const first = sizes.slice(0, 4).map((size) => few.add(size));
    expect(sizes.map((size) => more.add(size)).slice(0, 4)).toEqual(first);
  });

  it('puts flat things down and bottles upright at an end', () => {
    const contents = new Contents();
    const flat = contents.add({ w: 0.19, h: 0.26, d: 0.05 });
    expect(boxOf({ w: 0.19, h: 0.26, d: 0.05 }, flat).high.y).toBeLessThan(0.07);
    const bottle = { w: 0.075, h: 0.28, d: 0.075 };
    const { low, high } = boxOf(bottle, contents.add(bottle));
    expect(high.y - low.y).toBeCloseTo(0.28, 2);
    expect(Math.max(high.x, -low.x)).toBeGreaterThan(0.13);
  });
});

describe('goods in a paper bag', () => {
  it('are inside the paper, clear of the cords, and look out at the top when it is full', () => {
    let [placed, wanted, looking] = [0, 0, 0];
    for (let seed = 0; seed < 80; seed++) {
      const contents = new Contents(BAG);
      let isLooking = false;
      for (const size of shopping(seed, 4)) {
        wanted++;
        const lying = contents.add(size);
        if (!lying) continue;
        placed++;
        const { low, high } = boxOf(size, lying);
        expect(Math.max(high.x, -low.x)).toBeLessThan(BAG.w / 2 - 0.004);
        expect(Math.max(high.z, -low.z)).toBeLessThan(BAG.d / 2 - 0.004);
        expect(low.y).toBeGreaterThan(BAG.floor - 1e-4);
        // The cords go up in one line from the rim to the hand.
        if (low.x < 0.05 && high.x > -0.05) expect(high.y).toBeLessThan(0.347);
        isLooking ||= high.y > BAG.h;
      }
      if (isLooking) looking++;
    }
    expect(wanted).toBeGreaterThan(150);
    expect(placed / wanted).toBeGreaterThan(0.9);
    expect(looking).toBeGreaterThan(10);
  });

  it('make room for more once it is full: what one sees of it is always right', () => {
    let [placed, wanted, highest] = [0, 0, 0];
    for (let seed = 0; seed < 60; seed++) {
      const contents = new Contents(BAG);
      const goods = [];
      for (const size of shopping(seed, 14)) {
        wanted++;
        const lying = contents.add(size, goods.map((one) => one.lying));
        if (!lying) continue;
        placed++;
        goods.push({ size, lying });
      }
      const boxes = goods.map(({ size, lying }) => ({ ...boxOf(size, lying), box: lying.box }));
      for (const [i, one] of boxes.entries()) {
        expect(one.low.y).toBeGreaterThan(BAG.floor - 1e-4);
        expect([one.box.foot, one.box.top]).toEqual([expect.closeTo(one.low.y, 4), expect.closeTo(one.high.y, 4)]);
        highest = Math.max(highest, one.high.y);
        // Those that lie on the floor may have sunk into each other. Nobody sees them.
        for (const other of boxes.slice(0, i)) {
          if (Math.min(one.low.y, other.low.y) < BAG.floor + 1e-3) continue;
          expect(Math.min(...['x', 'y', 'z'].map((axis) => Math.min(one.high[axis], other.high[axis]) - Math.max(one.low[axis], other.low[axis])))).toBeLessThan(0.0125);
        }
      }
    }
    expect(wanted).toBeGreaterThan(400);
    expect(placed).toBe(wanted);
    expect(highest).toBeLessThan(0.38);
  });

  it('give it a belly', () => {
    const contents = new Contents(BAG);
    const tin = packages.get('tin');
    const lying = [];
    expect(bagShape(lying)).toBe('shopping_bag');
    lying.push(contents.add(packages.get('flat_tin')));
    expect(bagShape(lying)).toBe('shopping_bag');
    lying.push(contents.add(tin));
    expect(bagShape(lying)).toBe('shopping_bag_half');
    for (let k = 0; k < 4; k++) lying.push(contents.add(tin));
    expect(bagShape(lying)).toBe('shopping_bag_full');
  });
});
