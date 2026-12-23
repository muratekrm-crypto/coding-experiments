/** Turns a drawing or a page of our own into a picture. Without 3D, so that nobody waits for a render slot. */
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

/** `svg` or any other piece of HTML, as a PNG of the size it has. */
export async function drawSvg(svg) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`<style>body { margin: 0; width: max-content }</style>${svg}`);
    return await page.locator('body > *:last-child').screenshot();
  } finally {
    await browser.close();
  }
}
