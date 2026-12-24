/** What one knows before the press: what fits, how much is left, where there is room, and what a carton weighs. */
import { describe, expect, it } from 'vitest';
import { products } from '../../src/data/index';
import { kilogramsOf } from '../../src/data/weights';
import { weightOf } from '../../src/game/carry/spot';
import { suitsFor } from '../../src/game/stock/suits';
import { before, hold, PEAS, place, put, rowOf, startStocking, TEA } from './shelf';

async function shelf() {
  const lab = await startStocking();
  const row = rowOf(lab, 2) as [string, string, string, string];
  for (const id of row) put(lab, id, null, 0);
  return { lab, row, says: () => [lab.prompt?.title, lab.prompt?.detail] };
}

describe('the prompt says', () => {
  it('what would happen with what is in the hands', async () => {
    const { lab, row: [a, b, c], says } = await shelf();
    put(lab, a, PEAS, 25);
    put(lab, b, TEA, 5);
    before(lab, a);
    lab.frame();
    expect(says()).toEqual(['Garden Peas', expect.stringMatching(/^25 of 40 · ƒ\d+\.\d\d\s·\s(bargain|fair|dear)$/)]);
    hold(lab, PEAS, 12);
    before(lab, a);
    lab.frame();
    expect(says()).toEqual(['Garden Peas', '25 of 40 · room for 15 · 12 in the carton']);
    before(lab, c);
    lab.frame();
    expect(says()).toEqual(['Free place', 'room for 40 Garden Peas · 12 in the carton']);
  });

  it('why not, if something does not go', async () => {
    const { lab, row: [a, b] } = await shelf();
    put(lab, a, PEAS, 40);
    put(lab, b, TEA, 5);
    hold(lab, PEAS, 12);
    const unless = [a, b].map((id) => {
      before(lab, id);
      lab.frame();
      return lab.offers.find(({ verb }) => verb === 'Pour')?.unless;
    });
    expect(unless).toEqual([expect.stringMatching(/full/i), expect.stringMatching(/Tea|other/i)]);
  });
});

describe('the rails show', () => {
  it('where there is room for what one carries, and nothing with empty hands', async () => {
    const { lab, row: [a, b, c, d] } = await shelf();
    put(lab, a, PEAS, 25);
    put(lab, b, PEAS, 40);
    put(lab, c, TEA, 5);
    before(lab, a, 1.6);
    lab.frame();
    expect(suitsFor(lab.app.ctx).size).toBe(0);
    hold(lab, PEAS, 12);
    before(lab, a, 1.6);
    lab.frame();
    const suits = suitsFor(lab.app.ctx);
    expect([a, b, c, d].map((id) => suits.get(id))).toEqual(['aimed', undefined, undefined, 'free']);
    // Seen from behind, a shelf shows nothing.
    const { x, z } = place(lab, a);
    lab.place(x, z - 0.9);
    lab.frame();
    expect(suitsFor(lab.app.ctx).has(a)).toBe(false);
  });
});

describe('the weight', () => {
  it('is what is printed on the packages, and the packages', () => {
    for (const { id } of products.all) {
      expect(kilogramsOf(id), id).toBeGreaterThan(0.01);
      expect(kilogramsOf(id), id).toBeLessThan(6);
    }
  });

  it('of jars pulls at the arms, that of crisps does not, and an empty carton weighs next to nothing', () => {
    const full = (product: string) => weightOf({ product, count: products.get(product).carton });
    const all = products.all.map(({ id }) => full(id)).toSorted((a, b) => a - b);
    expect(all[0]).toBeLessThan(0.25);
    expect(all.at(-1)).toBe(1);
    expect(full('bramble_end_plum_jam')).toBeGreaterThan(0.55);
    expect(weightOf({ product: PEAS, count: 0 })).toBeLessThan(0.1);
    expect(weightOf({ product: PEAS, count: 3 })).toBeLessThan(full(PEAS));
  });
});
