// Shared Playwright fixture. Every browser test fails on any console error,
// warning or unhandled rejection (verification layer 9), apart from the short
// allowlist of messages the headless browser itself produces.

import { test as base, expect, type Page } from '@playwright/test';

/** Messages produced by headless Chromium itself, not by the game. Keep this short and specific. */
export const CONSOLE_ALLOWLIST: RegExp[] = [
  // SwiftShader announces itself when WebGL falls back to software rendering.
  /Automatic fallback to software WebGL has been deprecated/i,
  /GPU stall due to ReadPixels/i,
];

export interface ConsoleWatch {
  problems: string[];
}

export const test = base.extend<{ watch: ConsoleWatch }>({
  watch: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (msg) => {
        const type = msg.type();
        if (type !== 'error' && type !== 'warning') return;
        const text = msg.text();
        if (CONSOLE_ALLOWLIST.some((re) => re.test(text))) return;
        problems.push(`[console.${type}] ${text}`);
      });
      page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
      await use({ problems });
      expect(problems, 'console errors, warnings or unhandled rejections during the test').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const PROD_URL = 'http://127.0.0.1:4318/';

/** Decode a PNG screenshot in the page and return the RGBA of one pixel. */
export async function pixelAt(page: Page, x: number, y: number): Promise<number[]> {
  const buf = await page.screenshot();
  return page.evaluate(
    async ([b64, px, py]) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      return Array.from(g.getImageData(px as number, py as number, 1, 1).data);
    },
    [buf.toString('base64'), x, y] as const,
  );
}
