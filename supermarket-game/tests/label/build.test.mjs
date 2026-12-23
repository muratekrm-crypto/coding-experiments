/** Labels as the page draws them, one of each kind of package. All of them: `node art/labels/build.mjs --check`. */
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stampOf } from '../../art/labels/stamp.mjs';
import { openGame } from '../../tools/lib/browser.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

const FOLDER = join(ROOT, 'public/labels');
const { stamp, labels, cartons } = JSON.parse(readFileSync(join(FOLDER, 'index.json'), 'utf8'));

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

it('the folder holds the sheets of the index and nothing else', () => {
  expect(readdirSync(FOLDER).toSorted()).toEqual(['index.json', ...labels.sheets, ...cartons.sheets].toSorted());
});

it('the sheets show the labels and products of today, otherwise run `node art/labels/build.mjs`', async () => {
  expect(await stampOf(Object.keys(labels.places))).toBe(stamp);
});

it('labels are light: 33 kB each, or 400 kB for a dozen', () => {
  const bytes = labels.sheets.reduce((sum, name) => sum + readFileSync(join(FOLDER, name)).length, 0);
  expect(bytes / Object.keys(labels.places).length).toBeLessThan(400_000 / 12);
});

describe.skipIf(!hasBrowser())('the page', () => {
  it('prints labels one can read, and the same ones twice', { timeout: 60_000 }, async () => {
    const game = await openGame({ query: { test: 1, stage: 'labels' }, width: 96, height: 84 });
    try {
      const wanted = ['vob_chopped_tomatoes', 'fennimore_smoked_tea', 'perlman_dark_chocolate'];
      expect(await game.page.evaluate((ids) => window.__sc.labels.problems(ids), wanted)).toEqual([]);
      const picture = async () => {
        await game.page.evaluate((id) => window.__sc.labels.show('crop', id, 2), wanted[0]);
        return game.page.evaluate(() => document.querySelector('canvas').toDataURL());
      };
      expect(await picture()).toBe(await picture());
      expect(game.problems).toEqual([]);
    } finally {
      await game.close();
    }
  });
});
