import { expect, test } from '@playwright/test';

/**
 * Every page must load cleanly: no script error, no request that fails, and no
 * request to anyone else's server. The last one is a promise the app makes to
 * its users (no tracking without consent), so it is tested rather than assumed.
 */
const PAGES = ['/', '/avm/demo-avm/', '/avm/demo-avm/?level=2', '/avm/kanyon-sisli/', '/hakkinda/'];

for (const path of PAGES) {
  test(`${path} loads without errors, failed requests or third-party requests`, async ({ page, baseURL }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(`script error: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
    });
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
    });
    page.on('request', (request) => {
      const url = request.url();
      if (url.startsWith('http') && !url.startsWith(baseURL!)) problems.push(`third-party request: ${url}`);
    });

    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const map = page.locator('[data-testid="indoor-map"], .discovery-map');
    if (await map.count()) await expect(map.first()).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await page.waitForLoadState('networkidle');

    expect(problems).toEqual([]);
  });
}
