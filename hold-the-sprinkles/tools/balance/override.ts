// Tuning aid: when HTS_PRICES names a JSON file of { item id: [prices] }, the
// catalog's prices are replaced in memory before anything runs. Lets the
// scratch tools try a fitted price table without editing src/content.
import { readFileSync } from 'node:fs';
import { CATALOG, CATALOG_INDEX } from '../../src/content/catalog.ts';

const file = process.env.HTS_PRICES;
if (file) {
  const table = JSON.parse(readFileSync(file, 'utf8')) as Record<string, number[]>;
  for (const [id, prices] of Object.entries(table)) {
    const idx = CATALOG_INDEX.get(id);
    if (idx === undefined) throw new Error('override: no item ' + id);
    const pr = CATALOG[idx].price as number[];
    if (prices.length !== pr.length) throw new Error('override: wrong level count for ' + id);
    for (let k = 0; k < pr.length; k++) pr[k] = prices[k];
  }
}
