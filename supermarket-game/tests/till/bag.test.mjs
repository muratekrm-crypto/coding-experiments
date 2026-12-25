/**
 * Goods in a paper bag, as whoever packs it sees them: src/render/people/bagful.ts. The bag is the real model, the eye is
 * where it is behind the counter, and what is to be seen is counted.
 */
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { products } from '../../src/data/index.ts';
import { Bagful } from '../../src/render/people/bagful.ts';
import { BAG, bagShape } from '../../src/render/people/contents.ts';
import { sizeOf } from '../../src/render/people/things.ts';
import { createPicture, meshOf } from './faces.mjs';
import { SEVEN } from './shop.mjs';

/** Where the bag stands and where the eyes are, while goods are packed and while change is counted: metres of the counter. */
const PLACE = new Matrix4().setPosition(0.49, 0.68, -0.2);
const EYES = [[0.098, 1.69, -1.049], [0.458, 1.62, -0.945]].map(([x, y, z]) => {
  const eye = new PerspectiveCamera(16, 4 / 3, 0.05, 20);
  eye.position.set(x, y, z);
  eye.lookAt(0.49, 0.88, -0.2);
  eye.updateMatrixWorld();
  return eye;
});
const [WIDTH, HEIGHT] = [120, 90];
const SIDES = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];

const cornersOf = ({ w, h, d }, { x, y, z, turn }) => {
  const matrix = new Matrix4().makeRotationFromQuaternion(new Quaternion(...turn)).setPosition(x, y, z);
  return [0, 1, 2, 3, 4, 5, 6, 7].map((k) => new Vector3(((k & 1) - 0.5) * w, ((k >> 1) & 1) * h, ((k >> 2) - 0.5) * d).applyMatrix4(matrix));
};

/** Of each thing in the bag the part of its outline that is not hidden by paper or by others, from the eye that sees less of it. */
function seenIn(goods) {
  const count = (picture, number) => picture.what.reduce((sum, one) => sum + Number(one === number), 0);
  const [{ at, triangles, pivot }] = meshOf(bagShape(goods.map(({ lying }) => lying)));
  const paper = new Float32Array(at.length);
  for (let k = 0; k < at.length; k += 3) new Vector3(at[k] + pivot[0], at[k + 1] + pivot[1], at[k + 2] + pivot[2]).applyMatrix4(PLACE).toArray(paper, k);
  const least = goods.map(() => 1);
  for (const eye of EYES) {
    const all = createPicture(eye, WIDTH, HEIGHT);
    all.draw(paper, triangles, () => 100);
    const whole = goods.map(({ size, lying }, k) => {
      const corners = cornersOf(size, lying).flatMap((one) => one.applyMatrix4(PLACE).toArray());
      all.draw(corners, SIDES, () => k + 1);
      const alone = createPicture(eye, WIDTH, HEIGHT);
      alone.draw(corners, SIDES, () => 1);
      return count(alone, 1);
    });
    for (const k of goods.keys()) least[k] = Math.min(least[k], count(all, k + 1) / whole[k]);
  }
  return least;
}

function fill(ids) {
  const [bag, goods] = [new Bagful(), []];
  for (const id of ids) {
    const size = sizeOf(id);
    goods.push({ id, size, lying: bag.add(size) });
  }
  return { bag, goods };
}
const all = products.all.map(({ id }) => id);
/** Shopping of very different things, always the same for one number. */
const shopping = (seed, count) => Array.from({ length: count }, (_, k) => all[(seed * 7 + k * (seed + 3) * 5) % all.length]);
const isApart = (a, b) => Math.abs(a.x - b.x) > (a.w + b.w) / 2 - 0.001 || Math.abs(a.z - b.z) > (a.d + b.d) / 2 - 0.001;

describe('goods in a paper bag', () => {
  it('are all to be seen as long as they fit beside each other', () => {
    for (const ids of [SEVEN.slice(0, 2), ['vob_garden_peas', 'fennimore_breakfast_tea', 'dunkerby_butter_biscuits'], ['dunkerby_butter_biscuits', 'fennimore_breakfast_tea', 'vob_garden_peas']]) {
      expect(Math.min(...seenIn(fill(ids).goods)), ids.join()).toBeGreaterThan(0.2);
    }
    let [beside, shown] = [0, 0];
    for (let seed = 0; seed < 60; seed++) {
      const { goods } = fill(shopping(seed, 3));
      if (goods.some(({ lying: { box } }, k) => goods.some((other, i) => i !== k && !isApart(box, other.lying.box)))) continue;
      beside++;
      if (Math.min(...seenIn(goods)) > 0.08) shown++;
    }
    expect(beside).toBeGreaterThan(20);
    expect(shown / beside).toBeGreaterThan(0.95);
  });

  it('are three of three with an ordinary shopping, and the last one always lies on top', () => {
    let [things, lost] = [0, 0];
    for (let from = 0; from <= SEVEN.length - 3; from++) {
      const seen = seenIn(fill(SEVEN.slice(from, from + 3)).goods);
      things += seen.length;
      lost += seen.filter((share) => share < 0.05).length;
    }
    expect(lost / things).toBeLessThan(0.1);
    for (let seed = 0; seed < 20; seed++) for (let count = 1; count <= 7; count += 2) expect(seenIn(fill(shopping(seed, count)).goods).at(-1), `${seed} ${count}`).toBeGreaterThan(0.07);
  });

  it('are inside the paper, above its floor, in each other only where nobody sees it, and there is always room for one more', () => {
    for (let seed = 0; seed < 60; seed++) {
      const { bag, goods } = fill(shopping(seed, 9));
      const check = () => {
        for (const [k, { size, lying }] of goods.entries()) {
          const { box } = lying;
          const corners = cornersOf(size, lying);
          const [low, high] = [new Vector3(...corners[0]).min(corners[0]), new Vector3(...corners[0])];
          for (const one of corners) {
            low.min(one);
            high.max(one);
          }
          for (const [is, says] of [[low.x, box.x - box.w / 2], [high.x, box.x + box.w / 2], [low.y, box.foot], [high.y, box.top], [low.z, box.z - box.d / 2], [high.z, box.z + box.d / 2]]) expect(is).toBeCloseTo(says, 4);
          expect(Math.max(high.x, -low.x)).toBeLessThan(BAG.w / 2 - 0.003);
          expect(Math.max(high.z, -low.z)).toBeLessThan(BAG.d / 2 - 0.003);
          expect(low.y).toBeGreaterThan(BAG.floor - 1e-4);
          for (const { lying: other } of goods.slice(k + 1)) if (!isApart(box, other.box) && box.foot > BAG.floor + 0.01) expect(box.top).toBeLessThan(other.box.foot + 5e-3);
        }
      };
      check();
      expect(Math.max(...goods.map(({ lying }) => lying.box.top))).toBeLessThan(0.35);
      bag.shut();
      check();
      // The cords go up in one line from the rim to the hand.
      for (const { lying: { box } } of goods) if (Math.abs(box.x) - box.w / 2 < 0.05 && box.foot > BAG.floor + 0.01) expect(box.top).toBeLessThan(0.347);
    }
  });

  it('give it a belly by the time something is under them', () => {
    const { goods } = fill(['vob_garden_peas']);
    const shape = (some) => bagShape(some.map(({ lying }) => lying));
    expect(shape([])).toBe('shopping_bag');
    expect(shape(goods)).toBe('shopping_bag_half');
    for (let seed = 0; seed < 40; seed++) {
      const many = fill(shopping(seed, 5)).goods;
      if (many.some(({ lying }) => lying.isHidden)) expect(shape(many)).toBe('shopping_bag_full');
    }
  });
});
