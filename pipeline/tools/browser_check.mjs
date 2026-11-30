// Browser-based look at a mall page, for sites whose content is drawn by script.
//
// Usage: node browser_check.mjs <targets.json> <out-dir>
//   targets.json: { "userAgent": "...", "targets": [ { "id": "...", "url": "...", "kind": "..." } ] }
//
// Only URLs that the pipeline's robots.txt check has already allowed are passed
// in (see avm_pipeline/registry/browser_check.py). The browser identifies
// itself with the pipeline's own User-Agent, opens one page per target, and
// records what is on it once scripts have run:
//   - per frame: SVG shapes and text labels, canvases, images, visible text length
//   - the same-site links of the rendered page (address and link text), so that
//     the pipeline can find a floor-plan or store-list page the plain HTML hid
// It saves a screenshot for someone to look at. The screenshot is a working
// file for assessment; it is not kept and not redistributed.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [targetsPath, outDir] = process.argv.slice(2);
const { userAgent, targets } = JSON.parse(fs.readFileSync(targetsPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

// Trackers and ad networks add nothing to the assessment; they are not loaded.
const BLOCK = /google-analytics|googletagmanager|doubleclick|facebook\.(com|net)|hotjar|clarity\.ms|yandex\.|tiktok|criteo|adservice/;
const MIN_GAP_MS = 2500; // between two pages; targets on one host are never adjacent bursts

// A frame that never finishes loading must not hold up the whole run.
const within = (promise, ms, fallback) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(fallback), ms))]);

const outFile = path.join(outDir, 'browser_check.json');
// Results are written after every page, and a rerun skips what is already there.
const results = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : [];
const done = new Set(results.map((r) => r.id));

// Where the environment reaches https:// addresses through a proxy, use it for
// those only: a plain http:// address is fetched directly, exactly as the
// pipeline's own client does. (Sending http:// through an HTTPS-only proxy
// returns the proxy's own error page, which says nothing about the site.)
const proxy = process.env.HTTPS_PROXY ? new URL(process.env.HTTPS_PROXY) : null;
const browser = await chromium.launch({ args: proxy ? [`--proxy-server=https=${proxy.host}`] : [] });
for (const target of targets) {
  if (done.has(target.id)) continue;
  const context = await browser.newContext({
    userAgent,
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    locale: 'tr-TR',
  });
  await context.route('**/*', (route) => (BLOCK.test(route.request().url()) ? route.abort() : route.continue()));
  const page = await context.newPage();
  const record = { id: target.id, kind: target.kind ?? null, url: target.url, checked_at: new Date().toISOString() };
  try {
    const response = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    record.status = response ? response.status() : null;
    record.final_url = page.url();
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(5000);
    if (target.dismiss) {
      // A promotional pop-up over the page: close it the way a visitor would.
      await page.keyboard.press('Escape').catch(() => {});
      const close = page.locator('[class*="close" i], [aria-label*="kapat" i], [aria-label*="close" i]').first();
      await close.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(800);
    }
    if (target.focus === 'largest-svg') {
      // The drawing is below the first screen: bring the biggest SVG into view.
      await within(page.evaluate(() => {
        let best = null;
        let most = 0;
        for (const svg of document.querySelectorAll('svg')) {
          const n = svg.querySelectorAll('path, polygon, rect, polyline').length;
          if (n > most) { most = n; best = svg; }
        }
        if (best) best.scrollIntoView({ block: 'center' });
      }).catch(() => {}), 5000, null);
      await page.waitForTimeout(1500);
    }
    if (typeof target.scroll === 'number') {
      await within(page.evaluate((y) => window.scrollBy(0, y), target.scroll).catch(() => {}), 3000, null);
      await page.waitForTimeout(1200);
    }
    record.title = await page.title();
    record.frames = [];
    for (const frame of page.frames()) {
      const info = await within(frame
        .evaluate(() => {
          const body = document.body ? document.body.innerText : '';
          return {
            shapes: document.querySelectorAll('svg path, svg polygon, svg rect, svg polyline').length,
            svgs: document.querySelectorAll('svg').length,
            svgTexts: document.querySelectorAll('svg text').length,
            canvases: document.querySelectorAll('canvas').length,
            images: document.querySelectorAll('img').length,
            textChars: body.replace(/\s+/g, ' ').length,
            text: body.replace(/\s+/g, ' ').slice(0, 300),
          };
        })
        .catch((e) => ({ error: String(e).slice(0, 120) })), 8000, { error: 'frame did not answer within 8 s' });
      record.frames.push({ url: frame.url().slice(0, 200), ...info });
    }
    // Same-site links of the rendered page: the pipeline classifies them.
    record.links = await within(page
      .evaluate(() => {
        const here = location.hostname.replace(/^www\./, '');
        const seen = new Set();
        const out = [];
        for (const a of document.querySelectorAll('a[href]')) {
          let url;
          try {
            url = new URL(a.getAttribute('href'), location.href);
          } catch {
            continue;
          }
          if (!/^https?:$/.test(url.protocol)) continue;
          const host = url.hostname.replace(/^www\./, '');
          if (host !== here && !host.endsWith('.' + here) && !here.endsWith('.' + host)) continue;
          url.hash = '';
          const key = url.toString();
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ href: key, text: (a.innerText || a.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 80) });
          if (out.length >= 600) break;
        }
        return out;
      })
      .catch(() => []), 8000, []);
    const shot = path.join(outDir, `${target.id}.png`);
    await page.screenshot({ path: shot, fullPage: false, timeout: 20000 });
    record.screenshot = shot;
  } catch (error) {
    record.error = String(error).slice(0, 200);
  }
  results.push(record);
  fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
  await within(context.close(), 10000, null);
  await new Promise((resolve) => setTimeout(resolve, MIN_GAP_MS));
}
await within(browser.close(), 10000, null);
fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
for (const r of results) {
  console.log(
    r.id,
    r.status ?? '',
    r.error ?? '',
    (r.frames || []).map((f) => `[shapes=${f.shapes} texts=${f.svgTexts} canvases=${f.canvases}]`).join(' '),
    `links=${(r.links || []).length}`,
  );
}
