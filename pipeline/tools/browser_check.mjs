// Browser-based look at a floor-plan page, for sites whose plan is drawn by script.
//
// Usage: node browser_check.mjs <targets.json> <out-dir>
//   targets.json: { "userAgent": "...", "targets": [ { "id": "...", "url": "..." } ] }
//
// Only URLs that the pipeline's robots.txt check has already allowed are passed
// in. The browser identifies itself with the pipeline's own User-Agent, opens
// one page per target, records what kind of drawing is on it (SVG shapes,
// canvases, embedded frames) and saves a screenshot for a person to look at.
// The screenshot is a working file for assessment and is not redistributed.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [targetsPath, outDir] = process.argv.slice(2);
const { userAgent, targets } = JSON.parse(fs.readFileSync(targetsPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const BLOCK = /google-analytics|googletagmanager|doubleclick|facebook\.(com|net)|hotjar|clarity\.ms|yandex\.|tiktok|criteo|adservice/;

const browser = await chromium.launch({
  proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
});
const results = [];
for (const target of targets) {
  const context = await browser.newContext({
    userAgent,
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    locale: 'tr-TR',
  });
  await context.route('**/*', (route) => (BLOCK.test(route.request().url()) ? route.abort() : route.continue()));
  const page = await context.newPage();
  const record = { id: target.id, url: target.url };
  try {
    const response = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    record.status = response ? response.status() : null;
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(5000);
    record.title = await page.title();
    record.frames = [];
    for (const frame of page.frames()) {
      const info = await frame
        .evaluate(() => {
          const shapes = document.querySelectorAll('svg path, svg polygon, svg rect, svg polyline').length;
          const text = (document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 400);
          return {
            shapes,
            svgs: document.querySelectorAll('svg').length,
            svgTexts: document.querySelectorAll('svg text').length,
            canvases: document.querySelectorAll('canvas').length,
            images: document.querySelectorAll('img').length,
            text,
          };
        })
        .catch((e) => ({ error: String(e).slice(0, 120) }));
      record.frames.push({ url: frame.url().slice(0, 160), ...info });
    }
    const shot = path.join(outDir, `${target.id}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    record.screenshot = shot;
  } catch (error) {
    record.error = String(error).slice(0, 200);
  }
  results.push(record);
  await context.close();
  await new Promise((resolve) => setTimeout(resolve, 2000));
}
await browser.close();
fs.writeFileSync(path.join(outDir, 'browser_check.json'), JSON.stringify(results, null, 1));
for (const r of results) {
  console.log(r.id, r.status ?? '', r.error ?? '', (r.frames || []).map((f) => `[shapes=${f.shapes} canvases=${f.canvases} texts=${f.svgTexts}]`).join(' '));
}
