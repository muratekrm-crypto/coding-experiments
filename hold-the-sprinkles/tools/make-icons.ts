// Renders public/icon.svg to public/icon-32.png and public/apple-touch-icon.png (180 x 180) with the
// preinstalled Chromium. Run once by hand: node tools/make-icons.ts   (the PNGs are committed).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const sizes: Array<[number, string]> = [
  [32, 'icon-32.png'],
  [180, 'apple-touch-icon.png'],
];
const browser = await chromium.launch();
try {
  for (const [size, name] of sizes) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
    writeFileSync(new URL(`../public/${name}`, import.meta.url), png);
    await page.close();
    console.log(`public/${name}: ${png.length} bytes`);
  }
} finally {
  await browser.close();
}
