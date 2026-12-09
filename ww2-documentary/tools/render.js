// Render a JS-driven page in headless Chromium and save its visible text.
// Usage: node render.js URL OUTDIR   (called by fetch.py --browser)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const [url, outdir] = process.argv.slice(2);
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy } } : {});
  let status = 0, final = url, title = '';
  try {
    const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 2000 } });
    const page = await ctx.newPage();
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    status = resp ? resp.status() : 0;
    try { await page.waitForLoadState('networkidle', { timeout: 20000 }); } catch (e) {}
    await page.waitForTimeout(1500);
    // open collapsed sections so that their text is in innerText
    try {
      await page.evaluate(() => {
        document.querySelectorAll('details').forEach(d => d.open = true);
      });
    } catch (e) {}
    final = page.url();
    title = await page.title();
    const text = await page.evaluate(() => document.body ? document.body.innerText : '');
    const html = await page.content();
    fs.writeFileSync(path.join(outdir, 'innertext.txt'), text);
    fs.writeFileSync(path.join(outdir, 'rendered.html'), html);
  } catch (e) {
    process.stderr.write(String(e).slice(0, 400) + '\n');
  } finally {
    await browser.close();
  }
  process.stdout.write(JSON.stringify({ status, final, title }) + '\n');
})();
