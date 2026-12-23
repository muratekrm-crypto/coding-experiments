// While the title is up nothing of the heads-up display shows behind it (src/ui/title.css). The display is hidden as a
// whole, but a piece that sets itself visible while it shows overrides the hidden it inherits, so each of those is named
// there. The sales slip was not: one printed just before clocking out stood behind the time cards for up to three and a
// half seconds (D451; job M7-13).

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = (name: string): string => readFileSync(new URL(`../../src/ui/${name}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

it('every piece of the heads-up display that sets itself visible is hidden with the rest while the title is up', () => {
  const shows = new Set([...css('hud.css').matchAll(/([^{}]+)\{[^{}]*visibility:\s*visible/g)].flatMap((m) => m[1].split(',').map((x) => /\.[\w-]+/.exec(x.trim())![0])));
  expect(shows.size).toBeGreaterThan(6);
  const rule = /\.hud\.title-open,([^{]*)\{\s*visibility: hidden;/.exec(css('title.css'));
  expect(rule, 'the rule that hides them').not.toBeNull();
  const hidden = rule![1].split(',').map((x) => x.trim().replace('.hud.title-open ', ''));
  expect([...shows].sort()).toEqual([...hidden].sort());
});
