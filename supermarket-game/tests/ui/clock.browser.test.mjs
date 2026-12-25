/** The plate with the hour goes along with the evening, and the receipt keeps the hour at which the shop was shut. Without the shop itself. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

const minutesOf = (text) => {
  const [, hours, minutes] = /(\d{1,2}):(\d\d)/.exec(text);
  return Number(hours) * 60 + Number(minutes);
};

describe.skipIf(!hasBrowser())('the plate with the hour', () => {
  it('goes along with the evening in steps of five minutes, and never back', { timeout: 60_000 }, async () => {
    const game = await openGame({ query: { test: 1, seed: 1, preset: 'slice', blind: 1 }, width: 960, height: 540 });
    const { page } = game;
    const look = (seconds) =>
      page.evaluate(async (time) => {
        await __sc.advance(time, { fps: 10 });
        return { plate: document.querySelector('.hud-clock').textContent, light: __sc.day.hour * 60, sheet: document.querySelector('.screen')?.textContent ?? '' };
      }, seconds);
    await page.evaluate(() => {
      __sc.do({ type: 'shop.open' });
      __sc.do({ type: 'clock.set', time: 17.9 * 3600 });
    });
    expect(minutesOf((await look(0.5)).plate)).toBe(17 * 60 + 50);
    await page.evaluate(() => __sc.do({ type: 'clock.set', phase: 'evening' }));
    const seen = [];
    for (let i = 0; i < 40; i++) seen.push(await look(1.5));
    const hours = seen.map(({ plate }) => minutesOf(plate));
    expect(hours).toEqual(hours.toSorted((a, b) => a - b));
    for (const [i, { light }] of seen.entries()) {
      expect(hours[i] % 5).toBe(0);
      expect(Math.abs(hours[i] - light)).toBeLessThan(10);
    }
    expect(hours.at(-1)).toBeGreaterThan(20 * 60);
    expect(seen.at(-1).sheet).toMatch(/17:5\d/);
    expect(game.problems).toEqual([]);
    await game.close();
  });
});
