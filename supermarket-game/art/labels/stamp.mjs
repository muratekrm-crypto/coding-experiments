/**
 * What the label sheets were printed from, as a short number: the drawings, and what the labels say about their products.
 * index.json keeps it, so that a test can tell without printing when the sheets are older than what they show.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/lib/paths.mjs';
import { importGame } from '../../tools/lib/sim.mjs';

const DRAWINGS = join(ROOT, 'src/label');

/** `ids` are the products that have a label. */
export async function stampOf(ids) {
  const { products, packages, brands, palette } = await importGame('src/data/index.ts');
  const hash = createHash('sha256');
  const files = readdirSync(DRAWINGS, { recursive: true }).filter((name) => name.endsWith('.ts') && !name.startsWith('review'));
  for (const name of files.toSorted()) hash.update(name).update(readFileSync(join(DRAWINGS, name)));
  for (const product of products.all.filter(({ id }) => ids.includes(id))) {
    const { id, name, brand, size, carton } = product;
    // Where a package grows narrower matters to the light behind it, not to its label.
    const { shoulder: _, ...shape } = packages.get(product.package);
    hash.update(JSON.stringify([id, name, brands.get(brand).name, size, carton, shape]));
  }
  return hash.update(JSON.stringify(palette)).digest('hex').slice(0, 12);
}
