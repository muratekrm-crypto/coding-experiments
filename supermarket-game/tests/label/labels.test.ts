/** What people write into src/label/products, and what the build has made of it. */
import { describe, expect, it } from 'vitest';
import { palette, products } from '../../src/data';
import type { Label } from '../../src/label/types';
import index from '../../public/labels/index.json';

const files = import.meta.glob<{ labels: Record<string, Label> }>('../../src/label/products/*.ts', { eager: true });
const all = Object.entries(files).flatMap(([path, { labels }]) =>
  Object.entries(labels).map(([id, label]) => ({ id, label, brand: path.slice(path.lastIndexOf('/') + 1, -3) })),
);

describe.each(all)('the label of $id', ({ id, label, brand }) => {
  it('belongs to a product of this brand', () => {
    expect(products.get(id).brand).toBe(brand);
  });

  it('is printed with one to three inks on another colour', () => {
    const inks = label.inks.filter((ink) => ink !== undefined);
    expect(inks.length).toBeLessThanOrEqual(3);
    expect(new Set([...inks, label.paper ?? 'paper']).size).toBe(inks.length + 1);
    for (const ink of inks) expect(palette).toHaveProperty(ink);
  });

  it('is written in whole sentences', () => {
    for (const text of [label.contents, label.use, label.aside]) {
      expect(text).toMatch(/^[A-Z].*[.?]$/);
      expect(text).not.toMatch(/ {2}| [.,]|--|\bTODO\b/);
    }
    expect(label.number).toMatch(/^No\. \d+$/);
  });
});

it('no brand uses a number twice', () => {
  const numbers = all.map(({ brand, label }) => `${brand} ${label.number}`);
  expect(new Set(numbers).size).toBe(numbers.length);
});

describe.each(['labels', 'cartons'] as const)('the sheets of %s', (kind) => {
  const { places, sheets } = index[kind] as unknown as { places: Record<string, [number, number]>; sheets: string[] };

  it('hold every product that has a label, each in a place of its own', () => {
    expect(Object.keys(places).toSorted()).toEqual(all.map(({ id }) => id).toSorted());
    expect(new Set(Object.values(places).map(String)).size).toBe(all.length);
    for (const [sheet, cell] of Object.values(places)) {
      expect(sheets[sheet]).toBeDefined();
      expect(cell).toBeLessThan(32);
    }
  });
});
