/** Price tags show the price of the state, and turn over when it changes. */
import { describe, expect, it } from 'vitest';
import type { ProductId, ShopStart } from '../../src/data/types';
import { FLIP } from '../../src/render/goods/pace';
import { faceOf, priceOf } from '../../src/sim/state/prices';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { openGoods } from './workshop';

const TINS: ProductId = 'vob_garden_peas';
const JAM: ProductId = 'bramble_end_plum_jam';

function shelfWith(goods: ShopStart['furniture'][number]['goods']) {
  const shop: ShopStart = { ...bareShop, furniture: [{ kind: 'wall_shelf', x: 3, z: -5.75, rot: 0, ...(goods ? { goods } : {}) }] };
  const open = openGoods(startPreset('slice', { bot: true, shop }));
  open.eye.position.set(3, 1.2, -3);
  open.show();
  const { state } = open.sim;
  const piece = Object.values(state.shop.furniture)[0]!;
  const tagOf = (product: ProductId) => `${product} ${priceOf(state, product)} ${faceOf(state, product)}`;
  const texts = () => open.tags().map(({ text }) => text).toSorted();
  return { open, state, piece, tagOf, texts };
}

describe('price tags', () => {
  it('hang in the middle before each slot that has a product, with its price', () => {
    const { open, tagOf, texts } = shelfWith({ '1:0': [TINS, 5], '1:1': [JAM, 4], '2:0': [TINS, 20] });
    expect(texts()).toEqual([tagOf(JAM), tagOf(TINS), tagOf(TINS)].toSorted());
    for (const { text, x, z } of open.tags()) {
      const slot = [...open.sim.derived.slots.values()].find(({ front }) => Math.abs(front.x - x) < 0.001);
      expect(slot, text).toBeDefined();
      expect(z).toBeGreaterThan(slot!.front.z);
      expect(z).toBeLessThan(slot!.front.z + 0.02);
    }
  });

  it('turn over: first the old price, then the new one, and end with the last one however often it changes', () => {
    const { open, tagOf, texts } = shelfWith({ '1:0': [TINS, 5] });
    const old = tagOf(TINS);
    open.do({ type: 'price.set', product: TINS, price: 95 });
    open.show(FLIP / 5);
    expect(texts()).toEqual([old]);
    open.show(FLIP / 2);
    expect(texts()).toEqual([tagOf(TINS)]);
    for (const price of [40, 45, 50, 55, 60]) {
      open.do({ type: 'price.set', product: TINS, price });
      open.show(FLIP / 3);
    }
    open.rest(1);
    expect(texts()).toEqual([tagOf(TINS)]);
    expect(tagOf(TINS)).toContain(' 60 ');
    // It is always printed over the old one.
    expect(open.kept()['layers']).toBeLessThanOrEqual(1);
  });

  it('turned by hand, answer every notch in the same picture and roll to the last price without a pause', () => {
    const { open, state, piece, tagOf, texts } = shelfWith({ '1:0': [TINS, 5] });
    const slot = `${piece.id}:1:0`;
    const centsNow = () => Number(texts()[0]?.split(' ')[1]);
    const seen = [centsNow()];
    const turns: number[] = [];
    for (let notch = 0; notch < 8; notch++) {
      open.do({ type: 'price.set', product: TINS, price: priceOf(state, TINS) + 5, slot });
      for (let i = 0; i < 3; i++) {
        open.show(1 / 60);
        seen.push(centsNow());
        turns.push(open.tags()[0]!.z);
      }
    }
    // It moves with the first picture and never stands still or goes back until it is there.
    for (let i = 1; i < seen.length; i++) expect(seen[i], `picture ${i}`).toBeGreaterThan(seen[i - 1]!);
    expect(new Set(turns.map((z) => z.toFixed(5))).size).toBeGreaterThan(8);
    const late = priceOf(state, TINS) - seen.at(-1)!;
    expect(late).toBeLessThan(15);
    open.show(1 / 60);
    for (let i = 0; i < 0.35 * 60; i++) open.show(1 / 60);
    expect(texts()).toEqual([tagOf(TINS)]);
  });

  it('stay when a slot runs out, with a card that says what belongs there, until something stands there', () => {
    const { open, piece, tagOf, texts } = shelfWith({ '1:0': [TINS, 2] });
    const slot = `${piece.id}:1:0`;
    open.do({ type: 'goods.discard', what: 'all', slot });
    open.show();
    expect(texts()).toEqual([`card ${TINS}`, tagOf(TINS)].toSorted());
    open.do({ type: 'slot.fill', slot, product: TINS, count: 3 });
    open.show();
    expect(texts()).toEqual([tagOf(TINS)]);
  });
});
