/** Loose goods: into the pan together, the needle, the key with their picture, and on into the bag. */
import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { packages, products } from '../../src/data/index.ts';
import { inPan } from '../../src/game/till/pan.ts';
import { PICTURES, picturesWith } from '../../src/game/till/pictures.ts';
import { createRng } from '../../src/shared/rng.ts';
import { gramsOf, pointOnBelt } from '../../src/sim/state/tills.ts';
import { occasionsOf } from '../../src/ui/remarks/occasions.ts';
import { tillLine } from '../../src/ui/till/till.ts';
import { describeOnce } from '../lib/once.mjs';
import { NEEDS, openTill, SEVEN } from './shop.mjs';

const [PEAS, JAM, TEA] = SEVEN;
const SUGAR = 'millrace_sugar';
const LOOSE = [JAM, TEA, SUGAR];
for (const id of LOOSE) products.get(id).loose = true;

/** In metres of the counter. */
const PAN = { x: -0.49, z: 0.205 };
const BAG = { x: 0.49, z: -0.2 };

const keyFor = (product) => `Digit${picturesWith(product).indexOf(product) + 1}`;

async function openWith(names, payer) {
  const shop = await openTill();
  shop.visitor(names, payer);
  shop.until('all of it on the belt', () => shop.till.belt.length === names.length);
  return shop;
}

describeOnce('loose goods', NEEDS, () => {
  it('stand beside each other in the pan, and on top if there is no more room', () => {
    for (const { id, round, w, d, h } of packages.all) {
      for (const count of [1, 2, 3, 4, 6, 9]) {
        const places = Array.from({ length: count }, (_, i) => new Vector3().setFromMatrixPosition(inPan({ w, d, h, round }, i, count, new Matrix4())));
        for (const [i, a] of places.entries()) {
          for (const b of places.slice(0, i)) {
            const isApart = round ? Math.hypot(a.x - b.x, a.z - b.z) >= w - 1e-6 : Math.abs(a.x - b.x) >= w - 1e-6 || Math.abs(a.z - b.z) >= d - 1e-6;
            expect(isApart || Math.abs(a.y - b.y) >= h - 1e-6, `${count} × ${id}`).toBe(true);
          }
          // Their middle is over the pan, and over another one if they stand on it.
          expect(Math.hypot(a.x, a.z), `${count} × ${id}`).toBeLessThan(0.115);
          if (a.y >= h) expect(places.some((b) => Math.abs(a.y - b.y - h) < 1e-6 && Math.hypot(a.x - b.x, a.z - b.z) < 1e-6)).toBe(true);
        }
      }
    }
  });

  it('go back onto the belt if nobody weighs them', async () => {
    const shop = await openWith([SUGAR, SUGAR, PEAS]);
    shop.press('MouseLeft', 0.6);
    expect(shop.unitsNear(SUGAR, PAN)).toBe(2);
    shop.app.ctx.player.act({ type: 'till.leave' });
    shop.run(0.6);
    expect(shop.unitsNear(SUGAR, PAN)).toBe(0);
    for (const thing of shop.till.belt) {
      const { x, z } = pointOnBelt(shop.counter, thing);
      expect(shop.unitsNear(thing.unit.product, { x: x - shop.counter.x, z: z - shop.counter.z }, 0.03), thing.unit.product).toBe(1);
    }
    expect(shop.visit.record.mistakes).toEqual([]);
  });

  it('has a picture for each of them, always on the same key', () => {
    expect(PICTURES).toBe(6);
    for (const id of LOOSE) expect(picturesWith(id)).toEqual(picturesWith(null));
    expect(picturesWith(null).filter(Boolean)).toEqual(products.all.filter(({ loose }) => loose).map(({ id }) => id));
  });

  it('weighs all of a kind at once, and the needle says what the receipt says', async () => {
    const shop = await openWith([SUGAR, PEAS, SUGAR, SUGAR]);
    shop.press('MouseLeft', 0.6);
    expect(shop.visit.rung).toHaveLength(0);
    expect(shop.unitsNear(SUGAR, PAN)).toBe(3);
    // The tin that lies between them can go over the glass meanwhile.
    shop.press('MouseLeft', 0.5);
    expect(shop.visit.rung.map(({ unit }) => unit.product)).toEqual([PEAS]);
    // There is nothing else to do now but to look at them.
    shop.press('MouseLeft', 0.4);
    expect(shop.visit.rung).toHaveLength(1);
    const grams = gramsOf(shop.till.belt);
    expect(grams).toBeGreaterThan(2700);
    // It has swung long enough: what stands there is what it shows.
    shop.run(1.5);
    expect(tillLine.value).toMatchObject({ about: 'weighing', grams });
    shop.press(keyFor(SUGAR), 0.1);
    const rung = shop.events.findLast(({ type }) => type === 'till.rung');
    expect(rung).toMatchObject({ how: 'weigh', grams, product: SUGAR });
    expect(rung.units).toHaveLength(3);
    expect(shop.visit.rung).toHaveLength(4);
    shop.run(1);
    expect([shop.unitsNear(SUGAR, PAN), shop.unitsNear(SUGAR, BAG)]).toEqual([0, 3]);
    shop.serve();
    expect(shop.visit).toBeNull();
  });

  it('minds the wrong picture, and nothing else happens', async () => {
    const shop = await openWith([TEA, JAM]);
    shop.press('MouseLeft', 0.5);
    shop.press(keyFor(JAM), 0.5);
    expect(shop.visit.rung).toHaveLength(0);
    expect(shop.visit.record.mistakes).toEqual(['wrong_key']);
    // "I would call that tea."
    const mistaken = shop.events.findLast(({ type }) => type === 'till.mistaken');
    expect(occasionsOf(mistaken, shop.state, createRng(1))).toMatchObject([{ say: { key: 'misread', product: TEA } }]);
    // No key without a picture is a mistake.
    shop.press('Digit6', 0.3);
    shop.press('Digit9', 0.3);
    expect(shop.visit.record.mistakes).toEqual(['wrong_key']);
    shop.press(keyFor(TEA), 0.5);
    expect(shop.visit.rung).toHaveLength(1);
  });

  it('lets a key be pressed while the goods are on their way into the pan', async () => {
    const shop = await openWith([TEA, TEA, PEAS]);
    shop.press('MouseLeft', 0.05);
    shop.press(keyFor(TEA), 0.05);
    expect(shop.visit.rung).toHaveLength(2);
    shop.press('MouseLeft', 0.05);
    expect(shop.stage()).not.toBe('goods');
    shop.run(1.2);
    expect(shop.unitsNear(TEA, BAG)).toBe(2);
  });
});
