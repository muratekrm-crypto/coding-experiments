import { expect, test } from '@playwright/test';
import { openDemo } from './helpers';

/**
 * Visual regression of rendered floors. The baselines live next to this file;
 * a change in how a floor is drawn fails the test until the new picture has
 * been looked at and accepted (`npm run e2e -- --update-snapshots`).
 */
for (const [level, name] of [['0', 'zemin-kat'], ['2', '2-kat'], ['-1', 'alt-zemin']] as const) {
  test(`floor ${name} renders as before`, async ({ page }) => {
    await openDemo(page, `?level=${level}`);
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('indoor-map')).toHaveScreenshot(`${name}.png`);
  });
}
