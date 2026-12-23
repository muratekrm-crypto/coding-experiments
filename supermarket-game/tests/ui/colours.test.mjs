/** Colours have their numbers in src/data/specs/palette.json, and nowhere else in the interface. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { ROOT } from '../../tools/lib/paths.mjs';

const read = (file) => readFileSync(join(ROOT, file), 'utf8');

it('finds no colour written as a number', () => {
  const files = readdirSync(join(ROOT, 'src/ui'), { recursive: true }).filter((file) => /\.(css|tsx?|svg)$/.test(file));
  expect(files.length).toBeGreaterThan(30);
  const found = files.flatMap((file) => {
    const colours = read(join('src/ui', file)).match(/#[0-9a-f]{3,8}\b|(rgb|hsl)a?\([\d.][^)]*\)/gi) ?? [];
    // Black and nothing are for masks.
    return colours.filter((colour) => !/^#0{3,8}$/.test(colour)).map((colour) => `${file}: ${colour}`);
  });
  expect(found).toEqual([]);
});

it('paints the page before the first script with paper and ink', () => {
  const { paper, ink } = JSON.parse(read('src/data/specs/palette.json'));
  expect(read('src/page.css').toUpperCase().match(/#[0-9A-F]{6}/g)).toEqual([paper, ink]);
});
