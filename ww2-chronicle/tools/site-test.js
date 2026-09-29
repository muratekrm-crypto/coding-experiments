// Usage: node tools/site-test.js <baseUrl> <outdir> [steps]
// Walks the site in headless Chromium: home, a chapter, Turkey, sources, a film, EN/TR, mobile.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [base, outdir, only] = process.argv.slice(2);
  fs.mkdirSync(outdir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const logs = [];
  const want = (s) => !only || only.split(',').includes(s);
  async function mk(viewport) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(m.type() + ': ' + m.text()));
    page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
    page.on('requestfailed', (r) => logs.push('requestfailed: ' + r.url()));
    page.on('response', (r) => r.status() >= 400 && logs.push('http ' + r.status() + ': ' + r.url()));
    return page;
  }
  const shot = async (page, name, full) => {
    await page.screenshot({ path: `${outdir}/${name}.png`, fullPage: !!full });
    console.log('shot', name);
  };
  const page = await mk({ width: 1366, height: 860 });
  await page.goto(base + '#home', { waitUntil: 'networkidle' });
  await page.waitForSelector('.year', { timeout: 20000 });
  await page.waitForTimeout(6000); // hero still renders on idle
  if (want('home')) {
    await shot(page, 'home_top');
    await shot(page, 'home_full', true);
  }
  if (want('chapter')) {
    await page.goto(base + '#m1940-09', { waitUntil: 'networkidle' });
    await page.waitForSelector('.chapter-head', { timeout: 90000 });
    await page.waitForTimeout(5000);
    await shot(page, 'chapter_top');
    await shot(page, 'chapter_full', true);
  }
  if (want('film')) {
    await page.goto(base + '#m1940-09', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-play]');
    await page.click('.big-play, [data-play]');
    await page.waitForSelector('#player', { state: 'visible', timeout: 20000 });
    // the first scenes' sets are built behind the spinner before the film starts
    const t0 = Date.now();
    await page.waitForSelector('#pl-spin', { state: 'hidden', timeout: 300000 });
    console.log('film ready after', Date.now() - t0, 'ms');
    for (const t of [3, 9, 20, 40]) {
      await page.waitForTimeout(t === 3 ? 3000 : 1000);
      // seek directly through the scrub bar state for deterministic frames
      await page.evaluate((T) => window.App.__seek && window.App.__seek(T), t);
      await page.waitForTimeout(900);
      await shot(page, `film_${t}`);
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  if (want('tr')) {
    await page.goto(base + '#home', { waitUntil: 'networkidle' });
    await page.click('.site-head .lang button[data-lang="tr"]');
    await page.waitForTimeout(1500);
    await shot(page, 'home_tr');
    await page.goto(base + '#m1943-02', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await shot(page, 'chapter_tr', true);
    await page.click('.site-head .lang button[data-lang="en"]');
    await page.waitForTimeout(800);
  }
  if (want('turkey')) {
    await page.goto(base + '#turkey', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await shot(page, 'turkey_full', true);
  }
  if (want('sources')) {
    await page.goto(base + '#sources', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await shot(page, 'sources_top');
  }
  if (want('mobile')) {
    const m = await mk({ width: 390, height: 844 });
    await m.goto(base + '#home', { waitUntil: 'networkidle' });
    await m.waitForTimeout(5000);
    await m.screenshot({ path: `${outdir}/mobile_home.png` });
    await m.goto(base + '#m1941-06', { waitUntil: 'networkidle' });
    await m.waitForTimeout(4000);
    await m.screenshot({ path: `${outdir}/mobile_chapter.png`, fullPage: false });
    const ov = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log('mobile horizontal overflow px:', ov);
    await m.click('[data-play]');
    await m.waitForTimeout(5000);
    await m.screenshot({ path: `${outdir}/mobile_film.png` });
  }
  console.log('--- logs');
  console.log([...new Set(logs)].slice(0, 60).join('\n'));
  await browser.close();
})();
